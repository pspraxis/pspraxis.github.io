import type { CSSProperties } from "react";

/** Manrope for Latin, Eczar (clean Devanagari serif with subtle calligraphy) for Hindi lines. */
export const VERSE_FONT: CSSProperties = {
  fontFamily: "var(--font-deva), var(--font-body), ui-sans-serif, system-ui, sans-serif",
  fontWeight: 400,
};
/** Headings: Archivo for Latin, Eczar SemiBold for Hindi titles. */
export const TITLE_FONT: CSSProperties = {
  fontFamily: "var(--font-deva), var(--font-display), ui-sans-serif, system-ui, sans-serif",
  fontWeight: 600,
};

/** English calligraphy (Charm) for English poems. */
export const LATIN_VERSE_FONT: CSSProperties = {
  fontFamily: "var(--font-calligraphy), var(--font-serif-editorial), Georgia, serif",
  fontWeight: 400,
};
export const LATIN_TITLE_FONT: CSSProperties = {
  fontFamily: "var(--font-calligraphy), var(--font-serif-editorial), Georgia, serif",
  fontWeight: 700,
};
