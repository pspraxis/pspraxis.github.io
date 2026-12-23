"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield, Trash2, Check, Archive } from "lucide-react";
import { AuthModal } from "@/components/auth/AuthModal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useAuth } from "@/components/providers/AuthProvider";
import { approve, reject, emailAutoGrant, uploadPaperPack, type AccessRow } from "@/components/research/optimus/access";
import {
  getSupabaseClient,
  type CommentRecord,
  type ContributionRecord,
} from "@/lib/supabase";

interface PaperRead {
  id: number;
  slug: string;
  reader_name: string;
  designation: string;
  created_at: string;
}

export default function AdminPage() {
  const { user, isAdmin, configured, loading } = useAuth();
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [reads, setReads] = useState<PaperRead[]>([]);
  const [requests, setRequests] = useState<AccessRow[]>([]);
  const [note, setNote] = useState("");
  const [packNote, setPackNote] = useState("");
  const [signIn, setSignIn] = useState(false);

  const loadAll = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !isAdmin) return;
    const [{ data: cData }, { data: pData }, { data: rData }, { data: aData }] = await Promise.all([
      supabase
        .from("comments")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("contributions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("paper_reads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("research_access_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    const { data: admin } = await supabase.rpc("is_admin");
    if (admin !== true) setNote("The database does not see you as admin. Sign out, then sign in with Continue with Google.");
    if (aData) setRequests(aData as AccessRow[]);
    if (rData) setReads(rData as PaperRead[]);
    if (cData) setComments(cData as CommentRecord[]);
    if (pData) setContributions(pData as ContributionRecord[]);
  }, [isAdmin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadAll();
  }, [loadAll]);

  const decide = async (row: AccessRow, ok: boolean) => {
    if (!ok) {
      await reject(row);
      setNote(`Rejected ${row.name}.`);
    } else {
      const r = await approve(row);
      if (!r.ok) setNote("Could not approve: check that you are signed in as admin.");
      else if (r.sent) setNote(`Approved ${row.name}: the access email was sent to ${row.email}.`);
      else {
        setNote(`Approved ${row.name}. ${row.email} can now open the page. A Gmail draft telling them opened in a new tab: press Send.`);
        if (r.draft) window.open(r.draft, "_blank", "noopener");
      }
    }
    await loadAll();
  };

  const uploadPack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const slug = await uploadPaperPack(file, (done, total) => setPackNote(`Uploading ${done} of ${total}… keep this tab open.`));
      setPackNote(`Done. The private page is ready: /research/${slug}/`);
    } catch (err) {
      setPackNote(`Upload stopped: ${err instanceof Error ? err.message : "unknown error"}`);
    }
    input.value = "";
  };

  const deleteComment = async (id: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from("comments").delete().eq("id", id);
    await loadAll();
  };

  const updateContribution = async (
    id: string,
    status: "accepted" | "archived"
  ) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from("contributions").update({ status }).eq("id", id);
    await loadAll();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      <SectionHeader
        spaceName="Command Bridge"
        title="Admin Moderation Console"
        subtitle="Moderate public comments and review 'Join the Mission' contribution proposals."
      />

      {!configured ? (
        <div className="plate p-6 text-sm text-amber">
          Supabase is not configured in <code>.env.local</code>. Add your
          project URL, anon key, and <code>NEXT_PUBLIC_ADMIN_EMAIL</code>.
        </div>
      ) : loading ? (
        <p className="font-mono-tech text-xs text-dust">
          Verifying credentials...
        </p>
      ) : !user || !isAdmin ? (
        <div className="plate flex items-center gap-3 p-6 text-sm text-sand">
          <Shield className="h-5 w-5 text-amber" />
          <span>
            Choose Continue with Google and use your admin email (
            <code>NEXT_PUBLIC_ADMIN_EMAIL</code>) to access moderation controls.
          </span>
          {!user && (
            <button type="button" onClick={() => setSignIn(true)} className="btn btn-solid ml-auto shrink-0">
              Sign in
            </button>
          )}
          <AuthModal open={signIn} onClose={() => setSignIn(false)} />
        </div>
      ) : (
        <div className="space-y-10">
          {/* Access requests for papers under review */}
          <section className="plate p-6">
            <h2 className="mb-1 font-display text-xl text-bone">
              Research access requests ({requests.filter((r) => r.status === "pending").length} pending)
            </h2>
            <p className="mb-4 font-mono-tech text-[11px] text-dust">
              {emailAutoGrant
                ? "Approve sends the access email automatically (EmailJS)."
                : "Approve opens the page to that Google address only, and opens a ready Gmail draft; press Send."}
            </p>
            {note && <p className="mb-4 text-sm text-gold">{note}</p>}
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="flex flex-col justify-between gap-4 border border-line bg-black/30 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                      <span className={`rounded px-2 py-0.5 uppercase ${r.status === "approved" ? "bg-gold/20 text-gold" : r.status === "rejected" ? "bg-ink-2 text-dust" : "bg-ink-2 text-bone"}`}>
                        {r.status}
                      </span>
                      <span className="text-bone">{r.name}</span>
                      <span className="text-dust">
                        {r.designation} · {r.organisation}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-sand">
                      {r.email} · {r.title || r.slug} · {new Date(r.created_at).toLocaleString()}
                    </p>
                    {r.purpose && <p className="mt-1 text-xs text-dust">“{r.purpose}”</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => decide(r, true)}
                      className="inline-flex items-center gap-1 bg-gold/20 px-3 py-1.5 text-xs text-gold hover:bg-gold/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {r.status === "approved" ? "Email again" : "Approve"}
                    </button>
                    {r.status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => decide(r, false)}
                        className="inline-flex items-center gap-1 bg-ink-2 px-3 py-1.5 text-xs text-sand hover:bg-white/20"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {requests.length === 0 && <p className="text-xs text-dust">No access requests yet.</p>}
            </div>
          </section>

          {/* The private page of a paper under review */}
          <section className="plate p-6">
            <h2 className="mb-1 font-display text-xl text-bone">Private paper page</h2>
            <p className="mb-4 font-mono-tech text-[11px] text-dust">
              Choose the private .json file of a paper under review. Only approved readers can open it.
            </p>
            <input type="file" accept=".json,application/json" onChange={uploadPack} aria-label="Private paper file" className="text-sm text-sand" />
            {packNote && <p className="mt-3 text-sm text-gold">{packNote}</p>}
          </section>

          {/* Who opened a paper (CANVAS Lab "Easy access to the paper") */}
          <section className="plate p-6">
            <h2 className="mb-4 font-display text-xl text-bone">
              Paper readers ({reads.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="font-mono-tech text-[10px] tracking-[0.18em] text-dust uppercase">
                  <tr>
                    <th className="py-2 pr-4">When</th>
                    <th className="pr-4">Name</th>
                    <th className="pr-4">Designation</th>
                    <th>Paper</th>
                  </tr>
                </thead>
                <tbody>
                  {reads.map((r) => (
                    <tr key={r.id} className="border-t border-line">
                      <td className="py-2 pr-4 font-mono-tech text-[11px] text-dust">
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                      <td className="pr-4 text-bone">{r.reader_name}</td>
                      <td className="pr-4 text-gold">{r.designation}</td>
                      <td className="font-mono-tech text-[11px] text-sand">{r.slug}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {reads.length === 0 && (
                <p className="mt-2 text-xs text-dust">No paper readers logged yet.</p>
              )}
            </div>
          </section>

          {/* Comments Moderation */}
          <section className="plate p-6">
            <h2 className="mb-4 font-display text-xl text-bone">
              Recent Public Comments ({comments.length})
            </h2>
            <div className="space-y-3">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-4 border border-line bg-black/30 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px] text-dust">
                      <span className="font-semibold text-bone">
                        {c.author_name}
                      </span>
                      <span>·</span>
                      <span className="text-gold">
                        {c.content_type}/{c.slug}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-sand">
                      {c.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteComment(c.id)}
                    className="border border-rose/30 bg-rose/10 p-2 text-rose hover:bg-rose/20"
                    title="Delete comment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {comments.length === 0 && (
                <p className="text-xs text-dust">
                  No comments found.
                </p>
              )}
            </div>
          </section>

          {/* Join the Mission Proposals */}
          <section className="plate p-6">
            <h2 className="mb-4 font-display text-xl text-bone">
              &ldquo;Join the Mission&rdquo; Proposals ({contributions.length})
            </h2>
            <div className="space-y-3">
              {contributions.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-4 border border-line bg-black/30 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
                      <span className="rounded bg-ink-2 px-2 py-0.5 text-gold uppercase">
                        {p.status}
                      </span>
                      <span className="text-bone">{p.title}</span>
                      <span className="text-dust">
                        ({p.project_slug} · {p.area})
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-sand">
                      {p.proposal}
                    </p>
                    <p className="mt-1 font-mono-tech text-[10px] text-dust">
                      From {p.contributor_name} ({p.contributor_email})
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => updateContribution(p.id, "accepted")}
                      className="inline-flex items-center gap-1 bg-gold/20 px-3 py-1.5 text-xs text-gold hover:bg-gold/30"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => updateContribution(p.id, "archived")}
                      className="inline-flex items-center gap-1 bg-ink-2 px-3 py-1.5 text-xs text-sand hover:bg-white/20"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  </div>
                </div>
              ))}
              {contributions.length === 0 && (
                <p className="text-xs text-dust">
                  No mission proposals yet.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

