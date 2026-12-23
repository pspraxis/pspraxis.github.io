"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, type RenderCallback } from "@react-three/fiber";

/**
 * Gets the mission scenes ready before the reader reaches them, one at a
 * time and nearest card first: build the objects, compile the shaders in the
 * background, then draw once into a 2 px corner so everything is already on
 * the graphics card. Doing all of them in one frame froze the page and left
 * the pictures black.
 */

interface Job {
  el: HTMLElement;
  start: () => void;
}

const jobs: Job[] = [];
let current: Job | null = null;
let timer = 0;
const listeners = new Set<(busy: boolean) => void>();
const announce = () => {
  const busy = current !== null || jobs.length > 0;
  listeners.forEach((l) => l(busy));
};

const distance = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return Math.abs(r.top + r.height / 2 - window.innerHeight / 2);
};

function next() {
  timer = 0;
  if (current || !jobs.length) return;
  jobs.sort((a, b) => distance(a.el) - distance(b.el));
  current = jobs.shift()!;
  current.start();
}

function schedule() {
  if (!timer) timer = window.setTimeout(next, 40);
}

/** Queue a card; returns a function that finishes or withdraws it. */
export function queueWarm(el: HTMLElement, start: () => void) {
  const job: Job = { el, start };
  jobs.push(job);
  announce();
  schedule();
  return () => {
    const i = jobs.indexOf(job);
    if (i >= 0) jobs.splice(i, 1);
    if (current === job) {
      current = null;
      schedule();
    }
    announce();
  };
}

/** True while any scene is still being prepared (the canvas must keep running). */
export function useWarming() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    listeners.add(setBusy);
    announce();
    return () => {
      listeners.delete(setBusy);
    };
  }, []);
  return busy;
}

/** Whether the scene around this component should be animating right now. */
export const SceneOn = createContext<React.RefObject<boolean> | null>(null);

/** useFrame for mission scenes: skips the work while the card is off screen. */
export function useSceneFrame(cb: RenderCallback) {
  const on = useContext(SceneOn);
  useFrame((state, dt, xr) => {
    if (!on || on.current) cb(state, dt, xr);
  });
}

/** Sits inside a scene, compiles and uploads it, then reports back once. */
export function Warm({ onReady }: { onReady: () => void }) {
  const step = useRef<"settle" | "compiling" | "draw" | "done">("settle");
  const frames = useRef(0);
  useFrame(({ gl, scene, camera }) => {
    if (step.current === "settle") {
      // two frames, so buffers written by the animation exist before compiling
      if (++frames.current < 2) return;
      step.current = "compiling";
      const go = () => {
        if (step.current === "compiling") step.current = "draw";
      };
      window.setTimeout(go, 6000); // never leave the queue stuck
      gl.compileAsync(scene, camera as THREE.Camera).then(go, go);
    } else if (step.current === "draw") {
      step.current = "done";
      const auto = gl.autoClear;
      gl.autoClear = false;
      gl.setViewport(0, 0, 2, 2);
      gl.setScissor(0, 0, 2, 2);
      gl.setScissorTest(true);
      gl.render(scene, camera);
      gl.setClearColor(0x000000, 0);
      gl.clear(true, true, false);
      gl.setScissorTest(false);
      gl.autoClear = auto;
      onReady();
    }
  }, 0.6);
  return null;
}
