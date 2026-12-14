export type Units = "imperial" | "metric";

export type ObjectKind =
  | "panel"
  | "podium"
  | "table"
  | "person"
  | "chair"
  | "counter"
  | "plant";

export type FaceId = "front" | "back" | "left" | "right" | "top" | "bottom";

export type FitMode = "cover" | "contain";

export type AttachEdge = "left" | "right" | "front" | "back";

export interface FaceGraphic {
  assetId: string;
  fit: FitMode;
}

export interface GraphicAsset {
  id: string;
  name: string;
  mime: string;
  dataUrl: string;
}

export interface SceneObject {
  id: string;
  kind: ObjectKind;
  name: string;
  /** Width along local X, feet. */
  width: number;
  /** Height along local Y, feet. */
  height: number;
  /** Depth along local Z, feet. */
  depth: number;
  /** Center of the object. Y is the vertical center so boxes sit on the floor. */
  x: number;
  y: number;
  z: number;
  /** Rotation around Y, radians. */
  rotationY: number;
  color: string;
  faces: Partial<Record<FaceId, FaceGraphic | null>>;
  parentId?: string;
  attachEdge?: AttachEdge;
  /** Joint angle in degrees, relative to the parent. */
  jointAngle?: number;
}

export interface DesignState {
  version: 1;
  units: Units;
  snap: boolean;
  objects: SceneObject[];
  assets: GraphicAsset[];
  selectedId: string | null;
  selectedFace: FaceId | null;
}

export const FACE_IDS: FaceId[] = ["front", "back", "left", "right", "top", "bottom"];

export const FACE_LABELS: Record<FaceId, string> = {
  front: "Front",
  back: "Back",
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
};

/** BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z */
export const MATERIAL_FACES: FaceId[] = ["right", "left", "top", "bottom", "front", "back"];

export function faceFromMaterial(index: number): FaceId {
  return MATERIAL_FACES[index] ?? "front";
}

export function supportsFaces(kind: ObjectKind): boolean {
  return kind === "panel" || kind === "podium" || kind === "table" || kind === "counter";
}
