import React from "react";
import type { Metadata } from "next";
import { PROFILE } from "@/lib/profile";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What this site collects, why, where it is kept and how to have it removed.",
};

const COLLECTED: [string, string][] = [
  [
    "Signing in",
    "With Google, the site receives your name, email address and profile picture. With email, it receives the name and email you type; your password is handled by Supabase and I never see it. Signing in is only needed to comment, rate, send a proposal or open a paper under review.",
  ],
  ["Comments", "Your comment is public, with your name, your profile picture if you have one, and the date. Your email address is not shown."],
  ["Ratings", "Your star rating is stored against your account. The site shows only the average and the count."],
  ["Proposals", "A “Join the Mission” proposal stores your name, email and text, for me to read."],
  ["Paper access requests", "Your name, email, designation, organisation and reason, used only to decide on the request and write back to you. When you open the paper, the email of your Google sign-in is compared with the approved one."],
  ["Opening a paper", "The name and designation you enter before reading, so I know who the work reaches."],
  ["Contact form", "Your name, email and message, so I can reply."],
  ["Packet Run", "The name you enter and your score appear on the public leaderboard."],
];

const HOLDERS: [string, string][] = [
  ["Supabase", "Accounts, comments, ratings, proposals, access requests, the paper log and game scores."],
  ["Google", "Confirms who you are when you choose Google sign-in."],
  ["Formspree", "Delivers contact messages and access-request notices to my inbox."],
  ["GitHub Pages", "Hosts the site and may log visitors’ IP addresses for security."],
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[900px] px-5 pt-36 sm:px-8 sm:pt-44">
      <p className="label">Privacy</p>
      <h1 className="font-display mt-5 text-[40px] leading-[1] text-bone sm:text-[64px]">What this site keeps</h1>
      <p className="mt-6 text-[17px] leading-relaxed text-sand">
        This is the personal portfolio of Piyush Singh. You can read all the public pages without giving any details. There are no ads and no analytics, and I
        never sell your data. This is what is stored if you choose to take part.
      </p>
      <List title="What is collected" rows={COLLECTED} />
      <List title="Who holds it" rows={HOLDERS} />
      <section className="mt-16 space-y-4 text-[16px] leading-relaxed text-sand">
        <h2 className="font-display text-[26px] text-bone">In your browser</h2>
        <p>
          Your browser remembers your sign-in, graphics setting, game name and scores, and the details you gave for papers. Clearing this
          site&apos;s data in your browser removes them.
        </p>
        <h2 className="font-display pt-8 text-[26px] text-bone">Removing your data</h2>
        <p>
          Your details are kept until you ask for them to be removed. Write to{" "}
          <a href={`mailto:${PROFILE.email}`} className="link-underline text-bone">
            {PROFILE.email}
          </a>{" "}
          to see, correct or delete anything you have shared, including your account.
        </p>
        <p className="label pt-8">Last updated · 23 December 2026</p>
      </section>
    </div>
  );
}

function List({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="mt-16">
      <h2 className="font-display text-[26px] text-bone">{title}</h2>
      <dl className="mt-5 border-t border-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[210px_1fr] sm:gap-6">
            <dt className="text-[15px] text-bone">{k}</dt>
            <dd className="text-[15px] leading-relaxed text-sand">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
