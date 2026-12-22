"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, type SceneProps } from "../kit";

/**
 * RTL to GDSII, as a loop: the floorplan and pad ring appear, the arithmetic
 * blocks drop in, standard cells fill the rows, routing draws itself across,
 * then the finished layout glows and the flow starts again.
 */
export default function LayoutScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 7.5, 7.5]} target={[0, -0.6, 0.4]} bloom={0.7}>
      <Layout />
    </Stage>
  );
}

const W = 8;
const H = 5.4;
const LOOP = 11;
const ROWS = 18;

const MACROS = [
  { name: "CLA", x: -2.6, z: -1.3, w: 1.9, d: 1.4 },
  { name: "WALLACE TREE", x: 0.6, z: -1.3, w: 2.6, d: 1.4 },
  { name: "DIVIDER", x: 2.95, z: 0.6, w: 1.4, d: 2.4 },
];

function Layout() {
  const cells = useRef<THREE.InstancedMesh>(null);
  const pads = useRef<THREE.InstancedMesh>(null);
  const macroRefs = useRef<(THREE.Group | null)[]>([]);
  const stageLabel = useRef<(THREE.Mesh | null)[]>([]);

  const data = useMemo(() => {
    const r = rng("gdsii");
    const cellList: { x: number; z: number; w: number; row: number; t: number }[] = [];
    for (let row = 0; row < ROWS; row++) {
      const z = -H / 2 + 0.35 + row * ((H - 0.7) / ROWS);
      let x = -W / 2 + 0.35;
      while (x < W / 2 - 0.35) {
        const w = 0.08 + r() * 0.22;
        const inMacro = MACROS.some((m) => Math.abs(x - m.x) < m.w / 2 + 0.05 && Math.abs(z - m.z) < m.d / 2 + 0.05);
        if (!inMacro && r() > 0.12) cellList.push({ x: x + w / 2, z, w, row, t: r() });
        x += w + 0.02;
      }
    }
    // routing: Manhattan nets
    const segs: number[] = [];
    const segT: number[] = [];
    for (let n = 0; n < 140; n++) {
      let x = (r() - 0.5) * (W - 0.6);
      let z = (r() - 0.5) * (H - 0.6);
      const y = 0.1 + (n % 3) * 0.05;
      for (let k = 0; k < 3; k++) {
        const nx = k % 2 === 0 ? Math.max(-W / 2 + 0.3, Math.min(W / 2 - 0.3, x + (r() - 0.5) * 3)) : x;
        const nz = k % 2 === 1 ? Math.max(-H / 2 + 0.3, Math.min(H / 2 - 0.3, z + (r() - 0.5) * 2)) : z;
        segs.push(x, y, z, nx, y, nz);
        segT.push(r(), r());
        x = nx;
        z = nz;
      }
    }
    const routeGeo = new THREE.BufferGeometry();
    routeGeo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    routeGeo.setAttribute("aT", new THREE.Float32BufferAttribute(segT, 1));
    return { cellList, routeGeo };
  }, []);

  const routeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uShow: { value: 0 }, uGlow: { value: 0 } },
        vertexShader: `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying float vT; uniform float uShow; uniform float uGlow;
          void main(){ float on = step(vT, uShow); vec3 c = mix(vec3(0.56,0.7,1.0), vec3(0.89,0.69,0.38), step(0.7, fract(vT*7.0)));
          gl_FragColor = vec4(c * on * (0.55 + uGlow*0.8), 1.0); }`,
      }),
    [],
  );

  const outline = useMemo(() => {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, 0.02, H));
    return g;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const dim = useMemo(() => new THREE.Color("#1b2030"), []);

  useFrame((st) => {
    const t = st.clock.elapsedTime % LOOP;
    // phases: 0-1 floorplan, 1-2.5 macros, 2.5-6 cells, 6-9 routing, 9-11 glow
    const macroP = Math.min(1, Math.max(0, (t - 1) / 1.5));
    const cellP = Math.min(1, Math.max(0, (t - 2.5) / 3.5));
    const routeP = Math.min(1, Math.max(0, (t - 6) / 3));
    const glow = t > 9 ? Math.sin(((t - 9) / 2) * Math.PI) : 0;
    routeMat.uniforms.uShow.value = routeP;
    routeMat.uniforms.uGlow.value = glow;

    macroRefs.current.forEach((g, i) => {
      if (!g) return;
      const p = Math.min(1, Math.max(0, macroP * 3 - i));
      g.position.y = (1 - p) * 2.5;
      g.visible = p > 0;
    });

    const m = cells.current;
    if (m) {
      data.cellList.forEach((c, i) => {
        const appear = cellP * (ROWS + 4) - c.row - c.t * 3;
        const s = Math.min(1, Math.max(0, appear));
        dummy.position.set(c.x, 0.04 * s + (1 - s) * 0.8, c.z);
        dummy.scale.set(c.w, Math.max(0.001, s), 0.2);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        const flash = Math.max(0, 1 - (appear - 1) * 2);
        col.copy(dim).lerp(i % 9 === 0 ? gold : ice, Math.min(1, flash * 0.9 + glow * 0.35));
        m.setColorAt(i, col);
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    stageLabel.current.forEach((l, i) => {
      if (!l) return;
      const ranges = [
        [0, 2.5],
        [2.5, 6],
        [6, 9],
        [9, 11],
      ];
      l.visible = t >= ranges[i][0] && t < ranges[i][1];
    });
  });

  // pad ring
  const padRef = (m: THREE.InstancedMesh | null) => {
    if (!m || m.userData.done) return;
    let k = 0;
    const d = new THREE.Object3D();
    for (let i = 0; i < 20; i++) {
      const x = -W / 2 + 0.3 + (i / 19) * (W - 0.6);
      [-H / 2 - 0.25, H / 2 + 0.25].forEach((z) => {
        d.position.set(x, 0.03, z);
        d.updateMatrix();
        m.setMatrixAt(k++, d.matrix);
      });
    }
    for (let i = 0; i < 13; i++) {
      const z = -H / 2 + 0.3 + (i / 12) * (H - 0.6);
      [-W / 2 - 0.25, W / 2 + 0.25].forEach((x) => {
        d.position.set(x, 0.03, z);
        d.updateMatrix();
        m.setMatrixAt(k++, d.matrix);
      });
    }
    m.instanceMatrix.needsUpdate = true;
    m.userData.done = true;
  };

  return (
    <group rotation={[0, -0.18, 0]} position={[0, -0.9, 0.3]}>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[W + 0.9, 0.04, H + 0.9]} />
        <meshStandardMaterial color="#05060a" metalness={0.6} roughness={0.4} />
      </mesh>
      <lineSegments geometry={outline}>
        <lineBasicMaterial color={C.gold} transparent opacity={0.6} />
      </lineSegments>
      <instancedMesh
        ref={(m) => {
          pads.current = m;
          padRef(m);
        }}
        args={[undefined, undefined, 66]}
      >
        <boxGeometry args={[0.2, 0.04, 0.2]} />
        <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.3} emissive={C.gold} emissiveIntensity={0.15} />
      </instancedMesh>
      {MACROS.map((mc, i) => (
        <group
          key={mc.name}
          ref={(el) => {
            macroRefs.current[i] = el;
          }}
          position={[mc.x, 0, mc.z]}
        >
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[mc.w, 0.1, mc.d]} />
            <meshStandardMaterial color="#0c0f18" metalness={0.5} roughness={0.35} emissive={C.ice} emissiveIntensity={0.05} />
          </mesh>
          <Label text={mc.name} color={C.iceSoft} height={0.17} position={[0, 0.13, 0]} rotation-x={-Math.PI / 2} />
        </group>
      ))}
      <instancedMesh ref={cells} args={[undefined, undefined, data.cellList.length]}>
        <boxGeometry args={[1, 0.08, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <lineSegments geometry={data.routeGeo} material={routeMat} />
      {["FLOORPLAN · MACROS", "PLACEMENT", "ROUTING", "GDSII"].map((s, i) => (
        <Label
          key={s}
          ref={(el: THREE.Mesh | null) => {
            stageLabel.current[i] = el;
          }}
          text={s}
          color={i === 3 ? C.gold : C.iceSoft}
          height={0.26}
          position={[-W / 2, 0.05, H / 2 + 0.75]}
          rotation-x={-Math.PI / 2}
          align="left"
        />
      ))}
    </group>
  );
}
