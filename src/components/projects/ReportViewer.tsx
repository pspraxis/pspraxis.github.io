"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { asset } from "@/lib/asset";

function DocIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
      <path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" />
      <path d="M14 3v5h5M8.5 13h7M8.5 16.5h5" />
    </svg>
  );
}

/**
 * A "Report" button that opens a PDF in a pop-up viewer (the browser's own PDF
 * reader inside an iframe). Esc, the backdrop or ✕ closes it.
 */
export function ReportViewer({
  src,
  title,
  variant = "btn",
}: {
  src: string;
  title: string;
  /** "btn" for the project page, "chip" for the compact icon-row label */
  variant?: "btn" | "chip";
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();
  const url = asset(src);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      {variant === "btn" ? (
        <button type="button" onClick={() => setOpen(true)} className="btn">
          <DocIcon /> Report
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Read the report"
          aria-label={`Read the ${title} report`}
          className="inline-flex h-9 items-center gap-1.5 border border-gold/50 px-2.5 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-gold transition-colors hover:border-gold hover:bg-gold hover:text-void"
        >
          <DocIcon className="h-[15px] w-[15px]" /> Report
        </button>
      )}

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-void/80 p-3 sm:p-8"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.25 }}
                onClick={() => setOpen(false)}
                role="dialog"
                aria-modal="true"
                aria-label={`${title} report`}
              >
                <motion.div
                  className="relative flex h-full max-h-[92vh] w-full max-w-[1000px] flex-col border border-line-strong bg-ink"
                  initial={{ opacity: 0, y: reduce ? 0 : 24, clipPath: reduce ? "inset(0 0 0 0)" : "inset(0 0 100% 0)" }}
                  animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
                  exit={{ opacity: 0, y: reduce ? 0 : 12 }}
                  transition={{ duration: reduce ? 0 : 0.4, ease: [0.2, 0.7, 0.2, 1] }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span aria-hidden className="pointer-events-none absolute -left-px -top-px h-4 w-4 border-l-2 border-t-2 border-blue" />
                  <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-4 w-4 border-r-2 border-t-2 border-blue" />
                  <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                    <DocIcon className="h-4 w-4 text-gold" />
                    <span className="min-w-0 flex-1 truncate font-mono-tech text-[12px] uppercase tracking-[0.14em] text-bone">
                      {title} · Report
                    </span>
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="hidden font-mono-tech text-[11px] uppercase tracking-[0.14em] text-sand transition-colors hover:text-blue sm:inline"
                    >
                      Open in new tab ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close report"
                      className="grid h-8 w-8 place-items-center border border-line-strong text-sand transition-colors hover:border-bone hover:text-bone"
                    >
                      ✕
                    </button>
                  </div>
                  <iframe src={`${url}#view=FitH`} title={`${title} report`} className="w-full flex-1 bg-white" />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
