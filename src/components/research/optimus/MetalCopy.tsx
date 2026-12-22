"use client";

import React, { useState } from "react";
import { MONO, silverButton } from "./theme";

/** Copy-to-clipboard in the silver Optimus style. */
export function MetalCopy({ text, label, done = "Copied" }: { text: string; label: string; done?: string }) {
  const [ok, setOk] = useState(false);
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
    setOk(true);
    window.setTimeout(() => setOk(false), 1800);
  };
  return (
    <button type="button" onClick={copy} className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase transition-opacity hover:opacity-90" style={{ ...MONO, ...silverButton }}>
      {ok ? `✓ ${done}` : label}
    </button>
  );
}
