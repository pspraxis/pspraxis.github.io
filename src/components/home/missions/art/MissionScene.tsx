"use client";

import React from "react";
import { View } from "@react-three/drei";
import type { Live, SceneProps } from "./kit";
import { CellScript, ScratchNet, SajagShield, TimedLanes, TorusCode, VoiceBeam, WaterCurtain } from "./scenesA";
import { CordicHeart, FixedPointEyes, ListeningSpiral, MaskedTaps, TwinRails, TwoRoads, WalkBack } from "./scenesB";
import { STORIES } from "./stories";

const SCENES: Record<string, (p: SceneProps) => React.JSX.Element> = {
  TimedLanes,
  SajagShield,
  VoiceBeam,
  CellScript,
  ScratchNet,
  WaterCurtain,
  TorusCode,
  FixedPointEyes,
  TwoRoads,
  TwinRails,
  ListeningSpiral,
  CordicHeart,
  MaskedTaps,
  WalkBack,
};

/** The mission's 3D scene, drawn into this box by the shared Stage 08 canvas. */
export default function MissionScene({ slug, live, unfinished }: { slug: string; live: Live; unfinished: boolean }) {
  const story = STORIES[slug];
  const Scene = story ? SCENES[story.scene] : undefined;
  if (!Scene) return null;
  return (
    <View className="absolute inset-0">
      <Scene accent={story.accent} live={live} unfinished={unfinished} />
    </View>
  );
}
