"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { ArticleMeta } from "@/lib/content";
import { Emblem } from "./figures/Emblem";
import { articleNo, fmtDate } from "./format";
import { MONO, duoText, goldButton, goldText, metalCard, silverText, softPill } from "@/components/research/optimus/theme";

export function ArticlesFilterList({ articles }: { articles: ArticleMeta[] }) {
  const [selectedTag, setSelectedTag] = useState<string>("All");

  const allTags = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => a.tags.forEach((t) => set.add(t)));
    return ["All", ...Array.from(set)];
  }, [articles]);

  const numbered = articles.map((a, i) => ({ a, no: articleNo(i) }));
  const filtered = selectedTag === "All" ? numbered : numbered.filter(({ a }) => a.tags.includes(selectedTag));
  const bySlug = new Map(numbered.map(({ a, no }) => [a.slug, { a, no }]));

  return (
    <div>
      <div className="mb-12 inline-flex max-w-full flex-wrap gap-1 rounded-full p-1.5" style={softPill}>
        {allTags.map((tag) => {
          const on = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className="rounded-full px-4 py-2 text-[10.5px] tracking-[0.18em] uppercase transition"
              style={{ ...MONO, ...(on ? goldButton : { color: "#9EA4AD" }) }}
            >
              {tag === "All" ? "Everything" : tag}
            </button>
          );
        })}
      </div>

      <ol className="flex flex-col gap-8">
        <AnimatePresence initial={false}>
          {filtered.map(({ a: article, no }) => {
            const companion = article.companion ? bySlug.get(article.companion) : undefined;
            return (
              <motion.li
                key={article.slug}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  href={`/articles/${article.slug}`}
                  className="group/art relative grid gap-8 overflow-hidden rounded-[30px] p-6 sm:p-9 lg:grid-cols-12 lg:gap-12"
                  style={metalCard("rgba(10,10,12,0.9)")}
                >
                  <div
                    className="pointer-events-none absolute -top-40 -right-24 h-96 w-96 rounded-full opacity-70 transition-opacity duration-700 group-hover/art:opacity-100"
                    style={{ background: "radial-gradient(circle, rgba(227,176,98,0.10), transparent 70%)" }}
                  />
                  <div className="relative lg:col-span-4">
                    <div
                      className="relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-[24px]"
                      style={{ background: "radial-gradient(120% 90% at 50% 40%, #121216, #060607 70%)", border: "1px solid rgba(255,255,255,0.06)" }}
                    >
                      <Emblem kind={article.emblem} className="absolute inset-0 h-full w-full transition-transform duration-[1400ms] group-hover/art:scale-[1.04]" />
                    </div>
                  </div>
                  <div className="relative flex flex-col lg:col-span-8">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[12px] font-semibold tracking-[0.28em] uppercase" style={{ ...MONO, ...goldText }}>
                        {no}
                      </span>
                      {article.series && (
                        <span className="rounded-full px-3 py-1 text-[10.5px] tracking-[0.16em] uppercase" style={{ ...MONO, ...softPill }}>
                          {article.series}
                        </span>
                      )}
                    </div>
                    <h2
                      className="font-display mt-5 text-[32px] leading-[1.02] transition-[background-position] duration-[1400ms] group-hover/art:[background-position:100%_0] sm:text-[48px]"
                      style={duoText}
                    >
                      {article.title}
                    </h2>
                    {article.subtitle && (
                      <p className="mt-3 text-[18px] leading-snug sm:text-[21px]" style={silverText}>
                        {article.subtitle}
                      </p>
                    )}
                    <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-[#B7BCC4]">{article.summary}</p>
                    {companion && (
                      <p className="mt-4 text-[13px] text-[#8A9099]">
                        A companion to <span style={goldText}>{companion.no} · {companion.a.title}</span>
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-4 pt-8">
                      <span
                        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[11px] font-semibold tracking-[0.18em] uppercase transition-[background-position] duration-700 group-hover/art:[background-position:100%_0]"
                        style={{ ...MONO, ...goldButton }}
                      >
                        Read the article <span className="transition-transform duration-500 group-hover/art:translate-x-1">→</span>
                      </span>
                      <span className="text-[11.5px] tracking-[0.08em] text-[#8A9099]" style={MONO}>
                        {fmtDate(article.date)} · {article.readingTime} · {article.words.toLocaleString("en-US")} words
                      </span>
                    </div>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {article.tags.map((t) => (
                        <li key={t} className="rounded-full px-3 py-1 text-[10.5px] tracking-[0.12em] uppercase" style={{ ...MONO, ...softPill }}>
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Link>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}
