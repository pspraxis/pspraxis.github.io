import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import readingTime from "reading-time";

const CONTENT_ROOT = path.join(process.cwd(), "content");

export interface ProjectMetric {
  label: string;
  value: number;
  unit?: string;
  baseline?: number;
}

export interface ProjectMeta {
  slug: string;
  title: string;
  category: string;
  status: string;
  date: string;
  summary: string;
  problem: string;
  approach: string;
  tags: string[];
  repoUrl?: string;
  demoUrl?: string;
  paperUrl?: string;
  diagram?: string;
  metrics?: ProjectMetric[];
  gallery?: { src: string; caption: string }[];
  featured?: boolean;
  /** Filter group on the Missions page */
  group: string;
  tier: "flagship" | "compact";
  /** Short monospace pills: the 3-second metric strip */
  specs: string[];
  order: number;
  /** Build number (Mk N): fixed by `order`, never by ratings. */
  mk: number;
  /** Link to the LinkedIn post about this project (icon on the Missions list) */
  linkedinUrl?: string;
  /** Results to list under "Achievements"; falls back to status + numeric specs */
  achievements?: string[];
  /** PDF report in public/, opened in a pop-up viewer */
  reportUrl?: string;
  /** Demo video (YouTube) */
  videoUrl?: string;
  /** The project's own website */
  siteUrl?: string;
  /** Film in public/ played whole in the page's opening instead of the live scene */
  heroVideo?: string;
}

export interface ArticleMeta {
  slug: string;
  title: string;
  date: string;
  summary: string;
  tags: string[];
  readingTime: string;
  kind?: "Article" | "Opinion";
  /** Second line under the title. */
  subtitle?: string;
  /** Small kicker above the title, e.g. the series name. */
  series?: string;
  /** List position (1 = Article 01). Entries without it follow, newest first. */
  order?: number;
  /** Slug of a related article shown as "A companion to …". */
  companion?: string;
  /** Hero emblem drawn on the list card and the article page. */
  emblem?: string;
  /** Word count of the body. */
  words: number;
}

export interface PoemMeta {
  slug: string;
  title: string;
  date: string;
  subtitle?: string;
  theme?: string;
  /** List position (1 = first lantern). */
  order?: number;
  lines: string[];
}

export interface MemoryMeta {
  slug: string;
  title: string;
  year: string;
  date: string;
  location: string;
  caption: string;
  image: string;
  objectPosition?: string;
}

export interface CertificateMeta {
  slug: string;
  title: string;
  issuer: string;
  date: string;
  credentialId?: string;
  verifyUrl?: string;
  category: string;
  summary: string;
  image?: string;
  /** Optional related page on this site, e.g. the paper. */
  link?: string;
  linkLabel?: string;
}

export interface TimelineMeta {
  slug: string;
  year: string;
  title: string;
  institution: string;
  phase: string;
  color: string;
  summary: string;
  highlights: string[];
  order: number;
}

export interface ResearchMeta {
  slug: string;
  title: string;
  status: "Published" | "In Review" | "Ongoing";
  venue: string;
  date: string;
  abstract: string;
  tags: string[];
  paperUrl?: string;
  repoUrl?: string;
  /** One-line distinction shown under the venue */
  note?: string;
  /** Short monospace pills: the 3-second metric strip */
  specs: string[];
  bibtex?: string;
  authors?: string;
  /** Show a "Request the paper" button (mails the author) while there is no public PDF */
  requestCopy?: boolean;
  /** Interactive figure rendered with the entry */
  demo?: "adder-slider" | "coset-toggle" | "spectrum-sensing";
  /** Under review: the page opens only for approved readers (access gate) */
  restricted?: boolean;
  /** Has its own page at /research/<slug> (title and abstract link to it) */
  detailPage?: boolean;
  /** PDF in public/ opened by "Easy access to the paper" */
  paperPdf?: string;
  order: number;
}

export interface ContentItem<T> {
  meta: T;
  content: string;
}

function readContentDir<T>(
  folder: string,
  mapMeta: (slug: string, data: Record<string, unknown>, raw: string) => T
): ContentItem<T>[] {
  const dirPath = path.join(CONTENT_ROOT, folder);
  if (!fs.existsSync(dirPath)) return [];

  const files = fs
    .readdirSync(dirPath)
    .filter(
      (f) =>
        (f.endsWith(".mdx") || f.endsWith(".md")) &&
        !f.startsWith("_")
    );

  return files.map((file) => {
    const slug = file.replace(/\.(mdx|md)$/, "");
    const rawFile = fs.readFileSync(path.join(dirPath, file), "utf8");
    const { data, content } = matter(rawFile);
    return {
      meta: mapMeta(slug, data as Record<string, unknown>, content),
      content,
    };
  });
}

export function getAllProjects(): ContentItem<ProjectMeta>[] {
  return readContentDir<ProjectMeta>("projects", (slug, d) => ({
    slug,
    title: String(d.title ?? slug),
    category: String(d.category ?? "Engineering"),
    status: String(d.status ?? "Active"),
    date: d.date ? String(d.date) : "",
    summary: String(d.summary ?? ""),
    problem: String(d.problem ?? ""),
    approach: String(d.approach ?? ""),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    repoUrl: d.repoUrl ? String(d.repoUrl) : undefined,
    demoUrl: d.demoUrl ? String(d.demoUrl) : undefined,
    paperUrl: d.paperUrl ? String(d.paperUrl) : undefined,
    diagram: d.diagram ? String(d.diagram) : undefined,
    metrics: Array.isArray(d.metrics) ? (d.metrics as ProjectMetric[]) : [],
    gallery: Array.isArray(d.gallery)
      ? (d.gallery as { src: string; caption: string }[])
      : [],
    featured: d.tier === "flagship" || Boolean(d.featured),
    group: String(d.group ?? "VLSI / ASIC"),
    tier: d.tier === "flagship" ? "flagship" : "compact",
    specs: Array.isArray(d.specs) ? d.specs.map(String) : [],
    order: Number(d.order ?? 99),
    mk: 0,
    linkedinUrl: d.linkedinUrl ? String(d.linkedinUrl) : undefined,
    achievements: Array.isArray(d.achievements) ? d.achievements.map(String) : undefined,
    reportUrl: d.reportUrl ? String(d.reportUrl) : undefined,
    videoUrl: d.videoUrl ? String(d.videoUrl) : undefined,
    siteUrl: d.siteUrl ? String(d.siteUrl) : undefined,
    heroVideo: d.heroVideo ? String(d.heroVideo) : undefined,
  }))
    .sort((a, b) => a.meta.order - b.meta.order)
    .map((it, i) => ({ ...it, meta: { ...it.meta, mk: i + 1 } }));
}

export function getProjectBySlug(slug: string) {
  return getAllProjects().find((p) => p.meta.slug === slug) ?? null;
}

export function getAllArticles(): ContentItem<ArticleMeta>[] {
  return readContentDir<ArticleMeta>("articles", (slug, d, raw) => ({
    slug,
    title: String(d.title ?? slug),
    date: String(d.date ?? "2026-01-01"),
    summary: String(d.summary ?? ""),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    readingTime: readingTime(raw).text,
    kind: d.kind === "Opinion" ? "Opinion" : "Article",
    subtitle: d.subtitle ? String(d.subtitle) : undefined,
    series: d.series ? String(d.series) : undefined,
    order: typeof d.order === "number" ? d.order : undefined,
    companion: d.companion ? String(d.companion) : undefined,
    emblem: d.emblem ? String(d.emblem) : undefined,
    words: readingTime(raw).words,
  })).sort(
    (a, b) =>
      (a.meta.order ?? Infinity) - (b.meta.order ?? Infinity) || b.meta.date.localeCompare(a.meta.date),
  );
}

export function getArticleBySlug(slug: string) {
  return getAllArticles().find((a) => a.meta.slug === slug) ?? null;
}

export function getAllPoems(): ContentItem<PoemMeta>[] {
  return readContentDir<PoemMeta>("poems", (slug, d, raw) => ({
    slug,
    title: String(d.title ?? slug),
    date: String(d.date ?? "2026-01-01"),
    subtitle: d.subtitle ? String(d.subtitle) : undefined,
    theme: d.theme ? String(d.theme) : undefined,
    order: typeof d.order === "number" ? d.order : undefined,
    lines: raw
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trimEnd()),
  })).sort(
    (a, b) =>
      (a.meta.order ?? Infinity) - (b.meta.order ?? Infinity) || b.meta.date.localeCompare(a.meta.date),
  );
}

export function getPoemBySlug(slug: string) {
  return getAllPoems().find((p) => p.meta.slug === slug) ?? null;
}

export function getAllMemories(): ContentItem<MemoryMeta>[] {
  return readContentDir<MemoryMeta>("memories", (slug, d) => ({
    slug,
    title: String(d.title ?? slug),
    year: String(d.year ?? "2026"),
    date: String(d.date ?? "2026-01-01"),
    location: String(d.location ?? "IIITDM Kurnool"),
    caption: String(d.caption ?? ""),
    image: String(d.image ?? "/images/placeholder-space.svg"),
    objectPosition: d.objectPosition ? String(d.objectPosition) : undefined,
  })).sort((a, b) => b.meta.date.localeCompare(a.meta.date));
}

export function getAllCertificates(): ContentItem<CertificateMeta>[] {
  return readContentDir<CertificateMeta>("certificates", (slug, d) => ({
    slug,
    title: String(d.title ?? slug),
    issuer: String(d.issuer ?? ""),
    date: String(d.date ?? "2026-01-01"),
    credentialId: d.credentialId ? String(d.credentialId) : undefined,
    verifyUrl: d.verifyUrl ? String(d.verifyUrl) : undefined,
    category: String(d.category ?? "Achievement"),
    summary: String(d.summary ?? ""),
    image: d.image ? String(d.image) : undefined,
    link: d.link ? String(d.link) : undefined,
    linkLabel: d.linkLabel ? String(d.linkLabel) : undefined,
  })).sort((a, b) => b.meta.date.localeCompare(a.meta.date));
}

export function getAllTimeline(): ContentItem<TimelineMeta>[] {
  return readContentDir<TimelineMeta>("timeline", (slug, d) => ({
    slug,
    year: String(d.year ?? "2026"),
    title: String(d.title ?? slug),
    institution: String(d.institution ?? ""),
    phase: String(d.phase ?? "Milestone"),
    color: String(d.color ?? "#E3B062"),
    summary: String(d.summary ?? ""),
    highlights: Array.isArray(d.highlights) ? d.highlights.map(String) : [],
    order: Number(d.order ?? 0),
  })).sort((a, b) => a.meta.order - b.meta.order);
}

export function getAllResearch(): ContentItem<ResearchMeta>[] {
  return readContentDir<ResearchMeta>("research", (slug, d) => ({
    slug,
    title: String(d.title ?? slug),
    status:
      d.status === "Published" || d.status === "In Review"
        ? d.status
        : "Ongoing",
    venue: String(d.venue ?? "IIITDM Kurnool Research"),
    date: String(d.date ?? "2026-01-01"),
    abstract: String(d.abstract ?? ""),
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    paperUrl: d.paperUrl ? String(d.paperUrl) : undefined,
    repoUrl: d.repoUrl ? String(d.repoUrl) : undefined,
    note: d.note ? String(d.note) : undefined,
    specs: Array.isArray(d.specs) ? d.specs.map(String) : [],
    bibtex: d.bibtex ? String(d.bibtex).trim() : undefined,
    authors: d.authors ? String(d.authors) : undefined,
    requestCopy: Boolean(d.requestCopy),
    demo: d.demo === "adder-slider" || d.demo === "coset-toggle" || d.demo === "spectrum-sensing" ? d.demo : undefined,
    restricted: Boolean(d.restricted),
    detailPage: Boolean(d.detailPage),
    paperPdf: d.paperPdf ? String(d.paperPdf) : undefined,
    order: Number(d.order ?? 99),
  })).sort((a, b) => a.meta.order - b.meta.order || b.meta.date.localeCompare(a.meta.date));
}

