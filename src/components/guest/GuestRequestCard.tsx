"use client";

import { useState } from "react";
import { Button, StatusBadge, cx } from "@/components/ui";
import { ago, clock } from "@/lib/format";
import { DEPARTMENT_LABEL, personById, type Person } from "@/lib/demo/people";
import { cancelByGuest, isOpen, rate, type Req } from "@/lib/demo/model";
import { act, useNow } from "@/lib/demo/store";

const STATUS_LINE: Partial<Record<Req["status"], (r: Req) => string>> = {
  queued: (r) => `Sent to ${DEPARTMENT_LABEL[r.department]}. Waiting for someone to pick it up.`,
  assigned: (r) => `${firstName(r.assigneeId)} from ${DEPARTMENT_LABEL[r.department]} has it.`,
  in_progress: (r) => `${firstName(r.assigneeId)} from ${DEPARTMENT_LABEL[r.department]} is on it.`,
  on_hold: () => "Paused for a moment — the team will update you.",
  escalated: () => "A supervisor is looking at this now.",
  completed: () => "Done.",
  cancelled: () => "You cancelled this request.",
};
function firstName(id?: string) { return personById(id)?.name.split(" ")[0] ?? "Someone"; }

export function GuestRequestCard({ r, guest, defaultOpen = false }: { r: Req; guest: Person; defaultOpen?: boolean }) {
  const now = useNow();
  const [open, setOpen] = useState(defaultOpen);
  const [err, setErr] = useState<string | null>(null);
  const history = r.history.filter((h) => !h.internal);

  return (
    <article id={`req-${r.id}`} className={cx("card overflow-hidden", defaultOpen && "ring-2 ring-forest/30")}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start justify-between gap-4 p-4 text-left">
        <div className="min-w-0">
          <p className="font-semibold">{r.title}</p>
          <p className="mt-0.5 text-sm text-ink-2">{STATUS_LINE[r.status]?.(r)}</p>
          <p className="mt-1 text-xs text-muted num">{r.ref} · {ago(r.createdAt, now)}</p>
        </div>
        <StatusBadge status={r.status} guest />
      </button>

      {open && (
        <div className="border-t border-line bg-paper/60 px-4 py-4">
          {r.description && r.description !== r.title && <p className="mb-4 rounded-xl bg-surface px-3 py-2 text-sm text-ink-2">“{r.description}”</p>}
          <ol className="space-y-3">
            {history.map((h, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-forest/60" />
                <div>
                  <p><span className="font-medium">{h.from === h.to ? "Update" : labelFor(h.to)}</span>{h.note && h.note !== "Request received" ? <span className="text-ink-2"> — {h.note}</span> : null}</p>
                  <p className="text-xs text-muted num">{clock(h.at)}</p>
                </div>
              </li>
            ))}
          </ol>

          {(r.status === "queued" || r.status === "new") && (
            <Button variant="ghost" size="sm" className="mt-4 -ml-3" onClick={() => {
              try { act((s, t) => cancelByGuest(s, r.id, guest, t)); } catch (e) { setErr((e as Error).message); }
            }}>Cancel request</Button>
          )}
          {r.status === "completed" && <Rate r={r} guest={guest} onError={setErr} />}
          {err && <p role="alert" className="mt-2 text-sm text-[var(--st-urgent)]">{err}</p>}
        </div>
      )}
    </article>
  );
}

function labelFor(s: Req["status"]) {
  return ({ queued: "Received", new: "Received", assigned: "Assigned", in_progress: "On the way", on_hold: "Paused", escalated: "Escalated", completed: "Done", cancelled: "Cancelled" } as const)[s];
}

function Rate({ r, guest, onError }: { r: Req; guest: Person; onError: (m: string) => void }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  if (r.rating) {
    return <p className="mt-4 text-sm text-ink-2">You rated this <span className="text-brass" aria-label={`${r.rating.score} out of 5`}>{"★".repeat(r.rating.score)}<span className="text-line">{"★".repeat(5 - r.rating.score)}</span></span>. Thank you.</p>;
  }
  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-3">
      <p className="text-sm font-medium">How did we do?</p>
      <div role="radiogroup" aria-label="Rating" className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={score === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setScore(n)}
                  className={cx("text-2xl leading-none transition", n <= score ? "text-brass" : "text-line hover:text-brass/60")}>★</button>
        ))}
      </div>
      {score > 0 && (
        <div className="mt-3 flex gap-2">
          <input value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder="Anything to add? (optional)"
                 className="h-10 min-w-0 flex-1 rounded-full border border-line bg-paper px-4 text-sm" />
          <Button size="md" onClick={() => { try { act((s, t) => rate(s, r.id, guest, score, comment, t)); } catch (e) { onError((e as Error).message); } }}>Send</Button>
        </div>
      )}
    </div>
  );
}

export const activeFirst = (a: Req, b: Req) => Number(isOpen(b)) - Number(isOpen(a)) || b.createdAt - a.createdAt;
