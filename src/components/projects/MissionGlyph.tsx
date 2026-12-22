import React from "react";

/** Tiny deterministic PRNG so every mission gets its own stable insignia. */
function seeded(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A generated "mission patch": tilted orbits, a primary with a lit limb,
 * satellites and a scatter of background stars, all seeded by the slug.
 */
export function MissionGlyph({ seed, color = "#E3B062", className = "" }: { seed: string; color?: string; className?: string }) {
  const rnd = seeded(seed);
  const rings = 2 + Math.floor(rnd() * 3);
  const tilt = -35 + rnd() * 70;
  const id = `g-${seed.replace(/[^a-z0-9]/gi, "")}`;
  const stars = Array.from({ length: 26 }, () => ({ x: rnd() * 200, y: rnd() * 200, r: 0.3 + rnd() * 0.9, o: 0.2 + rnd() * 0.6 }));
  const orbits = Array.from({ length: rings }, (_, i) => {
    const rx = 44 + i * 20 + rnd() * 6;
    return { rx, ry: rx * (0.22 + rnd() * 0.16), a: rnd() * Math.PI * 2, dash: rnd() > 0.6 };
  });
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}-p`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fff6e6" />
          <stop offset="30%" stopColor={color} />
          <stop offset="78%" stopColor="#2a160b" />
          <stop offset="100%" stopColor="#0b0806" />
        </radialGradient>
        <radialGradient id={`${id}-h`}>
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#f6ead2" opacity={s.o} />
      ))}
      <circle cx="100" cy="100" r="70" fill={`url(#${id}-h)`} />
      <g transform={`rotate(${tilt} 100 100)`}>
        {orbits.map((o, i) => (
          <g key={i}>
            <ellipse
              cx="100"
              cy="100"
              rx={o.rx}
              ry={o.ry}
              fill="none"
              stroke="#ede4d3"
              strokeOpacity={0.28}
              strokeWidth={0.7}
              strokeDasharray={o.dash ? "2 4" : undefined}
            />
            <circle cx={Math.round((100 + Math.cos(o.a) * o.rx) * 100) / 100} cy={Math.round((100 + Math.sin(o.a) * o.ry) * 100) / 100} r={2.2} fill="#fff1d6" />
          </g>
        ))}
      </g>
      <circle cx="100" cy="100" r="20" fill={`url(#${id}-p)`} />
    </svg>
  );
}
