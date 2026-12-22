"use client";

import React, { useEffect, useRef } from "react";

/**
 * One full-screen fragment shader on a plain WebGL canvas: the cheapest way to draw a door's
 * scene. Renders at a fraction of the screen's pixels (soft scenes don't need more), stops
 * when the door is off screen, and draws a single still frame when `animate` is false.
 *
 * Uniforms given to the shader: uRes (drawing-buffer px), uTime (s), uMouse (-1..1, smoothed).
 */

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

export default function ShaderDoor({ frag, animate, scale = 0.6, still = 8, fallback }: { frag: string; animate: boolean; scale?: number; still?: number; fallback: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    // a fresh canvas per mount: a context lost on unmount can never be reused by a remount
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.className = "absolute inset-0 h-full w-full";
    host.appendChild(cv);
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) {
      cv.remove();
      return;
    }
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      cv.remove();
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uMouse = gl.getUniformLocation(prog, "uMouse");

    const size = () => {
      const r = cv.getBoundingClientRect();
      const k = Math.min(window.devicePixelRatio || 1, 2) * scale;
      cv.width = Math.max(2, Math.round(r.width * k));
      cv.height = Math.max(2, Math.round(r.height * k));
      gl.viewport(0, 0, cv.width, cv.height);
    };
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const t0 = last;
    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 2);
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 2);
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uTime, animate ? (now - t0) / 1000 + still : still);
      gl.uniform2f(uMouse, pointer.sx, pointer.sy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (animate && visible) raf = requestAnimationFrame(draw);
    };
    size();
    draw(performance.now());
    const ro = new ResizeObserver(() => {
      size();
      if (!animate || !visible) draw(performance.now());
    });
    ro.observe(cv);
    const io = new IntersectionObserver(
      ([e]) => {
        const was = visible;
        visible = e.isIntersecting;
        if (animate && visible && !was) {
          last = performance.now();
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(draw);
        }
      },
      { rootMargin: "10% 0px" },
    );
    io.observe(cv);
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (animate) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cv.remove();
    };
  }, [frag, animate, scale, still]);
  return (
    <div ref={ref} className="absolute inset-0" style={{ background: fallback }} />
  );
}
