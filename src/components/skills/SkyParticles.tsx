"use client";

/**
 * The background of the Skills pop-up, built the way Active Theory builds
 * its work pages ("Sustainable Horizons"):
 *
 * 1. Bubble streams: tens of thousands of tiny glossy bubbles flow along a
 *    few curved 3D streams. Each bubble takes its colour from the page's own
 *    space image at the spot where it sits on screen. Rendered off-screen.
 * 2. Frosted glass room: the camera looks into a glass box. Its faces show
 *    the bubble render through frosted, horizontally streaked glass (a plank
 *    grain normal map), frostier toward the edges and darker in the middle
 *    so the skill map on top stays readable. The side walls also smear the
 *    previous frame, which draws the tunnel of streaks around the border.
 * 3. Fluid cursor: a small stable-fluids simulation (advection, vorticity,
 *    pressure solve). Where the cursor stirs it, the frost clears and the
 *    bubbles are carried along; as the fluid calms, everything settles.
 * 4. Composite: a touch of RGB split, grain and vignette.
 */

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { asset } from "@/lib/asset";

type Refs = {
  stage: React.MutableRefObject<HTMLDivElement | null>;
  open: React.MutableRefObject<number>;
};

/* ======================================================================
   Fluid
   ====================================================================== */

const baseVert = /* glsl */ `
  uniform vec2 texel;
  varying vec2 vUv, vL, vR, vT, vB;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    vL = vUv - vec2(texel.x, 0.0);
    vR = vUv + vec2(texel.x, 0.0);
    vT = vUv + vec2(0.0, texel.y);
    vB = vUv - vec2(0.0, texel.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const F = {
  splat: /* glsl */ `
    uniform sampler2D uTarget;
    uniform float aspect;
    uniform vec3 color;
    uniform vec2 point;
    uniform float radius;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - point;
      p.x *= aspect;
      vec3 s = exp(-dot(p, p) / radius) * color;
      gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + s, 1.0);
    }`,
  advect: /* glsl */ `
    uniform sampler2D uVelocity;
    uniform sampler2D uSource;
    uniform vec2 texel;
    uniform float dt;
    uniform float dissipation;
    varying vec2 vUv;
    void main() {
      vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texel;
      gl_FragColor = texture2D(uSource, coord) / (1.0 + dissipation * dt);
    }`,
  curl: /* glsl */ `
    uniform sampler2D uVelocity;
    varying vec2 vUv, vL, vR, vT, vB;
    void main() {
      float L = texture2D(uVelocity, vL).y;
      float R = texture2D(uVelocity, vR).y;
      float T = texture2D(uVelocity, vT).x;
      float B = texture2D(uVelocity, vB).x;
      gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }`,
  vorticity: /* glsl */ `
    uniform sampler2D uVelocity;
    uniform sampler2D uCurl;
    uniform float curl;
    uniform float dt;
    varying vec2 vUv, vL, vR, vT, vB;
    void main() {
      float L = texture2D(uCurl, vL).x;
      float R = texture2D(uCurl, vR).x;
      float T = texture2D(uCurl, vT).x;
      float B = texture2D(uCurl, vB).x;
      float C = texture2D(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      force /= length(force) + 0.0001;
      force *= curl * C;
      force.y *= -1.0;
      vec2 v = texture2D(uVelocity, vUv).xy + force * dt;
      gl_FragColor = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
    }`,
  divergence: /* glsl */ `
    uniform sampler2D uVelocity;
    varying vec2 vUv, vL, vR, vT, vB;
    void main() {
      float L = texture2D(uVelocity, vL).x;
      float R = texture2D(uVelocity, vR).x;
      float T = texture2D(uVelocity, vT).y;
      float B = texture2D(uVelocity, vB).y;
      vec2 C = texture2D(uVelocity, vUv).xy;
      if (vL.x < 0.0) L = -C.x;
      if (vR.x > 1.0) R = -C.x;
      if (vT.y > 1.0) T = -C.y;
      if (vB.y < 0.0) B = -C.y;
      gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }`,
  clear: /* glsl */ `
    uniform sampler2D uTexture;
    uniform float value;
    varying vec2 vUv;
    void main() { gl_FragColor = value * texture2D(uTexture, vUv); }`,
  pressure: /* glsl */ `
    uniform sampler2D uPressure;
    uniform sampler2D uDivergence;
    varying vec2 vUv, vL, vR, vT, vB;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      float d = texture2D(uDivergence, vUv).x;
      gl_FragColor = vec4((L + R + B + T - d) * 0.25, 0.0, 0.0, 1.0);
    }`,
  gradient: /* glsl */ `
    uniform sampler2D uPressure;
    uniform sampler2D uVelocity;
    varying vec2 vUv, vL, vR, vT, vB;
    void main() {
      float L = texture2D(uPressure, vL).x;
      float R = texture2D(uPressure, vR).x;
      float T = texture2D(uPressure, vT).x;
      float B = texture2D(uPressure, vB).x;
      vec2 v = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
      gl_FragColor = vec4(v, 0.0, 1.0);
    }`,
};

type Pass = THREE.ShaderMaterial;

function makeFluid(aspect: number, simH: number) {
  const w = Math.round(simH * aspect);
  const h = simH;
  const texel = new THREE.Vector2(1 / w, 1 / h);
  const rt = () =>
    new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
  const pair = () => {
    const p = { read: rt(), write: rt(), swap: () => {} };
    p.swap = () => {
      const t = p.read;
      p.read = p.write;
      p.write = t;
    };
    return p;
  };
  const vel = pair();
  const dye = pair(); // r: how stirred the fluid is here (the "mask")
  const pres = pair();
  const div = rt();
  const curlRT = rt();

  const mat = (frag: string, uniforms: Record<string, THREE.IUniform>): Pass =>
    new THREE.ShaderMaterial({
      vertexShader: baseVert,
      fragmentShader: frag,
      uniforms: { texel: { value: texel }, ...uniforms },
      depthTest: false,
      depthWrite: false,
    });
  const m = {
    splat: mat(F.splat, {
      uTarget: { value: null },
      aspect: { value: aspect },
      color: { value: new THREE.Vector3() },
      point: { value: new THREE.Vector2() },
      radius: { value: 0.0018 },
    }),
    advect: mat(F.advect, {
      uVelocity: { value: null },
      uSource: { value: null },
      dt: { value: 0.016 },
      dissipation: { value: 0.3 },
    }),
    curl: mat(F.curl, { uVelocity: { value: null } }),
    vorticity: mat(F.vorticity, {
      uVelocity: { value: null },
      uCurl: { value: null },
      curl: { value: 18 },
      dt: { value: 0.016 },
    }),
    divergence: mat(F.divergence, { uVelocity: { value: null } }),
    clear: mat(F.clear, { uTexture: { value: null }, value: { value: 0.8 } }),
    pressure: mat(F.pressure, {
      uPressure: { value: null },
      uDivergence: { value: null },
    }),
    gradient: mat(F.gradient, {
      uPressure: { value: null },
      uVelocity: { value: null },
    }),
  };

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
      3,
    ),
  );
  const quad = new THREE.Mesh(geo, m.splat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const blit = (
    gl: THREE.WebGLRenderer,
    material: Pass,
    target: THREE.WebGLRenderTarget,
  ) => {
    quad.material = material;
    gl.setRenderTarget(target);
    gl.render(scene, cam);
  };

  const step = (
    gl: THREE.WebGLRenderer,
    dt: number,
    splats: { x: number; y: number; dx: number; dy: number }[],
  ) => {
    for (const s of splats) {
      m.splat.uniforms.uTarget.value = vel.read.texture;
      m.splat.uniforms.point.value.set(s.x, s.y);
      m.splat.uniforms.color.value.set(s.dx, s.dy, 0);
      m.splat.uniforms.radius.value = 0.0018;
      blit(gl, m.splat, vel.write);
      vel.swap();
      m.splat.uniforms.uTarget.value = dye.read.texture;
      m.splat.uniforms.color.value.set(
        Math.min(1, Math.hypot(s.dx, s.dy) / 900 + 0.15),
        0,
        0,
      );
      m.splat.uniforms.radius.value = 0.004;
      blit(gl, m.splat, dye.write);
      dye.swap();
    }
    m.curl.uniforms.uVelocity.value = vel.read.texture;
    blit(gl, m.curl, curlRT);
    m.vorticity.uniforms.uVelocity.value = vel.read.texture;
    m.vorticity.uniforms.uCurl.value = curlRT.texture;
    m.vorticity.uniforms.dt.value = dt;
    blit(gl, m.vorticity, vel.write);
    vel.swap();
    m.divergence.uniforms.uVelocity.value = vel.read.texture;
    blit(gl, m.divergence, div);
    m.clear.uniforms.uTexture.value = pres.read.texture;
    blit(gl, m.clear, pres.write);
    pres.swap();
    m.pressure.uniforms.uDivergence.value = div.texture;
    for (let i = 0; i < 14; i++) {
      m.pressure.uniforms.uPressure.value = pres.read.texture;
      blit(gl, m.pressure, pres.write);
      pres.swap();
    }
    m.gradient.uniforms.uPressure.value = pres.read.texture;
    m.gradient.uniforms.uVelocity.value = vel.read.texture;
    blit(gl, m.gradient, vel.write);
    vel.swap();
    m.advect.uniforms.uVelocity.value = vel.read.texture;
    m.advect.uniforms.uSource.value = vel.read.texture;
    m.advect.uniforms.dt.value = dt;
    m.advect.uniforms.dissipation.value = 0.35;
    blit(gl, m.advect, vel.write);
    vel.swap();
    m.advect.uniforms.uVelocity.value = vel.read.texture;
    m.advect.uniforms.uSource.value = dye.read.texture;
    m.advect.uniforms.dissipation.value = 1.1;
    blit(gl, m.advect, dye.write);
    dye.swap();
  };

  const clearAll = (gl: THREE.WebGLRenderer) => {
    const c = new THREE.Color();
    const a = gl.getClearAlpha();
    gl.getClearColor(c);
    gl.setClearColor(0x000000, 0);
    for (const t of [
      vel.read,
      vel.write,
      dye.read,
      dye.write,
      pres.read,
      pres.write,
      div,
      curlRT,
    ]) {
      gl.setRenderTarget(t);
      gl.clear(true, false, false);
    }
    gl.setClearColor(c, a);
  };

  const dispose = () => {
    for (const t of [
      vel.read,
      vel.write,
      dye.read,
      dye.write,
      pres.read,
      pres.write,
      div,
      curlRT,
    ])
      t.dispose();
    Object.values(m).forEach((x) => x.dispose());
    geo.dispose();
  };

  return { vel, dye, step, clearAll, dispose };
}

/* ======================================================================
   Bubble streams
   ====================================================================== */

const STREAMS: [number, number, number][][] = [
  [
    [-17, -6, -2],
    [-8, -1, 4],
    [-1, -3, 1],
    [6, 2, -3],
    [17, 7, 1],
  ],
  [
    [-17, 5, -6],
    [-7, 7, 1],
    [3, 3.5, 5],
    [10, 5, -1],
    [17, 3, -5],
  ],
  [
    [-17, -2, 5],
    [-9, -6.5, 0],
    [1, -5.5, -6],
    [9, -7.5, 2],
    [17, -3, 5],
  ],
  [
    [-15, 9, -9],
    [-4, 1.5, -3],
    [4, -1.5, -9],
    [15, -9, -5],
  ],
  [
    [17, -1, -2],
    [9, 4, 4],
    [3, 0.5, 7],
    [8, -4, 2],
    [17, -6, -6],
  ],
  [
    [-17, 1, 0],
    [-10, 2.5, 6],
    [-4, -1, 8],
    [-8, -4, 3],
    [-17, -8, -3],
  ],
];
const SAMPLES = 256;

function streamTexture() {
  const data = new Float32Array(SAMPLES * STREAMS.length * 4);
  STREAMS.forEach((pts, row) => {
    const c = new THREE.CatmullRomCurve3(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      "centripetal",
    );
    for (let i = 0; i < SAMPLES; i++) {
      const p = c.getPointAt(i / (SAMPLES - 1));
      const k = (row * SAMPLES + i) * 4;
      data[k] = p.x;
      data[k + 1] = p.y;
      data[k + 2] = p.z;
      data[k + 3] = 1;
    }
  });
  const t = new THREE.DataTexture(
    data,
    SAMPLES,
    STREAMS.length,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const bubbleVert = /* glsl */ `
  uniform sampler2D uStreams;
  uniform sampler2D uImage;
  uniform sampler2D uFluid;
  uniform float uTime;
  uniform float uPx;
  uniform float uSize;
  uniform float uImgAspect;
  uniform float uOpen;
  uniform vec2 uView;
  attribute vec4 aRand;   // stream travel offset, size, tube angle, tube radius
  attribute float aStream;
  varying vec3 vColor;
  varying float vFade;

  vec3 streamAt(float row, float t) {
    float x = t * ${SAMPLES - 1}.0;
    float i0 = floor(x);
    float f = x - i0;
    float v = (row + 0.5) / ${STREAMS.length}.0;
    vec3 a = texture2D(uStreams, vec2((i0 + 0.5) / ${SAMPLES}.0, v)).xyz;
    vec3 b = texture2D(uStreams, vec2((min(i0 + 1.0, ${SAMPLES - 1}.0) + 0.5) / ${SAMPLES}.0, v)).xyz;
    return mix(a, b, f);
  }

  void main() {
    float speed = mix(0.82, 1.21, fract(aRand.x * 7.13)) * 0.012;
    float t = fract(aRand.x + uTime * speed);
    vec3 c = streamAt(aStream, t);
    vec3 n = streamAt(aStream, min(t + 0.01, 1.0)) - c;
    vec3 tang = normalize(n + vec3(0.0001));
    vec3 side = normalize(cross(tang, vec3(0.0, 0.0, 1.0)) + vec3(0.0, 0.0001, 0.0));
    vec3 up = cross(side, tang);
    // the tube swells and thins along its length, and breathes over time
    float thick = mix(0.5, 1.5, 0.5 + 0.5 * sin(t * 18.0 + aStream * 2.0 + uTime * 0.6));
    float r = aRand.w * aRand.w * 2.1 * thick;
    float ang = aRand.z * 6.2832 + uTime * 0.15;
    vec3 p = c + (side * cos(ang) + up * sin(ang)) * r;
    // a little curl-like drift
    p += 0.35 * vec3(sin(p.y * 0.7 + uTime * 0.9 + aRand.z * 9.0), cos(p.x * 0.6 + uTime * 0.7), sin(p.x * 0.5 + p.y * 0.4 + uTime * 0.5));

    // the cursor's fluid carries bubbles along, then lets them settle back
    vec4 clip0 = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vec2 suv = clip0.xy / clip0.w * 0.5 + 0.5;
    vec2 flow = texture2D(uFluid, suv).xy;
    p.xy += flow * 0.0035 * clamp(clip0.w / 22.0, 0.5, 2.0);
    p.z -= length(flow) * 0.004;

    // the window opens: bubbles stream in from far behind
    p.z -= (1.0 - uOpen) * (20.0 + aRand.y * 30.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * mix(0.5, 1.5, aRand.y) * (22.0 / -mv.z);
    gl_PointSize = clamp(size * uPx, 1.0, 40.0);

    // colour from the space image where the bubble sits on screen
    vec2 uv = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
    float sa = uView.x / uView.y;
    vec2 iuv = vec2(uv.x, (uv.y - 0.5) * (sa / uImgAspect) + 0.5);
    vColor = texture2D(uImage, clamp(iuv, 0.0, 1.0)).rgb;
    vFade = smoothstep(-14.0, 6.0, p.z);
  }
`;

const bubbleFrag = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vFade;
  vec3 sat(vec3 c, float s) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return mix(vec3(l), c, s); }
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    q.y = -q.y;
    float r2 = dot(q, q);
    if (r2 > 1.0) discard;
    vec3 nrm = vec3(q, sqrt(1.0 - r2));
    // a glass bubble: see-through middle, bright rim, a hot highlight
    float rim = pow(1.0 - nrm.z, 1.6);
    float hl = pow(max(dot(nrm, normalize(vec3(-0.45, 0.55, 0.7))), 0.0), 26.0);
    float hl2 = pow(max(dot(nrm, normalize(vec3(0.5, -0.4, 0.6))), 0.0), 9.0) * 0.25;
    vec3 base = sat(vColor, 1.6) * 1.7 + 0.06;
    vec3 col = base * (0.45 + 0.85 * rim) + vec3(0.75, 0.9, 1.0) * rim * 0.22 + hl * 1.1 + hl2 * base;
    gl_FragColor = vec4(col * vFade, 1.0);
  }
`;

const backVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const backFrag = /* glsl */ `
  uniform sampler2D uImage;
  uniform float uImgAspect;
  uniform vec2 uView;
  uniform float uOpen;
  varying vec2 vUv;
  void main() {
    float sa = uView.x / uView.y;
    vec2 iuv = vec2(vUv.x, (vUv.y - 0.5) * (sa / uImgAspect) + 0.5);
    vec3 c = texture2D(uImage, clamp(iuv, 0.0, 1.0)).rgb;
    gl_FragColor = vec4(c * 0.32 * uOpen, 1.0);
  }
`;

/* ======================================================================
   Frosted glass room
   ====================================================================== */

/** A plank-grain normal map: long horizontal streaks, like brushed glass. */
function grainNormalTexture() {
  const N = 256;
  let s = 3;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const hgt = new Float32Array(N * N);
  // planks: bands of random height
  let y = 0;
  while (y < N) {
    const bh = 2 + Math.floor(r() * 10);
    const base = r();
    const phase = r() * 100;
    for (let j = y; j < Math.min(N, y + bh); j++) {
      for (let x = 0; x < N; x++) {
        const grain =
          Math.sin((x / N) * Math.PI * 2 * 3 + phase + j * 0.3) * 0.15 +
          Math.sin((x / N) * Math.PI * 2 * 11 + phase * 2) * 0.06;
        hgt[j * N + x] = base + grain + (r() - 0.5) * 0.05;
      }
    }
    y += bh;
  }
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let x = 0; x < N; x++) {
      const l = hgt[j * N + ((x - 1 + N) % N)];
      const rr = hgt[j * N + ((x + 1) % N)];
      const d = hgt[((j - 1 + N) % N) * N + x];
      const u = hgt[((j + 1) % N) * N + x];
      const nx = (l - rr) * 2.0;
      const ny = (d - u) * 2.0;
      const len = Math.hypot(nx, ny, 1);
      const k = (j * N + x) * 4;
      data[k] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[k + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[k + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const roomVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vONormal;
  varying float vSide;
  void main() {
    vUv = uv;
    vPos = position;
    vONormal = normal;
    vSide = clamp(abs(normal.x) + abs(normal.y), 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const roomFrag = /* glsl */ `
  uniform sampler2D tRefraction;
  uniform sampler2D tPrev;
  uniform sampler2D tNormal;
  uniform sampler2D tFluid;
  uniform sampler2D tFluidMask;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uOpen;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vONormal;
  varying float vSide;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    vec2 suv = gl_FragCoord.xy / uRes;
    vec2 flow = texture2D(tFluid, suv).xy;
    float mask = smoothstep(0.0, 1.0, texture2D(tFluidMask, suv).r);
    // where the fluid moves, the frost melts away
    float clear = clamp(pow(length(flow) * 0.009, 1.6) + mask * 0.55, 0.0, 1.0);

    vec3 nrm = texture2D(tNormal, vUv * vec2(6.0, 6.0)).rgb * 2.0 - 1.0;
    float frost = smoothstep(-0.2, 0.6, length(suv - 0.5));
    frost *= 2.0 + (noise(suv * 3.0 + uTime * 0.25) - 0.5) * 2.0;

    vec2 ruv = suv + 0.035 * nrm.xy * frost * (1.0 - clear) + flow * 0.00025;
    // frosted: average a few taps along the streak grain
    vec3 col = vec3(0.0);
    for (int i = -2; i <= 2; i++) {
      vec2 o = vec2(float(i) * 0.006 * frost * (1.0 - clear), 0.0);
      col += texture2D(tRefraction, clamp(ruv + o, 0.001, 0.999)).rgb;
    }
    col *= 0.2 * 1.55;

    // darker middle so the chart on top reads clearly
    vec2 sq = (suv - 0.5) * vec2(uRes.x / uRes.y, 1.0) / vec2(1.25, 0.75);
    col *= mix(mix(0.55, 1.0, smoothstep(0.2, 0.62, length(sq))), 1.0, clear * 0.6);

    // side walls: smear the previous frame outward, the streak tunnel
    if (vSide > 0.5) {
      vec2 p2 = suv;
      float d = vPos.z; // -0.5 (back) .. 0.5 (front)
      if (vONormal.x > 0.5) p2.x = mix(0.0, 0.5, d + 0.5);
      else if (vONormal.x < -0.5) p2.x = mix(1.0, 0.5, d + 0.5);
      else if (vONormal.y > 0.5) p2.y = mix(0.0, 0.5, d + 0.5);
      else if (vONormal.y < -0.5) p2.y = mix(1.0, 0.5, d + 0.5);
      p2 += 0.02 * nrm.xy * (1.0 - clear) + flow * 0.0003;
      col = mix(col, texture2D(tPrev, clamp(p2, 0.001, 0.999)).rgb * 1.05, 0.42 * (1.0 - mask));
    }

    // darken toward the box's edges and corners
    float ex = smoothstep(0.5, 0.42, abs(vPos.x));
    float ey = smoothstep(0.5, 0.42, abs(vPos.y));
    col *= clamp(ex * ey + 0.78, 0.78, 1.0);
    col *= 1.0 + clear * 0.25;

    gl_FragColor = vec4(col * uOpen, 1.0);
  }
`;

const compVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const compFrag = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform vec2 uRes;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 d = (vUv - 0.5);
    float amt = 0.0025 * length(d) * 2.0;
    vec3 c;
    c.r = texture2D(tDiffuse, vUv + d * amt * 2.0).r;
    c.g = texture2D(tDiffuse, vUv).g;
    c.b = texture2D(tDiffuse, vUv - d * amt * 2.0).b;
    // cool, deep grade that sits with the site's black and ice blue
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 tint = mix(vec3(0.01, 0.025, 0.04), vec3(0.62, 0.82, 1.0), l);
    c = mix(c, tint * (0.7 + l), 0.2);
    c *= 1.0 - smoothstep(0.5, 1.0, length(d * vec2(1.0, 1.25))) * 0.4;
    c += (hash(vUv * uRes + fract(uTime) * 100.0) - 0.5) * 0.045;
    gl_FragColor = vec4(c, 1.0);
  }
`;

/* ======================================================================
   Scene
   ====================================================================== */

function Horizon({
  refs,
  tier,
  still,
}: {
  refs: Refs;
  tier: GpuTier;
  still: boolean;
}) {
  const { gl, size } = useThree();
  const image = useLoader(THREE.TextureLoader, asset("/video/space2.jpg"));
  useEffect(() => {
    image.colorSpace = THREE.NoColorSpace;
    image.minFilter = THREE.LinearFilter;
    image.generateMipmaps = false;
    image.needsUpdate = true;
  }, [image]);
  const imgAspect = useMemo(() => {
    const im = image.image as HTMLImageElement | undefined;
    return im && im.width ? im.width / im.height : 16 / 9;
  }, [image]);

  const W = size.width;
  const H = size.height;
  const aspect = W / H;

  const fluid = useMemo(() => makeFluid(aspect, 128), [aspect]);
  const fluidReady = useRef(false);
  useEffect(() => () => fluid.dispose(), [fluid]);

  /* bubble pass */
  const bubbles = useMemo(() => {
    const count = tier >= 3 ? 42000 : tier === 2 ? 26000 : 12000;
    const pos = new Float32Array(count * 3);
    const rnd = new Float32Array(count * 4);
    const stream = new Float32Array(count);
    let s = 9;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      rnd[i * 4] = r();
      rnd[i * 4 + 1] = Math.pow(r(), 1.8);
      rnd[i * 4 + 2] = r();
      rnd[i * 4 + 3] = r();
      stream[i] = Math.floor(r() * STREAMS.length);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 4));
    geo.setAttribute("aStream", new THREE.BufferAttribute(stream, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const streams = streamTexture();
    const mat = new THREE.ShaderMaterial({
      vertexShader: bubbleVert,
      fragmentShader: bubbleFrag,
      depthTest: true,
      depthWrite: true,
      uniforms: {
        uStreams: { value: streams },
        uImage: { value: image },
        uFluid: { value: null },
        uTime: { value: 0 },
        uPx: { value: 1 },
        uSize: { value: 5.2 },
        uImgAspect: { value: imgAspect },
        uOpen: { value: 0 },
        uView: { value: new THREE.Vector2(W, H) },
      },
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    const backMat = new THREE.ShaderMaterial({
      vertexShader: backVert,
      fragmentShader: backFrag,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uImage: { value: image },
        uImgAspect: { value: imgAspect },
        uView: { value: new THREE.Vector2(W, H) },
        uOpen: { value: 0 },
      },
    });
    const backGeo = new THREE.BufferGeometry();
    backGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
        3,
      ),
    );
    backGeo.setAttribute(
      "uv",
      new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2),
    );
    const back = new THREE.Mesh(backGeo, backMat);
    back.frustumCulled = false;
    back.renderOrder = -1;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#020305");
    scene.add(back, points);
    const cam = new THREE.PerspectiveCamera(35, aspect, 0.5, 120);
    cam.position.set(0, 0, 22);
    cam.lookAt(0, 0, 0);
    return { geo, mat, points, streams, backMat, backGeo, scene, cam };
  }, [tier, image, imgAspect, aspect, W, H]);
  useEffect(
    () => () => {
      bubbles.geo.dispose();
      bubbles.mat.dispose();
      bubbles.streams.dispose();
      bubbles.backMat.dispose();
      bubbles.backGeo.dispose();
    },
    [bubbles],
  );

  /* render targets */
  const targets = useMemo(() => {
    const pr = Math.min(gl.getPixelRatio(), 1.5);
    const opts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    };
    const bubbleRT = new THREE.WebGLRenderTarget(
      Math.round(W * pr * 0.75),
      Math.round(H * pr * 0.75),
      {
        ...opts,
        depthBuffer: true,
      },
    );
    const frame = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(Math.round(W * pr), Math.round(H * pr), {
          ...opts,
          depthBuffer: true,
        }),
    );
    return { bubbleRT, frame, pr };
  }, [gl, W, H]);
  useEffect(
    () => () => {
      targets.bubbleRT.dispose();
      targets.frame.forEach((t) => t.dispose());
    },
    [targets],
  );

  /* glass room */
  const room = useMemo(() => {
    const normal = grainNormalTexture();
    const mat = new THREE.ShaderMaterial({
      vertexShader: roomVert,
      fragmentShader: roomFrag,
      side: THREE.BackSide,
      uniforms: {
        tRefraction: { value: targets.bubbleRT.texture },
        tPrev: { value: targets.frame[1].texture },
        tNormal: { value: normal },
        tFluid: { value: null },
        tFluidMask: { value: null },
        uRes: { value: new THREE.Vector2(W * targets.pr, H * targets.pr) },
        uTime: { value: 0 },
        uOpen: { value: 0 },
      },
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    box.scale.set(aspect * 5, 5, 5);
    const scene = new THREE.Scene();
    scene.add(box);
    const cam = new THREE.PerspectiveCamera(40, aspect, 0.1, 60);
    cam.position.set(0, 0, 7.3);
    cam.lookAt(0, 0, -10);
    return { normal, mat, box, scene, cam };
  }, [targets, aspect, W, H]);
  useEffect(
    () => () => {
      room.normal.dispose();
      room.mat.dispose();
      room.box.geometry.dispose();
    },
    [room],
  );

  /* composite to screen */
  const comp = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: compVert,
      fragmentShader: compFrag,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uRes: { value: new THREE.Vector2(W, H) },
      },
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
        3,
      ),
    );
    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { mat, geo, scene, cam };
  }, [W, H]);
  useEffect(
    () => () => {
      comp.mat.dispose();
      comp.geo.dispose();
    },
    [comp],
  );

  /* pointer */
  const mouse = useRef({
    x: 0.5,
    y: 0.5,
    px: 0.5,
    py: 0.5,
    on: false,
    nx: 0,
    ny: 0,
    cx: 0,
    cy: 0,
    init: false,
  });
  useEffect(() => {
    const m = mouse.current;
    const onMove = (e: PointerEvent) => {
      const st = refs.stage.current;
      if (!st) return;
      const r = st.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = 1 - (e.clientY - r.top) / r.height;
      m.on = x >= 0 && y >= 0 && x <= 1 && y <= 1;
      m.x = x;
      m.y = y;
      if (!m.init) {
        m.px = x;
        m.py = y;
        m.init = true;
      }
    };
    const off = () => (m.on = false);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", off);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", off);
    };
  }, [refs]);

  const cur = useRef(0);

  // priority 1: this component does all the drawing itself
  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const t = still ? 0 : state.clock.elapsedTime;
    const open = refs.open.current;

    if (!fluidReady.current) {
      fluid.clearAll(gl);
      fluidReady.current = true;
    }

    // fluid: splat the cursor's motion since last frame
    const m = mouse.current;
    const splats: { x: number; y: number; dx: number; dy: number }[] = [];
    if (m.on && !still && open > 0.9) {
      const dx = m.x - m.px;
      const dy = m.y - m.py;
      const moved = Math.hypot(dx * aspect, dy);
      if (moved > 0.0005) {
        // spread long moves over several splats, so the wake is continuous
        const n = Math.min(6, Math.ceil(moved / 0.015));
        for (let i = 1; i <= n; i++) {
          splats.push({
            x: m.px + (dx * i) / n,
            y: m.py + (dy * i) / n,
            dx: (dx * 5200) / n,
            dy: (dy * 5200) / n,
          });
        }
      }
    }
    m.px = m.x;
    m.py = m.y;
    fluid.step(gl, dt, splats);
    const vel = fluid.vel.read.texture;
    const mask = fluid.dye.read.texture;

    // bubbles, with a slow camera drift that follows the cursor
    m.nx += ((m.on ? m.x - 0.5 : 0) - m.nx) * 0.04;
    m.ny += ((m.on ? m.y - 0.5 : 0) - m.ny) * 0.04;
    const bc = bubbles.cam;
    bc.position.set(m.nx * 3.0, m.ny * 2.0, 22);
    bc.lookAt(0, 0, 5);
    const bu = bubbles.mat.uniforms;
    bu.uTime.value = t;
    bu.uFluid.value = vel;
    bu.uPx.value = targets.pr * 0.75;
    bu.uOpen.value = open;
    bubbles.backMat.uniforms.uOpen.value = open;
    gl.setRenderTarget(targets.bubbleRT);
    gl.clear();
    gl.render(bubbles.scene, bc);

    // glass room into this frame's buffer, reading the previous one
    const a = targets.frame[cur.current];
    const b = targets.frame[1 - cur.current];
    const ru = room.mat.uniforms;
    ru.tPrev.value = b.texture;
    ru.tFluid.value = vel;
    ru.tFluidMask.value = mask;
    ru.uTime.value = t;
    ru.uOpen.value = open;
    room.cam.position.set(m.nx * 0.35, m.ny * 0.2, 7.3);
    room.cam.lookAt(0, 0, -10);
    gl.setRenderTarget(a);
    gl.clear();
    gl.render(room.scene, room.cam);

    // composite to the screen
    comp.mat.uniforms.tDiffuse.value = a.texture;
    comp.mat.uniforms.uTime.value = t;
    gl.setRenderTarget(null);
    gl.render(comp.scene, comp.cam);
    cur.current = 1 - cur.current;
  }, 1);

  return null;
}

export default function SkyParticles({
  refs,
  tier,
  still,
}: {
  refs: Refs;
  tier: GpuTier;
  still: boolean;
}) {
  return (
    <Canvas
      className="!absolute inset-0"
      style={{ pointerEvents: "none" }}
      dpr={tier >= 3 ? [1, 1.5] : tier === 2 ? [1, 1.25] : 1}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
        stencil: false,
        depth: true,
      }}
      onCreated={({ gl }) => gl.setClearColor("#030304")}
    >
      <AutoDpr tier={tier} />
      <React.Suspense fallback={null}>
        <Horizon refs={refs} tier={tier} still={still} />
      </React.Suspense>
    </Canvas>
  );
}
