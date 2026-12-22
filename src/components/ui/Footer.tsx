import React from "react";
import Link from "next/link";
import { SECTORS } from "@/lib/navigation";
import { PROFILE } from "@/lib/profile";
import { asset } from "@/lib/asset";
import { CopyButton } from "@/components/ui/CopyButton";
import { FooterAuthDot } from "@/components/auth/FooterAuthDot";
import { FooterDie } from "@/components/ui/FooterDie";

/**
 * Sign-off. True black, one big line, the ways to reach me, and the chip from
 * the home page slowly turning.
 */
export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative z-10 mt-32 overflow-hidden border-t border-line bg-black">
      <div className="mx-auto max-w-[1440px] px-5 pt-24 pb-10 sm:px-8 sm:pt-32">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="label">Sign-off</p>
            <p className="font-name mt-6 text-[14vw] leading-[0.9] text-bone sm:text-[10vw] lg:text-[124px]">
              Still falling.
              <br />
              <span className="text-bone/35">Still learning.</span>
            </p>
            <div className="mt-12 flex flex-wrap gap-3">
              <CopyButton text={PROFILE.email} label="Copy email" done="Email copied" className="btn btn-solid" />
              <Link href="/contact" className="btn">
                Open a transmission <span aria-hidden>→</span>
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {PROFILE.links.map((l) => (
                <li key={l.name}>
                  <a href={l.href} target="_blank" rel="noreferrer" className="label link-underline !text-sand hover:!text-bone">
                    {l.name} ↗
                  </a>
                </li>
              ))}
              <li>
                <Link href="/resume" className="label link-underline !text-sand hover:!text-bone">
                  Resume page →
                </Link>
              </li>
              <li>
                <a href={asset(PROFILE.cv)} download className="label link-underline !text-sand hover:!text-bone">
                  CV (PDF) ↓
                </a>
              </li>
            </ul>
          </div>
          <FooterDie className="mx-auto aspect-square w-[min(80vw,420px)] lg:col-span-4" />
        </div>

        <nav aria-label="Footer" className="mt-20 flex flex-wrap gap-x-7 gap-y-3 border-t border-line pt-8">
          {SECTORS.map((s) => (
            <Link key={s.id} href={s.href} className="group flex items-baseline gap-2 text-[13px] text-sand transition-colors hover:text-bone">
              <span className="font-mono-tech text-[10px] text-dust group-hover:text-blue">{s.index}</span>
              {s.spaceName}
            </Link>
          ))}
        </nav>
        <div className="mt-10 flex flex-col gap-3 font-mono-tech text-[10.5px] tracking-[0.14em] text-dust uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} Piyush Singh · ECE, IIITDM Kurnool</span>
          <span className="flex items-center gap-2.5">
            <Link href="/privacy" className="link-underline hover:text-bone">Privacy</Link>
            <span>Silicon · Signals · Spacetime</span>
            <FooterAuthDot />
          </span>
        </div>
      </div>
    </footer>
  );
}
