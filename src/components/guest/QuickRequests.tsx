"use client";

import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/domain/schemas";
import { Button } from "@/components/ui";
import { createGuestRequest } from "@/lib/demo/model";
import { DEPARTMENT_LABEL, type Person } from "@/lib/demo/people";
import { CATEGORY_DEPARTMENT } from "@/lib/routing/rules";
import { act } from "@/lib/demo/store";

type Quick = { id: string; label: string; icon: string; category: Category; message: string; ask?: string; needsText?: boolean };

const QUICK: Quick[] = [
  { id: "towels", label: "Extra towels", icon: "M5 7h14M5 7v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7M9 7V4h6v3", category: "housekeeping", message: "Extra towels please", ask: "How many?" },
  { id: "clean", label: "Clean my room", icon: "M4 20h16M6 20V9l6-5 6 5v11", category: "housekeeping", message: "Please clean my room", ask: "Any preferred time?" },
  { id: "breakfast", label: "Breakfast in room", icon: "M4 13h16a8 8 0 0 1-16 0zM12 5v3M8 6v2M16 6v2", category: "room_service", message: "In-room breakfast", ask: "For how many, and what time? (served 06:30–11:00)" },
  { id: "fix", label: "Something’s broken", icon: "M14 7l3-3 3 3-3 3M4 20l9-9", category: "maintenance", message: "", ask: "What’s wrong?", needsText: true },
  { id: "taxi", label: "Book a taxi", icon: "M5 16h14l-1.5-6h-11zM7 19v-3M17 19v-3M8 10l1-3h6l1 3", category: "transportation", message: "Please book a taxi", ask: "Where to, and when?" },
  { id: "late", label: "Late check-out", icon: "M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z", category: "front_desk", message: "Late check-out request", ask: "Until when? (up to 14:00, subject to availability)" },
];

export function QuickRequests({ guest, onCreated }: { guest: Person; onCreated: (id: string, ref: string) => void }) {
  const [open, setOpen] = useState<Quick | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  function send() {
    if (!open) return;
    if (open.needsText && text.trim().length < 3) { setErr("Please tell us what’s wrong"); return; }
    const message = open.needsText ? text : text.trim() ? `${open.message}: ${text.trim()}` : open.message;
    const out: { id?: string; ref?: string } = {};
    try {
      act((s, now) => {
        const { state, request } = createGuestRequest(s, guest, message, now, { category: open.category, title: open.needsText ? undefined : open.label });
        out.id = request.id; out.ref = request.ref;
        return state;
      });
    } catch (e) { setErr((e as Error).message); return; }
    if (out.id && out.ref) onCreated(out.id, out.ref);
    setOpen(null); setText(""); setErr(null);
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {QUICK.map((q) => (
          <button key={q.id} onClick={() => { setOpen(q); setText(""); setErr(null); }}
                  className="card flex flex-col items-center gap-2 px-2 py-4 text-center text-[0.8rem] font-medium leading-tight transition hover:-translate-y-0.5 hover:border-forest/40">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-forest" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={q.icon} /></svg>
            {q.label}
          </button>
        ))}
      </div>

      <dialog ref={dialog} onClose={() => setOpen(null)} aria-labelledby="qr-title"
              className="m-auto w-[min(92vw,420px)] rounded-[20px] border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/30">
        {open && (
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); send(); }} className="p-6">
            <p id="qr-title" className="font-display text-3xl">{open.label}</p>
            <p className="mt-1 text-sm text-muted">Goes to {DEPARTMENT_LABEL[CATEGORY_DEPARTMENT[open.category]]} for room {guest.room}.</p>
            <label className="mt-5 block text-sm font-medium">
              {open.ask} {!open.needsText && <span className="font-normal text-muted">(optional)</span>}
              <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500}
                        className="mt-1.5 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-[0.95rem]" />
            </label>
            {err && <p role="alert" className="mt-2 text-sm text-[var(--st-urgent)]">{err}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(null)}>Cancel</Button>
              <Button type="submit">Send request</Button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
