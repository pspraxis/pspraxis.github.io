import { createFullscreenTriangle, createProgram, getWebGL2, type Program } from "./core";
import { GLSL_HEADER, GLSL_NOISE } from "./glsl";

/**
 * The ambient sky behind every page: a domain-warped dust nebula with dark
 * lanes, two parallax star layers and a faint galactic glow. Each sector
 * passes its own three-colour palette, so moving through the site feels like
 * travelling between regions of the same sky. Rendered at reduced resolution
 * and capped at ~30 fps; nebulae are soft, so the upscale is invisible.
 */
const DEEPFIELD_FRAG = /* glsl */ `${GLSL_HEADER}
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec3 uC1;   // dust shadow tint
uniform vec3 uC2;   // primary nebula
uniform vec3 uC3;   // hot accent
uniform float uIntensity;
out vec4 fragColor;
${GLSL_NOISE}

float fbm2(vec2 p, float z, int oct) { return fbm3(vec3(p, z), oct); }

vec3 starsAt(vec2 uv, float scale, float seed, float density, float tw) {
  vec2 q = uv * scale;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float h = hash12(id + seed);
  if (h > density) return vec3(0.0);
  vec2 sp = vec2(hash12(id + seed + 3.7), hash12(id + seed + 9.1)) * 0.7 + 0.15;
  float d = length(f - sp);
  float mag = pow(hash12(id + seed * 1.9), 5.0);
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.6 + 2.0 * hash12(id + 5.0)) * tw + h * 40.0);
  float core = smoothstep(0.09, 0.0, d) * (0.35 + 2.4 * mag) * twinkle;
  float t = hash12(id * 1.37 + seed);
  vec3 tint = mix(vec3(1.0, 0.68, 0.42), vec3(1.0, 0.95, 0.86), t);
  return tint * core;
}

// A few bright foreground stars with a soft halo and faint diffraction cross.
vec3 brightStars(vec2 uv, float scale, float seed) {
  vec2 q = uv * scale;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float h = hash12(id + seed);
  if (h > 0.22) return vec3(0.0);
  vec2 sp = vec2(hash12(id + seed + 3.7), hash12(id + seed + 9.1)) * 0.6 + 0.2;
  vec2 d = (f - sp) / scale * 60.0;
  float r = length(d);
  float core = exp(-r * r * 9.0);
  float halo = exp(-r * 2.2) * 0.12;
  float cross = (exp(-abs(d.x) * 40.0) * exp(-abs(d.y) * 2.5) + exp(-abs(d.y) * 40.0) * exp(-abs(d.x) * 2.5)) * 0.25;
  float tw = 0.85 + 0.15 * sin(uTime * (0.8 + h * 3.0) + h * 50.0);
  vec3 tint = mix(vec3(1.0, 0.72, 0.48), vec3(1.0, 0.95, 0.88), hash12(id * 2.1 + seed));
  return tint * (core * 1.4 + halo + cross) * tw;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 par = uPointer * 0.015;
  float sc = uScroll;
  float t = uTime * 0.01;

  // ---- Nebula (farthest layer, slowest parallax) ----
  vec2 np = uv * 1.15 + vec2(0.0, sc * 0.07) + par * 0.5;
  vec2 w = vec2(fbm2(np * 1.2 + 4.0, t, 4), fbm2(np * 1.2 - 7.0, t + 3.0, 4));
  // large-scale mask: clouds gather in a few regions instead of a uniform fog
  float region = smoothstep(0.42, 0.7, fbm2(np * 0.45 + 2.3, t * 0.5, 3));
  float n = fbm2(np * 1.7 + w * 1.8, t * 0.7, 6);
  float density = pow(smoothstep(0.42, 0.86, n), 1.5) * region;
  float rid = 1.0 - abs(2.0 * fbm2(np * 3.6 + w * 2.4, t * 1.3, 5) - 1.0);
  float filaments = pow(rid, 7.0);
  float dust = smoothstep(0.48, 0.74, fbm2(np * 2.4 + w * 2.6 + 13.0, t, 5));

  vec3 col = vec3(0.0);
  vec3 body = mix(uC2, uC3, smoothstep(0.25, 0.9, density));
  col += body * density * 1.1;
  col += mix(uC2, uC3, 0.6) * filaments * (0.12 + density * 1.6) * (0.35 + region);
  col += uC1 * smoothstep(0.3, 0.7, n) * region * 0.8;           // faint reflection dust
  col += uC3 * pow(density, 3.0) * 1.4;                           // hot cores
  col *= 1.0 - dust * 0.88;                                        // dark lanes

  // ---- Stars: far layers move less than near ones ----
  vec2 s1 = uv + vec2(0.0, sc * 0.12) + par;
  vec2 s2 = uv + vec2(0.0, sc * 0.22) + par * 2.0;
  vec2 s3 = uv + vec2(0.0, sc * 0.35) + par * 3.0;
  float occl = 1.0 - dust * 0.6 * region;
  col += starsAt(s1, 90.0, 1.0, 0.18, 1.0) * 0.55 * occl;
  col += starsAt(s1, 180.0, 7.0, 0.14, 1.0) * 0.35 * occl;
  col += starsAt(s2, 46.0, 17.0, 0.08, 0.5) * 0.9;
  col += brightStars(s3, 3.2, 29.0) * 0.9;

  col *= uIntensity;
  col = col / (1.0 + col);
  col = pow(col, vec3(1.0 / 2.2));
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.45), 0.0);                       // keep the dust warm, not khaki
  float v = smoothstep(1.3, 0.2, length(uv * vec2(0.8, 1.0)));
  col *= mix(0.45, 1.0, v);
  fragColor = vec4(col, 1.0);
}
`;

export interface SkyPalette {
  c1: [number, number, number];
  c2: [number, number, number];
  c3: [number, number, number];
  intensity: number;
}

export class DeepFieldRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private prog: Program;
  private tri: { vao: WebGLVertexArrayObject; buf: WebGLBuffer };
  private raf = 0;
  private running = false;
  private start = performance.now();
  private lastDraw = 0;
  private scale: number;
  private pal: SkyPalette;
  private target: SkyPalette;
  private scroll = 0;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private dirty = true;
  private suspended = false;

  constructor(canvas: HTMLCanvasElement, palette: SkyPalette, scale = 0.5) {
    this.canvas = canvas;
    const gl = getWebGL2(canvas);
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.scale = scale;
    this.pal = clonePal(palette);
    this.target = clonePal(palette);
    this.tri = createFullscreenTriangle(gl);
    this.prog = createProgram(gl, DEEPFIELD_FRAG, [
      "uRes", "uTime", "uScroll", "uPointer", "uC1", "uC2", "uC3", "uIntensity",
    ]);
  }

  setPalette(p: SkyPalette) {
    this.target = clonePal(p);
    this.dirty = true;
  }
  setScroll(px: number) {
    this.scroll = px / Math.max(1, window.innerHeight);
    this.dirty = true;
  }
  /** Skip rendering while something opaque (the hero) covers the sky. */
  setSuspended(v: boolean) {
    if (this.suspended && !v) this.dirty = true;
    this.suspended = v;
  }
  setPointer(x: number, y: number) {
    this.pointer.tx = x;
    this.pointer.ty = y;
  }

  private resize() {
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * this.scale));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * this.scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private draw(now: number) {
    const gl = this.gl;
    this.resize();
    // ease palette toward the current sector's sky
    const k = 0.035;
    const lerp3 = (a: number[], b: number[]) => {
      for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k;
    };
    lerp3(this.pal.c1, this.target.c1);
    lerp3(this.pal.c2, this.target.c2);
    lerp3(this.pal.c3, this.target.c3);
    this.pal.intensity += (this.target.intensity - this.pal.intensity) * k;
    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.05;
    p.y += (p.ty - p.y) * 0.05;

    const u = this.prog.uniforms;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.prog.program);
    gl.bindVertexArray(this.tri.vao);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, (now - this.start) / 1000);
    gl.uniform1f(u.uScroll, this.scroll);
    gl.uniform2f(u.uPointer, p.x, p.y);
    gl.uniform3fv(u.uC1, this.pal.c1);
    gl.uniform3fv(u.uC2, this.pal.c2);
    gl.uniform3fv(u.uC3, this.pal.c3);
    gl.uniform1f(u.uIntensity, this.pal.intensity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private loop = (now: number) => {
    if (!this.running) return;
    // ~30 fps is plenty for a slow sky
    if (!this.suspended && (now - this.lastDraw > 33 || this.dirty)) {
      this.dirty = false;
      this.lastDraw = now;
      this.draw(now);
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  play() {
    if (this.running) return;
    this.running = true;
    this.raf = requestAnimationFrame(this.loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
  still() {
    this.draw(performance.now());
  }
  dispose() {
    this.stop();
    this.gl.deleteProgram(this.prog.program);
    this.gl.deleteBuffer(this.tri.buf);
    this.gl.deleteVertexArray(this.tri.vao);
  }
}

function clonePal(p: SkyPalette): SkyPalette {
  return { c1: [...p.c1], c2: [...p.c2], c3: [...p.c3], intensity: p.intensity };
}
