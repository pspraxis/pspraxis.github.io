"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Star, MessageSquare, Trash2, Send, Rocket } from "lucide-react";
import {
  getSupabaseClient,
  type CommentRecord,
  type ContentTargetType,
} from "@/lib/supabase";
import { invalidateMissionRatings } from "@/lib/ratingOrder";
import { useAuth } from "@/components/providers/AuthProvider";
import { AuthModal } from "@/components/auth/AuthModal";

interface CommunitySectionProps {
  contentType: ContentTargetType;
  slug: string;
  allowContributions?: boolean;
}

export function CommunitySection({
  contentType,
  slug,
  allowContributions = false,
}: CommunitySectionProps) {
  const { user, isAdmin, configured } = useAuth();
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [avgRating, setAvgRating] = useState<number>(0);
  const [ratingCount, setRatingCount] = useState<number>(0);
  const [userRating, setUserRating] = useState<number>(0);
  const [hoverStar, setHoverStar] = useState<number>(0);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Future "Join the Mission" proposal modal state
  const [joinOpen, setJoinOpen] = useState(false);
  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalBody, setProposalBody] = useState("");
  const [proposalArea, setProposalArea] = useState<
    "hardware" | "firmware" | "software" | "research" | "design"
  >("research");

  const loadData = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const [{ data: cData }, { data: rData }] = await Promise.all([
      supabase
        .from("comments")
        .select("*")
        .eq("content_type", contentType)
        .eq("slug", slug)
        .order("created_at", { ascending: false }),
      supabase
        .from("ratings")
        .select("stars, user_id")
        .eq("content_type", contentType)
        .eq("slug", slug),
    ]);

    if (cData) setComments(cData as CommentRecord[]);
    if (rData && rData.length > 0) {
      const sum = rData.reduce((acc, r) => acc + Number(r.stars), 0);
      setAvgRating(Number((sum / rData.length).toFixed(1)));
      setRatingCount(rData.length);
      if (user) {
        const mine = rData.find((r) => r.user_id === user.id);
        if (mine) setUserRating(mine.stars);
      }
    } else {
      setAvgRating(0);
      setRatingCount(0);
    }
  }, [contentType, slug, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount
    loadData();
  }, [loadData]);

  const handleRate = async (stars: number) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setUserRating(stars);
    await supabase.from("ratings").upsert(
      {
        content_type: contentType,
        slug,
        user_id: user.id,
        stars,
      },
      { onConflict: "content_type,slug,user_id" }
    );
    if (contentType === "project") invalidateMissionRatings();
    await loadData();
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!commentText.trim()) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setSubmitting(true);
    const authorName =
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "Explorer";

    const { error } = await supabase.from("comments").insert({
      content_type: contentType,
      slug,
      user_id: user.id,
      author_name: authorName,
      author_avatar: user.user_metadata?.avatar_url || null,
      body: commentText.trim(),
    });

    if (error) {
      setStatusMsg(error.message);
    } else {
      setCommentText("");
      setStatusMsg(null);
      await loadData();
    }
    setSubmitting(false);
  };

  const handleDeleteComment = async (id: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from("comments").delete().eq("id", id);
    await loadData();
  };

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setSubmitting(true);
    const { error } = await supabase.from("contributions").insert({
      project_slug: slug,
      user_id: user.id,
      contributor_name:
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Contributor",
      contributor_email: user.email || "",
      title: proposalTitle.trim(),
      proposal: proposalBody.trim(),
      area: proposalArea,
      status: "pending",
    });

    if (error) {
      setStatusMsg(error.message);
    } else {
      setProposalTitle("");
      setProposalBody("");
      setJoinOpen(false);
      setStatusMsg(
        "Mission contribution submitted with status: pending review!"
      );
    }
    setSubmitting(false);
  };

  const shown = hoverStar || userRating;
  const STAR_WORDS = ["", "Meh", "Okay", "Good", "Great", "Brilliant"];

  return (
    <section className="mt-20">
      <div className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-11">
        {/* header: title + rating */}
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
              <span className="text-gold">✦</span>
              <span className="h-px w-8 bg-line-strong" />
              Community log
            </p>
            <h2 className="font-display mt-4 text-[30px] leading-[1.02] text-bone sm:text-[40px]">
              Telemetry &amp; notes
            </h2>
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-sand">
              Rate this {contentType} and leave a note for fellow explorers.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div className="flex items-center gap-1.5" onMouseLeave={() => setHoverStar(0)}>
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = shown >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverStar(star)}
                    onClick={() => handleRate(star)}
                    disabled={!configured}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="group/star p-0.5 transition-transform duration-200 hover:scale-115 disabled:cursor-not-allowed"
                  >
                    <Star
                      strokeWidth={1.4}
                      className={`h-6 w-6 transition-all duration-300 ${
                        filled
                          ? "fill-gold text-gold drop-shadow-[0_0_10px_rgba(227,176,98,0.55)]"
                          : "text-dust/70 group-hover/star:text-sand"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-dust">
              {hoverStar
                ? STAR_WORDS[hoverStar]
                : ratingCount > 0
                  ? `${avgRating} / 5 · ${ratingCount} ${ratingCount === 1 ? "rating" : "ratings"}`
                  : "No ratings yet · be the first"}
            </span>
          </div>
        </div>

        <div className="mt-9 h-px w-full" style={{ background: "linear-gradient(90deg, transparent, var(--line-strong), transparent)" }} />

        {/* Join the Mission */}
        {allowContributions && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-[20px] border border-gold/20 px-6 py-5" style={{ background: "linear-gradient(100deg, rgba(227,176,98,0.08), rgba(227,176,98,0.015) 60%)" }}>
            <div className="flex items-center gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/35 bg-gold/10 text-gold">
                <Rocket className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-[15px] text-bone">Join the mission</p>
                <p className="mt-0.5 text-[13px] text-sand">
                  Have an idea, hardware improvement, or research angle for this project?
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (user ? setJoinOpen((v) => !v) : setAuthOpen(true))}
              className="group/join inline-flex items-center gap-2.5 rounded-full border border-gold/45 px-5 py-2.5 font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-gold transition-colors hover:bg-gold hover:text-void"
            >
              Propose a contribution
              <span className="transition-transform duration-300 group-hover/join:translate-x-0.5">→</span>
            </button>
          </div>
        )}

        {joinOpen && (
          <form onSubmit={handleProposalSubmit} className="mt-4 space-y-3 rounded-[20px] border border-line p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={proposalTitle}
                onChange={(e) => setProposalTitle(e.target.value)}
                placeholder="Contribution title (e.g., 4-bit Carry-Save variant)"
                className="lux-input px-4 py-3 text-[13px] text-bone outline-none sm:col-span-2"
              />
              <select
                value={proposalArea}
                onChange={(e) =>
                  setProposalArea(e.target.value as "hardware" | "firmware" | "software" | "research" | "design")
                }
                className="lux-input px-4 py-3 text-[13px] text-bone outline-none"
              >
                <option value="research">Research</option>
                <option value="hardware">Hardware</option>
                <option value="firmware">Firmware</option>
                <option value="software">Software</option>
                <option value="design">Design</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={proposalBody}
              onChange={(e) => setProposalBody(e.target.value)}
              placeholder="Describe your idea or how you'd like to collaborate..."
              className="lux-input w-full p-4 text-[13px] text-bone outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setJoinOpen(false)} className="rounded-full px-4 py-2 text-[13px] text-sand hover:text-bone">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="rounded-full bg-gold px-5 py-2 text-[13px] font-semibold text-void">
                Submit proposal
              </button>
            </div>
          </form>
        )}

        {statusMsg && <p className="mt-4 rounded-full bg-gold/10 px-4 py-2 text-[13px] text-gold">{statusMsg}</p>}

        {/* Comment input */}
        <form onSubmit={handleCommentSubmit} className="mt-6">
          <div className="lux-input relative p-1.5 focus-within:border-gold/55">
            <textarea
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                !configured
                  ? "Comments go live once Supabase is configured…"
                  : user
                    ? "Share a thought, question, or feedback…"
                    : "Sign in to post a comment…"
              }
              disabled={!configured}
              className="block w-full resize-none bg-transparent px-4 pt-3 pb-14 text-[14.5px] leading-relaxed text-bone outline-none placeholder:text-dust disabled:cursor-not-allowed"
            />
            <div className="absolute right-3 bottom-3 left-5 flex items-center justify-between gap-3">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
                {commentText.length > 0 ? `${commentText.length} chars` : "Be kind · be curious"}
              </span>
              <button
                type="submit"
                disabled={submitting || !configured || !commentText.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-bone px-5 py-2.5 font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-void transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.8} />
                Post
              </button>
            </div>
          </div>
          {!user && configured && (
            <button type="button" onClick={() => setAuthOpen(true)} className="mt-3 text-[13px] text-gold hover:underline">
              Sign in with Email or Google to comment &amp; rate
            </button>
          )}
        </form>

        {/* Comments list */}
        <div className="mt-8">
          {comments.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-line-strong text-dust">
                <MessageSquare className="h-5 w-5" strokeWidth={1.4} />
              </span>
              <p className="text-[14px] text-sand">No transmissions yet.</p>
              <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-dust">Start the discussion</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {comments.map((c) => {
                const canDelete = isAdmin || (user && user.id === c.user_id);
                return (
                  <li key={c.id} className="flex gap-4 rounded-[20px] border border-line p-5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/30 bg-gold/10 font-display text-[15px] text-gold">
                      {(c.author_name || "?").trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-3">
                          <span className="text-[14.5px] text-bone">{c.author_name}</span>
                          <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                            {new Date(c.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            title="Delete comment"
                            className="rounded-full p-1.5 text-dust transition hover:bg-rose/15 hover:text-rose"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-[14.5px] leading-relaxed text-sand">{c.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </section>
  );
}
