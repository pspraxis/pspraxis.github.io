"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { CertificateMeta } from "@/lib/content";
import { asset } from "@/lib/asset";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-07-10" -> "10 Jul 2026"; "2026" stays "2026". */
function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  if (!m) return String(y || iso);
  return d ? `${d} ${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`;
}

/** An engraved seal: issuer set on a circular path around a small star. */
function Seal({ text, id }: { text: string; id: string }) {
  const label = `${text.toUpperCase()} · ${text.toUpperCase()} · `;
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24 shrink-0 transition-transform duration-[2000ms] ease-out group-hover:rotate-[60deg]" aria-hidden>
      <defs>
        <path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(227,176,98,0.45)" />
      <circle cx="60" cy="60" r="33" fill="none" stroke="rgba(227,176,98,0.3)" />
      <text fontSize="8.2" letterSpacing="2.2" fill="#C9A86E" fontFamily="var(--font-plex-mono), monospace">
        <textPath href={`#${id}`}>{label.slice(0, 64)}</textPath>
      </text>
      <path d="M60 44 L63.5 56.5 L76 60 L63.5 63.5 L60 76 L56.5 63.5 L44 60 L56.5 56.5 Z" fill="#E3B062" />
    </svg>
  );
}

export function CertificatesGrid({ certificates }: { certificates: CertificateMeta[] }) {
  const [selected, setSelected] = useState<CertificateMeta | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="grid gap-px bg-line md:grid-cols-2">
        {certificates.map((cert) => (
          <button
            key={cert.slug}
            type="button"
            onClick={() => setSelected(cert)}
            className="group flex flex-col bg-void p-8 text-left transition-colors hover:bg-ink sm:p-10"
          >
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="label !text-gold/80">{cert.category}</p>
                <p className="mt-2 font-mono-tech text-[12px] text-dust">{fmtDate(cert.date)}</p>
              </div>
              <Seal text={cert.issuer || cert.category} id={`seal-${cert.slug}`} />
            </div>
            {cert.image && (
              <div className="mt-6 overflow-hidden rounded-[14px] border border-line bg-[#0b0b0d] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={asset(cert.image)}
                  alt=""
                  loading="lazy"
                  className="aspect-[1.414] w-full rounded-[10px] object-contain transition-transform duration-700 group-hover:scale-[1.02]"
                />
              </div>
            )}
            <h2 className="font-display mt-6 text-[26px] leading-[1.05] text-bone transition-colors duration-500 group-hover:text-blue-soft sm:text-[32px]">
              {cert.title}
            </h2>
            <p className="mt-2 text-[14px] text-sand">{cert.issuer}</p>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-sand/90">{cert.summary}</p>
            <span className="label mt-auto pt-8 !text-sand">View certificate →</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-[65] flex items-center justify-center bg-void/88 p-5 pt-24 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="plate ticks relative max-h-[calc(100svh-7.5rem)] w-full max-w-4xl overflow-y-auto p-6 sm:p-10"
            >
              <button type="button" onClick={() => setSelected(null)} className="label absolute top-5 right-5 !text-sand hover:!text-bone">
                Close ×
              </button>
              {selected.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset(selected.image)} alt={selected.title} className="mt-8 mb-8 max-h-[62svh] w-full rounded-[12px] border border-line bg-[#0b0b0d] object-contain" />
              )}
              <p className="label !text-gold/80">
                {selected.issuer} · {fmtDate(selected.date)}
              </p>
              <h3 className="font-display mt-4 text-[29px] leading-[1.05] text-bone">{selected.title}</h3>
              <p className="mt-4 text-[15.5px] leading-relaxed text-sand">{selected.summary}</p>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
                {selected.credentialId && <span className="font-mono-tech text-[12px] text-dust">ID {selected.credentialId}</span>}
                <div className="flex flex-wrap gap-3">
                  {selected.image && (
                    <a href={asset(selected.image)} target="_blank" rel="noreferrer" className="btn">
                      Full size ↗
                    </a>
                  )}
                  {selected.link && (
                    <Link href={selected.link} className="btn btn-solid">
                      {selected.linkLabel || "Related page"} →
                    </Link>
                  )}
                </div>
                {selected.verifyUrl && (
                  <a href={selected.verifyUrl} target="_blank" rel="noreferrer" className="btn btn-solid">
                    Verify ↗
                  </a>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
