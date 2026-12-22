import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllResearch } from "@/lib/content";
import { RcaPaper } from "@/components/research/rca/RcaPaper";
import { AccessGate } from "@/components/research/optimus/Restricted";

export const dynamicParams = false;

/** Papers that have their own page (frontmatter `detailPage: true`). */
const PAGES: Record<string, React.ComponentType<{ meta: Parameters<typeof RcaPaper>[0]["meta"] }>> = {
  "isvlsi-2026-approximate-rca": RcaPaper,
};

function find(slug: string) {
  return getAllResearch().find((p) => p.meta.slug === slug && p.meta.detailPage && (PAGES[slug] || p.meta.restricted));
}

export function generateStaticParams() {
  return getAllResearch()
    .filter((p) => p.meta.detailPage && (PAGES[p.meta.slug] || p.meta.restricted))
    .map((p) => ({ slug: p.meta.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = find(slug);
  if (!p) return {};
  return {
    title: `${p.meta.title} · CANVAS Lab`,
    description: p.meta.abstract,
    ...(p.meta.restricted ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ResearchPaperPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = find(slug);
  if (!p) notFound();
  // Papers under review: the page itself is private and comes from Supabase.
  if (p.meta.restricted) return <AccessGate slug={slug} title={p.meta.title} />;
  const Page = PAGES[slug];
  return <Page meta={p.meta} />;
}
