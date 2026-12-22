/**
 * Hand-built SVG figures for Event Horizon. Drawn like plates in a physics
 * textbook: hairlines in bone, a single gold accent, mono annotations.
 */

const LINE = "rgba(236,224,202,0.32)";
const FAINT = "rgba(236,224,202,0.12)";
const GOLD = "#E3B062";
const MONO = "var(--font-plex-mono), monospace";

export function LightCone({ small = false }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="lc-future" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={GOLD} stopOpacity="0.22" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="lc-past" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#B97F76" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#B97F76" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {/* axes */}
      <line x1="160" y1="10" x2="160" y2="310" stroke={FAINT} />
      <line x1="10" y1="160" x2="310" y2="160" stroke={FAINT} />
      {/* cones */}
      <path d="M160 160 L40 40 A120 22 0 0 0 280 40 Z" fill="url(#lc-future)" stroke={LINE} />
      <ellipse cx="160" cy="40" rx="120" ry="22" fill="none" stroke={LINE} />
      <path d="M160 160 L40 280 A120 22 0 0 1 280 280 Z" fill="url(#lc-past)" stroke={LINE} />
      <ellipse cx="160" cy="280" rx="120" ry="22" fill="none" stroke={LINE} strokeDasharray="3 4" />
      {/* worldline */}
      <path d="M150 312 C 170 250, 140 200, 160 160 S 185 70, 168 8" fill="none" stroke={GOLD} strokeWidth="1.4" />
      <circle cx="160" cy="160" r="4" fill="#FFF3DC" />
      <circle cx="160" cy="160" r="10" fill="none" stroke={GOLD} strokeOpacity="0.6" />
      {!small && (
        <g fontFamily={MONO} fontSize="9" fill="#9a8f7d" letterSpacing="1.2">
          <text x="168" y="16">t</text>
          <text x="296" y="152">x</text>
          <text x="176" y="164">NOW</text>
          <text x="212" y="98">FUTURE</text>
          <text x="208" y="232">PAST</text>
          <text x="20" y="152">ELSEWHERE</text>
        </g>
      )}
    </svg>
  );
}

export function ScaleRings() {
  const rings = [6, 14, 26, 42, 62];
  const labels = ["nm", "µm", "m", "AU", "ly"];
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      {rings.map((r, i) => (
        <g key={r}>
          <circle cx="90" cy="80" r={r} fill="none" stroke={i === 0 ? GOLD : LINE} strokeOpacity={1 - i * 0.12} />
          <line x1={90 + r} y1="80" x2={170 + i * 30} y2={30 + i * 25} stroke={FAINT} />
          <text x={176 + i * 30} y={33 + i * 25} fontFamily={MONO} fontSize="9" fill="#9a8f7d">
            {labels[i]}
          </text>
        </g>
      ))}
      <circle cx="90" cy="80" r="2" fill="#FFF3DC" />
    </svg>
  );
}

export function BranchingWorlds() {
  // a binary tree of worlds, one branch highlighted
  const paths: { d: string; hot: boolean }[] = [];
  const grow = (x: number, y: number, dx: number, depth: number, hot: boolean) => {
    if (depth === 0) return;
    const ny = y - 34;
    const l = x - dx;
    const r = x + dx;
    paths.push({ d: `M${x} ${y} C ${x} ${y - 18}, ${l} ${ny + 16}, ${l} ${ny}`, hot: hot && depth % 2 === 0 });
    paths.push({ d: `M${x} ${y} C ${x} ${y - 18}, ${r} ${ny + 16}, ${r} ${ny}`, hot: hot && depth % 2 === 1 });
    grow(l, ny, dx / 1.9, depth - 1, hot && depth % 2 === 0);
    grow(r, ny, dx / 1.9, depth - 1, hot && depth % 2 === 1);
  };
  grow(160, 156, 80, 4, true);
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      {paths.map((p, i) => (
        <path key={i} d={p.d} fill="none" stroke={p.hot ? GOLD : LINE} strokeWidth={p.hot ? 1.4 : 1} />
      ))}
      <circle cx="160" cy="156" r="3" fill="#FFF3DC" />
    </svg>
  );
}
