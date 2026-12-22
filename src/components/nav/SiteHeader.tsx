"use client";

import React, { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { InfinityLogo } from "@/components/ui/InfinityLogo";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { AuthModal } from "@/components/auth/AuthModal";
import { PRIMARY_NAV_IDS, SECTORS, sectorForPath } from "@/lib/navigation";
import { PROFILE } from "@/lib/profile";
import { asset } from "@/lib/asset";

/** Height of the menu row's middle, where the page behind it is sampled. */
const ROW_Y = 40;
const TITLING: CSSProperties = { fontFamily: "var(--font-titling), Georgia, serif", fontWeight: 600 };
/** Menu inks: champagne on the dark pages, deep bronze over a light section. */
const INK_DARK = { "--nav": "#F4E8CF", "--nav-soft": "rgba(244,232,207,0.74)", "--nav-hi": "#FFFFFF", "--nav-gold": "#E9BC72", "--nav-edge": "rgba(233,188,114,0.6)", "--nav-scrim": "4,4,6" };
const INK_LIGHT = { "--gold": "#8A5A12", "--nav": "#2A2013", "--nav-soft": "rgba(42,32,19,0.78)", "--nav-hi": "#000000", "--nav-gold": "#8A5A12", "--nav-edge": "rgba(138,90,18,0.6)", "--nav-scrim": "236,232,227" };

/** A menu label with its plain-word meaning in small type underneath. */
function NavText({ name, plain, active = false }: { name: React.ReactNode; plain: string; active?: boolean }) {
  return (
    <span className="flex flex-col items-center whitespace-nowrap">
      <span
        className={`text-[11px] leading-none tracking-[0.1em] uppercase transition-colors duration-300 min-[1400px]:text-[12.5px] min-[1400px]:tracking-[0.12em] ${
          active ? "text-[var(--nav-gold)]" : "text-[var(--nav)] group-hover:text-[var(--nav-hi)]"
        }`}
        style={TITLING}
      >
        {name}
      </span>
      {/* Plain-word sub-label (uncomment to show About, Skills, Projects, etc.)
      <span
        className={`mt-[7px] text-[10.5px] leading-none font-medium tracking-[0.08em] transition-colors duration-300 ${
          active ? "text-[var(--nav-gold)]" : "text-[var(--nav-soft)] group-hover:text-[var(--nav-gold)]"
        }`}
      >
        {plain}
      </span>
      */}
    </span>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, isAdmin, signOut } = useAuth();
  const { mode, toggle, ready } = useGraphics();
  const [scrolled, setScrolled] = useState(false);
  const [overLight, setOverLight] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const current = sectorForPath(pathname);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      setOverLight(
        Array.from(document.querySelectorAll(".theme-light")).some((el) => {
          const b = el.getBoundingClientRect();
          return b.top <= ROW_Y && b.bottom >= ROW_Y;
        }),
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // Close the chart on navigation and with Escape.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- route change closes the overlay
    setChartOpen(false);
  }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChartOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        setAuthOpen(true);
      }
    };
    const onOpenAuth = () => setAuthOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-auth-modal", onOpenAuth);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-auth-modal", onOpenAuth);
    };
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = chartOpen ? "hidden" : "";
  }, [chartOpen]);

  const ink = (overLight && !chartOpen ? INK_LIGHT : INK_DARK) as CSSProperties;
  const primary = SECTORS.filter((s) => PRIMARY_NAV_IDS.includes(s.id));

  return (
    <>
      {/* No box round the menu: the page only dims (and blurs, once scrolled)
          towards the top edge, with no visible border. */}
      <div
        aria-hidden="true"
        className="site-chrome pointer-events-none fixed inset-x-0 top-0 z-40 h-36"
        style={{
          ...ink,
          background:
            "linear-gradient(to bottom, rgba(var(--nav-scrim),0.88) 0%, rgba(var(--nav-scrim),0.76) 32%, rgba(var(--nav-scrim),0.45) 55%, rgba(var(--nav-scrim),0.16) 78%, rgba(var(--nav-scrim),0) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="site-chrome pointer-events-none fixed inset-x-0 top-0 z-40 h-28 transition-opacity duration-500"
        style={{
          opacity: scrolled ? 1 : 0,
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
          maskImage: "linear-gradient(to bottom, #000 55%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 55%, transparent 100%)",
        }}
      />
      <header className="site-chrome fixed inset-x-0 top-0 z-50 px-5 pt-3 sm:px-8 sm:pt-4" style={ink}>
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-5">
          <Link href="/" aria-label="Piyush Singh, home" title="Home" className="group flex h-11 items-center">
            <InfinityLogo size={52} className="transition-transform duration-500 group-hover:scale-110" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 xl:flex min-[1400px]:gap-7 min-[1600px]:gap-9">
            {primary.map((s) => {
              const active = current?.id === s.id;
              return (
                <Link key={s.id} href={s.href} aria-current={active ? "page" : undefined} className="group relative py-2">
                  <NavText name={s.spaceName} plain={s.label} active={active} />
                  <span
                    aria-hidden
                    className={`absolute inset-x-0 -bottom-0.5 h-px origin-center transition-transform duration-500 ${
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    }`}
                    style={{ background: "linear-gradient(90deg, transparent, var(--nav-gold), transparent)" }}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-5 sm:gap-6">
            {ready && (
              <button
                type="button"
                onClick={toggle}
                title="Switch between moving backgrounds and still images"
                className="group hidden py-2 md:block"
              >
                <NavText
                  name={
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${mode === "high" ? "bg-[var(--nav-gold)] shadow-[0_0_8px_var(--nav-gold)]" : "bg-[var(--nav-soft)]"}`}
                      />
                      {mode === "high" ? "Live" : "Lite"}
                    </span>
                  }
                  plain="Graphics"
                />
              </button>
            )}
            {isAdmin && (
              <Link href="/admin" className="group hidden py-2 md:block">
                <NavText name="Admin" plain="Panel" />
              </Link>
            )}
            <a href={asset(PROFILE.cv)} download className="group py-2">
              <NavText name="CV" plain="Download" />
            </a>
            <button
              type="button"
              onClick={() => setChartOpen((v) => !v)}
              aria-expanded={chartOpen}
              aria-controls="star-chart"
              className="flex h-10 items-center gap-2.5 rounded-full border border-[var(--nav-edge)] px-4 text-[11.5px] tracking-[0.14em] whitespace-nowrap text-[var(--nav)] uppercase transition-colors duration-300 hover:border-[var(--nav-gold)] hover:bg-[var(--nav-gold)] hover:text-[#120D05]"
              style={TITLING}
            >
              <span className="relative block h-[9px] w-3.5">
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-300 ${
                    chartOpen ? "top-1 rotate-45" : "top-0"
                  }`}
                />
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-300 ${
                    chartOpen ? "top-1 -rotate-45" : "top-2"
                  }`}
                />
              </span>
              {chartOpen ? "Close" : "Index"}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {chartOpen && (
          <StarChart
            onClose={() => setChartOpen(false)}
            currentId={current?.id ?? null}
            onSignIn={() => {
              setChartOpen(false);
              setAuthOpen(true);
            }}
            signedIn={!!user}
          />
        )}
      </AnimatePresence>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}

function StarChart({
  onClose,
  currentId,
  onSignIn,
  signedIn,
}: {
  onClose: () => void;
  currentId: string | null;
  onSignIn: () => void;
  signedIn: boolean;
}) {
  const [hover, setHover] = useState<string | null>(currentId);
  const focus = SECTORS.find((s) => s.id === hover) ?? null;
  const { mode, toggle } = useGraphics();

  return (
    <motion.div
      id="star-chart"
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-label="Site index"
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-void/[0.94] backdrop-blur-xl"
      initial={{ clipPath: "circle(0% at calc(100% - 60px) 32px)" }}
      animate={{ clipPath: "circle(150% at calc(100% - 60px) 32px)" }}
      exit={{ clipPath: "circle(0% at calc(100% - 60px) 32px)" }}
      transition={{ duration: 0.75, ease: [0.65, 0, 0.35, 1] }}
    >
      <div className="mx-auto grid min-h-full max-w-[1440px] gap-10 px-5 pt-28 pb-14 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="label mb-6">Star chart · all epochs</p>
          <ol className="border-t border-line">
            <li className="border-b border-line">
              <Link
                href="/"
                onClick={onClose}
                onMouseEnter={() => setHover(null)}
                className="group flex items-baseline gap-5 py-3 sm:py-4"
              >
                <span className="font-mono-tech w-7 text-[11px] text-dust">00</span>
                <span className="font-display text-[24px] text-bone transition-colors group-hover:text-blue sm:text-[37px]">
                  Origin
                </span>
              </Link>
            </li>
            {SECTORS.map((s, i) => (
              <motion.li
                key={s.id}
                className="border-b border-line"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18 + i * 0.035, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  href={s.href}
                  onClick={onClose}
                  onMouseEnter={() => setHover(s.id)}
                  onFocus={() => setHover(s.id)}
                  className="group flex items-baseline gap-5 py-3 sm:py-4"
                >
                  <span className="font-mono-tech w-7 text-[11px] text-dust">{s.index}</span>
                  <span
                    className={`font-display text-[24px] transition-colors sm:text-[37px] ${
                      currentId === s.id ? "text-gold" : "text-bone group-hover:text-blue"
                    }`}
                  >
                    {s.spaceName}
                  </span>
                  <span className="label ml-auto hidden !tracking-[0.2em] sm:inline">{s.label}</span>
                </Link>
              </motion.li>
            ))}
          </ol>
        </div>

        <aside className="flex flex-col justify-between gap-10 lg:col-span-4 lg:pt-12">
          <div className="min-h-[140px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={focus?.id ?? "origin"}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
              >
                <p className="label mb-3" style={{ color: focus?.color ?? "var(--gold)" }}>
                  {focus ? `Epoch ${focus.index}` : "Epoch 00"}
                </p>
                <p className="font-verse text-2xl text-bone">
                  {focus ? focus.description : "Where everything begins: the black hole at the centre."}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="space-y-4 border-t border-line pt-6">
            <button
              type="button"
              onClick={toggle}
              className="flex w-full items-center justify-between font-mono-tech text-[11px] tracking-[0.18em] text-sand uppercase hover:text-bone"
            >
              <span>Graphics</span>
              <span className="text-bone">{mode === "high" ? "Moving backgrounds" : "Still images"}</span>
            </button>
            {!signedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="flex w-full items-center justify-between font-mono-tech text-[11px] tracking-[0.18em] text-sand uppercase hover:text-bone"
              >
                <span>Account</span>
                <span className="text-bone">Sign in to comment</span>
              </button>
            )}
            <p className="font-mono-tech text-[11px] leading-relaxed text-dust">
              ECE · IIITDM Kurnool · 15.80° N, 78.04° E
            </p>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
