"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { asset } from "@/lib/asset";
import { getSupabaseClient } from "@/lib/supabase";
import { PROFILE } from "@/lib/profile";
import { GOLD, MONO, duoText, goldButton, goldText, metalCard, silverButton, silverText, softPill } from "./theme";

export const DESIGNATIONS = [
  "Student",
  "PhD scholar",
  "Professor / Faculty",
  "Researcher",
  "Industry engineer",
  "Recruiter / HR",
  "Other",
] as const;

const KEY = "paper-reader";

interface Reader {
  name: string;
  designation: string;
}

/** Log who opened the paper: Supabase `paper_reads` when configured, and a local list as a fallback. */
async function logRead(slug: string, r: Reader) {
  const row = { slug, name: r.name.slice(0, 80), designation: r.designation, at: new Date().toISOString() };
  try {
    const list = JSON.parse(localStorage.getItem(`${KEY}-log`) || "[]") as unknown[];
    list.push(row);
    localStorage.setItem(`${KEY}-log`, JSON.stringify(list.slice(-50)));
  } catch { }
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from("paper_reads").insert({ slug, reader_name: row.name, designation: row.designation });
  } catch { }
}

/**
 * "Easy access to the paper": asks the reader's name and designation once,
 * logs it, then opens the PDF in a full-screen reader on this page.
 */
export function PaperAccess({
  slug,
  title,
  pdf,
  label = "Easy access to the paper",
  className = "",
}: {
  slug: string;
  title: string;
  pdf?: string;
  label?: string;
  className?: string;
}) {
  const [stage, setStage] = useState<"closed" | "form" | "reader">("closed");
  const mounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );

  useEffect(() => {
    if (stage === "closed") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setStage("closed");
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [stage]);

  return (
    <>
      <button
        type="button"
        onClick={() => setStage("form")}
        className={`group relative inline-flex items-center gap-2.5 overflow-hidden rounded-full px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] uppercase transition-[background-position] duration-700 hover:[background-position:100%_0] ${className}`}
        style={{ ...MONO, ...goldButton }}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden>
          <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />
        </svg>
        {label}
      </button>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {stage !== "closed" && (
              <motion.div
                key="ov"
                className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setStage("closed")} />
                {stage === "form" ? (
                  <AccessForm slug={slug} title={title} onClose={() => setStage("closed")} onDone={() => setStage("reader")} />
                ) : (
                  <PdfReader src={pdf} title={title} onClose={() => setStage("closed")} />
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

function AccessForm({ slug, title, onClose, onDone }: { slug: string; title: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null") as Reader | null;
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from a returning visitor
        setName(saved.name);
        setDesignation(saved.designation);
      }
    } catch { }
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setErr("Please write your name.");
    if (!designation) return setErr("Please pick your designation.");
    setBusy(true);
    const r = { name: name.trim(), designation };
    try {
      localStorage.setItem(KEY, JSON.stringify(r));
    } catch { }
    await Promise.race([logRead(slug, r), new Promise((res) => setTimeout(res, 2500))]);
    onDone();
  };

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 30, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative w-full max-w-[520px] overflow-hidden rounded-[28px] p-7 sm:p-9"
      style={metalCard("rgba(10,10,12,0.96)")}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full" style={{ background: "radial-gradient(circle, rgba(227,176,98,0.22), transparent 70%)" }} />
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-5 right-5 h-9 w-9 rounded-full text-[#C9CED6]" style={softPill}>
        ✕
      </button>
      <p className="text-[10.5px] tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
        Easy access
      </p>
      <h3 className="font-display mt-3 pr-10 text-[26px] leading-[1.08]" style={duoText}>
        {title}
      </h3>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#9EA4AD]">Tell me who you are and the paper opens right here. One time only; it is remembered on this device.</p>

      <label className="mt-7 block">
        <span className="text-[10px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
          Your name
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          maxLength={80}
          placeholder="e.g. Arrehinus"
          className="mt-2 w-full rounded-2xl bg-black/40 px-4 py-3 text-[15px] text-[#F4F3EF] outline-none placeholder:text-[#4A4F57] focus:shadow-[0_0_0_1px_#E3B062]"
          style={{ boxShadow: "inset 0 0 0 1px rgba(201,206,214,0.15)" }}
        />
      </label>

      <fieldset className="mt-6">
        <legend className="text-[10px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
          Designation
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {DESIGNATIONS.map((d) => {
            const on = d === designation;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDesignation(d)}
                className="rounded-full px-3.5 py-2 text-[12.5px] transition-all"
                style={on ? { ...goldButton, boxShadow: "none" } : { ...softPill, color: "#C9CED6" }}
              >
                {d}
              </button>
            );
          })}
        </div>
      </fieldset>

      {err && <p className="mt-4 text-[12.5px]" style={{ color: GOLD }}>{err}</p>}

      <div className="mt-8 flex items-center gap-3">
        <button type="submit" disabled={busy} className="rounded-full px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] uppercase disabled:opacity-60" style={{ ...MONO, ...goldButton }}>
          {busy ? "Opening…" : "Submit & read"}
        </button>
        <button type="button" onClick={onClose} className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }}>
          Cancel
        </button>
      </div>
      <p className="mt-5 text-[11px] leading-relaxed text-[#6C727B]">Only your name and designation are kept, so the author can see who reads the paper.</p>
    </motion.form>
  );
}

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage>; destroy: () => void };
type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
};

/** A full-screen PDF reader built on pdf.js (served from /vendor/pdfjs). */
function PdfReader({ src, title, onClose }: { src?: string; title: string; onClose: () => void }) {
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">(src ? "loading" : "missing");
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const scroller = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!src) return;
    let alive = true;
    let loaded: PdfDoc | null = null;
    (async () => {
      try {
        const head = await fetch(asset(src), { method: "HEAD" });
        if (!head.ok) throw new Error("missing");
        const lib = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ asset("/vendor/pdfjs/pdf.min.mjs"));
        lib.GlobalWorkerOptions.workerSrc = asset("/vendor/pdfjs/pdf.worker.min.mjs");
        loaded = (await lib.getDocument({ url: asset(src) }).promise) as PdfDoc;
        if (!alive) return loaded.destroy();
        setDoc(loaded);
        setState("ready");
      } catch {
        if (alive) setState("missing");
      }
    })();
    return () => {
      alive = false;
      loaded?.destroy();
    };
  }, [src]);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const pages = Array.from(el.querySelectorAll<HTMLElement>("[data-page]"));
    const mid = el.scrollTop + el.clientHeight * 0.35;
    let cur = 1;
    for (const p of pages) if (p.offsetTop <= mid) cur = Number(p.dataset.page);
    setPage(cur);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex h-full max-h-[94vh] w-full max-w-[1100px] flex-col overflow-hidden rounded-[28px]"
      style={metalCard("rgba(8,8,10,0.97)")}
    >
      <header className="flex items-center gap-3 border-b border-white/5 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 truncate text-[13px]" style={silverText}>
          {title}
        </p>
        {state === "ready" && doc && (
          <div className="flex items-center gap-2 text-[11px] text-[#C9CED6]" style={MONO}>
            <span className="hidden sm:inline">
              {page} / {doc.numPages}
            </span>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="h-8 w-8 rounded-full" style={softPill} aria-label="Zoom out">
              −
            </button>
            <span className="w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)))} className="h-8 w-8 rounded-full" style={softPill} aria-label="Zoom in">
              +
            </button>
          </div>
        )}
        <button type="button" onClick={onClose} aria-label="Close the reader" className="h-9 w-9 rounded-full text-[#C9CED6]" style={softPill}>
          ✕
        </button>
      </header>
      <div ref={scroller} onScroll={onScroll} className="relative flex-1 overflow-auto bg-[#0b0b0d] px-2 py-6 sm:px-6" data-lenis-prevent>
        {state === "loading" && (
          <p className="mt-24 text-center text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
            Opening the paper…
          </p>
        )}
        {state === "missing" && (
          <div className="mx-auto mt-16 max-w-md text-center">
            <p className="font-display text-[24px]" style={duoText}>
              The PDF is on its way to this page.
            </p>
            <p className="mt-3 text-[14px] leading-relaxed text-[#9EA4AD]">
              Thanks, your name is noted. Until the paper is uploaded here, you can ask for a copy by email.
            </p>
            <a
              href={`mailto:${PROFILE.email}?subject=${encodeURIComponent(`Paper request: ${title}`)}`}
              className="mt-6 inline-flex rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase"
              style={{ ...MONO, ...silverButton }}
            >
              Email for a copy ✉
            </a>
          </div>
        )}
        {state === "ready" && doc && (
          <div className="mx-auto flex flex-col items-center gap-5">
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPageView key={i} doc={doc} n={i + 1} zoom={zoom} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function PdfPageView({ doc, n, zoom }: { doc: PdfDoc; n: number; zoom: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let alive = true;
    let task: { promise: Promise<void> } | null = null;
    (async () => {
      const p = await doc.getPage(n);
      const avail = Math.min(980, (wrap.current?.parentElement?.clientWidth ?? 900) - 8);
      const base = p.getViewport({ scale: 1 });
      const cssScale = (avail / base.width) * zoom;
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const vp = p.getViewport({ scale: cssScale * dpr });
      const cv = ref.current;
      if (!cv || !alive) return;
      cv.width = Math.floor(vp.width);
      cv.height = Math.floor(vp.height);
      setSize({ w: vp.width / dpr, h: vp.height / dpr });
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      task = p.render({ canvasContext: ctx, viewport: vp });
      await task.promise.catch(() => { });
    })();
    return () => {
      alive = false;
    };
  }, [doc, n, zoom]);

  return (
    <div ref={wrap} data-page={n} className="relative">
      <canvas
        ref={ref}
        className="block rounded-md bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
        style={size ? { width: size.w, height: size.h } : { width: 600, height: 776 }}
      />
      <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[10px] text-[#6C727B]" style={MONO}>
        {n}
      </span>
    </div>
  );
}
