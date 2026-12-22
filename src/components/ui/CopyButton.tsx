"use client";

import React, { useState } from "react";

interface Props {
  text: string;
  label: string;
  /** Shown in the toast after copying */
  done?: string;
  className?: string;
}

/** One-click copy to clipboard with a small "Copied" toast. */
export function CopyButton({ text, label, done = "Copied", className = "btn" }: Props) {
  const [shown, setShown] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setShown(true);
    window.setTimeout(() => setShown(false), 1800);
  };

  return (
    <span className="relative inline-flex">
      <button type="button" onClick={copy} className={className}>
        {label}
      </button>
      <span
        role="status"
        aria-live="polite"
        className={`pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap border border-blue/40 bg-ink px-3 py-1.5 font-mono-tech text-[11px] tracking-[0.12em] text-blue-soft uppercase transition-all duration-300 ${
          shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        {shown ? done : ""}
      </span>
    </span>
  );
}
