"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";

interface MermaidDiagramProps {
  chart: string;
  caption?: string;
}

export function MermaidDiagram({ chart, caption }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(containerRef, { once: true, margin: "-80px" });
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<number>(0);
  const rawId = useId().replace(/:/g, "");

  useEffect(() => {
    let cancelled = false;
    async function renderChart() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          themeVariables: {
            darkMode: true,
            background: "transparent",
            primaryColor: "#16130f",
            primaryTextColor: "#EDE4D3",
            primaryBorderColor: "#8a6a3e",
            secondaryColor: "#1f1a15",
            tertiaryColor: "#0e0c0a",
            lineColor: "#E3B062",
            textColor: "#B3A893",
            edgeLabelBackground: "#0e0c0a",
            clusterBkg: "#0e0c0a",
            clusterBorder: "#3a3025",
            fontFamily: "var(--font-plex-mono), monospace",
            fontSize: "13px",
          },
          flowchart: { curve: "basis", htmlLabels: true, padding: 14 },
        });
        const { svg: rendered } = await mermaid.render(
          `mermaid-${rawId}`,
          chart.trim()
        );
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to render diagram"
          );
        }
      }
    }
    renderChart();
    return () => {
      cancelled = true;
    };
  }, [chart, rawId]);

  // Step-by-step signal pulse when diagram scrolls into view
  useEffect(() => {
    if (!isInView || !svg) return;
    const interval = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % 4);
    }, 1100);
    return () => clearInterval(interval);
  }, [isInView, svg]);

  return (
    <motion.figure
      ref={containerRef}
      initial={{ opacity: 0, y: 18 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="plate ticks my-8 overflow-hidden p-5 sm:p-8"
    >
      <div className="mb-5 flex items-center justify-between">
        <span className="label">Signal flow</span>
        <div className="flex items-center gap-1.5" aria-hidden>
          {[0, 1, 2, 3].map((step) => (
            <span
              key={step}
              className={`h-px w-5 transition-colors duration-500 ${activeStage === step ? "bg-gold" : "bg-line-strong"}`}
            />
          ))}
        </div>
      </div>

      {error ? (
        <pre className="overflow-x-auto bg-black/40 p-4 font-mono-tech text-xs text-rose">{chart}</pre>
      ) : svg ? (
        <div
          className="mermaid-flow flex justify-center overflow-x-auto py-2 [&_svg]:h-auto [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex h-36 items-center justify-center font-mono-tech text-xs text-dust">Tracing signal path…</div>
      )}

      {caption && <figcaption className="mt-5 font-mono-tech text-[11px] text-dust">{caption}</figcaption>}
    </motion.figure>
  );
}
