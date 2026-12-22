import React from "react";
import katex from "@/vendor/katex/katex.mjs";
import "@/vendor/katex/katex.min.css";

/**
 * TeX rendered at build time with the vendored KaTeX (src/vendor/katex), so
 * articles need no runtime script and no extra npm package. In MDX:
 *   inline   <M t="x^2 + y^2" />
 *   display  <Eq t="ds^2 = -c^2 dt^2 + dx^2" />
 */
function render(tex: string, displayMode: boolean) {
  return katex.renderToString(tex, { displayMode, throwOnError: false, strict: "ignore", output: "htmlAndMathml" });
}

export function M({ t }: { t: string }) {
  return <span className="article-math whitespace-nowrap text-[#ECE7DC] [&_.katex]:text-[1.04em]" dangerouslySetInnerHTML={{ __html: render(t, false) }} />;
}

/** `m` is an optional narrower layout of the same equation for phones. */
export function Eq({ t, m }: { t: string; m?: string }) {
  return (
    <div
      className="article-eq relative my-9 overflow-x-auto rounded-[22px] px-5 py-6 text-[#F1EDE4] sm:px-8"
      style={{
        background:
          "linear-gradient(rgba(14,14,17,0.9), rgba(14,14,17,0.9)) padding-box, linear-gradient(120deg, rgba(227,176,98,0.45), rgba(201,206,214,0.12) 45%, rgba(201,206,214,0.35)) border-box",
        border: "1px solid transparent",
      }}
    >
      <div
        className={`text-[0.92em] sm:text-[1.06em] ${m ? "hidden sm:block" : ""}`}
        dangerouslySetInnerHTML={{ __html: render(t, true) }}
      />
      {m && <div className="text-[0.92em] sm:hidden" dangerouslySetInnerHTML={{ __html: render(m, true) }} />}
    </div>
  );
}
