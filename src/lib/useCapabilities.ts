"use client";

import { useEffect, useState } from "react";

export type Capabilities = { ready: boolean; webgl: boolean; reducedMotion: boolean; lowPower: boolean };

/** Decides whether to render 3D, and at what quality. Server render assumes "no 3D" (poster first). */
export function useCapabilities(): Capabilities {
  const [caps, setCaps] = useState<Capabilities>({ ready: false, webgl: false, reducedMotion: false, lowPower: false });
  useEffect(() => {
    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch { webgl = false; }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const lowPower =
      window.matchMedia("(max-width: 768px)").matches ||
      (nav.hardwareConcurrency ?? 8) <= 4 ||
      (nav.deviceMemory ?? 8) <= 4 ||
      !!nav.connection?.saveData;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser capability probe
    setCaps({ ready: true, webgl, reducedMotion, lowPower });
  }, []);
  return caps;
}
