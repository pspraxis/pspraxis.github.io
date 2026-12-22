import { getSupabaseClient } from "@/lib/supabase";

export interface ScoreRow {
  name: string;
  score: number;
  stage: number;
  created_at?: string;
  local?: boolean;
}

const LOCAL_KEY = "packet-run-scores";
const NAME_KEY = "packet-run-name";

export const cleanName = (s: string) =>
  s
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .slice(0, 16);

export function savedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function localScores(): ScoreRow[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]") as ScoreRow[];
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function localBest() {
  return localScores().reduce((m, r) => Math.max(m, r.score), 0);
}

/** Top scores: the shared board when Supabase is set up, else this browser's. */
export async function loadBoard(): Promise<{ rows: ScoreRow[]; shared: boolean }> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from("game_scores").select("name, score, stage, created_at").order("score", { ascending: false }).limit(10);
    if (!error && data) return { rows: data as ScoreRow[], shared: true };
  }
  return { rows: localScores().sort((a, b) => b.score - a.score).slice(0, 10), shared: false };
}

export async function submitScore(row: ScoreRow): Promise<boolean> {
  const name = cleanName(row.name) || "anon";
  try {
    localStorage.setItem(NAME_KEY, name);
    const all = [...localScores(), { ...row, name, local: true, created_at: new Date().toISOString() }]
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
  } catch {
    /* storage may be blocked */
  }
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb.from("game_scores").insert({ name, score: Math.round(row.score), stage: row.stage });
  return !error;
}
