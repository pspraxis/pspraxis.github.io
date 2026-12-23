"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/providers/AuthProvider";
import { asset } from "@/lib/asset";
import { REQUEST_DESIGNATIONS, submitRequest, openPaper } from "./access";
import { PrivatePaper } from "./PrivatePaper";
import { GOLD, MONO, duoText, goldButton, goldText, metalCard, silverButton, silverText, softPill } from "./theme";

const noop = () => () => {};

function Lock({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.3" />
    </svg>
  );
}

/** Opens Google's sign-in and comes back to the paper page. */
function GoogleButton({ slug, label = "Continue with Google" }: { slug: string; label?: string }) {
  const { signInWithGoogle } = useAuth();
  const [err, setErr] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => setErr((await signInWithGoogle(asset(`/research/${slug}/`))).error ?? "")}
        className="rounded-full px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] uppercase"
        style={{ ...MONO, ...goldButton }}
      >
        {label}
      </button>
      {err && <p className="w-full text-[13px] text-[#F0A08A]">{err}</p>}
    </>
  );
}

/** The request form: name, email, designation, organisation, reason. */
export function RequestForm({ slug, title, onDone }: { slug: string; title: string; onDone?: () => void }) {
  const [f, setF] = useState({ name: "", email: "", designation: "", organisation: "", purpose: "" });
  const [err, setErr] = useState("");
  const [state, setState] = useState<"form" | "sending" | "sent">("form");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr("Please write your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setErr("Please write a valid email address.");
    if (!f.designation) return setErr("Please pick your designation.");
    if (f.organisation.trim().length < 2) return setErr("Please write your organisation.");
    setErr("");
    setState("sending");
    const sent = await submitRequest({
      slug,
      title,
      name: f.name.trim().slice(0, 80),
      email: f.email.trim().slice(0, 120),
      designation: f.designation,
      organisation: f.organisation.trim().slice(0, 120),
      purpose: f.purpose.trim().slice(0, 600),
    });
    if (!sent.stored && !sent.notified) {
      setState("form");
      return setErr("The request could not be sent. Please try again in a minute, or write to Piyush by email.");
    }
    setState("sent");
    onDone?.();
  };

  if (state === "sent") {
    return (
      <div className="py-6 text-center">
        <p className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-[22px]" style={goldButton}>
          ✓
        </p>
        <p className="font-display mt-5 text-[26px]" style={duoText}>
          Request sent
        </p>
        <p className="mx-auto mt-3 max-w-sm text-[14px] leading-relaxed text-[#9EA4AD]">
          Piyush will review it. Once approved, you get an email, and you can open the page by signing in to Google as <span className="text-[#E4E7EC]">{f.email}</span>.
        </p>
      </div>
    );
  }

  const input = "mt-2 w-full rounded-2xl bg-black/40 px-4 py-3 text-[14.5px] text-[#F4F3EF] outline-none placeholder:text-[#4A4F57] focus-visible:outline-none";
  const ring = { boxShadow: "inset 0 0 0 1px rgba(201,206,214,0.15)" };
  const lab = "text-[10px] tracking-[0.24em] text-[#8E949D] uppercase";

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label>
          <span className={lab} style={MONO}>Full name</span>
          <input className={input} style={ring} value={f.name} onChange={set("name")} maxLength={80} placeholder="e.g. Ananya Rao" autoFocus />
        </label>
        <label>
          <span className={lab} style={MONO}>Your Google / Gmail address</span>
          <input className={input} style={ring} value={f.email} onChange={set("email")} type="email" maxLength={120} placeholder="you@gmail.com" />
        </label>
      </div>
      <fieldset>
        <legend className={lab} style={MONO}>Designation</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {REQUEST_DESIGNATIONS.map((d) => {
            const on = d === f.designation;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setF({ ...f, designation: d })}
                className="rounded-full px-3.5 py-2 text-[12.5px]"
                style={on ? { ...goldButton, boxShadow: "none" } : { ...softPill, color: "#C9CED6" }}
              >
                {d}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label>
        <span className={lab} style={MONO}>Organisation / university</span>
        <input className={input} style={ring} value={f.organisation} onChange={set("organisation")} maxLength={120} placeholder="e.g. IIT Mandi" />
      </label>
      <label>
        <span className={lab} style={MONO}>Why you&apos;d like access (optional)</span>
        <textarea className={`${input} min-h-[84px] resize-y`} style={ring} value={f.purpose} onChange={set("purpose")} maxLength={600} placeholder="A line or two helps." />
      </label>
      {err && <p className="text-[12.5px]" style={{ color: GOLD }}>{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state === "sending"} className="rounded-full px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] uppercase disabled:opacity-60" style={{ ...MONO, ...goldButton }}>
          {state === "sending" ? "Sending…" : "Request authorisation"}
        </button>
        <span className="text-[11.5px] text-[#6C727B]">Your details are only used to review this request.</span>
      </div>
    </form>
  );
}

function Shell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative max-h-[92vh] w-full max-w-[640px] overflow-y-auto rounded-[28px] p-7 sm:p-9"
      style={metalCard("rgba(10,10,12,0.97)")}
      data-lenis-prevent
    >
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full" style={{ background: "radial-gradient(circle, rgba(227,176,98,0.2), transparent 70%)" }} />
      <button type="button" onClick={onClose} aria-label="Close" className="absolute top-5 right-5 z-10 h-9 w-9 rounded-full text-[#C9CED6]" style={softPill}>
        ✕
      </button>
      {children}
    </motion.div>
  );
}

/** The "restricted" pop-up: notice first, then the request form. */
export function RestrictedDialog({ open, onClose, slug, title }: { open: boolean; onClose: () => void; slug: string; title: string }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [stage, setStage] = useState<"notice" | "form">("notice");

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence onExitComplete={() => setStage("notice")}>
      {open && (
        <motion.div key="ov" className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={onClose} />
          <Shell onClose={onClose}>
            <p className="flex items-center gap-2 text-[10.5px] tracking-[0.3em] uppercase" style={{ ...MONO, color: GOLD }}>
              <Lock className="h-4 w-4" /> Restricted · under review
            </p>
            <h3 className="font-display mt-4 pr-10 text-[24px] leading-[1.1] sm:text-[28px]" style={duoText}>
              {title}
            </h3>
            {stage === "notice" ? (
              <>
                <p className="mt-4 text-[14.5px] leading-relaxed text-[#B7BCC4]">
                  This work is under peer review, so its full page (algorithm, architecture, results and die images) is open only to authorised readers
                  for now.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <GoogleButton slug={slug} />
                  <button type="button" onClick={() => setStage("form")} className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }}>
                    Get authorisation
                  </button>
                  <button type="button" onClick={onClose} className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }}>
                    Not now
                  </button>
                </div>
                <p className="mt-5 text-[12px] leading-relaxed text-[#6C727B]">Already approved? Continue with the Google account that was approved. New here? Get authorisation first.</p>
              </>
            ) : (
              <div className="mt-6">
                <RequestForm slug={slug} title={title} />
              </div>
            )}
          </Shell>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Wraps the clickable title/abstract of a restricted entry on the list: opens
 * the page when signed in (it checks the account), else the restricted pop-up.
 */
export function RestrictedLink({ slug, title, href, className, children }: { slug: string; title: string; href: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  return (
    <>
      <Link
        href={href}
        className={className}
        onClick={(e) => {
          if (user) return; // the page itself checks the account
          e.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </Link>
      <RestrictedDialog open={open} onClose={() => setOpen(false)} slug={slug} title={title} />
    </>
  );
}

/** Small lock badge for restricted entries. */
export function RestrictedBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] tracking-[0.2em] uppercase" style={{ ...MONO, ...softPill, color: "#D8DDE4" }}>
      <Lock className="h-3.5 w-3.5" /> Restricted
    </span>
  );
}

/**
 * Detail page of a paper under review. The page is not part of this site: once
 * the database accepts the visitor's Google account it is fetched and shown in a sealed
 * frame. Everyone else gets the restricted screen with the request form.
 */
export function AccessGate({ slug, title }: { slug: string; title: string }) {
  const { user, loading, signOut } = useAuth();
  const [state, setState] = useState<"checking" | "locked" | "missing" | "error" | string[]>("checking");
  const userId = user?.id;

  useEffect(() => {
    if (loading) return;
    let alive = true;
    openPaper(slug)
      .then((files) => alive && setState(!files ? "locked" : files.includes("page.html") ? files : "missing"))
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [slug, userId, loading]);

  if (typeof state === "object") return <PrivatePaper slug={slug} title={title} files={state} />;

  return (
    <div className="relative flex min-h-[100svh] items-center justify-center px-4 pt-28 pb-16" style={{ background: "#050506" }}>
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(50% 40% at 50% 20%, rgba(227,176,98,0.12), transparent 70%)" }} />
      {state !== "locked" ? (
        <p className="max-w-md text-center text-[11px] leading-relaxed tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
          {state === "checking" ? "Checking access…" : state === "missing" ? "Your access is fine. The page is being prepared, please come back soon." : "Could not check your access. Please reload in a minute."}
        </p>
      ) : (
        <div className="relative w-full max-w-[680px] rounded-[30px] p-7 sm:p-10" style={metalCard("rgba(10,10,12,0.92)")}>
          <p className="flex items-center gap-2 text-[10.5px] tracking-[0.3em] uppercase" style={{ ...MONO, color: GOLD }}>
            <Lock className="h-4 w-4" /> Restricted · under review
          </p>
          <h1 className="font-display mt-4 text-[28px] leading-[1.06] sm:text-[38px]" style={duoText}>
            {title}
          </h1>
          <p className="mt-4 text-[14.5px] leading-relaxed text-[#B7BCC4]">
            This paper is under peer review, so this page is open only to authorised readers.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <GoogleButton slug={slug} label={user ? "Use another Google account" : undefined} />
            {user && (
              <button type="button" onClick={signOut} className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }}>
                Sign out
              </button>
            )}
          </div>
          <p className="mt-4 text-[13px] leading-relaxed" style={silverText}>
            {user
              ? `You are signed in as ${user.email}, which has no access to this page. If a different Google address was approved, switch to it. If you signed in with a password, use Google instead.`
              : "Already approved? Continue with the Google account that was approved."}
          </p>
          <p className="mt-8 text-[14.5px] leading-relaxed text-[#B7BCC4]">
            No access yet? Ask below with your Google address. Piyush will email you once it is approved.
          </p>
          <div className="mt-8">
            <RequestForm slug={slug} title={title} />
          </div>
        </div>
      )}
    </div>
  );
}
