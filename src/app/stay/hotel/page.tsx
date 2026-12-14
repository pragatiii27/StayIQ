"use client";

import { GuestExplore } from "@/components/guest/GuestExplore";
import { Loading } from "@/components/ui";
import { AURELIA } from "@/lib/demo/aurelia";
import { useSession } from "@/lib/demo/store";

export default function HotelPage() {
  const { user } = useSession();
  if (!user?.room) return <Loading />;
  const places = AURELIA.floors.flatMap((f) => f.amenities.filter((a) => a.guestVisible).map((a) => ({ ...a, floor: f.name })));

  return (
    <div className="space-y-8">
      <GuestExplore room={user.room} />
      <section aria-labelledby="places">
        <h2 id="places" className="text-lg font-semibold">Places & hours</h2>
        <ul className="card mt-3 divide-y divide-line">
          {places.map((p) => (
            <li key={p.slug} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3.5 text-sm">
              <span><span className="font-medium">{p.name}</span> <span className="text-muted">· {p.floor}</span></span>
              <span className="text-ink-2 num">{p.hours}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
