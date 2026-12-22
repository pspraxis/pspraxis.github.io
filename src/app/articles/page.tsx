import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ArticlesFilterList } from "@/components/articles/ArticlesFilterList";
import { getAllArticles } from "@/lib/content";
import { MONO, VOID, silverText } from "@/components/research/optimus/theme";

export const metadata: Metadata = {
  title: "Thought Nebula",
  description:
    "Articles by Piyush Singh on zero, infinity, time and the shape of the universe: the Shunya Paradox and the Kaal Paradox.",
};

export default function ThoughtNebulaPage() {
  const articles = getAllArticles().map((a) => a.meta);

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <SectionHeader
          spaceName="Thought Nebula"
          title="The Shape of Time"
          subtitle="We are shaped less by what we know than by the questions we refuse to abandon."
        />
      </div>

      <section className="relative overflow-hidden pt-20 pb-28 sm:pt-28" style={{ background: VOID }}>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 28% at 12% 0%, rgba(227,176,98,0.12), transparent 70%), radial-gradient(45% 25% at 100% 40%, rgba(201,206,214,0.07), transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, rgba(227,176,98,0.6), rgba(232,236,240,0.5), transparent)" }}
        />
        <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8">
          <p className="mb-10 text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, ...silverText }}>
            Thought Nebula · {articles.length} {articles.length === 1 ? "article" : "articles"}
          </p>
          <ArticlesFilterList articles={articles} />
        </div>
      </section>
    </>
  );
}
