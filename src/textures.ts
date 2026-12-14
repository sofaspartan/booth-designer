import * as THREE from "three";
import type { FitMode } from "./types";

const images = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  const cached = images.get(dataUrl);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = dataUrl;
  });
  images.set(dataUrl, promise);
  return promise;
}

export async function makeFaceTexture(
  dataUrl: string,
  faceW: number,
  faceH: number,
  fit: FitMode,
  background: string,
): Promise<THREE.CanvasTexture> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  const max = 1024;
  const aspect = Math.max(0.05, faceW) / Math.max(0.05, faceH);
  if (aspect >= 1) {
    canvas.width = max;
    canvas.height = Math.max(2, Math.round(max / aspect));
  } else {
    canvas.height = max;
    canvas.width = Math.max(2, Math.round(max * aspect));
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const ir = img.width / Math.max(1, img.height);
  const cr = canvas.width / canvas.height;
  let dw: number;
  let dh: number;
  if (fit === "cover") {
    if (ir > cr) {
      dh = canvas.height;
      dw = dh * ir;
    } else {
      dw = canvas.width;
      dh = dw / ir;
    }
  } else if (ir > cr) {
    dw = canvas.width;
    dh = dw / ir;
  } else {
    dh = canvas.height;
    dw = dh * ir;
  }
  ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
