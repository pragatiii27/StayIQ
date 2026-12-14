"use client";

/**
 * The Aurelia Grand in 3D — one procedural model used by:
 *   home hero (showcase, dusk) · guest Explore (dusk) · staff floor map (day, request pins)
 * No textures or models to download: glass, windows, water and city are shaders.
 * Floors come from lib/demo/aurelia.ts (same data as the database seed).
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls, ContactShadows, Html, MeshReflectorMaterial, Stars } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { AURELIA, PRIORITY_COLOR, type MapAmenity, type MapFloor, type MapRequest, type MapRoom } from "@/lib/demo/aurelia";
import { Furnish, RoomFurniture, Zone, useFloorMats } from "./Interiors";
import {
  CELL, FLOOR_H, FOOT_D, FOOT_W, GUEST_ROOM, KIND_COLOR, STATUS_COLOR,
  cellCentre, floorY, requestAnchor, roomSize, type Selection,
} from "./explorer/layout";

export type SceneMode = "guest" | "staff" | "showcase";
export type Mood = "dusk" | "day";

export type HotelSceneProps = {
  mode: SceneMode;
  mood?: Mood;
  activeLevel: number | null;
  selection?: Selection;
  onSelect?: (s: Selection) => void;
  onFloor?: (level: number | null) => void;
  renderCard?: (s: NonNullable<Selection>) => ReactNode;
  requests?: MapRequest[];
  guestRoom?: string;
  lowPower?: boolean;
  running?: boolean;
  autoRotate?: boolean;
  intro?: boolean;          // fly in from far away on first load
  framing?: "center" | "right"; // hero puts the building on the right of the text
  onReady?: () => void;
  rig?: "controls" | "none";      // "none": caller supplies its own camera rig as children
  children?: ReactNode;
  showPins?: boolean;             // show request pins outside staff mode (hero story)
  hoverLevel?: number | null;     // floor to light up
  onFloorHover?: (level: number | null) => void;
  onFloorPick?: (level: number) => void;
};

const MOODS = {
  dusk: {
    bg: "#08130f", fog: "#0f241e", fogNear: 70, fogFar: 230,
    skyTop: "#040b09", skyMid: "#0d2822", skyHor: "#c98f55",
    ground: "#06150f", lawn: "#16302a", plinth: "#262621", path: "#38352d",
    glow: 1.2, roomGlow: 0.3, cityGlow: 0.85, slab: "#ddd0b8", frame: "#1d1915",
    hemi: ["#7fa89c", "#0e0b08", 0.5] as const, sun: { color: "#ffc58a", intensity: 1.25, pos: [-24, 7, -10] as const },
    ambient: 0.2, bloom: 0.8,
  },
  day: {
    bg: "#efeae1", fog: "#efeae1", fogNear: 45, fogFar: 120,
    skyTop: "#c9d6e2", skyMid: "#e3e5e3", skyHor: "#f3ece1",
    ground: "#e9e3d7", lawn: "#c7d1bd", plinth: "#e2dccf", path: "#d6cdbd",
    glow: 0.25, roomGlow: 0, cityGlow: 0, slab: "#efe9de", frame: "#5b5048",
    hemi: ["#ffffff", "#bdb4a4", 1.0] as const, sun: { color: "#fff4e2", intensity: 1.6, pos: [14, 22, 12] as const },
    ambient: 0.55, bloom: 0.2,
  },
} as const;

type MoodCfg = (typeof MOODS)[Mood];

const hashGLSL = /* glsl */ `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;

// ───────────────────────── sky ─────────────────────────
function Sky({ m }: { m: MoodCfg }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(m.skyTop) }, uMid: { value: new THREE.Color(m.skyMid) }, uHor: { value: new THREE.Color(m.skyHor) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop, uMid, uHor; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float y = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(-0.03, 0.2, y));
        c = mix(c, uTop, smoothstep(0.2, 0.75, y));
        vec3 sunDir = normalize(vec3(-0.72, 0.04, -0.69));
        float s = max(dot(d, sunDir), 0.0);
        c += uHor * (pow(s, 8.0) * 0.18 + pow(s, 64.0) * 0.6);   // warm glow where the sun has just set
        gl_FragColor = vec4(c, 1.0); }`,
  }), [m]);
  return <mesh material={mat}><sphereGeometry args={[400, 32, 16]} /></mesh>;
}

// ───────────────────────── glass facade (windows in the shader) ─────────────────────────
function useFacadeMaterial(w: number, h: number, d: number, seed: number, m: MoodCfg) {
  return useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    uniforms: {
      uSize: { value: new THREE.Vector3(w, h, d) }, uSeed: { value: seed }, uFade: { value: 1 }, uXray: { value: 0 }, uHi: { value: 0 },
      uGlow: { value: m.glow }, uSkyA: { value: new THREE.Color(m.skyHor) }, uSkyB: { value: new THREE.Color(m.skyMid) },
      uFrame: { value: new THREE.Color(m.frame) }, uStone: { value: new THREE.Color(m.slab) },
    },
    vertexShader: `varying vec3 vPos; varying vec3 vN; varying vec3 vWorld;
      void main(){ vPos = position; vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uSize, uSkyA, uSkyB, uFrame, uStone; uniform float uSeed, uFade, uXray, uGlow, uHi;
      varying vec3 vPos; varying vec3 vN; varying vec3 vWorld;
      ${hashGLSL}
      void main(){
        vec3 n = normalize(vN);
        if (abs(n.y) > 0.5) discard;
        float u = abs(n.x) > 0.5 ? vPos.z + uSize.z : vPos.x + uSize.x;
        float yn = (vPos.y + uSize.y * 0.5) / uSize.y;
        float bayW = 0.55;
        float bay = floor(u / bayW); float fu = fract(u / bayW);
        float mull = 1.0 - step(0.07, fu) * step(fu, 0.93);
        float spandrel = 1.0 - step(0.16, yn);
        float face = abs(n.x) > 0.5 ? (n.x > 0.0 ? 1.0 : 2.0) : (n.z > 0.0 ? 3.0 : 4.0);
        float h = hash(vec2(bay * 1.7 + face * 13.0, uSeed));
        float lit = max(step(0.42, h), uHi);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(V, n), 0.0), 2.5);
        vec3 refl = mix(uSkyA, uSkyB, clamp(yn * 0.6 + fres, 0.0, 1.0));
        vec3 warm = mix(vec3(1.0, 0.74, 0.45), vec3(1.0, 0.88, 0.7), hash(vec2(bay, uSeed + 3.0)));
        // curtains: lit windows have a soft vertical gradient like interior light
        float inner = lit * (0.55 + 0.45 * smoothstep(0.15, 0.9, yn)) * (0.65 + 0.35 * h);
        vec3 col = refl * (0.28 + fres * 0.5) + warm * inner * uGlow;
        float a = mix(0.62 + fres * 0.25, 1.0, max(mull, spandrel));
        col = mix(col, mix(uFrame, vec3(0.85, 0.66, 0.38) * 1.6, uHi), mull * (1.0 - spandrel));
        col = mix(col, uStone, spandrel);
        a = mix(a, max(mull, spandrel) * 0.7, uXray);    // x-ray: keep the frame, clear the glass
        gl_FragColor = vec4(col, a * uFade);
      }`,
  }), [w, h, d, seed, m]);
}

// ───────────────────────── floor parts ─────────────────────────
const stdMat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const mm = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, transparent: true, ...o });
  mm.userData.base = o.opacity ?? 1;
  return mm;
};

function FloorShell({ level, m, hi = false }: { level: number; m: MoodCfg; hi?: boolean }) {
  const roof = level === 7;
  const H = roof ? 0.0 : FLOOR_H - 0.16;
  const slab = useMemo(() => stdMat(m.slab, { roughness: 0.8 }), [m]);
  const trim = useMemo(() => stdMat("#a88454", { metalness: 0.6, roughness: 0.35, emissive: "#a88454", emissiveIntensity: m === MOODS.dusk ? 0.25 : 0 }), [m]);
  const facade = useFacadeMaterial(FOOT_W + 0.2, H, FOOT_D + 0.2, level * 7.31, m);
  const base = m === MOODS.dusk ? 0.25 : 0;
  useFrame(() => {
    const t = hi ? 1 : 0;
    facade.uniforms.uHi.value += (t - facade.uniforms.uHi.value) * 0.15;
    trim.emissiveIntensity += ((hi ? 2.2 : base) - trim.emissiveIntensity) * 0.15;
  });
  return (
    <group>
      {/* slab with a slim projecting edge, like a balcony line */}
      <mesh material={slab} position-y={0.07} castShadow receiveShadow><boxGeometry args={[FOOT_W + 0.7, 0.14, FOOT_D + 0.7]} /></mesh>
      <mesh material={trim} position-y={0.145}><boxGeometry args={[FOOT_W + 0.72, 0.012, FOOT_D + 0.72]} /></mesh>
      {!roof && (
        <mesh material={facade} position-y={0.14 + H / 2} renderOrder={2} userData={{ facade: true }}>
          <boxGeometry args={[FOOT_W + 0.2, H, FOOT_D + 0.2]} />
        </mesh>
      )}
    </group>
  );
}

function PoolWater({ a }: { a: MapAmenity }) {
  const c = cellCentre(a.x, a.y, a.w, a.h);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uFade; varying vec2 vUv;
      float n(vec2 p){ return sin(p.x) * sin(p.y); }
      void main(){ vec2 p = vUv * vec2(10.0, 4.0); float t = uTime * 0.6;
        float c = n(p * 1.7 + vec2(t, t * 0.7)) + 0.6 * n(p * 2.9 - vec2(t * 0.8, -t * 0.5)) + 0.3 * n(p * 5.3 + vec2(-t * 1.3, t));
        float k = pow(abs(c) * 0.5, 0.45);
        vec3 col = mix(vec3(0.05, 0.45, 0.55), vec3(0.45, 1.35, 1.5), 1.0 - k);
        gl_FragColor = vec4(col, uFade); }`,
  }), []);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; });
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position={[c.x, 0.27, c.z]}>
      <planeGeometry args={[a.w * CELL - 0.35, a.h * CELL - 0.35]} />
    </mesh>
  );
}

function Rooftop({ m }: { m: MoodCfg }) {
  const dark = useMemo(() => stdMat("#3b3733"), []);
  const cushion = useMemo(() => stdMat("#e8e0d0"), []);
  const glass = useMemo(() => stdMat("#9fb6c8", { opacity: 0.1, roughness: 0.05 }), []);
  const lamp = useMemo(() => stdMat("#ffe2b0", { emissive: "#ffb867", emissiveIntensity: m === MOODS.dusk ? 2.5 : 0.2 }), [m]);
  return (
    <group position-y={0.14}>
      {/* glass balustrade around the roof */}
      {[[0, FOOT_D / 2 + 0.3, FOOT_W + 0.6, 0.04], [0, -FOOT_D / 2 - 0.3, FOOT_W + 0.6, 0.04], [FOOT_W / 2 + 0.3, 0, 0.04, FOOT_D + 0.6], [-FOOT_W / 2 - 0.3, 0, 0.04, FOOT_D + 0.6]].map(([x, z, w, d], i) => (
        <mesh key={i} material={glass} position={[x, 0.18, z]}><boxGeometry args={[w, 0.36, d]} /></mesh>
      ))}
      {/* loungers on the deck */}
      {[-3.6, -2.6, -1.6, -0.6].map((x) => (
        <group key={x} position={[x, 0, 1.75]}>
          <mesh material={dark} position-y={0.05}><boxGeometry args={[0.45, 0.06, 0.9]} /></mesh>
          <mesh material={cushion} position-y={0.11}><boxGeometry args={[0.4, 0.05, 0.75]} /></mesh>
        </group>
      ))}
      {/* small pavilion */}
      <group position={[4.4, 0, 0]}>
        {[[-0.9, -1.4], [0.9, -1.4], [-0.9, 1.4], [0.9, 1.4]].map(([x, z], i) => <mesh key={i} material={dark} position={[x, 0.55, z]}><boxGeometry args={[0.08, 1.1, 0.08]} /></mesh>)}
        <mesh material={dark} position-y={1.12}><boxGeometry args={[2.1, 0.08, 3.2]} /></mesh>
        <mesh material={lamp} position-y={1.05}><boxGeometry args={[1.6, 0.02, 2.6]} /></mesh>
      </group>
    </group>
  );
}

function Canopy({ m }: { m: MoodCfg }) {
  const dark = useMemo(() => stdMat("#2f2b28", { metalness: 0.4, roughness: 0.4 }), []);
  const light = useMemo(() => stdMat("#fff1d6", { emissive: "#ffcf8f", emissiveIntensity: m === MOODS.dusk ? 2.2 : 0.1 }), [m]);
  return (
    <group position={[0, 0, FOOT_D / 2 + 1.1]}>
      <mesh material={dark} position-y={1.25} castShadow><boxGeometry args={[4.2, 0.1, 1.8]} /></mesh>
      <mesh material={light} position-y={1.19}><boxGeometry args={[3.8, 0.02, 1.4]} /></mesh>
      {[-1.9, 1.9].map((x) => <mesh key={x} material={dark} position={[x, 0.62, 0.75]}><boxGeometry args={[0.07, 1.25, 0.07]} /></mesh>)}
    </group>
  );
}

// ───────────────────────── landscape + city ─────────────────────────
function Landscape({ m, lowPower }: { m: MoodCfg; lowPower?: boolean }) {
  const dusk = m === MOODS.dusk;
  const trees = useRef<THREE.InstancedMesh>(null);
  const positions = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 10.2 + ((i * 37) % 7) * 0.35;
      if (Math.abs(Math.sin(a)) > 0.93 && Math.sin(a) > 0) continue; // leave the drive clear
      out.push([Math.cos(a) * r, 0.55 + ((i * 13) % 5) * 0.08, Math.sin(a) * r]);
    }
    return out;
  }, []);
  useEffect(() => {
    const t = trees.current; if (!t) return;
    const o = new THREE.Object3D();
    positions.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.setScalar(0.75 + ((i * 7) % 4) * 0.12); o.updateMatrix(); t.setMatrixAt(i, o.matrix); });
    t.instanceMatrix.needsUpdate = true;
  }, [positions]);
  return (
    <group>
      {dusk ? (
        // harbour water: reflects the lit tower and the city (glossy fallback on low-power devices)
        <mesh rotation-x={-Math.PI / 2} position-y={-0.06}>
          <planeGeometry args={[500, 500]} />
          {lowPower
            ? <meshStandardMaterial color="#0a1c17" metalness={0.7} roughness={0.25} />
            : <MeshReflectorMaterial resolution={512} mirror={0.7} blur={[280, 70]} mixBlur={1} mixStrength={3.2} depthScale={0.4}
                                     minDepthThreshold={0.5} maxDepthThreshold={1.2} color="#071a15" metalness={0.55} roughness={0.75} />}
        </mesh>
      ) : (
        <mesh rotation-x={-Math.PI / 2} position-y={-0.02} receiveShadow>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color={m.ground} roughness={1} />
        </mesh>
      )}
      <mesh position-y={-0.2} receiveShadow><cylinderGeometry args={[12.5, 12.8, 0.4, 96]} /><meshStandardMaterial color={m.plinth} roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.005}><ringGeometry args={[8.2, 12.3, 96]} /><meshStandardMaterial color={m.lawn} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01}><ringGeometry args={[12.3, 12.42, 128]} /><meshBasicMaterial color="#a88454" /></mesh>
      {/* arrival drive */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 7.2]}><planeGeometry args={[3.4, 10]} /><meshStandardMaterial color={m.path} roughness={0.9} /></mesh>
      {/* reflecting pool by the entrance */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 9.6]}><circleGeometry args={[1.2, 48]} /><meshStandardMaterial color={m === MOODS.dusk ? "#26405a" : "#9fbccc"} metalness={0.6} roughness={0.15} emissive={m === MOODS.dusk ? "#2c5a78" : "#000"} emissiveIntensity={0.4} /></mesh>
      <instancedMesh ref={trees} args={[undefined, undefined, positions.length]} castShadow={!lowPower}>
        <icosahedronGeometry args={[0.6, 1]} />
        <meshStandardMaterial color={m === MOODS.dusk ? "#22382c" : "#7c9a7f"} roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}

function City({ m, count }: { m: MoodCfg; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => Float32Array.from({ length: count }, (_, i) => ((i * 9301 + 49297) % 233280) / 2332.8), [count]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: m.cityGlow }, uFog: { value: new THREE.Color(m.fog) }, uBase: { value: new THREE.Color(m === MOODS.dusk ? "#1b1d2c" : "#ddd6ca") }, uNear: { value: 50 }, uFar: { value: 150 } },
    vertexShader: `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying float vS; varying float vD; varying float vB;
      void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = wp.xyz;
        vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vS = aSeed;
        vB = (modelMatrix * instanceMatrix * vec4(0.0, -0.5, 0.0, 1.0)).y;
        vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGlow, uNear, uFar; uniform vec3 uFog, uBase; varying vec3 vW; varying vec3 vN; varying float vS; varying float vD; varying float vB;
      ${hashGLSL}
      void main(){ vec3 col = uBase;
        if (abs(vN.y) < 0.5) { float u = abs(vN.x) > 0.5 ? vW.z : vW.x;
          vec2 cell = vec2(u / 0.7, (vW.y - vB) / 0.9); vec2 id = floor(cell); vec2 f = fract(cell);
          float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.75);
          float lit = step(0.72, hash(id + vS * 11.0));
          col += win * lit * vec3(1.0, 0.8, 0.55) * 0.9 * uGlow;
          col = mix(col, col * 0.85, win * (1.0 - uGlow)); }
        else col *= 0.8;
        col = mix(col, uFog, smoothstep(uNear, uFar, vD));
        gl_FragColor = vec4(col, 1.0); }`,
  }), [m]);
  useEffect(() => {
    const r = ref.current; if (!r) return;
    const o = new THREE.Object3D();
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const dist = 40 + rnd() * 90;
      const hgt = 1.5 + rnd() * (dist > 80 ? 14 : 6);
      o.position.set(Math.cos(a) * dist, hgt / 2 - 0.02, Math.sin(a) * dist);
      o.scale.set(2.5 + rnd() * 5, hgt, 2.5 + rnd() * 5);
      o.rotation.y = rnd() * Math.PI;
      o.updateMatrix(); r.setMatrixAt(i, o.matrix);
    }
    r.instanceMatrix.needsUpdate = true;
  }, [count]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} material={mat} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]}><instancedBufferAttribute attach="attributes-aSeed" args={[seeds, 1]} /></boxGeometry>
    </instancedMesh>
  );
}

// ───────────────────────── light fins + crown (night signature) ─────────────────────────
function LightFins({ m, activeLevel }: { m: MoodCfg; activeLevel: number | null }) {
  const dusk = m === MOODS.dusk;
  const top = floorY(7) + 0.14;
  const fin = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9a46a", emissive: "#e8bf7a", emissiveIntensity: dusk ? 2.2 : 0.15, metalness: 0.6, roughness: 0.3, transparent: true }), [dusk]);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    // slow breathing light, dimmed while a floor is opened
    const target = (dusk ? 1.5 + Math.sin(clock.elapsedTime * 0.8) * 0.35 : 0.15) * (activeLevel === null ? 1 : 0.35);
    fin.emissiveIntensity += (target - fin.emissiveIntensity) * 0.08;
  });
  const cx = FOOT_W / 2 + 0.36, cz = FOOT_D / 2 + 0.36;
  return (
    <group ref={g}>
      {[[cx, cz], [-cx, cz], [cx, -cz], [-cx, -cz]].map(([x, z], i) => (
        <mesh key={i} material={fin} position={[x, top / 2, z]}><boxGeometry args={[0.05, top, 0.05]} /></mesh>
      ))}
      {/* crown */}
      {[[0, cz, FOOT_W + 0.77, 0.05], [0, -cz, FOOT_W + 0.77, 0.05], [cx, 0, 0.05, FOOT_D + 0.77], [-cx, 0, 0.05, FOOT_D + 0.77]].map(([x, z, w, d], i) => (
        <mesh key={`c${i}`} material={fin} position={[x, top + 1.25, z]}><boxGeometry args={[w, 0.05, d]} /></mesh>
      ))}
      {[[cx, cz], [-cx, cz], [cx, -cz], [-cx, -cz]].map(([x, z], i) => (
        <mesh key={`p${i}`} material={fin} position={[x, top + 0.62, z]}><boxGeometry args={[0.05, 1.25, 0.05]} /></mesh>
      ))}
    </group>
  );
}

function Motes({ count }: { count: number }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), seed = new Float32Array(count);
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = 6 + r() * 16;
      pos[i * 3] = Math.cos(a) * d; pos[i * 3 + 1] = r() * 16; pos[i * 3 + 2] = Math.sin(a) * d; seed[i] = r();
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `uniform float uTime, uPx; attribute float aSeed; varying float vA;
      void main(){ vec3 p = position;
        p.y = mod(p.y + uTime * (0.15 + aSeed * 0.25), 16.0);
        p.x += sin(uTime * 0.3 + aSeed * 30.0) * 0.6; p.z += cos(uTime * 0.25 + aSeed * 20.0) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = (0.35 + 0.65 * abs(sin(uTime * (0.6 + aSeed) + aSeed * 40.0))) * smoothstep(0.0, 2.0, p.y) * smoothstep(16.0, 12.0, p.y);
        gl_PointSize = (2.0 + aSeed * 3.5) * uPx * (30.0 / -mv.z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.52) * 1.6, vA * smoothstep(0.5, 0.0, d)); }`,
  }), []);
  useFrame(({ clock, gl }) => { mat.uniforms.uTime.value = clock.elapsedTime; mat.uniforms.uPx.value = gl.getPixelRatio(); });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ───────────────────────── floor group: lift + fade (cutaway, ref 05) ─────────────────────────
function FloorGroup({ floor, activeLevel, children, onHover, onPick }: {
  floor: MapFloor; activeLevel: number | null; children: ReactNode; onHover?: (l: number | null) => void; onPick?: (l: number) => void;
}) {
  const g = useRef<THREE.Group>(null);
  const cur = useRef({ lift: 0, fade: 1, xray: 0 });
  const above = activeLevel !== null && floor.level > activeLevel;
  const active = activeLevel === floor.level;
  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.002, dt);
    const tl = above ? 3.6 + (floor.level - (activeLevel ?? 0)) * 0.7 : 0;
    const tf = above ? 0.0 : 1;
    const tx = active ? 1 : 0;
    cur.current.lift += (tl - cur.current.lift) * k;
    cur.current.fade += (tf - cur.current.fade) * k;
    cur.current.xray += (tx - cur.current.xray) * k;
    if (!g.current) return;
    g.current.position.y = floorY(floor.level) + cur.current.lift;
    const f = cur.current.fade;
    g.current.visible = f > 0.02;
    g.current.traverse((o) => {
      const mm = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (!mm || Array.isArray(mm)) return;
      if (mm instanceof THREE.ShaderMaterial) {
        if (mm.uniforms.uFade) mm.uniforms.uFade.value = f;
        if (mm.uniforms.uXray) mm.uniforms.uXray.value = cur.current.xray;
      } else {
        const base = (mm.userData.base as number | undefined) ?? 1;
        mm.opacity = base * f;
        mm.depthWrite = mm.opacity > 0.6;
      }
    });
  });
  const ev = onHover || onPick ? {
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onHover?.(floor.level); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { onHover?.(null); document.body.style.cursor = ""; },
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); onPick?.(floor.level); },
  } : {};
  return <group ref={g} position-y={floorY(floor.level)} {...ev}>{children}</group>;
}

function FloorInterior({ floor, mode, m, selection, onSelect, guestRoom, detail }: {
  floor: MapFloor; mode: SceneMode; m: MoodCfg; selection?: Selection; onSelect?: (s: Selection) => void; guestRoom: string; detail: boolean;
}) {
  const s = roomSize(floor.level);
  const interactive = mode !== "showcase" && !!onSelect;
  const dusk = m === MOODS.dusk;
  const mats = useFloorMats(dusk);
  const neutral = dusk ? "#cfc4b2" : "#ece5d8";
  return (
    <group>
      {floor.rooms.map((room: MapRoom, idx) => {
        const c = cellCentre(room.x, room.y, s.w, s.h);
        const mine = mode === "guest" && room.number === guestRoom;
        const tint = mode === "staff" ? STATUS_COLOR[room.status] : mine ? "#d6b47a" : neutral;
        const w = s.w * CELL - 0.06, d = CELL - 0.06;
        // rooms in the back row face the corridor: rotate so the bed's headboard is on the outside wall
        const back = room.y === 0;
        return (
          <Zone key={room.number} x={c.x} z={c.z} w={w} d={d} tint={tint} mats={mats} label={`Room ${room.number}`}
                selected={selection?.kind === "room" && selection.id === room.number} interactive={interactive}
                onClick={() => onSelect?.({ kind: "room", level: floor.level, id: room.number })}>
            <group rotation-y={back ? 0 : Math.PI}>
              <RoomFurniture w={w} d={d} mats={mats} suite={floor.level === 6} detail={detail} lit={mine || (room.status === "occupied" && idx % 2 === 0)} />
            </group>
          </Zone>
        );
      })}
      {floor.rooms.length > 0 && (
        <mesh position={[0, 0.15, 0]}><boxGeometry args={[FOOT_W - 0.3, 0.02, CELL * 1.9]} /><meshStandardMaterial color={dusk ? "#6b5646" : "#cbbfae"} transparent /></mesh>
      )}
      {floor.amenities.filter((a) => mode === "staff" || a.guestVisible).map((a: MapAmenity) => {
        const c = cellCentre(a.x, a.y, a.w, a.h);
        const sel = selection?.kind === "amenity" && selection.id === a.slug;
        const pick = () => onSelect?.({ kind: "amenity", level: floor.level, id: a.slug });
        const w = a.w * CELL - 0.1, d = a.h * CELL - 0.1;
        if (a.kind === "pool") {
          return (
            <group key={a.slug}>
              <Zone x={c.x} z={c.z} w={w} d={d} tint={dusk ? "#2b3a40" : "#b7c6c6"} walls={false} mats={mats} label={a.name} selected={sel} interactive={interactive} onClick={pick} />
              <PoolWater a={a} />
            </group>
          );
        }
        return (
          <Zone key={a.slug} x={c.x} z={c.z} w={w} d={d} tint={KIND_COLOR[a.kind]} mats={mats} label={a.name} selected={sel} interactive={interactive} onClick={pick}
                walls={a.kind !== "lobby"}>
            <Furnish kind={a.kind} w={w} d={d} mats={mats} detail={detail} />
          </Zone>
        );
      })}
    </group>
  );
}

// ───────────────────────── request pin + floating tag (ref 04) ─────────────────────────
function RequestPin({ r, selected, onClick, hidden }: { r: MapRequest; selected: boolean; onClick: () => void; hidden: boolean }) {
  const at = requestAnchor(r);
  const g = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const color = PRIORITY_COLOR[r.priority];
  const mm = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, transparent: true }), [color]);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), [color]);
  const [hover, setHover] = useState(false);
  const speed = r.priority === "urgent" ? 2.2 : 1;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed;
    if (g.current) g.current.position.y = 1.7 + Math.sin(t * 1.3) * 0.07;
    if (ring.current) { const p = t % 1; ring.current.scale.setScalar(0.4 + p * 1.6); ringMat.opacity = 0.7 * (1 - p); }
  });
  if (!at) return null;
  // DOM tags don't inherit the 3D fade, so hide them on floors lifted out of the way
  const showTag = !hidden && (hover || selected || r.priority === "urgent" || r.priority === "high");
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={1.08} material={ringMat}><ringGeometry args={[0.32, 0.4, 32]} /></mesh>
      <group ref={g} onClick={(e) => { e.stopPropagation(); onClick(); }}
             onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
             onPointerOut={() => { setHover(false); document.body.style.cursor = ""; }}>
        <mesh material={mm}><sphereGeometry args={[selected ? 0.2 : 0.16, 20, 16]} /></mesh>
        <mesh material={mm} position-y={-0.28} rotation-x={Math.PI}><coneGeometry args={[0.09, 0.3, 12]} /></mesh>
        {showTag && !selected && (
          <Html position={[0, 0.42, 0]} center distanceFactor={14} zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
            <span className="whitespace-nowrap rounded-full border border-white/20 bg-[#1b1a17]/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: color }} />
              {r.room ? r.room : "Pool"} · {r.title.length > 22 ? r.title.slice(0, 21) + "…" : r.title}
            </span>
          </Html>
        )}
      </group>
    </group>
  );
}

// ───────────────────────── camera ─────────────────────────
function anchorFor(sel: NonNullable<Selection>, requests: MapRequest[]) {
  if (sel.kind === "request") { const r = requests.find((q) => q.ref === sel.id); return (r && requestAnchor(r)) || { x: 0, z: 0 }; }
  const f = AURELIA.floors.find((fl) => fl.level === sel.level)!;
  if (sel.kind === "room") { const room = f.rooms.find((r) => r.number === sel.id); const s = roomSize(f.level); return room ? cellCentre(room.x, room.y, s.w, s.h) : { x: 0, z: 0 }; }
  const a = f.amenities.find((am) => am.slug === sel.id); return a ? cellCentre(a.x, a.y, a.w, a.h) : { x: 0, z: 0 };
}

function Rig({ activeLevel, selection, requests, autoRotate, intro, framing }: {
  activeLevel: number | null; selection?: Selection; requests: MapRequest[]; autoRotate?: boolean; intro?: boolean; framing?: "center" | "right";
}) {
  const ref = useRef<CameraControls>(null);
  const aspect = useThree((st) => st.size.width / st.size.height);
  const f = aspect < 0.8 ? 2.0 : aspect < 1.3 ? 1.4 : 1;
  const idleUntil = useRef(0);
  const first = useRef(true);
  const shift = framing === "right" && aspect > 1.2 ? -7.5 : 0;   // move target left → building sits on the right

  useEffect(() => {
    const c = ref.current; if (!c) return;
    const animate = !(first.current && !intro);
    if (first.current && intro) void c.setLookAt(60 * f, 46 * f, 70 * f, shift, 2, 0, false);
    first.current = false;
    if (selection) {
      const { x, z } = anchorFor(selection, requests);
      const y = floorY(selection.level);
      const k = selection.kind === "room" ? 0.62 : 1;   // rooms are small: come closer
      void c.setLookAt(x + 6.5 * f * k, y + 6 * f * k, z + 8.5 * f * k, x, y + 0.4, z, animate);
    } else if (activeLevel !== null) {
      const y = floorY(activeLevel);
      const sh = shift * 0.55;   // closer camera → smaller sideways offset
      void c.setLookAt(15 * f + sh, y + 12 * f, 19 * f, sh, y + 0.4, 0, animate);
    } else {
      void c.setLookAt(30 * f + shift, 14 * f, 36 * f, shift, 5, 0, animate);
    }
  }, [activeLevel, selection, requests, f, intro, shift]);

  useFrame((_, dt) => {
    const c = ref.current;
    if (!c || !autoRotate || selection || activeLevel !== null) return;
    if (performance.now() < idleUntil.current) return;
    c.azimuthAngle += dt * 0.06;
  });

  return (
    <CameraControls ref={ref} makeDefault minDistance={5} maxDistance={90} minPolarAngle={0.2} maxPolarAngle={Math.PI / 2.1}
                    smoothTime={0.7} draggingSmoothTime={0.15}
                    onStart={() => { idleUntil.current = performance.now() + 8000; }} />
  );
}

function SelectionCard({ selection, requests, children }: { selection: NonNullable<Selection>; requests: MapRequest[]; children: ReactNode }) {
  const { x, z } = anchorFor(selection, requests);
  return (
    <Html position={[x, 2.3, z]} center zIndexRange={[40, 0]} style={{ pointerEvents: "auto" }}>{children}</Html>
  );
}

function ReadySignal({ onReady }: { onReady?: () => void }) {
  const done = useRef(false);
  useFrame(() => { if (!done.current) { done.current = true; requestAnimationFrame(() => onReady?.()); } });
  return null;
}

// ───────────────────────── scene ─────────────────────────
export default function HotelScene(p: HotelSceneProps) {
  const m = MOODS[p.mood ?? "day"];
  const requests = p.requests ?? [];
  const pins = p.mode === "staff" || p.showPins ? requests : [];
  const dusk = p.mood === "dusk";
  return (
    <Canvas
      shadows={!p.lowPower}
      dpr={p.lowPower ? [1, 1.25] : [1, 1.75]}
      frameloop={p.running === false ? "never" : "always"}
      camera={{ position: [24, 14, 28], fov: 34, near: 0.1, far: 900 }}
      onPointerMissed={() => p.onSelect?.(null)}
      gl={{ antialias: !p.lowPower && p.mood !== "dusk" }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = p.mood === "dusk" ? 0.95 : 1; }}
    >
      <color attach="background" args={[m.bg]} />
      <fog attach="fog" args={[m.fog, m.fogNear, m.fogFar]} />
      <Sky m={m} />
      <hemisphereLight args={[m.hemi[0], m.hemi[1], m.hemi[2]]} />
      <ambientLight intensity={m.ambient} />
      <directionalLight position={[...m.sun.pos]} color={m.sun.color} intensity={m.sun.intensity} castShadow={!p.lowPower}
                        shadow-mapSize={[1536, 1536]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0004} />
      {dusk && <pointLight position={[0, 1.2, FOOT_D / 2 + 2]} color="#ffc27d" intensity={14} distance={9} decay={2} />}
      {dusk && <pointLight position={[0, floorY(7) + 1.2, 0]} color="#5fd6e6" intensity={10} distance={10} decay={2} />}

      <Landscape m={m} lowPower={p.lowPower} />
      <City m={m} count={p.lowPower ? 90 : 220} />
      <Canopy m={m} />
      <LightFins m={m} activeLevel={p.activeLevel} />
      {dusk && <Stars radius={260} depth={60} count={p.lowPower ? 700 : 1800} factor={5} saturation={0} fade speed={0.3} />}
      {dusk && <Motes count={p.lowPower ? 120 : 320} />}

      {AURELIA.floors.map((fl) => (
        <FloorGroup key={fl.level} floor={fl} activeLevel={p.activeLevel} onHover={p.onFloorHover} onPick={p.onFloorPick}>
          <FloorShell level={fl.level} m={m} hi={p.hoverLevel === fl.level} />
          {fl.level === 7 && <Rooftop m={m} />}
          <FloorInterior floor={fl} mode={p.mode} m={m} selection={p.selection} onSelect={p.onSelect} guestRoom={p.guestRoom ?? GUEST_ROOM} detail />
          {pins.filter((r) => r.level === fl.level).map((r) => (
            <RequestPin key={r.ref} r={r} hidden={p.activeLevel !== null && fl.level > p.activeLevel} selected={p.selection?.kind === "request" && p.selection.id === r.ref}
                        onClick={() => p.onSelect?.({ kind: "request", level: fl.level, id: r.ref })} />
          ))}
          {p.selection && p.renderCard && p.selection.level === fl.level && (
            <SelectionCard selection={p.selection} requests={requests}>{p.renderCard(p.selection)}</SelectionCard>
          )}
        </FloorGroup>
      ))}

      {!p.lowPower && <ContactShadows position={[0, 0.02, 0]} opacity={p.mood === "dusk" ? 0.5 : 0.3} scale={30} blur={2.6} far={8} />}
      {p.rig !== "none" && <Rig activeLevel={p.activeLevel} selection={p.selection} requests={requests} autoRotate={p.autoRotate} intro={p.intro} framing={p.framing} />}
      {p.children}
      <ReadySignal onReady={p.onReady} />
      {/* glow is the whole mood at night, so dusk keeps it even on low-power devices (cheaper settings) */}
      {(dusk || !p.lowPower) && (
        <EffectComposer multisampling={p.lowPower ? 0 : dusk ? 4 : 0}>
          <Bloom intensity={m.bloom} luminanceThreshold={0.78} luminanceSmoothing={0.18} mipmapBlur radius={0.65} />
          <Vignette offset={0.3} darkness={dusk ? 0.6 : 0.2} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
