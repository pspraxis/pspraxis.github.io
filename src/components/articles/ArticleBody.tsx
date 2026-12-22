import React from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { M, Eq } from "./math";
import { LineToLoop, ZeroSum, FigureEightWalk } from "./figures/shunya";
import { Flatland, SpaceVsSpacetime, TimeCircle, FlatTorus, ShadowLoop, Ledger } from "./figures/kaal";

/** Heading text → anchor id (shared with the contents rail). */
export function headingId(text: string) {
  return text
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

const GOLDTXT: React.CSSProperties = {
  backgroundImage: "linear-gradient(100deg,#8C6A2F 0%,#E3B062 30%,#FFF1CF 55%,#C9A15A 80%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
};

const components = {
  M,
  Eq,
  LineToLoop,
  ZeroSum,
  FigureEightWalk,
  Flatland,
  SpaceVsSpacetime,
  TimeCircle,
  FlatTorus,
  ShadowLoop,
  Ledger,
  h2: ({ children }: { children?: React.ReactNode }) => {
    const text = textOf(children);
    const m = text.match(/^(\d+)\.\s*(.*)$/);
    return (
      <h2 id={headingId(text)} className="mt-20 mb-6 scroll-mt-28">
        <span
          className="block text-[11px] tracking-[0.3em] uppercase"
          style={{ fontFamily: "var(--font-plex-mono), monospace", ...GOLDTXT }}
        >
          {m ? `Section ${m[1].padStart(2, "0")}` : "Coda"}
        </span>
        <span className="font-display mt-3 block text-[27px] leading-[1.08] text-[#F2EFE8] sm:text-[34px]">{m ? m[2] : text}</span>
      </h2>
    );
  },
  h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3 className="font-display mt-10 mb-3 text-[21px] leading-tight text-[#F2EFE8]" {...props} />
  ),
  p: (props: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p className="my-6 text-[18px] leading-[1.85] text-[#CFCAC0]" {...props} />
  ),
  strong: (props: React.HTMLAttributes<HTMLElement>) => (
    <strong
      className="font-semibold text-[#FBF6EA] [background:linear-gradient(transparent_62%,rgba(227,176,98,0.28)_62%)]"
      {...props}
    />
  ),
  em: (props: React.HTMLAttributes<HTMLElement>) => <em className="text-[#EBD3A4]" {...props} />,
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="relative my-14 py-2 pl-8 sm:-mx-10 sm:pl-14">
      <span
        className="absolute top-0 bottom-0 left-0 w-[2px] rounded-full"
        style={{ background: "linear-gradient(180deg,#E3B062,#FFF1CF 45%,#C9CED6 70%,transparent)" }}
      />
      <div className="font-display [&_p]:my-0 [&_p]:text-[23px] [&_p]:leading-[1.32] [&_p]:font-medium [&_p]:text-[#F4F0E6] sm:[&_p]:text-[28px]">
        {children}
      </div>
    </blockquote>
  ),
  a: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a className="text-[#E3B062] underline decoration-[#E3B062]/40 underline-offset-4 hover:decoration-[#E3B062]" {...props} />
  ),
  ul: (props: React.HTMLAttributes<HTMLUListElement>) => (
    <ul className="my-6 space-y-2 pl-5 text-[17.5px] leading-[1.8] text-[#CFCAC0] [list-style:'—  ']" {...props} />
  ),
  hr: () => (
    <div className="my-16 h-px" style={{ background: "linear-gradient(90deg,transparent,rgba(227,176,98,0.5),rgba(201,206,214,0.4),transparent)" }} />
  ),
};

export function ArticleBody({ source }: { source: string }) {
  return <MDXRemote source={source} components={components} options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />;
}
