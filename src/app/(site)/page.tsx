import { ButtonLink, Card } from "@/components/ui";
import { Hero3D } from "@/components/site/Hero3D";

export default function Home() {
  return (
    <>
      <Hero3D />

      {/* ───── Product in one glance ───── */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="kicker">One request, end to end</p>
          <h2 className="font-display mt-4 text-4xl sm:text-5xl">The guest asks. The right team sees it. Instantly.</h2>
          <p className="mt-5 max-w-md text-ink-2">No phone tag, no paper slips. Every request is tracked from the moment it’s asked to the moment it’s rated.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/login" size="lg">Try the live demo</ButtonLink>
            <ButtonLink href="/contact" size="lg" variant="secondary">Talk to us</ButtonLink>
          </div>
        </div>
        <HeroPreview />
      </section>

      {/* ───── How it works ───── */}
      <section id="how" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="kicker">How it works</p>
          <h2 className="font-display mt-4 max-w-2xl text-4xl sm:text-5xl">From “can I get…” to done, without a single phone call.</h2>
          <ol className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              { n: "1", t: "The guest asks", d: "Tap a quick request or just type it to the concierge: “the AC is leaking”, “two extra towels”, “table for two at 8”." },
              { n: "2", t: "STAYIQ routes it", d: "It works out what’s needed, which team owns it and how urgent it is. Safety issues jump the queue automatically." },
              { n: "3", t: "The team resolves it", d: "Staff accept and close it from their phone. The guest sees every step live. Every request counts toward your reports." },
            ].map((s) => (
              <li key={s.n}>
                <span className="font-display text-5xl text-brass">{s.n}</span>
                <p className="mt-3 text-lg font-semibold">{s.t}</p>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───── Guests ───── */}
      <section id="guests" className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2">
        <GuestPhone />
        <div>
          <p className="kicker">For guests</p>
          <h2 className="font-display mt-4 text-4xl sm:text-5xl">Everything about their stay, in their pocket.</h2>
          <ul className="mt-8 space-y-5">
            <Point t="One-tap requests" d="Towels, cleaning, breakfast, a taxi — no call, no waiting on hold." />
            <Point t="A concierge that doesn’t make things up" d="Answers hours, prices and policies only from your verified hotel information. If it doesn’t know, it asks your team." />
            <Point t="Live status" d="Received → in progress → done, with the name of who’s handling it." />
            <Point t="Find their way" d="Restaurants, spa, pool and gym with today’s hours and an interactive floor map." />
          </ul>
        </div>
      </section>

      {/* ───── Teams ───── */}
      <section id="teams" className="bg-forest text-white">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <p className="kicker !text-[#d9c39a]">For your teams</p>
          <h2 className="font-display mt-4 max-w-3xl text-4xl sm:text-5xl">One queue per team. One view for the manager.</h2>
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <div className="rounded-[var(--radius)] border border-white/15 bg-white/[0.04] p-7">
              <p className="text-lg font-semibold">Staff</p>
              <p className="mt-1 text-sm text-white/70">Housekeeping, engineering, front desk, in-room dining, concierge</p>
              <ul className="mt-6 space-y-3 text-[0.95rem] text-white/90">
                <li>— Only their department’s work, sorted by urgency</li>
                <li>— Accept, start, finish in two taps</li>
                <li>— Time-to-target on every request</li>
                <li>— Private team notes the guest never sees</li>
                <li>— Floor map showing where requests are</li>
              </ul>
            </div>
            <div className="rounded-[var(--radius)] border border-white/15 bg-white/[0.04] p-7">
              <p className="text-lg font-semibold">Managers</p>
              <p className="mt-1 text-sm text-white/70">General manager, department heads</p>
              <ul className="mt-6 space-y-3 text-[0.95rem] text-white/90">
                <li>— Live open work and urgent issues across the hotel</li>
                <li>— Response time, resolution time and on-time rate</li>
                <li>— Guest ratings per department</li>
                <li>— Plain-language insights, each with the numbers behind it</li>
                <li>— Export to CSV for your own reports</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ───── Trust ───── */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <p className="kicker">Built for real operations</p>
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "Private by hotel", d: "Each hotel’s data is isolated at the database level. Guests only ever see their own requests." },
            { t: "AI with guardrails", d: "Safety rules always win. AI can’t invent prices or hours, or mark things urgent on its own." },
            { t: "Works without AI", d: "If the AI service is down, rules-based routing keeps every request moving." },
            { t: "Full history", d: "Every change is logged — who did what, and when." },
          ].map((x) => (
            <div key={x.t}>
              <p className="font-semibold">{x.t}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───── CTA ───── */}
      <section className="mx-auto max-w-6xl px-5 pb-24">
        <Card className="flex flex-col items-start justify-between gap-6 p-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-4xl">See it with a real request.</h2>
            <p className="mt-2 text-ink-2">Open the guest app and the staff app in two tabs and watch it move.</p>
          </div>
          <ButtonLink href="/login" size="lg">Open the live demo</ButtonLink>
        </Card>
      </section>
    </>
  );
}

function Point({ t, d }: { t: string; d: string }) {
  return (
    <li className="flex gap-4">
      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brass" />
      <div>
        <p className="font-semibold">{t}</p>
        <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-2">{d}</p>
      </div>
    </li>
  );
}

/* Static previews of the real screens (same components’ look, illustrative content). */
function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md fade-up [animation-delay:.1s]" aria-label="Preview of a guest request moving to the housekeeping team">
      <Card className="p-5">
        <p className="text-xs text-muted">Room 402 · Concierge</p>
        <div className="mt-4 space-y-3 text-sm">
          <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-white">Could I get two extra towels please?</p>
          <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-sand px-4 py-2.5">Done. I’ve sent this to Housekeeping. Reference SR-000214. Expected within the hour.</p>
        </div>
      </Card>
      <Card className="relative -mt-3 ml-8 p-5 sm:ml-16">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-muted">Housekeeping queue</p>
          <span className="flex items-center gap-1.5 text-xs text-[var(--st-done)]"><span className="live-dot h-1.5 w-1.5 rounded-full bg-current" />Live</span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-3">
          <div>
            <p className="text-sm font-semibold">Towels request</p>
            <p className="text-xs text-muted">Room 402 · just now · 59 min left</p>
          </div>
          <span className="rounded-full bg-forest px-3 py-1.5 text-xs font-semibold text-white">Accept</span>
        </div>
      </Card>
    </div>
  );
}

function GuestPhone() {
  return (
    <div className="mx-auto w-[300px] rounded-[2.6rem] border border-line bg-ink p-2.5 shadow-[0_30px_60px_-30px_rgba(27,26,23,.45)]" aria-hidden>
      <div className="overflow-hidden rounded-[2.1rem] bg-paper">
        <div className="bg-forest px-5 pb-6 pt-8 text-white">
          <p className="text-xs text-white/70">The Aurelia Grand</p>
          <p className="font-display mt-1 text-3xl">Good evening, Meera</p>
          <p className="mt-1 text-xs text-white/70">Room 402 · check-out Thu 11:00</p>
        </div>
        <div className="space-y-3 p-4">
          <div className="grid grid-cols-3 gap-2 text-center text-[0.7rem] font-medium">
            {["Towels", "Cleaning", "Breakfast", "Fix issue", "Taxi", "Late out"].map((x) => (
              <span key={x} className="rounded-xl border border-line bg-surface py-3">{x}</span>
            ))}
          </div>
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">AC leaking</p>
              <span className="rounded-full px-2 py-0.5 text-[0.65rem] font-semibold" style={{ color: "var(--st-work)", background: "var(--st-work-bg)" }}>In progress</span>
            </div>
            <p className="mt-1 text-xs text-muted">Kenji from Engineering is on the way</p>
          </div>
        </div>
      </div>
    </div>
  );
}
