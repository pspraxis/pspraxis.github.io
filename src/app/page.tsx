import React from "react";
import { HomeHero } from "@/components/home/HomeHero";
import { HorizonDive } from "@/components/home/dive/HorizonDive";
import { ChipCore } from "@/components/home/core/ChipCore";
import { BootSequence } from "@/components/home/BootSequence";
import { MissionsRail } from "@/components/home/missions/MissionsRail";
import { Doors } from "@/components/home/Doors";
import { getAllProjects } from "@/lib/content";

/**
 * Home: one continuous fall from the black hole to the transistor.
 * 00 the black hole film (untouched) · 01–04 across the horizon and down
 * through the chip · 05 power on · 06 signal rings · 07 boot log ·
 * 08 missions · 09 doors · then the sign-off footer.
 */
export default function OriginPage() {
  const projects = getAllProjects().map((p) => p.meta);

  return (
    <>
      <HomeHero />
      <HorizonDive />
      <ChipCore />
      <BootSequence />
      <MissionsRail projects={projects} total={projects.length} />
      <Doors />
    </>
  );
}
