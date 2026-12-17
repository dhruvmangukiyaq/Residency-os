"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo } from "react";
import type { FlatDTO, ProjectDTO } from "@/types";
import { Building } from "./Building";
import { CameraRig, type CameraRequest } from "./CameraRig";
import type { ColorMode, HoverInfo } from "./Flats";
import { homeView, panBounds, type SiteLayout } from "./layout";
import { PlanPlaceholder, PlanSite, Site } from "./Site";

export type SceneProps = {
  project: ProjectDTO;
  layout: SiteLayout;
  mode: ColorMode;
  floorLimit: number;
  rotate: boolean;
  request: CameraRequest | null;
  onSelect: (flat: FlatDTO) => void;
  onHover: (info: HoverInfo) => void;
};

export default function ResidencyScene({ project, layout, mode, floorLimit, rotate, request, onSelect, onHover }: SceneProps) {
  const startHome = useMemo(() => homeView(layout), [layout]);
  const bounds = useMemo(() => panBounds(layout), [layout]);
  const span = Math.max(layout.PW, layout.PD);
  const sun: [number, number, number] = [span * 0.45, span * 0.9, span * 0.35];

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 42, near: 1, far: 3000, position: startHome.pos }}
      gl={{ antialias: true, preserveDrawingBuffer: false }}
      onCreated={({ gl }) => gl.setClearColor("#cfe3ef")}
    >
      <fog attach="fog" args={["#cfe3ef", span * 2.2, span * 6]} />
      <hemisphereLight args={["#ffffff", "#8a7f70", 0.9]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        castShadow
        intensity={1.6}
        position={sun}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-span * 0.75}
        shadow-camera-right={span * 0.75}
        shadow-camera-top={span * 0.75}
        shadow-camera-bottom={-span * 0.75}
        shadow-camera-near={1}
        shadow-camera-far={span * 4}
      />
      {layout.mode === "plan" && project.sitePlan ? (
        <Suspense fallback={<PlanPlaceholder layout={layout} />}>
          <PlanSite layout={layout} url={project.sitePlan.url} />
        </Suspense>
      ) : (
        <Site layout={layout} projectName={project.name} />
      )}
      {project.buildings.map((b, i) => (
        <Building
          key={b.id}
          b={b}
          pos={layout.positions[i]}
          mode={mode}
          floorLimit={floorLimit}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}
      <CameraRig layout={layout} bounds={bounds} request={request} rotate={rotate} />
    </Canvas>
  );
}
