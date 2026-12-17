import * as THREE from "three";

let windowTex: THREE.CanvasTexture | null = null;

/** 64×64 facade tile: white wall, dark glass, balcony rail. Drawn once and shared. */
export function getWindowTexture() {
  if (windowTex) return windowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  // glass
  g.fillStyle = "#33424f";
  g.fillRect(12, 8, 40, 34);
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(14, 10, 14, 30);
  // mullion
  g.fillStyle = "#e9e6e0";
  g.fillRect(31, 8, 2, 34);
  // balcony slab + rail
  g.fillStyle = "#cfcac2";
  g.fillRect(6, 56, 52, 4);
  g.fillStyle = "#8b9095";
  g.fillRect(6, 44, 52, 2);
  for (let x = 8; x <= 56; x += 6) g.fillRect(x, 44, 1.5, 12);
  // floor line
  g.fillStyle = "#d8d3cb";
  g.fillRect(0, 62, 64, 2);

  windowTex = new THREE.CanvasTexture(c);
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.anisotropy = 4;
  return windowTex;
}
