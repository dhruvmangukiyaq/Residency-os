"use client";

import { Html } from "@react-three/drei";
import type { BuildingDTO, FlatDTO } from "@/types";
import { POD, buildingDims, buildingHeight } from "./layout";
import { Flats, type ColorMode, type HoverInfo } from "./Flats";

type Props = {
  b: BuildingDTO;
  pos: { x: number; z: number; rot: number };
  mode: ColorMode;
  floorLimit: number;
  onSelect: (flat: FlatDTO) => void;
  onHover: (info: HoverInfo) => void;
};

/** Podium, flats, roof slab, water tank and a label. */
export function Building({ b, pos, mode, floorLimit, onSelect, onHover }: Props) {
  const { w, d } = buildingDims(b.perFloor);
  const visibleFloors = Math.min(b.floors, floorLimit);
  const top = buildingHeight(visibleFloors);
  const roofVisible = floorLimit >= b.floors;

  return (
    <group position={[pos.x, 0, pos.z]} rotation-y={(-pos.rot * Math.PI) / 180}>
      <mesh position={[0, POD / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 1.4, POD, d + 1.4]} />
        <meshStandardMaterial color="#a9a296" />
      </mesh>

      <Flats building={b} mode={mode} floorLimit={floorLimit} onSelect={onSelect} onHover={onHover} />

      {roofVisible && (
        <group position={[0, top, 0]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.5, 0.36, d + 0.5]} />
            <meshStandardMaterial color="#cfc8bb" />
          </mesh>
          <mesh position={[w / 4, 1.4, -d / 4]} castShadow>
            <boxGeometry args={[3, 2.1, 2.2]} />
            <meshStandardMaterial color="#e6e1d6" />
          </mesh>
        </group>
      )}

      <Html position={[0, top + (roofVisible ? 4.2 : 2), 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div className="whitespace-nowrap rounded-full bg-ink/85 px-2.5 py-0.5 text-xs font-semibold text-white shadow">
          Building {b.name}
        </div>
      </Html>
    </group>
  );
}
