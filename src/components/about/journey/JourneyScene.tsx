"use client";

/**
 * "Equations to silicon" as one scroll-driven world: a single cloud of
 * points that morphs signal math → RTL → 45nm layout → FPGA & PCB while the
 * camera flies between them, and a gold pulse runs the signal's route in
 * each stage. One draw call for the cloud; progress arrives through a ref.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { GpuTier } from "@/lib/gpu";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import { buildLayouts, type Label, type V3 } from "./layouts";
import { stageOf } from "./timeline";

const vert = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec3 aC;
attribute vec3 aD;
attribute vec4 aAcc;
attribute float aR;
uniform float uS;
uniform float uT;
uniform float uSize;
uniform float uDpr;
varying vec3 vCol;
varying float vA;

vec3 pick(int k) { return k == 0 ? aA : k == 1 ? aB : k == 2 ? aC : aD; }
float pickAcc(int k) { return k == 0 ? aAcc.x : k == 1 ? aAcc.y : k == 2 ? aAcc.z : aAcc.w; }
float wave(vec2 p, float t) {
  return 0.32 * sin(1.5 * p.x - 1.8 * t) * cos(0.7 * p.y + 0.4 * t)
       + 0.14 * sin(3.4 * p.x + 1.7 * p.y + 1.3 * t)
       + 0.06 * sin(9.0 * p.x - 4.0 * t);
}

void main() {
  float s = clamp(uS, 0.0, 3.0);
  int seg = int(min(floor(s), 2.0));
  float l = s - float(seg);
  float d = aR * 0.42;
  float e = smoothstep(d, d + 0.58, l);
  vec3 a = pick(seg);
  vec3 b = pick(seg + 1);
  float accA = pickAcc(seg);
  float accB = pickAcc(seg + 1);
  // the signal field breathes; it is flat in the data, so add the wave here
  if (seg == 0 && accA < 0.01) a.y += wave(a.xz, uT);
  vec3 p = mix(a, b, e);
  // in flight: lift and curl, strongest mid-morph
  float sw = sin(e * 3.14159);
  p += vec3(
    sin(aR * 41.0 + uT * 0.9 + p.z * 0.8),
    0.9 + cos(aR * 23.0 + uT * 0.7) * 0.7,
    cos(aR * 17.0 + uT * 0.8 + p.x * 0.8)
  ) * sw * 0.85;
  p.y += sin(uT * 1.2 + aR * 31.0) * 0.012;
  float acc = mix(accA, accB, e);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * uDpr * (0.55 + aR * 0.7 + acc * 0.7 + sw * 0.4) / -mv.z;
  gl_Position = projectionMatrix * mv;
  vec3 ice = vec3(0.50, 0.66, 1.0);
  vec3 gold = vec3(1.0, 0.70, 0.36);
  vCol = mix(ice, gold, acc);
  // keep the bottom band (where the stage title sits) clear
  float ndcY = gl_Position.y / gl_Position.w;
  vA = (0.45 + acc * 0.55 + sw * 0.25) * smoothstep(40.0, 6.0, -mv.z) * smoothstep(-0.74, -0.3, ndcY);
}`;

const frag = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.08, d) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

function Cloud({ s, tier }: { s: React.MutableRefObject<number>; tier: GpuTier }) {
  const n = tier >= 3 ? 70000 : tier === 2 ? 42000 : 18000;
  const L = useMemo(() => buildLayouts(n), [n]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(L.pos[0], 3));
    ["aA", "aB", "aC", "aD"].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(L.pos[i], 3)));
    g.setAttribute("aAcc", new THREE.BufferAttribute(L.acc, 4));
    g.setAttribute("aR", new THREE.BufferAttribute(L.rnd, 1));
    return g;
  }, [L]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: { uS: { value: 0 }, uT: { value: 0 }, uSize: { value: tier >= 3 ? 20 : 24 }, uDpr: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [tier],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const { gl } = useThree();
  useFrame((st) => {
    mat.uniforms.uS.value = s.current;
    mat.uniforms.uT.value = st.clock.elapsedTime;
    mat.uniforms.uDpr.value = gl.getPixelRatio();
  });
  return (
    <>
      <points geometry={geo} material={mat} frustumCulled={false} />
      <Pulse s={s} paths={L.paths} />
      <Labels s={s} labels={L.labels} />
    </>
  );
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,228,180,0.9)");
  g.addColorStop(0.5, "rgba(227,176,98,0.25)");
  g.addColorStop(1, "rgba(227,176,98,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The gold pulse: one signal running its route through the current stage. */
function Pulse({ s, paths }: { s: React.MutableRefObject<number>; paths: V3[][] }) {
  const TRAIL = 14;
  const tex = useMemo(glowTexture, []);
  const mats = useMemo(() => Array.from({ length: TRAIL }, () => new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), [tex]);
  useEffect(
    () => () => {
      tex.dispose();
      mats.forEach((m) => m.dispose());
    },
    [tex, mats],
  );
  const routes = useMemo(
    () =>
      paths.map((p) => {
        const v = p.map((q) => new THREE.Vector3(...q));
        const cum = [0];
        for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + v[i].distanceTo(v[i - 1]));
        return { v, cum, len: cum[cum.length - 1] };
      }),
    [paths],
  );
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const pointAt = (k: number, u: number, out: THREE.Vector3) => {
    const r = routes[k];
    const d = (((u % 1) + 1) % 1) * r.len;
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const t = (d - r.cum[i - 1]) / Math.max(1e-6, r.cum[i] - r.cum[i - 1]);
    return out.copy(r.v[i - 1]).lerp(r.v[i], t);
  };
  useFrame((st) => {
    const S = s.current;
    const k = Math.min(3, Math.max(0, Math.round(S)));
    const hold = Math.max(0, 1 - Math.abs(S - k) * 3.2);
    const t = st.clock.elapsedTime;
    const u = (t / (k === 0 ? 3.4 : 2.8)) % 1;
    const fadeEnds = Math.min(1, u * 8, (1 - u) * 8);
    for (let i = 0; i < TRAIL; i++) {
      const sp = refs.current[i];
      if (!sp) continue;
      const ui = u - i * 0.007;
      sp.visible = hold > 0.01 && ui > 0;
      if (!sp.visible) continue;
      pointAt(k, ui, tmp);
      sp.position.copy(tmp);
      const f = 1 - i / TRAIL;
      sp.scale.setScalar((i === 0 ? 0.55 : 0.32 * f + 0.06) * (k === 3 ? 1.3 : 1));
      mats[i].opacity = hold * fadeEnds * (i === 0 ? 1 : f * 0.7);
    }
  });
  return (
    <group>
      {mats.map((m, i) => (
        <sprite
          key={i}
          ref={(n) => {
            refs.current[i] = n;
          }}
          material={m}
          visible={false}
        />
      ))}
    </group>
  );
}

/** Mono labels floating in the scene, one set per stage. */
function Labels({ s, labels }: { s: React.MutableRefObject<number>; labels: Label[][] }) {
  const [family, setFamily] = useState<string | null>(null);
  useEffect(() => {
    const probe = document.createElement("span");
    probe.className = "font-mono-tech";
    document.body.appendChild(probe);
    const f = getComputedStyle(probe).fontFamily || "monospace";
    probe.remove();
    let live = true;
    (document.fonts?.ready ?? Promise.resolve()).then(() => live && setFamily(f));
    return () => {
      live = false;
    };
  }, []);
  const sprites = useMemo(() => {
    if (!family) return [];
    return labels.map((set, k) =>
      set.map((lb) => {
        const c = document.createElement("canvas");
        const x = c.getContext("2d")!;
        const font = `500 64px ${family}`;
        x.font = font;
        const w = Math.ceil(x.measureText(lb.text).width) + 24;
        c.width = w;
        c.height = 96;
        x.font = font;
        x.textBaseline = "middle";
        x.fillStyle = lb.gold ? "#F1D6A6" : "#C9DAFE";
        x.fillText(lb.text, 12, 50);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 });
        const size = lb.size ?? 0.3;
        return { k, mat, tex, pos: lb.pos, scale: [size * (w / 96), size, 1] as V3 };
      }),
    );
  }, [labels, family]);
  useEffect(
    () => () =>
      sprites.flat().forEach((x) => {
        x.tex.dispose();
        x.mat.dispose();
      }),
    [sprites],
  );
  useFrame(() => {
    const S = s.current;
    for (const set of sprites) for (const x of set) x.mat.opacity = Math.max(0, 1 - Math.abs(S - x.k) * 2.6) * 0.85;
  });
  return (
    <group>
      {sprites.flat().map((x, i) => (
        <sprite key={i} material={x.mat} position={x.pos} scale={x.scale} />
      ))}
    </group>
  );
}

/** Camera: a flight through four set-ups, with a little cursor parallax. */
const CAM: { pos: V3; look: V3 }[] = [
  { pos: [0, 3.4, 11.2], look: [0, 0.35, 0.6] },
  { pos: [6.4, 6.6, 7.0], look: [0.4, -0.6, 0.4] },
  { pos: [-3.4, 2.6, 5.0], look: [1.0, -1.1, -0.2] },
  { pos: [0.4, 12.0, 5.2], look: [0, 0, 1.45] },
];

function Rig({ s, still }: { s: React.MutableRefObject<number>; still: boolean }) {
  const { camera, pointer, size } = useThree();
  const curves = useMemo(
    () => ({
      pos: new THREE.CatmullRomCurve3(CAM.map((c) => new THREE.Vector3(...c.pos)), false, "centripetal"),
      look: new THREE.CatmullRomCurve3(CAM.map((c) => new THREE.Vector3(...c.look)), false, "centripetal"),
    }),
    [],
  );
  const p = useMemo(() => new THREE.Vector3(), []);
  const l = useMemo(() => new THREE.Vector3(), []);
  const cur = useRef(new THREE.Vector2());
  useFrame((st, dt) => {
    const u = Math.min(1, Math.max(0, s.current / 3));
    curves.pos.getPoint(u, p);
    curves.look.getPoint(u, l);
    cur.current.x = THREE.MathUtils.damp(cur.current.x, still ? 0 : pointer.x, 2.5, dt);
    cur.current.y = THREE.MathUtils.damp(cur.current.y, still ? 0 : pointer.y, 2.5, dt);
    const t = st.clock.elapsedTime;
    const drift = still ? 0 : Math.sin(t * 0.17) * 0.25;
    // portrait screens: step back so the whole stage still fits across
    const aspect = size.width / Math.max(1, size.height);
    if (aspect < 1.2) p.sub(l).multiplyScalar(Math.min(1.9, Math.pow(1.2 / aspect, 0.7))).add(l);
    camera.position.set(p.x + cur.current.x * 0.8 + drift, p.y + cur.current.y * 0.5, p.z);
    camera.lookAt(l);
  });
  return null;
}

export default function JourneyScene({ tier, reducedMotion, active, progress }: { tier: GpuTier; reducedMotion: boolean; active: boolean; progress: React.MutableRefObject<number> }) {
  const s = useRef(0);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: true }}
      camera={{ fov: 40, near: 0.1, far: 60, position: [0, 3.6, 11.2] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <Progress progress={progress} s={s} />
      <Rig s={s} still={reducedMotion} />
      <Cloud s={s} tier={tier} />
      {tier >= 2 && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.9} luminanceThreshold={0.18} luminanceSmoothing={0.35} mipmapBlur />
          <Vignette eskil={false} offset={0.22} darkness={0.85} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

/** Scroll progress → stage (0..3), eased a little so the morph lands softly. */
function Progress({ progress, s }: { progress: React.MutableRefObject<number>; s: React.MutableRefObject<number> }) {
  useFrame((_, dt) => {
    s.current = THREE.MathUtils.damp(s.current, stageOf(progress.current), 6, dt);
  });
  return null;
}
