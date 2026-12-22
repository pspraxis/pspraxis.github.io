"use client";

/** The ring of snow mountains around the island, and the cloud sea below it. */

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AIR_END, AIR_GLSL, type Air } from "./atmosphere";
import { fbm, perlin, smooth } from "./terrain";

/**
 * Noise that flattens where it is already steep, which carves ridges and
 * gullies the way running water does.
 */
function eroded(x: number, y: number, oct: number) {
  let sx = 0;
  let sy = 0;
  let sum = 0;
  let amp = 1;
  const e = 0.01;
  for (let i = 0; i < oct; i++) {
    const n = perlin(x, y);
    const dx = (perlin(x + e, y) - n) / e;
    const dy = (perlin(x, y + e) - n) / e;
    sx += dx * 0.8;
    sy += dy * 0.8;
    const ridge = 1 - Math.abs(n) * 2.1;
    sum += (amp * ridge) / (1 + (sx * sx + sy * sy) * 0.34);
    amp *= 0.5;
    const nx = 1.62 * x + 1.18 * y + 5.3;
    y = -1.18 * x + 1.62 * y + 1.7;
    x = nx;
  }
  return sum;
}

const INNER = 230;
const OUTER = 1750;

function ringGeometry(seg: number, rings: number) {
  const pos = new Float32Array((seg + 1) * (rings + 1) * 3);
  let q = 0;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const r = INNER + (OUTER - INNER) * Math.pow(t, 1.35);
    for (let i = 0; i <= seg; i++) {
      const a = ((i % seg) / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const rise = smooth(INNER, 760, r);
      const e = eroded(x * 0.0023 + 4.2, z * 0.0023 + 1.4, 9);
      // broken rock along the crests
      const crag = (0.5 - Math.abs(perlin(x * 0.019, z * 0.019)) * 2) * 24 + (0.5 - Math.abs(perlin(x * 0.043 + 9, z * 0.043)) * 2) * 10;
      const big = 0.62 + 0.85 * Math.max(0, fbm(x * 0.0013 + 8, z * 0.0013 + 2, 2) + 0.32);
      // a saddle left of the cliff, where the galaxy comes down to the horizon
      const saddle = 1 - 0.42 * Math.exp(-Math.pow((a - (Math.PI * 2 - 2.05)) / 0.2, 2));
      const y = -175 + rise * (60 + Math.pow(Math.max(0, e), 1.15) * 178 * big * saddle) + (1 - rise) * e * 26 + rise * crag * Math.min(1, Math.max(0, e));
      pos[q++] = x;
      pos[q++] = y;
      pos[q++] = z;
    }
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
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  // close the seam: first and last column share a normal
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let j = 0; j <= rings; j++) {
    const a = j * (seg + 1);
    const b = a + seg;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

const VERT = /* glsl */ `
varying vec3 vWp, vN;
void main() {
  vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWp = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
varying vec3 vWp, vN;
${AIR_GLSL}
void main() {
  vec3 n0 = normalize(vN);
  vec3 g1, g2;
  vec4 a = triNoise(vWp * 0.0085, n0, g1);
  vec4 b = triNoise(vWp * 0.036, n0, g2);
  vec3 n = normalize(n0 - g1 * 0.62 - g2 * 0.36);
  float rough = a.r * 0.6 + b.r * 0.4;
  // snow holds on gentle faces, and more of it higher up
  float hold = n0.y * 0.75 + n.y * 0.45 + (rough - 0.5) * 0.55 + clamp((vWp.y + 20.0) / 420.0, -0.25, 0.3) + uCover * 0.5;
  float snow = smoothstep(0.7, 0.82, hold);
  vec3 rock = mix(vec3(0.075, 0.075, 0.085), vec3(0.2, 0.185, 0.175), b.a) * (0.7 + 0.6 * a.r);
  vec3 alb = mix(rock, vec3(0.66, 0.7, 0.78), snow);
  vec3 ns = normalize(mix(n, n0, snow * 0.35));
  float l = max(dot(ns, uKeyDir), 0.0);
  // broad shading from the shape alone keeps far faces readable
  float form = smoothstep(-0.25, 0.6, dot(n0, uKeyDir));
  float sky = 0.55 + 0.45 * ns.y;
  vec3 c = alb * (uKey * 0.3183 * l * form * 1.15 + uAmb * sky * (0.4 + 0.6 * a.r));
  // snow glows a little when the light comes through the crest
  c += snow * uKey * 0.03 * pow(max(dot(normalize(vWp - cameraPosition), uKeyDir), 0.0), 3.0);
  gl_FragColor = vec4(applyAir(c, vWp), 1.0);
  ${AIR_END}
}`;

const CLOUD_FRAG = /* glsl */ `
varying vec3 vWp, vN;
${AIR_GLSL}
uniform float uLayer;
float dens(vec2 p) {
  vec2 w = vec2(uTime * 0.9, uTime * 0.35);
  return texture2D(uNoise, (p + w) * 0.0011 + uLayer * 0.37).r * 0.62
       + texture2D(uNoise, (p - w * 0.6) * 0.0042 + uLayer * 0.21).r * 0.27
       + texture2D(uNoise, (p + w * 1.4) * 0.015).r * 0.11;
}
void main() {
  float d = dens(vWp.xz);
  float toward = dens(vWp.xz + uKeyDir.xz * 38.0);
  float r = length(vWp.xz);
  float a = smoothstep(0.38 + uLayer * 0.06, 0.62 + uLayer * 0.05, d);
  a *= smoothstep(1750.0, 1100.0, r);
  // thin where the camera is close, so there is no hard plane
  a *= smoothstep(2.0, 40.0, abs(cameraPosition.y - vWp.y)) * (0.96 - uLayer * 0.13);
  float lit = clamp(0.5 + (d - toward) * 3.4, 0.0, 1.3);
  vec3 v = normalize(vWp - cameraPosition);
  float through = pow(max(dot(v, uKeyDir), 0.0), 5.0);
  vec3 c = uAmb * (0.62 + 0.5 * d) + uKey * 0.3183 * (0.18 + 0.75 * lit * clamp(uKeyDir.y * 2.2 + 0.25, 0.0, 1.0) + through * 0.5) * 0.85;
  gl_FragColor = vec4(applyAir(c, vWp), a);
  ${AIR_END}
}`;

export function Mountains({ air, tier }: { air: Air; tier: number }) {
  const geo = useMemo(() => (tier >= 3 ? ringGeometry(1000, 150) : tier === 2 ? ringGeometry(760, 110) : ringGeometry(480, 72)), [tier]);
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...air } }), [air]);
  const layers = tier >= 2 ? 4 : 2;
  const clouds = useMemo(
    () =>
      Array.from({ length: layers }, (_, i) =>
        new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: CLOUD_FRAG, uniforms: { ...air, uLayer: { value: i } }, transparent: true, depthWrite: false }),
      ),
    [air, layers],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
      clouds.forEach((c) => c.dispose());
    },
    [geo, mat, clouds],
  );
  return (
    <>
      <mesh geometry={geo} material={mat} frustumCulled={false} />
      {clouds.map((m, i) => (
        <mesh key={i} material={m} rotation-x={-Math.PI / 2} position={[0, -84 + i * 5.5, 0]} renderOrder={-5 + i * 0.1} frustumCulled={false}>
          <circleGeometry args={[OUTER, 64]} />
        </mesh>
      ))}
    </>
  );
}
