"use client";

/**
 * The visitor. From far away the camera circles the island; at a point it
 * stands at eye height and looks around freely. Travel is a flight that
 * always clears the ground. Everything on the page that is pinned to the
 * world (rings, poem names) is placed from here too.
 */

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Director } from "./director";
import { castGround, FALL, getWorld, PLACES, smooth, STREAM } from "./terrain";
import { LAMP_HEIGHT } from "./Props";

const EYE = 1.72;
const { damp, clamp, lerp } = THREE.MathUtils;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Pose {
  p: THREE.Vector3;
  yaw: number;
  pitch: number;
}

function aim(from: THREE.Vector3, x: number, y: number, z: number) {
  const dx = x - from.x;
  const dy = y - from.y;
  const dz = z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** Clicks into the stream move to the nearest bank; walls and the void are refused. */
export function standable(x: number, z: number): { x: number; z: number } | null {
  const w = getWorld();
  const ok = (a: number, b: number) => w.inside(a, b, 2) && w.flat(a, b) > 0.74 && (w.sample(w.wet, a, b) > 0.25 || w.walk(a, b) > w.height(a, b) + 0.05);
  if (ok(x, z)) return { x, z };
  for (let r = 0.8; r < 5; r += 0.8)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const nx = x + Math.cos(a) * r;
      const nz = z + Math.sin(a) * r;
      if (ok(nx, nz)) return { x: nx, z: nz };
    }
  return null;
}

export interface Pins {
  places: (HTMLElement | null)[];
  poems: (HTMLElement | null)[];
}

export function Rig({ director: d, pins, lamps }: { director: Director; pins: React.MutableRefObject<Pins>; lamps: { x: number; y: number; z: number }[] }) {
  const { camera, size, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const ring = useRef<THREE.Mesh>(null);
  const s = useRef({
    angle: 0.06,
    elev: 0.075,
    vAngle: 0,
    vElev: 0,
    yaw: 0,
    pitch: 0,
    vYaw: 0,
    vPitch: 0,
    ground: 0,
    idle: 0,
    swayX: 0,
    swayY: 0,
    fly: null as null | { a: Pose; b: Pose; t: number; time: number; lift: number; then: "orbit" | "stand"; walk: boolean },
    seen: [] as number[],
    turn: 0,
  });
  const t = useMemo(() => ({ v: new THREE.Vector3(), w: new THREE.Vector3(), dir: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(), pos: new THREE.Vector3(0, 60, 190) }), []);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => ringMat.dispose(), [ringMat]);

  const pins3 = useMemo(() => {
    const w = getWorld();
    return {
      places: PLACES.map((p) => new THREE.Vector3(p.x, w.walk(p.x, p.z) + 1.5, p.z)),
      poems: lamps.map((l) => new THREE.Vector3(l.x + (l.x > 0 ? 0.9 : -0.9), l.y + LAMP_HEIGHT, l.z)),
    };
  }, [lamps]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const w = getWorld();
    const q = s.current;
    const aspect = size.width / size.height;
    const fov = lerp(60, 45, smooth(0.55, 1.35, aspect));
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const far = clamp(112 / Math.min(1, aspect / 1.35), 112, 170);

    const orbitPose = (): Pose => {
      const high = smooth(0.09, 0.6, q.elev);
      const ty = lerp(20.5, 2, high);
      const r = far * Math.cos(q.elev);
      const p = new THREE.Vector3(Math.sin(q.angle) * r, ty + far * Math.sin(q.elev), Math.cos(q.angle) * r);
      return { p, ...aim(p, 0, ty, 0) };
    };
    const standPose = (x: number, z: number, look?: [number, number, number]): Pose => {
      const p = new THREE.Vector3(x, w.walk(x, z) + EYE, z);
      return look ? { p, ...aim(p, look[0], look[1], look[2]) } : { p, yaw: q.yaw, pitch: q.pitch };
    };
    const start = (b: Pose, then: "orbit" | "stand", walk = false) => {
      const a: Pose = { p: t.pos.clone(), yaw: q.yaw, pitch: q.pitch };
      const dist = a.p.distanceTo(b.p);
      b.yaw = a.yaw + wrap(b.yaw - a.yaw);
      q.fly = { a, b, t: 0, time: d.still ? 0.001 : walk ? clamp(dist / 7, 0.7, 6) : clamp(1.6 + dist * 0.028, 2.2, 5.5), lift: walk ? 0 : Math.min(15, dist * 0.17), then, walk };
      q.vYaw = q.vPitch = q.vAngle = q.vElev = 0;
      d.mode = "fly";
      d.onChange?.();
    };

    // the opening shot: down out of the cloud
    if (!d.arrived) {
      d.arrived = true;
      if (d.pose) {
        const p = d.pose;
        q.yaw = p.yaw;
        q.pitch = p.pitch;
        t.pos.set(p.x, w.walk(p.x, p.z) + EYE, p.z);
        q.ground = t.pos.y;
        d.mode = "stand";
      } else {
        const end = orbitPose();
        t.pos.set(-70, 74, far * 1.45);
        const a = aim(t.pos, 0, 34, 0);
        q.yaw = a.yaw;
        q.pitch = a.pitch;
        start(end, "orbit");
        if (q.fly) {
          q.fly.lift = 0;
          q.fly.time = d.still ? 0.001 : 6.5;
        }
      }
    }

    const c = d.command;
    if (c) {
      d.command = null;
      if (c.to === "whole") {
        d.place = null;
        // leave toward the side the visitor is on
        const side = Math.atan2(t.pos.x, t.pos.z);
        q.angle = Math.abs(side) < 1.2 ? side * 0.6 : Math.sign(side) * 0.7;
        q.elev = 0.075;
        start(orbitPose(), "orbit");
      } else if (c.to === "place") {
        const p = PLACES.find((x) => x.id === c.id);
        if (p) {
          d.place = p.id;
          start(standPose(p.x, p.z, p.look), "stand");
        }
      } else {
        const g = standable(c.x, c.z);
        if (g) {
          d.place = null;
          const near = d.mode === "stand" && Math.hypot(g.x - t.pos.x, g.z - t.pos.z) < 34 && Math.abs(w.walk(g.x, g.z) + EYE - t.pos.y) < 5;
          if (near) start(standPose(g.x, g.z), "stand", true);
          else {
            const b = standPose(g.x, g.z);
            const v = aim(b.p, FALL.x, 9, FALL.z);
            if (Math.hypot(g.x - FALL.x, g.z - FALL.z) > 6 && g.z > FALL.z) Object.assign(b, v);
            else b.pitch = 0.05;
            start(b, "stand");
          }
        }
      }
    }

    // ── movement
    const touch = size.width < 700 ? 1.5 : 1;
    if (d.dragging) q.idle = 0;
    else q.idle += dt;
    if (d.mode === "orbit") {
      if (d.dragX || d.dragY) {
        q.vAngle = (-d.dragX * 0.0042 * touch) / Math.max(dt, 0.008);
        q.vElev = (d.dragY * 0.0028) / Math.max(dt, 0.008);
      }
      if (d.keys.has("left")) q.vAngle = -0.5;
      if (d.keys.has("right")) q.vAngle = 0.5;
      if (d.keys.has("up")) q.vElev = 0.25;
      if (d.keys.has("down")) q.vElev = -0.25;
      const drift = d.still ? 0 : 0.012 * smooth(1.5, 5, q.idle);
      q.angle += (q.vAngle + drift) * dt;
      q.elev = clamp(q.elev + q.vElev * dt, 0.02, 0.72);
      const f = Math.exp(-dt * (d.dragging ? 14 : 3.2));
      q.vAngle *= f;
      q.vElev *= f;
      const o = orbitPose();
      t.pos.copy(o.p);
      q.yaw = o.yaw;
      q.pitch = o.pitch;
    } else if (d.mode === "stand") {
      if (d.dragX || d.dragY) {
        q.vYaw = (d.dragX * 0.0032 * touch) / Math.max(dt, 0.008);
        q.vPitch = (d.dragY * 0.0028 * touch) / Math.max(dt, 0.008);
      }
      q.yaw += q.vYaw * dt;
      q.pitch = clamp(q.pitch + q.vPitch * dt, -1.1, 1.35);
      const f = Math.exp(-dt * (d.dragging ? 16 : 4));
      q.vYaw *= f;
      q.vPitch *= f;
      // walking
      const fwd = (d.keys.has("up") ? 1 : 0) - (d.keys.has("down") ? 1 : 0);
      const side = (d.keys.has("right") ? 1 : 0) - (d.keys.has("left") ? 1 : 0);
      if (fwd || side) {
        const l = Math.hypot(fwd, side);
        const sp = (d.keys.has("run") ? 9 : 5) * dt;
        const dx = ((-Math.sin(q.yaw) * fwd + Math.cos(q.yaw) * side) / l) * sp;
        const dz = ((-Math.cos(q.yaw) * fwd - Math.sin(q.yaw) * side) / l) * sp;
        const free = (x: number, z: number) => {
          if (!w.inside(x, z, 1.6)) return false;
          const g = w.walk(x, z);
          const ahead = w.walk(x + (dx / sp) * 0.6, z + (dz / sp) * 0.6);
          return ahead - g < 0.85 && g - ahead < 1.6;
        };
        // slide along what is in the way
        if (free(t.pos.x + dx, t.pos.z + dz)) {
          t.pos.x += dx;
          t.pos.z += dz;
        } else if (free(t.pos.x + dx, t.pos.z)) t.pos.x += dx;
        else if (free(t.pos.x, t.pos.z + dz)) t.pos.z += dz;
        if (d.place) {
          const p = PLACES.find((x) => x.id === d.place);
          if (p && Math.hypot(p.x - t.pos.x, p.z - t.pos.z) > 4) {
            d.place = null;
            d.onChange?.();
          }
        }
      }
      q.ground = damp(q.ground, w.walk(t.pos.x, t.pos.z) + EYE, 9, dt);
      t.pos.y = q.ground;
      d.pose = { x: t.pos.x, z: t.pos.z, yaw: q.yaw, pitch: q.pitch };
    } else if (q.fly) {
      const f = q.fly;
      f.t = Math.min(1, f.t + dt / f.time);
      const k = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10);
      t.pos.lerpVectors(f.a.p, f.b.p, k);
      if (f.walk) {
        // dragging still works on the way
        q.yaw += d.dragX * 0.0032 * touch;
        q.pitch = clamp(q.pitch + d.dragY * 0.0028 * touch, -1.1, 1.35);
        t.pos.y = damp(cam.position.y, w.walk(t.pos.x, t.pos.z) + EYE, 10, dt);
        if (f.t === 1) t.pos.y = lerp(t.pos.y, f.b.p.y, 0.5);
      } else {
        t.pos.y += Math.sin(Math.PI * k) * f.lift;
        q.yaw = lerp(f.a.yaw, f.b.yaw, k);
        q.pitch = lerp(f.a.pitch, f.b.pitch, k) - Math.sin(Math.PI * k) * 0.1 * (f.lift > 1 ? 1 : 0);
        if (w.inside(t.pos.x, t.pos.z, -3)) {
          // stay above whatever is below and just ahead
          const hx = (f.b.p.x - f.a.p.x) * 0.03;
          const hz = (f.b.p.z - f.a.p.z) * 0.03;
          const g = Math.max(w.walk(t.pos.x, t.pos.z), w.walk(t.pos.x + hx, t.pos.z + hz), w.walk(t.pos.x - hx, t.pos.z - hz));
          t.pos.y = Math.max(t.pos.y, g + EYE * 0.98);
        }
      }
      if (f.t >= 1) {
        q.fly = null;
        q.ground = t.pos.y;
        d.mode = f.then;
        if (f.then === "orbit") d.pose = null;
        d.onChange?.();
      }
    }
    d.dragX = d.dragY = 0;

    // a little life: the head follows the pointer
    const px = d.pointer && !d.still ? d.pointer.x / size.width - 0.5 : 0;
    const py = d.pointer && !d.still ? d.pointer.y / size.height - 0.5 : 0;
    q.swayX = damp(q.swayX, d.dragging ? q.swayX : px, 2.5, dt);
    q.swayY = damp(q.swayY, d.dragging ? q.swayY : py, 2.5, dt);
    cam.position.copy(t.pos);
    cam.rotation.set(q.pitch - q.swayY * 0.05, q.yaw - q.swayX * 0.08, 0, "YXZ");
    cam.updateMatrixWorld();

    d.fallDistance = Math.min(
      Math.hypot(t.pos.x - FALL.x, t.pos.y - 5, t.pos.z - FALL.z),
      8 + Math.hypot(t.pos.x - STREAM[STREAM.length - 1].x, t.pos.z - STREAM[STREAM.length - 1].z),
    );

    // ── pins on the page
    q.turn++;
    const pin = (el: HTMLElement | null, p: THREE.Vector3, i: number, hide: boolean, min: number) => {
      if (!el) return -1;
      t.v.copy(p).project(cam);
      const on = t.v.z < 1 && Math.abs(t.v.x) < 1.1 && Math.abs(t.v.y) < 1.1 && !hide;
      if (!on) {
        el.style.opacity = "0";
        el.style.visibility = "hidden";
        return -1;
      }
      // is a hill in the way? looked up for a few pins each frame
      if (q.seen[i] === undefined || q.turn % 7 === i % 7) {
        t.dir.copy(p).sub(cam.position);
        const l = t.dir.length();
        t.dir.divideScalar(l);
        const hit = castGround(w, cam.position, t.dir, l - 1);
        q.seen[i] = hit ? 0 : 1;
      }
      const x = (t.v.x * 0.5 + 0.5) * size.width;
      const y = (-t.v.y * 0.5 + 0.5) * size.height;
      el.style.visibility = "visible";
      el.style.opacity = String(q.seen[i] ? 1 : min);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      return Math.hypot((d.pointer?.x ?? -999) - x, (d.pointer?.y ?? -999) - y);
    };
    const flying = d.mode === "fly" && !q.fly?.walk;
    pins3.places.forEach((p, i) => pin(pins.current.places[i], p, i, flying || p.distanceTo(cam.position) < 4.5, 0.38));

    let hot: number | null = d.hotLabel;
    pins3.poems.forEach((p, i) => {
      const dist = p.distanceTo(cam.position);
      const off = pin(pins.current.poems[i], t.w.copy(p).setY(p.y + 0.95 + dist * 0.006), 20 + i, flying, 0.5);
      if (!d.pointer || d.dragging || flying || off < 0) return;
      t.v.copy(p).project(cam);
      const dx = (t.v.x * 0.5 + 0.5) * size.width - d.pointer.x;
      const dy = (-t.v.y * 0.5 + 0.5) * size.height - d.pointer.y;
      const reach = Math.max(24, (1.1 / dist) * size.height * 0.8);
      if (Math.hypot(dx, dy) < reach && q.seen[20 + i]) hot = i;
    });
    d.hot.current = hot;

    // ── ground under the pointer
    let spot: { x: number; z: number } | null = null;
    if (d.pointer && !d.dragging && !flying && hot === null) {
      t.dir.set((d.pointer.x / size.width) * 2 - 1, -(d.pointer.y / size.height) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
      const hit = castGround(w, cam.position, t.dir);
      if (hit && hit.t > 2.2) spot = standable(hit.x, hit.z);
    }
    const r = ring.current;
    if (r) {
      ringMat.opacity = damp(ringMat.opacity, spot ? 0.75 : 0, 10, dt);
      r.visible = ringMat.opacity > 0.01;
      if (spot) {
        const y = w.walk(spot.x, spot.z);
        const e = 0.4;
        t.n.set(w.walk(spot.x - e, spot.z) - w.walk(spot.x + e, spot.z), 2 * e, w.walk(spot.x, spot.z - e) - w.walk(spot.x, spot.z + e)).normalize();
        r.position.set(spot.x, y + 0.14, spot.z);
        r.quaternion.setFromUnitVectors(t.w.set(0, 0, 1), t.n);
        r.scale.setScalar(Math.max(0.42, cam.position.distanceTo(r.position) * 0.017));
      }
    }
    gl.domElement.style.cursor = d.dragging ? "grabbing" : hot !== null || spot ? "pointer" : "grab";

    if (d.click) {
      const hadLantern = hot;
      d.click = null;
      if (hadLantern !== null) d.onOpen?.(hadLantern);
      else if (spot) d.command = { to: "ground", x: spot.x, z: spot.z };
    }
  });

  return (
    <mesh ref={ring} material={ringMat} renderOrder={8} visible={false}>
      <ringGeometry args={[0.78, 1, 48]} />
    </mesh>
  );
}
