// Minimal types for the vendored KaTeX build (MIT, see ./LICENSE).
declare const katex: {
  renderToString(
    tex: string,
    options?: { displayMode?: boolean; throwOnError?: boolean; output?: "html" | "mathml" | "htmlAndMathml"; strict?: boolean | string },
  ): string;
};
export default katex;
