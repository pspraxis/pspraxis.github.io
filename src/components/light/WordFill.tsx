"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** A paragraph whose words fill from grey to ink as you read down (from Vast). */
export function WordFill({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const words = text.split(/\s+/).filter(Boolean);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>(".wordfill-word"));
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top 85%",
      end: "bottom 55%",
      onUpdate: (s) => {
        const n = Math.round(s.progress * spans.length);
        spans.forEach((sp, i) => sp.classList.toggle("is-on", i < n));
      },
      onRefresh: (s) => {
        const n = Math.round(s.progress * spans.length);
        spans.forEach((sp, i) => sp.classList.toggle("is-on", i < n));
      },
    });
    return () => st.kill();
  }, [text]);
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <span key={i} className="wordfill-word">
          {w}{" "}
        </span>
      ))}
    </p>
  );
}
