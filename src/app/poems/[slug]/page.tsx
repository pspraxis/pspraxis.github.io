import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPoems, getPoemBySlug } from "@/lib/content";
import { PoemReader } from "@/components/poems/PoemReader";
import { PoemSky, type CustomPoemSlug } from "@/components/poems/PoemSky";
import { CommunitySection } from "@/components/community/CommunitySection";
import { TITLE_FONT, VERSE_FONT, LATIN_TITLE_FONT, LATIN_VERSE_FONT } from "@/components/poems/fonts";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPoems().map((p) => ({ slug: p.meta.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const poem = getPoemBySlug(slug);
  if (!poem) return { title: "Poem Not Found" };
  return {
    title: `${poem.meta.title} — Stardust`,
    description: "Poem by Piyush Singh",
  };
}

export default async function PoemDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const poem = getPoemBySlug(slug);
  if (!poem) notFound();

  const { meta } = poem;
  const isDevanagari = /[\u0900-\u097F]/.test(meta.title + meta.lines.join(""));
  const customSkies: readonly string[] = ["manas", "breathe-leaves-me", "mujhe-kya-milega"];
  const hasCustomSky = customSkies.includes(meta.slug);

  return (
    <>
      {hasCustomSky && <PoemSky slug={meta.slug as CustomPoemSlug} />}
      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8">
      <article className="mx-auto max-w-[760px] pt-32 text-center sm:pt-40">
        <Link href="/poems" className="label link-underline !text-sand hover:!text-bone">
          ← Stardust
        </Link>
        <h1
          className={`${isDevanagari ? "font-display" : "tracking-[0.01em]"} mt-14 text-[44px] leading-[1.15] text-bone sm:text-[68px]`}
          style={isDevanagari ? TITLE_FONT : LATIN_TITLE_FONT}
        >
          {meta.title}
        </h1>
        <div className="mx-auto my-14 flex items-center justify-center gap-3" aria-hidden>
          <span className="h-px w-16 bg-line-strong" />
          <span className="h-1 w-1 rotate-45 bg-gold" />
          <span className="h-px w-16 bg-line-strong" />
        </div>
        <PoemReader
          lines={meta.lines}
          fontStyle={isDevanagari ? VERSE_FONT : LATIN_VERSE_FONT}
          className={isDevanagari ? "" : "!text-[22px] sm:!text-[26px] !leading-[1.8] tracking-[0.01em]"}
        />
        <div className="mx-auto mt-16 h-px w-16 bg-line-strong" aria-hidden />
      </article>
      <div className="mx-auto max-w-[900px]">
        <CommunitySection contentType="poem" slug={meta.slug} />
      </div>
      </div>
    </>
  );
}
