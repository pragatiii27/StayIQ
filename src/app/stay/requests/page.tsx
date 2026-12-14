"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GuestRequestCard, activeFirst } from "@/components/guest/GuestRequestCard";
import { Empty, Loading } from "@/components/ui";
import { guestView, isOpen } from "@/lib/demo/model";
import { useDemo, useSession } from "@/lib/demo/store";

export default function RequestsPage() {
  return <Suspense fallback={<Loading />}><Requests /></Suspense>;
}

function Requests() {
  const { user } = useSession();
  const data = useDemo();
  const focus = useSearchParams().get("r");
  if (!user || !data) return <Loading />;
  const mine = guestView(data, user).sort(activeFirst);
  const active = mine.filter(isOpen);
  const past = mine.filter((r) => !isOpen(r));

  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl">Your requests</h1>
      <section aria-labelledby="active">
        <h2 id="active" className="text-sm font-semibold text-muted">In progress</h2>
        <div className="mt-3 space-y-2.5">
          {active.length ? active.map((r) => <GuestRequestCard key={r.id} r={r} guest={user} defaultOpen={r.id === focus} />)
            : <Empty title="Nothing in progress">Use the home screen or the concierge to ask for anything.</Empty>}
        </div>
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past">
          <h2 id="past" className="text-sm font-semibold text-muted">Earlier this stay</h2>
          <div className="mt-3 space-y-2.5">
            {past.map((r) => <GuestRequestCard key={r.id} r={r} guest={user} defaultOpen={r.id === focus} />)}
          </div>
        </section>
      )}
    </div>
  );
}
