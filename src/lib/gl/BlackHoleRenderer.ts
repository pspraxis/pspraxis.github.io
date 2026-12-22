import {
  createFullscreenTriangle,
  createProgram,
  createTarget,
  deleteTarget,
  getWebGL2,
  type Program,
  type RenderTarget,
} from "./core";
import {
  BLACKHOLE_FRAG,
  BLOOM_DOWN_FRAG,
  BLOOM_PREFILTER_FRAG,
  BLOOM_UP_FRAG,
  COMPOSITE_FRAG,
} from "./blackhole-shaders";

export interface BlackHoleOptions {
  /** Fraction of CSS pixels the ray tracer renders at (auto-tuned). */
  initialScale?: number;
  minScale?: number;
  maxScale?: number;
  /** Shift the hole horizontally (in screen heights). */
  shift?: [number, number];
  /** Camera distance multiplier (portrait screens pull back). */
  distance?: number;
  /** Render a single still frame (reduced motion / poster capture). */
  still?: boolean;
  fixedTime?: number;
  onReady?: () => void;
  onFail?: (err: unknown) => void;
}

const BLOOM_LEVELS = 5;

/**
 * Owns the WebGL2 context for the hero black hole. Pipeline:
 *   ray-traced HDR scene (scaled) → soft-knee prefilter → dual-Kawase bloom
 *   pyramid → filmic composite at display resolution.
 * Resolution adapts to the measured frame time so integrated GPUs stay smooth
 * and discrete GPUs get a sharper image.
 */
export class BlackHoleRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private opts: Required<Omit<BlackHoleOptions, "onReady" | "onFail" | "fixedTime">> &
    Pick<BlackHoleOptions, "onReady" | "onFail" | "fixedTime">;
  private hdr: boolean;
  private tri: { vao: WebGLVertexArrayObject; buf: WebGLBuffer };
  private progScene: Program;
  private progPre: Program;
  private progDown: Program;
  private progUp: Program;
  private progComp: Program;
  private sceneRT: RenderTarget | null = null;
  private bloomRTs: RenderTarget[] = [];
  private raf = 0;
  private running = false;
  private start = performance.now();
  private last = performance.now();
  private frameTimes: number[] = [];
  private scale: number;
  private steps = 220;
  private lastAdapt = 0;
  private readyFired = false;
  private fade = 0;
  private dispW = 0;
  private dispH = 0;

  // Inputs (smoothed)
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private scroll = { v: 0, t: 0 };

  constructor(canvas: HTMLCanvasElement, opts: BlackHoleOptions = {}) {
    this.canvas = canvas;
    this.opts = {
      initialScale: 0.55,
      minScale: 0.42,
      maxScale: 0.9,
      shift: [0, 0],
      distance: 1,
      still: false,
      ...opts,
    };
    this.scale = this.opts.initialScale;
    const gl = getWebGL2(canvas);
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float");
    this.tri = createFullscreenTriangle(gl);
    this.progScene = createProgram(gl, BLACKHOLE_FRAG, [
      "uRes", "uTime", "uCamPos", "uCamRot", "uFocal", "uShift", "uSteps", "uPix", "uDoppler", "uDiskGain",
    ]);
    this.progPre = createProgram(gl, BLOOM_PREFILTER_FRAG, ["uTex", "uTexel", "uThreshold"]);
    this.progDown = createProgram(gl, BLOOM_DOWN_FRAG, ["uTex", "uTexel"]);
    this.progUp = createProgram(gl, BLOOM_UP_FRAG, ["uTex", "uTexel", "uWeight"]);
    this.progComp = createProgram(gl, COMPOSITE_FRAG, [
      "uScene", "uBloom", "uBloomStrength", "uExposure", "uTime", "uRes", "uFade",
    ]);
    canvas.addEventListener("webglcontextlost", this.onLost, false);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.stop();
    this.opts.onFail?.(new Error("context lost"));
  };

  setPointer(nx: number, ny: number) {
    this.pointer.tx = Math.max(-1, Math.min(1, nx));
    this.pointer.ty = Math.max(-1, Math.min(1, ny));
  }

  setScroll(t: number) {
    this.scroll.t = Math.max(0, Math.min(1, t));
  }

  setShift(x: number, y: number) {
    this.opts.shift = [x, y];
  }

  setDistance(d: number) {
    this.opts.distance = d;
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    const sw = Math.max(64, Math.floor(this.canvas.clientWidth * this.scale * Math.min(dpr, 1.25)));
    const sh = Math.max(64, Math.floor(this.canvas.clientHeight * this.scale * Math.min(dpr, 1.25)));
    const changed =
      w !== this.dispW || h !== this.dispH || !this.sceneRT || this.sceneRT.width !== sw || this.sceneRT.height !== sh;
    if (!changed) return;
    this.dispW = w;
    this.dispH = h;
    this.canvas.width = w;
    this.canvas.height = h;
    const gl = this.gl;
    deleteTarget(gl, this.sceneRT);
    this.bloomRTs.forEach((t) => deleteTarget(gl, t));
    this.sceneRT = createTarget(gl, sw, sh, this.hdr);
    this.bloomRTs = [];
    let bw = sw, bh = sh;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      bw = Math.max(2, Math.floor(bw / 2));
      bh = Math.max(2, Math.floor(bh / 2));
      this.bloomRTs.push(createTarget(gl, bw, bh, this.hdr));
    }
  }

  private camera(time: number) {
    const p = this.pointer;
    p.x += (p.tx - p.x) * 0.04;
    p.y += (p.ty - p.y) * 0.04;
    this.scroll.v += (this.scroll.t - this.scroll.v) * 0.08;
    const s = this.scroll.v;
    const deg = Math.PI / 180;
    const radius = (24 - 7 * s) * this.opts.distance; // dolly in as you scroll
    const incl = (4.2 + p.y * 2.2 + s * 7) * deg;   // height above disk plane
    const az = (time * 0.35 + p.x * 4.5) * deg;      // slow drift + parallax
    const pos = [
      radius * Math.cos(incl) * Math.sin(az),
      radius * Math.sin(incl),
      radius * Math.cos(incl) * Math.cos(az),
    ];
    // look-at origin with a slight cinematic roll
    const f = normalize([-pos[0], -pos[1], -pos[2]]);
    const roll = (-7 + p.x * 1.2) * deg;
    const worldUp = [Math.sin(roll), Math.cos(roll), 0];
    const r = normalize(cross(f, worldUp));
    const u = cross(r, f);
    // column-major mat3: columns = right, up, -forward
    const rot = new Float32Array([r[0], r[1], r[2], u[0], u[1], u[2], -f[0], -f[1], -f[2]]);
    return { pos, rot };
  }

  private draw(now: number) {
    const gl = this.gl;
    this.resize();
    const time = this.opts.fixedTime ?? (now - this.start) / 1000;
    const scene = this.sceneRT!;
    const cam = this.camera(time);
    const focal = 1.55;

    gl.bindVertexArray(this.tri.vao);
    gl.disable(gl.BLEND);

    // 1. Ray-traced scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, scene.width, scene.height);
    const ps = this.progScene;
    gl.useProgram(ps.program);
    gl.uniform2f(ps.uniforms.uRes, scene.width, scene.height);
    gl.uniform1f(ps.uniforms.uTime, time);
    gl.uniform3f(ps.uniforms.uCamPos, cam.pos[0], cam.pos[1], cam.pos[2]);
    gl.uniformMatrix3fv(ps.uniforms.uCamRot, false, cam.rot);
    gl.uniform1f(ps.uniforms.uFocal, focal);
    gl.uniform2f(ps.uniforms.uShift, this.opts.shift[0], this.opts.shift[1]);
    gl.uniform1i(ps.uniforms.uSteps, this.steps);
    gl.uniform1f(ps.uniforms.uPix, 1 / (scene.height * focal));
    gl.uniform1f(ps.uniforms.uDoppler, 2.6);
    gl.uniform1f(ps.uniforms.uDiskGain, this.hdr ? 1.0 : 0.7);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. Bloom pyramid
    const pre = this.progPre;
    let src = scene;
    gl.useProgram(pre.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomRTs[0].fbo);
    gl.viewport(0, 0, this.bloomRTs[0].width, this.bloomRTs[0].height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(pre.uniforms.uTex, 0);
    gl.uniform2f(pre.uniforms.uTexel, 1 / src.width, 1 / src.height);
    gl.uniform1f(pre.uniforms.uThreshold, this.hdr ? 0.75 : 0.55);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const dn = this.progDown;
    gl.useProgram(dn.program);
    for (let i = 1; i < this.bloomRTs.length; i++) {
      src = this.bloomRTs[i - 1];
      const dst = this.bloomRTs[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(dn.uniforms.uTex, 0);
      gl.uniform2f(dn.uniforms.uTexel, 1 / src.width, 1 / src.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    const up = this.progUp;
    gl.useProgram(up.program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bloomRTs.length - 1; i > 0; i--) {
      src = this.bloomRTs[i];
      const dst = this.bloomRTs[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(up.uniforms.uTex, 0);
      gl.uniform2f(up.uniforms.uTexel, 1 / src.width, 1 / src.height);
      gl.uniform1f(up.uniforms.uWeight, 0.9);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);

    // 3. Composite to screen
    this.fade = Math.min(1, this.fade + (this.opts.still ? 1 : 0.025));
    const cp = this.progComp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.dispW, this.dispH);
    gl.useProgram(cp.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    gl.uniform1i(cp.uniforms.uScene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomRTs[0].tex);
    gl.uniform1i(cp.uniforms.uBloom, 1);
    gl.uniform1f(cp.uniforms.uBloomStrength, 0.45);
    gl.uniform1f(cp.uniforms.uExposure, 1.0);
    gl.uniform1f(cp.uniforms.uTime, time);
    gl.uniform2f(cp.uniforms.uRes, this.dispW, this.dispH);
    gl.uniform1f(cp.uniforms.uFade, easeOut(this.fade));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);

    if (!this.readyFired) {
      this.readyFired = true;
      this.opts.onReady?.();
    }
  }

  /** Adjust render scale to keep frame time near the vsync budget. */
  private adapt(now: number, dt: number) {
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 40) this.frameTimes.shift();
    if (now - this.lastAdapt < 1200 || this.frameTimes.length < 30) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const { minScale, maxScale } = this.opts;
    if (median > 26 && this.scale > minScale) {
      this.scale = Math.max(minScale, this.scale * 0.82);
      if (this.scale === minScale) this.steps = 150;
      this.frameTimes = [];
      this.lastAdapt = now;
    } else if (median < 15 && this.scale < maxScale) {
      this.scale = Math.min(maxScale, this.scale * 1.12);
      this.steps = 220;
      this.frameTimes = [];
      this.lastAdapt = now;
    }
  }

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = now - this.last;
    this.last = now;
    try {
      this.draw(now);
    } catch (err) {
      this.stop();
      this.opts.onFail?.(err);
      return;
    }
    this.adapt(now, dt);
    this.raf = requestAnimationFrame(this.loop);
  };

  play() {
    if (this.opts.still) {
      try {
        this.draw(performance.now());
      } catch (err) {
        this.opts.onFail?.(err);
      }
      return;
    }
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Re-render one frame (used when paused and the viewport changes). */
  redraw() {
    if (!this.running) this.draw(performance.now());
  }

  dispose() {
    this.stop();
    const gl = this.gl;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    deleteTarget(gl, this.sceneRT);
    this.bloomRTs.forEach((t) => deleteTarget(gl, t));
    [this.progScene, this.progPre, this.progDown, this.progUp, this.progComp].forEach((p) =>
      gl.deleteProgram(p.program)
    );
    gl.deleteBuffer(this.tri.buf);
    gl.deleteVertexArray(this.tri.vao);
  }
}

function normalize(v: number[]) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a: number[], b: number[]) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}
