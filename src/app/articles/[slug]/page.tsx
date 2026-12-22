import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllArticles, getArticleBySlug } from "@/lib/content";
import { ReadingProgressBar } from "@/components/articles/ReadingProgressBar";
import { CommunitySection } from "@/components/community/CommunitySection";
import { ArticleBody, headingId } from "@/components/articles/ArticleBody";
import { Emblem } from "@/components/articles/figures/Emblem";
import { articleNo, fmtDate } from "@/components/articles/format";
import { MONO, VOID, duoText, goldText, metalCard, silverText, softPill } from "@/components/research/optimus/theme";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllArticles().map((a) => ({ slug: a.meta.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);
  if (!article) return { title: "Article Not Found" };
  return { title: article.meta.title, description: article.meta.summary };
}

/** "## 1. Title" lines → contents rail; "**bold**" lines → key ideas when there are no sections. */
function outline(raw: string) {
  const sections = [...raw.matchAll(/^##\s+(.+)$/gm)].map((m) => {
    const text = m[1].trim();
    const n = text.match(/^(\d+)\.\s*(.*)$/);
    return { id: headingId(text), no: n ? n[1].padStart(2, "0") : "—", title: n ? n[2] : text };
  });
  const ideas = [...raw.replace(/\*\*\*([^*]+)\*/g, "**$1").matchAll(/\*\*([^*]+)\*\*/g)]
    .map((m) => m[1].trim().replace(/[.:]$/, ""))
    .filter((t) => t.split(" ").length > 2);
  return { sections, ideas };
}

export default async function ArticleDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = getAllArticles();
  const index = all.findIndex((a) => a.meta.slug === slug);
  if (index < 0) notFound();
  const { meta, content } = all[index];
  const no = articleNo(index);
  const companionIdx = meta.companion ? all.findIndex((a) => a.meta.slug === meta.companion) : -1;
  const nextIdx = all.length > 1 ? (index + 1) % all.length : -1;
  const next = nextIdx >= 0 && nextIdx !== index ? { m: all[nextIdx].meta, no: articleNo(nextIdx) } : null;
  const { sections, ideas } = outline(content);

  return (
    <div style={{ background: VOID }}>
      <ReadingProgressBar />

      {/* ── hero ── */}
      <header className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(45% 45% at 78% 38%, rgba(227,176,98,0.12), transparent 70%), radial-gradient(40% 35% at 0% 0%, rgba(201,206,214,0.07), transparent 70%)",
          }}
        />
        <div className="relative mx-auto grid max-w-[1440px] gap-10 px-5 pt-32 pb-16 sm:px-8 sm:pt-40 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pb-24">
          <div className="lg:col-span-7">
            <Link href="/articles" className="text-[11px] tracking-[0.22em] text-[#9EA4AD] uppercase transition hover:text-[#F4F3EF]" style={MONO}>
              ← Thought Nebula
            </Link>
            <div className="mt-12 flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-semibold tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
                {no}
              </span>
              {meta.series && (
                <span className="rounded-full px-3 py-1 text-[10.5px] tracking-[0.16em] uppercase" style={{ ...MONO, ...softPill }}>
                  {meta.series}
                </span>
              )}
            </div>
            <h1 className="font-display mt-6 text-balance text-[40px] leading-[0.98] sm:text-[62px] lg:text-[76px]" style={duoText}>
              {meta.title}
            </h1>
            {meta.subtitle && (
              <p className="mt-5 max-w-2xl text-[20px] leading-snug sm:text-[25px]" style={silverText}>
                {meta.subtitle}
              </p>
            )}
            <p className="mt-8 max-w-2xl text-[16.5px] leading-relaxed text-[#B7BCC4]">{meta.summary}</p>
            {companionIdx >= 0 && (
              <Link
                href={`/articles/${all[companionIdx].meta.slug}`}
                className="mt-6 inline-flex items-center gap-2 text-[13.5px] text-[#9EA4AD] transition hover:text-[#F4F3EF]"
              >
                A companion to <span style={goldText}>{articleNo(companionIdx)} · {all[companionIdx].meta.title}</span> →
              </Link>
            )}
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/8 pt-6">
              {[
                ["Published", fmtDate(meta.date)],
                ["Reading", meta.readingTime],
                ["Length", `${meta.words.toLocaleString("en-US")} words`],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-[10px] tracking-[0.24em] text-[#6C727B] uppercase" style={MONO}>
                    {k}
                  </p>
                  <p className="mt-1 text-[14px] text-[#E4E7EC]" style={MONO}>
                    {v}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative lg:col-span-5">
            <div className="relative mx-auto aspect-square w-full max-w-[460px]">
              <Emblem kind={meta.emblem} className="h-full w-full" />
            </div>
          </div>
        </div>
        <div className="h-px" style={{ background: "linear-gradient(90deg, transparent, rgba(227,176,98,0.5), rgba(232,236,240,0.4), transparent)" }} />
      </header>

      {/* ── body ── */}
      <article className="relative mx-auto grid max-w-[1440px] gap-10 px-5 pt-16 pb-10 sm:px-8 lg:grid-cols-12 lg:gap-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-28 rounded-[24px] p-6" style={metalCard("rgba(11,11,13,0.9)")}>
            <p className="text-[10.5px] tracking-[0.26em] uppercase" style={{ ...MONO, ...goldText }}>
              {sections.length ? "In this article" : "Key ideas"}
            </p>
            {sections.length ? (
              <ol className="mt-4 space-y-2.5">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="group flex gap-3 text-[13.5px] leading-snug text-[#9EA4AD] transition hover:text-[#F4F3EF]">
                      <span className="shrink-0 text-[11px] text-[#6C727B] group-hover:text-[#E3B062]" style={MONO}>
                        {s.no}
                      </span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <ul className="mt-4 space-y-3">
                {ideas.map((t) => (
                  <li key={t} className="border-l border-[#E3B062]/40 pl-3 text-[13.5px] leading-snug text-[#C9CED6]">
                    {t}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/8 pt-5">
              {meta.tags.map((t) => (
                <span key={t} className="rounded-full px-2.5 py-0.5 text-[10px] tracking-[0.12em] uppercase" style={{ ...MONO, ...softPill }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-7 lg:col-start-5">
          <div className="mx-auto max-w-[720px] [&>p:first-of-type]:first-letter:float-left [&>p:first-of-type]:first-letter:mt-2 [&>p:first-of-type]:first-letter:mr-3 [&>p:first-of-type]:first-letter:font-[family-name:var(--font-display)] [&>p:first-of-type]:first-letter:text-[68px] [&>p:first-of-type]:first-letter:leading-[0.8] [&>p:first-of-type]:first-letter:font-extrabold [&>p:first-of-type]:first-letter:text-[#E3B062]">
            <ArticleBody source={content} />
          </div>

          <div className="mx-auto mt-16 flex max-w-[720px] items-center gap-4">
            <span className="h-px flex-1" style={{ background: "linear-gradient(90deg, transparent, rgba(227,176,98,0.5))" }} />
            <span className="text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, ...goldText }}>
              ∞ · P.S
            </span>
            <span className="h-px flex-1" style={{ background: "linear-gradient(90deg, rgba(201,206,214,0.4), transparent)" }} />
          </div>

          {next && (
            <Link
              href={`/articles/${next.m.slug}`}
              className="group/next relative mx-auto mt-14 grid max-w-[720px] items-center gap-6 overflow-hidden rounded-[26px] p-6 sm:grid-cols-[120px_1fr] sm:p-7"
              style={metalCard("rgba(11,11,13,0.92)")}
            >
              <div className="mx-auto aspect-square w-[120px]">
                <Emblem kind={next.m.emblem} className="h-full w-full" />
              </div>
              <div>
                <p className="text-[10.5px] tracking-[0.26em] uppercase" style={{ ...MONO, ...goldText }}>
                  Continue reading · {next.no}
                </p>
                <p className="font-display mt-2 text-[26px] leading-[1.05]" style={duoText}>
                  {next.m.title}
                </p>
                {next.m.subtitle && <p className="mt-2 text-[14.5px] text-[#9EA4AD]">{next.m.subtitle}</p>}
                <p className="mt-3 text-[12px] tracking-[0.1em] text-[#E3B062] uppercase" style={MONO}>
                  Read <span className="inline-block transition-transform group-hover/next:translate-x-1">→</span>
                </p>
              </div>
            </Link>
          )}
        </div>
      </article>

      <div className="mx-auto max-w-[1440px] px-5 pb-24 sm:px-8">
        <div className="mx-auto max-w-[900px]">
          <CommunitySection contentType="article" slug={meta.slug} />
        </div>
      </div>
    </div>
  );
}
