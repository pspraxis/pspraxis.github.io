import React from "react";

interface InfinityLogoProps {
  size?: number;
  /** Draw the stroke in on mount. */
  animate?: boolean;
  /** Run a photon around the loop forever. */
  photon?: boolean;
  className?: string;
  strokeWidth?: number;
}

// Lemniscate of Bernoulli, hand-tuned so both lobes read evenly at 16px.
const PATH =
  "M40 24C35 15.5 28.5 11 21.5 11C13.5 11 8 17 8 24C8 31 13.5 37 21.5 37C28.5 37 35 32.5 40 24C45 15.5 51.5 11 58.5 11C66.5 11 72 17 72 24C72 31 66.5 37 58.5 37C51.5 37 45 32.5 40 24Z";

/**
 * The ∞ mark: a faint orbit with a single photon of gold light travelling
 * along it, a nod to light circling the photon sphere and to time without end.
 */
export function InfinityLogo({
  size = 36,
  animate = false,
  photon = true,
  className = "",
  strokeWidth = 2.4,
}: InfinityLogoProps) {
  return (
    <svg
      width={size}
      height={size * 0.6}
      viewBox="0 0 80 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 overflow-visible ${className}`}
      role="img"
      aria-label="∞"
    >
      <path
        d={PATH}
        pathLength={200}
        stroke="var(--gold)"
        strokeOpacity={0.42}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        className={animate ? "inf-draw" : undefined}
      />
      {photon && (
        <>
          <path
            d={PATH}
            pathLength={200}
            stroke="var(--gold)"
            strokeOpacity={0.5}
            strokeWidth={strokeWidth * 3}
            strokeLinecap="round"
            className="inf-trace"
            style={{ filter: "blur(2.5px)" }}
          />
          <path
            d={PATH}
            pathLength={200}
            stroke="#FFF3DC"
            strokeWidth={strokeWidth * 1.1}
            strokeLinecap="round"
            className="inf-trace"
          />
        </>
      )}
    </svg>
  );
}
