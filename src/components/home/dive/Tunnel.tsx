"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { P, TUNNEL, span, type DiveProgress } from "./dive";
import { rng } from "./dieTexture";

/**
 * Inside the horizon: a fall through one huge, open lattice. Heavy truss
 * girders frame the view, a dense net of struts and an inner mesh close in
 * around the axis, rings of fragments orbit it, glowing clusters sit on the
 * nodes, and an open sky behind it all shifts from deep blue through teal and
 * amber to white heat as the core rushes up and swallows the frame.
 *
 * Everything solid is lit by the core ahead (one point light, flat faces from
 * screen-space derivatives), so the lattice reads as real metal and glass
 * rather than flat glowing lines.
 */

type Prog = React.MutableRefObject<DiveProgress>;

const U = {
  time: { value: 0 },
  on: { value: 0 },
  hot: { value: 0 },
  core: { value: new THREE.Vector3() },
  fog: { value: new THREE.Color() },
};
const coreWorld = new THREE.Vector3();

// Sky colours along the fall: deep blue, teal, amber, white heat.
const SKY = [
  { at: 0.0, base: new THREE.Color(0.006, 0.012, 0.03), neb: new THREE.Color(0.12, 0.42, 0.62) },
  { at: 0.4, base: new THREE.Color(0.006, 0.02, 0.028), neb: new THREE.Color(0.08, 0.6, 0.62) },
  { at: 0.72, base: new THREE.Color(0.022, 0.014, 0.008), neb: new THREE.Color(0.95, 0.58, 0.22) },
  { at: 1.0, base: new THREE.Color(0.2, 0.17, 0.13), neb: new THREE.Color(1.0, 0.9, 0.75) },
];
const skyBase = new THREE.Color();
const skyNeb = new THREE.Color();
function skyAt(t: number) {
  let i = 0;
  while (i < SKY.length - 2 && t > SKY[i + 1].at) i++;
  const a = SKY[i];
  const b = SKY[i + 1];
  const k = THREE.MathUtils.smoothstep(t, a.at, b.at);
  skyBase.copy(a.base).lerp(b.base, k);
  skyNeb.copy(a.neb).lerp(b.neb, k);
}

/* ── Solid lattice: lit metal/glass, with emissive parts ── */

const solidVert = /* glsl */ `
attribute float aSeed;
attribute float aEmit;
attribute float aTint;
attribute float aSpin;
uniform float uTime;
varying vec3 vView;
varying float vSeed;
varying float vEmit;
varying float vTint;
varying float vDepth;
varying float vWorldZ;
void main() {
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  // Fragment rings orbit the axis.
  if (aSpin != 0.0) {
    float a = uTime * aSpin;
    float c = cos(a), s = sin(a);
    world.xy = mat2(c, s, -s, c) * world.xy;
  }
  vec4 mv = viewMatrix * world;
  vView = mv.xyz;
  vDepth = -mv.z;
  vWorldZ = world.z;
  vSeed = aSeed;
  vEmit = aEmit;
  vTint = aTint;
  gl_Position = projectionMatrix * mv;
}`;

const solidFrag = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform float uHot;
uniform vec3 uCore;
uniform vec3 uFog;
varying vec3 vView;
varying float vSeed;
varying float vEmit;
varying float vTint;
varying float vDepth;
varying float vWorldZ;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // Too close to the lens: thin out instead of filling the frame.
  float near = smoothstep(0.6, 2.4, vDepth);
  if (near < hash(gl_FragCoord.xy)) discard;

  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  vec3 v = normalize(-vView);
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = normalize(uCore - vView);
  vec3 h = normalize(l + v);
  float ndl = max(dot(n, l), 0.0);
  float spec = pow(max(dot(n, h), 0.0), 70.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);

  vec3 ice = vec3(0.45, 0.85, 1.0);
  vec3 gold = vec3(1.0, 0.7, 0.36);
  vec3 white = vec3(1.0, 0.97, 0.92);
  vec3 tint = vTint < 0.33 ? ice : (vTint < 0.66 ? white : gold);

  vec3 coreLight = mix(vec3(1.0, 0.92, 0.8), white, uHot) * (1.0 + uHot * 3.0);
  // Dark metal with a glassy sheen.
  // Back-light from the sky around, so the far side of every beam glows a
  // little in the colour of the space it is in.
  vec3 col = vec3(0.014, 0.018, 0.026) + uFog * 0.9;
  col += mix(vec3(0.5), tint, 0.65) * ndl * 0.75 * coreLight;
  col += coreLight * spec * 3.0;
  col += mix(tint, uFog * 4.0, 0.35) * fres * 0.8;

  // Emissive parts: glowing cubes and charged girders, with surges of light
  // rushing toward the core.
  float surge = exp(-pow(mod(vWorldZ + uTime * 60.0 + vSeed * 40.0, 90.0) - 45.0, 2.0) / 40.0);
  float flick = 0.75 + 0.25 * sin(uTime * (3.0 + vSeed * 6.0) + vSeed * 40.0);
  col += tint * vEmit * (2.2 * flick + surge * 2.5);

  // Distance haze in the colour of the sky.
  float haze = smoothstep(30.0, 240.0, vDepth);
  col = mix(col, uFog * 1.4, haze * 0.8);
  col = mix(col, white, uHot * 0.35);
  gl_FragColor = vec4(col * uOn, 1.0);
}`;

/* ── Speed streaks: additive, soft head, long fading tail ── */

const streakVert = /* glsl */ `
attribute float aSeed;
uniform float uTime;
varying vec3 vLocal;
varying float vSeed;
varying float vDepth;
void main() {
  vLocal = position;
  vSeed = aSeed;
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  float L = ${(TUNNEL.start - TUNNEL.end + 40).toFixed(1)};
  world.z = ${TUNNEL.end.toFixed(1)} + mod(world.z - ${TUNNEL.end.toFixed(1)} + uTime * (70.0 + aSeed * 90.0), L);
  vec4 mv = viewMatrix * world;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const streakFrag = /* glsl */ `
uniform float uOn;
uniform float uHot;
varying vec3 vLocal;
varying float vSeed;
varying float vDepth;
void main() {
  float across = length(vLocal.yz) * 2.0;
  float core = exp(-across * across * 3.0);
  float along = vLocal.x + 0.5;
  float light = core * along * along * (0.7 + 1.1 * fract(vSeed * 3.3));
  vec3 col = fract(vSeed * 7.7) < 0.6 ? vec3(0.6, 0.9, 1.0) : vec3(1.0, 0.82, 0.55);
  float far = 1.0 - smoothstep(80.0, 260.0, vDepth);
  float near = smoothstep(1.5, 10.0, vDepth);
  gl_FragColor = vec4(col * light * far * near * uOn * (1.0 + uHot), 1.0);
}`;

/* ── Open sky: a sphere around the camera ── */

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const skyFrag = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform float uHot;
uniform vec3 uBase;
uniform vec3 uNeb;
varying vec3 vDir;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 1.7; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float ahead = max(-d.z, 0.0);              // 1 = straight at the core
  float ang = acos(clamp(-d.z, -1.0, 1.0));  // angle from the core
  float az = atan(d.y, d.x);

  // Clouds of glowing gas, streaming outward from the core as you fall.
  vec3 q = d * 2.2 + vec3(0.0, 0.0, uTime * 0.18);
  float neb = fbm(q + fbm(q * 1.7 + uTime * 0.05) * 1.3);
  neb = smoothstep(0.42, 0.85, neb);

  // Long soft rays from the core.
  float rays = 0.55 + 0.45 * sin(az * 13.0 + uTime * 0.3) * sin(az * 7.0 - uTime * 0.21);
  float glow = exp(-ang * ang * 6.0) * (0.5 + 0.5 * rays) + exp(-ang * ang * 40.0) * 2.0;

  vec3 col = uBase;
  col += uNeb * neb * (0.035 + 0.16 * ahead * ahead);
  col += mix(uNeb, vec3(1.0, 0.95, 0.88), 0.55) * glow * (0.22 + uHot * 2.5);
  // A dusting of far lights.
  vec3 g = floor(d * 240.0);
  float star = step(0.9965, h3(g)) * h3(g + 3.1);
  col += vec3(0.8, 0.9, 1.0) * star * 0.8;
  gl_FragColor = vec4(col * uOn, 1.0);
}`;

/* ── Core: the white-gold light at the far end ── */

const coreVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const coreFrag = /* glsl */ `
uniform float uOn;
uniform float uHot;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 q = vUv - 0.5;
  float r = length(q);
  float a = atan(q.y, q.x);
  float rays = 0.6 + 0.4 * sin(a * 23.0 + uTime * 0.7) * sin(a * 9.0 - uTime * 0.4);
  vec3 c = vec3(1.0, 0.95, 0.86) * exp(-r * r * 90.0) * 6.0;
  c += vec3(1.0, 0.8, 0.5) * exp(-r * 10.0) * 1.2 * rays;
  c *= 1.0 - smoothstep(0.32, 0.5, r);
  gl_FragColor = vec4(c * uOn * (1.0 + uHot * 4.0), 1.0);
}`;

/* ── Building the lattice ── */

/** A truss girder along x from -0.5 to 0.5: four rails and zig-zag ties. */
function trussGeometry(segments: number) {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const corners = [
    [0.5, 0.5],
    [-0.5, 0.5],
    [-0.5, -0.5],
    [0.5, -0.5],
  ];
  for (const [y, z] of corners) {
    const b = new THREE.BoxGeometry(1, 0.2, 0.2);
    b.applyMatrix4(m.makeTranslation(0, y, z));
    parts.push(b);
  }
  for (let i = 0; i < segments; i++) {
    const x0 = -0.5 + i / segments;
    const x1 = -0.5 + (i + 1) / segments;
    for (let c = 0; c < 4; c++) {
      const [y0, z0] = corners[c];
      const [y1, z1] = corners[(c + 1) % 4];
      const flip = (i + c) % 2 === 0;
      const a = new THREE.Vector3(flip ? x1 : x0, y0, z0);
      const b = new THREE.Vector3(flip ? x0 : x1, y1, z1);
      const d = new THREE.Vector3().subVectors(b, a);
      const len = d.length();
      const g = new THREE.BoxGeometry(len, 0.12, 0.12);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
      g.applyMatrix4(m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
      parts.push(g);
    }
  }
  const out = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  parts.forEach((p) => p.dispose());
  return out;
}

type Batch = { mats: THREE.Matrix4[]; seed: number[]; emit: number[]; tint: number[]; spin: number[] };
const batch = (): Batch => ({ mats: [], seed: [], emit: [], tint: [], spin: [] });

function strutMatrix(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, th: number) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
  m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(len, th, th));
  return m;
}

function attach(g: THREE.BufferGeometry, b: Batch) {
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(b.seed), 1));
  g.setAttribute("aEmit", new THREE.InstancedBufferAttribute(new Float32Array(b.emit), 1));
  g.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(b.tint), 1));
  g.setAttribute("aSpin", new THREE.InstancedBufferAttribute(new Float32Array(b.spin), 1));
  return g;
}

function buildLattice(scale: number) {
  const r = rng(4242);
  const m = new THREE.Matrix4();
  const z0 = TUNNEL.start + 40;
  const z1 = TUNNEL.end - 30;
  const girders = batch();
  const struts = batch();
  const bits = batch();
  const push = (b: Batch, emit: number, tint: number, spin = 0) => {
    b.mats.push(m.clone());
    b.seed.push(r());
    b.emit.push(emit);
    b.tint.push(tint);
    b.spin.push(spin);
  };
  const dense = Math.max(0.45, scale);

  // 1. Outer frame: heavy truss girders on twisted hexagons, joined along and
  //    across, so the walls never open into a gap.
  const rings: THREE.Vector3[][] = [];
  const N = 6;
  for (let z = z0, k = 0; z > z1; z -= 11, k++) {
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + k * 0.19 + (r() - 0.5) * 0.25;
      const rad = 14 * (0.85 + r() * 0.3);
      ring.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z + (r() - 0.5) * 3));
    }
    rings.push(ring);
  }
  for (let k = 0; k < rings.length; k++) {
    for (let i = 0; i < N; i++) {
      const a = rings[k][i];
      const th = 0.7 + r() * 0.5;
      strutMatrix(m, a, rings[k][(i + 1) % N], th);
      push(girders, r() < 0.12 ? 0.35 : 0, r() < 0.5 ? 0 : 1);
      if (k + 1 < rings.length) {
        strutMatrix(m, a, rings[k + 1][i], th * 0.8);
        push(girders, 0, r() < 0.5 ? 0 : 1);
        if (r() < 0.6) {
          strutMatrix(m, a, rings[k + 1][(i + 1) % N], th * 0.7);
          push(girders, r() < 0.1 ? 0.35 : 0, r() < 0.5 ? 0 : 1);
        }
      }
      // Glowing clusters on the nodes.
      if (r() < 0.55) {
        const count = 4 + Math.floor(r() * 10 * dense);
        const tint = r() < 0.7 ? 0 : 0.9;
        for (let c = 0; c < count; c++) {
          const s = 0.18 + r() * 0.55;
          m.compose(
            a.clone().add(new THREE.Vector3((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3)),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3)),
            new THREE.Vector3(s, s, s * (0.6 + r())),
          );
          push(bits, r() < 0.6 ? 1 : 0.15, tint);
        }
      }
    }
  }

  // 2. A second, tighter cage of plain struts, twisting the other way.
  const inner: THREE.Vector3[][] = [];
  const M = 9;
  for (let z = z0, k = 0; z > z1; z -= 4.2 / dense, k++) {
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < M; i++) {
      const a = (i / M) * Math.PI * 2 - k * 0.15 + (r() - 0.5) * 0.3;
      const rad = 7.5 * (0.85 + r() * 0.3);
      ring.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z + (r() - 0.5) * 1.5));
    }
    inner.push(ring);
  }
  for (let k = 0; k < inner.length; k++) {
    for (let i = 0; i < M; i++) {
      const a = inner[k][i];
      if (r() < 0.75) {
        strutMatrix(m, a, inner[k][(i + 1) % M], 0.16 + r() * 0.12);
        push(struts, r() < 0.2 ? 0.6 : 0, r() < 0.6 ? 0 : r() < 0.6 ? 0.5 : 1);
      }
      if (k + 1 < inner.length) {
        strutMatrix(m, a, inner[k + 1][(i + 1) % M], 0.14 + r() * 0.1);
        push(struts, 0, r() < 0.6 ? 0 : 1);
        if (r() < 0.4) {
          strutMatrix(m, a, inner[k + 1][i], 0.1 + r() * 0.08);
          push(struts, 0, 0.5);
        }
      }
    }
  }

  // 3. The net: points scattered through the wall, each tied to its nearest
  //    neighbours, so the space between the cages is full of connections.
  const nodes: THREE.Vector3[] = [];
  const nNodes = Math.round(2600 * dense);
  for (let i = 0; i < nNodes; i++) {
    const a = r() * Math.PI * 2;
    const rad = 4 + Math.pow(r(), 0.8) * 9;
    nodes.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z1 + r() * (z0 - z1)));
  }
  nodes.sort((p, q) => p.z - q.z);
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const near: { j: number; d: number }[] = [];
    for (let j = Math.max(0, i - 40); j < Math.min(nodes.length, i + 40); j++) {
      if (j === i) continue;
      near.push({ j, d: a.distanceToSquared(nodes[j]) });
    }
    near.sort((p, q) => p.d - q.d);
    const links = 2 + (r() < 0.4 ? 1 : 0);
    for (let k = 0; k < links && k < near.length; k++) {
      if (near[k].j < i && r() < 0.5) continue;
      if (near[k].d > 49) continue;
      strutMatrix(m, a, nodes[near[k].j], 0.05 + r() * 0.07);
      push(struts, r() < 0.14 ? 0.5 + r() * 0.6 : 0, r() < 0.55 ? 0 : r() < 0.5 ? 0.5 : 1);
    }
  }

  // 4. Inner mesh: a dense sleeve of short struts close to the axis, which is
  //    what makes the far end look packed toward the core.
  const sleeve = Math.round(4200 * dense);
  for (let i = 0; i < sleeve; i++) {
    const a = r() * Math.PI * 2;
    const rad = 2.8 + r() * 2.2;
    const z = z1 + r() * (z0 - z1);
    const p0 = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z);
    const da = (r() - 0.5) * 0.9;
    const p1 = new THREE.Vector3(Math.cos(a + da) * rad, Math.sin(a + da) * rad, z + (r() - 0.5) * 4);
    strutMatrix(m, p0, p1, 0.04 + r() * 0.05);
    push(struts, r() < 0.12 ? 0.5 + r() * 0.7 : 0, r() < 0.5 ? 0 : r() < 0.5 ? 0.5 : 1);
  }

  // 5. Fragment rings: ribbons of chips orbiting the axis.
  for (let z = z0 - 10; z > z1; z -= 24 / dense) {
    const rad = 8 + r() * 6;
    const count = Math.round((120 + r() * 120) * dense);
    const tiltM = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, 0));
    const spin = (r() < 0.5 ? -1 : 1) * (0.08 + r() * 0.2);
    const tint = r() < 0.6 ? 0 : r() < 0.5 ? 0.5 : 0.9;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const rr = rad + (r() - 0.5) * 1.6;
      const p = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, (r() - 0.5) * 1.6).applyMatrix4(tiltM);
      p.z += z;
      const s = 0.08 + r() * r() * 0.6;
      m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(s * (1 + r() * 2.5), s, s * (0.4 + r())));
      push(bits, r() < 0.18 ? 0.9 : 0, tint, spin);
    }
  }

  // 6. Loose debris drifting through the wall.
  const loose = Math.round(1400 * dense);
  for (let i = 0; i < loose; i++) {
    const a = r() * Math.PI * 2;
    const rad = 3.5 + Math.pow(r(), 0.6) * 11;
    const s = 0.08 + r() * r() * 0.5;
    m.compose(
      new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z1 + r() * (z0 - z1)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)),
      new THREE.Vector3(s * (1 + r() * 3), s, s * (0.3 + r())),
    );
    push(bits, r() < 0.08 ? 1 : 0, r() < 0.6 ? 0 : 0.5, (r() - 0.5) * 0.04);
  }

  // Speed streaks
  const streaks = { mats: [] as THREE.Matrix4[], seed: [] as number[] };
  const nStreaks = Math.round(900 * dense);
  for (let i = 0; i < nStreaks; i++) {
    const a = r() * Math.PI * 2;
    const rad = 1.5 + Math.pow(r(), 0.5) * 14;
    m.compose(
      new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, z1 + r() * (z0 - z1)),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)),
      new THREE.Vector3(5 + r() * 16, 0.05 + r() * 0.06, 0.05 + r() * 0.06),
    );
    streaks.mats.push(m.clone());
    streaks.seed.push(r());
  }

  return { girders, struts, bits, streaks };
}

export function Tunnel({ progress, scale }: { progress: Prog; scale: number }) {
  const group = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const skyRef = useRef<THREE.Mesh>(null);

  const built = useMemo(() => {
    const L = buildLattice(scale);
    const solid = new THREE.ShaderMaterial({
      vertexShader: solidVert,
      fragmentShader: solidFrag,
      uniforms: { uTime: U.time, uOn: U.on, uHot: U.hot, uCore: U.core, uFog: U.fog },
    });
    const girderGeo = attach(trussGeometry(scale >= 0.8 ? 6 : 3), L.girders);
    const strutGeo = attach(new THREE.BoxGeometry(1, 1, 1), L.struts);
    const bitGeo = attach(new THREE.BoxGeometry(1, 1, 1), L.bits);
    const streakGeo = new THREE.BoxGeometry(1, 1, 1);
    streakGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(L.streaks.seed), 1));
    const streak = new THREE.ShaderMaterial({
      vertexShader: streakVert,
      fragmentShader: streakFrag,
      uniforms: { uTime: U.time, uOn: U.on, uHot: U.hot },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { L, solid, girderGeo, strutGeo, bitGeo, streakGeo, streak };
  }, [scale]);

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        uniforms: {
          uTime: U.time,
          uOn: U.on,
          uHot: U.hot,
          uBase: { value: new THREE.Color() },
          uNeb: { value: new THREE.Color() },
        },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );

  const coreMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coreVert,
        fragmentShader: coreFrag,
        uniforms: { uOn: U.on, uHot: U.hot, uTime: U.time },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const gRef = useRef<THREE.InstancedMesh>(null);
  const sRef = useRef<THREE.InstancedMesh>(null);
  const bRef = useRef<THREE.InstancedMesh>(null);
  const kRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const fill = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh) return;
      mats.forEach((mm, k) => mesh.setMatrixAt(k, mm));
      mesh.instanceMatrix.needsUpdate = true;
    };
    fill(gRef.current, built.L.girders.mats);
    fill(sRef.current, built.L.struts.mats);
    fill(bRef.current, built.L.bits.mats);
    fill(kRef.current, built.L.streaks.mats);
  }, [built]);

  useFrame((state) => {
    const p = progress.current.value;
    const on = p > P.ring - 0.004 && p < P.tunnelEnd + 0.004;
    if (group.current) group.current.visible = on;
    if (!on) return;
    const t = span(p, P.ring, P.tunnelEnd);
    U.time.value = state.clock.elapsedTime;
    U.on.value = THREE.MathUtils.smoothstep(p, P.ring - 0.002, P.ring + 0.02);
    U.hot.value = Math.pow(span(p, P.tunnelEnd - 0.045, P.tunnelEnd), 3);

    // The sky shifts colour as you fall; the haze on the lattice follows it.
    skyAt(t);
    skyMat.uniforms.uBase.value.copy(skyBase);
    skyMat.uniforms.uNeb.value.copy(skyNeb);
    U.fog.value.copy(skyBase).lerp(skyNeb, 0.08);

    // Where the core is, as the camera sees it, to light the lattice.
    coreWorld.set(0, 0, TUNNEL.end - 40);
    U.core.value.copy(coreWorld.applyMatrix4(state.camera.matrixWorldInverse));

    if (skyRef.current) skyRef.current.position.copy(state.camera.position);
    if (coreRef.current) {
      // The core swells as you close in, and finally fills the frame.
      const s = 34 + 160 * U.hot.value;
      coreRef.current.scale.set(s, s, 1);
      coreRef.current.position.z = Math.min(TUNNEL.end, state.camera.position.z - 30);
    }
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={skyRef} material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[380, 48, 24]} />
      </mesh>
      <instancedMesh ref={gRef} args={[built.girderGeo, built.solid, built.L.girders.mats.length]} frustumCulled={false} />
      <instancedMesh ref={sRef} args={[built.strutGeo, built.solid, built.L.struts.mats.length]} frustumCulled={false} />
      <instancedMesh ref={bRef} args={[built.bitGeo, built.solid, built.L.bits.mats.length]} frustumCulled={false} />
      <instancedMesh ref={kRef} args={[built.streakGeo, built.streak, built.L.streaks.mats.length]} frustumCulled={false} renderOrder={3} />
      <mesh ref={coreRef} material={coreMat} position={[0, 0, TUNNEL.end]} renderOrder={5}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
