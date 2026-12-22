/** Scroll progress (0..1) of the journey section → stage (0..3). Each stage
 * holds for a while, then morphs into the next. */
export const HOLDS: [number, number][] = [
  [0, 0.14],
  [0.3, 0.43],
  [0.59, 0.71],
  [0.86, 1],
];

const smooth = (x: number) => {
  const t = x < 0 ? 0 : x > 1 ? 1 : x;
  return t * t * (3 - 2 * t);
};

export function stageOf(p: number) {
  for (let k = 0; k < HOLDS.length; k++) {
    const [a, b] = HOLDS[k];
    if (p <= b) return p >= a ? k : k - 1 + smooth((p - HOLDS[k - 1][1]) / (a - HOLDS[k - 1][1]));
  }
  return HOLDS.length - 1;
}
