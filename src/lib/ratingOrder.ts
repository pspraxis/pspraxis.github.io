"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";

/**
 * Line-up by star rating, for the Missions page and home Stage 08.
 *
 * Every mission keeps its build number (Mk N, fixed by frontmatter `order`).
 * Only the position in the line-up moves. The score is a weighted average:
 * each mission starts with PRIOR_VOTES imaginary votes at the site-wide mean,
 * so one 5-star vote can't jump ahead of many 4.5-star votes, and a mission
 * with no votes sits at the mean. Ties keep the order the owner chose.
 * Without Supabase, or before any vote, the order is exactly `order`.
 */

export type RatingScore = { avg: number; n: number };
export type RatingScores = Record<string, RatingScore>;

const PRIOR_VOTES = 5;
const CACHE_KEY = "ps-mission-ratings";
const CACHE_MS = 5 * 60 * 1000;
const PAGE = 1000;

let inflight: Promise<RatingScores> | null = null;

async function load(): Promise<RatingScores> {
  try {
    const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null") as { t: number; s: RatingScores } | null;
    if (hit && Date.now() - hit.t < CACHE_MS) return hit.s;
  } catch {
    /* no cache */
  }
  const supabase = getSupabaseClient();
  if (!supabase) return {};
  const sum: Record<string, { s: number; n: number }> = {};
  for (let page = 0; page < 20; page++) {
    const { data, error } = await supabase
      .from("ratings")
      .select("slug, stars")
      .eq("content_type", "project")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error || !data) break;
    for (const r of data as { slug: string; stars: number }[]) {
      const e = (sum[r.slug] ||= { s: 0, n: 0 });
      e.s += Number(r.stars);
      e.n += 1;
    }
    if (data.length < PAGE) break;
  }
  const scores: RatingScores = {};
  for (const [slug, e] of Object.entries(sum)) scores[slug] = { avg: e.s / e.n, n: e.n };
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), s: scores }));
  } catch {
    /* storage full or blocked */
  }
  return scores;
}

export function fetchMissionRatings(): Promise<RatingScores> {
  if (!inflight) inflight = load().catch(() => ({}));
  return inflight;
}

/** Forget the cached scores, e.g. right after someone rates a mission. */
export function invalidateMissionRatings() {
  inflight = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
}

export function rankByRating<T extends { slug: string; mk: number }>(list: T[], scores: RatingScores): T[] {
  const all = Object.values(scores);
  const votes = all.reduce((a, s) => a + s.n, 0);
  if (!votes) return list;
  const mean = all.reduce((a, s) => a + s.avg * s.n, 0) / votes;
  const score = (slug: string) => {
    const s = scores[slug];
    return s ? (PRIOR_VOTES * mean + s.avg * s.n) / (PRIOR_VOTES + s.n) : mean;
  };
  return [...list].sort((a, b) => score(b.slug) - score(a.slug) || a.mk - b.mk);
}

/** The list in rating order (owner's order until the scores arrive), plus the raw scores. */
export function useRatingOrder<T extends { slug: string; mk: number }>(list: T[]) {
  const [scores, setScores] = useState<RatingScores>({});
  useEffect(() => {
    let alive = true;
    fetchMissionRatings().then((s) => alive && setScores(s));
    return () => {
      alive = false;
    };
  }, []);
  return { ranked: rankByRating(list, scores), scores };
}
