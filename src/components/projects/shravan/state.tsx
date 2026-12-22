"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { CENTRES, DEFAULT_HL, combinedDb, crFor, hlAt, jointGains, nalR } from "./model";

/*
 * One audiogram is shared by the whole page: the self-test card can write
 * the audiogram it measured, the self-fit card lets you drag it, and the
 * aid-mode card plays sound through the gains fitted to it.
 */

type Fit = {
  hl: number[];
  setHl: (hl: number[]) => void;
  source: "typical" | "self-test" | "edited";
  setSource: (s: "typical" | "self-test" | "edited") => void;
  targets: number[];
  gains: number[];
  bandGainDb: number[];
  bandCr: number[];
};

const Ctx = createContext<Fit | null>(null);

export function FitProvider({ children }: { children: React.ReactNode }) {
  const [hl, setHl] = useState<number[]>(DEFAULT_HL);
  const [source, setSource] = useState<Fit["source"]>("typical");
  const value = useMemo<Fit>(() => {
    const targets = nalR(hl);
    const gains = jointGains(targets);
    return {
      hl,
      setHl,
      source,
      setSource,
      targets,
      gains,
      // what the wearer actually gets at each band centre (the bands overlap)
      bandGainDb: CENTRES.map((c) => combinedDb(gains, c)),
      bandCr: CENTRES.map((c) => crFor(hlAt(hl, c))),
    };
  }, [hl, source]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFit() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFit needs FitProvider");
  return v;
}
