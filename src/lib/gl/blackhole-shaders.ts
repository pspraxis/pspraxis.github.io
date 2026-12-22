import { GLSL_HEADER, GLSL_NOISE, GLSL_THERMAL } from "./glsl";

/**
 * Schwarzschild black hole, traced per pixel.
 *
 * Units: Schwarzschild radius r_s = 1 (so M = 0.5, photon sphere r = 1.5,
 * ISCO r = 3). Each camera ray is integrated backwards in time as a null
 * geodesic using the exact orbit equation written in Cartesian form:
 *
 *     d²x/dλ² = -(3/2) · h² · x / r⁵        with  h = |x × dx/dλ|
 *
 * which reproduces the bending, the shadow, the photon ring and all higher
 * order images of the disk. The accretion disk is a thin Keplerian disk with
 * a Novikov-Thorne-like temperature profile, relativistic Doppler beaming
 * (g = δ·sqrt(1 - r_s/r)) and differential rotation. The background sky
 * (stars, galactic band, dusty nebula) is sampled with the bent ray, so it is
 * lensed for free.
 */
export const BLACKHOLE_FRAG = /* glsl */ `${GLSL_HEADER}
uniform vec2  uRes;
uniform float uTime;
uniform vec3  uCamPos;
uniform mat3  uCamRot;
uniform float uFocal;
uniform vec2  uShift;
uniform int   uSteps;
uniform float uPix;        // radians per pixel, for star anti-aliasing
uniform float uDoppler;    // beaming exponent
uniform float uDiskGain;
out vec4 fragColor;

${GLSL_NOISE}
${GLSL_THERMAL}

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float RIN = 3.0;      // ISCO
const float ROUT = 15.0;

// ----------------------------------------------------------------- sky ----
vec3 starLayer(vec3 d, float scale, float seed, float density) {
  vec3 q = d * scale;
  vec3 id = floor(q);
  vec3 h = hash33(id + seed);
  float present = step(1.0 - density, hash13(id * 1.31 + seed));
  vec3 sp = id + 0.15 + 0.7 * h;
  float dist = length(q - sp);
  float w = max(0.06, uPix * scale * 0.85);
  float energy = (0.06 * 0.06) / (w * w);
  float mag = pow(hash13(id + seed * 2.7), 6.0);
  float core = exp(-dist * dist / (w * w)) * energy;
  float t = hash13(id * 7.13 + seed);
  vec3 tint = t < 0.55 ? mix(vec3(1.0, 0.62, 0.36), vec3(1.0, 0.86, 0.68), t / 0.55)
            : t < 0.92 ? mix(vec3(1.0, 0.92, 0.82), vec3(1.0, 0.98, 0.95), (t - 0.55) / 0.37)
                       : vec3(0.82, 0.88, 1.0);
  return tint * core * (0.25 + 4.0 * mag) * present;
}

vec3 sky(vec3 d) {
  // Galactic band: a tilted great circle that passes behind the hole, so the
  // lens wraps it into arcs and an Einstein ring.
  vec3 bandN = normalize(vec3(0.42, 1.0, 0.12));
  float b = dot(d, bandN);
  float warp = fbm3(d * 2.2 + 3.0, 4);
  float band = exp(-pow(b + (warp - 0.5) * 0.22, 2.0) * 9.0);
  float clouds = fbm3(d * 6.0 + warp * 1.6, 5);
  float dust = smoothstep(0.42, 0.7, fbm3(d * 9.0 + 11.0, 5));
  float bandLight = band * (0.35 + 0.9 * clouds) * (1.0 - 0.85 * dust * band);

  vec3 col = vec3(0.0);
  col += bandLight * mix(vec3(0.20, 0.13, 0.09), vec3(0.42, 0.30, 0.20), clouds) * 0.075;

  // Dusty emission nebula, deliberately desaturated rose / ochre / plum.
  vec3 nq = d * 2.6 + vec3(5.2, 1.3, -2.1);
  float n1 = fbm3(nq + fbm3(nq * 1.7, 4) * 1.2, 6);
  float n2 = fbm3(nq * 2.3 - 7.0, 5);
  float neb = smoothstep(0.48, 0.85, n1);
  vec3 rose = vec3(0.36, 0.13, 0.12);
  vec3 ochre = vec3(0.40, 0.24, 0.10);
  vec3 plum = vec3(0.12, 0.05, 0.10);
  vec3 nebCol = mix(plum, mix(rose, ochre, smoothstep(0.35, 0.7, n2)), neb);
  col += nebCol * neb * 0.16;
  col += vec3(0.05, 0.035, 0.03) * smoothstep(0.3, 0.9, n2) * 0.08; // faint dust glow

  return col;
}

vec3 stars(vec3 d) {
  vec3 bandN = normalize(vec3(0.42, 1.0, 0.12));
  float band = exp(-pow(dot(d, bandN), 2.0) * 9.0);
  float dens = 0.16 + 0.45 * band;
  vec3 col = starLayer(d, 70.0, 1.0, dens * 0.7) * 1.4;
  col += starLayer(d, 160.0, 7.0, dens * 0.55);
  col += starLayer(d, 360.0, 19.0, dens * 0.35) * 0.45;
  return col;
}

// --------------------------------------------------------- accretion disk --
float diskPattern(float r, float a, float rot) {
  // a: azimuth in turns [0,1); rot: azimuthal offset in turns
  float P = 16.0;
  vec2 q = vec2(log(r) * 16.0, (a + rot) * P);
  // Domain warp: turbulent eddies instead of clean contour lines.
  q.x += (pfbm2(q * vec2(0.5, 1.0) + 9.0, P) - 0.5) * 3.2;
  float n = pfbm2(q, P);
  float fine = pfbm2(q * vec2(3.0, 2.0) + 4.0, P * 2.0);
  float rings = 0.5 + 0.5 * sin(r * 11.0 + n * 7.0);
  float clump = pnoise2(vec2(log(r) * 5.0, (a + rot) * 6.0), 6.0);
  float d = n * 0.95 + fine * 0.55 + rings * 0.1 - 0.42;
  d = smoothstep(0.0, 0.75, d) * (0.55 + 0.9 * clump);
  return clamp(d, 0.0, 1.4);
}

vec4 shadeDisk(vec3 hp, vec3 dir) {
  float r = length(hp.xz);
  if (r < RIN * 0.985 || r > ROUT) return vec4(0.0);
  float a = atan(hp.z, hp.x) / TAU + 0.5;

  // Differential (Keplerian) rotation with two cross-faded phases so the
  // pattern never shears into infinitely thin spirals.
  float omega = 0.62 * pow(r, -1.5);       // turns per second
  float T = 9.0;
  float t1 = fract(uTime / T);
  float t2 = fract(uTime / T + 0.5);
  float w1 = 1.0 - abs(2.0 * t1 - 1.0);
  float d1 = diskPattern(r, a, -omega * (t1 - 0.5) * T);
  float d2 = diskPattern(r * 1.013, a + 0.37, -omega * (t2 - 0.5) * T);
  float dens = mix(d2, d1, w1);

  // Radial envelope: sharp inner edge at the ISCO, soft outer fade.
  float inner = smoothstep(RIN * 0.985, RIN * 1.07, r);
  float outer = 1.0 - smoothstep(ROUT * 0.45, ROUT, r);
  float x = RIN / r;
  float temp = pow(x, 0.72);                // T ∝ r^-3/4

  // Relativistic beaming + gravitational redshift.
  vec3 vdir = normalize(vec3(-hp.z, 0.0, hp.x));
  float beta = clamp(sqrt(0.5 / max(r - 1.0, 0.1)), 0.0, 0.8);
  float gamma = inversesqrt(1.0 - beta * beta);
  float cosT = dot(vdir, -normalize(dir));
  float g = sqrt(max(1.0 - 1.0 / r, 0.0)) / (gamma * (1.0 - beta * cosT));

  float tObs = temp * g * 1.25;
  float I = pow(g, uDoppler) * temp * temp * (0.12 + 1.5 * dens) * inner * outer;
  vec3 em = thermal(tObs) * I * uDiskGain;
  float alpha = clamp((0.18 + dens * 0.95) * inner * outer, 0.0, 0.97);
  return vec4(em, alpha);
}

// --------------------------------------------------------------- trace ----
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  uv -= uShift;
  vec3 rd = normalize(uCamRot * vec3(uv, -uFocal));

  vec3 p = uCamPos;
  vec3 v = rd;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float trans = 1.0;
  float minR = 1e9;
  bool captured = false;
  bool escaped = false;
  int crossings = 0;

  for (int i = 0; i < 400; i++) {
    if (i >= uSteps) { captured = true; break; }
    float r2 = dot(p, p);
    float r = sqrt(r2);
    minR = min(minR, r);
    if (r < 1.0) { captured = true; break; }
    if (r > 60.0 && dot(p, v) > 0.0) { escaped = true; break; }

    float dt = clamp(0.05 * r2, 0.02, 0.1 + 0.1 * r);

    // Velocity-Verlet (leapfrog) step.
    vec3 acc = -1.5 * h2 * p / (r2 * r2 * r);
    vec3 vh = v + 0.5 * dt * acc;
    vec3 pn = p + dt * vh;
    float rn2 = dot(pn, pn);
    vec3 accn = -1.5 * h2 * pn / (rn2 * rn2 * sqrt(rn2));
    vec3 vn = vh + 0.5 * dt * accn;

    // Thin, warm corona hugging the disk plane; lensed like everything else.
    float hr = length(p.xz);
    float corona = exp(-p.y * p.y * 5.0) * smoothstep(RIN * 0.98, RIN * 1.5, hr) * exp(-(hr - RIN) * 0.35);
    col += trans * vec3(1.0, 0.52, 0.2) * corona * dt * 0.006 * uDiskGain;

    // Disk plane crossing (catches primary, secondary and higher images).
    if (p.y * pn.y < 0.0) {
      float t = p.y / (p.y - pn.y);
      vec3 hp = mix(p, pn, t);
      vec4 dk = shadeDisk(hp, normalize(mix(v, vn, t)));
      // Third and higher order images are sub-pixel slivers; damp them so
      // they read as a smooth photon ring instead of aliasing into dots.
      if (crossings >= 2) dk *= 0.35;
      crossings++;
      col += trans * dk.rgb * dk.a;
      trans *= 1.0 - dk.a;
      if (trans < 0.01) break;
    }

    p = pn;
    v = vn;
  }

  // Rays that run out of steps are orbiting the photon sphere: they belong to
  // the shadow edge, so they are treated as captured.
  if (!captured) {
    vec3 dirOut = normalize(v);
    // Stars that skim the photon sphere are magnified into sparkling arcs;
    // fade them a little there so the shadow edge stays clean.
    float starFade = smoothstep(1.56, 2.4, minR);
    col += trans * (sky(dirOut) + stars(dirOut) * starFade);
    // Photon ring: rays skimming the photon sphere pile up light.
    float ring = exp(-pow((minR - 1.5) * 9.0, 2.0));
    col += trans * vec3(1.0, 0.78, 0.5) * ring * 0.18;
  }

  fragColor = vec4(col, 1.0);
}
`;

/** Soft-knee bright pass + first 2x downsample. */
export const BLOOM_PREFILTER_FRAG = /* glsl */ `${GLSL_HEADER}
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
out vec4 fragColor;
vec3 knee(vec3 c) {
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThreshold + 0.5, 0.0, 1.0);
  soft = soft * soft * 0.5;
  float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
  return c * contrib;
}
void main() {
  vec2 o = uTexel * 0.5;
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += texture(uTex, vUv + vec2(-o.x, -o.y)).rgb;
  c += texture(uTex, vUv + vec2( o.x, -o.y)).rgb;
  c += texture(uTex, vUv + vec2(-o.x,  o.y)).rgb;
  c += texture(uTex, vUv + vec2( o.x,  o.y)).rgb;
  fragColor = vec4(knee(c / 8.0), 1.0);
}
`;

/** Dual-Kawase downsample. */
export const BLOOM_DOWN_FRAG = /* glsl */ `${GLSL_HEADER}
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 fragColor;
void main() {
  vec2 o = uTexel * 0.5;
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += texture(uTex, vUv + vec2(-o.x, -o.y)).rgb;
  c += texture(uTex, vUv + vec2( o.x, -o.y)).rgb;
  c += texture(uTex, vUv + vec2(-o.x,  o.y)).rgb;
  c += texture(uTex, vUv + vec2( o.x,  o.y)).rgb;
  fragColor = vec4(c / 8.0, 1.0);
}
`;

/** Dual-Kawase tent upsample (written with additive blending). */
export const BLOOM_UP_FRAG = /* glsl */ `${GLSL_HEADER}
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uWeight;
out vec4 fragColor;
void main() {
  vec2 o = uTexel * 0.5;
  vec3 c = vec3(0.0);
  c += texture(uTex, vUv + vec2(-o.x * 2.0, 0.0)).rgb;
  c += texture(uTex, vUv + vec2(-o.x, o.y)).rgb * 2.0;
  c += texture(uTex, vUv + vec2(0.0, o.y * 2.0)).rgb;
  c += texture(uTex, vUv + vec2(o.x, o.y)).rgb * 2.0;
  c += texture(uTex, vUv + vec2(o.x * 2.0, 0.0)).rgb;
  c += texture(uTex, vUv + vec2(o.x, -o.y)).rgb * 2.0;
  c += texture(uTex, vUv + vec2(0.0, -o.y * 2.0)).rgb;
  c += texture(uTex, vUv + vec2(-o.x, -o.y)).rgb * 2.0;
  fragColor = vec4(c / 12.0 * uWeight, 1.0);
}
`;

/**
 * Final composite: bloom, gentle radial chromatic aberration, ACES filmic
 * tonemap, warm split-tone grade, vignette and film grain.
 */
export const COMPOSITE_FRAG = /* glsl */ `${GLSL_HEADER}
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
uniform float uExposure;
uniform float uTime;
uniform vec2 uRes;
uniform float uFade;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
void main() {
  vec2 uv = vUv;
  vec2 dc = uv - 0.5;
  float r2 = dot(dc, dc);
  vec2 ca = dc * r2 * 0.012;
  vec3 scene;
  scene.r = texture(uScene, uv - ca).r;
  scene.g = texture(uScene, uv).g;
  scene.b = texture(uScene, uv + ca).b;
  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 c = (scene + bloom * uBloomStrength) * uExposure;
  c = aces(c);
  // Warm split-tone: shadows lean umber, highlights lean cream (never blue).
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, c * vec3(1.06, 0.98, 0.90), smoothstep(0.0, 0.35, 0.35 - l) * 0.6);
  c = pow(c, vec3(1.0 / 2.2));
  // Vignette
  c *= mix(1.0, smoothstep(0.95, 0.25, sqrt(r2) * 1.25), 0.55);
  // Grain (luma-weighted so blacks stay black)
  float gr = hash12(gl_FragCoord.xy + fract(uTime) * 517.0) - 0.5;
  c += gr * 0.035 * (0.25 + l);
  c *= uFade;
  fragColor = vec4(max(c, 0.0), 1.0);
}
`;
