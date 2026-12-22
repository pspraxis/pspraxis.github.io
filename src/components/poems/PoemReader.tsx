import React, { type CSSProperties } from "react";
import { VERSE_FONT } from "./fonts";

/** The poem's lines exactly as written, one per row; blank lines are stanza breaks. */
export function PoemReader({
  lines,
  fontStyle = VERSE_FONT,
  className = "",
}: {
  lines: string[];
  fontStyle?: CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={`space-y-1.5 text-[19px] leading-[1.85] text-bone sm:text-[22px] ${className}`}
      style={fontStyle}
    >
      {lines.map((line, index) =>
        line.trim() === "" ? <div key={index} className="h-8" aria-hidden="true" /> : <p key={index}>{line}</p>,
      )}
    </div>
  );
}
