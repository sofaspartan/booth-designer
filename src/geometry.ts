import type { AttachEdge, SceneObject } from "./types";

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function rotateY(x: number, z: number, angle: number): { x: number; z: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c + z * s, z: -x * s + z * c };
}

function hingeLocal(parent: SceneObject, edge: AttachEdge): { x: number; z: number } {
  switch (edge) {
    case "right":
      return { x: parent.width / 2, z: 0 };
    case "left":
      return { x: -parent.width / 2, z: 0 };
    case "front":
      return { x: 0, z: parent.depth / 2 };
    case "back":
      return { x: 0, z: -parent.depth / 2 };
  }
}

/**
 * Place a child panel so its hinge edge meets the parent's chosen edge,
 * then rotate the child around that vertical hinge by the joint angle.
 */
export function placeChild(parent: SceneObject, child: SceneObject): SceneObject {
  const edge = child.attachEdge ?? "right";
  const angleDeg = child.jointAngle ?? 0;
  const angle = (angleDeg * Math.PI) / 180;
  const local = hingeLocal(parent, edge);
  const hinge = rotateY(local.x, local.z, parent.rotationY);
  const hx = parent.x + hinge.x;
  const hz = parent.z + hinge.z;

  let childRot = parent.rotationY + angle;
  let offsetLocalX = child.width / 2;

  if (edge === "left") {
    // Child sits on the parent's left. At angle 0 it shares orientation,
    // so its right edge is the hinge.
    childRot = parent.rotationY + angle;
    offsetLocalX = -child.width / 2;
  } else if (edge === "front") {
    childRot = parent.rotationY + Math.PI / 2 + angle;
    offsetLocalX = child.width / 2;
  } else if (edge === "back") {
    childRot = parent.rotationY - Math.PI / 2 + angle;
    offsetLocalX = child.width / 2;
  }

  const offset = rotateY(offsetLocalX, 0, childRot);
  return {
    ...child,
    x: hx + offset.x,
    z: hz + offset.z,
    y: child.height / 2,
    rotationY: childRot,
  };
}

export function recomputeChain(objects: SceneObject[], rootId?: string): SceneObject[] {
  const byId = new Map(objects.map((o) => [o.id, { ...o }]));
  const children = new Map<string, SceneObject[]>();
  for (const obj of byId.values()) {
    if (!obj.parentId) continue;
    const list = children.get(obj.parentId) ?? [];
    list.push(obj);
    children.set(obj.parentId, list);
  }

  const visit = (id: string) => {
    const parent = byId.get(id);
    if (!parent) return;
    for (const child of children.get(id) ?? []) {
      const placed = placeChild(parent, child);
      byId.set(child.id, placed);
      visit(child.id);
    }
  };

  if (rootId) {
    visit(rootId);
  } else {
    for (const obj of byId.values()) {
      if (!obj.parentId || !byId.has(obj.parentId)) visit(obj.id);
    }
  }

  return objects.map((o) => byId.get(o.id) ?? o);
}

export function descendantsOf(objects: SceneObject[], id: string): Set<string> {
  const out = new Set<string>();
  const walk = (pid: string) => {
    for (const obj of objects) {
      if (obj.parentId === pid && !out.has(obj.id)) {
        out.add(obj.id);
        walk(obj.id);
      }
    }
  };
  walk(id);
  return out;
}

export function snapValue(value: number, step: number, enabled: boolean): number {
  if (!enabled) return value;
  return Math.round(value / step) * step;
}

export function faceSize(obj: SceneObject, face: string): { w: number; h: number } {
  switch (face) {
    case "front":
    case "back":
      return { w: obj.width, h: obj.height };
    case "left":
    case "right":
      return { w: obj.depth, h: obj.height };
    case "top":
    case "bottom":
      return { w: obj.width, h: obj.depth };
    default:
      return { w: obj.width, h: obj.height };
  }
}
