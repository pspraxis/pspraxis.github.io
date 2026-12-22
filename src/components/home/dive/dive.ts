/** Shared timeline for the home dive: the 3D scene and the HUD both read it. */

export type DiveProgress = { value: number };

export interface Layer {
  name: string;
  /** Wires run along X (horizontal) or along Y (vertical). Real stacks alternate. */
  horizontal: boolean;
  /** Tracks across the field and wire width, top layers are fat and sparse. */
  tracks: number;
  width: number;
  /** Wire thickness (Z). Real interconnect is taller than it is wide. */
  height: number;
  /** Metal colour: aluminium-like at the top, copper-gold lower down. */
  color: string;
  /** Colour of the signals that run along it. */
  pulse: string;
}

/** Top metal first. */
export const LAYERS: Layer[] = [
  { name: "M9", horizontal: true, tracks: 14, width: 1.15, height: 1.5, color: "#a9b2c4", pulse: "#9fc0ff" },
  { name: "M8", horizontal: false, tracks: 18, width: 0.92, height: 1.25, color: "#a4adbf", pulse: "#9fc0ff" },
  { name: "M7", horizontal: true, tracks: 24, width: 0.7, height: 1.0, color: "#b3ab9e", pulse: "#c9dafe" },
  { name: "M6", horizontal: false, tracks: 30, width: 0.56, height: 0.82, color: "#c9a273", pulse: "#c9dafe" },
  { name: "M5", horizontal: true, tracks: 36, width: 0.46, height: 0.7, color: "#c99560", pulse: "#ffd79a" },
  { name: "M4", horizontal: false, tracks: 44, width: 0.38, height: 0.6, color: "#c88d55", pulse: "#ffd79a" },
  { name: "M3", horizontal: true, tracks: 52, width: 0.31, height: 0.5, color: "#c6884f", pulse: "#ffe2b0" },
  { name: "M2", horizontal: false, tracks: 60, width: 0.26, height: 0.42, color: "#c4844b", pulse: "#ffe2b0" },
  { name: "M1", horizontal: true, tracks: 70, width: 0.21, height: 0.34, color: "#c28148", pulse: "#fff0d6" },
];

/** World depth (−Z) of each element. The camera falls along −Z. */
export const Z = {
  package: -62,
  firstLayer: -76,
  layerGap: 13,
  cells: -196,
};

export const layerZ = (i: number) => Z.firstLayer - i * Z.layerGap;

/** Scroll progress at which each phase begins. */
export const P = {
  ring: 0.2, // the camera crosses the event horizon
  tunnelEnd: 0.315, // the far end of the tunnel flashes white
  die: 0.315, // the die appears out of the flash
  layersStart: 0.44,
  layersEnd: 0.86,
  exit: 0.95, // pull away and fade into the next section
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => t * t * (3 - 2 * t);
export const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The fall into the black hole (Schwarzschild radii and degrees above the
 * disk plane): in from far away, down through the accretion disk between the
 * ISCO and its outer edge, then under it and across the horizon.
 */
export function holePath(p: number): { r: number; incl: number; t: number } {
  const t = span(p, 0, P.ring);
  if (t < 0.6) {
    const u = ease(t / 0.6);
    return { r: lerp(34, 9.5, u), incl: lerp(9, 2.6, u), t };
  }
  if (t < 0.8) {
    const u = (t - 0.6) / 0.2;
    return { r: lerp(9.5, 6.2, u), incl: lerp(2.6, -7, u), t };
  }
  const u = (t - 0.8) / 0.2;
  return { r: lerp(6.2, 1.02, Math.pow(u, 1.25)), incl: lerp(-7, -15, u), t };
}

/** Inside the horizon: camera depth along the tunnel (world Z, falling toward −Z). */
export const TUNNEL = { start: 430, end: 120 };
export function tunnelZ(p: number) {
  const t = span(p, P.ring, P.tunnelEnd);
  return lerp(TUNNEL.start, TUNNEL.end + 28, t * (0.6 + 0.4 * t));
}

export interface Pose {
  z: number;
  y: number;
  /** Look up toward +Y (radians). */
  pitch: number;
  roll: number;
}

/** Camera pose inside the chip. */
export function chipPose(p: number): Pose {
  if (p < P.layersStart) {
    // Above the package, coming down onto the die and through it.
    const t = ease(span(p, P.die, P.layersStart));
    const z = -36 + (Z.firstLayer + 5 + 36) * t;
    const pitch = 0.62 * (1 - ease(span(p, P.die, P.die + 0.1)));
    const height = Math.max(0, z - Z.package);
    return { z, pitch, roll: 0.4 * (1 - t) - 0.1, y: -height * Math.tan(pitch) };
  }
  if (p < P.layersEnd) {
    const t = span(p, P.layersStart, P.layersEnd);
    const z = Z.firstLayer + 5 + (layerZ(LAYERS.length - 1) - 4 - (Z.firstLayer + 5)) * t;
    return { z, y: 0, pitch: 0.16 * Math.sin(t * Math.PI), roll: -0.1 + t * 1.05 };
  }
  // Out of the metal and over the cell rows, tilting up to the horizon...
  const t = ease(span(p, P.layersEnd, P.exit));
  const z0 = layerZ(LAYERS.length - 1) - 4;
  const over = { z: z0 + (Z.cells + 6.5 - z0) * t, y: -8 * t, pitch: 1.08 * t, roll: 0.95 * (1 - t) + 0.1 * t };
  // ...then gliding low over the rows toward the horizon while the light goes out.
  const e = span(p, P.exit, 1);
  return { z: over.z + 1.2 * e, y: over.y - 26 * e, pitch: over.pitch + 0.1 * e, roll: over.roll * (1 - e * 0.6) };
}

/** Which layer the camera is at, and how far through it (for the gauge). */
export function layerAt(p: number): { index: number; local: number } {
  if (p < P.layersStart) return { index: -1, local: 0 };
  if (p >= P.layersEnd) return { index: LAYERS.length, local: 0 };
  const t = ((p - P.layersStart) / (P.layersEnd - P.layersStart)) * LAYERS.length;
  return { index: Math.floor(t), local: t - Math.floor(t) };
}

export const STAGES = [
  {
    from: 0.215,
    to: 0.42,
    kicker: "Stage 01 · Event horizon",
    title: "Past the point of no return.",
    sub: "Beyond the horizon, nothing comes back out. So we go in.",
  },
  {
    from: 0.47,
    to: 0.6,
    kicker: "Stage 02 · Interconnect",
    title: "Nine layers of copper.",
    sub: "Each layer runs at right angles to the one above it, stitched together by vias.",
  },
  {
    from: 0.64,
    to: 0.79,
    kicker: "Stage 03 · Lower metal",
    title: "Thinner. Denser. Faster.",
    sub: "Near the silicon the wires shrink to a few hundred atoms across.",
  },
  {
    from: 0.875,
    to: 0.955,
    kicker: "Stage 04 · Standard cells",
    title: "Where it all switches.",
    sub: "Rows of logic cells, the floor this whole site is built on. The missions start here.",
  },
];
