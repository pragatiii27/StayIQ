"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loading, StatusBadge, cx } from "@/components/ui";
import { clock } from "@/lib/format";
import { appendChat, conciergeReply } from "@/lib/demo/concierge";
import { createGuestRequest, type ChatMsg } from "@/lib/demo/model";
import { act, useDemo, useSession } from "@/lib/demo/store";

const SUGGEST = ["What time does the spa close?", "Wi-Fi password?", "Two extra pillows please", "The shower drain is slow", "Book a table for two at 8"];

export default function ConciergePage() {
  return <Suspense fallback={<Loading />}><Concierge /></Suspense>;
}

function Concierge() {
  const { user } = useSession();
  const data = useDemo();
  const params = useSearchParams();
  const [text, setText] = useState(params.get("ask") ?? "");
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const msgs: ChatMsg[] = (user && data?.chats[user.id]) || [];

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, typing]);
  if (!user || !data) return <Loading />;

  function send(raw: string) {
    const t = raw.trim();
    if (!t || !user || typing) return;
    setText("");
    act((s, at) => appendChat(s, user.id, { id: `g-${at}`, from: "guest", text: t, at }));
    setTyping(true);
    // short pause so it reads like a conversation
    window.setTimeout(() => {
      act((s, at) => {
        const { state, reply } = conciergeReply(s, user, t, at);
        return appendChat(state, user.id, reply);
      });
      setTyping(false);
    }, 650);
  }

  function handoff() {
    if (!user) return;
    act((s, at) => {
      const { state, request } = createGuestRequest(s, user, "Guest asked a question the concierge couldn't answer", at,
        { source: "concierge", category: "front_desk", title: "Question for the front desk" });
      return appendChat(state, user.id, { id: `h-${at}`, from: "concierge", at, requestId: request.id,
        text: `I’ve asked the Front Desk to get back to you. Reference ${request.ref}.` });
    });
  }

  const reqById = (id?: string) => data.requests.find((r) => r.id === id);

  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col md:h-[calc(100dvh-8rem)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Concierge</h1>
          <p className="text-xs text-muted">Answers from verified hotel information · sends requests to the right team</p>
        </div>
        <span className="hidden rounded-full bg-sand px-3 py-1 text-xs text-ink-2 sm:block" title="An AI model can be connected; it works inside the same rules.">Basic mode</span>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
        {msgs.map((m) => {
          const req = reqById(m.requestId);
          return (
            <div key={m.id} className={cx("flex fade-up", m.from === "guest" ? "justify-end" : "justify-start")}>
              <div className={cx("max-w-[85%] rounded-2xl px-4 py-3 text-[0.95rem] leading-relaxed",
                m.from === "guest" ? "rounded-br-md bg-forest text-white" : "rounded-bl-md border border-line bg-surface")}>
                <p>{m.text}</p>
                {m.source && <p className="mt-2 text-xs text-muted">Source: {m.source}</p>}
                {req && (
                  <Link href={`/stay/requests?r=${req.id}`} className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2 text-sm">
                    <span className="font-medium">{req.title}</span>
                    <StatusBadge status={req.status} guest />
                  </Link>
                )}
                {m.handoff && (
                  <button onClick={handoff} className="mt-3 rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white">Yes, ask the front desk</button>
                )}
                <p className={cx("mt-1.5 text-[0.65rem] num", m.from === "guest" ? "text-white/60" : "text-muted")}>{clock(m.at)}</p>
              </div>
            </div>
          );
        })}
        {typing && (
          <div className="flex"><div className="rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3 text-muted"><span className="live-dot">•••</span></div></div>
        )}
        <div ref={end} />
      </div>

      {msgs.length < 3 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {SUGGEST.map((s) => (
            <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-ink-2 hover:border-forest/40">{s}</button>
          ))}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="mt-3 flex gap-2">
        <label htmlFor="msg" className="sr-only">Message</label>
        <input id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoComplete="off"
               placeholder="Type a question or request…" className="h-12 min-w-0 flex-1 rounded-full border border-line bg-surface px-5" />
        <button disabled={!text.trim() || typing} className="h-12 rounded-full bg-forest px-5 text-sm font-semibold text-white disabled:opacity-40">Send</button>
      </form>
    </div>
  );
}
