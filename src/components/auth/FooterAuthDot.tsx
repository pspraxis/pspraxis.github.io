"use client";

import React from "react";

export function FooterAuthDot() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("open-auth-modal"))}
      aria-label="Admin sign in"
      title="Sign in (Ctrl + Shift + L)"
      className="inline-block h-1.5 w-1.5 rounded-full bg-dust/50 transition hover:bg-gold focus:outline-none"
    />
  );
}
