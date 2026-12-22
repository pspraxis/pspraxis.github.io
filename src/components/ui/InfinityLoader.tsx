"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { InfinityLogo } from "./InfinityLogo";

const WORDS = [
  "Accomplishing",
  "Actioning",
  "Actualizing",
  "Architecting",
  "Baking",
  "Beaming",
  "Beboppin'",
  "Befuddling",
  "Billowing",
  "Blanching",
  "Bloviating",
  "Boogieing",
  "Boondoggling",
  "Booping",
  "Bootstrapping",
  "Brewing",
  "Burrowing",
  "Calculating",
  "Canoodling",
  "Caramelizing",
  "Cascading",
  "Catapulting",
  "Cerebrating",
  "Channeling",
  "Channelling",
  "Choreographing",
  "Churning",
  "Clauding",
  "Coalescing",
  "Cogitating",
  "Combobulating",
  "Composing",
  "Computing",
  "Concocting",
  "Considering",
  "Contemplating",
  "Cooking",
  "Crafting",
  "Creating",
  "Crunching",
  "Crystallizing",
  "Cultivating",
  "Deciphering",
  "Deliberating",
  "Determining",
  "Dilly-dallying",
  "Discombobulating",
  "Doing",
  "Doodling",
  "Drizzling",
  "Ebbing",
  "Effecting",
  "Elucidating",
  "Embellishing",
  "Enchanting",
  "Envisioning",
  "Evaporating",
  "Fermenting",
  "Fiddle-faddling",
  "Finagling",
  "Flambeing",
  "Flibbertigibbeting",
  "Flowing",
  "Flummoxing",
  "Fluttering",
  "Forging",
  "Forming",
  "Frolicking",
  "Frosting",
  "Gallivanting",
  "Galloping",
  "Garnishing",
  "Generating",
  "Germinating",
  "Gitifying",
  "Grooving",
  "Gusting",
  "Harmonizing",
  "Hashing",
  "Hatching",
  "Herding",
  "Honking",
  "Hullaballooing",
  "Hyperspacing",
  "Ideating",
  "Imagining",
  "Improvising",
  "Incubating",
  "Inferring",
  "Infusing",
  "Ionizing",
  "Jitterbugging",
  "Julienning",
  "Kneading",
  "Leavening",
  "Levitating",
  "Lollygagging",
  "Manifesting",
  "Marinating",
  "Meandering",
  "Metamorphosing",
  "Misting",
  "Moonwalking",
  "Moseying",
  "Mulling",
  "Mustering",
  "Musing",
  "Nebulizing",
  "Nesting",
  "Newspapering",
  "Noodling",
  "Nucleating",
  "Orbiting",
  "Orchestrating",
  "Osmosing",
  "Perambulating",
  "Percolating",
  "Perusing",
  "Philosophising",
  "Photosynthesizing",
  "Pollinating",
  "Pondering",
  "Pontificating",
  "Pouncing",
  "Precipitating",
  "Prestidigitating",
  "Processing",
  "Proofing",
  "Propagating",
  "Puttering",
  "Puzzling",
  "Quantumizing",
  "Razzle-dazzling",
  "Razzmatazzing",
  "Recombobulating",
  "Reticulating",
  "Roosting",
  "Ruminating",
  "Sauteing",
  "Scampering",
  "Schlepping",
  "Scurrying",
  "Seasoning",
  "Shenaniganing",
  "Shimmying",
  "Simmering",
  "Skedaddling",
  "Sketching",
  "Slithering",
  "Smooshing",
  "Sock-hopping",
  "Spelunking",
  "Spinning",
  "Sprouting",
  "Stewing",
  "Sublimating",
  "Swirling",
  "Swooping",
  "Symbioting",
  "Synthesizing",
  "Tempering",
  "Thinking",
  "Thundering",
  "Tinkering",
  "Tomfoolering",
  "Topsy-turvying",
  "Transfiguring",
  "Transmuting",
  "Twisting",
  "Undulating",
  "Unfurling",
  "Unravelling",
  "Vibing",
  "Waddling",
  "Wandering",
  "Warping",
  "Whatchamacalliting",
  "Whirlpooling",
  "Whirring",
  "Whisking",
  "Wibbling",
  "Working",
  "Wrangling",
  "Zesting",
  "Zigzagging",
];

/** Each visit shows this many random words, evenly over the count, then the curtain lifts. */
const PICK = 22;
const COUNT_MS = 1900;
const MARK_MS = 800;

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Uneven, loader-like progress: quick starts, short stalls, a sure finish. */
function progressAt(t: number) {
  const x = Math.min(1, t);
  const stepped = x + 0.06 * Math.sin(x * Math.PI * 5) * (1 - x);
  return Math.max(0, Math.min(1, 1 - Math.pow(1 - stepped, 2.2)));
}

/** One rolling digit column, like an odometer. */
function Digit({ value }: { value: number }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden align-top">
      <span
        className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ transform: `translateY(${-value}em)` }}
      >
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className="block h-[1em] leading-none">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * One intro per browser session. A counter rolls from 000 to 100 in the
 * corner while a thin bar fills in the middle; at 100 the bar gives way to the
 * infinity mark drawing itself, then the black curtain lifts off the page.
 * A random handful of the "-ing" words flash under the bar as it loads.
 *
 * Showing and hiding are separate effects, so the timer that hides the intro
 * survives React's development double-run of effects. Clicking or pressing a
 * key skips it.
 */
export function InfinityLoader() {
  const [show, setShow] = useState(false);
  const [word, setWord] = useState("");
  const [pct, setPct] = useState(0);
  const decided = useRef(false);

  useEffect(() => {
    if (decided.current) return;
    decided.current = true;
    let seen = false;
    try {
      seen = sessionStorage.getItem("ps-intro") === "1";
      sessionStorage.setItem("ps-intro", "1");
    } catch {
      /* ignore */
    }
    if (!seen) setShow(true);
  }, []);

  useEffect(() => {
    if (!show) return;
    const list = shuffled(WORDS).slice(0, PICK);
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = (t - t0) / COUNT_MS;
      const p = progressAt(k);
      setPct(Math.round(p * 100));
      setWord(list[Math.min(list.length - 1, Math.floor(Math.min(1, k) * list.length))]);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const hide = window.setTimeout(() => setShow(false), COUNT_MS + MARK_MS + 250);
    const skip = () => setShow(false);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hide);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [show]);

  const done = pct >= 100;
  const digits = String(pct).padStart(3, "0").split("").map(Number);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          className="fixed inset-0 z-[80] bg-void"
          initial={{ clipPath: "inset(0% 0% 0% 0%)" }}
          exit={{ clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } }}
        >
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="relative flex h-[72px] w-[160px] items-center justify-center">
              <motion.span
                aria-hidden
                className="absolute left-0 top-1/2 block h-[3px] w-full -translate-y-1/2 bg-line"
                animate={{ opacity: done ? 0 : 1, scaleX: done ? 0.2 : 1 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="block h-full origin-left bg-bone" style={{ transform: `scaleX(${pct / 100})` }} />
              </motion.span>
              {done && (
                <span className="loader-mark">
                  <InfinityLogo size={120} animate photon={false} strokeWidth={1.6} />
                </span>
              )}
            </div>
            <p className="label mt-5 h-4 !tracking-[0.24em] !text-sand" aria-live="off">
              {word}
              {word && "…"}
            </p>
          </div>

          <p
            className="font-name absolute bottom-4 left-5 flex text-[22vw] leading-none text-bone sm:bottom-6 sm:left-8 sm:text-[13vw] lg:text-[160px]"
            aria-label={`${pct} percent`}
          >
            {digits.map((d, i) => (
              <Digit key={i} value={d} />
            ))}
          </p>
          <p className="label absolute right-5 bottom-6 hidden !text-dust sm:right-8 sm:bottom-8 sm:block">
            Click to skip
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
