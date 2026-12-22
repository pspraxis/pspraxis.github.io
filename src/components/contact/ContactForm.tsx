"use client";

import React, { useState } from "react";
import { Send, CheckCircle2 } from "lucide-react";
import { PROFILE } from "@/lib/profile";

const FORMSPREE_ENDPOINT =
  process.env.NEXT_PUBLIC_FORMSPREE_ENDPOINT || "";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !FORMSPREE_ENDPOINT ||
      FORMSPREE_ENDPOINT.includes("your-form-id")
    ) {
      // Graceful fallback to mailto if Formspree isn't configured yet
      window.location.href = `mailto:${PROFILE.email}?subject=${encodeURIComponent(
        `Portfolio Transmission from ${name}`
      )}&body=${encodeURIComponent(`${message}\n\nReply to: ${email}`)}`;
      setStatus("sent");
      return;
    }

    setStatus("sending");
    setErrorMsg("");
    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ name, email, message }),
      });
      if (res.ok) {
        setStatus("sent");
        setName("");
        setEmail("");
        setMessage("");
      } else {
        setStatus("error");
        setErrorMsg("Transmission failed. Please try again or use email.");
      }
    } catch {
      setStatus("error");
      setErrorMsg("Network error while sending transmission.");
    }
  };

  if (status === "sent") {
    return (
      <div className="plate ticks flex flex-col items-center justify-center p-12 text-center">
        <CheckCircle2 className="h-10 w-10 text-gold" strokeWidth={1.2} />
        <h3 className="font-display mt-5 text-[29px] leading-[1.02] text-bone">
          Signal Received
        </h3>
        <p className="mt-3 max-w-sm text-[15px] text-sand">
          Thank you for reaching out. I&apos;ll respond as soon as my telemetry
          syncs.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="btn mt-8"
        >
          Send Another Transmission
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div>
        <label className="label mb-2 block">
          Your Name
        </label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Dr. Vikram Sarabhai"
          className="w-full border-0 border-b border-line-strong bg-transparent px-0 py-3 text-[18px] text-bone outline-none transition-colors placeholder:text-dust focus:border-gold"
        />
      </div>

      <div>
        <label className="label mb-2 block">
          Email Address
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@domain.com"
          className="w-full border-0 border-b border-line-strong bg-transparent px-0 py-3 text-[18px] text-bone outline-none transition-colors placeholder:text-dust focus:border-gold"
        />
      </div>

      <div>
        <label className="label mb-2 block">
          Message
        </label>
        <textarea
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Let's collaborate on VLSI, DSP, hardware, or talk about spacetime..."
          className="w-full resize-y border border-line-strong bg-ink/60 p-4 text-[17px] leading-relaxed text-bone outline-none transition-colors placeholder:text-dust focus:border-gold"
        />
      </div>

      {errorMsg && (
        <p className="border-l border-ember pl-3 text-[13px] text-rose">
          {errorMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="btn btn-solid w-full justify-center disabled:opacity-50"
      >
        <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
        {status === "sending" ? "Transmitting..." : "Send Transmission"}
      </button>
    </form>
  );
}

