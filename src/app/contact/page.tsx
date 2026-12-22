import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ContactForm } from "@/components/contact/ContactForm";
import { asset } from "@/lib/asset";
import { PROFILE } from "@/lib/profile";
import { CopyButton } from "@/components/ui/CopyButton";

export const metadata: Metadata = {
  title: "Transmission",
  description: "Contact Piyush Singh: send a message, find him on GitHub or LinkedIn, or download the CV.",
};


export default function TransmissionPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Transmission"
        title="Open a channel"
        subtitle="Research collaborations, hardware builds, or a long conversation about the Missions. Every signal gets an answer."
        aside={
          <>
            <div>15.80° N · 78.04° E</div>
            <div>Kurnool · IST (UTC+5:30)</div>
          </>
        }
      />
      <div className="grid gap-20 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="label mb-10">Compose</p>
          <ContactForm />
        </div>
        <aside className="lg:col-span-5">
          <p className="label mb-6">Frequencies</p>
          <ul className="border-t border-line">
            {PROFILE.links.map((s) => (
              <li key={s.name} className="border-b border-line">
                <a
                  href={s.href}
                  target={s.href.startsWith("http") ? "_blank" : undefined}
                  rel={s.href.startsWith("http") ? "noreferrer" : undefined}
                  className="group flex items-baseline justify-between gap-4 py-6"
                >
                  <span className="font-display text-[29px] leading-[1.02] text-bone transition-colors group-hover:text-blue">{s.name}</span>
                  <span className="font-mono-tech text-[12px] text-dust group-hover:text-sand">{s.handle} ↗</span>
                </a>
              </li>
            ))}
            <li className="flex items-baseline justify-between gap-4 border-b border-line py-6">
              <span className="font-display text-[29px] leading-[1.02] text-bone">Email</span>
              <CopyButton
                text={PROFILE.email}
                label={`${PROFILE.email} ⧉`}
                done="Email copied"
                className="font-mono-tech text-[12px] text-dust transition-colors hover:text-blue-soft"
              />
            </li>
          </ul>
          <div className="plate ticks mt-14 p-8">
            <p className="label">Dossier</p>
            <p className="font-display mt-4 text-[24px] leading-tight text-bone">Curriculum vitae</p>
            <p className="mt-3 text-[15px] leading-relaxed text-sand">
              VLSI, signal processing, embedded systems and research at IIITDM Kurnool, on one page.
            </p>
            <a href={asset(PROFILE.cv)} download className="btn btn-solid mt-8">
              Download PDF ↓
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
