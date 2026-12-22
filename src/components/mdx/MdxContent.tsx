import React from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { MermaidDiagram } from "./MermaidDiagram";
import { asset } from "@/lib/asset";

interface PreProps {
  children?: React.ReactElement<{
    className?: string;
    children?: string;
  }>;
}

const components = {
  Mermaid: MermaidDiagram,
  h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2 className="font-display mt-16 mb-5 text-[27px] leading-tight text-bone sm:text-[32px]" {...props} />
  ),
  h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3 className="font-display mt-10 mb-3 text-[20px] leading-tight text-bone" {...props} />
  ),
  p: (props: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p className="my-5 text-[17.5px] leading-[1.8] text-[#cfc5b2]" {...props} />
  ),
  ul: (props: React.HTMLAttributes<HTMLUListElement>) => (
    <ul className="my-5 space-y-2 pl-5 text-[17px] leading-[1.75] text-[#cfc5b2] marker:text-gold [list-style:'—  ']" {...props} />
  ),
  ol: (props: React.HTMLAttributes<HTMLOListElement>) => (
    <ol className="my-5 list-decimal space-y-2 pl-6 text-[17px] leading-[1.75] text-[#cfc5b2] marker:font-mono marker:text-[13px] marker:text-gold" {...props} />
  ),
  blockquote: (props: React.HTMLAttributes<HTMLQuoteElement>) => (
    <blockquote
      className="font-verse my-10 border-l-2 border-blue pl-6 text-[21px] leading-snug font-medium text-bone [&_p]:text-[21px] [&_p]:leading-snug [&_p]:text-bone"
      {...props}
    />
  ),
  a: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      className="text-gold underline decoration-gold/40 underline-offset-4 transition hover:decoration-gold"
      target={props.href?.startsWith("http") ? "_blank" : undefined}
      rel={props.href?.startsWith("http") ? "noreferrer" : undefined}
      {...props}
    />
  ),
  hr: () => <div className="hairline my-14" />,
  strong: (props: React.HTMLAttributes<HTMLElement>) => <strong className="font-medium text-bone" {...props} />,
  code: (props: React.HTMLAttributes<HTMLElement>) => (
    <code className="bg-ink-3 px-1.5 py-0.5 font-mono-tech text-[0.84em] text-gold-soft" {...props} />
  ),
  pre: ({ children, ...rest }: PreProps) => {
    const childClass = children?.props?.className || "";
    const childText = children?.props?.children || "";
    if (childClass.includes("language-mermaid")) {
      return <MermaidDiagram chart={String(childText)} />;
    }
    return (
      <pre
        className="my-8 overflow-x-auto border border-line bg-ink p-5 font-mono-tech text-[13px] leading-6 text-sand [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-sand"
        {...rest}
      >
        {children}
      </pre>
    );
  },
  table: (props: React.TableHTMLAttributes<HTMLTableElement>) => (
    <div className="my-8 overflow-x-auto border border-line">
      <table className="w-full text-left text-[14px]" {...props} />
    </div>
  ),
  th: (props: React.ThHTMLAttributes<HTMLTableCellElement>) => (
    <th className="label border-b border-line bg-ink px-4 py-3 !text-sand" {...props} />
  ),
  td: (props: React.TdHTMLAttributes<HTMLTableCellElement>) => (
    <td className="border-b border-line px-4 py-3 text-sand" {...props} />
  ),
  img: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img className="my-8 w-full border border-line" {...props} src={typeof props.src === "string" ? asset(props.src) : undefined} />
  ),
};

export function MdxContent({ source }: { source: string }) {
  return (
    <div className="prose-space max-w-none">
      <MDXRemote
        source={source}
        components={components}
        options={{
          mdxOptions: {
            remarkPlugins: [remarkGfm],
          },
        }}
      />
    </div>
  );
}

