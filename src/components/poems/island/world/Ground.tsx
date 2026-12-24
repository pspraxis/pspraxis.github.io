"use client";

/** The island's ground, its rocky underside, boulders and grass. */

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { AIR_END, AIR_GLSL, withAir, type Air } from "./atmosphere";
import { FALL, fbm, getWorld, perlin, rim, rockSpots, smooth, SPAN, STREAM } from "./terrain";

/* ── Surface ────────────────────────────────────────────────────────────── */

const ROCK = /* glsl */ `
  vec3 g1, g2;
  vec4 r1 = triNoise(vWp * vec3(0.075, 0.11, 0.075), airN, g1);
  vec4 r2 = triNoise(vWp * vec3(0.33, 0.42, 0.33), airN, g2);
  float strata = texture2D(uNoise, vec2(vWp.y * 0.05 + r1.r * 0.12, 0.37)).a;
  vec3 rock = mix(vec3(0.085, 0.082, 0.088), vec3(0.27, 0.245, 0.215), r1.a * 0.6 + r2.r * 0.4);
  rock *= 0.62 + 0.55 * strata;
  rock = mix(rock, vec3(0.1, 0.115, 0.06), smoothstep(0.55, 0.8, r1.r) * smoothstep(0.1, 0.7, airN.y) * 0.65); // moss
  vec3 rockN = normalize(airN - g1 * 0.85 - g2 * 0.55);
`;

const GROUND_COLOR = /* glsl */ `
  ${ROCK}
  float steep = 1.0 - smoothstep(0.66, 0.84, airN.y + (r2.r - 0.5) * 0.25);
  vec3 soil = mix(vec3(0.085, 0.066, 0.045), vec3(0.17, 0.135, 0.095), r2.r);
  float tone = texture2D(uNoise, vWp.xz * 0.021 + 0.5).a;
  vec3 turf = mix(vec3(0.05, 0.075, 0.026), vec3(0.15, 0.135, 0.055), tone) * (0.65 + 0.7 * r2.r);
  vec3 c = mix(soil, turf, vGround.x);
  c = mix(c, soil * 1.15, vGround.z * 0.85);
  vec3 gn = normalize(airN - g2 * mix(0.3, 0.55, vGround.x));
  c = mix(c, rock, steep);
  // wet margin along the water
  float damp = smoothstep(1.3, 0.1, vGround.y);
  c *= 1.0 - 0.5 * damp;
  // snow: patches on the flat, dustings on ledges
  float patchy = snowPatch(vWp) * (1.0 - vGround.z * 0.55);
  float ledge = smoothstep(0.62, 0.8, rockN.y + uCover * 0.4 + (r1.r - 0.5) * 0.4);
  float snow = mix(patchy, ledge, steep) * smoothstep(0.25, 1.4, vGround.y);
  c = mix(c, vec3(0.8, 0.85, 0.93) * (0.93 + 0.1 * r2.r), snow);
  airN = normalize(mix(mix(gn, rockN, steep), airN, snow * 0.7));
  airRough = mix(mix(0.97, 0.6, damp), 0.82, snow);
  diffuseColor.rgb = c * vGround.w;
`;

const ROCK_COLOR = /* glsl */ `
  ${ROCK}
  float cap = smoothstep(0.58, 0.8, rockN.y * 0.6 + airN.y * 0.4 + uCover * 0.55 + (r1.r - 0.5) * 0.5);
  float above = smoothstep(-0.6, 0.5, vWp.y);
  float wallish = (1.0 - smoothstep(0.35, 0.7, airN.y)) * above;
  // beds of lighter and darker stone, frost in the cracks, ice where water seeps
  rock *= mix(1.0, 0.85 + 0.95 * smoothstep(0.35, 0.75, r1.a), wallish);
  float beds = texture2D(uNoise, vec2((vWp.x + vWp.z) * 0.02, vWp.y * 0.17 + r1.r * 0.25)).r;
  float frost = smoothstep(0.54, 0.7, beds + (rockN.y - airN.y) * 0.55 + uCover * 0.5);
  float seep = smoothstep(0.62, 0.78, texture2D(uNoise, vec2((vWp.x + vWp.z * 0.6) * 0.085, vWp.y * 0.012 + 0.2)).r + r2.r * 0.12);
  float hang = seep * smoothstep(0.25, 0.6, texture2D(uNoise, vec2((vWp.x + vWp.z * 0.6) * 0.6, vWp.y * 0.05)).r + 0.1);
  rock = mix(rock, vec3(0.66, 0.72, 0.82), frost * 0.7 * wallish);
  rock = mix(rock, vec3(0.42, 0.58, 0.7) * (0.75 + 0.5 * r2.r), hang * 0.8 * wallish);
  airRough = mix(0.95, 0.35, hang * wallish);
  diffuseColor.rgb = mix(rock, vec3(0.8, 0.85, 0.93), cap * above);
  airN = normalize(mix(rockN, airN, cap * 0.5));
`;

// Light thrown back by the snowy meadow: it shapes the cliff when the moon is behind it.
const ROCK_LIGHT = /* glsl */ `
  float back = max(dot(airN, normalize(vec3(-0.35, -0.15, 1.0))), 0.0);
  outgoingLight += diffuseColor.rgb * (uAmb * 0.95 + uKey * 0.1) * back * back * smoothstep(-6.0, 2.0, vWp.y);
`;

function groundGeometry(seg: number, rings: number) {
  const w = getWorld();
  const count = (seg + 1) * (rings + 1);
  const pos = new Float32Array(count * 3);
  const g = new Float32Array(count * 4);
  let q = 0;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= seg; i++) {
      const a = ((i % seg) / seg) * Math.PI * 2;
      const r = rim(a) * Math.pow(j / rings, 0.86);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = w.height(x, z);
      pos.set([x, y, z], q * 3);
      // hollows are darker than crests: a cheap stand-in for soft occlusion
      let around = 0;
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [4.5, 4.5], [-4.5, 4.5], [4.5, -4.5], [-4.5, -4.5]]) around += w.inside(x + dx, z + dz, 0) ? w.height(x + dx, z + dz) : y;
      const ao = 1 - 0.45 * smooth(0.1, 4.5, around / 8 - y) * smooth(0.5, 0.85, w.flat(x, z));
      g.set([w.sample(w.grass, x, z), w.sample(w.wet, x, z), w.sample(w.trail, x, z), ao], q * 4);
      q++;
    }
  const idx = new Uint32Array(seg * rings * 6);
  q = 0;
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i;
      const b = a + seg + 1;
      idx.set([a, a + 1, b, b, a + 1, b + 1], q);
      q += 6;
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aGround", new THREE.BufferAttribute(g, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  // normals from the height field itself, so there is no seam
  const nor = new Float32Array(count * 3);
  const e = 0.34;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3];
    const z = pos[i * 3 + 2];
    const k = w.inside(x, z, 0.8) ? 1 : 0.55;
    const dx = ((w.height(x + e, z) - w.height(x - e, z)) / (2 * e)) * k;
    const dz = ((w.height(x, z + e) - w.height(x, z - e)) / (2 * e)) * k;
    const l = Math.sqrt(1 + dx * dx + dz * dz);
    nor.set([-dx / l, 1 / l, -dz / l], i * 3);
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return geo;
}

/** Hanging rock below the meadow: ribs and teeth that narrow to a few roots. */
function undersideGeometry(seg: number, rings: number) {
  const w = getWorld();
  const pos = new Float32Array((seg + 1) * (rings + 1) * 3);
  let q = 0;
  for (let j = 0; j <= rings; j++)
    for (let i = 0; i <= seg; i++) {
      const a = ((i % seg) / seg) * Math.PI * 2;
      const t = Math.pow(j / rings, 1.7); // 0 at the rim, 1 in the middle
      const R = rim(a);
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const top = w.height(cx * R * 0.999, cz * R * 0.999);
      const s = 1 - t;
      const rib = Math.abs(perlin(cx * 5.2 + 9, cz * 5.2 + s * 2.4)) * 2 + Math.abs(perlin(cx * 13, cz * 13 + s * 5 + 30)) * 0.7 + Math.abs(perlin(cx * 34, cz * 34 + s * 26)) * 0.35;
      const deep = Math.pow(1 - Math.pow(s, 2.3), 0.72);
      const teeth = 1 + 0.45 * fbm(cx * s * 5 + 20, cz * s * 5 + 4, 4) + 0.22 * Math.abs(perlin(cx * s * 12, cz * s * 12));
      const r = R * s * (1 + (t > 0 ? (rib - 0.55) * 0.2 * smooth(0, 0.05, t) * s : 0));
      const y = top * smooth(0.3, 0, t) - 46 * deep * teeth - (t > 0 ? rib * 2.4 * smooth(0, 0.1, t) : 0);
      pos.set([cx * r, y, cz * r], q);
      q += 3;
    }
  const idx = new Uint32Array(seg * rings * 6);
  q = 0;
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i;
      const b = a + seg + 1;
      idx.set([a, a + 1, b, b, a + 1, b + 1], q);
      q += 6;
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const n = geo.attributes.normal as THREE.BufferAttribute;
  for (let j = 0; j <= rings; j++) {
    const a = j * (seg + 1);
    n.setXYZ(a + seg, n.getX(a), n.getY(a), n.getZ(a));
  }
  return geo;
}

function boulder(seed: number, detail: number) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  const nor = new Float32Array(p.count * 3);
  const r = rng(`boulder${seed}`);
  // a few flat cuts make it look split and not melted
  const cuts = Array.from({ length: 11 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.62 + r() * 0.28 }));
  const at = (v: THREE.Vector3) => {
    const d = v.clone().normalize();
    let k = 1 + 0.22 * perlin(d.x * 1.7 + seed * 5, d.y * 1.7 + d.z * 1.3) + 0.1 * perlin(d.x * 5 + d.z * 4, d.y * 5 + seed);
    for (const c of cuts) {
      const t = d.dot(c.n);
      if (t > 0.05) k = Math.min(k, c.d / t);
    }
    return d.multiplyScalar(k).multiply(new THREE.Vector3(1.12, 0.86, 1));
  };
  const v = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const o = at(v);
    t1.set(-v.y, v.z, v.x).cross(v).normalize();
    t2.crossVectors(v, t1);
    const a = at(v.clone().addScaledVector(t1, 0.05)).sub(o);
    const b = at(v.clone().addScaledVector(t2, 0.05)).sub(o);
    const n = a.cross(b).normalize();
    if (n.dot(v) < 0) n.negate();
    nor.set([n.x, n.y, n.z], i * 3);
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}

/**
 * The cliff face. A height field has only a few points on a wall this steep,
 * so the wall gets its own skin, broken into buttresses and cracks.
 */
function wallGeometry(nx: number, ny: number) {
  const w = getWorld();
  const X0 = -31;
  const X1 = 35;
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3);
  const ridge = (x: number, y: number) => 1 - Math.abs(perlin(x, y)) * 2.2;
  for (let i = 0; i <= nx; i++) {
    const x = X0 + ((X1 - X0) * i) / nx;
    // walk down the slope from the plateau and note where each height is met
    const back = FALL.z + 0.011 * x * x - 7;
    let hi = -1e9;
    let zTop = back;
    for (let z = back; z < back + 9; z += 0.15) {
      const h = w.height(x, z);
      if (h > hi - 0.35) {
        hi = Math.max(hi, h);
        zTop = z;
      }
    }
    let lo = hi;
    let zLow = zTop;
    for (let z = zTop; z < zTop + 11; z += 0.15) {
      const h = w.height(x, z);
      if (h < lo) {
        lo = h;
        zLow = z;
      }
    }
    const ends = smooth(X0, X0 + 6, x) * smooth(X1, X1 - 6, x);
    const gap = smooth(FALL.half + 0.5, FALL.half + 2.4, Math.abs(x - FALL.x));
    let z = zTop;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      const y = hi - 0.1 + (lo - 0.6 - hi) * v;
      while (z < zLow && w.height(x, z) > y) z += 0.03;
      const big = ridge(x * 0.17 + 3, y * 0.035 + 8) * 1.5 + ridge(x * 0.42, y * 0.16 + 20) * 0.75;
      const fine = ridge(x * 1.1 + 40, y * 0.62) * 0.32 + perlin(x * 2.6, y * 2.2 + 9) * 0.2;
      // beds of rock that step in and out
      const bed = Math.floor(y * 0.42 + perlin(x * 0.12, 5) * 2.2);
      const step = (perlin(bed * 3.7 + 0.5, x * 0.13 + bed) + 0.3) * 0.9;
      const body = smooth(0, 0.07, v) * smooth(1.02, 0.86, v);
      const out = (0.12 + Math.max(-0.05, big + fine + step - 0.75)) * body * gap * ends - (1 - body * ends * gap) * 0.35;
      const q = (i * (ny + 1) + j) * 3;
      pos[q] = x + perlin(x * 0.9, y * 0.9 + 70) * 0.35 * body;
      pos[q + 1] = y + perlin(x * 1.3 + 9, y * 1.3) * 0.25 * body;
      pos[q + 2] = z + out;
    }
  }
  const idx = new Uint32Array(nx * ny * 6);
  let q = 0;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const a = i * (ny + 1) + j;
      const b = a + ny + 1;
      idx.set([a, a + 1, b, b, a + 1, b + 1], q);
      q += 6;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

export function Ground({ air, tier }: { air: Air; tier: number }) {
  const { top, under, wall, ground, rock, stones } = useMemo(() => {
    const groundMat = withAir(new THREE.MeshStandardMaterial({ roughness: 1 }), air, {
      vertexHead: "attribute vec4 aGround;\nvarying vec4 vGround;",
      vertex: "vGround = aGround;",
      head: "varying vec4 vGround;",
      color: GROUND_COLOR,
    });
    const rockMat = withAir(new THREE.MeshStandardMaterial({ roughness: 1 }), air, { color: ROCK_COLOR, light: ROCK_LIGHT });
    const spots = rockSpots(tier >= 3 ? 420 : tier === 2 ? 320 : 190);
    const r = rng("stones");
    const list = [0, 1, 2, 3].map((k) => {
      const mine = spots.filter((_, i) => i % 4 === k);
      const m = new THREE.InstancedMesh(boulder(k, tier >= 2 ? 5 : 3), rockMat, mine.length);
      const o = new THREE.Object3D();
      mine.forEach((s, i) => {
        o.position.set(s.x, s.y + s.s * 0.3, s.z);
        o.rotation.set((r() - 0.5) * 0.7, s.r, (r() - 0.5) * 0.7);
        o.scale.set(s.s, s.s * (0.75 + r() * 0.45), s.s * (0.8 + r() * 0.35));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    return {
      top: tier >= 2 ? groundGeometry(600, 170) : groundGeometry(360, 110),
      under: undersideGeometry(tier >= 2 ? 360 : 200, tier >= 2 ? 64 : 36),
      wall: tier >= 2 ? wallGeometry(330, 84) : wallGeometry(170, 40),
      ground: groundMat,
      rock: rockMat,
      stones: list,
    };
  }, [air, tier]);
  useEffect(
    () => () => {
      top.dispose();
      under.dispose();
      wall.dispose();
      ground.dispose();
      rock.dispose();
      stones.forEach((s) => {
        s.geometry.dispose();
        s.dispose();
      });
    },
    [top, under, wall, ground, rock, stones],
  );
  return (
    <>
      <mesh geometry={top} material={ground} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={under} material={rock} frustumCulled={false} />
      <mesh geometry={wall} material={rock} castShadow receiveShadow frustumCulled={false} />
      {stones.map((s, i) => (
        <primitive key={i} object={s} />
      ))}
    </>
  );
}

/* ── Grass ──────────────────────────────────────────────────────────────── */

const PATCH = 46;

const GRASS_VERT = /* glsl */ `
${AIR_GLSL}
attribute vec4 aBlade; // x, z in the patch, turn, random
uniform sampler2D uField;
uniform vec3 uEye;
varying vec3 vWp, vC, vN;
varying float vH;
void main() {
  vec2 c = uEye.xz + mod(aBlade.xy - uEye.xz, ${PATCH.toFixed(1)}) - ${(PATCH / 2).toFixed(1)};
  vec4 f = texture2D(uField, c / ${SPAN.toFixed(1)} + 0.5);
  float rnd = aBlade.w;
  float far = length(c - uEye.xz);
  vec3 base = vec3(c.x, f.x, c.y);
  float snow = snowPatch(base);
  float grow = f.y * smoothstep(${(PATCH / 2).toFixed(1)}, ${(PATCH / 2 - 9).toFixed(1)}, far);
  float tone = texture2D(uNoise, c * 0.021 + 0.5).a;
  float tuft = texture2D(uNoise, c * 0.11).r;
  // where snow lies, only the odd tuft shows
  grow *= step(snow * 0.86, tuft * 0.5 + fract(rnd * 7.0) * 0.6);
  float h = (0.16 + 0.42 * tuft + 0.26 * rnd * rnd) * mix(1.0, 0.42, snow) * step(0.25 + snow * 0.3, grow) * smoothstep(0.1, 0.9, grow);
  float t = position.y;
  float ca = cos(aBlade.z), sa = sin(aBlade.z);
  // blades widen a little with distance so the field stays full and does not shimmer
  float wide = 0.011 * (1.0 + far * 0.07) * smoothstep(0.0, 0.32, h);
  vec3 p = vec3(ca * position.x * wide, t * h, sa * position.x * wide);
  float wave = texture2D(uNoise, c * 0.012 + vec2(uTime * 0.035, uTime * 0.012)).r;
  float gust = (wave - 0.42) * 1.9 + sin(uTime * 2.3 + rnd * 30.0 + c.x) * 0.07;
  vec2 lean = vec2(-sa, ca) * (0.35 + 0.5 * rnd) + vec2(0.95, 0.35) * gust;
  p.xz += lean * t * t * h * 0.85;
  p.y -= dot(lean, lean) * t * t * h * 0.16;
  vWp = base + p - vec3(0.0, 0.03, 0.0);
  vH = t;
  vN = normalize(vec3(lean.x * 0.35, 1.0, lean.y * 0.35) + vec3(ca, 0.0, sa) * position.x * 0.45);
  vec3 dry = mix(vec3(0.075, 0.115, 0.036), vec3(0.3, 0.25, 0.1), clamp(tone * 0.85 + (rnd - 0.5) * 0.55, 0.0, 1.0));
  vC = mix(dry, vec3(0.7, 0.75, 0.82), snow * 0.35 * smoothstep(0.4, 1.0, t));
  gl_Position = h < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWp, 1.0);
}`;

const GRASS_FRAG = /* glsl */ `
${AIR_GLSL}
varying vec3 vWp, vC, vN;
varying float vH;
uniform vec4 uLamp[3];
uniform float uLampOn;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(vWp - cameraPosition);
  float l = 0.35 * max(dot(n, uKeyDir), 0.0) + 0.65 * clamp(uKeyDir.y * 1.3 + 0.1, 0.0, 1.0);
  float through = pow(max(dot(v, uKeyDir), 0.0), 4.0) * vH;
  float ao = mix(0.22, 1.0, vH);
  vec3 c = vC * ao * (uKey * 0.3183 * (l + through * 2.2) + uAmb * 0.85);
  for (int i = 0; i < 3; i++) {
    float d = length(uLamp[i].xyz - vWp);
    c += vC * ao * vec3(1.0, 0.62, 0.27) * uLampOn * uLamp[i].w * 5.0 / (1.0 + d * d * 0.55) * smoothstep(13.0, 5.0, d);
  }
  gl_FragColor = vec4(applyAir(c, vWp), 1.0);
  ${AIR_END}
}`;

export function Grass({ air, count, lamps, lampOn }: { air: Air; count: number; lamps: THREE.Vector4[]; lampOn: { value: number } }) {
  const ref = useRef<THREE.Mesh>(null);
  const { geo, mat, field } = useMemo(() => {
    const w = getWorld();
    const data = new Uint16Array(w.n * w.n * 4);
    for (let i = 0; i < w.n * w.n; i++) {
      data[i * 4] = THREE.DataUtils.toHalfFloat(w.h[i]);
      data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(w.grass[i]);
    }
    const f = new THREE.DataTexture(data, w.n, w.n, THREE.RGBAFormat, THREE.HalfFloatType);
    f.minFilter = f.magFilter = THREE.LinearFilter;
    f.needsUpdate = true;

    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.8, 0.4, 0, 0.8, 0.4, 0, -0.45, 0.75, 0, 0.45, 0.75, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    const r = rng("blades");
    const b = new Float32Array(count * 4);
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < count; i++) {
      // blades come in small tufts
      if (i % 5 === 0) {
        cx = r() * PATCH;
        cz = r() * PATCH;
      }
      b.set([cx + (r() - 0.5) * 0.26, cz + (r() - 0.5) * 0.26, r() * Math.PI * 2, r()], i * 4);
    }
    g.setAttribute("aBlade", new THREE.InstancedBufferAttribute(b, 4));
    g.instanceCount = count;
    const m = new THREE.ShaderMaterial({
      vertexShader: GRASS_VERT,
      fragmentShader: GRASS_FRAG,
      uniforms: { ...air, uField: { value: f }, uEye: { value: new THREE.Vector3() }, uLamp: { value: lamps }, uLampOn: lampOn },
      side: THREE.DoubleSide,
    });
    return { geo: g, mat: m, field: f };
  }, [air, count, lamps, lampOn]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
      field.dispose();
    },
    [geo, mat, field],
  );
  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    // the patch follows the visitor; from far away the ground colour is enough
    const w = getWorld();
    m.visible = camera.position.y - w.height(camera.position.x, camera.position.z) < 26 && w.inside(camera.position.x, camera.position.z, -24);
    camera.getWorldDirection(mat.uniforms.uEye.value).multiplyScalar(PATCH * 0.3);
    mat.uniforms.uEye.value.add(camera.position);
  });
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

/** Stream end, for the spill over the rim. */
export const SPILL = STREAM[STREAM.length - 1];
