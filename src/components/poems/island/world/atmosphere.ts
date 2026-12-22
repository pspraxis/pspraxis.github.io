/**
 * Light and air. One clock drives the sun, the moon, the colour of the sky,
 * the haze and the snow, through a single set of shader uniforms that every
 * material in the scene shares. Change the hour and the whole world follows.
 */

import * as THREE from "three";
import { perlin, smooth } from "./terrain";

/* ── Noise texture shared by every surface ──────────────────────────────── */

/** Tiling noise: R height, G/B its slope, A a second, coarser field. */
export function makeNoise(size = 512): THREE.DataTexture {
  const a = new Float32Array(size * size);
  const b = new Float32Array(size * size);
  const fill = (out: Float32Array, base: number, oct: number, ridged: boolean, off: number) => {
    let lo = 1e9;
    let hi = -1e9;
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        let s = 0;
        let amp = 0.5;
        let p = base;
        for (let o = 0; o < oct; o++) {
          // the offset is in whole cells, so the tile still closes
          const v = perlin((i / size) * p + off + o * 7, (j / size) * p + off + o * 13, p);
          s += amp * (ridged ? 0.5 - Math.abs(v) : v);
          amp *= 0.52;
          p *= 2;
        }
        out[j * size + i] = s;
        lo = Math.min(lo, s);
        hi = Math.max(hi, s);
      }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  };
  fill(a, 8, 5, false, 0);
  fill(b, 4, 5, true, 3);
  const d = new Uint8Array(size * size * 4);
  const at = (i: number, j: number) => a[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const q = (j * size + i) * 4;
      d[q] = at(i, j) * 255;
      d[q + 1] = Math.min(255, Math.max(0, 127.5 + (at(i + 1, j) - at(i - 1, j)) * 1150));
      d[q + 2] = Math.min(255, Math.max(0, 127.5 + (at(i, j + 1) - at(i, j - 1)) * 1150));
      d[q + 3] = b[j * size + i] * 255;
    }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* ── Shared uniforms ────────────────────────────────────────────────────── */

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });

export function makeAir(noise: THREE.Texture) {
  return {
    uTime: { value: 0 },
    uNoise: { value: noise },
    uSun: v3(0, 1, 0),
    uMoon: v3(0, 1, 0),
    uZen: v3(),
    uHor: v3(),
    uGlow: v3(),
    uMoonGlow: v3(),
    /** the brighter of sun and moon: direction and light */
    uKeyDir: v3(0, 1, 0),
    uKey: v3(),
    uAmb: v3(),
    uNight: { value: 0 },
    /** 0..1 how much snow lies on things */
    uCover: { value: 0 },
    uMist: { value: 0.006 },
    uHaze: { value: 0.0004 },
    uSkyRot: { value: new THREE.Matrix3() },
  };
}
export type Air = ReturnType<typeof makeAir>;

/* ── The clock ──────────────────────────────────────────────────────────── */

type V = [number, number, number];
interface Key {
  e: number; // height of the sun: sin(elevation)
  zen: V;
  hor: V;
  glow: V;
  key: V;
  amb: V;
}
// linear light, tuned for ACES tone mapping
const KEYS: Key[] = [
  { e: -0.32, zen: [0.0035, 0.0075, 0.021], hor: [0.016, 0.034, 0.072], glow: [0, 0, 0], key: [0, 0, 0], amb: [0.05, 0.08, 0.15] },
  { e: -0.14, zen: [0.012, 0.03, 0.095], hor: [0.075, 0.1, 0.2], glow: [0.32, 0.1, 0.08], key: [0, 0, 0], amb: [0.07, 0.1, 0.2] },
  { e: -0.02, zen: [0.045, 0.1, 0.27], hor: [0.2, 0.155, 0.22], glow: [1.7, 0.5, 0.1], key: [0.5, 0.18, 0.07], amb: [0.2, 0.21, 0.34] },
  { e: 0.12, zen: [0.08, 0.2, 0.48], hor: [0.3, 0.29, 0.36], glow: [1.45, 0.62, 0.17], key: [2.9, 1.65, 0.78], amb: [0.36, 0.42, 0.56] },
  { e: 0.45, zen: [0.085, 0.235, 0.6], hor: [0.5, 0.67, 0.86], glow: [0.75, 0.66, 0.5], key: [3.7, 3.2, 2.6], amb: [0.5, 0.62, 0.8] },
  { e: 0.8, zen: [0.075, 0.22, 0.6], hor: [0.48, 0.67, 0.9], glow: [0.7, 0.66, 0.56], key: [4, 3.7, 3.25], amb: [0.55, 0.68, 0.86] },
];
const MOON_KEY: V = [0.36, 0.48, 0.74];

export function sunDirection(hour: number, out: THREE.Vector3) {
  const a = ((hour - 6.2) / 12.6) * Math.PI;
  return out.set(Math.cos(a), Math.sin(a) * 0.82, 0.62 * Math.sin(a) - 0.3).normalize();
}

export function moonDirection(hour: number, out: THREE.Vector3) {
  // climbs behind the right-hand mountains at dusk, stands over the cliff late at night
  const a = (((hour - 17 + 24) % 24) / 15) * Math.PI;
  return out.set(Math.cos(a) * 0.95, Math.sin(a) * 0.5 - 0.02, -0.72).normalize();
}

const POLE = new THREE.Vector3(0.1, 0.62, -0.78).normalize();
const m4 = new THREE.Matrix4();

export function setHour(air: Air, hour: number, snow: number) {
  const sun = sunDirection(hour, air.uSun.value);
  const moon = moonDirection(hour, air.uMoon.value);
  let i = 0;
  while (i < KEYS.length - 2 && sun.y > KEYS[i + 1].e) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = Math.min(1, Math.max(0, (sun.y - a.e) / (b.e - a.e)));
  const put = (u: { value: THREE.Vector3 }, p: V, q: V) => u.value.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
  put(air.uZen, a.zen, b.zen);
  put(air.uHor, a.hor, b.hor);
  put(air.uGlow, a.glow, b.glow);
  put(air.uAmb, a.amb, b.amb);

  const night = smooth(-0.02, -0.26, sun.y);
  const moonUp = smooth(0, 0.14, moon.y);
  air.uNight.value = night;
  // a falling-snow sky is softer and greyer
  const grey = snow * snow * 0.4;
  const l = (air.uHor.value.x + air.uHor.value.y + air.uHor.value.z) / 3;
  air.uZen.value.lerp(new THREE.Vector3(l, l, l * 1.08), grey * 0.6);
  air.uGlow.value.multiplyScalar(1 - grey);
  air.uMoonGlow.value.set(0.05, 0.075, 0.13).multiplyScalar(moonUp * (0.25 + 0.75 * night));

  if (sun.y > -0.05) {
    air.uKeyDir.value.copy(sun);
    put(air.uKey, a.key, b.key);
    air.uKey.value.multiplyScalar(smooth(-0.05, 0.05, sun.y) * (1 - grey * 0.7));
  } else {
    air.uKeyDir.value.copy(moon);
    air.uKey.value.set(...MOON_KEY).multiplyScalar(moonUp * smooth(-0.05, -0.17, sun.y) * (1 - grey * 0.4));
  }
  // grazing light would stretch shadows across the whole island
  if (air.uKeyDir.value.y < 0.09) {
    air.uKeyDir.value.y = 0.09;
    air.uKeyDir.value.normalize();
  }
  air.uAmb.value.x += 0.012 * moonUp * night;
  air.uAmb.value.y += 0.018 * moonUp * night;
  air.uAmb.value.z += 0.03 * moonUp * night;

  air.uCover.value = 0.01 + snow * 0.13;
  air.uMist.value = 0.0032 + snow * snow * 0.005 + 0.0015 * smooth(0.25, 0, Math.abs(sun.y));
  air.uHaze.value = 0.00026 + snow * snow * 0.0008;
  m4.makeRotationAxis(POLE, (((hour - 22 + 36) % 24) - 12) * 0.13);
  air.uSkyRot.value.setFromMatrix4(m4).transpose();
}

/* ── GLSL shared by all materials ───────────────────────────────────────── */

export const AIR_GLSL = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise;
uniform vec3 uSun, uMoon, uZen, uHor, uGlow, uMoonGlow, uKeyDir, uKey, uAmb;
uniform float uNight, uCover, uMist, uHaze;

vec3 airColor(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uHor, uZen, 1.0 - exp(-y * 3.4));
  float s = max(dot(d, uSun), 0.0);
  float low = exp(-y * 4.5);
  c += uGlow * (pow(s, 3.0) * 0.38 * low + pow(s, 22.0) * 0.32 + pow(s, 240.0) * 0.7);
  float m = max(dot(d, uMoon), 0.0);
  c += uMoonGlow * (pow(m, 5.0) * 0.7 + pow(m, 50.0) * 1.4 + pow(m, 600.0) * 2.5);
  return c;
}

vec3 applyAir(vec3 c, vec3 wp) {
  vec3 v = wp - cameraPosition;
  float L = length(v);
  vec3 d = v / max(L, 1e-4);
  float q = 0.022 * v.y;
  float slab = abs(q) < 1e-3 ? 1.0 : (1.0 - exp(-q)) / q;
  float I = L * exp(-0.022 * (cameraPosition.y + 70.0)) * slab;
  float f = 1.0 - exp(-(L * uHaze + I * uMist));
  vec3 fd = normalize(vec3(d.x, max(d.y, 0.02), d.z));
  // lit haze takes the sky's colour, but not the glare around the sun
  vec3 far = airColor(fd);
  float s = max(dot(fd, uSun), 0.0);
  far -= uGlow * (pow(s, 22.0) * 0.2 + pow(s, 240.0) * 0.62 + pow(s, 3.0) * 0.2);
  return mix(c, max(far, 0.0), f);
}

// broad patches of lying snow, the same for ground, grass and paths
float snowPatch(vec3 p) {
  float s = texture2D(uNoise, p.xz * 0.013).r * 0.62 + texture2D(uNoise, p.xz * 0.06 + 0.3).r * 0.38;
  return smoothstep(0.55, 0.63, s + uCover * 1.15 + clamp((p.y - 7.0) * 0.022, 0.0, 0.26));
}

vec4 triNoise(vec3 p, vec3 n, out vec3 g) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
  vec4 a = texture2D(uNoise, p.zy);
  vec4 b = texture2D(uNoise, p.xz);
  vec4 c = texture2D(uNoise, p.xy);
  vec2 A = a.yz * 2.0 - 1.0, B = b.yz * 2.0 - 1.0, C = c.yz * 2.0 - 1.0;
  g = vec3(0.0, A.y, A.x) * w.x + vec3(B.x, 0.0, B.y) * w.y + vec3(C.x, C.y, 0.0) * w.z;
  return a * w.x + b * w.y + c * w.z;
}
`;

type Patch = {
  /** GLSL that may change `diffuseColor.rgb`, `airN` (world normal) and `airRough` */
  color?: string;
  head?: string;
  vertexHead?: string;
  /** GLSL run on `transformed` in object space */
  vertex?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** keep the authored normals on back faces (foliage) */
  softBack?: boolean;
  /** GLSL that may change `outgoingLight` before the air is applied */
  light?: string;
};

/** Adds the shared air, a world position and a world normal to a standard material. */
export function withAir<T extends THREE.MeshStandardMaterial>(mat: T, air: Air, p: Patch = {}): T {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, p.uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nuniform float uTime;\n${p.vertexHead ?? ""}`)
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        ${p.vertex ?? ""}
        vec4 airW = vec4(transformed, 1.0);
        vec3 airWn = objectNormal;
        #ifdef USE_INSTANCING
          airW = instanceMatrix * airW;
          airWn = mat3(instanceMatrix) * airWn;
        #endif
        vWp = (modelMatrix * airW).xyz;
        vWn = mat3(modelMatrix) * airWn;
        #include <project_vertex>`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\n${AIR_GLSL}\n${p.head ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 airN = normalize(vWn);\nfloat airRough = 1.0;\n${p.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= airRough;")
      .replace("#include <tonemapping_fragment>", `gl_FragColor.rgb = applyAir(gl_FragColor.rgb, vWp);\n${SAFE}\n#include <tonemapping_fragment>`);
    if (p.softBack) {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;",
      );
    } else {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(airN, 0.0)).xyz);",
      );
    }
    if (p.light) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `${p.light}\n#include <opaque_fragment>`);
  };
  // materials with different patches must not share a compiled program
  const key = JSON.stringify([p.color, p.head, p.vertex, p.vertexHead, p.softBack, p.light]);
  mat.customProgramCacheKey = () => key;
  return mat;
}

// One bad pixel would spread through the bloom and blacken the whole picture.
const SAFE = /* glsl */ `
if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0.0);
gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 200.0);`;

/** Ending for hand-written shaders: safety, tone mapping, output colour. */
export const AIR_END = /* glsl */ `
${SAFE}
#include <tonemapping_fragment>
#include <colorspace_fragment>`;
