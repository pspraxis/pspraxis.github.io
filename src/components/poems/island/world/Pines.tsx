"use client";

/** Snow-dusted pines: a few grown shapes, planted many times. */

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { withAir, type Air } from "./atmosphere";
import { pineSpots } from "./terrain";

/** One fir branch seen from above, needles and all. */
function frondTexture(size: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  const r = rng("frond");
  const S = size;
  c.lineCap = "round";
  const needles = (x0: number, y0: number, x1: number, y1: number, len: number) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const ax = (x1 - x0) / d;
    const ay = (y1 - y0) / d;
    c.strokeStyle = "#5b4a38";
    c.lineWidth = S * 0.006;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    const n = Math.floor(d / (S * 0.0095));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const l = len * (1 - 0.55 * t) * (0.7 + r() * 0.5);
      for (const side of [-1, 1]) {
        const lean = 0.75 + r() * 0.5;
        const px = x0 + ax * d * t;
        const py = y0 + ay * d * t;
        const g = 105 + r() * 90;
        c.strokeStyle = `rgb(${g * 0.84},${g},${g * 0.8})`;
        c.lineWidth = S * (0.0045 + r() * 0.003);
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + (ax * lean - ay * side) * l * 0.75, py + (ay * lean + ax * side) * l * 0.75);
        c.stroke();
      }
    }
  };
  // the branch grows from the bottom edge to the top
  const twigs = 10;
  for (let i = 0; i < twigs; i++) {
    const t = i / twigs;
    const y = S * (0.99 - t * 0.86);
    const l = S * 0.47 * Math.pow(1 - t, 0.75) * (0.8 + r() * 0.25) * Math.min(1, 0.45 + t * 3);
    for (const side of [-1, 1]) needles(S / 2, y, S / 2 + side * l * 0.86, y - l * (0.5 + r() * 0.15), S * 0.052);
  }
  needles(S / 2, S, S / 2, S * 0.03, S * 0.055);
  // spread the green under the clear parts so mip levels don't get dark edges
  const img = c.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3] < 8) {
      d[i] = 95;
      d[i + 1] = 132;
      d[i + 2] = 88;
      d[i + 3] = 1;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const TALL = 9.4;

function pineGeometry(seed: number, dense: number) {
  const r = rng(`pine${seed}`);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const shade: number[] = []; // x: depth in the crown, y: height
  const idx: number[] = [];
  const whorls = Math.round(23 * dense);
  // slim, full, ragged and broad trees
  const girth = [0.95, 1.25, 1.08, 1.42][seed % 4];
  const ragged = [0.3, 0.22, 0.55, 0.32][seed % 4];
  for (let i = 0; i < whorls; i++) {
    const t = i / whorls;
    const y = 0.95 + t * (TALL - 1.25);
    const len = (Math.pow(1 - t, 0.82) * 2.75 * girth + 0.28) * (1 - ragged / 2 + r() * ragged);
    const n = t > 0.85 ? 5 : t > 0.5 ? 7 : 9;
    const turn = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
      const l = len * (0.78 + r() * 0.36);
      const pitch = -0.32 + t * 0.95 + (r() - 0.5) * 0.18;
      const roll = (r() - 0.5) * 1.0;
      const wide = l * 0.46 + 0.14;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const base = pos.length / 3;
      const segs = 3;
      for (let s = 0; s <= segs; s++) {
        const q = s / segs;
        const out = l * q * Math.cos(pitch);
        const up = l * q * Math.sin(pitch) - 0.34 * l * q * q + 0.2 * l * q * q * q;
        for (const side of [-1, 1]) {
          const w = wide * side;
          pos.push(ca * out - sa * w * Math.cos(roll), y + up + w * Math.sin(roll) - Math.abs(w) * 0.12, sa * out + ca * w * Math.cos(roll));
          const nx = ca * (0.35 + 0.5 * q) - sa * side * 0.25;
          const nz = sa * (0.35 + 0.5 * q) + ca * side * 0.25;
          const nl = Math.hypot(nx, 0.72, nz);
          nor.push(nx / nl, 0.72 / nl, nz / nl);
          uv.push(side * 0.5 + 0.5, q);
          shade.push(0.32 + 0.68 * q, t);
        }
        if (s) idx.push(base + s * 2 - 2, base + s * 2 - 1, base + s * 2, base + s * 2, base + s * 2 - 1, base + s * 2 + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aShade", new THREE.Float32BufferAttribute(shade, 2));
  g.setIndex(idx);
  return g;
}

const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
    float bend = position.y / 9.4; bend *= bend;
    transformed.x += bend * (sin(uTime * 0.8 + instanceMatrix[3].x * 0.3) * 0.1 + sin(uTime * 1.9 + instanceMatrix[3].z + position.y) * 0.03);
    transformed.z += bend * cos(uTime * 0.67 + instanceMatrix[3].z * 0.3) * 0.07;
  #endif
`;

export function Pines({ air, tier }: { air: Air; tier: number }) {
  const made = useMemo(() => {
    const spots = pineSpots(tier >= 3 ? 190 : tier === 2 ? 150 : 90);
    const map = frondTexture(tier >= 2 ? 512 : 256);
    const needle = withAir(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92 }), air, {
      softBack: true,
      vertexHead: "attribute vec2 aShade;\nvarying vec2 vShade;",
      vertex: `vShade = aShade;\n${SWAY}`,
      head: "varying vec2 vShade;",
      color: /* glsl */ `
        float mottle = texture2D(uNoise, vWp.xz * 0.13 + vWp.y * 0.09).r;
        float tree = texture2D(uNoise, floor(vWp.xz * 0.2) * 0.137).r;
        diffuseColor.rgb *= mix(vec3(0.085, 0.115, 0.085), vec3(0.17, 0.185, 0.1), tree) * 1.15 * vShade.x;
        float load = smoothstep(0.4, 0.62, mottle + (vShade.x - 0.7) * 0.35 + uCover * 1.4 + (gl_FrontFacing ? 0.03 : -0.3));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.8, 0.89) * (0.55 + 0.45 * vShade.x), load * 0.9);
      `,
      light: /* glsl */ `
        // needles glow at the edge when the light is behind the tree
        vec3 toEye = normalize(vWp - cameraPosition);
        outgoingLight += diffuseColor.rgb * uKey * 0.5 * pow(max(dot(toEye, uKeyDir), 0.0), 6.0) * vShade.x;
      `,
    });
    needle.alphaToCoverage = tier >= 2;
    const bark = withAir(new THREE.MeshStandardMaterial({ roughness: 1 }), air, {
      vertex: SWAY,
      color: /* glsl */ `
        vec3 bg;
        vec4 bk = triNoise(vWp * vec3(1.3, 0.35, 1.3), airN, bg);
        diffuseColor.rgb = mix(vec3(0.045, 0.034, 0.027), vec3(0.16, 0.125, 0.1), bk.r);
        airN = normalize(airN - bg * 0.8);
      `,
    });
    const trunk = new THREE.CylinderGeometry(0.03, 0.25, TALL * 0.92, tier >= 2 ? 9 : 6, 6);
    trunk.translate(0, TALL * 0.46, 0);
    const o = new THREE.Object3D();
    const kinds = tier >= 2 ? 4 : 2;
    const crowns = Array.from({ length: kinds }, (_, k) => {
      const mine = spots.filter((_, i) => i % kinds === k);
      const m = new THREE.InstancedMesh(pineGeometry(k, tier >= 2 ? 1 : 0.7), needle, mine.length);
      mine.forEach((s, i) => {
        o.position.set(s.x, s.y, s.z);
        o.rotation.set(0, s.r, 0);
        o.scale.set(s.s, s.s * (1 + 0.18 * Math.sin(s.r * 5)), s.s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    const trunks = new THREE.InstancedMesh(trunk, bark, spots.length);
    spots.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(0, s.r, 0);
      o.scale.set(s.s, s.s * (1 + 0.18 * Math.sin(s.r * 5)), s.s);
      o.updateMatrix();
      trunks.setMatrixAt(i, o.matrix);
    });
    trunks.castShadow = trunks.receiveShadow = true;
    trunks.frustumCulled = false;
    return { crowns, trunks, needle, bark, map };
  }, [air, tier]);
  useEffect(
    () => () => {
      made.crowns.forEach((c) => {
        c.geometry.dispose();
        c.dispose();
      });
      made.trunks.geometry.dispose();
      made.trunks.dispose();
      made.needle.dispose();
      made.bark.dispose();
      made.map.dispose();
    },
    [made],
  );
  return (
    <>
      <primitive object={made.trunks} />
      {made.crowns.map((c, i) => (
        <primitive key={i} object={c} />
      ))}
    </>
  );
}
