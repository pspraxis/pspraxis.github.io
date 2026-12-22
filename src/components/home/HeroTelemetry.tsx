"use client";

import React, { useEffect, useState } from "react";

/** Bottom-of-hero readout: what is being rendered, and a mission clock. */
export function HeroTelemetry() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setT((performance.now() - start) / 1000), 1000);
    return () => clearInterval(id);
  }, []);
  const hh = String(Math.floor(t / 3600)).padStart(2, "0");
  const mm = String(Math.floor((t % 3600) / 60)).padStart(2, "0");
  const ss = String(Math.floor(t % 60)).padStart(2, "0");

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden min-[901px]:block">
      <div className="mx-auto flex max-w-[1440px] items-end justify-between px-8 pb-8">
        <dl className="grid grid-cols-4 gap-x-10 font-mono-tech text-[10px] tracking-[0.16em] text-dust uppercase">
          <div>
            <dt>Metric</dt>
            <dd className="mt-1 text-sand normal-case">Schwarzschild</dd>
          </div>
          <div>
            <dt>Inner edge</dt>
            <dd className="mt-1 text-sand normal-case">ISCO · 3 r<sub>s</sub></dd>
          </div>
          <div>
            <dt>Disk speed</dt>
            <dd className="mt-1 text-sand normal-case">β ≤ 0.5 c</dd>
          </div>
          <div>
            <dt>T+</dt>
            <dd className="mt-1 text-sand tabular-nums">
              {hh}:{mm}:{ss}
            </dd>
          </div>
        </dl>
        <div className="flex flex-col items-center gap-3">
          <span className="label !text-[9.5px]">Descend</span>
          <span className="relative block h-14 w-px overflow-hidden bg-line">
            <span className="cue-line absolute inset-x-0 top-0 h-1/2 bg-gold" />
          </span>
        </div>
      </div>
    </div>
  );
}
