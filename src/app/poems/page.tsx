import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { getAllPoems } from "@/lib/content";
import { PoemIsland } from "@/components/poems/island/PoemIsland";
import { TITLE_FONT, VERSE_FONT } from "@/components/poems/fonts";

export const metadata: Metadata = {
  title: "Stardust",
  description: "Poems by Piyush Singh, written between lab sessions, on spacetime and starlight.",
};

export default function StardustPage() {
  const poems = getAllPoems();
  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <SectionHeader
          spaceName="Stardust"
          title="Who am I?"
          subtitle="All This I did without You; this was my loss, All This I want to do With You; this will be My Gain...."
        />
      </div>

      <PoemIsland
        poems={poems.map(({ meta }) => ({
          slug: meta.slug,
          title: meta.title,
          subtitle: meta.subtitle,
          date: meta.date,
          theme: meta.theme,
          lines: meta.lines,
        }))}
      />

      <div className="mx-auto mt-24 max-w-[1440px] px-5 sm:px-8">
        <div className="grid gap-px bg-line md:grid-cols-2">
          {poems.map(({ meta }, i) => (
            <Reveal key={meta.slug} delay={(i % 2) * 0.08} className="bg-void">
              <Link href={`/poems/${meta.slug}`} className="group flex h-full flex-col p-8 sm:p-12">
                <p className="label !text-blue-soft">{String(i + 1).padStart(2, "0")}</p>
                <h2
                  className="font-display mt-6 text-[32px] leading-[1.15] text-bone transition-colors duration-500 group-hover:text-blue-soft sm:text-[43px]"
                  style={TITLE_FONT}
                >
                  {meta.title}
                </h2>
                <blockquote className="mt-10 border-l border-line-strong pl-5 text-[16px] leading-relaxed text-sand" style={VERSE_FONT}>
                  {meta.lines
                    .filter((l) => l.trim())
                    .slice(0, 2)
                    .map((l, k) => (
                      <p key={k}>{l}</p>
                    ))}
                </blockquote>
                <span className="label mt-auto pt-10 !text-sand transition-transform duration-500 group-hover:translate-x-1">
                  Read the poem →
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </>
  );
}
