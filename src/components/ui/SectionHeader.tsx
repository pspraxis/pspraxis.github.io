import React from "react";
import { SECTORS } from "@/lib/navigation";

interface SectionHeaderProps {
  spaceName: string;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  subtitleClassName?: string;
  /** Optional slot rendered on the right (filters, counts, actions). */
  aside?: React.ReactNode;
  /** Optional bottom-right scroll telemetry cue. */
  scrollCue?: React.ReactNode;
  /** Stronger shadow and brighter subtitle so text sits clearly on a busy film. */
  legible?: boolean;
}

/**
 * Sector masthead: index and space-name as a chart label, a big bold title
 * and a bearing readout. It stands tall so the sector's background film
 * plays behind it before the page sinks into black.
 */
export function SectionHeader({
  spaceName,
  title,
  subtitle,
  subtitleClassName,
  aside,
  scrollCue,
  legible = true,
}: SectionHeaderProps) {
  const sector = SECTORS.find((s) => s.spaceName === spaceName);
  return (
    <header className="relative mb-16 flex min-h-[64svh] flex-col justify-end pt-32 sm:min-h-[70svh] sm:pt-40 md:min-h-[56.25vw] md:pb-[3vw]">
      <div className="flex items-center gap-4">
        <span className="h-px w-10 bg-blue" />
        <span className="label !text-blue">
          Epoch {sector?.index ?? "··"} · {sector?.label ?? spaceName}
        </span>
      </div>
      <div
        className={`mt-8 grid gap-10 lg:grid-cols-12 lg:items-end ${
          legible
            ? "[text-shadow:0_1px_2px_rgba(0,0,0,0.9),0_4px_24px_rgba(0,0,0,0.75)]"
            : "[text-shadow:0_2px_28px_rgba(0,0,0,0.55)]"
        }`}
      >
        <div className="lg:col-span-9">
          <h1 className="font-display text-balance text-[38px] leading-[1.02] text-bone sm:text-[60px] lg:text-[80px]">
            {title}
          </h1>
          <p
            className={`mt-7 max-w-2xl ${
              subtitleClassName ??
              `text-[17px] leading-relaxed ${legible ? "font-medium text-bone/95" : "text-bone/80"}`
            }`}
          >
            {subtitle}
          </p>
        </div>
        <div className="font-mono-tech text-[10.5px] leading-6 tracking-[0.14em] text-dust uppercase lg:col-span-3 lg:text-right">
          {aside ?? (
            <>
              <div>Bearing {String(sector?.angleDeg ?? 0).padStart(3, "0")}°</div>
              <div>Orbit {sector?.ring ?? 0} of 3</div>
            </>
          )}
        </div>
      </div>
      {scrollCue}
      <div className="hairline mt-14" />
    </header>
  );
}
