"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { asset } from "@/lib/asset";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, Tag } from "../sajag/kit";
import { AirPath, WaterFilm } from "./Flow";
import { Logic, WaterLoop } from "./Loop";

/*
 * Mk IX · the water-curtain air purifier and cooler, a DRP hardware
 * prototype. Everything here follows the user's own description and abstract
 * and their two prototype photos. Temperatures and rates in the live models
 * are illustrative, not measurements.
 */

const PHOTOS = [
  { src: "/projects/air/prototype-front.jpg", cap: "Looking in through the grille: the fan, with the water chamber in front of it." },
  { src: "/projects/air/prototype-side.jpg", cap: "The Arduino and its wiring on the side of the rubber-sheet casing." },
];

function Glance() {
  const [i, setI] = useState(0);
  return (
    <div className={CARD}>
      <CardHead n="01" kicker="The machine" title="Hot, dusty air in. Cool, clean air out.">
        <Tag color={GOLD}>Prototype built · DRP</Tag>
      </CardHead>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <p className="text-[15px] leading-relaxed text-sand">
            A smart air purification and cooling system. It sucks in the surrounding air, washes and cools it with a thin stream of cold water falling from
            above, and blows it back out. It adjusts its suction to the room&apos;s temperature and air quality, and it drains and refills its own water when
            the water gets too dirty or too warm.
          </p>
          <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06]">
            {[
              ["1 chamber", "cleans and cools the air at once", ICE],
              ["0 paper filters", "water does the catching", BONE],
              ["Closed loop", "the same water reused until spent", ICE2],
              ["Auto drain", "Arduino + temperature sensor", GOLD],
            ].map(([v, k, c]) => (
              <div key={v} className="bg-[#07080c]/95 px-5 py-5">
                <p className="font-display text-[26px] leading-none" style={{ color: c }}>
                  {v}
                </p>
                <p className="mt-2 text-[13px] leading-snug text-sand">{k}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="relative aspect-[16/8] overflow-hidden rounded-[20px] border border-white/[0.07] bg-black">
            {PHOTOS.map((p, k) => (
              <motion.div key={p.src} className="absolute inset-0" initial={false} animate={{ opacity: i === k ? 1 : 0 }} transition={{ duration: 0.5 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(p.src)} alt={p.cap} className="h-full w-full object-cover" loading="lazy" />
              </motion.div>
            ))}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-5 pb-4 pt-10">
              <p className="text-[13px] text-bone">{PHOTOS[i].cap}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            {PHOTOS.map((p, k) => (
              <button
                key={p.src}
                type="button"
                onClick={() => setI(k)}
                aria-pressed={i === k}
                className={`relative h-16 w-28 overflow-hidden rounded-[10px] border transition-colors ${i === k ? "border-blue" : "border-white/10 opacity-60 hover:opacity-100"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(p.src)} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
            <p className="ml-auto self-end font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-dust">the real prototype</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const BUILD = [
  { k: "Chamber and fan", d: "A closed body with an inlet in front and a fan at the back, mounted to run in reverse so it pulls air through instead of pushing it in." },
  { k: "Shower and pump", d: "A pump lifts water from the sump to a shower at the top, which sprays it down at high speed and pressure as a film across the air path." },
  { k: "Water loop", d: "The curtain falls back into the sump, so the same water keeps circulating until it is spent." },
  { k: "Sensor and drain", d: "A temperature sensor on the loop water and an evacuation chamber that the Arduino opens on its own, then refills with cold water." },
  { k: "Rubber sheets", d: "The whole body is wrapped in rubber sheets that soak up the motor's vibration and sound." },
  { k: "Live demo", d: "Hot, dusty air blown at the front; cool, purified air out of the outlet. The professor liked both the concept and the prototype." },
];

function Build() {
  const [sel, setSel] = useState(5);
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="The build" title="From an idea to a machine you can stand in front of" />
      <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BUILD.map((b, i) => (
          <button
            key={b.k}
            type="button"
            onClick={() => setSel(i)}
            aria-pressed={sel === i}
            className={`rounded-[20px] border p-5 text-left transition-colors ${sel === i ? "border-blue/50 bg-blue/[0.06]" : "border-white/[0.07] bg-black/30 hover:border-white/20"}`}
          >
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em]" style={{ color: i === BUILD.length - 1 ? GOLD : ICE }}>
              {String(i + 1).padStart(2, "0")}
            </p>
            <p className="font-display mt-2 text-[21px] leading-tight text-bone">{b.k}</p>
            <p className={`mt-2 text-[13.5px] leading-relaxed ${sel === i ? "text-sand" : "text-dust"}`}>{b.d}</p>
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-4 rounded-[20px] border border-white/[0.07] bg-black/30 p-6 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-gold">In · at the demo</p>
          <p className="font-display mt-2 text-[26px] leading-tight text-bone">Hot, dusty air</p>
        </div>
        <div className="flex items-center gap-2 text-dust" aria-hidden>
          <span className="h-px w-10 bg-gradient-to-r from-[#E3B062] to-[#8FB3FF]" />
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em]">water curtain</span>
          <span className="h-px w-10 bg-[#8FB3FF]" />
        </div>
        <div className="md:text-right">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-blue">Out · at the outlet</p>
          <p className="font-display mt-2 text-[26px] leading-tight text-bone">Cold, purified air</p>
        </div>
      </div>
    </div>
  );
}

/** Visual section for the Mk IX air purifier and cooler. */
export function AirVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside the machine</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          How suction, a water curtain and a self-changing water loop clean and cool the air, with live models of each step and the real prototype. Click,
          slide and switch.
        </p>
      </div>
      <div className="space-y-4">
        <Glance />
        <AirPath />
        <WaterFilm />
        <WaterLoop />
        <Logic />
        <Build />
      </div>
    </section>
  );
}
