import { uid } from "./geometry";
import type { DesignState, GraphicAsset, SceneObject } from "./types";

function banner(title: string, subtitle: string, bg: string, accent: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1536;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, canvas.width, 48);
  ctx.fillRect(0, canvas.height - 48, canvas.width, 48);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 92px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, canvas.width / 2, 620);
  ctx.font = "500 48px sans-serif";
  ctx.fillStyle = accent;
  ctx.fillText(subtitle, canvas.width / 2, 720);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(70, 70, canvas.width - 140, canvas.height - 140);
  return canvas.toDataURL("image/png");
}

function panel(
  partial: Partial<SceneObject> & Pick<SceneObject, "name" | "x" | "z" | "rotationY">,
): SceneObject {
  const height = partial.height ?? 8;
  return {
    id: partial.id ?? uid("panel"),
    kind: "panel",
    name: partial.name,
    width: partial.width ?? 4,
    height,
    depth: partial.depth ?? 0.25,
    x: partial.x,
    y: height / 2,
    z: partial.z,
    rotationY: partial.rotationY,
    color: partial.color ?? "#f3efe6",
    faces: partial.faces ?? {},
    parentId: partial.parentId,
    attachEdge: partial.attachEdge,
    jointAngle: partial.jointAngle,
  };
}

export function createStarterDesign(): DesignState {
  const navy: GraphicAsset = {
    id: "asset_starter_navy",
    name: "Aisle graphic.png",
    mime: "image/png",
    dataUrl: banner("NORTHLINE", "Booth 214", "#16324f", "#e2b15a"),
  };
  const wing: GraphicAsset = {
    id: "asset_starter_wing",
    name: "Wing graphic.png",
    mime: "image/png",
    dataUrl: banner("LIVE DEMO", "Hall C", "#1f4d3a", "#d7efe4"),
  };

  const backLeft = panel({
    id: "panel_back_left",
    name: "Back panel A",
    x: -2,
    z: -4,
    rotationY: 0,
    faces: { front: { assetId: navy.id, fit: "cover" } },
  });
  const backRight = panel({
    id: "panel_back_right",
    name: "Back panel B",
    x: 2,
    z: -4,
    rotationY: 0,
    parentId: backLeft.id,
    attachEdge: "right",
    jointAngle: 0,
    faces: { front: { assetId: navy.id, fit: "cover" } },
  });
  const corner = panel({
    id: "panel_corner",
    name: "Corner panel",
    x: 4.1,
    z: -2,
    rotationY: Math.PI / 2,
    parentId: backRight.id,
    attachEdge: "right",
    jointAngle: 90,
    faces: { front: { assetId: wing.id, fit: "cover" } },
  });

  const objects: SceneObject[] = [
    backLeft,
    backRight,
    corner,
    {
      id: "podium_1",
      kind: "podium",
      name: "Podium",
      width: 2,
      height: 3.75,
      depth: 1.5,
      x: -1.2,
      y: 3.75 / 2,
      z: -1.2,
      rotationY: 0,
      color: "#d9d3c7",
      faces: {},
    },
    {
      id: "table_1",
      kind: "table",
      name: "Cube table",
      width: 2.5,
      height: 2.5,
      depth: 2.5,
      x: 1.6,
      y: 2.5 / 2,
      z: -0.6,
      rotationY: 0.2,
      color: "#efeae2",
      faces: { front: { assetId: wing.id, fit: "contain" } },
    },
    {
      id: "person_1",
      kind: "person",
      name: "Visitor",
      width: 1.6,
      height: 5 + 10 / 12,
      depth: 1.1,
      x: 0.2,
      y: (5 + 10 / 12) / 2,
      z: 2.4,
      rotationY: Math.PI,
      color: "#3d5a80",
      faces: {},
    },
    {
      id: "chair_1",
      kind: "chair",
      name: "Chair",
      width: 1.6,
      height: 3.1,
      depth: 1.7,
      x: 3.4,
      y: 3.1 / 2,
      z: 1.4,
      rotationY: -0.4,
      color: "#6b4f3a",
      faces: {},
    },
    {
      id: "plant_1",
      kind: "plant",
      name: "Plant",
      width: 1.4,
      height: 4,
      depth: 1.4,
      x: -4.2,
      y: 2,
      z: -1.6,
      rotationY: 0,
      color: "#2f6b45",
      faces: {},
    },
    {
      id: "counter_1",
      kind: "counter",
      name: "Counter",
      width: 6,
      height: 3.5,
      depth: 2,
      x: -0.4,
      y: 1.75,
      z: 4.6,
      rotationY: 0,
      color: "#c9b8a4",
      faces: {},
    },
  ];

  return {
    version: 1,
    units: "imperial",
    snap: true,
    objects,
    assets: [navy, wing],
    selectedId: null,
    selectedFace: null,
  };
}
