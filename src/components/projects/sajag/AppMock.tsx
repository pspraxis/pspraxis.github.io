"use client";

import React from "react";
import { asset } from "@/lib/asset";
import { CARD, CardHead } from "./kit";

/*
 * The Sajag 3.2 Android app: real screenshots from the team's Galaxy S25
 * (public/projects/sajag/app/). A personal phone number in alerts.jpg is blurred.
 */

const C = { ground: "#0F0F10" };

const SHOTS = [
  { src: "/projects/sajag/app/home.jpg", caption: "Home", sub: "Away from the Home Hub: messages and links still checked on the phone; 500 messages wait for the hub." },
  { src: "/projects/sajag/app/notification.jpg", caption: "Notification", sub: "Names the sender, the start of the message and what it says, with 'What to do' and 'Call 1930'. The link is shown broken." },
  { src: "/projects/sajag/app/alerts.jpg", caption: "Alerts", sub: "Every check, newest first: dangerous, suspicious and safe, filtered by Scams or Safe." },
  { src: "/projects/sajag/app/alert.jpg", caption: "Alert screen", sub: "Checked on the phone in 8 ms; Llama on the phone explained it in 10.6 s (2.6 s loading, 833 tokens read in 6.0 s, 64 written in 1.9 s)." },
  { src: "/projects/sajag/app/network.jpg", caption: "Home network", sub: "6 devices on the hub's Wi-Fi, riskiest first, and the hub's network alerts (a device scanning other machines)." },
];

export function AppShowcase() {
  return (
    <div className={CARD}>
      <CardHead n="12" kicker="The app · Sajag 3.2 on a Galaxy S25" title="Charcoal and ivory. Red, yellow and green only for verdicts.">
        <p className="max-w-[300px] text-[12.5px] leading-snug text-dust md:text-right">
          Real screenshots from the phone. Scroll inside a screen to read it all; click to open it full size.
        </p>
      </CardHead>
      <div className="-mx-7 mt-10 flex snap-x snap-mandatory gap-7 overflow-x-auto px-7 pb-4 sm:-mx-12 sm:px-12 [scrollbar-width:thin]">
        {SHOTS.map((s) => (
          <figure key={s.src} className="w-[272px] shrink-0 snap-center">
            <div className="relative rounded-[42px] border border-white/[0.12] bg-[#050506] p-[9px] shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)]">
              <div className="relative h-[560px] overflow-y-auto overflow-x-hidden rounded-[34px] [scrollbar-width:none]" style={{ background: C.ground }}>
                <a href={asset(s.src)} target="_blank" rel="noreferrer" aria-label={`Open the ${s.caption} screenshot full size`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={asset(s.src)} alt={`Sajag app: ${s.caption}`} loading="lazy" className="block h-auto w-full" />
                </a>
              </div>
            </div>
            <figcaption className="mt-4 px-2">
              <p className="text-[14px] text-bone">{s.caption}</p>
              <p className="mt-1 text-[12px] leading-snug text-dust">{s.sub}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { t: "Kotlin, 38 files", d: "≈ 5,500 lines · Android 8.0+ (API 26), target API 36 · WorkManager · NotificationListenerService" },
          { t: "Chats too", d: "WhatsApp and RCS from unknown senders, from their notifications; a message is known by its app, sender, text and time" },
          { t: "Share to check", d: "share any text or file to Sajag; files go to the hub's file checker" },
          { t: "Paired, pinned", d: "HTTPS with the hub's pinned certificate and a 128-bit token; up to 500 messages wait when away" },
        ].map((x) => (
          <div key={x.t} className="rounded-[18px] border border-white/[0.07] bg-white/[0.02] p-5">
            <p className="text-[14px] text-bone">{x.t}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-sand">{x.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
