"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { clampDelta, easeOut, homeView, isFiniteVec, type SiteLayout, type Vec3 } from "./layout";

export type CameraCommand = { kind: "home" } | { kind: "focus"; pos: Vec3; target: Vec3 };
export type CameraRequest = { cmd: CameraCommand; nonce: number };

type Props = {
  layout: SiteLayout;
  bounds: { x: number; y: number; z: number };
  request: CameraRequest | null;
  rotate: boolean;
};

const FRAMES = 25;
const v3 = (a: Vec3) => new THREE.Vector3(a[0], a[1], a[2]);

/**
 * Orbit controls plus the guards from the demo:
 * - a NaN camera/target (bad pinch or zoom) is restored to the last good view and the controls are recreated
 * - the orbit target cannot be panned outside the plot
 * - camera moves animate with ease-out, or jump when reduced motion is requested
 */
export function CameraRig({ layout, bounds, request, rotate }: Props) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  // aspect is read once per site so resizing does not yank the camera around
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const home = useMemo(() => homeView(layout, size.width / Math.max(1, size.height)), [layout]);
  const controls = useRef<OrbitControlsImpl>(null);
  const [controlsKey, setControlsKey] = useState(0);
  const last = useRef({ p: v3(home.pos), t: v3(home.target) });
  const anim = useRef<{ fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3; k: number } | null>(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.current = mq.matches;
    const on = () => (reducedMotion.current = mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // test hook (dev only): lets E2E tests break the camera and check that it recovers
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __nirmanCamera?: THREE.Camera }).__nirmanCamera = camera;
  }, [camera]);

  // first view
  useEffect(() => {
    camera.position.copy(v3(home.pos));
    camera.up.set(0, 1, 0);
    last.current = { p: v3(home.pos), t: v3(home.target) };
    if (controls.current) {
      controls.current.target.copy(last.current.t);
      controls.current.update();
    }
    // only when the site itself changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home.pos[0], home.pos[1], home.pos[2], home.target[1]]);

  // recreated controls start at target (0,0,0): give them the last good target
  useEffect(() => {
    if (!controlsKey || !controls.current) return;
    controls.current.target.copy(last.current.t);
    controls.current.update();
  }, [controlsKey]);

  const recover = () => {
    camera.position.copy(last.current.p);
    camera.up.set(0, 1, 0);
    camera.lookAt(last.current.t);
    if (controls.current) controls.current.target.copy(last.current.t);
    anim.current = null;
    setControlsKey((k) => k + 1);
  };

  // camera commands (home / focus)
  useEffect(() => {
    if (!request) return;
    const c = controls.current;
    if (!c) return;
    if (!isFiniteVec(camera.position) || !isFiniteVec(c.target)) recover();
    const to = request.cmd.kind === "home" ? home : request.cmd;
    const tp = v3(to.pos), tt = v3(to.target);
    if (reducedMotion.current) {
      camera.position.copy(tp);
      c.target.copy(tt);
      c.update();
      anim.current = null;
      return;
    }
    anim.current = { fp: camera.position.clone(), ft: c.target.clone(), tp, tt, k: 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    const cam = c.object;
    if (!isFiniteVec(cam.position) || !isFiniteVec(c.target) || !Number.isFinite(cam.quaternion.w)) {
      recover();
      return;
    }

    const a = anim.current;
    if (a) {
      a.k++;
      const e = easeOut(Math.min(1, a.k / FRAMES));
      cam.position.lerpVectors(a.fp, a.tp, e);
      c.target.lerpVectors(a.ft, a.tt, e);
      cam.lookAt(c.target);
      if (a.k >= FRAMES) anim.current = null;
    }

    const { dx, dy, dz } = clampDelta(c.target, bounds);
    if (dx || dy || dz) {
      c.target.x += dx; c.target.y += dy; c.target.z += dz;
      cam.position.x += dx; cam.position.y += dy; cam.position.z += dz;
    }

    last.current.p.copy(cam.position);
    last.current.t.copy(c.target);
  });

  return (
    <OrbitControls
      key={controlsKey}
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.08}
      minDistance={12}
      maxDistance={900}
      autoRotate={rotate}
      autoRotateSpeed={0.6}
      onStart={() => (anim.current = null)}
    />
  );
}
