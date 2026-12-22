/**
 * Shared GLSL ES 3.00 snippets: hashing, value noise, fbm and colour science.
 * Kept as plain strings so they can be composed into any shader.
 */

export const GLSL_HEADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
`;

export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1, 0, 0));
  float n010 = hash13(i + vec3(0, 1, 0));
  float n110 = hash13(i + vec3(1, 1, 0));
  float n001 = hash13(i + vec3(0, 0, 1));
  float n101 = hash13(i + vec3(1, 0, 1));
  float n011 = hash13(i + vec3(0, 1, 1));
  float n111 = hash13(i + vec3(1, 1, 1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z);
}

float fbm3(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    s += a * vnoise3(p);
    p = p * 2.03 + vec3(17.1, 31.7, 7.3);
    a *= 0.5;
  }
  return s;
}

// Value noise that tiles with integer period P along y (used for the
// azimuthal coordinate of the accretion disk, so there is no seam).
float pnoise2(vec2 p, float P) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, P);
  float y1 = mod(i.y + 1.0, P);
  float a = hash12(vec2(i.x, y0));
  float b = hash12(vec2(i.x + 1.0, y0));
  float c = hash12(vec2(i.x, y1));
  float d = hash12(vec2(i.x + 1.0, y1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float pfbm2(vec2 p, float P) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * pnoise2(p, P);
    p = vec2(p.x * 2.0 + 11.3, p.y * 2.0);
    P *= 2.0;
    a *= 0.5;
  }
  return s;
}
`;

/**
 * Art-directed thermal ramp. Physically a black-body curve, but the very hot
 * end is held at a warm ivory instead of going blue, which keeps the whole
 * image inside the gold / ember palette of the site.
 * x: normalised temperature, roughly 0..2
 */
export const GLSL_THERMAL = /* glsl */ `
vec3 thermal(float x) {
  x = max(x, 0.0);
  vec3 c0 = vec3(0.09, 0.012, 0.004);  // smouldering ember
  vec3 c1 = vec3(0.62, 0.13, 0.03);    // deep red-orange
  vec3 c2 = vec3(1.00, 0.46, 0.12);    // amber
  vec3 c3 = vec3(1.00, 0.76, 0.42);    // gold
  vec3 c4 = vec3(1.00, 0.93, 0.80);    // ivory
  vec3 c5 = vec3(0.93, 0.96, 1.00);    // white-hot (barely cool)
  vec3 c = mix(c0, c1, smoothstep(0.00, 0.30, x));
  c = mix(c, c2, smoothstep(0.25, 0.60, x));
  c = mix(c, c3, smoothstep(0.55, 0.95, x));
  c = mix(c, c4, smoothstep(0.90, 1.35, x));
  c = mix(c, c5, smoothstep(1.40, 2.20, x));
  return c;
}
`;
