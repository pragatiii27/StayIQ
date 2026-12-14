"use client";

/**
 * Home hero film: the hotel at twilight, driven by scroll (refs 01 · 03 · 05).
 * Scroll moves the camera along a path; the mouse adds parallax; dragging swings around the tower.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { MapRequest } from "@/lib/demo/aurelia";
import HotelScene from "./HotelScene";

type V3 = [number, number, number];
type Key = { p: number; pos: V3; tgt: V3 };

// Camera stops (building at the origin, ~12 units tall)
const KEYS: Key[] = [
  { p: 0.0, pos: [28, 9, 32], tgt: [-7, 5.2, 0] },       // twilight wide, building on the right
  { p: 0.25, pos: [14, 14.6, 19], tgt: [-6, 10.6, -0.6] }, // rooftop infinity pool (pool on the right)
  { p: 0.5, pos: [-23, 9, 21], tgt: [6.5, 6, 0] },      // along the facade (building left, text right)
  { p: 0.75, pos: [13, 16, 17], tgt: [-6, 6, 0] },  // floors lift: look inside (building right)
  { p: 1.0, pos: [33, 12, 39], tgt: [-8, 5.4, 0] },       // pull back
];

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function ScrollRig({ progress, intro }: { progress: { current: number }; intro: boolean }) {
  const { camera, gl, pointer, size } = useThree();
  const cur = useRef(progress.current);
  const mouse = useRef(new THREE.Vector2());
  const yaw = useRef(0);
  const drag = useRef<{ x: number } | null>(null);
  const t0 = useRef<number | null>(null);
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), far: new THREE.Vector3(70, 46, 80) }), []);

  // drag to swing around the tower (mouse only — touch keeps scrolling the page)
  useEffect(() => {
    const el = gl.domElement;
    const down = (e: PointerEvent) => { if (e.pointerType === "mouse") { drag.current = { x: e.clientX }; el.style.cursor = "grabbing"; } };
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      yaw.current = Math.max(-1.3, Math.min(1.3, yaw.current - (e.clientX - drag.current.x) * 0.006));
      drag.current.x = e.clientX;
    };
    const up = () => { drag.current = null; el.style.cursor = ""; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [gl]);

  useFrame(({ clock }, dt) => {
    if (t0.current === null) t0.current = clock.elapsedTime;
    cur.current += (progress.current - cur.current) * (1 - Math.pow(0.0015, dt));
    mouse.current.lerp(pointer, 1 - Math.pow(0.02, dt));
    if (!drag.current) yaw.current *= Math.pow(0.12, dt);            // spring back after a drag

    const p = Math.max(0, Math.min(1, cur.current));
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = ease(Math.max(0, Math.min(1, ((p - a.p) / (b.p - a.p) - 0.08) / 0.84))); // small dwell at each stop

    const aspect = size.width / size.height;
    const wide = aspect > 1.2;
    const fit = aspect < 0.8 ? 1.75 : aspect < 1.2 ? 1.3 : 1;
    // narrow screens: no room for side-by-side framing, so centre the building in every shot
    // (aiming below the building lifts it into the top half, leaving the bottom for the words)
    const aT: V3 = wide ? a.tgt : [0, a.tgt[1] - 3.5, a.tgt[2]];
    const bT: V3 = wide ? b.tgt : [0, b.tgt[1] - 3.5, b.tgt[2]];
    const pos = lerp3(a.pos, b.pos, t), tgt = lerp3(aT, bT, t);

    tmp.tgt.set(...tgt);
    tmp.pos.set(...pos).sub(tmp.tgt).multiplyScalar(fit);
    tmp.pos.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw.current + mouse.current.x * 0.12);
    tmp.pos.add(tmp.tgt);
    tmp.pos.y += mouse.current.y * 0.9;

    if (intro) {
      const k = ease(Math.min(1, (clock.elapsedTime - t0.current) / 3.2));
      tmp.pos.lerpVectors(tmp.far, tmp.pos, k);
    }
    camera.position.copy(tmp.pos);
    camera.lookAt(tmp.tgt);
  });
  return null;
}

/** Giant serif word behind the tower — the layered-type trick from ref 01. */
function Title3D({ progress }: { progress: { current: number } }) {
  const [o, setO] = useState(0.3);
  useFrame(() => {
    const target = progress.current < 0.12 ? 0.3 : progress.current < 0.22 ? 0.12 : 0;
    const q = Math.round(target * 50) / 50;
    if (q !== o) setO(q);
  });
  if (o === 0) return null;
  return (
    <Text font="/fonts/instrument-serif-italic.woff" fontSize={11} position={[-13, 5, -15]} rotation-y={0.72}
          anchorX="center" anchorY="middle" letterSpacing={-0.02} fillOpacity={o} color="#e6cf9b">
      Aurelia
    </Text>
  );
}

export default function HeroScene({ progress, activeLevel, hoverLevel, onFloorHover, onFloorPick, showPins, requests, lowPower, intro, onReady }: {
  progress: { current: number };
  activeLevel: number | null; hoverLevel: number | null;
  onFloorHover: (l: number | null) => void; onFloorPick: (l: number) => void;
  showPins: boolean; requests: MapRequest[]; lowPower: boolean; intro: boolean; onReady: () => void;
}) {
  return (
    <HotelScene mode="showcase" mood="dusk" rig="none" activeLevel={activeLevel} hoverLevel={hoverLevel}
                onFloorHover={onFloorHover} onFloorPick={onFloorPick} showPins={showPins} requests={requests}
                lowPower={lowPower} onReady={onReady}>
      <ScrollRig progress={progress} intro={intro} />
      <Title3D progress={progress} />
    </HotelScene>
  );
}
