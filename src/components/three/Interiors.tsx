"use client";

/**
 * Furnished interiors for the hotel model: each space reads as what it is when the camera flies in.
 * Low-poly and procedural. Every floor gets its own material set so the floor cutaway can fade it independently.
 */
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { AmenityKind } from "@/lib/demo/aurelia";

const mk = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.04, transparent: true, ...o });
  m.userData.base = o.opacity ?? 1;
  return m;
};

export type FloorMats = ReturnType<typeof makeMats>;
export function makeMats(dusk: boolean) {
  return {
    wood: mk("#8a6a4f", { roughness: 0.7 }),
    woodLight: mk("#b89470", { roughness: 0.7 }),
    fabric: mk("#ece4d6"),
    fabricWarm: mk("#c9a98a"),
    dark: mk("#34302d"),
    brass: mk("#b48f5a", { metalness: 0.6, roughness: 0.35 }),
    leaf: mk("#3f6b4f", { roughness: 0.9, flatShading: true }),
    wall: mk("#f3ede2", { opacity: 0.5, roughness: 0.4 }),
    rug: mk("#7d5a4a", { roughness: 1 }),
    light: mk("#fff1d6", { emissive: "#ffc77f", emissiveIntensity: dusk ? 2.4 : 0.5 }),
    water: mk("#5fc4d4", { emissive: "#3fb3c8", emissiveIntensity: dusk ? 0.9 : 0.2, roughness: 0.1 }),
    screen: mk("#1f2a33", { emissive: "#4b7aa6", emissiveIntensity: dusk ? 0.8 : 0.2 }),
  };
}

export function useFloorMats(dusk: boolean) {
  return useMemo(() => makeMats(dusk), [dusk]);
}

/** n evenly spaced values from 0 to 1 */
const spread = (n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0.5 : i / (n - 1)));

// shared geometries (geometry sharing is safe; materials are per floor)
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
  sphere: new THREE.SphereGeometry(0.5, 16, 12),
  ico: new THREE.IcosahedronGeometry(0.5, 1),
};

function B({ m, p, s }: { m: THREE.Material; p: [number, number, number]; s: [number, number, number] }) {
  return <mesh geometry={G.box} material={m} position={p} scale={s} castShadow receiveShadow />;
}
function C({ m, p, s }: { m: THREE.Material; p: [number, number, number]; s: [number, number, number] }) {
  return <mesh geometry={G.cyl} material={m} position={p} scale={s} castShadow />;
}
function S({ m, p, r, geo = "sphere" }: { m: THREE.Material; p: [number, number, number]; r: number; geo?: "sphere" | "ico" }) {
  return <mesh geometry={geo === "ico" ? G.ico : G.sphere} material={m} position={p} scale={r * 2} castShadow />;
}

/** A selectable space: floor tile + light partitions, furniture as children. */
export function Zone({ x, z, w, d, tint, selected, interactive, onClick, label, walls = true, mats, children }: {
  x: number; z: number; w: number; d: number; tint: string; selected: boolean; interactive: boolean;
  onClick?: () => void; label: string; walls?: boolean; mats: FloorMats; children?: ReactNode;
}) {
  const [hover, setHover] = useState(false);
  const tile = useMemo(() => mk(tint, { roughness: 0.85, emissive: "#d9b77c", emissiveIntensity: 0 }), [tint]);
  useFrame(() => {
    const t = selected ? 0.45 : hover ? 0.25 : 0;
    tile.emissiveIntensity += (t - tile.emissiveIntensity) * 0.15;
  });
  const ev = interactive ? {
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick?.(); },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { setHover(false); document.body.style.cursor = ""; },
  } : {};
  return (
    <group position={[x, 0.14, z]} name={label} {...ev}>
      <mesh geometry={G.box} material={tile} position={[0, 0.02, 0]} scale={[w, 0.04, d]} receiveShadow />
      {walls && (
        <>
          <mesh geometry={G.box} material={mats.wall} position={[0, 0.27, -d / 2]} scale={[w, 0.5, 0.03]} />
          <mesh geometry={G.box} material={mats.wall} position={[-w / 2, 0.27, 0]} scale={[0.03, 0.5, d]} />
          <mesh geometry={G.box} material={mats.wall} position={[w / 2, 0.27, 0]} scale={[0.03, 0.5, d]} />
        </>
      )}
      <group position-y={0.04}>{children}</group>
    </group>
  );
}

// ───────────────────────── furniture sets ─────────────────────────
export function Furnish({ kind, w, d, mats, detail }: { kind: AmenityKind; w: number; d: number; mats: FloorMats; detail: boolean }) {
  if (!detail) return null;
  const M = mats;
  switch (kind) {
    case "restaurant": {
      const out: ReactNode[] = [];
      const cols = Math.max(1, Math.floor((w - 0.4) / 0.85)), rows = Math.max(1, Math.floor((d - 0.4) / 0.85));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = -w / 2 + 0.45 + i * ((w - 0.9) / Math.max(1, cols - 1));
        const z = -d / 2 + 0.45 + j * ((d - 0.9) / Math.max(1, rows - 1));
        out.push(
          <group key={`${i}-${j}`} position={[x, 0, z]}>
            <C m={M.woodLight} p={[0, 0.2, 0]} s={[0.36, 0.04, 0.36]} />
            <C m={M.dark} p={[0, 0.1, 0]} s={[0.05, 0.2, 0.05]} />
            {[[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].map(([cx, cz], k) => <B key={k} m={M.fabricWarm} p={[cx, 0.1, cz]} s={[0.13, 0.2, 0.13]} />)}
            <S m={M.light} p={[0, 0.95, 0]} r={0.06} />
          </group>,
        );
      }
      return <>{out}</>;
    }
    case "bar":
      return (
        <>
          <B m={M.dark} p={[0, 0.2, -d / 2 + 0.55]} s={[w * 0.75, 0.4, 0.3]} />
          <B m={M.brass} p={[0, 0.41, -d / 2 + 0.55]} s={[w * 0.77, 0.02, 0.34]} />
          <B m={M.wood} p={[0, 0.45, -d / 2 + 0.1]} s={[w * 0.8, 0.8, 0.1]} />
          <B m={M.light} p={[0, 0.62, -d / 2 + 0.16]} s={[w * 0.7, 0.03, 0.02]} />
          {spread(Math.max(2, Math.floor(w / 0.45))).map((t, i) => (
            <C key={i} m={M.brass} p={[-w * 0.33 + t * w * 0.66, 0.14, -d / 2 + 0.9]} s={[0.12, 0.28, 0.12]} />
          ))}
          {[-w / 4, w / 4].map((x) => (
            <group key={x} position={[x, 0, d / 4]}>
              <B m={M.fabricWarm} p={[0, 0.1, 0]} s={[0.8, 0.2, 0.35]} />
              <C m={M.wood} p={[0, 0.12, 0.45]} s={[0.35, 0.04, 0.35]} />
            </group>
          ))}
        </>
      );
    case "spa":
      return (
        <>
          {Array.from({ length: Math.max(2, Math.floor((w - 1.6) / 0.75)) }, (_, i) => (
            <group key={i} position={[-w / 2 + 0.6 + i * 0.75, 0, -d / 2 + 0.75]}>
              <B m={M.wood} p={[0, 0.12, 0]} s={[0.4, 0.24, 0.85]} />
              <B m={M.fabric} p={[0, 0.26, 0]} s={[0.38, 0.05, 0.8]} />
              <S m={M.light} p={[0, 0.7, -0.35]} r={0.04} />
            </group>
          ))}
          <mesh geometry={G.box} material={M.water} position={[w / 2 - 1.0, 0.03, d / 4]} scale={[1.3, 0.04, 1.0]} />
          <B m={M.woodLight} p={[w / 2 - 1.0, 0.02, d / 4 + 0.65]} s={[1.5, 0.04, 0.25]} />
          <S m={M.leaf} p={[-w / 2 + 0.35, 0.3, d / 2 - 0.35]} r={0.22} geo="ico" />
          <S m={M.leaf} p={[0, 0.3, d / 2 - 0.35]} r={0.2} geo="ico" />
        </>
      );
    case "fitness":
      return (
        <>
          {Array.from({ length: Math.max(2, Math.floor((w - 0.6) / 0.6)) }, (_, i) => (
            <group key={i} position={[-w / 2 + 0.5 + i * 0.6, 0, -d / 2 + 0.6]}>
              <B m={M.dark} p={[0, 0.06, 0]} s={[0.3, 0.12, 0.75]} />
              <B m={M.dark} p={[0, 0.3, -0.3]} s={[0.3, 0.4, 0.05]} />
              <B m={M.screen} p={[0, 0.48, -0.27]} s={[0.2, 0.1, 0.02]} />
            </group>
          ))}
          <B m={M.rug} p={[0, 0.01, d / 4]} s={[w * 0.5, 0.02, d * 0.3]} />
          <B m={M.dark} p={[w / 2 - 0.4, 0.15, d / 4]} s={[0.25, 0.3, d * 0.4]} />
        </>
      );
    case "lobby":
      return (
        <>
          <B m={M.rug} p={[0, 0.01, 0.1]} s={[w * 0.6, 0.02, d * 0.55]} />
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * w * 0.22, 0, 0.1]}>
              <B m={M.fabric} p={[0, 0.1, 0]} s={[0.4, 0.2, 1.1]} />
              <B m={M.fabric} p={[sx * 0.16, 0.25, 0]} s={[0.1, 0.3, 1.1]} />
            </group>
          ))}
          <C m={M.wood} p={[0, 0.12, 0.1]} s={[0.6, 0.06, 0.6]} />
          <S m={M.light} p={[0, 1.1, 0.1]} r={0.18} />
          <C m={M.brass} p={[0, 1.25, 0.1]} s={[0.02, 0.3, 0.02]} />
          <S m={M.leaf} p={[-w / 2 + 0.4, 0.35, -d / 2 + 0.4]} r={0.28} geo="ico" />
          <S m={M.leaf} p={[w / 2 - 0.4, 0.35, -d / 2 + 0.4]} r={0.28} geo="ico" />
          <C m={M.dark} p={[-w / 2 + 0.4, 0.1, -d / 2 + 0.4]} s={[0.25, 0.2, 0.25]} />
          <C m={M.dark} p={[w / 2 - 0.4, 0.1, -d / 2 + 0.4]} s={[0.25, 0.2, 0.25]} />
        </>
      );
    case "reception":
    case "concierge":
      return (
        <>
          <B m={M.wood} p={[0, 0.2, 0]} s={[w * 0.75, 0.4, 0.3]} />
          <B m={M.brass} p={[0, 0.41, 0]} s={[w * 0.77, 0.02, 0.34]} />
          <S m={M.light} p={[w * 0.25, 0.5, 0]} r={0.05} />
          <B m={M.screen} p={[-w * 0.15, 0.5, -0.05]} s={[0.22, 0.14, 0.02]} />
        </>
      );
    case "conference":
      return (
        <>
          <B m={M.woodLight} p={[0, 0.24, 0]} s={[w * 0.65, 0.04, Math.min(0.9, d * 0.35)]} />
          <B m={M.dark} p={[0, 0.11, 0]} s={[w * 0.5, 0.22, 0.1]} />
          {spread(Math.max(2, Math.floor((w * 0.6) / 0.4))).map((t, i) => {
            const x = -w * 0.3 + t * w * 0.6;
            return (
              <group key={i}>
                <B m={M.dark} p={[x, 0.12, -Math.min(0.9, d * 0.35) / 2 - 0.15]} s={[0.16, 0.24, 0.16]} />
                <B m={M.dark} p={[x, 0.12, Math.min(0.9, d * 0.35) / 2 + 0.15]} s={[0.16, 0.24, 0.16]} />
              </group>
            );
          })}
          <B m={M.screen} p={[-w / 2 + 0.06, 0.6, 0]} s={[0.03, 0.45, Math.min(1.4, d * 0.6)]} />
        </>
      );
    case "service":
      return (
        <>
          {[-1, 0, 1].map((i) => <B key={i} m={M.dark} p={[i * w * 0.28, 0.3, -d / 2 + 0.2]} s={[w * 0.22, 0.6, 0.25]} />)}
        </>
      );
    default:
      return null;
  }
}

/** Guest room: bed, headboard, pillows, nightstand lamp; suites add a sofa. */
export function RoomFurniture({ w, d, mats, suite, detail, lit }: { w: number; d: number; mats: FloorMats; suite: boolean; detail: boolean; lit: boolean }) {
  if (!detail) return null;
  const M = mats;
  const bx = suite ? -w / 4 : 0;
  return (
    <>
      <B m={M.wood} p={[bx, 0.16, -d / 2 + 0.06]} s={[0.62, 0.32, 0.04]} />
      <B m={M.fabric} p={[bx, 0.08, -d / 2 + 0.38]} s={[0.56, 0.16, 0.6]} />
      <B m={M.fabricWarm} p={[bx, 0.17, -d / 2 + 0.52]} s={[0.56, 0.03, 0.3]} />
      <B m={M.fabric} p={[bx - 0.13, 0.18, -d / 2 + 0.15]} s={[0.2, 0.06, 0.1]} />
      <B m={M.fabric} p={[bx + 0.13, 0.18, -d / 2 + 0.15]} s={[0.2, 0.06, 0.1]} />
      <B m={M.wood} p={[bx + 0.4, 0.08, -d / 2 + 0.12]} s={[0.12, 0.16, 0.12]} />
      {lit && <S m={M.light} p={[bx + 0.4, 0.22, -d / 2 + 0.12]} r={0.035} />}
      {suite && (
        <group position={[w / 4, 0, 0]}>
          <B m={M.fabricWarm} p={[0, 0.08, -0.1]} s={[0.8, 0.16, 0.3]} />
          <C m={M.woodLight} p={[0, 0.1, 0.25]} s={[0.3, 0.04, 0.3]} />
        </group>
      )}
    </>
  );
}
