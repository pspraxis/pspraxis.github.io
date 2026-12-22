import * as THREE from "three";
import { BLACKHOLE_FRAG } from "@/lib/gl/blackhole-shaders";
import { holePath } from "./dive";

/**
 * The opening of the dive: a Schwarzschild black hole traced per pixel (the
 * same geodesic tracer the site used for its first hero), rendered into a
 * float target while the camera falls in. The camera flies down through the
 * accretion disk, so the thin warm corona that hugs the disk plane is made
 * stronger while it is inside it: that is the glowing gas you pass through.
 */

const VERT = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = BLACKHOLE_FRAG.replace("#version 300 es", "")
  .replace("uniform float uDiskGain;", "uniform float uDiskGain;\nuniform float uCorona;")
  .replace("dt * 0.006 * uDiskGain", "dt * 0.006 * uDiskGain * uCorona");

export function makeHoleMaterial() {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3(0, 2, 30) },
      uCamRot: { value: new THREE.Matrix3() },
      uFocal: { value: 1.5 },
      uShift: { value: new THREE.Vector2(0, 0) },
      uSteps: { value: 200 },
      uPix: { value: 0.001 },
      uDoppler: { value: 2.6 },
      uDiskGain: { value: 1.0 },
      uCorona: { value: 1.0 },
    },
    depthTest: false,
    depthWrite: false,
  });
}

/** How deep in the disk gas the camera is (0 outside, 1 in its mid-plane). */
export function inDisk(p: number) {
  const { r, incl } = holePath(p);
  const y = r * Math.sin((incl * Math.PI) / 180);
  const radial = r > 3 && r < 15 ? 1 : 0;
  return radial * Math.exp(-(y * y) / 0.35);
}

/** Camera for the tracer: a slow spiral in, looking at the hole. Returns the focal length. */
export function holeCamera(p: number, time: number, px: number, py: number, out: { pos: THREE.Vector3; rot: THREE.Matrix3 }) {
  const { r, incl: inclDeg, t } = holePath(p);
  const deg = Math.PI / 180;
  const incl = (inclDeg + py * 1.5) * deg;
  const az = (time * 0.6 + px * 4 + t * 80) * deg;
  out.pos.set(r * Math.cos(incl) * Math.sin(az), r * Math.sin(incl), r * Math.cos(incl) * Math.cos(az));
  const f = out.pos.clone().multiplyScalar(-1).normalize();
  // Look slightly ahead of the hole while crossing the disk, so the disk sweeps past.
  const roll = (-8 + px * 1.2 - t * 18) * deg;
  const up = new THREE.Vector3(Math.sin(roll), Math.cos(roll), 0);
  const right = new THREE.Vector3().crossVectors(f, up).normalize();
  const u = new THREE.Vector3().crossVectors(right, f);
  out.rot.set(right.x, u.x, -f.x, right.y, u.y, -f.y, right.z, u.z, -f.z);
  // Widen the lens as you fall, so the shadow swallows the sky.
  return 1.6 - 0.7 * Math.pow(t, 2);
}
