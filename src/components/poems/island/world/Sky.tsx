"use client";

/** The dome: gradient, clouds, the Milky Way, stars, meteors and the moon. */

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { AIR_END, AIR_GLSL, type Air } from "./atmosphere";

// The galaxy at 22:00: its centre sits low over the left-hand mountains and
// the band climbs steeply over the cliff.
const CORE = new THREE.Vector3(-0.3, 0.2, -0.93).normalize();
const ALONG = new THREE.Vector3(0.3, 0.93, 0.05).addScaledVector(CORE, -new THREE.Vector3(0.3, 0.93, 0.05).dot(CORE)).normalize();
const NORTH = new THREE.Vector3().crossVectors(CORE, ALONG).normalize();

const FULL_QUAD = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Painted once into a wide texture, so the detail costs nothing per frame. */
const GALAXY = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 uCore, uAlong, uNorth;
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fb(vec3 p, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++) { if (i >= o) break; s += a * vn(p); p = p * 2.07 + 11.3; a *= 0.52; } return s; }
void main() {
  float lon = (vUv.x - 0.5) * 6.2831853;
  float lat = (vUv.y - 0.5) * 3.14159265;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  float b = asin(clamp(dot(d, uNorth), -1.0, 1.0));
  float l = atan(dot(d, uAlong), dot(d, uCore));
  vec3 w = d + 0.16 * (vec3(fb(d * 4.0, 5), fb(d * 4.0 + 9.0, 5), fb(d * 4.0 + 21.0, 5)) - 0.5);
  float bulge = exp(-l * l * 2.6);
  float bb = b + (fb(w * 3.0, 4) - 0.5) * 0.07;
  float disk = exp(-pow(abs(bb) / (0.06 + 0.085 * bulge), 1.25));
  float wide = exp(-pow(abs(b) / (0.2 + 0.12 * bulge), 1.5));
  // star clouds: bright knots and fainter gaps along the band
  float clumps = 0.3 + 1.5 * pow(fb(w * 11.0, 7), 1.7) + 0.9 * smoothstep(0.5, 0.8, fb(w * 5.0 + 5.0, 6));
  // dust: thin threads that branch off a broken central lane
  float r1 = 1.0 - abs(fb(w * 9.0 + 3.0, 8) * 2.0 - 1.0);
  float r2 = 1.0 - abs(fb(w * 21.0 + 13.0, 7) * 2.0 - 1.0);
  float threads = smoothstep(0.8, 0.98, r1) * 0.75 + smoothstep(0.78, 0.98, r2) * 0.45;
  threads *= exp(-pow(abs(bb) / 0.13, 2.0));
  float off = bb + 0.01 + (fb(w * 13.0, 6) - 0.5) * 0.17 + (fb(w * 4.0 + 31.0, 4) - 0.5) * 0.12;
  float rift = exp(-pow(abs(off) / 0.015, 1.3)) * smoothstep(0.44, 0.66, fb(w * 7.0 + 40.0, 6) + bulge * 0.1);
  float murk = smoothstep(0.52, 0.8, fb(w * 15.0 + 60.0, 8)) * exp(-pow(abs(off) / 0.055, 2.0));
  float dust = clamp(threads * 0.85 + rift * 0.7 + murk * 0.6, 0.0, 1.0);
  vec3 warm = vec3(1.0, 0.74, 0.5), cool = vec3(0.4, 0.57, 1.0);
  vec3 c = mix(cool, warm, clamp(bulge * disk * disk * 1.3, 0.0, 1.0)) * disk * clumps * (0.5 + 0.8 * bulge);
  c += mix(cool, vec3(0.72, 0.66, 0.9), bulge) * wide * 0.075;
  c *= mix(vec3(1.0), vec3(0.2, 0.13, 0.12), dust);
  c += vec3(0.2, 0.08, 0.055) * dust * disk * (0.05 + 0.12 * bulge);
  // fine grain of stars too faint to see one by one
  c *= 0.45 + 0.7 * fb(d * 60.0, 3) + 0.55 * pow(fb(d * 170.0, 2), 1.5);
  float pin = vn(d * 520.0) * vn(d * 310.0 + 7.0);
  c += mix(cool, vec3(1.0, 0.93, 0.84), 0.6) * pow(pin, 5.0) * 7.0 * (0.03 + disk * (0.4 + clumps) * (1.0 - 0.75 * dust));
  // rose emission clouds, small and close to the plane
  float hii = pow(smoothstep(0.6, 0.84, fb(w * 13.0 + 70.0, 6)), 2.0) * exp(-pow(abs(b) / 0.08, 2.0));
  c += vec3(0.85, 0.2, 0.34) * hii * 0.55;
  gl_FragColor = vec4(clamp(c, 0.0, 8.0), 1.0);
}`;

function useGalaxy(width: number) {
  const gl = useThree((s) => s.gl);
  const rt = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
    t.texture.wrapS = THREE.RepeatWrapping;
    return t;
  }, [width]);
  useEffect(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: FULL_QUAD,
      fragmentShader: GALAXY,
      uniforms: { uCore: { value: CORE }, uAlong: { value: ALONG }, uNorth: { value: NORTH } },
      depthTest: false,
      depthWrite: false,
    });
    const geo = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    scene.add(quad);
    const old = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    gl.render(scene, new THREE.Camera());
    gl.setRenderTarget(old);
    mat.dispose();
    geo.dispose();
    return () => rt.dispose();
  }, [gl, rt]);
  return rt.texture;
}

const DOME_VERT = /* glsl */ `
varying vec3 vD;
void main() {
  vD = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const DOME_FRAG = /* glsl */ `
varying vec3 vD;
${AIR_GLSL}
uniform sampler2D uGalaxy;
uniform mat3 uSkyRot;
uniform float uSnow;
uniform vec3 uMetA, uMetB;
uniform float uMet;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 d = normalize(vD);
  vec3 c = airColor(d);
  float up = smoothstep(-0.02, 0.28, d.y);

  // the galaxy
  vec3 g = uSkyRot * d;
  vec2 uv = vec2(atan(g.x, g.z) / 6.2831853 + 0.5, asin(clamp(g.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  float moonWash = 1.0 - 0.75 * pow(max(dot(d, uMoon), 0.0), 14.0);
  c += texture2D(uGalaxy, uv).rgb * 0.5 * uNight * up * moonWash * (1.0 - uSnow * uSnow * 0.6);

  // a meteor now and then
  if (uMet > 0.0 && uMet < 1.0) {
    vec3 ab = uMetB - uMetA;
    float t = clamp(dot(d - uMetA, ab) / dot(ab, ab), 0.0, 1.0);
    float off = length(d - uMetA - ab * t);
    float tail = smoothstep(uMet - 0.4, uMet, t) * step(t, uMet);
    c += vec3(0.8, 0.9, 1.0) * exp(-off * off * 900000.0) * tail * 2.4 * uNight * sin(uMet * 3.14159);
  }

  // high cloud, lit from the side of the sun or moon
  if (d.y > 0.015) {
    vec2 p = d.xz / (d.y + 0.16);
    float n = texture2D(uNoise, p * 0.05 + uTime * 0.0006).r * 0.6 + texture2D(uNoise, p * vec2(0.16, 0.11) - uTime * 0.0009).r * 0.28 + texture2D(uNoise, p * 0.41 + uTime * 0.0012).r * 0.14;
    float a = smoothstep(0.5 - uSnow * 0.13, 0.78, n) * smoothstep(0.015, 0.16, d.y);
    float s = max(dot(d, uKeyDir), 0.0);
    vec3 lit = uAmb * 0.95 + uHor * 0.35 + uKey * (0.1 + 0.26 * pow(s, 4.0)) + uGlow * pow(max(dot(d, uSun), 0.0), 3.0) * 0.5;
    c = mix(c, lit, a * mix(0.72, 0.1 + 0.5 * uSnow * uSnow, uNight));
  }
  // the sun itself
  float sd = dot(d, uSun);
  c += (uKey * 5.0 + uGlow * 2.0) * smoothstep(0.99985, 0.99995, sd) * (1.0 - uNight) * step(-0.02, d.y);
  c += (hash(gl_FragCoord.xy) - 0.5) / 400.0;
  gl_FragColor = vec4(max(c, 0.0), 1.0);
  ${AIR_END}
}`;

const STAR_VERT = /* glsl */ `
attribute vec4 aStar; // rgb, size
uniform mat3 uSkyRot;
uniform vec3 uMoon;
uniform float uTime, uNight, uDpr, uSnow;
varying vec3 vC;
void main() {
  // the sky matrix takes view directions to star directions, so go back with its transpose
  vec3 d = position * uSkyRot;
  float tw = 0.78 + 0.22 * sin(uTime * (1.4 + fract(aStar.w * 7.3) * 3.0) + position.x * 90.0) * (1.4 - d.y);
  float a = uNight * smoothstep(0.0, 0.2, d.y) * tw * (1.0 - uSnow * 0.6) * (1.0 - 0.85 * smoothstep(0.985, 1.0, dot(d, uMoon)));
  vC = aStar.rgb * a;
  gl_PointSize = aStar.w * uDpr;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(d * 10.0, 1.0);
  gl_Position = a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : p.xyww;
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vC;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-r * r * 7.0) + 0.12 * max(0.0, 1.0 - r);
  gl_FragColor = vec4(vC * a, 1.0);
  ${AIR_END}
}`;

function starGeometry(count: number) {
  const r = rng("stardust-stars");
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 4);
  const v = new THREE.Vector3();
  const tints = [
    [0.66, 0.78, 1],
    [0.84, 0.9, 1],
    [1, 0.98, 0.94],
    [1, 0.88, 0.7],
    [1, 0.74, 0.5],
  ];
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    v.set(Math.cos(a) * Math.sqrt(1 - u * u), u, Math.sin(a) * Math.sqrt(1 - u * u));
    // more of them toward the plane of the galaxy
    const milky = r() < 0.8;
    if (milky) v.addScaledVector(NORTH, -v.dot(NORTH) * (0.8 + r() * 0.2 * r())).normalize();
    pos.set([v.x, v.y, v.z], i * 3);
    const m = Math.pow(r(), milky ? 60 : 18);
    const t = tints[Math.floor(r() * tints.length)];
    const b = (milky ? 0.2 : 0.3) + (milky ? 0.55 : 0.5) * Math.pow(r(), 3) + m * 5;
    col.set([t[0] * b, t[1] * b, t[2] * b, (milky ? 1.5 : 1.9) + r() * 0.9 + m * 5.5], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aStar", new THREE.BufferAttribute(col, 4));
  return g;
}

/** A full moon with its seas, drawn once to a canvas. */
function moonTexture() {
  const S = 512;
  const R = S / 2 - 4;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  c.translate(S / 2, S / 2);
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = "#e9e7de";
  c.fillRect(-S, -S, S * 2, S * 2);
  const r = rng(808);
  const seas = [
    [-0.32, -0.3, 0.3, 0.24, 0.3],
    [0.14, -0.36, 0.17, 0.15, 0.1],
    [0.3, -0.06, 0.21, 0.17, -0.2],
    [0.58, -0.24, 0.1, 0.085, 0],
    [-0.58, 0.06, 0.24, 0.42, 0.15],
    [-0.12, 0.33, 0.18, 0.11, 0.3],
    [0.33, 0.27, 0.12, 0.1, 0.4],
    [-0.05, -0.08, 0.12, 0.1, 0],
  ];
  c.filter = "blur(12px)";
  for (const [x, y, rx, ry, rot] of seas)
    for (let k = 0; k < 11; k++) {
      c.fillStyle = `rgba(122,124,136,${0.07 + r() * 0.08})`;
      c.beginPath();
      c.ellipse((x + (r() - 0.5) * rx * 1.5) * R, (y + (r() - 0.5) * ry * 1.5) * R, rx * R * (0.55 + r() * 0.45), ry * R * (0.55 + r() * 0.45), rot + r(), 0, Math.PI * 2);
      c.fill();
    }
  c.filter = "blur(1px)";
  for (let k = 0; k < 420; k++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * R * 0.97;
    const s = 1 + Math.pow(r(), 5) * 13;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    c.fillStyle = "rgba(90,92,104,0.22)";
    c.beginPath();
    c.arc(x, y, s, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,248,0.26)";
    c.beginPath();
    c.arc(x + s * 0.25, y + s * 0.25, s * 0.8, 0, Math.PI * 2);
    c.fill();
  }
  // a young crater with rays, low on the disc
  const tx = -0.12 * R;
  const ty = 0.62 * R;
  c.filter = "blur(2.5px)";
  for (let k = 0; k < 26; k++) {
    const a = r() * Math.PI * 2;
    c.strokeStyle = `rgba(255,255,250,${0.1 + r() * 0.16})`;
    c.lineWidth = 2 + r() * 5;
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(tx + Math.cos(a) * R * (0.25 + r() * 0.8), ty + Math.sin(a) * R * (0.25 + r() * 0.8));
    c.stroke();
  }
  c.filter = "none";
  const limb = c.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
  limb.addColorStop(0, "rgba(40,48,70,0)");
  limb.addColorStop(0.85, "rgba(40,48,70,0.12)");
  limb.addColorStop(1, "rgba(40,48,70,0.38)");
  c.fillStyle = limb;
  c.fillRect(-S, -S, S * 2, S * 2);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function Sky({ air, snow, stars, galaxy }: { air: Air; snow: { value: number }; stars: number; galaxy: number }) {
  const tex = useGalaxy(galaxy);
  const gl = useThree((s) => s.gl);
  const moonRef = useRef<THREE.Mesh>(null);
  const met = useRef({ next: 6, t: 2 });

  const { dome, star, geo, moonMat } = useMemo(() => {
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: DOME_VERT,
      fragmentShader: DOME_FRAG,
      uniforms: { ...air, uSnow: snow, uGalaxy: { value: tex }, uMetA: { value: new THREE.Vector3(0, 1, 0) }, uMetB: { value: new THREE.Vector3(1, 0, 0) }, uMet: { value: 0 } },
      side: THREE.BackSide,
      depthWrite: false,
    });
    const starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uSkyRot: air.uSkyRot, uMoon: air.uMoon, uTime: air.uTime, uNight: air.uNight, uSnow: snow, uDpr: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mm = new THREE.ShaderMaterial({
      uniforms: { ...air, uMap: { value: moonTexture() }, uSnow: snow },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vD;
        void main() {
          vUv = uv;
          vD = (modelMatrix * vec4(position, 0.0)).xyz + modelMatrix[3].xyz;
          vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(vD, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vD;
        uniform sampler2D uMap; uniform float uSnow;
        ${AIR_GLSL}
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float edge = smoothstep(0.985, 0.955, r);
          vec3 d = normalize(vD);
          float low = smoothstep(-0.01, 0.16, d.y);
          vec3 c = texture2D(uMap, vUv).rgb;
          c = pow(c, vec3(1.5)) * mix(vec3(1.0, 0.62, 0.36), vec3(0.97, 0.98, 1.0), low) * mix(0.42, 1.25, uNight);
          float a = edge * smoothstep(-0.015, 0.03, d.y) * mix(0.4, 1.0, uNight) * (1.0 - uSnow * 0.35);
          gl_FragColor = vec4(c, a);
          ${AIR_END}
        }`,
      transparent: true,
      depthWrite: false,
    });
    return { dome: domeMat, star: starMat, geo: starGeometry(stars), moonMat: mm };
  }, [air, snow, tex, stars]);

  useEffect(
    () => () => {
      dome.dispose();
      star.dispose();
      geo.dispose();
      (moonMat.uniforms.uMap.value as THREE.Texture).dispose();
      moonMat.dispose();
    },
    [dome, star, geo, moonMat],
  );

  useFrame((_, dt) => {
    star.uniforms.uDpr.value = gl.getPixelRatio();
    const m = moonRef.current;
    if (m) {
      m.position.copy(air.uMoon.value).multiplyScalar(10);
      m.lookAt(0, 0, 0);
    }
    const s = met.current;
    s.t += dt / 0.9;
    s.next -= dt;
    if (s.next < 0 && air.uNight.value > 0.6) {
      s.next = 7 + Math.random() * 14;
      s.t = 0;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const y = 0.35 + Math.random() * 0.3;
      const A = dome.uniforms.uMetA.value as THREE.Vector3;
      const B = dome.uniforms.uMetB.value as THREE.Vector3;
      A.set(Math.cos(a), y, Math.sin(a)).normalize();
      B.set(Math.cos(a + (Math.random() - 0.5) * 0.7), y - 0.14 - Math.random() * 0.12, Math.sin(a + 0.25)).normalize();
    }
    dome.uniforms.uMet.value = s.t < 1 ? s.t : 0;
  });

  return (
    <>
      <mesh material={dome} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[10, 48, 32]} />
      </mesh>
      <points geometry={geo} material={star} renderOrder={-9} frustumCulled={false} />
      <mesh ref={moonRef} material={moonMat} renderOrder={-8} frustumCulled={false}>
        <planeGeometry args={[0.5, 0.5]} />
      </mesh>
    </>
  );
}
