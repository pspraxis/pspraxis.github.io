"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { View } from "@react-three/drei";
import type { Live, SceneProps } from "./kit";
import { CellScript, ScratchNet, SajagShield, TimedLanes, TorusCode, VoiceBeam, WaterCurtain } from "./scenesA";
import { CordicHeart, FixedPointEyes, ListeningSpiral, MaskedTaps, TwinRails, TwoRoads, WalkBack } from "./scenesB";
import { STORIES } from "./stories";
import { queueWarm, SceneOn, Warm } from "./warm";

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

/**
 * The mission's 3D scene, drawn into this box by the shared Stage 08 canvas.
 * It waits its turn in the warm-up queue and only starts drawing once it can
 * do so without a stall; `onLive` then lets the card fade its still picture.
 */
export default function MissionScene({
  slug,
  live,
  unfinished,
  onLive,
}: {
  slug: string;
  live: Live;
  unfinished: boolean;
  onLive: () => void;
}) {
  const story = STORIES[slug];
  const Scene = story ? SCENES[story.scene] : undefined;
  const box = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<"waiting" | "warming" | "live">("waiting");
  const release = useRef<(() => void) | null>(null);
  const on = useRef(true);

  useEffect(() => {
    if (!box.current) return;
    release.current = queueWarm(box.current, () => setPhase("warming"));
    return () => release.current?.();
  }, []);

  const onReady = useCallback(() => {
    release.current?.();
    setPhase("live");
    onLive();
  }, [onLive]);

  // once live, animate only while the card is on screen or about to be
  useEffect(() => {
    if (phase !== "live" || !box.current) return;
    const io = new IntersectionObserver(([e]) => (on.current = e.isIntersecting), { rootMargin: "15% 0px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [phase]);

  if (!Scene) return null;
  return (
    <div ref={box} className="absolute inset-0">
      <View className="absolute inset-0" visible={phase === "live"}>
        {phase !== "waiting" && (
          <SceneOn.Provider value={on}>
            <Scene accent={story.accent} live={live} unfinished={unfinished} />
            {phase === "warming" && <Warm onReady={onReady} />}
          </SceneOn.Provider>
        )}
      </View>
    </div>
  );
}
