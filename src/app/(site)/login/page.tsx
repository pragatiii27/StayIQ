"use client";

import { useRouter } from "next/navigation";
import { Avatar, Card } from "@/components/ui";
import { homeFor } from "@/lib/auth/permissions";
import { DEPARTMENT_LABEL, PEOPLE } from "@/lib/demo/people";
import { isLive, resetDemo, signIn } from "@/lib/demo/store";

const GROUPS = [
  { title: "Guests", hint: "Request services, chat with the concierge, track progress.", ids: ["guest-meera", "guest-daniel"] },
  { title: "Staff", hint: "Each sees only their own department’s work.", ids: ["staff-tomas", "staff-kenji", "staff-riya", "staff-arun", "staff-lea"] },
  { title: "Management", hint: "Live overview, performance and reports.", ids: ["mgr-sofia"] },
];

export default function Login() {
  const router = useRouter();
  const go = (id: string) => {
    const p = PEOPLE.find((x) => x.id === id)!;
    signIn(id);
    router.push(homeFor(p.role));
  };

  return (
    <section className="mx-auto max-w-4xl px-5 py-16">
      <p className="kicker">Live demo · The Aurelia Grand</p>
      <h1 className="font-display mt-4 text-5xl">Sign in as…</h1>
      <p className="mt-3 max-w-xl text-ink-2">
        Pick anyone below. Tip: open a guest in one tab and their department’s staff in another — requests move between them live.
      </p>

      <div className="mt-12 space-y-10">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{g.title}</h2>
              <p className="text-sm text-muted">{g.hint}</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.ids.map((id) => {
                const p = PEOPLE.find((x) => x.id === id)!;
                const sub = p.role === "guest" ? `Room ${p.room} · until ${p.stay?.checkOut}` : p.department ? DEPARTMENT_LABEL[p.department] : p.title;
                return (
                  <button key={id} onClick={() => go(id)} className="card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:border-forest/40">
                    <Avatar name={p.name} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block text-sm leading-snug text-muted">{sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {isLive() ? (
        <Card className="mt-14 flex flex-wrap items-center gap-3 bg-sand/60 p-5 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden />Live data · Supabase</span>
          <p className="max-w-xl text-ink-2">Every request is stored in Postgres and Row Level Security decides who sees it: guests see only their own, staff only their department, the manager everything. Changes show up within seconds, even across devices. You get a private guest session, with no password needed.</p>
        </Card>
      ) : (
        <Card className="mt-14 flex flex-wrap items-center justify-between gap-4 bg-sand/60 p-5 text-sm">
          <p className="max-w-lg text-ink-2">Demo mode: data is stored in this browser only. Set the Supabase variables to run on a real database.</p>
          <button onClick={() => { resetDemo(); }} className="font-semibold text-forest underline-offset-4 hover:underline">Reset demo data</button>
        </Card>
      )}
    </section>
  );
}
