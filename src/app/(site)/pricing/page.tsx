import type { Metadata } from "next";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing" };

const PLANS = [
  { name: "Boutique", price: "$4", per: "per room / month", note: "Up to 60 rooms",
    items: ["Guest app + concierge", "Staff queues for 5 departments", "Floor map", "Manager dashboard", "Email support"] },
  { name: "Professional", price: "$6", per: "per room / month", note: "60–400 rooms", featured: true,
    items: ["Everything in Boutique", "AI concierge with your hotel’s knowledge", "SLA targets per department", "CSV export + scheduled reports", "Priority support"] },
  { name: "Group", price: "Custom", per: "", note: "Multiple properties",
    items: ["Everything in Professional", "Group-wide reporting", "Single sign-on", "Custom integrations (PMS)", "Dedicated onboarding"] },
];

const FAQ = [
  { q: "Do guests need to download an app?", a: "No. The guest app opens in the browser from a QR code in the room or the check-in email." },
  { q: "What if the AI is wrong?", a: "It can only answer from information your team has verified, and safety rules always override it. Staff can change any routing." },
  { q: "Does it work if the AI service is down?", a: "Yes. Rules-based routing takes over and every request still reaches the right team." },
  { q: "How long does setup take?", a: "A typical hotel is live in a week: rooms, departments, staff accounts and your hotel information." },
];

export default function Pricing() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <p className="kicker">Pricing</p>
      <h1 className="font-display mt-4 text-5xl sm:text-6xl">Simple, per room.</h1>
      <p className="mt-4 max-w-xl text-ink-2">Example pricing for this demo. Every plan includes unlimited staff accounts and guests.</p>

      <div className="mt-14 grid gap-5 lg:grid-cols-3">
        {PLANS.map((p) => (
          <Card key={p.name} className={`flex flex-col p-7 ${p.featured ? "ring-2 ring-forest" : ""}`}>
            <div className="flex items-center justify-between">
              <p className="text-lg font-semibold">{p.name}</p>
              {p.featured && <span className="rounded-full bg-forest-tint px-2.5 py-1 text-xs font-semibold text-forest">Most hotels</span>}
            </div>
            <p className="mt-1 text-sm text-muted">{p.note}</p>
            <p className="mt-6"><span className="font-display text-5xl">{p.price}</span> <span className="text-sm text-muted">{p.per}</span></p>
            <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink-2">
              {p.items.map((i) => <li key={i} className="flex gap-2"><span className="text-forest">✓</span>{i}</li>)}
            </ul>
            <ButtonLink href="/contact" variant={p.featured ? "primary" : "secondary"} className="mt-8">
              {p.price === "Custom" ? "Contact us" : "Start with a demo"}
            </ButtonLink>
          </Card>
        ))}
      </div>

      <div className="mt-24 grid gap-10 lg:grid-cols-[1fr_2fr]">
        <h2 className="font-display text-4xl">Questions</h2>
        <dl className="divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <div key={f.q} className="py-5">
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-2 text-ink-2">{f.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
