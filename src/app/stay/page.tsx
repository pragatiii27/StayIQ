"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GuestRequestCard, activeFirst } from "@/components/guest/GuestRequestCard";
import { QuickRequests } from "@/components/guest/QuickRequests";
import { Loading } from "@/components/ui";
import { greeting } from "@/lib/format";
import { guestView, isOpen } from "@/lib/demo/model";
import { useDemo, useNow, useSession } from "@/lib/demo/store";

const TODAY = [
  { name: "Sky Pool", where: "Rooftop", hours: "06:00 – 22:00" },
  { name: "Solenne Spa", where: "Level 2", hours: "09:00 – 21:00" },
  { name: "The Saffron Room", where: "Level 1", hours: "Dinner 19:00 – 23:00" },
  { name: "Meridian Bar", where: "Level 1", hours: "17:00 – 01:00" },
];

export default function GuestHome() {
  const { user } = useSession();
  const data = useDemo();
  const now = useNow();
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const [ask, setAsk] = useState("");
  if (!user || !data) return <Loading />;

  const mine = guestView(data, user).sort(activeFirst);
  const active = mine.filter(isOpen);
  const recent = mine.filter((r) => !isOpen(r)).slice(0, 2);

  return (
    <div className="space-y-8">
      {/* stay card */}
      <section className="overflow-hidden rounded-[20px] bg-forest text-white">
        <div className="p-6 sm:p-8">
          <p className="text-sm text-white/70">{now ? greeting(now) : "Welcome"},</p>
          <h1 className="font-display mt-1 text-4xl sm:text-5xl">{user.name.split(" ")[0]}</h1>
          <dl className="mt-6 grid grid-cols-3 gap-4 text-sm">
            <div><dt className="text-white/60">Room</dt><dd className="mt-0.5 text-lg font-semibold num">{user.room}</dd></div>
            <div><dt className="text-white/60">Check-out</dt><dd className="mt-0.5 font-semibold">{user.stay?.checkOut} · 11:00</dd></div>
            <div><dt className="text-white/60">Wi-Fi</dt><dd className="mt-0.5 font-semibold">Aurelia-Guest</dd></div>
          </dl>
        </div>
      </section>

      {toast && (
        <div role="status" className="fade-up flex items-center justify-between gap-3 rounded-2xl border border-[var(--st-done)]/30 bg-[var(--st-done-bg)] px-4 py-3 text-sm text-[var(--st-done)]">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss" className="font-semibold">✕</button>
        </div>
      )}

      {/* quick requests */}
      <section aria-labelledby="quick">
        <h2 id="quick" className="text-lg font-semibold">What can we bring you?</h2>
        <div className="mt-3">
          <QuickRequests guest={user} onCreated={(_, ref) => setToast(`Request ${ref} sent. You’ll see updates here.`)} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); router.push(`/stay/concierge${ask.trim() ? `?ask=${encodeURIComponent(ask.trim())}` : ""}`); }}
              className="mt-3 flex gap-2">
          <label htmlFor="ask" className="sr-only">Ask the concierge</label>
          <input id="ask" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Something else? Ask the concierge…"
                 className="h-12 min-w-0 flex-1 rounded-full border border-line bg-surface px-5 text-[0.95rem]" />
          <button className="h-12 rounded-full bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-2">Ask</button>
        </form>
      </section>

      {/* live requests */}
      <section aria-labelledby="mine">
        <div className="flex items-baseline justify-between">
          <h2 id="mine" className="text-lg font-semibold">Your requests</h2>
          <Link href="/stay/requests" className="text-sm font-medium text-forest hover:underline">See all</Link>
        </div>
        <div className="mt-3 space-y-2.5">
          {active.length === 0 && recent.length === 0 && <p className="text-sm text-muted">Nothing yet. Anything you ask for will show up here with live updates.</p>}
          {active.map((r) => <GuestRequestCard key={r.id} r={r} guest={user} />)}
          {recent.map((r) => <GuestRequestCard key={r.id} r={r} guest={user} />)}
        </div>
      </section>

      {/* today */}
      <section aria-labelledby="today">
        <div className="flex items-baseline justify-between">
          <h2 id="today" className="text-lg font-semibold">Open today</h2>
          <Link href="/stay/hotel" className="text-sm font-medium text-forest hover:underline">Explore the hotel</Link>
        </div>
        <ul className="card mt-3 divide-y divide-line">
          {TODAY.map((t) => (
            <li key={t.name} className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
              <span><span className="font-medium">{t.name}</span> <span className="text-muted">· {t.where}</span></span>
              <span className="text-ink-2 num">{t.hours}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
