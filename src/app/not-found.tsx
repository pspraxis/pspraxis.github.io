import React from "react";
import Link from "next/link";

export const metadata = { title: "Lost signal", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[80svh] max-w-[1440px] flex-col justify-center px-5 pt-32 sm:px-8">
      <div className="flex items-center gap-4">
        <span className="h-px w-10 bg-blue" />
        <span className="label !text-blue">404 · Lost signal</span>
      </div>
      <h1 className="mt-6 font-display text-5xl font-semibold leading-[0.95] text-bone sm:text-7xl">
        Nothing orbits here.
      </h1>
      <p className="mt-6 max-w-xl text-base leading-relaxed text-sand">
        This page moved or never existed. The missions and the rest of the site are one jump away.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/projects" className="btn btn-solid">
          All missions
        </Link>
        <Link href="/" className="btn">
          Home
        </Link>
      </div>
    </div>
  );
}
