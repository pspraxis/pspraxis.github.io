"use client";

/**
 * About opening scene: an engineer's armour suit, assembled on scroll.
 *
 * An original design (not any film character): a dark under-frame grows
 * from the feet, then red and gold plates fly in and lock on, feet first,
 * each landing with a gold flash and a few weld sparks. At the end the
 * chest core (a glowing die) and the visor slit power on, and a scan runs
 * up the gold circuit traces etched into the plates.
 *
 * All geometry is procedural: lathe plates with chamfered ends, rolled
 * edges and sculpted bulges over a silver under-frame that shows through
 * the gaps as seam lines. Progress
 * comes in through a ref, so scrolling never re-renders React.
 */

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { GpuTier } from "@/lib/gpu";
import { rng } from "@/components/projects/stage/kit";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import { Beam, Crane, Ground } from "./PartsScene";

type V3 = [number, number, number];
type Kind = "red" | "gold" | "silver" | "metal" | "glow";
type Prof = [number, number][];
type Sculpt = (phi: number, t: number) => number;

interface PlateDef {
  geo: THREE.BufferGeometry;
  kind: Kind;
  center: THREE.Vector3;
  out: THREE.Vector3; // direction it flies in from
  frame?: boolean; // under-frame piece (grows, doesn't fly)
}

const HEIGHT = 4.2;
const Y = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

/** Catmull-Rom through the control points, so plates curve instead of facet. */
function smoothProfile(p: Prof, n = 22): Prof {
  if (p.length < 3) return p;
  const c = new THREE.SplineCurve(p.map(([r, t]) => new THREE.Vector2(r, t)));
  return c.getPoints(n).map((v) => [v.x, v.y] as [number, number]);
}

interface ShellOpts {
  thick?: number;
  scale?: V3;
  /** radial factor by angle (0 = front) and height along the part (0..1) */
  sculpt?: Sculpt;
  /** roll the long edges of a partial shell inward, so seams read as grooves */
  roll?: number;
}

/**
 * A thick plate cut from a solid of revolution: `profile` is [radius, t]
 * with t from 0 (bottom of the part) to 1 (top), revolved over
 * [phi0, phi0 + phiLen]; phi = 0 faces +Z (front). Ends are chamfered and
 * side edges rolled, so every plate catches a thin highlight on its rim.
 */
function shell(profile: Prof, len: number, phi0: number, phiLen: number, o: ShellOpts = {}) {
  const thick = o.thick ?? 0.03;
  const prof = smoothProfile(profile);
  const b = Math.min(thick * 0.7, 0.018);
  const n = prof.length;
  const outer: THREE.Vector2[] = [new THREE.Vector2(prof[0][0] - b, 0), new THREE.Vector2(prof[0][0], b)];
  for (let i = 1; i < n - 1; i++) {
    const y = prof[i][1] * len;
    if (y > b * 1.5 && y < len - b * 1.5) outer.push(new THREE.Vector2(prof[i][0], y));
  }
  outer.push(new THREE.Vector2(prof[n - 1][0], len - b), new THREE.Vector2(prof[n - 1][0] - b, len));
  const inner = [...prof].reverse().map(([r, t]) => new THREE.Vector2(Math.max(0.005, r - thick), t * len));
  const pts = [...outer, ...inner, outer[0].clone()];
  const full = phiLen >= TAU - 1e-3;
  const seg = Math.max(8, Math.round((phiLen / TAU) * 96));
  const g = new THREE.LatheGeometry(pts, seg, phi0, phiLen);
  const roll = full ? 0 : (o.roll ?? 0.045);
  if (o.sculpt || roll > 0) {
    const v = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < v.count; k++) {
      const x = v.getX(k);
      const y = v.getY(k);
      const z = v.getZ(k);
      const r = Math.hypot(x, z);
      if (r < 1e-5) continue;
      const phi = Math.atan2(x, z);
      let nr = r * (o.sculpt ? o.sculpt(phi, y / len) : 1);
      if (roll > 0) {
        const rel = (((phi - phi0) % TAU) + TAU) % TAU;
        const d = Math.min(rel, Math.abs(phiLen - rel)) * r;
        if (d < roll) nr -= thick * 0.9 * Math.pow(1 - d / roll, 2);
      }
      v.setXYZ(k, Math.sin(phi) * nr, y, Math.cos(phi) * nr);
    }
  }
  if (o.scale) g.scale(...o.scale);
  return g;
}

/** Place a geometry built along +Y so it runs from a toward b (keep a below b). */
function along(g: THREE.BufferGeometry, a: V3, b: V3) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A).normalize();
  const m = new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(Y, d), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

function at(g: THREE.BufferGeometry, p: V3, rot: V3 = [0, 0, 0]) {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
  return g;
}

/** Recentre a world-space geometry on its own middle; returns that middle. */
function recentre(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const c = new THREE.Vector3();
  g.boundingBox!.getCenter(c);
  g.translate(-c.x, -c.y, -c.z);
  g.computeVertexNormals();
  return c;
}

const bump = (t: number, c: number, w: number) => Math.exp(-((t - c) * (t - c)) / w);

/* ------------------------------------------------------------------ */
/* The suit                                                             */
/* ------------------------------------------------------------------ */

function buildSuit(): PlateDef[] {
  const plates: PlateDef[] = [];
  const push = (geo: THREE.BufferGeometry, kind: Kind, out?: V3, frame = false) => {
    const center = recentre(geo);
    const o = out ? new THREE.Vector3(...out) : new THREE.Vector3(center.x, 0, center.z + 0.4);
    if (o.lengthSq() < 1e-4) o.set(0, 0, 1);
    plates.push({ geo, kind, center, out: o.normalize(), frame });
  };
  const dist = (a: V3, b: V3) => new THREE.Vector3(...b).distanceTo(new THREE.Vector3(...a));

  // Four plates around a limb (front, outer, back, inner) over a silver
  // under-sleeve that shows through the gaps as seam lines.
  const GAP = 0.05;
  const limb = (profile: Prof, a: V3, b: V3, side: number, colors: [Kind, Kind, Kind, Kind], sculpt?: Sculpt, zs = 0.9) => {
    const len = dist(a, b);
    const pos: [number, number] = [0.92, 1.3];
    const neg: [number, number] = [-2.22, 1.3];
    const spans: [number, number][] = [[-0.92, 1.84], side > 0 ? pos : neg, [2.22, TAU - 4.44], side > 0 ? neg : pos];
    spans.forEach(([p0, pl], i) => {
      const g = along(shell(profile, len, p0 + GAP / 2, pl - GAP, { thick: 0.03, scale: [1, 1, zs], sculpt }), a, b);
      const mid = p0 + pl / 2;
      push(g, colors[i], [Math.sin(mid) * 1.2 + side * 0.4, 0.15, Math.cos(mid)]);
    });
    const sleeve = profile.map(([r, t]) => [r * 0.84, t] as [number, number]);
    push(along(shell(sleeve, len * 1.02, 0, TAU, { thick: 0.02, scale: [1, 1, zs], sculpt }), a, b), "silver", undefined, true);
  };
  const joint = (p: V3, r: number, kind: Kind = "silver", frame = true) => push(at(new THREE.SphereGeometry(r, 28, 20), p), kind, [p[0], 0, 1], frame);

  for (const s of [-1, 1]) {
    const x = (v: number) => v * s;
    const outer = (phi: number) => Math.max(0, Math.sin(phi) * s);
    const front = (phi: number) => Math.max(0, Math.cos(phi));
    const back = (phi: number) => Math.max(0, -Math.cos(phi));

    /* --- leg --- */
    joint([x(0.32), 1.2, 0.02], 0.17);
    joint([x(0.28), 2.0, 0], 0.2);
    joint([x(0.34), 0.53, 0], 0.15);
    // boot + toe + gold ankle ring
    limb([[0.205, 0], [0.22, 0.3], [0.205, 0.7], [0.18, 1]], [x(0.34), 0.02, 0], [x(0.34), 0.5, 0], s, ["red", "red", "red", "red"]);
    push(at(new RoundedBoxGeometry(0.29, 0.17, 0.44, 4, 0.07), [x(0.345), 0.09, 0.22], [0.05, 0, 0]), "red", [x(0.4), -0.2, 1]);
    push(at(new RoundedBoxGeometry(0.25, 0.06, 0.2, 3, 0.025), [x(0.345), 0.03, 0.33]), "gold", [x(0.3), -0.4, 1]);
    push(along(shell([[0.19, 0], [0.19, 1]], 0.06, 0, TAU, { thick: 0.03 }), [x(0.34), 0.5, 0], [x(0.34), 0.56, 0]), "gold", [x(1), 0, 0.3]);
    // shin with a calf
    limb(
      [[0.155, 0], [0.17, 0.2], [0.195, 0.5], [0.205, 0.75], [0.18, 1]],
      [x(0.34), 0.56, 0],
      [x(0.32), 1.14, 0.02],
      s,
      ["red", "red", "red", "red"],
      (phi, t) => 1 + 0.16 * back(phi) * bump(t, 0.62, 0.05) + 0.04 * front(phi) * bump(t, 0.5, 0.2),
    );
    // knee cap
    push(at(new THREE.SphereGeometry(0.15, 28, 18, 0, Math.PI, 0, Math.PI).scale(1, 1.25, 0.75), [x(0.32), 1.2, 0.11]), "gold", [x(0.3), 0, 1]);
    // thigh: gold front and outer, red behind
    limb(
      [[0.195, 0], [0.225, 0.18], [0.26, 0.5], [0.275, 0.8], [0.26, 1]],
      [x(0.32), 1.27, 0.02],
      [x(0.28), 2.0, 0],
      s,
      ["gold", "gold", "red", "red"],
      (phi, t) => 1 + 0.08 * front(phi) * bump(t, 0.55, 0.08) + 0.05 * outer(phi) * bump(t, 0.7, 0.1),
    );

    /* --- arm --- */
    joint([x(0.8), 3.2, 0], 0.2);
    joint([x(0.97), 2.44, 0.03], 0.125, "silver", false);
    // pauldron: gold dome with a red lame under it
    push(at(new THREE.SphereGeometry(0.335, 48, 28, 0, TAU, 0, Math.PI * 0.52).scale(1.08, 0.82, 0.98), [x(0.82), 3.27, 0], [0, 0, x(-0.42)]), "gold", [x(1), 0.6, 0]);
    push(at(new THREE.SphereGeometry(0.355, 48, 28, 0, TAU, Math.PI * 0.42, Math.PI * 0.2).scale(1.08, 0.86, 0.98), [x(0.82), 3.23, 0], [0, 0, x(-0.42)]), "red", [x(1), 0.2, 0]);
    // upper arm (elbow up to shoulder)
    limb(
      [[0.14, 0], [0.16, 0.25], [0.175, 0.55], [0.17, 1]],
      [x(0.96), 2.5, 0.03],
      [x(0.85), 3.12, 0],
      s,
      ["red", "red", "red", "red"],
      (phi, t) => 1 + 0.09 * front(phi) * bump(t, 0.5, 0.06) + 0.06 * back(phi) * bump(t, 0.6, 0.08),
    );
    // forearm (wrist up to elbow): gold on top, thick near the elbow
    limb(
      [[0.12, 0], [0.13, 0.2], [0.158, 0.55], [0.168, 0.78], [0.15, 1]],
      [x(1.03), 1.84, 0.12],
      [x(0.975), 2.38, 0.04],
      s,
      ["gold", "gold", "red", "red"],
      (phi, t) => 1 + 0.08 * outer(phi) * bump(t, 0.7, 0.06),
    );
    // cuff, fist, knuckle bar, thumb
    push(along(shell([[0.128, 0], [0.135, 1]], 0.06, 0, TAU, { thick: 0.03 }), [x(1.035), 1.78, 0.13], [x(1.03), 1.84, 0.12]), "gold", [x(1), -0.3, 0.2]);
    push(at(new RoundedBoxGeometry(0.2, 0.26, 0.24, 4, 0.08), [x(1.05), 1.64, 0.14], [0.06, 0, x(0.05)]), "red", [x(1), -0.4, 0.5]);
    push(at(new RoundedBoxGeometry(0.18, 0.065, 0.06, 3, 0.025), [x(1.05), 1.55, 0.245], [0.06, 0, x(0.05)]), "silver", [x(0.6), -0.5, 1]);
    push(at(new RoundedBoxGeometry(0.07, 0.15, 0.085, 3, 0.03), [x(0.955), 1.67, 0.25], [0.3, 0, x(-0.25)]), "red", [x(0.5), -0.3, 1]);
  }

  /* --- torso --- */
  const TS: V3 = [1.18, 1, 0.74];
  // silver under-frame: waist, ribcage, neck, skull
  push(
    shell([[0.29, 0], [0.24, 0.25], [0.28, 0.45], [0.44, 0.7], [0.46, 0.88], [0.3, 1]], 1.6, 0, TAU, { thick: 0.03, scale: TS }).translate(0, 1.9, 0),
    "silver",
    undefined,
    true,
  );
  push(at(new THREE.CylinderGeometry(0.115, 0.135, 0.26, 24), [0, 3.56, 0]), "silver", undefined, true);
  push(at(new THREE.SphereGeometry(0.17, 24, 18), [0, 3.82, 0]), "silver", undefined, true);

  const ring = (prof: Prof, y0: number, len: number, parts: [number, number, Kind][], scale = TS, sculpt?: Sculpt) => {
    parts.forEach(([p0, pl, k]) => {
      const g = shell(prof, len, p0 + GAP / 2, pl - GAP, { thick: 0.03, scale, sculpt }).translate(0, y0, 0);
      const mid = p0 + pl / 2;
      push(g, k, [Math.sin(mid), 0.1, Math.cos(mid)]);
    });
  };
  // pelvis: red front and back, gold hip guards
  ring([[0.355, 0], [0.365, 0.45], [0.315, 1]], 1.87, 0.27, [
    [-0.92, 1.84, "red"],
    [0.92, 1.32, "gold"],
    [2.24, TAU - 4.48, "red"],
    [-2.24, 1.32, "gold"],
  ]);
  // belt
  push(shell([[0.31, 0], [0.31, 1]], 0.06, 0, TAU, { thick: 0.03, scale: TS }).translate(0, 2.13, 0), "silver", [0, 0.2, 1]);
  // flanks and lower back behind the abs
  ring([[0.285, 0], [0.29, 0.35], [0.33, 0.75], [0.37, 1]], 2.18, 0.56, [
    [0.74, 1.46, "red"],
    [2.2, TAU - 4.4, "red"],
    [-2.2, 1.46, "red"],
  ]);
  // abs: four rows of overlapping gold plates, split down the middle
  for (let i = 0; i < 4; i++) {
    const r = 0.282 + i * 0.026;
    const y0 = 2.18 + i * 0.135;
    for (const [p0, pl] of [
      [-0.74, 0.72],
      [0.02, 0.72],
    ] as [number, number][]) {
      const g = shell([[r + 0.03, 0], [r + 0.026, 0.4], [r + 0.004, 1]], 0.165, p0 + 0.01, pl - 0.02, { thick: 0.028, scale: TS, roll: 0.035 }).translate(0, y0, 0);
      push(g, "gold", [Math.sin(p0 + pl / 2) * 0.6, -0.2, 1]);
    }
  }
  // chest: two pec plates, sides and back, all red
  const chest: Prof = [[0.35, 0], [0.48, 0.2], [0.56, 0.5], [0.575, 0.78], [0.47, 1]];
  const CS: V3 = [1.2, 1, 0.68];
  const chestFine = smoothProfile(chest, 60);
  const chestPart = (p0: number, pl: number, k: Kind, t0 = 0, t1 = 1) => {
    const prof = chestFine.filter(([, t]) => t >= t0 - 1e-6 && t <= t1 + 1e-6).map(([r, t]) => [r, (t - t0) / (t1 - t0)] as [number, number]);
    const len = 0.72 * (t1 - t0);
    const g = shell(prof, len, p0 + GAP / 2, pl - GAP, { thick: 0.035, scale: CS });
    const v = g.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < v.count; j++) {
      const vx = v.getX(j);
      const vy = v.getY(j) + 0.72 * t0;
      const vz = v.getZ(j);
      if (vz <= 0) continue;
      const pec = 0.075 * Math.exp(-Math.pow(Math.abs(vx) - 0.27, 2) / 0.03) * Math.exp(-Math.pow(vy - 0.46, 2) / 0.035);
      v.setZ(j, vz + pec * Math.min(1, vz / 0.2));
    }
    g.translate(0, 2.72 + 0.72 * t0, 0);
    const mid = p0 + pl / 2;
    push(g, k, [Math.sin(mid), 0.4, Math.cos(mid)]);
  };
  const SPLIT = 0.34;
  chestPart(0, 1.0, "red", SPLIT, 1); // pecs
  chestPart(-1.0, 1.0, "red", SPLIT, 1);
  chestPart(0, 1.0, "red", 0, SPLIT); // rib band under them
  chestPart(-1.0, 1.0, "red", 0, SPLIT);
  chestPart(1.0, 1.2, "red");
  chestPart(-2.2, 1.2, "red");
  chestPart(2.2, TAU - 4.4, "red");
  // yoke over the top of the chest, gold collar
  push(shell([[0.47, 0], [0.4, 0.5], [0.25, 1]], 0.08, 0, TAU, { thick: 0.03, scale: CS }).translate(0, 3.43, 0), "red", [0, 1, -0.2]);
  push(shell([[0.21, 0], [0.18, 1]], 0.08, 0, TAU, { thick: 0.025 }).translate(0, 3.49, 0), "gold", [0, 1, 0.2]);

  /* --- helmet (original: visor band with a single slit, no faceplate) --- */
  const head: Prof = [[0.15, 0], [0.185, 0.1], [0.203, 0.3], [0.208, 0.55], [0.192, 0.78], [0.13, 0.93], [0.03, 1]];
  const HS: V3 = [1.05, 1.07, 1.16];
  const helm = (p0: number, pl: number, k: Kind, out: V3) => {
    const g = shell(head, 0.56, p0, pl, { thick: 0.03, scale: HS, roll: 0.03 });
    g.translate(0, 3.56, 0.01);
    push(g, k, out);
  };
  helm(1.15, TAU - 2.3, "red", [0, 0.6, -1]);
  helm(-1.12, 2.24, "red", [0, 0.4, 1]);
  push(at(new RoundedBoxGeometry(0.05, 0.2, 0.2, 3, 0.02), [0.215, 3.73, 0.05]), "gold", [1, 0, 0]);
  push(at(new RoundedBoxGeometry(0.05, 0.2, 0.2, 3, 0.02), [-0.215, 3.73, 0.05]), "gold", [-1, 0, 0]);
  push(shell([[0.212, 0], [0.214, 1]], 0.085, -1.3, 2.6, { thick: 0.02, scale: HS, roll: 0.02 }).translate(0, 3.84, 0.012), "metal", [0, 0.2, 1]);
  const visor = new THREE.TorusGeometry(0.217, 0.01, 8, 48, 1.7);
  visor.rotateX(Math.PI / 2);
  visor.rotateY(0.85 - Math.PI / 2);
  visor.scale(0.98, 1, 1.1);
  push(at(visor, [0, 3.885, 0.012]), "glow", [0, 0.3, 1]);
  // chest core: a glowing die in a gold ring
  push(at(new THREE.TorusGeometry(0.1, 0.022, 12, 40), [0, 3.12, 0.4], [0.14, 0, 0]), "gold", [0, 0, 1]);
  push(at(new THREE.BoxGeometry(0.1, 0.1, 0.03), [0, 3.12, 0.405], [0.14, 0, Math.PI / 4]), "glow", [0, 0, 1]);

  return plates;
}

/* ------------------------------------------------------------------ */
/* Materials                                                            */
/* ------------------------------------------------------------------ */

/** Gold circuit traces etched into the plates: a canvas, drawn once. */
function useTraces() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const x = c.getContext("2d")!;
    x.fillStyle = "#000";
    x.fillRect(0, 0, 512, 512);
    const r = rng("traces");
    x.strokeStyle = "#fff";
    x.fillStyle = "#fff";
    x.lineCap = "square";
    for (let i = 0; i < 46; i++) {
      let px = Math.round(r() * 32) * 16;
      let py = Math.round(r() * 32) * 16;
      x.lineWidth = r() < 0.2 ? 3 : 1.6;
      x.beginPath();
      x.moveTo(px, py);
      const steps = 2 + Math.floor(r() * 4);
      for (let k = 0; k < steps; k++) {
        const l = (1 + Math.floor(r() * 5)) * 16;
        const dir = Math.floor(r() * 4);
        if (dir === 0) px += l;
        else if (dir === 1) px -= l;
        else if (dir === 2) py += l;
        else {
          px += l * 0.7;
          py += l * 0.7;
        }
        x.lineTo(px, py);
      }
      x.stroke();
      x.beginPath();
      x.arc(px, py, 3.2, 0, Math.PI * 2);
      x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function makeMaterial(kind: Kind, traces: THREE.Texture) {
  switch (kind) {
    case "red":
      // candy red: metallic base under a glossy clear coat
      return new THREE.MeshPhysicalMaterial({
        color: "#8c0e14",
        metalness: 0.55,
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.2,
        emissive: new THREE.Color("#E3B062"),
        emissiveMap: traces,
        emissiveIntensity: 0,
      });
    case "gold":
      return new THREE.MeshPhysicalMaterial({
        color: "#d6a64e",
        metalness: 1,
        roughness: 0.2,
        clearcoat: 0.5,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.2,
        emissive: new THREE.Color("#E3B062"),
        emissiveIntensity: 0,
      });
    case "silver":
      return new THREE.MeshPhysicalMaterial({ color: "#b9bec7", metalness: 1, roughness: 0.24, envMapIntensity: 1.1, emissive: new THREE.Color("#8FB3FF"), emissiveIntensity: 0 });
    case "metal":
      return new THREE.MeshStandardMaterial({ color: "#14161a", metalness: 0.9, roughness: 0.25, emissive: new THREE.Color("#8FB3FF"), emissiveIntensity: 0 });
    case "glow":
      return new THREE.MeshStandardMaterial({ color: "#0b1020", emissive: new THREE.Color("#bcd2ff"), emissiveIntensity: 0, toneMapped: false });
  }
}

/* ------------------------------------------------------------------ */
/* Assembly                                                             */
/* ------------------------------------------------------------------ */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** fast in, small overshoot, settle: plates "clack" into place */
const lockEase = (x: number) => {
  const t = clamp01(x);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const POWER_AT = 0.84;
const SPARKS = 420;

function Suit({ progress, tier }: { progress: React.MutableRefObject<number>; tier: GpuTier }) {
  const traces = useTraces();
  const plates = useMemo(() => buildSuit(), []);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const anim = useMemo(() => {
    const r = rng("suit");
    return plates.map((p) => {
      const h = p.center.y / HEIGHT;
      const dist = 2.6 + r() * 3.2;
      const start = p.center
        .clone()
        .addScaledVector(p.out, dist)
        .add(new THREE.Vector3((r() - 0.5) * 1.5, (r() - 0.3) * 2.2, (r() - 0.5) * 1.5));
      const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 5, (r() - 0.5) * 5, (r() - 0.5) * 5));
      return {
        start,
        q0,
        delay: p.frame ? h * 0.12 : 0.12 + h * 0.6 + r() * 0.05,
        dur: p.frame ? 0.1 : 0.085 + r() * 0.03,
        landed: false,
      };
    });
  }, [plates]);
  const mats = useMemo(() => plates.map((p) => makeMaterial(p.kind, traces)), [plates, traces]);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);

  // weld sparks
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
  const { gl } = useThree();
  const last = useRef(-1);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const ID = useMemo(() => new THREE.Quaternion(), []);

  const emit = (p: THREE.Vector3, n: number) => {
    const s = sparks;
    for (let i = 0; i < n; i++) {
      const k = s.next;
      s.next = (s.next + 1) % SPARKS;
      s.pos[k * 3] = p.x + (Math.random() - 0.5) * 0.15;
      s.pos[k * 3 + 1] = p.y + (Math.random() - 0.5) * 0.15;
      s.pos[k * 3 + 2] = p.z + (Math.random() - 0.5) * 0.15;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.2;
      s.vel[k * 3] = Math.cos(a) * sp;
      s.vel[k * 3 + 1] = Math.random() * 2.2 + 0.4;
      s.vel[k * 3 + 2] = Math.sin(a) * sp;
      s.life[k] = 0.5 + Math.random() * 0.5;
    }
  };

  useFrame((st, dt) => {
    const P = progress.current;
    const t = st.clock.elapsedTime;
    sparkMat.uniforms.uDpr.value = gl.getPixelRatio();
    const forward = P > last.current;
    last.current = P;
    const power = smooth((P - POWER_AT) / 0.1);
    const scanY = ((P - POWER_AT) / 0.12) * (HEIGHT + 0.8) - 0.4;

    for (let i = 0; i < plates.length; i++) {
      const m = meshes.current[i];
      if (!m) continue;
      const p = plates[i];
      const a = anim[i];
      const raw = (P - a.delay) / a.dur;
      const mat = mats[i] as THREE.MeshStandardMaterial;
      if (p.frame) {
        // under-frame grows up out of the floor
        const e = smooth(raw);
        m.visible = e > 0.001;
        m.position.copy(p.center);
        m.scale.set(1, Math.max(0.001, e), 1);
        m.position.y = p.center.y - (1 - e) * p.geo.boundingBox!.max.y;
        mat.emissiveIntensity = 0.1 * (1 - smooth(raw - 1));
        continue;
      }
      const e = lockEase(raw);
      m.visible = raw > -0.02;
      m.position.lerpVectors(a.start, p.center, e);
      tmpQ.slerpQuaternions(a.q0, ID, clamp01(raw * 1.15));
      m.quaternion.copy(tmpQ);
      // landing: gold flash + weld sparks
      if (raw >= 1 && !a.landed) {
        a.landed = true;
        if (forward && dt < 0.2) emit(p.center, tier >= 2 ? 14 : 7);
      } else if (raw < 0.95) a.landed = false;
      const flash = raw >= 1 ? Math.max(0, 1 - (raw - 1) / 0.7) : 0;
      if (p.kind === "glow") {
        mat.emissiveIntensity = power * (p.center.y > 3.5 ? 3.2 : 4.2) * (0.9 + Math.sin(t * 3) * 0.1);
      } else {
        const scan = power > 0 && power < 1 ? Math.exp(-Math.pow(p.center.y - scanY, 2) / 0.05) : 0;
        mat.emissiveIntensity = flash * (p.kind === "red" ? 1.4 : 0.7) + scan * (p.kind === "red" ? 2.4 : 0.8);
      }
    }

    // sparks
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
    <group>
      {plates.map((p, i) => (
        <mesh
          key={i}
          ref={(n) => {
            meshes.current[i] = n;
          }}
          geometry={p.geo}
          material={mats[i]}
          position={p.center}
          visible={false}
        />
      ))}
      <points geometry={sparks.g} material={sparkMat} frustumCulled={false} />
      <CoreLight progress={progress} />
    </group>
  );
}

/** Blue light from the chest core, so the plates around it catch it. */
function CoreLight({ progress }: { progress: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (ref.current) ref.current.intensity = smooth((progress.current - POWER_AT) / 0.1) * 3.5;
  });
  return <pointLight ref={ref} position={[0, 3.1, 0.6]} color="#bcd2ff" distance={2.4} decay={1.6} />;
}

export default function SuitScene({ tier, reducedMotion, active, progress }: { tier: GpuTier; reducedMotion: boolean; active: boolean; progress: React.MutableRefObject<number> }) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 38, near: 0.1, far: 80, position: [0, 0.5, 11] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <fog attach="fog" args={["#020203", 10, 26]} />
      <Environment resolution={tier >= 2 ? 256 : 128} frames={1}>
        {/* soft key overhead, cool fill left, warm fill right */}
        <Lightformer form="rect" intensity={2.2} position={[0, 7, 3]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.3} color="#8FB3FF" position={[-6, 2.5, 3]} rotation-y={Math.PI / 2} scale={[2.5, 8, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#ffdcae" position={[6, 2.5, 3]} rotation-y={-Math.PI / 2} scale={[2.5, 8, 1]} />
        {/* thin strips behind on both sides: the rim highlights on the plate edges */}
        <Lightformer form="rect" intensity={6} position={[-4.5, 3, -4]} rotation-y={Math.PI / 4} scale={[0.6, 9, 1]} />
        <Lightformer form="rect" intensity={5} color="#ffe2b8" position={[4.5, 3, -4]} rotation-y={-Math.PI / 4} scale={[0.6, 9, 1]} />
        <Lightformer form="rect" intensity={0.6} position={[0, -2, 4]} rotation-x={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={0.9} position={[0, 2.5, 9]} scale={5} />
      </Environment>
      <ambientLight intensity={0.08} />
      <directionalLight position={[3, 7, 7]} intensity={1.1} color="#ffffff" />
      <directionalLight position={[-6, 5, -6]} intensity={2.6} color="#C9DAFE" />
      <directionalLight position={[6, 4, -6]} intensity={2.2} color="#ffd9a0" />
      <Crane progress={progress} still={reducedMotion} />
      <Ground progress={progress} />
      <Beam progress={progress} />
      <Suit progress={progress} tier={tier} />
      {tier >= 2 && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.8} luminanceThreshold={0.72} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette eskil={false} offset={0.2} darkness={0.9} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
