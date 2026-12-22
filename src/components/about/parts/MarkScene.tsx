"use client";

/**
 * About opening scene: the Mark 85 suit, built from parts on scroll.
 *
 *   0.00–0.10  every component lies on the floor around an empty stand
 *   0.10–0.62  parts lift off the floor and lock into place, feet first,
 *              each landing with a gold flash and weld sparks
 *   0.62–0.70  power-on: eyes and chest light charge up, the suit hums
 *   0.70–0.79  blast: a flash and shockwave, then the screen goes fully
 *              white (the white itself is a DOM layer in PartsFigure)
 *   0.79–1.00  the suit stands in front of a sun, back-lit, with rays
 *              streaming around its silhouette
 *
 * The model is the user's file (Iron-Man Mark 85 by 9A Films / Nihar
 * Arora, CC BY 4.0), baked out of its rig into 73 static parts (bone
 * group x material) and compressed (meshopt + WebP) to public/models/.
 * Progress comes in through a ref, so scrolling never re-renders React.
 */

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, GodRays, Vignette } from "@react-three/postprocessing";
import type { GodRaysEffect } from "postprocessing";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { GpuTier } from "@/lib/gpu";
import { rng } from "@/components/projects/stage/kit";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import { asset } from "@/lib/asset";
import { Ground } from "./PartsScene";

export const TL = {
  asmStart: 0.1,
  asmEnd: 0.62,
  blast: 0.7,
  white: 0.735,
  reveal: 0.79,
  clear: 0.88,
};

const HEIGHT = 4.2;
/** from here the cursor circles the camera round the finished suit */
export const ORBIT_AT = 0.9;
type View = React.MutableRefObject<{ yaw: number }>;
const SUN: [number, number, number] = [0, 5.3, -7];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** fast in, small overshoot, settle: parts "clack" into place */
const lockEase = (x: number) => {
  const t = clamp01(x);
  const c1 = 1.3;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface Part {
  obj: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  home: THREE.Vector3;
  floorPos: THREE.Vector3;
  floorQ: THREE.Quaternion;
  ctrl: THREE.Vector3;
  delay: number;
  dur: number;
  lights: boolean;
  landed: boolean;
}

/** Quantized (int16/int8) attributes clamp when moved, so expand them to floats first. */
function toFloat(g: THREE.BufferGeometry) {
  for (const name of ["position", "normal", "tangent"]) {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!a || (a.array instanceof Float32Array && !a.normalized)) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  return g;
}

/** Split the loaded scene into parts, each pivoting on its own centre. */
function useParts(url: string) {
  const gltf = useLoader(GLTFLoader, url, (l) => {
    (l as GLTFLoader).setMeshoptDecoder(MeshoptDecoder);
  });
  return useMemo(() => {
    const r = rng("mark85");
    const byNode = new Map<string, THREE.Mesh[]>();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // a node with one primitive is the mesh itself; several become children of a group
      const key = (m.parent && m.parent !== gltf.scene && !(m.parent as THREE.Mesh).isMesh && m.parent.name !== "suit" ? m.parent.name : m.name) || m.uuid;
      if (!byNode.has(key)) byNode.set(key, []);
      byNode.get(key)!.push(m);
    });
    const parts: Part[] = [];
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    let i = 0;
    const total = byNode.size;
    byNode.forEach((meshes, key) => {
      box.makeEmpty();
      for (const m of meshes) {
        m.geometry = toFloat(m.geometry.clone());
        m.geometry.applyMatrix4(m.matrixWorld);
        m.geometry.computeBoundingBox();
        box.union(m.geometry.boundingBox!);
      }
      const home = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const obj = new THREE.Group();
      obj.name = key;
      const mats: THREE.MeshStandardMaterial[] = [];
      for (const m of meshes) {
        m.geometry.translate(-home.x, -home.y, -home.z);
        m.geometry.computeBoundingSphere();
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.side = THREE.FrontSide;
        m.material = mat;
        mats.push(mat);
        m.position.set(0, 0, 0);
        m.rotation.set(0, 0, 0);
        m.scale.set(1, 1, 1);
        m.castShadow = false;
        m.frustumCulled = false;
        obj.add(m);
      }
      const lights = /Lights/i.test(key);
      if (lights) for (const m of mats) m.emissiveIntensity = 0;

      // lying on the floor: longest side flat, random heading, spread round the stand
      const q = new THREE.Quaternion();
      if (size.y >= size.x && size.y >= size.z) q.setFromEuler(new THREE.Euler(r() < 0.5 ? Math.PI / 2 : -Math.PI / 2, 0, (r() - 0.5) * 0.6));
      else q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4));
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2));
      obj.quaternion.copy(q);
      obj.position.set(0, 0, 0);
      obj.updateMatrixWorld(true);
      tmp.setFromObject(obj);
      const ang = (i / total) * Math.PI * 2 * 3.0 + r() * 0.7;
      const rad = 1.5 + r() * 2.6;
      const floorPos = new THREE.Vector3(Math.sin(ang) * rad, -tmp.min.y + 0.005, Math.cos(ang) * rad * 0.8 + 0.3);

      const h = home.y / HEIGHT;
      const ctrl = floorPos.clone().lerp(home, 0.5);
      ctrl.y = Math.max(floorPos.y, home.y) + 1.4 + r() * 1.2;
      const span = TL.asmEnd - TL.asmStart - 0.12;
      parts.push({
        obj,
        mats,
        home,
        floorPos,
        floorQ: q.clone(),
        ctrl,
        delay: TL.asmStart + h * span * 0.92 + r() * span * 0.08,
        dur: 0.075 + r() * 0.03,
        lights,
        landed: false,
      });
      obj.position.copy(floorPos);
      i++;
    });
    return parts;
  }, [gltf]);
}

const SPARKS = 900;

function Mark({ progress, tier, reducedMotion }: { progress: React.MutableRefObject<number>; tier: GpuTier; reducedMotion: boolean }) {
  const parts = useParts(asset(tier >= 2 ? "/models/mark85.glb" : "/models/mark85-lite.glb"));
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    parts.forEach((p) => g.add(p.obj));
    return () => {
      parts.forEach((p) => g.remove(p.obj));
    };
  }, [parts]);
  useEffect(
    () => () =>
      parts.forEach((p) => {
        p.mats.forEach((m) => m.dispose());
      }),
    [parts],
  );

  // sparks: weld sparks on landing, and the burst at the blast
  const sparks = useMemo(() => {
    const pos = new Float32Array(SPARKS * 3);
    const vel = new Float32Array(SPARKS * 3);
    const life = new Float32Array(SPARKS);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
    return { g, pos, vel, life, next: 0 };
  }, []);
  const sparkMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uDpr: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aLife; uniform float uDpr; varying float vL;
          void main() {
            vL = aLife;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (aLife > 0.0 ? 5.0 * aLife + 1.5 : 0.0) * uDpr * (6.0 / -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          varying float vL;
          void main() {
            if (vL <= 0.0) discard;
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d) * clamp(vL * 1.6, 0.0, 1.0);
            gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * a * 2.2, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useEffect(
    () => () => {
      sparks.g.dispose();
      sparkMat.dispose();
    },
    [sparks, sparkMat],
  );
  const emit = (p: THREE.Vector3, n: number, speed = 1, spread = 0.15) => {
    const s = sparks;
    for (let i = 0; i < n; i++) {
      const k = s.next;
      s.next = (s.next + 1) % SPARKS;
      s.pos[k * 3] = p.x + (Math.random() - 0.5) * spread;
      s.pos[k * 3 + 1] = p.y + (Math.random() - 0.5) * spread;
      s.pos[k * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.8 + Math.random() * 2.2) * speed;
      s.vel[k * 3] = Math.cos(a) * sp;
      s.vel[k * 3 + 1] = (Math.random() * 2.2 + 0.4) * speed;
      s.vel[k * 3 + 2] = Math.sin(a) * sp;
      s.life[k] = 0.5 + Math.random() * 0.6;
    }
  };

  const chest = useMemo(() => {
    const p = parts.find((x) => /chest\|Lights/i.test(x.obj.name)) ?? parts.find((x) => /chest/i.test(x.obj.name));
    return p ? p.home.clone() : new THREE.Vector3(0, 3.1, 0.3);
  }, [parts]);

  const { gl } = useThree();
  const last = useRef(-1);
  const blasted = useRef(false);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const ID = useMemo(() => new THREE.Quaternion(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const gold = useMemo(() => new THREE.Color("#E3B062"), []);

  useFrame((st, dt) => {
    const P = progress.current;
    const t = st.clock.elapsedTime;
    sparkMat.uniforms.uDpr.value = gl.getPixelRatio();
    const forward = P > last.current;
    last.current = P;
    const charge = smooth((P - TL.asmEnd) / (TL.blast - TL.asmEnd));
    const after = P >= TL.reveal;

    for (const p of parts) {
      const raw = (P - p.delay) / p.dur;
      const e = lockEase(raw);
      if (raw <= 0) {
        p.obj.position.copy(p.floorPos);
        p.obj.quaternion.copy(p.floorQ);
      } else {
        // quadratic arc: off the floor, up over, into place
        const u = Math.min(e, 1.08);
        a.copy(p.floorPos).lerp(p.ctrl, Math.min(u, 1));
        b.copy(p.ctrl).lerp(p.home, Math.min(u, 1));
        p.obj.position.copy(a).lerp(b, Math.min(u, 1));
        if (u > 1) p.obj.position.addScaledVector(b.copy(p.home).sub(p.ctrl).normalize(), (u - 1) * 0.25);
        tmpQ.slerpQuaternions(p.floorQ, ID, clamp01(raw * 1.25));
        p.obj.quaternion.copy(tmpQ);
      }
      if (raw >= 1 && !p.landed) {
        p.landed = true;
        if (forward && dt < 0.2) emit(p.home, tier >= 2 ? 12 : 6);
      } else if (raw < 0.95) p.landed = false;

      const flash = raw >= 1 ? Math.max(0, 1 - (raw - 1) / 0.5) : 0;
      for (const m of p.mats) {
        if (p.lights) {
          m.emissiveIntensity = (charge * 2.6 + (after ? 1.2 : 0)) * (0.92 + Math.sin(t * 6) * 0.08);
        } else {
          m.emissive.copy(gold);
          m.emissiveIntensity = flash * 0.22 + charge * (1 - smooth((P - TL.blast) / 0.02)) * 0.06 * (0.6 + Math.sin(t * 40) * 0.4);
        }
      }
    }

    // the blast: burst of sparks once, going forward
    if (P >= TL.blast && !blasted.current) {
      blasted.current = true;
      if (forward && dt < 0.2) emit(chest, tier >= 2 ? 420 : 160, 3.2, 0.5);
    } else if (P < TL.blast - 0.01) blasted.current = false;

    // hum before the blast
    if (group.current) {
      const shake = reducedMotion ? 0 : charge * (1 - smooth((P - TL.blast) / 0.01)) * 0.012;
      group.current.position.set(Math.sin(t * 61) * shake, 0, Math.cos(t * 53) * shake);
    }

    const s = sparks;
    for (let k = 0; k < SPARKS; k++) {
      if (s.life[k] <= 0) continue;
      s.life[k] -= dt;
      s.vel[k * 3 + 1] -= 6 * dt;
      s.pos[k * 3] += s.vel[k * 3] * dt;
      s.pos[k * 3 + 1] = Math.max(0.01, s.pos[k * 3 + 1] + s.vel[k * 3 + 1] * dt);
      s.pos[k * 3 + 2] += s.vel[k * 3 + 2] * dt;
    }
    (s.g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (s.g.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <>
      <group ref={group} />
      <points geometry={sparks.g} material={sparkMat} frustumCulled={false} />
      <CoreLight progress={progress} at={chest} />
    </>
  );
}

/** Light from the chest, so nearby plates catch it once the suit powers on. */
function CoreLight({ progress, at }: { progress: React.MutableRefObject<number>; at: THREE.Vector3 }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    const P = progress.current;
    if (ref.current) ref.current.intensity = smooth((P - TL.asmEnd) / 0.08) * 4 * (P < TL.reveal ? 1 : 0.5);
  });
  return <pointLight ref={ref} position={[at.x, at.y, at.z + 0.45]} color="#cfe0ff" distance={2.6} decay={1.6} />;
}

/** Blast: a soft white glow from the chest and a shockwave ring on the floor. */
function Blast({ progress }: { progress: React.MutableRefObject<number> }) {
  const glow = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,246,228,0.85)");
    g.addColorStop(0.6, "rgba(255,222,170,0.25)");
    g.addColorStop(1, "rgba(255,210,150,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const gMat = useMemo(() => new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }), [tex]);
  const rMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffe2b0", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), []);
  useEffect(
    () => () => {
      tex.dispose();
      gMat.dispose();
      rMat.dispose();
    },
    [tex, gMat, rMat],
  );
  useFrame(() => {
    const k = clamp01((progress.current - (TL.blast - 0.015)) / (TL.white - TL.blast + 0.015));
    const on = k > 0 && k < 1;
    if (glow.current) {
      glow.current.visible = on;
      glow.current.scale.setScalar(1 + Math.pow(k, 0.7) * 26);
      gMat.opacity = on ? Math.min(1, k * 4) * 1.6 : 0;
    }
    if (ring.current) {
      ring.current.visible = on;
      ring.current.scale.setScalar(0.3 + k * 14);
      rMat.opacity = on ? (1 - k) * 1.6 : 0;
    }
  });
  return (
    <>
      <sprite ref={glow} position={[0, 3.0, 0.5]} material={gMat} visible={false} />
      <mesh ref={ring} position={[0, 0.03, 0]} rotation-x={-Math.PI / 2} material={rMat} visible={false}>
        <ringGeometry args={[0.92, 1, 96]} />
      </mesh>
    </>
  );
}

/** Radial streaks behind the suit: the visible sun rays (works without post-processing too). */
function useRayTexture() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const x = c.getContext("2d")!;
    const r = rng("rays");
    x.translate(512, 512);
    x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2;
      const w = 0.004 + r() * 0.03;
      const len = 300 + r() * 212;
      const g = x.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      const o = 0.05 + r() * 0.18;
      g.addColorStop(0, `rgba(255,236,205,${o})`);
      g.addColorStop(1, "rgba(255,236,205,0)");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, 0);
      x.arc(0, 0, len, a - w, a + w);
      x.closePath();
      x.fill();
    }
    const glow = x.createRadialGradient(0, 0, 0, 0, 0, 512);
    glow.addColorStop(0, "rgba(255,244,226,0.9)");
    glow.addColorStop(0.12, "rgba(255,226,180,0.45)");
    glow.addColorStop(0.45, "rgba(255,200,140,0.08)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = glow;
    x.fillRect(-512, -512, 1024, 1024);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** The sun behind the suit, and its rays. */
function Sun({ progress, onSun, view }: { progress: React.MutableRefObject<number>; onSun: (m: THREE.Mesh) => void; view: View }) {
  const holder = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const disc = useRef<THREE.Mesh>(null);
  const rays = useRef<THREE.Mesh>(null);
  const rayTex = useRayTexture();
  const rayMat = useMemo(() => new THREE.MeshBasicMaterial({ map: rayTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }), [rayTex]);
  useEffect(() => {
    if (disc.current) onSun(disc.current);
  }, [onSun]);
  useFrame((st) => {
    const P = progress.current;
    const on = P >= TL.reveal - 0.03;
    // the sun stays behind him from wherever the camera looks
    const yw = view.current.yaw;
    if (holder.current) holder.current.position.set(SUN[0] - Math.sin(yw) * -SUN[2], SUN[1], Math.cos(yw) * SUN[2]);
    if (rays.current) rays.current.lookAt(camera.position);
    // the white condenses into a sun behind him
    const k = smooth((P - TL.reveal) / (TL.clear - TL.reveal + 0.05));
    if (disc.current) disc.current.scale.setScalar(on ? 1 + (1 - k) * 5 : 0.0001);
    if (rays.current) {
      rays.current.visible = on;
      rays.current.scale.setScalar(16 + (1 - k) * 12);
      rays.current.rotation.z = st.clock.elapsedTime * 0.015;
      rayMat.opacity = on ? 0.55 + (1 - k) * 0.45 : 0;
    }
  });
  return (
    <group ref={holder} position={SUN}>
      <mesh ref={rays} material={rayMat} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh ref={disc} scale={0.0001}>
        <sphereGeometry args={[0.95, 48, 24]} />
        <meshBasicMaterial color="#fff1dc" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Lights and backdrop for each act: studio while building, back-lit after the blast. */
function Stage({ progress, view }: { progress: React.MutableRefObject<number>; view: View }) {
  const { scene } = useThree();
  const key = useRef<THREE.DirectionalLight>(null);
  const rimL = useRef<THREE.DirectionalLight>(null);
  const rimR = useRef<THREE.DirectionalLight>(null);
  const bg = useMemo(() => new THREE.Color(), []);
  const dark = useMemo(() => new THREE.Color("#020203"), []);
  const warm = useMemo(() => new THREE.Color("#120c08"), []);
  useFrame(() => {
    const P = progress.current;
    const back = P >= TL.reveal - 0.03 ? 1 : 0;
    scene.environmentIntensity = back ? 0.32 : 1;
    if (key.current) key.current.intensity = back ? 0.25 : 1.1;
    if (rimL.current) rimL.current.intensity = back ? 5 : 2.4;
    if (rimR.current) rimR.current.intensity = back ? 5 : 2;
    const yw = view.current.yaw;
    const bx = -Math.sin(yw), bz = -Math.cos(yw); // toward the back, away from the camera
    const sx = Math.cos(yw), sz = -Math.sin(yw); // camera's right
    key.current?.position.set(-bx * 7 + sx * 3, 7, -bz * 7 + sz * 3);
    rimL.current?.position.set(bx * 7 - sx * 5, 5, bz * 7 - sz * 5);
    rimR.current?.position.set(bx * 7 + sx * 5, 4, bz * 7 + sz * 5);
    bg.copy(back ? warm : dark);
    scene.background = bg;
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(bg);
  });
  return (
    <>
      <ambientLight intensity={0.06} />
      <directionalLight ref={key} position={[3, 7, 7]} intensity={1.1} color="#ffffff" />
      <directionalLight ref={rimL} position={[-5, 5, -7]} intensity={2.4} color="#ffe6c4" />
      <directionalLight ref={rimR} position={[5, 4, -7]} intensity={2} color="#ffe0b0" />
    </>
  );
}

/**
 * Camera: over the parts on the floor, crane up while it builds, then a low
 * hero shot in front of the sun. Once the suit stands, the cursor circles the
 * camera all the way round him (left edge to right edge = one full turn).
 */
function Rig({ progress, still, view }: { progress: React.MutableRefObject<number>; still: boolean; view: View }) {
  const { camera, pointer } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  const cur = useRef(new THREE.Vector2());
  const yaw = useRef(0);
  const lift = useRef(0);
  useFrame((st, dt) => {
    const P = progress.current;
    const t = st.clock.elapsedTime;
    cur.current.x = THREE.MathUtils.damp(cur.current.x, still ? 0 : pointer.x * 0.4, 2, dt);
    cur.current.y = THREE.MathUtils.damp(cur.current.y, still ? 0 : pointer.y * 0.25, 2, dt);
    if (P < (TL.white + TL.reveal) / 2) {
      yaw.current = 0;
      lift.current = 0;
      const k = smooth((P - 0.02) / (TL.asmEnd - 0.02));
      const c = smooth((P - TL.asmEnd) / (TL.blast - TL.asmEnd));
      const ang = -0.55 + k * 0.6 + (still ? 0 : Math.sin(t * 0.2) * 0.03);
      const rad = 9.6 - k * 1.8 - c * 0.6;
      const y = 6.2 - k * 3.4 - c * 0.2;
      camera.position.set(Math.sin(ang) * rad + cur.current.x, y + cur.current.y, Math.cos(ang) * rad);
      look.set(0, 0.4 + k * 1.75 + c * 0.1, 0);
    } else {
      const k = smooth((P - TL.reveal) / (1 - TL.reveal));
      const o = smooth((P - ORBIT_AT) / 0.05);
      yaw.current = THREE.MathUtils.damp(yaw.current, o * pointer.x * Math.PI, 3, dt);
      lift.current = THREE.MathUtils.damp(lift.current, o * pointer.y, 3, dt);
      const rad = 9.2 - k * 1.3;
      const y = 1.2 + k * 0.3 + lift.current * 1.6 + (1 - o) * cur.current.y * 0.5;
      camera.position.set(Math.sin(yaw.current) * rad + (1 - o) * cur.current.x * 0.6, Math.max(0.35, y), Math.cos(yaw.current) * rad);
      look.set(0, 2.3 + k * 0.08, 0);
    }
    view.current.yaw = yaw.current;
    camera.lookAt(look);
  });
  return null;
}

function Effects({ tier, sun, progress }: { tier: GpuTier; sun: THREE.Mesh | null; progress: React.MutableRefObject<number> }) {
  const rays = useRef<GodRaysEffect>(null);
  useFrame(() => {
    const P = progress.current;
    if (rays.current) rays.current.blendMode.opacity.value = P >= TL.reveal - 0.03 ? 1 : 0;
  });
  if (tier < 2) return null;
  return (
    <EffectComposer autoClear={false} multisampling={tier >= 3 ? 4 : 0}>
      {sun ? (
        <GodRays ref={rays} sun={sun} samples={tier >= 3 ? 72 : 48} density={0.97} decay={0.95} weight={0.5} exposure={0.42} clampMax={1} blur resolutionScale={0.5} />
      ) : (
        <></>
      )}
      <Bloom intensity={0.75} luminanceThreshold={0.72} luminanceSmoothing={0.25} mipmapBlur />
      <Vignette eskil={false} offset={0.2} darkness={0.85} />
    </EffectComposer>
  );
}

export default function MarkScene({ tier, reducedMotion, active, progress }: { tier: GpuTier; reducedMotion: boolean; active: boolean; progress: React.MutableRefObject<number> }) {
  const [sun, setSun] = useState<THREE.Mesh | null>(null);
  const view = useRef({ yaw: 0 });
  const assembly = useRef(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      assembly.current = Math.min(1, progress.current / TL.asmEnd);
      raf = requestAnimationFrame(tick);
    };
    if (active) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, progress]);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 36, near: 0.1, far: 80, position: [0, 6, 9.6] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <fog attach="fog" args={["#020203", 12, 30]} />
      <Environment resolution={tier >= 2 ? 256 : 128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 7, 3]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#8FB3FF" position={[-6, 2.5, 3]} rotation-y={Math.PI / 2} scale={[2.5, 8, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffdcae" position={[6, 2.5, 3]} rotation-y={-Math.PI / 2} scale={[2.5, 8, 1]} />
        <Lightformer form="rect" intensity={6} position={[-4.5, 3, -4]} rotation-y={Math.PI / 4} scale={[0.6, 9, 1]} />
        <Lightformer form="rect" intensity={5} color="#ffe2b8" position={[4.5, 3, -4]} rotation-y={-Math.PI / 4} scale={[0.6, 9, 1]} />
        <Lightformer form="ring" intensity={0.9} position={[0, 2.5, 9]} scale={5} />
      </Environment>
      <Stage progress={progress} view={view} />
      <Rig progress={progress} still={reducedMotion} view={view} />
      <Ground progress={assembly} />
      <Suspense fallback={null}>
        <Mark progress={progress} tier={tier} reducedMotion={reducedMotion} />
      </Suspense>
      <Blast progress={progress} />
      <Sun progress={progress} onSun={setSun} view={view} />
      <Effects tier={tier} sun={sun} progress={progress} />
    </Canvas>
  );
}
