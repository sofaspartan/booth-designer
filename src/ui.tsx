import { useRef, useState } from "react";
import {
  addAsset,
  addObject,
  applyGraphic,
  attachPanel,
  clearFace,
  deleteSelected,
  duplicateSelected,
  redo,
  removeAsset,
  resetScene,
  rotateObject,
  selectObject,
  setAttachEdge,
  setFaceFit,
  setJointAngle,
  setSnap,
  setUnits,
  undo,
  updateObject,
  useDesign,
  useHistoryFlags,
} from "./store";
import { armAsset } from "./models";
import { readFileAsDataUrl } from "./textures";
import { uid } from "./geometry";
import {
  FACE_IDS,
  FACE_LABELS,
  supportsFaces,
  type AttachEdge,
  type FaceId,
  type ObjectKind,
  type SceneObject,
} from "./types";
import { feetToMeters, formatLength, fromFeetInches, metersToFeet, splitFeetInches } from "./units";

function DimensionField({
  label,
  feet,
  onChange,
  metric,
}: {
  label: string;
  feet: number;
  onChange: (feet: number) => void;
  metric: boolean;
}) {
  if (metric) {
    return (
      <label className="field">
        <span>{label}</span>
        <span className="dim-row">
          <input
            type="number"
            step="0.01"
            min="0.05"
            value={Number(feetToMeters(feet).toFixed(3))}
            onChange={(e) => onChange(metersToFeet(Number(e.target.value)))}
            aria-label={`${label} meters`}
          />
          <em>m</em>
        </span>
      </label>
    );
  }
  const parts = splitFeetInches(feet);
  return (
    <label className="field">
      <span>{label}</span>
      <span className="dim-row">
        <input
          type="number"
          step="1"
          value={parts.ft}
          onChange={(e) => onChange(fromFeetInches(Number(e.target.value), parts.inch))}
          aria-label={`${label} feet`}
        />
        <em>ft</em>
        <input
          type="number"
          step="0.25"
          value={parts.inch}
          onChange={(e) => onChange(fromFeetInches(parts.ft, Number(e.target.value)))}
          aria-label={`${label} inches`}
        />
        <em>in</em>
      </span>
    </label>
  );
}

const ADDABLE: { kind: ObjectKind; label: string }[] = [
  { kind: "panel", label: "Panel" },
  { kind: "podium", label: "Podium" },
  { kind: "table", label: "Cube table" },
  { kind: "person", label: "Person" },
  { kind: "chair", label: "Chair" },
  { kind: "counter", label: "Counter" },
  { kind: "plant", label: "Plant" },
];

export function Toolbar() {
  const design = useDesign();
  const history = useHistoryFlags();
  return (
    <header className="toolbar">
      <div className="brand">
        <strong>Booth Backdrop Designer</strong>
        <span>Trade-show layout</span>
      </div>
      <div className="toolbar-actions">
        <button type="button" onClick={() => undo()} disabled={!history.canUndo} data-testid="undo">
          Undo
        </button>
        <button type="button" onClick={() => redo()} disabled={!history.canRedo} data-testid="redo">
          Redo
        </button>
        <button type="button" onClick={() => duplicateSelected()} disabled={!design.selectedId} data-testid="duplicate">
          Duplicate
        </button>
        <button type="button" onClick={() => deleteSelected()} disabled={!design.selectedId} data-testid="delete">
          Delete
        </button>
        <button
          type="button"
          data-testid="reset"
          onClick={() => {
            if (window.confirm("Reset the scene to the starter layout? Uploaded graphics stay in the library.")) {
              resetScene();
            }
          }}
        >
          Reset scene
        </button>
        <label className="toggle">
          <input
            type="checkbox"
            checked={design.snap}
            onChange={(e) => setSnap(e.target.checked)}
            data-testid="snap"
          />
          Snap
        </label>
        <div className="units" role="group" aria-label="Units">
          <button
            type="button"
            className={design.units === "imperial" ? "active" : ""}
            onClick={() => setUnits("imperial")}
            data-testid="units-imperial"
          >
            ft / in
          </button>
          <button
            type="button"
            className={design.units === "metric" ? "active" : ""}
            onClick={() => setUnits("metric")}
            data-testid="units-metric"
          >
            metric
          </button>
        </div>
      </div>
    </header>
  );
}

export function LeftPanel() {
  const design = useDesign();
  const selected = design.objects.find((o) => o.id === design.selectedId) ?? null;
  const metric = design.units === "metric";
  const [edge, setEdge] = useState<AttachEdge>("right");
  const [angle, setAngle] = useState(90);

  return (
    <aside className="panel left" data-testid="left-panel">
      <h2>Add</h2>
      <div className="add-grid">
        {ADDABLE.map((item) => (
          <button
            key={item.kind}
            type="button"
            draggable
            data-testid={`add-${item.kind}`}
            onClick={() => addObject(item.kind)}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/prop-kind", item.kind);
              e.dataTransfer.effectAllowed = "copy";
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="muted">Click to place, or drag onto the floor.</p>

      <h2>Scene</h2>
      <ul className="scene-list" data-testid="scene-list">
        {design.objects.map((obj) => (
          <li key={obj.id}>
            <button
              type="button"
              className={design.selectedId === obj.id ? "active" : ""}
              data-testid={`select-${obj.id}`}
              onClick={() => selectObject(obj.id, supportsFaces(obj.kind) ? "front" : null)}
            >
              <span>{obj.name}</span>
              <small>{formatLength(obj.height, design.units)} tall</small>
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <Inspector
          obj={selected}
          metric={metric}
          edge={edge}
          angle={angle}
          setEdge={setEdge}
          setAngle={setAngle}
        />
      )}
      {!selected && <p className="muted">Select an object to edit its size, position, and joints.</p>}
    </aside>
  );
}

function Inspector({
  obj,
  metric,
  edge,
  angle,
  setEdge,
  setAngle,
}: {
  obj: SceneObject;
  metric: boolean;
  edge: AttachEdge;
  angle: number;
  setEdge: (e: AttachEdge) => void;
  setAngle: (n: number) => void;
}) {
  const design = useDesign();
  return (
    <section className="inspector" data-testid="inspector">
      <h2>Selected</h2>
      <label className="field">
        <span>Name</span>
        <input
          value={obj.name}
          onChange={(e) => updateObject(obj.id, { name: e.target.value })}
          aria-label="Object name"
        />
      </label>
      <DimensionField label="Width" feet={obj.width} metric={metric} onChange={(width) => updateObject(obj.id, { width })} />
      <DimensionField label="Height" feet={obj.height} metric={metric} onChange={(height) => updateObject(obj.id, { height })} />
      <DimensionField label="Depth" feet={obj.depth} metric={metric} onChange={(depth) => updateObject(obj.id, { depth })} />
      <label className="field">
        <span>Rotation</span>
        <span className="dim-row">
          <input
            type="number"
            step="5"
            value={Math.round((obj.rotationY * 180) / Math.PI)}
            onChange={(e) => rotateObject(obj.id, (Number(e.target.value) * Math.PI) / 180)}
            aria-label="Rotation degrees"
            data-testid="rotation"
          />
          <em>deg</em>
        </span>
      </label>
      <p className="muted">
        {formatLength(obj.width, design.units)} × {formatLength(obj.height, design.units)} ×{" "}
        {formatLength(obj.depth, design.units)}
      </p>

      {obj.kind === "panel" && (
        <div className="chain">
          <h3>Chain a panel</h3>
          <label className="field">
            <span>Attach to edge</span>
            <select value={edge} onChange={(e) => setEdge(e.target.value as AttachEdge)} data-testid="attach-edge">
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="front">Front</option>
              <option value="back">Back</option>
            </select>
          </label>
          <label className="field">
            <span>Joint angle</span>
            <span className="dim-row">
              <input
                type="number"
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
                aria-label="New joint angle"
                data-testid="attach-angle"
              />
              <em>deg</em>
            </span>
          </label>
          <div className="preset-row">
            {[0, 45, 90, -90, 135].map((preset) => (
              <button key={preset} type="button" onClick={() => setAngle(preset)}>
                {preset}°
              </button>
            ))}
          </div>
          <button
            type="button"
            className="primary"
            data-testid="attach-panel"
            onClick={() => attachPanel(obj.id, edge, angle)}
          >
            Attach panel
          </button>
        </div>
      )}

      {obj.parentId && (
        <div className="chain">
          <h3>Joint</h3>
          <label className="field">
            <span>Joined edge</span>
            <select
              value={obj.attachEdge ?? "right"}
              onChange={(e) => setAttachEdge(obj.id, e.target.value as AttachEdge)}
              data-testid="joint-edge"
            >
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="front">Front</option>
              <option value="back">Back</option>
            </select>
          </label>
          <label className="field">
            <span>Joint angle</span>
            <span className="dim-row">
              <input
                type="number"
                value={obj.jointAngle ?? 0}
                onChange={(e) => setJointAngle(obj.id, Number(e.target.value))}
                aria-label="Joint angle"
                data-testid="joint-angle"
              />
              <em>deg</em>
            </span>
          </label>
          <div className="preset-row">
            {[0, 45, 90, -90].map((preset) => (
              <button key={preset} type="button" data-testid={`joint-${preset}`} onClick={() => setJointAngle(obj.id, preset)}>
                {preset}°
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function RightPanel() {
  const design = useDesign();
  const inputRef = useRef<HTMLInputElement>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const selected = design.objects.find((o) => o.id === design.selectedId) ?? null;
  const face = design.selectedFace;
  const graphic = selected && face ? selected.faces[face] : null;

  async function onFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (file.type !== "image/jpeg" && file.type !== "image/png") continue;
      if (file.size > 8_000_000) continue;
      const dataUrl = await readFileAsDataUrl(file);
      addAsset({ id: uid("asset"), name: file.name, mime: file.type, dataUrl });
    }
  }

  return (
    <aside className="panel right" data-testid="right-panel">
      <h2>Graphics</h2>
      <button type="button" className="primary" data-testid="upload" onClick={() => inputRef.current?.click()}>
        Upload JPEG or PNG
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        hidden
        data-testid="file-input"
        onChange={(e) => {
          void onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <p className="muted">Drag a graphic onto a face, or select an object face and click a graphic.</p>
      <ul className="library" data-testid="library">
        {design.assets.map((asset) => (
          <li key={asset.id}>
            <button
              type="button"
              className={armed === asset.id ? "thumb active" : "thumb"}
              draggable
              data-testid={`asset-${asset.id}`}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/asset-id", asset.id);
                e.dataTransfer.effectAllowed = "copy";
                armAsset(asset.id);
              }}
              onDragEnd={() => armAsset(null)}
              onClick={() => {
                setArmed(asset.id);
                armAsset(asset.id);
                if (selected && face && supportsFaces(selected.kind)) {
                  applyGraphic(selected.id, face, asset.id, graphic?.fit ?? "cover");
                }
              }}
            >
              <img src={asset.dataUrl} alt="" />
              <span>{asset.name}</span>
            </button>
            <button type="button" className="icon" aria-label={`Remove ${asset.name}`} onClick={() => removeAsset(asset.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>

      <h2>Face</h2>
      {selected && supportsFaces(selected.kind) ? (
        <div className="face-panel" data-testid="face-panel">
          <div className="face-grid">
            {FACE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={face === id ? "active" : ""}
                data-testid={`face-${id}`}
                onClick={() => selectObject(selected.id, id)}
              >
                {FACE_LABELS[id]}
                {selected.faces[id] ? " · art" : ""}
              </button>
            ))}
          </div>
          {face ? (
            <>
              <p className="muted">
                {FACE_LABELS[face]} face
                {graphic ? ` · ${graphic.fit}` : " · no image"}
              </p>
              <div className="preset-row">
                <button
                  type="button"
                  className={graphic?.fit === "cover" ? "active" : ""}
                  data-testid="fit-cover"
                  disabled={!graphic}
                  onClick={() => setFaceFit(selected.id, face, "cover")}
                >
                  Cover
                </button>
                <button
                  type="button"
                  className={graphic?.fit === "contain" ? "active" : ""}
                  data-testid="fit-contain"
                  disabled={!graphic}
                  onClick={() => setFaceFit(selected.id, face, "contain")}
                >
                  Contain
                </button>
              </div>
              <button type="button" data-testid="clear-face" disabled={!graphic} onClick={() => clearFace(selected.id, face)}>
                Clear image
              </button>
            </>
          ) : (
            <p className="muted">Click a face in the view, or choose one above.</p>
          )}
        </div>
      ) : (
        <p className="muted">Select a panel, podium, table, or counter to map artwork onto a face.</p>
      )}
    </aside>
  );
}

export function faceLabel(face: FaceId): string {
  return FACE_LABELS[face];
}
