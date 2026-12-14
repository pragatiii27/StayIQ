"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { DepartmentSlug, Status } from "@/lib/domain/schemas";
import { Button, Empty, Loading, PriorityBadge, STATUS_LABEL, StatusBadge, cx } from "@/components/ui";
import { isManager } from "@/components/app/StaffShell";
import { ago, clock, slaLeft } from "@/lib/format";
import { DEPARTMENT_LABEL, personById, type Person } from "@/lib/demo/people";
import { addNote, createStaffRequest, isOpen, staffView, transition, whoName, type Req } from "@/lib/demo/model";
import { act, useDemo, useNow, useSession } from "@/lib/demo/store";

const RANK = { urgent: 0, high: 1, normal: 2, low: 3 } as const;
const DEPTS = Object.keys(DEPARTMENT_LABEL) as DepartmentSlug[];

export default function OpsPage() {
  return <Suspense fallback={<Loading />}><Queue /></Suspense>;
}

function Queue() {
  const { user } = useSession();
  const data = useDemo();
  const now = useNow();
  const router = useRouter();
  const selected = useSearchParams().get("r");
  const [tab, setTab] = useState<"open" | "done">("open");
  const [dept, setDept] = useState<DepartmentSlug | "all">("all");
  const [logOpen, setLogOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);

  const mine = useMemo(() => (user && data ? staffView(data, user) : []), [user, data]);

  // highlight requests that arrive while the page is open
  useEffect(() => {
    const ids = new Set(mine.map((r) => r.id));
    if (seen.current) {
      const added = mine.filter((r) => !seen.current!.has(r.id) && isOpen(r)).map((r) => r.id);
      if (added.length) {
        setFresh((f) => new Set([...f, ...added]));
        window.setTimeout(() => setFresh((f) => { const n = new Set(f); added.forEach((a) => n.delete(a)); return n; }), 12_000);
      }
    }
    seen.current = ids;
  }, [mine]);

  if (!user || !data) return <Loading />;
  const manager = isManager(user);
  const scoped = mine.filter((r) => !manager || dept === "all" || r.department === dept);
  const startOfDay = new Date(now).setHours(0, 0, 0, 0);

  const open = scoped.filter(isOpen).sort((a, b) =>
    RANK[a.priority] - RANK[b.priority] || a.slaDueAt - b.slaDueAt);
  const done = scoped.filter((r) => r.status === "completed" && (r.completedAt ?? 0) >= startOfDay).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  const waiting = open.filter((r) => r.status === "queued" || r.status === "new").length;
  const working = open.length - waiting;
  const overdue = open.filter((r) => now && r.slaDueAt < now).length;
  const urgent = open.filter((r) => r.priority === "urgent").length;
  const list = tab === "open" ? open : done;
  const current = data.requests.find((r) => r.id === selected && mine.includes(r));
  const select = (id: string | null) => router.replace(id ? `/ops?r=${id}` : "/ops", { scroll: false });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted">{manager ? "All departments" : user.title}</p>
            <h1 className="font-display text-4xl">{manager ? "Live queue" : DEPARTMENT_LABEL[user.department!]}</h1>
          </div>
          <Button variant="secondary" onClick={() => setLogOpen(true)}>+ Log a request</Button>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Waiting" value={waiting} />
          <Stat label="In progress" value={working} />
          <Stat label="Overdue" value={overdue} tone={overdue ? "urgent" : undefined} />
          <Stat label="Done today" value={done.length} tone="done" />
        </dl>

        {urgent > 0 && tab === "open" && (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--st-urgent-bg)] px-4 py-3 text-sm font-medium text-[var(--st-urgent)]">
            <span className="live-dot h-2 w-2 rounded-full bg-current" /> {urgent} urgent request{urgent > 1 ? "s" : ""} — handle first.
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="flex rounded-full border border-line bg-surface p-1">
            {([["open", `To do (${open.length})`], ["done", `Done today (${done.length})`]] as const).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                      className={cx("rounded-full px-4 py-1.5 text-sm font-medium", tab === k ? "bg-forest text-white" : "text-ink-2")}>{l}</button>
            ))}
          </div>
          {manager && (
            <select aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value as DepartmentSlug | "all")}
                    className="h-10 rounded-full border border-line bg-surface px-4 text-sm">
              <option value="all">All departments</option>
              {DEPTS.map((d) => <option key={d} value={d}>{DEPARTMENT_LABEL[d]}</option>)}
            </select>
          )}
        </div>

        <ul className="mt-4 space-y-2">
          {list.length === 0 && <li><Empty title={tab === "open" ? "All clear" : "Nothing finished yet today"}>{tab === "open" ? "New requests appear here instantly." : undefined}</Empty></li>}
          {list.map((r) => (
            <Row key={r.id} r={r} now={now} user={user} active={r.id === selected} fresh={fresh.has(r.id)} showDept={manager} onOpen={() => select(r.id)} />
          ))}
        </ul>
      </div>

      {/* detail */}
      <aside className={cx("lg:sticky lg:top-20 lg:self-start", current ? "fixed inset-0 z-40 overflow-y-auto bg-paper p-4 lg:static lg:bg-transparent lg:p-0" : "hidden lg:block")}>
        {current ? <Detail r={current} user={user} now={now} onClose={() => select(null)} />
          : <div className="card p-8 text-center text-sm text-muted">Select a request to see details, notes and history.</div>}
      </aside>

      {logOpen && <LogRequest user={user} onClose={(id) => { setLogOpen(false); if (id) select(id); }} />}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "urgent" | "done" }) {
  return (
    <div className="card px-4 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold num" style={tone ? { color: `var(--st-${tone})` } : undefined}>{value}</dd>
    </div>
  );
}

function Sla({ r, now }: { r: Req; now: number }) {
  if (!isOpen(r) || !now) return null;
  const left = slaLeft(r.slaDueAt, now);
  return left < 0
    ? <span className="text-xs font-semibold text-[var(--st-urgent)] num">Overdue {Math.abs(left)} min</span>
    : <span className={cx("text-xs num", left <= 10 ? "font-semibold text-[var(--st-new)]" : "text-muted")}>{left} min left</span>;
}

function nextAction(r: Req): { to: Status; label: string } | null {
  if (r.status === "queued" || r.status === "new") return { to: "in_progress", label: "Accept" };
  if (r.status === "assigned" || r.status === "on_hold" || r.status === "escalated") return { to: "in_progress", label: r.status === "assigned" ? "Start" : "Resume" };
  if (r.status === "in_progress") return { to: "completed", label: "Done" };
  return null;
}

function Row({ r, now, user, active, fresh, showDept, onOpen }: { r: Req; now: number; user: Person; active: boolean; fresh: boolean; showDept: boolean; onOpen: () => void }) {
  const next = nextAction(r);
  const [err, setErr] = useState<string | null>(null);
  return (
    <li className={cx("card flex items-center gap-3 p-3 pl-4 transition", active && "ring-2 ring-forest/40", fresh && "fade-up ring-2 ring-[var(--brass)]")}>
      <span className="h-10 w-1 shrink-0 rounded-full" aria-hidden
            style={{ background: r.priority === "urgent" ? "var(--st-urgent)" : r.priority === "high" ? "var(--brass)" : "var(--line)" }} />
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{r.title}</span>
          <PriorityBadge priority={r.priority} />
          {fresh && <span className="rounded-md bg-brass px-1.5 py-0.5 text-[0.65rem] font-bold text-white">NEW</span>}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
          <span className="font-semibold text-ink-2">{r.room ? `Room ${r.room}` : r.location}</span>
          {showDept && <span>{DEPARTMENT_LABEL[r.department]}</span>}
          <span>{ago(r.createdAt, now)}</span>
          {r.assigneeId && <span>· {whoName(r.assigneeId).split(" ")[0]}</span>}
          <Sla r={r} now={now} />
        </p>
        {err && <p className="mt-1 text-xs text-[var(--st-urgent)]">{err}</p>}
      </button>
      <div className="flex shrink-0 items-center gap-2">
        <span className="hidden sm:block"><StatusBadge status={r.status} /></span>
        {next && (
          <Button size="sm" variant={next.to === "completed" ? "secondary" : "primary"} onClick={() => {
            try { act((s, t) => transition(s, r.id, next.to, user, t)); setErr(null); } catch (e) { setErr((e as Error).message); }
          }}>{next.label}</Button>
        )}
      </div>
    </li>
  );
}

function Detail({ r, user, now, onClose }: { r: Req; user: Person; now: number; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [internal, setInternal] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => void) => { try { fn(); setErr(null); } catch (e) { setErr((e as Error).message); } };
  const move = (to: Status, msg?: string) => run(() => act((s, t) => transition(s, r.id, to, user, t, msg, false)));
  const next = nextAction(r);
  const guest = personById(r.guestId);

  return (
    <div className="card fade-up p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted num">{r.ref} · {DEPARTMENT_LABEL[r.department]}</p>
          <h2 className="mt-1 text-xl font-semibold">{r.title}</h2>
        </div>
        <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sand">✕</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2"><StatusBadge status={r.status} /><PriorityBadge priority={r.priority} /><Sla r={r} now={now} /></div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-xs text-muted">Where</dt><dd className="font-semibold">{r.room ? `Room ${r.room}` : r.location}</dd></div>
        <div><dt className="text-xs text-muted">Guest</dt><dd className="font-semibold">{guest?.name ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted">Received</dt><dd className="num">{clock(r.createdAt)} · {ago(r.createdAt, now)}</dd></div>
        <div><dt className="text-xs text-muted">Handled by</dt><dd>{r.assigneeId ? whoName(r.assigneeId) : "Not yet"}</dd></div>
      </dl>

      {r.description && r.description !== r.title && (
        <p className="mt-4 rounded-xl bg-paper px-3 py-2.5 text-sm">“{r.description}”</p>
      )}
      <p className="mt-3 text-xs text-muted">
        Routed by {r.routedBy === "rules" ? "STAYIQ rules" : r.routedBy === "manual" ? "staff" : "AI, checked by rules"} via {r.source === "concierge" ? "concierge chat" : r.source === "guest_app" ? "guest app" : "staff"}
        {r.routingNotes.length > 0 && <> · {r.routingNotes.join(" · ")}</>}
      </p>

      {isOpen(r) && (
        <div className="mt-5 flex flex-wrap gap-2">
          {next && <Button onClick={() => move(next.to)}>{next.label}</Button>}
          {r.status === "in_progress" && <Button variant="secondary" onClick={() => move("on_hold", "Paused")}>Pause</Button>}
          {r.status !== "escalated" && <Button variant="ghost" onClick={() => move("escalated", "Escalated to supervisor")}>Escalate</Button>}
        </div>
      )}

      <h3 className="mt-7 text-sm font-semibold">History</h3>
      <ol className="mt-3 space-y-3 border-l border-line pl-4">
        {r.history.map((h, i) => (
          <li key={i} className="relative text-sm">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-forest/50" />
            <p>
              <span className="font-medium">{h.from === h.to ? "Note" : STATUS_LABEL[h.to]}</span>
              <span className="text-muted"> · {whoName(h.by)} · {clock(h.at)}</span>
              {h.internal && <span className="ml-2 rounded bg-sand px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-2">Team only</span>}
            </p>
            {h.note && <p className="text-ink-2">{h.note}</p>}
          </li>
        ))}
      </ol>

      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); run(() => act((s, t) => addNote(s, r.id, user, note, internal, t))); setNote(""); setInternal(true); /* safe default: next note is team-only */ }}>
        <label htmlFor="note" className="text-sm font-semibold">Add a note</label>
        <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500}
                  className="mt-2 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input type="checkbox" checked={!internal} onChange={(e) => setInternal(!e.target.checked)} className="accent-[var(--forest)]" />
            Show this to the guest
          </label>
          <Button size="sm" variant="secondary" disabled={!note.trim()}>Save note</Button>
        </div>
      </form>
      {err && <p role="alert" className="mt-3 text-sm text-[var(--st-urgent)]">{err}</p>}
    </div>
  );
}

function LogRequest({ user, onClose }: { user: Person; onClose: (id?: string) => void }) {
  const [where, setWhere] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={() => onClose()} aria-labelledby="log-title"
            className="m-auto w-[min(92vw,440px)] rounded-[20px] border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/30">
      <form className="p-6" onSubmit={(e) => {
        e.preventDefault();
        const out: { id?: string } = {};
        try { act((s, t) => { const { state, request } = createStaffRequest(s, user, where, msg, t); out.id = request.id; return state; }); }
        catch (x) { setErr((x as Error).message); return; }
        onClose(out.id);
      }}>
        <p id="log-title" className="font-display text-3xl">Log a request</p>
        <p className="mt-1 text-sm text-muted">For phone calls or walk-ups. STAYIQ routes it to the right team.</p>
        <label className="mt-5 block text-sm font-medium">Room or location
          <input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="e.g. 415 or Lobby" className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3" />
        </label>
        <label className="mt-4 block text-sm font-medium">What’s needed?
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={500} className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3 py-2" />
        </label>
        {err && <p role="alert" className="mt-2 text-sm text-[var(--st-urgent)]">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onClose()}>Cancel</Button>
          <Button type="submit">Create</Button>
        </div>
      </form>
    </dialog>
  );
}
