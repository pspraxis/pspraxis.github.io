import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { Oscilloscope, FilmStrip, Rally, KnightFork } from "@/components/beyond/OrbitArt";

export const metadata: Metadata = {
  title: "Beyond Orbit",
  description: "Music, cinema, badminton, basketball, chess, mountains and poetry: what Piyush Singh does away from the lab bench.",
};

const ORBITS = [
  {
    key: "music",
    name: "Music",
    meta: "Scores · ambient · acoustic",
    art: <Oscilloscope />,
    text: "Soundtracks, synthwave and acoustic melodies fuel the late-night sessions, and remind me how wave mechanics turn mathematics into emotion. Every song is a sum of sines.",
  },
  {
    key: "cinema",
    name: "Cinema",
    meta: "24 fps · time, memory, resilience",
    art: <FilmStrip />,
    text: "I am drawn to films about time, memory and people who build their way out, from Interstellar to Iron Man. Good cinema is applied world-building.",
  },
  {
    key: "badminton",
    name: "Badminton",
    meta: "Reflex · court aerodynamics",
    art: <Rally />,
    text: "Nothing resets a tired brain faster than a fast rally on the campus court: split-second reaction, footwork, and a shuttle that obeys drag more than it obeys you.",
  },
  {
    key: "chess",
    name: "Chess",
    meta: "Forks · sacrifices · endgames",
    art: <KnightFork />,
    text: "Every position is a branching multiverse of candidate moves. I love tactical sacrifices and the knight forks that bend the board.",
  },
];

export default function BeyondOrbitPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Beyond Orbit"
        title="Zero Gravity"
        subtitle="Reason helps us survive the world; wonder and play are what make it worth inhabiting"
      />
      <div className="mb-8 flex items-center gap-3 border border-line bg-void px-4 py-3">
        <span className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_8px_var(--gold)]" />
        <span className="label !text-gold-soft">Things are coming soon</span>
      </div>
      <div className="grid gap-px bg-line md:grid-cols-2">
        {ORBITS.map((o, i) => (
          <Reveal key={o.key} delay={(i % 2) * 0.08} className="bg-void">
            <section className="flex h-full flex-col p-8 sm:p-12">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-[35px] leading-[1.02] text-bone sm:text-[46px]">{o.name}</h2>
                <span className="font-mono-tech text-[12px] text-dust">0{i + 1}</span>
              </div>
              <p className="label mt-3">{o.meta}</p>
              <div className="my-10 border-y border-line py-6">{o.art}</div>
              <p className="max-w-lg text-[16px] leading-relaxed text-sand">{o.text}</p>
            </section>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-16">
        <p className="label mb-5">Off screen</p>
        <ul className="flex flex-wrap gap-2">
          {["Chess", "Basketball", "Badminton", "Mountains · Himachal, Darcha, Baralacha La", "Poetry in English, Hindi & Urdu"].map((t) => (
            <li key={t} className="border border-line-strong px-3.5 py-2 text-[14px] text-sand">
              {t}
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}
