"use client";

/** Falling snow: a box of flakes that travels with the visitor. */

import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { AIR_END, AIR_GLSL, type Air } from "./atmosphere";

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uEye;
uniform float uTime, uDpr, uSnow, uBox, uScale;
varying float vA;
varying vec3 vWp;
void main() {
  vec3 p = position * uBox;
  float speed = 0.75 + aSeed.x * 0.75;
  p.y -= uTime * speed * 1.25;
  p.x += uTime * 0.75 + sin(uTime * (0.5 + aSeed.y) + aSeed.z * 40.0) * 0.55;
  p.z += uTime * 0.28 + cos(uTime * (0.4 + aSeed.z) + aSeed.y * 40.0) * 0.55;
  p = uEye + mod(p - uEye, uBox) - uBox * 0.5;
  vWp = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  float size = (0.022 + 0.035 * aSeed.w * aSeed.w) * uScale / max(d, 0.4) * uDpr;
  // flakes thinner than a pixel fade out rather than flicker
  vA = step(aSeed.x * 0.98, uSnow) * smoothstep(uBox * 0.5, uBox * 0.32, length(p - uEye)) * smoothstep(0.5, 1.8, d) * min(1.0, size / 1.4);
  gl_PointSize = clamp(size, 1.4, 15.0 * uDpr);
  gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
${AIR_GLSL}
varying float vA;
varying vec3 vWp;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  vec3 v = normalize(vWp - cameraPosition);
  vec3 c = uAmb * 1.15 + uKey * (0.16 + 0.5 * pow(max(dot(v, uKeyDir), 0.0), 4.0)) + vec3(0.02, 0.025, 0.035);
  gl_FragColor = vec4(applyAir(c, vWp), smoothstep(1.0, 0.25, r) * vA * 0.85);
  ${AIR_END}
}`;

export function Snow({ air, amount, count }: { air: Air; amount: { value: number }; count: number }) {
  const { gl, size } = useThree();
  const layers = useMemo(() => {
    const make = (n: number, box: number, seed: string) => {
      const r = rng(seed);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, () => r()), 3));
      g.setAttribute("aSeed", new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4));
      const m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { ...air, uEye: { value: new THREE.Vector3() }, uDpr: { value: 1 }, uSnow: amount, uBox: { value: box }, uScale: { value: 900 } },
        transparent: true,
        depthWrite: false,
      });
      return { g, m };
    };
    // a near box for flakes you can follow, a wide one for the air over the island
    return [make(Math.round(count * 0.55), 30, "near"), make(Math.round(count * 0.45), 130, "wide")];
  }, [air, amount, count]);
  useEffect(
    () => () =>
      layers.forEach((l) => {
        l.g.dispose();
        l.m.dispose();
      }),
    [layers],
  );
  useFrame(({ camera }) => {
    layers.forEach((l, i) => {
      l.m.uniforms.uEye.value.copy(camera.position);
      l.m.uniforms.uDpr.value = gl.getPixelRatio();
      l.m.uniforms.uScale.value = size.height * 1.25 * (i ? 2.1 : 1);
    });
  });
  return (
    <>
      {layers.map((l, i) => (
        <points key={i} geometry={l.g} material={l.m} renderOrder={7} frustumCulled={false} />
      ))}
    </>
  );
}
