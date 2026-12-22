"use client";

import { getSupabaseClient } from "@/lib/supabase";
import { PROFILE } from "@/lib/profile";

/**
 * Access requests for papers that are still under review.
 *
 * Flow: a visitor asks for access (name, email, designation, organisation,
 * reason) → the request is stored in Supabase `research_access_requests` and
 * Piyush gets an email → he approves it on /admin → the requester gets an
 * email with a personal access link (/research/<slug>/?access=<token>) → the
 * page checks the token with the `check_research_access` function.
 *
 * Email goes through EmailJS when its keys are set (fully automatic), else the
 * request notification goes through Formspree and the approval email opens as
 * a prefilled Gmail draft for one-click sending.
 *
 * The site and its repository are public, so the page itself is never part of
 * them: it lives in the private Supabase table `restricted_files` (see
 * supabase/optimus-02.sql), and the database hands out each file only after it
 * has checked the token. Piyush uploads the page once, on /admin.
 */

export const REQUEST_DESIGNATIONS = [
  "Student",
  "PhD scholar",
  "Professor / Faculty",
  "Researcher",
  "Industry engineer",
  "Recruiter / HR",
  "Reviewer / Editor",
  "Other",
] as const;

export interface AccessRequest {
  slug: string;
  title: string;
  name: string;
  email: string;
  designation: string;
  organisation: string;
  purpose: string;
}

export interface AccessRow {
  id: string;
  slug: string;
  title: string | null;
  name: string;
  email: string;
  designation: string;
  organisation: string;
  purpose: string | null;
  status: "pending" | "approved" | "rejected";
  token: string | null;
  created_at: string;
  decided_at: string | null;
}

const EMAILJS = {
  service: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID || "",
  key: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY || "",
  request: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_REQUEST || "",
  grant: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_GRANT || "",
};
const FORMSPREE = process.env.NEXT_PUBLIC_FORMSPREE_ENDPOINT || "";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const emailAutoGrant = Boolean(EMAILJS.service && EMAILJS.key && EMAILJS.grant);
const emailAutoRequest = Boolean(EMAILJS.service && EMAILJS.key && EMAILJS.request);
const formspreeOn = Boolean(FORMSPREE) && !FORMSPREE.includes("your-form-id");

async function emailjs(template: string, params: Record<string, string>) {
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ service_id: EMAILJS.service, template_id: template, user_id: EMAILJS.key, template_params: params }),
  });
  if (!res.ok) throw new Error(`EmailJS ${res.status}`);
}

export function accessLink(slug: string, token: string) {
  const origin = SITE || (typeof window !== "undefined" ? window.location.origin + BASE : "");
  return `${origin}/research/${slug}/?access=${encodeURIComponent(token)}`;
}

/** Store the request and tell Piyush. Returns where it went. */
export async function submitRequest(r: AccessRequest): Promise<{ stored: boolean; notified: boolean }> {
  let stored = false;
  let notified = false;
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from("research_access_requests").insert({
      slug: r.slug,
      title: r.title.slice(0, 300),
      name: r.name,
      email: r.email,
      designation: r.designation,
      organisation: r.organisation,
      purpose: r.purpose || null,
    });
    stored = !error;
  }
  const summary = `${r.name} (${r.designation}, ${r.organisation}) <${r.email}> asked for access to "${r.title}".${r.purpose ? `\n\nWhy: ${r.purpose}` : ""}\n\nApprove or reject it on /admin.`;
  try {
    if (emailAutoRequest) {
      await emailjs(EMAILJS.request, {
        to_email: PROFILE.email,
        paper: r.title,
        name: r.name,
        email: r.email,
        designation: r.designation,
        organisation: r.organisation,
        purpose: r.purpose || "—",
        message: summary,
      });
      notified = true;
    } else if (formspreeOn) {
      const res = await fetch(FORMSPREE, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _subject: `Access request: ${r.title}`, name: r.name, email: r.email, message: summary }),
      });
      notified = res.ok;
    }
  } catch {}
  try {
    localStorage.setItem(`research-request-${r.slug}`, JSON.stringify({ at: Date.now(), email: r.email }));
  } catch {}
  return { stored, notified };
}

export interface OpenPaper {
  token: string;
  files: string[];
}

/**
 * Asks the database which files of a paper this visitor may read. Returns null
 * without a valid token (the signed-in admin needs none); `files` is empty when
 * access is fine but the page has not been uploaded yet.
 */
export async function openPaper(slug: string): Promise<OpenPaper | null> {
  let token = "";
  try {
    const url = new URL(window.location.href);
    token = url.searchParams.get("access") || localStorage.getItem(`research-access-${slug}`) || "";
  } catch {}
  const sb = getSupabaseClient();
  if (!sb) return null;
  await sb.auth.getSession(); // restores the admin's sign-in before asking
  const { data: allowed, error } = await sb.rpc("can_read_restricted", { p_slug: slug, p_token: token });
  if (error) throw new Error(error.message);
  if (allowed !== true) {
    try {
      localStorage.removeItem(`research-access-${slug}`);
    } catch {}
    return null;
  }
  const { data } = await sb.rpc("list_restricted_files", { p_slug: slug, p_token: token });
  if (token) try {
    localStorage.setItem(`research-access-${slug}`, token);
    const url = new URL(window.location.href);
    if (url.searchParams.has("access")) {
      url.searchParams.delete("access");
      window.history.replaceState(null, "", url.toString());
    }
  } catch {}
  return { token, files: ((data ?? []) as { path: string }[]).map((f) => f.path) };
}

export async function readPaperFile(slug: string, token: string, path: string): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.rpc("get_restricted_file", { p_slug: slug, p_token: token, p_path: path });
  return error ? null : (data as string | null);
}

/** Admin: store a private page pack (the .json file made for the paper). */
export async function uploadPaperPack(file: File, onStep: (done: number, total: number) => void): Promise<string> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase is not configured.");
  const pack = JSON.parse(await file.text()) as { kind?: string; slug?: string; files?: Record<string, string> };
  if (pack.kind !== "restricted-paper" || !pack.slug || !pack.files?.["page.html"]) throw new Error("This is not a private paper file.");
  const slug = pack.slug;
  const names = Object.keys(pack.files);
  for (let i = 0; i < names.length; i++) {
    const { error } = await sb
      .from("restricted_files")
      .upsert({ slug, path: names[i], body: pack.files[names[i]], updated_at: new Date().toISOString() }, { onConflict: "slug,path" });
    if (error) throw new Error(`${names[i]}: ${error.message}`);
    onStep(i + 1, names.length);
  }
  // Drop files that an older version of the page had and this one does not.
  const { data } = await sb.from("restricted_files").select("path").eq("slug", slug);
  for (const row of (data ?? []) as { path: string }[]) {
    if (!pack.files[row.path]) await sb.from("restricted_files").delete().eq("slug", slug).eq("path", row.path);
  }
  return slug;
}

export function hasLocalGrant(slug: string) {
  try {
    return Boolean(localStorage.getItem(`research-access-${slug}`));
  } catch {
    return false;
  }
}

function newToken() {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Admin: approve a request. Emails the requester (EmailJS) or returns a Gmail draft link. */
export async function approve(row: AccessRow): Promise<{ ok: boolean; sent: boolean; draft?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, sent: false };
  const token = row.token || newToken();
  const { error } = await sb
    .from("research_access_requests")
    .update({ status: "approved", token, decided_at: new Date().toISOString() })
    .eq("id", row.id);
  if (error) return { ok: false, sent: false };
  const link = accessLink(row.slug, token);
  const title = row.title || row.slug;
  const subject = `Access granted: ${title}`;
  const body = `Hi ${row.name},\n\nThanks for your interest. You now have access to the full page of my paper "${title}", which is under review:\n\n${link}\n\nThe link is personal, please don't share it.\n\nBest,\nPiyush Singh`;
  if (emailAutoGrant) {
    try {
      await emailjs(EMAILJS.grant, { to_email: row.email, to_name: row.name, paper: title, link, message: body });
      return { ok: true, sent: true };
    } catch {}
  }
  const draft = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(row.email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { ok: true, sent: false, draft };
}

export async function reject(row: AccessRow) {
  const sb = getSupabaseClient();
  if (!sb) return false;
  const { error } = await sb
    .from("research_access_requests")
    .update({ status: "rejected", decided_at: new Date().toISOString() })
    .eq("id", row.id);
  return !error;
}
