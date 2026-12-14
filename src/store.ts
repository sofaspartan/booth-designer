import { useSyncExternalStore } from "react";
import { descendantsOf, recomputeChain, snapValue, uid } from "./geometry";
import { loadDesign, saveDesign } from "./persist";
import { createStarterDesign } from "./starter";
import type {
  AttachEdge,
  DesignState,
  FaceGraphic,
  FaceId,
  FitMode,
  GraphicAsset,
  ObjectKind,
  SceneObject,
  Units,
} from "./types";
import { supportsFaces } from "./types";
import { clampDim } from "./units";

type Listener = () => void;

const listeners = new Set<Listener>();

let state: DesignState = {
  version: 1,
  units: "imperial",
  snap: true,
  objects: [],
  assets: [],
  selectedId: null,
  selectedFace: null,
};

let ready = false;
let saveTimer: number | null = null;
const past: DesignState[] = [];
const future: DesignState[] = [];

function emit() {
  for (const l of listeners) l();
}

function snapshot(): DesignState {
  return structuredClone(state);
}

function scheduleSave() {
  if (!ready) return;
  if (saveTimer) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void saveDesign(state);
  }, 250);
}

function pushHistory() {
  past.push(snapshot());
  if (past.length > 50) past.shift();
  future.length = 0;
}

function setState(next: DesignState, opts?: { history?: boolean; save?: boolean }) {
  if (opts?.history !== false) pushHistory();
  state = next;
  emit();
  if (opts?.save !== false) scheduleSave();
}

function defaultsFor(kind: ObjectKind): Pick<SceneObject, "width" | "height" | "depth" | "color" | "name"> {
  switch (kind) {
    case "panel":
      return { name: "Panel", width: 4, height: 8, depth: 0.25, color: "#f3efe6" };
    case "podium":
      return { name: "Podium", width: 2, height: 3.75, depth: 1.5, color: "#d9d3c7" };
    case "table":
      return { name: "Cube table", width: 2.5, height: 2.5, depth: 2.5, color: "#efeae2" };
    case "person":
      return { name: "Person", width: 1.6, height: 5 + 10 / 12, depth: 1.1, color: "#3d5a80" };
    case "chair":
      return { name: "Chair", width: 1.6, height: 3.1, depth: 1.7, color: "#6b4f3a" };
    case "counter":
      return { name: "Counter", width: 6, height: 3.5, depth: 2, color: "#c9b8a4" };
    case "plant":
      return { name: "Plant", width: 1.4, height: 4, depth: 1.4, color: "#2f6b45" };
  }
}

function nextSpot(kind: ObjectKind): { x: number; z: number } {
  const count = state.objects.filter((o) => o.kind === kind).length;
  return { x: (count % 5) * 1.4 - 2, z: 1.5 + Math.floor(count / 5) * 1.6 };
}

export function getState(): DesignState {
  return state;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDesign(): DesignState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function useHistoryFlags(): { canUndo: boolean; canRedo: boolean } {
  return useSyncExternalStore(
    subscribe,
    () => historyFlags,
    () => historyFlags,
  );
}

let historyFlags = { canUndo: false, canRedo: false };

function refreshHistoryFlags() {
  historyFlags = { canUndo: past.length > 0, canRedo: future.length > 0 };
}

const originalEmit = emit;
function emitAndFlags() {
  refreshHistoryFlags();
  originalEmit();
}

// Replace emit usage by wrapping set paths. Simpler: refresh flags inside emit.
listeners; // keep

function commit(next: DesignState, history = true) {
  if (history) pushHistory();
  state = next;
  refreshHistoryFlags();
  emit();
  scheduleSave();
}

export async function hydrate(): Promise<void> {
  const saved = await loadDesign();
  state = saved ?? createStarterDesign();
  state = { ...state, selectedId: null, selectedFace: null };
  ready = true;
  refreshHistoryFlags();
  emit();
  if (!saved) void saveDesign(state);
}

export function selectObject(id: string | null, face: FaceId | null = null) {
  state = { ...state, selectedId: id, selectedFace: face };
  emit();
}

export function setUnits(units: Units) {
  commit({ ...state, units });
}

export function setSnap(snap: boolean) {
  commit({ ...state, snap });
}

export function addObject(kind: ObjectKind, at?: { x: number; z: number }): string {
  const d = defaultsFor(kind);
  const spot = at ?? nextSpot(kind);
  const obj: SceneObject = {
    id: uid(kind),
    kind,
    name: `${d.name} ${state.objects.filter((o) => o.kind === kind).length + 1}`,
    width: d.width,
    height: d.height,
    depth: d.depth,
    x: snapValue(spot.x, 0.5, state.snap),
    y: d.height / 2,
    z: snapValue(spot.z, 0.5, state.snap),
    rotationY: 0,
    color: d.color,
    faces: {},
  };
  commit({ ...state, objects: [...state.objects, obj], selectedId: obj.id, selectedFace: null });
  return obj.id;
}

export function updateObject(id: string, patch: Partial<SceneObject>, history = true) {
  let objects = state.objects.map((o) => {
    if (o.id !== id) return o;
    const next = { ...o, ...patch };
    if (patch.height != null) {
      next.height = clampDim(patch.height, 0.2, 40);
      next.y = next.height / 2;
    }
    if (patch.width != null) next.width = clampDim(patch.width, 0.1, 40);
    if (patch.depth != null) next.depth = clampDim(patch.depth, 0.04, 20);
    return next;
  });
  const changed = objects.find((o) => o.id === id);
  if (changed && (changed.kind === "panel" || changed.parentId)) {
    objects = recomputeChain(objects, id);
    if (changed.parentId) objects = recomputeChain(objects);
  }
  commit({ ...state, objects }, history);
}

export function moveObject(id: string, x: number, z: number, history = false) {
  const obj = state.objects.find((o) => o.id === id);
  if (!obj) return;
  const nx = snapValue(x, 0.5, state.snap);
  const nz = snapValue(z, 0.5, state.snap);
  const dx = nx - obj.x;
  const dz = nz - obj.z;
  const moving = descendantsOf(state.objects, id);
  moving.add(id);
  let objects = state.objects.map((o) => {
    if (!moving.has(o.id)) return o;
    return { ...o, x: o.x + dx, z: o.z + dz };
  });
  // A dragged child keeps its new place; its descendants follow via the stored offsets above.
  commit({ ...state, objects }, history);
}

export function beginMove() {
  pushHistory();
  refreshHistoryFlags();
  emit();
}

export function rotateObject(id: string, rotationY: number) {
  let objects = state.objects.map((o) => (o.id === id ? { ...o, rotationY } : o));
  objects = recomputeChain(objects, id);
  commit({ ...state, objects });
}

export function deleteSelected() {
  if (!state.selectedId) return;
  const id = state.selectedId;
  const objects = state.objects
    .filter((o) => o.id !== id)
    .map((o) => (o.parentId === id ? { ...o, parentId: undefined, attachEdge: undefined, jointAngle: undefined } : o));
  commit({ ...state, objects, selectedId: null, selectedFace: null });
}

export function duplicateSelected() {
  const src = state.objects.find((o) => o.id === state.selectedId);
  if (!src) return;
  const copy: SceneObject = {
    ...structuredClone(src),
    id: uid(src.kind),
    name: `${src.name} copy`,
    x: src.x + 1,
    z: src.z + 1,
    parentId: undefined,
    attachEdge: undefined,
    jointAngle: undefined,
  };
  commit({ ...state, objects: [...state.objects, copy], selectedId: copy.id, selectedFace: null });
}

export function attachPanel(parentId: string, edge: AttachEdge, angle: number): string | null {
  const parent = state.objects.find((o) => o.id === parentId && o.kind === "panel");
  if (!parent) return null;
  const child: SceneObject = {
    id: uid("panel"),
    kind: "panel",
    name: `Panel ${state.objects.filter((o) => o.kind === "panel").length + 1}`,
    width: parent.width,
    height: parent.height,
    depth: parent.depth,
    x: parent.x,
    y: parent.height / 2,
    z: parent.z,
    rotationY: parent.rotationY,
    color: parent.color,
    faces: {},
    parentId: parent.id,
    attachEdge: edge,
    jointAngle: angle,
  };
  let objects = [...state.objects, child];
  objects = recomputeChain(objects, parent.id);
  commit({ ...state, objects, selectedId: child.id, selectedFace: null });
  return child.id;
}

export function setJointAngle(id: string, angle: number) {
  let objects = state.objects.map((o) => (o.id === id ? { ...o, jointAngle: angle } : o));
  const child = objects.find((o) => o.id === id);
  if (child?.parentId) objects = recomputeChain(objects, child.parentId);
  commit({ ...state, objects });
}

export function setAttachEdge(id: string, edge: AttachEdge) {
  let objects = state.objects.map((o) => (o.id === id ? { ...o, attachEdge: edge } : o));
  const child = objects.find((o) => o.id === id);
  if (child?.parentId) objects = recomputeChain(objects, child.parentId);
  commit({ ...state, objects });
}

export function addAsset(asset: GraphicAsset) {
  commit({ ...state, assets: [...state.assets, asset] });
}

export function removeAsset(id: string) {
  const objects = state.objects.map((o) => {
    const faces = { ...o.faces };
    for (const key of Object.keys(faces) as FaceId[]) {
      if (faces[key]?.assetId === id) faces[key] = null;
    }
    return { ...o, faces };
  });
  commit({ ...state, assets: state.assets.filter((a) => a.id !== id), objects });
}

export function applyGraphic(objectId: string, face: FaceId, assetId: string, fit: FitMode = "cover") {
  const objects = state.objects.map((o) => {
    if (o.id !== objectId || !supportsFaces(o.kind)) return o;
    return { ...o, faces: { ...o.faces, [face]: { assetId, fit } } };
  });
  commit({ ...state, objects, selectedId: objectId, selectedFace: face });
}

export function setFaceFit(objectId: string, face: FaceId, fit: FitMode) {
  const objects = state.objects.map((o) => {
    if (o.id !== objectId) return o;
    const current = o.faces[face];
    if (!current) return o;
    const next: FaceGraphic = { ...current, fit };
    return { ...o, faces: { ...o.faces, [face]: next } };
  });
  commit({ ...state, objects });
}

export function clearFace(objectId: string, face: FaceId) {
  const objects = state.objects.map((o) => {
    if (o.id !== objectId) return o;
    return { ...o, faces: { ...o.faces, [face]: null } };
  });
  commit({ ...state, objects });
}

export function replaceFace(objectId: string, face: FaceId, assetId: string) {
  const current = state.objects.find((o) => o.id === objectId)?.faces[face];
  applyGraphic(objectId, face, assetId, current?.fit ?? "cover");
}

export function undo() {
  const prev = past.pop();
  if (!prev) return;
  future.push(snapshot());
  state = { ...prev, selectedId: state.selectedId, selectedFace: state.selectedFace };
  if (state.selectedId && !state.objects.some((o) => o.id === state.selectedId)) {
    state = { ...state, selectedId: null, selectedFace: null };
  }
  refreshHistoryFlags();
  emit();
  scheduleSave();
}

export function redo() {
  const next = future.pop();
  if (!next) return;
  past.push(snapshot());
  state = next;
  refreshHistoryFlags();
  emit();
  scheduleSave();
}

export function resetScene() {
  const starter = createStarterDesign();
  commit({
    ...starter,
    assets: state.assets.length ? state.assets : starter.assets,
    selectedId: null,
    selectedFace: null,
  });
}

export function canUndo(): boolean {
  return past.length > 0;
}

export function canRedo(): boolean {
  return future.length > 0;
}

// Silence unused helper warnings if the compiler flags them.
void setState;
void emitAndFlags;
