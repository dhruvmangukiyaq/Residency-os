"use client";

import { Html, useTexture } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { SiteLayout } from "./layout";

const ROAD = "#5d6166";
const PAVING = "#d9d2c5";
const WALL = "#ece6da";

function Box({ size, pos, color, shadow = true }: { size: [number, number, number]; pos: [number, number, number]; color: string; shadow?: boolean }) {
  return (
    <mesh position={pos} castShadow={shadow} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Flat({ w, d, x, z, y = 0.02, color }: { w: number; d: number; x: number; z: number; y?: number; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, y, z]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Trees({ points }: { points: [number, number][] }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    points.forEach(([x, z], i) => {
      const s = 0.85 + ((i * 37) % 10) / 25;
      o.position.set(x, 1.1 * s, z);
      o.scale.set(s, s, s);
      o.updateMatrix();
      trunks.current!.setMatrixAt(i, o.matrix);
      o.position.set(x, 3.2 * s, z);
      o.updateMatrix();
      crowns.current!.setMatrixAt(i, o.matrix);
    });
    trunks.current!.instanceMatrix.needsUpdate = true;
    crowns.current!.instanceMatrix.needsUpdate = true;
    trunks.current!.computeBoundingSphere();
    crowns.current!.computeBoundingSphere();
  }, [points]);
  if (!points.length) return null;
  return (
    <group raycast={() => null}>
      <instancedMesh key={`t${points.length}`} ref={trunks} args={[undefined, undefined, points.length]} castShadow raycast={() => null}>
        <cylinderGeometry args={[0.25, 0.35, 2.2, 6]} />
        <meshStandardMaterial color="#7a5a3a" />
      </instancedMesh>
      <instancedMesh key={`c${points.length}`} ref={crowns} args={[undefined, undefined, points.length]} castShadow raycast={() => null}>
        <icosahedronGeometry args={[1.9, 0]} />
        <meshStandardMaterial color="#4f8a43" flatShading />
      </instancedMesh>
    </group>
  );
}

/** Ground, plot, roads, compound wall with gate, pool, clubhouse and trees. */
export function Site({ layout, projectName }: { layout: SiteLayout; projectName: string }) {
  const { PW, PD, W, D, cd, rows, front, dims } = layout;
  const maxD = Math.max(...dims.map((d) => d.d), 12);
  const frontEdge = PD / 2;
  const zoneZ = D / 2; // centre of the amenity zone
  const gate = 10;
  const wallH = 1.8, wallT = 0.4;
  const sideX = W / 2 + 5;
  const amenX = Math.max(15, W / 4);

  const rowRoads = useMemo(
    () => Array.from({ length: rows }, (_, r) => (r - (rows - 1) / 2) * cd - front / 2 + maxD / 2 + (cd - maxD) / 2),
    [rows, cd, front, maxD],
  );

  const trees = useMemo(() => {
    const pts: [number, number][] = [];
    const inset = 3.2, step = 8;
    for (let x = -PW / 2 + inset; x <= PW / 2 - inset; x += step) {
      pts.push([x, -PD / 2 + inset]);
      if (Math.abs(x) > gate / 2 + 4) pts.push([x, PD / 2 - inset]);
    }
    for (let z = -PD / 2 + inset + step; z <= PD / 2 - inset - step; z += step) {
      pts.push([-PW / 2 + inset, z], [PW / 2 - inset, z]);
    }
    return pts;
  }, [PW, PD]);

  return (
    <group>
      {/* ground and plot */}
      <Flat w={Math.max(PW, PD) * 6} d={Math.max(PW, PD) * 6} x={0} z={0} y={-0.02} color="#8fb070" />
      <Flat w={PW} d={PD} x={0} z={0} y={0} color={PAVING} />
      {/* lawn in the amenity zone */}
      <Flat w={W - 4} d={front - 12} x={0} z={zoneZ} y={0.01} color="#9cc27c" />

      {/* roads: one in front of each building row, two along the sides, one from the gate */}
      {rowRoads.map((z, i) => (
        <Flat key={i} w={W + 10} d={6} x={0} z={z} color={ROAD} />
      ))}
      <Flat w={6} d={PD - 4} x={-sideX} z={0} y={0.025} color={ROAD} />
      <Flat w={6} d={PD - 4} x={sideX} z={0} y={0.025} color={ROAD} />
      <Flat w={7} d={front + 4} x={0} z={frontEdge - (front + 4) / 2} y={0.03} color={ROAD} />
      {/* public road outside the gate */}
      <Flat w={Math.max(PW, PD) * 6} d={10} x={0} z={frontEdge + 8} y={-0.01} color="#4b4f54" />

      {/* compound wall with a gap for the gate */}
      <Box size={[PW, wallH, wallT]} pos={[0, wallH / 2, -PD / 2]} color={WALL} />
      <Box size={[wallT, wallH, PD]} pos={[-PW / 2, wallH / 2, 0]} color={WALL} />
      <Box size={[wallT, wallH, PD]} pos={[PW / 2, wallH / 2, 0]} color={WALL} />
      <Box size={[(PW - gate) / 2, wallH, wallT]} pos={[-(PW + gate) / 4, wallH / 2, frontEdge]} color={WALL} />
      <Box size={[(PW - gate) / 2, wallH, wallT]} pos={[(PW + gate) / 4, wallH / 2, frontEdge]} color={WALL} />

      {/* gate pillars and name board */}
      <Box size={[1.2, 4.2, 1.2]} pos={[-gate / 2, 2.1, frontEdge]} color="#b4532a" />
      <Box size={[1.2, 4.2, 1.2]} pos={[gate / 2, 2.1, frontEdge]} color="#b4532a" />
      <Box size={[gate + 1.2, 1.1, 0.5]} pos={[0, 4.6, frontEdge]} color="#3b2a20" />
      <Html position={[0, 4.6, frontEdge + 0.4]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="whitespace-nowrap rounded bg-[#3b2a20] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#f6e7c8]">
          {projectName}
        </div>
      </Html>

      {/* pool */}
      <group position={[-amenX, 0, zoneZ]}>
        <Box size={[15, 0.5, 9]} pos={[0, 0.25, 0]} color="#e8e2d6" shadow={false} />
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.52, 0]}>
          <planeGeometry args={[13, 7]} />
          <meshStandardMaterial color="#47a7d6" roughness={0.15} metalness={0.1} />
        </mesh>
      </group>

      {/* clubhouse */}
      <group position={[amenX, 0, zoneZ]}>
        <Box size={[12, 4.5, 8]} pos={[0, 2.25, 0]} color="#f1ebe0" />
        <Box size={[13, 0.4, 9]} pos={[0, 4.7, 0]} color="#b4532a" />
        <Box size={[8, 2.4, 0.1]} pos={[0, 1.6, 4.02]} color="#33424f" shadow={false} />
      </group>

      <Trees points={trees} />
    </group>
  );
}

/** Ground for a residency with an uploaded site plan: the image itself is the plot. */
export function PlanSite({ layout, url }: { layout: SiteLayout; url: string }) {
  const tex = useTexture(url);
  useLayoutEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
  }, [tex]);
  const span = Math.max(layout.PW, layout.PD);
  return (
    <group>
      <Flat w={span * 6} d={span * 6} x={0} z={0} y={-0.05} color="#8fb070" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[layout.PW, layout.PD]} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Shown while the site plan image loads. */
export function PlanPlaceholder({ layout }: { layout: SiteLayout }) {
  return <Flat w={layout.PW} d={layout.PD} x={0} z={0} y={0} color={PAVING} />;
}
