"use client";

import { useMemo } from "react";
import { HotelExplorer } from "@/components/three/explorer/HotelExplorer";
import { toMapRequest } from "@/components/three/explorer/layout";
import { Loading } from "@/components/ui";
import type { MapRequest } from "@/lib/demo/aurelia";
import { isOpen, staffView } from "@/lib/demo/model";
import { useDemo, useSession } from "@/lib/demo/store";

export default function OpsMap() {
  const { user } = useSession();
  const data = useDemo();
  const pins = useMemo(
    () => (user && data ? staffView(data, user).filter(isOpen).map(toMapRequest).filter((x): x is MapRequest => !!x) : []),
    [user, data],
  );
  if (!user || !data) return <Loading />;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-4xl">Floor map</h1>
        <p className="mt-1 text-sm text-muted">{pins.length} open request{pins.length === 1 ? "" : "s"} you can act on, by location. Red dot on a floor = work waiting there.</p>
      </div>
      <HotelExplorer mode="staff" requests={pins} openHref={(r) => `/ops?r=${r.id}`} />
    </div>
  );
}
