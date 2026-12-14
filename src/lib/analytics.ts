/**
 * Management metrics, computed only from request records.
 * Insights are generated from these numbers and always carry the data behind them.
 */
import type { DepartmentSlug } from "@/lib/domain/schemas";
import { DEPARTMENT_LABEL } from "@/lib/demo/people";
import { isOpen, type Req } from "@/lib/demo/model";

const DAY = 86_400_000;

export type Range = { from: number; to: number };
export type Filters = { department?: DepartmentSlug };

export type Summary = {
  total: number;
  open: number;
  completed: number;
  urgentOpen: number;
  avgResolutionMin: number | null;
  avgResponseMin: number | null;
  slaPct: number | null;           // of completed requests, % finished before their SLA
  satisfaction: number | null;     // avg rating 1–5
  ratings: number;
  byDepartment: { dept: DepartmentSlug; label: string; total: number; open: number; avgResolutionMin: number | null; slaPct: number | null }[];
  daily: { day: number; count: number }[];
  topIssues: { title: string; count: number }[];
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (n: number | null, d = 0) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

export function summarize(all: Req[], range: Range, f: Filters = {}): Summary {
  const rs = all.filter((r) => r.createdAt >= range.from && r.createdAt < range.to && r.status !== "cancelled" && (!f.department || r.department === f.department));
  const done = rs.filter((r) => r.status === "completed" && r.completedAt);
  const res = done.map((r) => (r.completedAt! - r.createdAt) / 60_000);
  const resp = rs.filter((r) => r.firstResponseAt).map((r) => (r.firstResponseAt! - r.createdAt) / 60_000);
  const met = done.filter((r) => r.completedAt! <= r.slaDueAt).length;
  const rated = rs.filter((r) => r.rating);

  const depts = Object.keys(DEPARTMENT_LABEL) as DepartmentSlug[];
  const byDepartment = depts.map((d) => {
    const x = rs.filter((r) => r.department === d);
    const xd = x.filter((r) => r.status === "completed" && r.completedAt);
    return {
      dept: d, label: DEPARTMENT_LABEL[d], total: x.length, open: x.filter(isOpen).length,
      avgResolutionMin: round(avg(xd.map((r) => (r.completedAt! - r.createdAt) / 60_000))),
      slaPct: xd.length ? round((xd.filter((r) => r.completedAt! <= r.slaDueAt).length / xd.length) * 100) : null,
    };
  }).filter((d) => !f.department || d.dept === f.department);

  const days = Math.max(1, Math.ceil((range.to - range.from) / DAY));
  const start = Math.floor(range.from / DAY) * DAY;
  const daily = Array.from({ length: days }, (_, i) => ({ day: start + i * DAY, count: 0 }));
  for (const r of rs) {
    const i = Math.floor((r.createdAt - start) / DAY);
    if (daily[i]) daily[i].count++;
  }

  const counts = new Map<string, number>();
  for (const r of rs) counts.set(r.title, (counts.get(r.title) ?? 0) + 1);
  const topIssues = [...counts.entries()].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count).slice(0, 5);

  return {
    total: rs.length, open: rs.filter(isOpen).length, completed: done.length,
    urgentOpen: rs.filter((r) => isOpen(r) && r.priority === "urgent").length,
    avgResolutionMin: round(avg(res)), avgResponseMin: round(avg(resp), 1),
    slaPct: done.length ? round((met / done.length) * 100) : null,
    satisfaction: round(avg(rated.map((r) => r.rating!.score)), 1), ratings: rated.length,
    byDepartment, daily, topIssues,
  };
}

export type Insight = { id: string; tone: "good" | "watch" | "info"; text: string; data: string };

/** Rule-based insights: only stated when the numbers support them. */
export function insights(cur: Summary, prev: Summary): Insight[] {
  const out: Insight[] = [];
  const pct = (a: number, b: number) => Math.round(((a - b) / b) * 100);

  if (prev.total >= 10 && cur.total >= 10) {
    const p = pct(cur.total, prev.total);
    if (Math.abs(p) >= 10) out.push({ id: "volume", tone: p > 0 ? "watch" : "info",
      text: `Request volume is ${p > 0 ? "up" : "down"} ${Math.abs(p)}% on the previous period.`,
      data: `${cur.total} vs ${prev.total} requests` });
  }
  if (cur.avgResolutionMin !== null && prev.avgResolutionMin !== null) {
    const diff = Math.round(prev.avgResolutionMin - cur.avgResolutionMin);
    if (Math.abs(diff) >= 3) out.push({ id: "speed", tone: diff > 0 ? "good" : "watch",
      text: `Average resolution time ${diff > 0 ? "improved" : "slowed"} by ${Math.abs(diff)} minutes.`,
      data: `${prev.avgResolutionMin} → ${cur.avgResolutionMin} min · ${cur.completed} completed` });
  }
  const backlog = [...cur.byDepartment].sort((a, b) => b.open - a.open)[0];
  if (backlog && backlog.open >= 2) out.push({ id: "backlog", tone: "watch",
    text: `${backlog.label} has the largest open backlog.`, data: `${backlog.open} open · ${backlog.total} in period` });
  for (const d of cur.byDepartment) {
    const pd = prev.byDepartment.find((x) => x.dept === d.dept);
    if (pd && pd.total >= 8 && d.total >= 8) {
      const p = pct(d.total, pd.total);
      if (p >= 25) out.push({ id: `dept-${d.dept}`, tone: "watch", text: `${d.label} requests rose ${p}%.`, data: `${d.total} vs ${pd.total}` });
    }
  }
  const top = cur.topIssues[0];
  if (top && cur.total >= 10 && top.count / cur.total >= 0.15) out.push({ id: "repeat", tone: "info",
    text: `“${top.title}” is the most repeated request.`, data: `${top.count} of ${cur.total} (${Math.round((top.count / cur.total) * 100)}%)` });
  if (cur.slaPct !== null && cur.completed >= 10 && cur.slaPct < 85) out.push({ id: "sla", tone: "watch",
    text: `SLA compliance is below the 85% target.`, data: `${cur.slaPct}% of ${cur.completed} completed on time` });
  return out.slice(0, 5);
}

export function toCsv(rs: Req[]): string {
  const head = ["ref", "created", "room", "department", "category", "priority", "status", "title", "resolution_min", "met_sla", "rating"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = rs.map((r) => [
    r.ref, new Date(r.createdAt).toISOString(), r.room ?? r.location ?? "", r.department, r.category, r.priority, r.status, r.title,
    r.completedAt ? Math.round((r.completedAt - r.createdAt) / 60_000) : "",
    r.completedAt ? (r.completedAt <= r.slaDueAt ? "yes" : "no") : "", r.rating?.score ?? "",
  ].map(esc).join(","));
  return [head.join(","), ...rows].join("\n");
}
