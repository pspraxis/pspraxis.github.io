import type { CSSProperties } from "react";

/**
 * "Optimus" — the CANVAS Lab house style: near-black, brushed gold and
 * polished silver. Everything is an inline style object (not globals.css) so a
 * long-running `next dev` that still holds an old stylesheet can't break it.
 */

export const GOLD = "#E3B062";
export const GOLD_HI = "#FFF1CF";
export const GOLD_LO = "#8C6A2F";
export const SILVER = "#C9CED6";
export const SILVER_HI = "#FFFFFF";
export const SILVER_LO = "#6C727B";
export const VOID = "#050506";

export const GOLD_GRAD = `linear-gradient(100deg, ${GOLD_LO} 0%, ${GOLD} 24%, ${GOLD_HI} 44%, #C9A15A 62%, ${GOLD_LO} 84%, #B88C46 100%)`;
export const SILVER_GRAD = `linear-gradient(100deg, ${SILVER_LO} 0%, #D8DDE4 28%, ${SILVER_HI} 44%, #A9B0BA 64%, ${SILVER_LO} 86%, #BFC5CD 100%)`;
/** Gold that melts into silver: the signature edge */
export const DUO_GRAD = `linear-gradient(120deg, ${GOLD_LO} 0%, ${GOLD} 22%, ${GOLD_HI} 38%, #E9ECF0 56%, ${SILVER_LO} 78%, #D8DDE4 100%)`;

const clipText: CSSProperties = {
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
};

export const goldText: CSSProperties = { backgroundImage: GOLD_GRAD, backgroundSize: "200% 100%", ...clipText };
export const silverText: CSSProperties = { backgroundImage: SILVER_GRAD, backgroundSize: "200% 100%", ...clipText };
export const duoText: CSSProperties = { backgroundImage: DUO_GRAD, backgroundSize: "200% 100%", ...clipText };

/** A card with a hairline gold → silver edge on deep glass. */
export function metalCard(fill = "rgba(12,12,14,0.86)"): CSSProperties {
  return {
    background: `linear-gradient(${fill}, ${fill}) padding-box, linear-gradient(135deg, rgba(227,176,98,0.55), rgba(201,206,214,0.18) 38%, rgba(227,176,98,0.08) 62%, rgba(232,236,240,0.42)) border-box`,
    border: "1px solid transparent",
    boxShadow: "0 40px 90px -50px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.04)",
  };
}

/** Soft, low-key pill: a whisper of metal, no hard box. */
export const softPill: CSSProperties = {
  background:
    "linear-gradient(rgba(20,20,23,0.9), rgba(20,20,23,0.9)) padding-box, linear-gradient(120deg, rgba(227,176,98,0.35), rgba(201,206,214,0.12) 50%, rgba(201,206,214,0.3)) border-box",
  border: "1px solid transparent",
  color: "#B9BEC6",
};

export const goldButton: CSSProperties = {
  backgroundImage: `linear-gradient(110deg, #9C7633 0%, ${GOLD} 30%, ${GOLD_HI} 50%, ${GOLD} 70%, #9C7633 100%)`,
  backgroundSize: "220% 100%",
  color: "#140F06",
  boxShadow: "0 12px 36px -14px rgba(227,176,98,0.65), inset 0 1px 0 rgba(255,255,255,0.5)",
};

export const silverButton: CSSProperties = {
  background:
    "linear-gradient(rgba(14,14,16,0.92), rgba(14,14,16,0.92)) padding-box, linear-gradient(120deg, #8A9099, #F2F4F7 45%, #7D838C) border-box",
  border: "1px solid transparent",
  color: "#E4E7EC",
};

export const MONO: CSSProperties = { fontFamily: "var(--font-plex-mono), ui-monospace, monospace", fontVariantNumeric: "tabular-nums" };
