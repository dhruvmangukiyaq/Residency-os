"use client";

import type { ThreeEvent } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { SELECTED_COLOR, STATUS_COLOR } from "@/lib/constants";
import type { BuildingDTO, FlatDTO } from "@/types";
import { FD, FH, FW, flatPosition } from "./layout";
import { getWindowTexture } from "./textures";

export type ColorMode = "colors" | "status";
export type HoverInfo = { flat: FlatDTO; building: BuildingDTO; clientX: number; clientY: number } | null;

const geometry = new THREE.BoxGeometry(FW - 0.18, FH - 0.1, FD - 0.18);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -10_000, 0);
const DRAG_PX = 6;
const HOVER = new THREE.Color(SELECTED_COLOR);

type Props = {
  building: BuildingDTO;
  mode: ColorMode;
  floorLimit: number;
  onSelect: (flat: FlatDTO) => void;
  onHover: (info: HoverInfo) => void;
};

/** All flats of one building as a single InstancedMesh. Instance i = building.flats[i]. */
export function Flats({ building, mode, floorLimit, onSelect, onHover }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const hovered = useRef<number | null>(null);
  const count = building.flats.length;
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map: getWindowTexture(), roughness: 0.75 }), []);
  useLayoutEffect(() => () => material.dispose(), [material]);

  const baseColor = (f: FlatDTO, c: THREE.Color) =>
    mode === "status" ? c.set(STATUS_COLOR[f.status]) : c.set(building.color);

  // positions (and hiding floors above the limit)
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    building.flats.forEach((f, i) => {
      if (f.floor > floorLimit) {
        m.setMatrixAt(i, HIDDEN);
        return;
      }
      const [x, y, z] = flatPosition(building.perFloor, f.floor, f.unit);
      o.position.set(x, y, z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.computeBoundingBox();
  }, [building.flats, building.perFloor, floorLimit]);

  // colours
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    building.flats.forEach((f, i) => m.setColorAt(i, i === hovered.current ? HOVER : baseColor(f, c)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building.flats, building.color, mode]);

  /** Highlight the hovered flat without a React render. */
  const setHovered = (i: number | null) => {
    const m = ref.current;
    if (!m || hovered.current === i) return;
    const c = new THREE.Color();
    if (hovered.current !== null && building.flats[hovered.current]) {
      m.setColorAt(hovered.current, baseColor(building.flats[hovered.current], c));
    }
    if (i !== null) m.setColorAt(i, HOVER);
    hovered.current = i;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };

  const flatAt = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
    e.instanceId === undefined ? undefined : building.flats[e.instanceId];

  if (!count) return null;
  return (
    <instancedMesh
      key={count}
      ref={ref}
      args={[geometry, material, count]}
      castShadow
      receiveShadow
      onClick={(e) => {
        if (e.delta > DRAG_PX) return; // that was a drag to orbit
        const f = flatAt(e);
        if (!f || f.floor > floorLimit) return;
        e.stopPropagation();
        onSelect(f);
      }}
      onPointerMove={(e) => {
        const f = flatAt(e);
        if (!f || f.floor > floorLimit) return;
        e.stopPropagation();
        setHovered(e.instanceId ?? null);
        onHover({ flat: f, building, clientX: e.nativeEvent.clientX, clientY: e.nativeEvent.clientY });
      }}
      onPointerOut={() => {
        setHovered(null);
        onHover(null);
      }}
    />
  );
}
