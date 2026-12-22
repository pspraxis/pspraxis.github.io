"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Mail, Lock, User, Sparkles } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const {
    configured,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    if (mode === "signin") {
      const res = await signInWithEmail(email, password);
      if (res.error) setError(res.error);
      else onClose();
    } else {
      const res = await signUpWithEmail(email, password, fullName);
      if (res.error) setError(res.error);
      else {
        setNotice(
          "Account created! Check your inbox to confirm your email, then sign in."
        );
      }
    }
    setBusy(false);
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
    setBusy(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="plate relative w-full max-w-md p-6 shadow-2xl"
          >
            <button
              onClick={onClose}
              aria-label="Close authentication modal"
              className="absolute top-4 right-4 p-1.5 text-sand hover:bg-ink-2 hover:text-bone"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-5 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-gold" />
              <h2 className="font-display text-xl">
                {mode === "signin" ? "Dock to Station" : "Join the Crew"}
              </h2>
            </div>

            {!configured && (
              <div className="mb-4 border border-amber/30 bg-amber/10 p-3 text-xs text-amber">
                Supabase keys are not configured in <code>.env.local</code> yet.
                Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live login,
                comments, and ratings.
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy || !configured}
              className="mb-4 flex w-full items-center justify-center gap-2 border border-line-strong bg-ink/60 px-4 py-2.5 text-sm font-medium text-bone transition hover:border-gold/60 hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="relative my-4 flex items-center justify-center">
              <div className="h-px w-full bg-ink-2" />
              <span className="bg-[#0b0d15] px-3 font-mono-tech text-[11px] text-dust uppercase">
                or email
              </span>
              <div className="h-px w-full bg-ink-2" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "signup" && (
                <label className="block">
                  <span className="mb-1 block text-xs text-sand">
                    Display Name
                  </span>
                  <div className="relative">
                    <User className="absolute top-3 left-3 h-4 w-4 text-dust" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ada Lovelace"
                      className="w-full border border-line bg-ink/70 py-2.5 pr-3 pl-9 text-sm text-bone outline-none focus:border-amber"
                    />
                  </div>
                </label>
              )}

              <label className="block">
                <span className="mb-1 block text-xs text-sand">
                  Email
                </span>
                <div className="relative">
                  <Mail className="absolute top-3 left-3 h-4 w-4 text-dust" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full border border-line bg-ink/70 py-2.5 pr-3 pl-9 text-sm text-bone outline-none focus:border-amber"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-sand">
                  Password
                </span>
                <div className="relative">
                  <Lock className="absolute top-3 left-3 h-4 w-4 text-dust" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-line bg-ink/70 py-2.5 pr-3 pl-9 text-sm text-bone outline-none focus:border-amber"
                  />
                </div>
              </label>

              {error && (
                <p className="bg-rose/10 px-3 py-2 text-xs text-rose">
                  {error}
                </p>
              )}
              {notice && (
                <p className="bg-gold/10 px-3 py-2 text-xs text-gold">
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || !configured}
                className="w-full bg-bone px-4 py-2.5 text-sm font-semibold text-[#070605] transition hover:bg-gold-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy
                  ? "Transmitting..."
                  : mode === "signin"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-sand">
              {mode === "signin" ? (
                <>
                  New to this sector?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="text-gold hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className="text-gold hover:underline"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

