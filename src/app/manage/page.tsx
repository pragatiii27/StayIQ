"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DepartmentSlug } from "@/lib/domain/schemas";
import { Button, Loading, cx } from "@/components/ui";
import { insights, summarize, toCsv, type Summary } from "@/lib/analytics";
import { dayLabel, duration } from "@/lib/format";
import { DEPARTMENT_LABEL } from "@/lib/demo/people";
import { useDemo, useNow } from "@/lib/demo/store";

const DAY = 86_400_000;
const RANGES = [{ k: 1, l: "Today" }, { k: 7, l: "7 days" }, { k: 14, l: "14 days" }, { k: 30, l: "30 days" }] as const;

export default function Manage() {
  const data = useDemo();
  const now = useNow();
  const [days, setDays] = useState<number>(14);
  const [dept, setDept] = useState<DepartmentSlug | "">("");
  const [table, setTable] = useState(false);

  const calc = useMemo(() => {
    if (!data || !now) return null;
    const end = new Date(now).setHours(24, 0, 0, 0);
    const from = end - days * DAY;
    const f = dept ? { department: dept } : {};
    const cur = summarize(data.requests, { from, to: end }, f);
    const prev = summarize(data.requests, { from: from - days * DAY, to: from }, f);
    return { cur, prev, ins: insights(cur, prev), from, end };
  }, [data, now, days, dept]);

  if (!data || !calc) return <Loading />;
  const { cur, prev, ins } = calc;

  function exportCsv() {
    const rows = data!.requests.filter((r) => r.createdAt >= calc!.from && r.createdAt < calc!.end && (!dept || r.department === dept));
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `stayiq-requests-${days}d.csv` });
    a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">The Aurelia Grand</p>
          <h1 className="font-display text-4xl">Overview</h1>
        </div>
        {/* filters: one row, above everything they affect */}
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Date range" className="flex rounded-full border border-line bg-surface p-1">
            {RANGES.map((r) => (
              <button key={r.k} role="radio" aria-checked={days === r.k} onClick={() => setDays(r.k)}
                      className={cx("rounded-full px-3 py-1.5 text-sm", days === r.k ? "bg-forest font-semibold text-white" : "text-ink-2")}>{r.l}</button>
            ))}
          </div>
          <select aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value as DepartmentSlug | "")}
                  className="h-10 rounded-full border border-line bg-surface px-4 text-sm">
            <option value="">All departments</option>
            {(Object.keys(DEPARTMENT_LABEL) as DepartmentSlug[]).map((d) => <option key={d} value={d}>{DEPARTMENT_LABEL[d]}</option>)}
          </select>
          <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
        </div>
      </div>

      {/* live strip */}
      <Link href="/ops" className="card flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4 transition hover:border-forest/40">
        <span className="flex items-center gap-2 text-sm font-semibold"><span className="live-dot h-2 w-2 rounded-full bg-[var(--st-done)]" />Right now</span>
        <span className="text-sm"><b className="num">{cur.open}</b> open</span>
        <span className="text-sm" style={{ color: cur.urgentOpen ? "var(--st-urgent)" : undefined }}><b className="num">{cur.urgentOpen}</b> urgent</span>
        <span className="ml-auto text-sm font-medium text-forest">Open live queue →</span>
      </Link>

      {/* KPIs */}
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Requests" value={String(cur.total)} delta={delta(cur.total, prev.total)} />
        <Kpi label="Completed" value={String(cur.completed)} />
        <Kpi label="Avg. first response" value={duration(cur.avgResponseMin)} delta={delta(cur.avgResponseMin, prev.avgResponseMin, true)} />
        <Kpi label="Avg. resolution" value={duration(cur.avgResolutionMin)} delta={delta(cur.avgResolutionMin, prev.avgResolutionMin, true)} />
        <Kpi label="On time" value={cur.slaPct === null ? "—" : `${cur.slaPct}%`} sub="within target" />
        <Kpi label="Guest rating" value={cur.satisfaction === null ? "—" : `${cur.satisfaction} / 5`} sub={`${cur.ratings} ratings`} />
      </dl>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* volume */}
        <section className="card p-5" aria-labelledby="vol">
          <div className="flex items-baseline justify-between">
            <h2 id="vol" className="font-semibold">Requests per day</h2>
            <button onClick={() => setTable((t) => !t)} className="text-xs font-medium text-forest hover:underline">{table ? "Show chart" : "Show table"}</button>
          </div>
          {table ? <DailyTable s={cur} /> : <DailyBars s={cur} />}
        </section>

        {/* insights */}
        <section className="card p-5" aria-labelledby="ins">
          <h2 id="ins" className="font-semibold">What changed</h2>
          <p className="text-xs text-muted">Compared with the previous {days === 1 ? "day" : `${days} days`}. Only stated when the numbers support it.</p>
          <ul className="mt-4 space-y-3">
            {ins.length === 0 && <li className="text-sm text-muted">Not enough data in this period to say anything with confidence.</li>}
            {ins.map((i) => (
              <li key={i.id} className="rounded-xl border border-line p-3">
                <p className="flex items-start gap-2 text-sm font-medium">
                  <span aria-hidden className="mt-0.5">{i.tone === "good" ? "▲" : i.tone === "watch" ? "●" : "○"}</span>
                  <span>{i.text}</span>
                </p>
                <p className="mt-1.5 pl-5 text-xs text-muted num">Data: {i.data}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-x-auto p-5" aria-labelledby="dept">
          <h2 id="dept" className="font-semibold">By department</h2>
          <table className="mt-3 w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr><th className="py-2 font-medium">Department</th><th className="font-medium">Requests</th><th className="font-medium">Open</th><th className="font-medium">Avg. resolution</th><th className="font-medium">On time</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cur.byDepartment.map((d) => {
                const max = Math.max(1, ...cur.byDepartment.map((x) => x.total));
                return (
                  <tr key={d.dept}>
                    <td className="py-3 font-medium">{d.label}</td>
                    <td className="num">
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 rounded-full bg-forest/70" style={{ width: `${(d.total / max) * 80}px` }} aria-hidden />{d.total}
                      </span>
                    </td>
                    <td className="num" style={{ color: d.open ? "var(--st-new)" : undefined }}>{d.open}</td>
                    <td className="num">{duration(d.avgResolutionMin)}</td>
                    <td className="num" style={{ color: d.slaPct !== null && d.slaPct < 85 ? "var(--st-urgent)" : undefined }}>{d.slaPct === null ? "—" : `${d.slaPct}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="card p-5" aria-labelledby="top">
          <h2 id="top" className="font-semibold">Most requested</h2>
          <ol className="mt-3 space-y-2.5">
            {cur.topIssues.map((t, i) => (
              <li key={t.title} className="flex items-center justify-between gap-3 text-sm">
                <span><span className="mr-2 text-muted num">{i + 1}.</span>{t.title}</span>
                <span className="font-semibold num">{t.count}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Repeated requests are good candidates for room set-up changes (e.g. more towels by default).</p>
        </section>
      </div>
    </div>
  );
}

function delta(cur: number | null, prev: number | null, lowerIsBetter = false) {
  if (cur === null || prev === null || prev === 0) return undefined;
  const p = Math.round(((cur - prev) / prev) * 100);
  if (p === 0) return { text: "no change", good: null };
  const good = lowerIsBetter ? p < 0 : null; // volume up isn't good or bad by itself
  return { text: `${p > 0 ? "+" : ""}${p}% vs before`, good };
}

function Kpi({ label, value, sub, delta: d }: { label: string; value: string; sub?: string; delta?: { text: string; good: boolean | null } }) {
  return (
    <div className="card px-4 py-3.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold num">{value}</dd>
      {(d || sub) && (
        <p className="mt-0.5 text-xs num" style={{ color: d?.good === true ? "var(--st-done)" : d?.good === false ? "var(--st-urgent)" : "var(--muted)" }}>
          {d ? d.text : sub}
        </p>
      )}
    </div>
  );
}

function DailyBars({ s }: { s: Summary }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, pad = 28;
  const max = Math.max(4, ...s.daily.map((d) => d.count));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const bw = (W - pad) / s.daily.length;
  const barW = Math.max(3, Math.min(28, bw - 2));
  const labelEvery = Math.ceil(s.daily.length / 7);

  return (
    <div className="relative mt-4">
      <svg viewBox={`0 -12 ${W} ${H + 36}`} className="w-full" role="img"
           aria-label={`Requests per day, ${s.daily.length} days, total ${s.total}, peak ${max}`}>
        {[0, 1, 2, 3, 4].map((i) => {
          const y = H - (i * step / top) * H;
          return (
            <g key={i}>
              <line x1={pad} x2={W} y1={y} y2={y} stroke="var(--line)" strokeWidth="1" />
              <text x={pad - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--muted)" className="num">{i * step}</text>
            </g>
          );
        })}
        {s.daily.map((d, i) => {
          const h = (d.count / top) * H;
          const x = pad + i * bw + (bw - barW) / 2;
          const r = Math.min(4, barW / 2, h);
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* hit target is the whole column, bigger than the bar */}
              <rect x={pad + i * bw} y={0} width={bw} height={H} fill="transparent" />
              {d.count > 0 && (
                <path d={`M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + barW - r} Q${x + barW},${H - h} ${x + barW},${H - h + r} V${H} Z`}
                      fill={hover === i ? "var(--forest)" : "var(--forest-2)"} opacity={hover === null || hover === i ? 1 : 0.55} />
              )}
              {i % labelEvery === 0 && <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle" fontSize="10" fill="var(--muted)">{dayLabel(d.day)}</text>}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute -top-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md"
             style={{ left: `${((pad + hover * bw + bw / 2) / W) * 100}%`, transform: "translate(-50%,-100%)" }}>
          <p className="font-semibold">{dayLabel(s.daily[hover].day)}</p>
          <p className="num">{s.daily[hover].count} requests</p>
        </div>
      )}
    </div>
  );
}

function DailyTable({ s }: { s: Summary }) {
  return (
    <div className="mt-3 max-h-[240px] overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="py-1.5 font-medium">Day</th><th className="font-medium">Requests</th></tr></thead>
        <tbody className="divide-y divide-line">
          {s.daily.map((d) => <tr key={d.day}><td className="py-1.5">{dayLabel(d.day)}</td><td className="num">{d.count}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
