import { LEAF, ROW, TRACK_Y, type Composite } from "./data";

/*
 * Shapes of a static CMOS composite in µm: leaves side by side, Metal1
 * inside each leaf, Metal2 up to one Metal3 track per net between leaves.
 * Approximate pcell geometry, as in the library's layout plans.
 */

export type Layer = "nwell" | "diff" | "poly" | "m1" | "m2" | "m3";

export type Shape =
  | { t: "rect"; layer: Layer | "tap" | "pdiff" | "ndiff" | "via"; net?: string; x1: number; y1: number; x2: number; y2: number; on?: boolean; group: number }
  | { t: "path"; layer: Layer; net: string; pts: [number, number][]; w: number; group: number };

export function buildLayout(c: Composite) {
  const shapes: Shape[] = [];
  const pins: { name: string; x: number; y: number; side: "l" | "r" | "c" }[] = [];
  let ox = 0;
  const offs: number[] = [];
  c.cells.forEach((p, gi) => {
    const L = LEAF[p.leaf];
    offs.push(ox);
    const net = (n: string) => (n === "vdd" || n === "vss" ? n : p.map[n] ?? `${p.inst}.${n}`);
    for (const m of L.mos) {
      const [y1, y2] = ROW[m.type];
      const gx = ox + m.gx;
      shapes.push({ t: "rect", layer: m.type === "p" ? "pdiff" : "ndiff", net: `${p.inst}.${m.name}`, x1: gx - 0.18, y1, x2: gx + 0.18, y2, group: gi });
      if (m.tap) {
        const tx = m.tap === "L" ? [gx - 0.44, gx - 0.18] : [gx + 0.18, gx + 0.44];
        shapes.push({ t: "rect", layer: "tap", x1: tx[0], y1, x2: tx[1], y2, group: gi });
        const rail = m.type === "p" ? "vdd" : "vss";
        shapes.push({ t: "rect", layer: "m1", net: rail, x1: m.tap === "L" ? gx - 0.4 : gx + 0.08, y1: y1 + 0.03, x2: m.tap === "L" ? gx - 0.08 : gx + 0.4, y2: y2 - 0.03, group: gi });
      }
      if (m.tap !== "L") shapes.push({ t: "rect", layer: "m1", net: net(m.l), x1: gx - 0.155, y1: y1 + 0.03, x2: gx - 0.085, y2: y2 - 0.03, group: gi });
      if (m.tap !== "R") shapes.push({ t: "rect", layer: "m1", net: net(m.r), x1: gx + 0.085, y1: y1 + 0.03, x2: gx + 0.155, y2: y2 - 0.03, group: gi });
    }
    for (const pl of L.poly) shapes.push({ t: "rect", layer: "poly", net: net(pl.net), x1: ox + pl.x - 0.025, y1: 0.05, x2: ox + pl.x + 0.025, y2: 2.06, group: gi });
    for (const pc of L.pc) {
      shapes.push({ t: "rect", layer: "poly", net: net(pc.net), x1: ox + pc.x, y1: pc.y - 0.025, x2: ox + pc.gx, y2: pc.y + 0.025, group: gi });
      shapes.push({ t: "rect", layer: "m1", net: net(pc.net), x1: ox + pc.x - 0.07, y1: pc.y - 0.07, x2: ox + pc.x + 0.07, y2: pc.y + 0.07, group: gi });
    }
    for (const r of L.m1) shapes.push({ t: "path", layer: "m1", net: net(r.net), pts: r.pts.map(([x, y]) => [ox + x, y]), w: 0.06, group: gi });
    if (c.cells.length === 1) for (const [k, [x, y]] of Object.entries(L.pins)) pins.push({ name: k, x: ox + x, y, side: "c" });
    ox += L.w;
  });
  const W = ox;
  const R = c.cells.length; // routing group index
  for (const [netName, ti] of Object.entries(c.tracks)) {
    const ty = TRACK_Y[ti];
    const xs: number[] = [];
    c.cells.forEach((p, gi) => {
      const L = LEAF[p.leaf];
      for (const [k, [x, y]] of Object.entries(L.pins)) {
        if (p.map[k] !== netName) continue;
        const px = offs[gi] + x;
        xs.push(px);
        shapes.push({ t: "path", layer: "m2", net: netName, pts: [[px, y], [px, ty]], w: 0.07, group: R });
        shapes.push({ t: "rect", layer: "via", net: netName, x1: px - 0.05, y1: y - 0.05, x2: px + 0.05, y2: y + 0.05, group: R });
        shapes.push({ t: "rect", layer: "via", net: netName, x1: px - 0.05, y1: ty - 0.05, x2: px + 0.05, y2: ty + 0.05, group: R });
      }
    });
    const isIn = c.inputs.includes(netName);
    const isOut = c.outputs.includes(netName);
    const x1 = isIn ? 0.08 : Math.min(...xs);
    const x2 = isOut ? W - 0.08 : Math.max(...xs);
    shapes.push({ t: "path", layer: "m3", net: netName, pts: [[x1, ty], [x2, ty]], w: 0.07, group: R });
    if (isIn) pins.push({ name: netName, x: x1, y: ty, side: "l" });
    if (isOut) pins.push({ name: netName, x: x2, y: ty, side: "r" });
  }
  return { shapes, pins, W, groups: c.cells.length + 1 };
}

