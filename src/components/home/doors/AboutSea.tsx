"use client";
/* eslint-disable react-hooks/immutability -- three.js buffers, uniforms and objects are mutated every frame by design */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ToneMapping, Noise } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GpuTier } from "@/lib/gpu";
import { glowTex } from "@/components/home/missions/art/kit";

/**
 * Door 01 · About, "Built from parts."
 *
 * A dark sea at night, flowing toward the viewer, under one shaft of light.
 * Metal parts surface where the light meets the water, leave ripples behind,
 * spiral up the beam and lock into a slowly turning ring around a warm core.
 * Each part stays a while, then lets go and the next one rises: a self that
 * is always being rebuilt from parts.
 */

const BEAM = new THREE.Vector3(2.7, 0, -5.6);
const CORE = new THREE.Vector3(2.7, 2.9, -5.6);
const PARTS = 210;
const RIPPLES = 8;

const O = new THREE.Object3D();
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/* Shared wave field: long swells plus a fine flowing chop. */
const WAVES = /* glsl */ `
uniform float uTime;
float swell(vec2 p, float t) {
  float h = 0.0;
  h += 0.20 * pow(sin(dot(p, vec2(0.12, 0.99)) * 0.85 + t * 0.85) * 0.5 + 0.5, 1.6);
  h += 0.12 * pow(sin(dot(p, vec2(-0.55, 0.83)) * 1.35 + t * 1.15) * 0.5 + 0.5, 1.6);
  h += 0.07 * sin(dot(p, vec2(0.86, 0.5)) * 2.2 + t * 1.55);
  h += 0.04 * sin(dot(p, vec2(-0.25, 0.97)) * 3.6 + t * 2.1);
  return h - 0.18;
}
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}
float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
float chop(vec2 p, float t) {
  // flowing detail: the surface drifts toward the viewer and warps as it goes
  vec2 q = p + vec2(0.0, t * 0.55);
  vec2 w = vec2(gnoise(q * 0.35 + t * 0.05), gnoise(q * 0.35 + 7.3 - t * 0.04));
  q += w * 1.6;
  float n = gnoise(q * 1.6) * 0.5 + gnoise(q * 3.4 + t * 0.3) * 0.25 + gnoise(q * 7.1 - t * 0.5) * 0.11;
  return n * 0.09;
}
`;

const seaVert = /* glsl */ `
${WAVES}
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  w.y += swell(w.xz, uTime);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const seaFrag = /* glsl */ `
${WAVES}
uniform vec3 uCore;
uniform vec3 uBeam;
uniform vec4 uRip[${RIPPLES}];
uniform float uPulse;
varying vec3 vWorld;

float height(vec2 p) {
  float h = swell(p, uTime) + chop(p, uTime);
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec4 r = uRip[i];
    if (r.w <= 0.0) continue;
    float d = length(p - r.xy);
    float age = r.z;
    h += 0.035 * r.w * sin(d * 22.0 - age * 9.0) * exp(-age * 1.4) * smoothstep(age * 1.1 + 0.15, age * 1.1 - 0.25, d);
  }
  return h;
}

vec3 sky(vec3 r) {
  float y = clamp(r.y, 0.0, 1.0);
  vec3 c = mix(vec3(0.018, 0.021, 0.028), vec3(0.003, 0.004, 0.006), pow(y, 0.45));
  return c;
}

void main() {
  vec2 p = vWorld.xz;
  float e = 0.04;
  float h0 = height(p);
  float hx = height(p + vec2(e, 0.0));
  float hz = height(p + vec2(0.0, e));
  vec3 N = normalize(vec3(h0 - hx, e, h0 - hz));
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);

  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  vec3 col = vec3(0.004, 0.007, 0.011);
  // light scattered just under the crests near the beam
  float nearBeam = exp(-pow(length(p - uBeam.xz) / 3.2, 2.0));
  col += vec3(0.05, 0.075, 0.09) * max(h0 + 0.12, 0.0) * (0.25 + nearBeam * 1.6);
  col = mix(col, sky(R), fres);

  // the core and the shaft mirrored in moving water: a broken path of light
  vec3 L = normalize(uCore - vWorld);
  float s = max(dot(R, L), 0.0);
  vec3 warm = vec3(1.0, 0.86, 0.62);
  col += warm * (pow(s, 380.0) * 9.0 + pow(s, 60.0) * 0.55 + pow(s, 9.0) * 0.05) * uPulse;
  vec3 Ltop = normalize(vec3(uBeam.x, 14.0, uBeam.z) - vWorld);
  float sb = max(dot(R, Ltop), 0.0);
  col += vec3(0.82, 0.88, 1.0) * (pow(sb, 220.0) * 3.0 + pow(sb, 24.0) * 0.12);
  // pool of light where the shaft lands
  col += vec3(0.75, 0.82, 0.95) * exp(-pow(length(p - uBeam.xz) / 1.15, 2.0)) * (0.10 + 0.25 * max(N.y - 0.9, 0.0) * 10.0);

  // haze toward the horizon
  float fog = 1.0 - exp(-dist * 0.045);
  col = mix(col, vec3(0.014, 0.017, 0.023), fog);
  gl_FragColor = vec4(col, 1.0);
}`;


function Sea({ ripples }: { ripples: React.MutableRefObject<Float32Array> }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: seaVert,
        fragmentShader: seaFrag,
        uniforms: {
          uTime: { value: 0 },
          uCore: { value: CORE.clone() },
          uBeam: { value: BEAM.clone() },
          uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4()) },
          uPulse: { value: 1 },
        },
      }),
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uPulse.value = 0.85 + 0.15 * Math.sin(t * 1.3);
    const r = ripples.current;
    (mat.uniforms.uRip.value as THREE.Vector4[]).forEach((v, i) => v.set(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]));
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -18]} material={mat} frustumCulled={false}>
      <planeGeometry args={[90, 56, 300, 200]} />
    </mesh>
  );
}


/* ── Sky: dark gradient, horizon glow, a faint Milky Way with dust lanes ── */

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const skyFrag = /* glsl */ `
uniform vec3 uBeamDir;
varying vec3 vDir;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 c = mix(vec3(0.014, 0.017, 0.024), vec3(0.0015, 0.002, 0.0035), smoothstep(-0.02, 0.35, y));
  c += vec3(0.045, 0.042, 0.038) * exp(-abs(y) * 60.0);
  // Milky Way: a soft band across the sky, broken by dark dust lanes
  vec3 bandN = normalize(vec3(0.55, 0.35, 0.75));
  float b = dot(d, bandN);
  float band = exp(-b * b / 0.022);
  float glow = fbm(d * 5.0 + 3.0);
  float dust = smoothstep(0.45, 0.75, fbm(d * 9.0 + 11.0)) * exp(-b * b / 0.006);
  float mw = band * (0.35 + 0.9 * glow) * (1.0 - 0.75 * dust);
  c += vec3(0.055, 0.058, 0.07) * mw * smoothstep(0.0, 0.25, y);
  c += vec3(0.06, 0.05, 0.04) * pow(band, 6.0) * glow * smoothstep(0.0, 0.25, y);
  // halo high above where the shaft comes from
  float a = max(dot(d, normalize(uBeamDir)), 0.0);
  c += vec3(0.6, 0.66, 0.78) * (pow(a, 90.0) * 0.45 + pow(a, 12.0) * 0.04);
  gl_FragColor = vec4(c, 1.0);
}`;

/* ── Round, soft points: stars (fixed pixel size) and motes (by distance) ── */

const starVert = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
uniform float uPx;
uniform float uTime;
uniform float uAtten;
varying vec3 vColor;
varying float vCore;
varying float vSpike;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.7 + 0.3 * sin(uTime * (0.8 + aPhase * 2.5) + aPhase * 50.0) * sin(uTime * 1.7 + aPhase * 13.0);
  float core = aSize * uPx;
  if (uAtten > 0.0) core *= uAtten / max(-mv.z, 0.5);
  vSpike = step(1.9, aSize);
  float px = vSpike > 0.5 ? core * 14.0 : max(core * 4.0, 3.0);
  gl_PointSize = px;
  vCore = core / px;
  vColor = aColor * tw;
}`;
const starFrag = /* glsl */ `
varying vec3 vColor;
varying float vCore;
varying float vSpike;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float k = max(vCore, 0.02);
  float core = exp(-r * r / (k * k * 0.9));
  float halo = exp(-r / (k * 2.4)) * 0.35;
  float spike = vSpike * (exp(-abs(p.y) / 0.012) * pow(max(1.0 - abs(p.x), 0.0), 3.0) + exp(-abs(p.x) / 0.012) * pow(max(1.0 - abs(p.y), 0.0), 3.0)) * 0.55;
  float a = (core + halo + spike) * (1.0 - smoothstep(0.85, 1.0, r));
  gl_FragColor = vec4(vColor * a, 1.0);
}`;

function usePointsMaterial(atten: number) {
  const { gl } = useThree();
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVert,
        fragmentShader: starFrag,
        uniforms: { uPx: { value: gl.getPixelRatio() }, uTime: { value: 0 }, uAtten: { value: atten } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [gl, atten],
  );
}

function pointsGeo(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const STAR_TINTS = [new THREE.Color("#c9d8ff"), new THREE.Color("#ffffff"), new THREE.Color("#fff2dc"), new THREE.Color("#ffd8a8"), new THREE.Color("#b8ccff")];

function Stars() {
  const N = 2600;
  const geo = useMemo(() => {
    const g = pointsGeo(N);
    const r = rand(42);
    const pos = g.attributes.position.array as Float32Array;
    const size = g.attributes.aSize.array as Float32Array;
    const col = g.attributes.aColor.array as Float32Array;
    const ph = g.attributes.aPhase.array as Float32Array;
    const bandN = new THREE.Vector3(0.55, 0.35, 0.75).normalize();
    const d = new THREE.Vector3();
    let i = 0;
    while (i < N) {
      d.set(r() * 2 - 1, r() * 0.9 + 0.012, r() * 2 - 1).normalize();
      if (d.y < 0.012) continue;
      // more stars crowd into the Milky Way
      const b = d.dot(bandN);
      if (r() > 0.35 + 0.65 * Math.exp((-b * b) / 0.03)) continue;
      d.multiplyScalar(62);
      pos.set([d.x, d.y, d.z], i * 3);
      const m = Math.pow(r(), 7);
      size[i] = 0.45 + m * 2.4 + (r() < 0.006 ? 1.2 : 0);
      const c = STAR_TINTS[Math.floor(r() * STAR_TINTS.length)];
      const k = 0.35 + m * 2.2;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
      ph[i] = r();
      i++;
    }
    return g;
  }, []);
  const mat = usePointsMaterial(0);
  useFrame(({ clock, gl }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uPx.value = gl.getPixelRatio();
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={0} />;
}

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        uniforms: { uBeamDir: { value: new THREE.Vector3(0.1, 1, -0.12) } },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  return (
    <mesh material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[70, 64, 32]} />
    </mesh>
  );
}

/* ── The light shaft: three soft nested layers, no hard edge ─────────────── */

const beamVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vY;
varying float vA;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  vY = position.y;
  vA = atan(position.z, position.x);
  gl_Position = projectionMatrix * mv;
}`;
const beamFrag = /* glsl */ `
uniform float uTime;
uniform float uH;
uniform float uK;
uniform float uP;
varying vec3 vN;
varying vec3 vV;
varying float vY;
varying float vA;
float hs(vec2 x) { return fract(sin(dot(x, vec2(91.7, 37.3))) * 4375.85); }
float n2(vec2 x) { vec2 i = floor(x); vec2 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float core = pow(facing, uP);
  float y = vY / uH + 0.5;
  float fall = smoothstep(0.0, 0.04, y) * (1.0 - smoothstep(0.45, 1.0, y));
  // slow streaks of light and dust drifting down the shaft
  float streak = 0.6 + 0.4 * n2(vec2(vA * 3.0, vY * 0.6 + uTime * 0.35));
  float drift = 0.8 + 0.2 * n2(vec2(vA * 9.0, vY * 3.0 - uTime * 0.9));
  vec3 c = vec3(0.8, 0.86, 1.0) * core * fall * streak * drift * uK;
  gl_FragColor = vec4(c, 1.0);
}`;

function Beam() {
  const H = 16;
  const layers = useMemo(
    () =>
      [
        [0.22, 0.42, 0.5, 3.0],
        [0.55, 0.95, 0.16, 2.4],
        [1.2, 2.1, 0.05, 1.6],
      ].map(([rt, rb, k, p]) => ({
        rt,
        rb,
        mat: new THREE.ShaderMaterial({
          vertexShader: beamVert,
          fragmentShader: beamFrag,
          uniforms: { uTime: { value: 0 }, uH: { value: H }, uK: { value: k }, uP: { value: p } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      })),
    [],
  );
  useFrame(({ clock }) => layers.forEach((l, i) => (l.mat.uniforms.uTime.value = clock.elapsedTime * (1 - i * 0.2))));
  return (
    <group position={[BEAM.x, H / 2 - 0.1, BEAM.z]}>
      {layers.map((l, i) => (
        <mesh key={i} material={l.mat}>
          <cylinderGeometry args={[l.rt, l.rb, H, 96, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

/* ── The parts ───────────────────────────────────────────────────────────── */

function withColor(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** Four kinds of part, each about one unit across. */
function buildKinds() {
  // armour plate
  const plate = withColor(new RoundedBoxGeometry(1, 0.2, 0.62, 3, 0.07), "#ffffff");
  // chip: black package with gold gull-wing pins
  const chipParts: THREE.BufferGeometry[] = [withColor(new THREE.BoxGeometry(0.7, 0.13, 0.7), "#141519")];
  const top = new THREE.BoxGeometry(0.16, 0.012, 0.16);
  top.translate(-0.2, 0.07, -0.2);
  chipParts.push(withColor(top, "#3a3d44"));
  for (let s = 0; s < 4; s++)
    for (let k = 0; k < 6; k++) {
      const pin = new THREE.BoxGeometry(0.045, 0.03, 0.14);
      pin.translate(-0.25 + k * 0.1, -0.03, 0.4);
      pin.rotateY((s * Math.PI) / 2);
      chipParts.push(withColor(pin, "#d9a85a"));
    }
  const chip = mergeGeometries(chipParts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  // electrolytic capacitor: dark sleeve, bright scored top
  const body = withColor(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 28), "#20324a");
  const capTop = new THREE.CylinderGeometry(0.192, 0.192, 0.02, 28);
  capTop.translate(0, 0.285, 0);
  const cap = mergeGeometries([body, withColor(capTop, "#c9ced6")])!;
  cap.rotateZ(Math.PI / 2);
  // hex nut
  const hex = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 0) hex.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
    else hex.lineTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
  }
  hex.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.15, 0, Math.PI * 2, true);
  hex.holes.push(hole);
  const nutG = new THREE.ExtrudeGeometry(hex, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 });
  nutG.center();
  nutG.rotateX(Math.PI / 2);
  const nut = withColor(nutG, "#ffffff");
  [plate, chip, cap, nut].forEach((g) => g.computeVertexNormals());
  return [plate, chip, cap, nut];
}

const KIND_MAT: [number, number, number][] = [
  // metalness, roughness, clearcoat
  [0.95, 0.24, 0.4],
  [0.35, 0.32, 1.0],
  [0.4, 0.35, 0.8],
  [1.0, 0.28, 0.2],
];
const KIND_SIZE = [0.24, 0.22, 0.2, 0.2];

type Seed = { kind: number; slot: number; sa: number; sr: number; a: number; rr: number; ry: number; off: number; size: number; gold: boolean; tilt: number };

/** Where part s is at life-phase u (0 surface … 1 let go). */
function partAt(s: Seed, u: number, spin: number, t: number, out: THREE.Vector3) {
  const ang = s.a + spin;
  const sx = CORE.x + Math.cos(ang) * s.rr;
  const sy = CORE.y + s.ry + Math.sin(ang * 3 + t * 0.6) * 0.025;
  const sz = CORE.z + Math.sin(ang) * s.rr;
  const px = BEAM.x + Math.cos(s.sa) * s.sr;
  const pz = BEAM.z + Math.sin(s.sa) * s.sr * 0.7;
  if (u < 0.06) return out.set(px, -0.4 + (u / 0.06) * 0.45, pz);
  if (u < 0.46) {
    const k = ease((u - 0.06) / 0.4);
    const sw = (1 - k) * 2.6;
    const cx = px + (sx - px) * k - BEAM.x;
    const cz = pz + (sz - pz) * k - BEAM.z;
    const ca = Math.cos(sw);
    const sn = Math.sin(sw);
    return out.set(BEAM.x + cx * ca - cz * sn, 0.05 + (sy - 0.05) * k + Math.sin(k * Math.PI) * 0.45, BEAM.z + cx * sn + cz * ca);
  }
  const lift = u > 0.95 ? ((u - 0.95) / 0.05) * 0.25 : 0;
  return out.set(sx, sy + lift, sz);
}

const SPEED = 0.045;
const SPARKS = 5;
const DROPS = 3;

function Parts({ ripples }: { ripples: React.MutableRefObject<Float32Array> }) {
  const kinds = useMemo(() => buildKinds(), []);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const ring = useRef<THREE.Group>(null);
  const seeds = useMemo<Seed[]>(() => {
    const r = rand(9);
    const per = [0, 0, 0, 0];
    return Array.from({ length: PARTS }, (_, k) => {
      const band = k % 3;
      const kind = band === 1 ? (r() < 0.5 ? 1 : 2) : r() < 0.75 ? 0 : 3;
      return {
        kind,
        slot: per[kind]++,
        sa: r() * Math.PI * 2,
        sr: 0.5 + r() * 2.1,
        a: (Math.floor(k / 3) / (PARTS / 3)) * Math.PI * 2 + band * 0.04,
        rr: 1.0 + band * 0.24,
        ry: (band - 1) * 0.2,
        off: (k * 0.61803) % 1,
        size: 0.85 + r() * 0.3,
        gold: r() < 0.22,
        tilt: (r() - 0.5) * 0.2,
      };
    });
  }, []);
  const counts = useMemo(() => [0, 1, 2, 3].map((k) => seeds.filter((s) => s.kind === k).length), [seeds]);
  const fx = useMemo(() => {
    const g = pointsGeo(PARTS * (SPARKS + DROPS));
    const r = rand(5);
    const ph = g.attributes.aPhase.array as Float32Array;
    for (let i = 0; i < ph.length; i++) ph[i] = r();
    return g;
  }, []);
  const fxMat = usePointsMaterial(26);
  const steel = useMemo(() => new THREE.Color("#b9c0cc"), []);
  const gold = useMemo(() => new THREE.Color("#d9a85a"), []);
  const white = useMemo(() => new THREE.Color("#ffffff"), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Vector3(), []);
  const spark = useMemo(() => new THREE.Color("#ffd9a0"), []);
  const drop = useMemo(() => new THREE.Color("#cfe0ff"), []);
  useFrame(({ clock, gl }) => {
    const t = clock.elapsedTime;
    const spin = t * 0.22;
    if (ring.current) ring.current.rotation.y = spin;
    const rip = ripples.current;
    rip.fill(0);
    let ri = 0;
    const fpos = fx.attributes.position.array as Float32Array;
    const fsize = fx.attributes.aSize.array as Float32Array;
    const fcol = fx.attributes.aColor.array as Float32Array;
    const fph = fx.attributes.aPhase.array as Float32Array;
    seeds.forEach((s, i) => {
      const u = (t * SPEED + s.off) % 1;
      partAt(s, u, spin, t, p);
      let scale = s.size * KIND_SIZE[s.kind];
      const ang = s.a + spin;
      if (u < 0.06) scale *= u / 0.06;
      if (u > 0.95) scale *= 1 - (u - 0.95) / 0.05;
      O.position.copy(p);
      if (u < 0.46) {
        // tumbling on the way up, settling as it arrives
        const k = clamp01((u - 0.06) / 0.4);
        const tum = (1 - ease(k)) * (4 + i * 0.37);
        O.rotation.set(tum * 0.8 + s.tilt, -ang + Math.PI / 2 + tum, tum * 0.5);
      } else {
        O.rotation.set(s.tilt, -ang + Math.PI / 2, 0.1 + (s.ry * 0.6));
      }
      O.scale.setScalar(scale);
      O.updateMatrix();
      const m = meshes.current[s.kind];
      if (m) {
        m.setMatrixAt(s.slot, O.matrix);
        m.setColorAt(s.slot, s.kind === 0 || s.kind === 3 ? (s.gold ? gold : steel) : white);
      }
      // ripples where parts break the surface
      if (u > 0.04 && u < 0.2 && ri < RIPPLES) {
        rip.set([BEAM.x + Math.cos(s.sa) * s.sr, BEAM.z + Math.sin(s.sa) * s.sr * 0.7, (u - 0.04) / SPEED, 1], ri * 4);
        ri++;
      }
      // sparks when it locks in
      const base = i * (SPARKS + DROPS);
      const since = (u - 0.46) / SPEED;
      for (let k = 0; k < SPARKS; k++) {
        const j = base + k;
        const on = since > 0 && since < 0.9;
        if (on) {
          const a = fph[j] * Math.PI * 2;
          const v = 0.6 + fph[(j + 7) % fph.length] * 1.2;
          q.copy(p);
          q.x += Math.cos(a) * v * since;
          q.z += Math.sin(a) * v * since;
          q.y += (fph[(j + 3) % fph.length] - 0.3) * v * since - 1.6 * since * since;
          fpos.set([q.x, q.y, q.z], j * 3);
          fsize[j] = 0.55;
          const f = Math.pow(1 - since / 0.9, 2) * 2.4;
          fcol.set([spark.r * f, spark.g * f, spark.b * f], j * 3);
        } else {
          fsize[j] = 0;
          fcol.set([0, 0, 0], j * 3);
        }
      }
      // water running off as it climbs
      for (let k = 0; k < DROPS; k++) {
        const j = base + SPARKS + k;
        const ue = 0.07 + k * 0.035;
        const dt = (u - ue) / SPEED;
        if (dt > 0 && dt < 1.4) {
          partAt(s, ue, spin, t, q);
          const y = q.y - 4.9 * dt * dt;
          if (y > 0) {
            fpos.set([q.x + (fph[j] - 0.5) * 0.1, y, q.z + (fph[(j + 5) % fph.length] - 0.5) * 0.1], j * 3);
            fsize[j] = 0.35;
            const f = 0.9;
            fcol.set([drop.r * f, drop.g * f, drop.b * f], j * 3);
            continue;
          }
        }
        fsize[j] = 0;
        fcol.set([0, 0, 0], j * 3);
      }
    });
    meshes.current.forEach((m) => {
      if (!m) return;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    fx.attributes.position.needsUpdate = true;
    fx.attributes.aSize.needsUpdate = true;
    fx.attributes.aColor.needsUpdate = true;
    fxMat.uniforms.uTime.value = t;
    fxMat.uniforms.uPx.value = gl.getPixelRatio();
  });
  return (
    <>
      {kinds.map((g, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            meshes.current[k] = m;
          }}
          args={[g, undefined, counts[k]]}
          frustumCulled={false}
        >
          <meshPhysicalMaterial vertexColors metalness={KIND_MAT[k][0]} roughness={KIND_MAT[k][1]} clearcoat={KIND_MAT[k][2]} clearcoatRoughness={0.15} envMapIntensity={1.4} />
        </instancedMesh>
      ))}
      <points geometry={fx} material={fxMat} frustumCulled={false} />
      {/* the frame the parts lock into */}
      <group ref={ring} position={CORE}>
        {[1.0, 1.24, 1.48].map((r, i) => (
          <mesh key={r} rotation-x={Math.PI / 2} position-y={(i - 1) * 0.2}>
            <torusGeometry args={[r, 0.005, 6, 200]} />
            <meshBasicMaterial color={i === 1 ? "#E3B062" : "#cfd8ea"} transparent opacity={0.4} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

function Core() {
  const ref = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ref.current) {
      ref.current.rotation.set(t * 0.3, t * 0.5, 0);
      ref.current.scale.setScalar(1 + Math.sin(t * 1.3) * 0.05);
    }
    if (halo.current) halo.current.scale.setScalar(2.4 + Math.sin(t * 1.3) * 0.2);
  });
  return (
    <group position={CORE}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[0.2, 2]} />
        <meshBasicMaterial color={new THREE.Color("#ffe2b0").multiplyScalar(3)} toneMapped={false} />
      </mesh>
      <sprite ref={halo}>
        <spriteMaterial map={glowTex()} color="#f6d9a6" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.7} toneMapped={false} />
      </sprite>
      <pointLight color="#ffd9a0" intensity={26} distance={9} decay={2} />
    </group>
  );
}

/** Dust drifting in the shaft and fine spray over the water, as round soft points. */
function Motes() {
  const N = 420;
  const geo = useMemo(() => {
    const g = pointsGeo(N);
    const r = rand(3);
    const size = g.attributes.aSize.array as Float32Array;
    const col = g.attributes.aColor.array as Float32Array;
    const ph = g.attributes.aPhase.array as Float32Array;
    for (let i = 0; i < N; i++) {
      size[i] = 0.25 + Math.pow(r(), 3) * 0.6;
      const k = i < 300 ? 0.5 + r() * 0.6 : 0.25 + r() * 0.3;
      col.set([0.85 * k, 0.9 * k, k], i * 3);
      ph[i] = r();
    }
    return g;
  }, []);
  const seeds = useMemo(() => {
    const r = rand(13);
    return Array.from({ length: N }, (_, i) => (i < 300 ? [r() * Math.PI * 2, Math.sqrt(r()) * 1.0, r() * 10, 0.05 + r() * 0.15, 0] : [r() * 18 - 9, r() * 0.5, r() * 14, 0.2 + r() * 0.3, 1]));
  }, []);
  const mat = usePointsMaterial(26);
  useFrame(({ clock, gl }) => {
    const t = clock.elapsedTime;
    const a = geo.attributes.position.array as Float32Array;
    seeds.forEach(([p, q, r, v, kind], i) => {
      if (kind === 0) {
        const y = 10 - ((r + t * v) % 10);
        const ang = p + t * 0.12;
        const w = q * (0.4 + y * 0.05);
        a.set([BEAM.x + Math.cos(ang) * w, y, BEAM.z + Math.sin(ang) * w], i * 3);
      } else {
        a.set([p + Math.sin(t * 0.3 + i) * 0.3, 0.08 + q + Math.sin(t * v * 3 + i) * 0.05, ((r + t * v * 1.5) % 14) - 14 + 2], i * 3);
      }
    });
    geo.attributes.position.needsUpdate = true;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uPx.value = gl.getPixelRatio();
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** Slow drift, and a little parallax toward the pointer. */
function Rig({ pointer }: { pointer: React.MutableRefObject<[number, number]> }) {
  const { camera, size } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 1.6);
    const [px, py] = pointer.current;
    camera.position.x += (-0.2 + Math.sin(t * 0.07) * 0.35 + px * 0.45 - camera.position.x) * k;
    camera.position.y += (1.25 + Math.sin(t * 0.11) * 0.08 - py * 0.18 - camera.position.y) * k;
    camera.position.z = 7.4;
    look.set(size.width < size.height ? 2.5 : 1.2, 1.6, -5);
    camera.lookAt(look);
  });
  return null;
}

/** Studio light for the metal parts to reflect: a tall strip (the shaft), a warm ring (the core), a cool fill. */
function Reflections() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#020305"]} />
      <Lightformer form="rect" intensity={5} color="#e8eeff" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[1.2, 10, 1]} />
      <Lightformer form="ring" intensity={3} color="#ffd9a0" position={[0, 0, 3]} scale={2} />
      <Lightformer form="rect" intensity={1.2} color="#9fb6ff" position={[-5, 1, -2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
      <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[6, 1, 1]} />
    </Environment>
  );
}

function Scene({ tier, pointer }: { tier: GpuTier; pointer: React.MutableRefObject<[number, number]> }) {
  const ripples = useRef(new Float32Array(RIPPLES * 4));
  return (
    <>
      <Rig pointer={pointer} />
      <Reflections />
      <ambientLight intensity={0.06} />
      <directionalLight position={[BEAM.x, 14, BEAM.z + 1]} intensity={1.6} color="#dfe7ff" />
      <Sky />
      <Stars />
      <Sea ripples={ripples} />
      <Beam />
      <Parts ripples={ripples} />
      <Core />
      <Motes />
      {tier >= 2 ? (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.8} luminanceThreshold={0.6} luminanceSmoothing={0.3} mipmapBlur radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.28} darkness={0.7} />
          <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.08} />
        </EffectComposer>
      ) : null}
    </>
  );
}

export default function AboutSea({ tier }: { tier: GpuTier }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const pointer = useRef<[number, number]>([0, 0]);
  const [on, setOn] = useState(false);
  // never below the screen's own pixels (1.75 at most): soft, jagged edges made it look fake
  const [dpr] = useState<[number, number]>(() => [1, Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, tier >= 3 ? 1.75 : 1.5)]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: "10% 0px" });
    io.observe(el);
    const move = (e: PointerEvent) => {
      pointer.current = [(e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1];
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);
  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        frameloop={on ? "always" : "never"}
        dpr={dpr}
        camera={{ position: [-0.2, 1.25, 7.4], fov: 42, near: 0.1, far: 200 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <Scene tier={tier} pointer={pointer} />
      </Canvas>
    </div>
  );
}
