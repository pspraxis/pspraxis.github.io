"use client";

/** Pool, stream, the big waterfall, the spill over the rim, and their mist. */

import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { AIR_END, AIR_GLSL, type Air } from "./atmosphere";
import { FALL, getWorld, HEADWATER, SPAN, STREAM, type PathPoint } from "./terrain";

/** A strip that follows a path; the ground hides its outer edge. */
function ribbon(path: PathPoint[], across: number) {
  const pos: number[] = [];
  const flow: number[] = [];
  const idx: number[] = [];
  let run = 0;
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / l;
    const nz = (b.x - a.x) / l;
    if (i) run += Math.hypot(p.x - a.x, p.z - a.z);
    const half = p.w + 0.55;
    for (let k = 0; k <= across; k++) {
      const s = (k / across) * 2 - 1;
      pos.push(p.x + nx * half * s, p.y, p.z + nz * half * s);
      flow.push((b.x - a.x) / l, (b.z - a.z) / l, 3 / Math.max(2, p.w), run);
    }
    if (i) {
      const r = i * (across + 1);
      const q = r - across - 1;
      for (let k = 0; k < across; k++) idx.push(q + k, q + k + 1, r + k, r + k, q + k + 1, r + k + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 4));
  g.setIndex(idx);
  return g;
}

const WATER_VERT = /* glsl */ `
attribute vec4 aFlow;
varying vec4 vFlow;
varying vec3 vWp;
void main() {
  vFlow = aFlow;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWp = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const WATER_FRAG = /* glsl */ `
${AIR_GLSL}
varying vec4 vFlow;
varying vec3 vWp;
uniform sampler2D uField; // r ground height
uniform vec3 uFall;
uniform vec4 uLamp[3];
uniform float uLampOn;
vec3 bump(vec2 p, vec2 dir, float speed) {
  // two copies of the ripples, half a cycle apart, carried along the flow
  float a = fract(uTime * 0.22), b = fract(uTime * 0.22 + 0.5);
  vec4 A = texture2D(uNoise, p - dir * speed * a), B = texture2D(uNoise, p - dir * speed * b + 0.37);
  vec4 m = mix(A, B, abs(a * 2.0 - 1.0));
  return vec3(m.yz * 2.0 - 1.0, m.r);
}
void main() {
  vec3 v = vWp - cameraPosition;
  float L = length(v);
  v /= L;
  float ground = texture2D(uField, vWp.xz / ${SPAN.toFixed(1)} + 0.5).r;
  float depth = vWp.y - ground;
  vec2 dir = normalize(vFlow.xy);
  float sp = vFlow.z;
  vec3 b1 = bump(vWp.xz * 0.21, dir, 0.5 * sp);
  vec3 b2 = bump(vWp.xz * 0.055 + 0.2, dir, 0.14 * sp);
  float fallD = length((vWp.xz - uFall.xz) * vec2(0.62, 1.0));
  float churn = smoothstep(9.0, 0.5, fallD) * step(vWp.y, 3.0);
  // rings spreading from where the fall lands
  float ring = sin(fallD * 3.4 - uTime * 5.2) * churn * 0.12;
  vec2 slope = (b1.xy * 0.34 + b2.xy * 0.4) * (0.42 + churn * 1.1) + normalize(vWp.xz - uFall.xz + 1e-3) * ring;
  slope *= 1.0 / (1.0 + L * 0.012);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 r = reflect(v, n);
  r.y = abs(r.y) + 0.01;
  r = normalize(r);
  float fres = 0.025 + 0.975 * pow(1.0 - clamp(dot(-v, n), 0.0, 1.0), 5.0);

  // reflection: open sky, or the banks and cliff where the ray meets them
  vec3 sky = airColor(r);
  float hit = 0.0;
  for (int i = 1; i <= 6; i++) {
    vec3 q = vWp + r * float(i * i) * 1.1;
    float gh = texture2D(uField, q.xz / ${SPAN.toFixed(1)} + 0.5).r;
    hit = max(hit, smoothstep(0.0, 1.6, gh - q.y));
  }
  vec3 bank = vec3(0.12, 0.115, 0.1) * (uAmb * 0.75 + uKey * 0.12);
  // the banks are snowy, so what the water mirrors is pale, not black
  bank = mix(bank, vec3(0.5, 0.56, 0.66) * (uAmb * 0.8 + uKey * 0.1), 0.35 + uCover * 1.6);
  vec3 refl = mix(sky, bank, hit * 0.85);

  vec3 body = mix(vec3(0.05, 0.15, 0.15), vec3(0.008, 0.045, 0.06), smoothstep(0.0, 1.2, depth));
  body *= uAmb * 1.25 + uKey * 0.22 * max(uKeyDir.y, 0.0);
  vec3 c = mix(body, refl, clamp(fres, 0.0, 1.0));
  // the path of light under the sun or moon
  float sp1 = pow(max(dot(r, uKeyDir), 0.0), 420.0);
  float sp2 = pow(max(dot(r, uKeyDir), 0.0), 40.0);
  c += uKey * (sp1 * 9.0 + sp2 * 0.16) * (1.0 - hit * 0.9);
  // moonlight broken up by the ripples, all along the stream
  float glitter = smoothstep(0.6, 0.86, b1.z * 0.55 + b2.z * 0.45 + b1.x * 0.16);
  c += (uKey * 0.2 + uAmb * 0.35) * glitter * (0.25 + 0.75 * fres + 0.35 * sp2);
  // lantern light on the ripples
  for (int i = 0; i < 3; i++) {
    vec3 q = uLamp[i].xyz - vWp;
    float ld = length(q);
    c += vec3(1.0, 0.6, 0.26) * uLampOn * uLamp[i].w * pow(max(dot(r, q / ld), 0.0), 90.0) * 9.0 / (1.0 + ld * 0.18);
  }
  // foam: banks, fast water and the landing
  float edge = smoothstep(0.34, 0.0, depth);
  float lace = b1.z * 0.6 + texture2D(uNoise, vWp.xz * 0.55 - dir * uTime * 0.09 * sp).r * 0.4;
  float foam = smoothstep(0.55, 0.72, lace + edge * 0.24 + churn * 0.42 - 0.1);
  foam = max(foam * (0.35 + 0.65 * max(edge, churn)), smoothstep(3.0, 0.6, fallD) * step(vWp.y, 3.0) * (0.55 + 0.45 * lace));
  c = mix(c, vec3(0.86, 0.93, 0.97) * (uAmb * 0.85 + uKey * 0.24), clamp(foam, 0.0, 1.0) * 0.85);
  // a shelf of ice along both banks, cracked where it meets the current
  float shelf = depth + (texture2D(uNoise, vWp.xz * 0.16).r - 0.5) * 1.1;
  float ice = smoothstep(0.62, 0.5, shelf) * (1.0 - churn);
  float crack = smoothstep(0.03, 0.0, abs(texture2D(uNoise, vWp.xz * 0.23 + 0.4).a - 0.55)) * 0.35;
  float rimIce = smoothstep(0.1, 0.0, abs(shelf - 0.56)) * (1.0 - churn);
  vec3 iceC = vec3(0.5, 0.63, 0.72) * (0.8 + 0.3 * lace - crack) + 0.22 * rimIce;
  c = mix(c, iceC * (uAmb * 0.85 + uKey * 0.26) + sky * 0.12, ice * 0.86);
  foam = max(foam, ice);
  float a = smoothstep(-0.02, 0.16, depth);
  a *= mix(0.72 + 0.28 * smoothstep(0.1, 0.9, depth), 1.0, max(foam, fres));
  gl_FragColor = vec4(applyAir(c, vWp), a);
  ${AIR_END}
}`;

const FALL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWp;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWp = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FALL_FRAG = /* glsl */ `
${AIR_GLSL}
varying vec2 vUv;
varying vec3 vWp;
uniform float uLayer, uDrop, uWide, uSpill;
void main() {
  float v = vUv.y; // 0 at the lip, 1 at the bottom
  float x = (vUv.x - 0.5) * uWide;
  // water speeds up as it drops, so the pattern stretches on the way down
  float fall = sqrt(max(v, 0.0) + 0.02) * uDrop;
  vec2 p = vec2(x * 0.16 + uLayer * 0.31, fall * 0.055 - uTime * (0.36 + uLayer * 0.07));
  float n1 = texture2D(uNoise, p).r;
  float n2 = texture2D(uNoise, p * vec2(2.7, 1.9) + 0.4).r;
  float n3 = texture2D(uNoise, vec2(x * 1.1 + uLayer, fall * 0.12 - uTime * 0.95)).r;
  float thread = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;
  float side = abs(vUv.x - 0.5) * 2.0;
  float ragged = side + (n1 - 0.5) * 0.55 * (0.35 + v);
  float edge = smoothstep(1.0, 0.72, ragged);
  float body = smoothstep(0.3 + v * 0.1 + uLayer * 0.1, 0.62 + uLayer * 0.06, thread);
  float a = edge * mix(0.55 + 0.45 * body, body, smoothstep(0.0, 0.5, v) * 0.7 + uLayer * 0.2);
  a *= smoothstep(0.0, 0.03, v);
  a *= mix(smoothstep(1.0, 0.9, v) * 0.4 + 0.6, pow(max(1.0 - v, 0.0), 1.25), uSpill);
  float foam = smoothstep(0.42, 0.72, thread + v * 0.14);
  vec3 lit = uAmb * 1.02 + uKey * (0.2 + 0.1 * foam);
  vec3 vd = normalize(vWp - cameraPosition);
  lit += uKey * 0.5 * pow(max(dot(vd, uKeyDir), 0.0), 3.0) * (0.4 + thread);
  vec3 c = mix(vec3(0.2, 0.36, 0.42), vec3(0.93, 0.97, 1.0), foam) * lit;
  gl_FragColor = vec4(applyAir(c, vWp), clamp(a, 0.0, 1.0) * (0.97 - uLayer * 0.22));
  ${AIR_END}
}`;

function sheet(across: number, down: number, at: (u: number, v: number) => [number, number, number]) {
  const g = new THREE.PlaneGeometry(1, 1, across, down);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    const v = 1 - uv.getY(i);
    uv.setXY(i, u, v);
    p.setXYZ(i, ...at(u, v));
  }
  return g;
}

/* ── Mist ───────────────────────────────────────────────────────────────── */

const MIST_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aFrom; // origin, size
attribute vec3 aMove;
uniform float uTime;
varying vec2 vUv;
varying vec3 vWp;
varying float vA;
varying float vR;
void main() {
  float t = fract(uTime * aSeed.x + aSeed.y);
  vec3 c = aFrom.xyz + aMove * t;
  c.x += sin(uTime * 0.4 + aSeed.y * 40.0) * 0.6 * t;
  float s = aFrom.w * (0.45 + 1.1 * t);
  float ang = aSeed.z * 6.28 + t * 0.6;
  mat2 r = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec4 mv = viewMatrix * vec4(c, 1.0);
  mv.xy += r * position.xy * s;
  vWp = c;
  vUv = uv;
  vR = aSeed.w;
  vA = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.35, t) * smoothstep(1.5, 7.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const MIST_FRAG = /* glsl */ `
${AIR_GLSL}
varying vec2 vUv;
varying vec3 vWp;
varying float vA, vR;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float n = texture2D(uNoise, vUv * 0.22 + vR).r * 0.65 + texture2D(uNoise, vUv * 0.6 + vR * 3.0).r * 0.35;
  float a = smoothstep(1.0, 0.1, r + (n - 0.5) * 0.7) * vA * n;
  vec3 v = normalize(vWp - cameraPosition);
  vec3 c = vec3(0.9, 0.95, 1.0) * (uAmb * 0.95 + uKey * (0.13 + 0.45 * pow(max(dot(v, uKeyDir), 0.0), 4.0)));
  gl_FragColor = vec4(applyAir(c, vWp), a * 0.6);
  ${AIR_END}
}`;

function mistGeometry(count: number) {
  const r = rng("mist");
  const end = STREAM[STREAM.length - 1];
  const g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  g.setAttribute("position", quad.attributes.position);
  g.setAttribute("uv", quad.attributes.uv);
  g.setIndex(quad.index);
  const seed = new Float32Array(count * 4);
  const from = new Float32Array(count * 4);
  const move = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seed.set([0.07 + r() * 0.09, r(), r(), r()], i * 4);
    const spill = i % 4 === 3;
    if (spill) {
      const k = r();
      from.set([end.x * (1.03 + k * 0.05) + (r() - 0.5) * 4, end.y - 8 - k * 38, end.z * (1.03 + k * 0.05) + (r() - 0.5) * 4, 6 + k * 13], i * 4);
      move.set([(r() - 0.5) * 6 + 3, -5 + r() * 6, (r() - 0.5) * 6], i * 3);
    } else {
      from.set([FALL.x + (r() - 0.5) * 7.5, 0.4 + r() * 0.8, FALL.z + 3 + r() * 2.6, 3.4 + r() * 5.6], i * 4);
      move.set([(r() - 0.5) * 9 + 1.5, 1 + r() * 6, 1.5 + r() * 6], i * 3);
    }
  }
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(from, 4));
  g.setAttribute("aMove", new THREE.InstancedBufferAttribute(move, 3));
  g.instanceCount = count;
  return g;
}

/** Droplets thrown up where the fall lands. */
const SPRAY_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uDpr;
varying float vA;
varying vec3 vWp;
void main() {
  float life = 0.9 + aSeed.x * 0.7;
  float t = fract(uTime / life + aSeed.y) * life;
  float a = aSeed.z * 6.2831853;
  vec3 p = vec3(${FALL.x.toFixed(2)} + (aSeed.w - 0.5) * 6.0, 0.15, ${(FALL.z + 3.1).toFixed(2)});
  p += vec3(cos(a) * 1.7, 2.6 + aSeed.x * 3.4, 0.7 + sin(a) * 1.5) * t + vec3(0.0, -4.9, 0.0) * t * t;
  vWp = p;
  vA = step(0.0, p.y) * smoothstep(0.0, 0.12, t);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(26.0 * uDpr / -mv.z, 1.0, 5.0);
  gl_Position = projectionMatrix * mv;
}`;
const SPRAY_FRAG = /* glsl */ `
${AIR_GLSL}
varying float vA;
varying vec3 vWp;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  vec3 c = (uAmb + uKey * 0.35);
  gl_FragColor = vec4(applyAir(c, vWp), smoothstep(1.0, 0.2, r) * vA * 0.6);
  ${AIR_END}
}`;

export function Water({ air, tier, lamps, lampOn }: { air: Air; tier: number; lamps: THREE.Vector4[]; lampOn: { value: number } }) {
  const gl = useThree((s) => s.gl);
  const parts = useMemo(() => {
    const w = getWorld();
    const data = new Uint16Array(w.n * w.n);
    for (let i = 0; i < data.length; i++) data[i] = THREE.DataUtils.toHalfFloat(w.h[i]);
    const field = new THREE.DataTexture(data, w.n, w.n, THREE.RedFormat, THREE.HalfFloatType);
    field.minFilter = field.magFilter = THREE.LinearFilter;
    field.needsUpdate = true;
    const water = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: { ...air, uField: { value: field }, uFall: { value: new THREE.Vector3(FALL.x, 0, FALL.z + 2.9) }, uLamp: { value: lamps }, uLampOn: lampOn },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fallMat = (layer: number, drop: number, wide: number, spill: number) =>
      new THREE.ShaderMaterial({
        vertexShader: FALL_VERT,
        fragmentShader: FALL_FRAG,
        uniforms: { ...air, uLayer: { value: layer }, uDrop: { value: drop }, uWide: { value: wide }, uSpill: { value: spill } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    const W = FALL.half * 2 + 0.7;
    const main = (layer: number) =>
      sheet(20, 48, (u, v) => {
        const s = u - 0.5;
        const spread = 1 + v * 0.14 + layer * 0.04;
        // leaves the lip level, then curves down
        return [FALL.x + s * W * spread, FALL.top + 0.05 - layer * 0.12 - Math.pow(v, 1.25) * (FALL.top + 0.3), FALL.z - 1.2 + Math.pow(v, 0.55) * (3.9 + layer * 0.6) - s * s * 1.6 * v];
      });
    const end = STREAM[STREAM.length - 1];
    const prev = STREAM[STREAM.length - 3];
    const l = Math.hypot(end.x - prev.x, end.z - prev.z);
    const ox = (end.x - prev.x) / l;
    const oz = (end.z - prev.z) / l;
    const spill = (layer: number) =>
      sheet(12, 48, (u, v) => {
        const s = (u - 0.5) * (end.w * 2 + 0.3) * (1 + v * 0.7);
        const out = -0.6 + Math.pow(v, 0.5) * (6.5 + layer);
        return [end.x + ox * out - oz * s, end.y + 0.03 - layer * 0.1 - Math.pow(v, 1.3) * 52, end.z + oz * out + ox * s];
      });
    const mist = new THREE.ShaderMaterial({ vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, uniforms: { ...air }, transparent: true, depthWrite: false });
    const spray = new THREE.ShaderMaterial({ vertexShader: SPRAY_VERT, fragmentShader: SPRAY_FRAG, uniforms: { ...air, uDpr: { value: 1 } }, transparent: true, depthWrite: false });
    const drops = tier >= 2 ? 900 : 350;
    const r = rng("spray");
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(drops * 3), 3));
    sg.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: drops * 4 }, () => r()), 4));
    return {
      field,
      water,
      stream: ribbon(STREAM, 10),
      head: ribbon(HEADWATER, 8),
      falls: [
        { g: main(0), m: fallMat(0, 18, W, 0), o: 3 },
        { g: main(1), m: fallMat(1, 18, W, 0), o: 3.1 },
        { g: spill(0), m: fallMat(0, 40, 5.5, 1), o: 3 },
        { g: spill(1), m: fallMat(1, 40, 5.5, 1), o: 3.1 },
      ],
      mist,
      mistGeo: mistGeometry(tier >= 2 ? 84 : 32),
      spray,
      sprayGeo: sg,
    };
  }, [air, tier, lamps, lampOn]);
  useEffect(
    () => () => {
      const p = parts;
      [p.field, p.water, p.stream, p.head, p.mist, p.mistGeo, p.spray, p.sprayGeo].forEach((x) => x.dispose());
      p.falls.forEach((f) => {
        f.g.dispose();
        f.m.dispose();
      });
    },
    [parts],
  );
  useFrame(() => {
    parts.spray.uniforms.uDpr.value = gl.getPixelRatio();
  });
  return (
    <>
      <mesh geometry={parts.stream} material={parts.water} renderOrder={2} frustumCulled={false} />
      <mesh geometry={parts.head} material={parts.water} renderOrder={2} frustumCulled={false} />
      {parts.falls.map((f, i) => (
        <mesh key={i} geometry={f.g} material={f.m} renderOrder={f.o} frustumCulled={false} />
      ))}
      <mesh geometry={parts.mistGeo} material={parts.mist} renderOrder={4} frustumCulled={false} />
      <points geometry={parts.sprayGeo} material={parts.spray} renderOrder={4.1} frustumCulled={false} />
    </>
  );
}
