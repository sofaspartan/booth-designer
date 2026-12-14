import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { faceFromMaterial, type FaceId, type GraphicAsset, type SceneObject } from "./types";
import { faceSize } from "./geometry";
import { makeFaceTexture } from "./textures";
import { applyGraphic, selectObject } from "./store";
import { PersonFigure } from "./person";

const FACE_ORDER: FaceId[] = ["right", "left", "top", "bottom", "front", "back"];

function PanelFrame({ width, height, depth }: { width: number; height: number; depth: number }) {
  const t = 0.06;
  const z = depth / 2 + 0.012;
  const metal = <meshStandardMaterial color="#9aa3ad" roughness={0.32} metalness={0.62} />;
  return (
    <group>
      <mesh position={[0, height / 2 + t / 2, 0]} castShadow>
        <boxGeometry args={[width + t * 2, t, depth + 0.03]} />
        {metal}
      </mesh>
      <mesh position={[0, -height / 2 - t / 2, 0]} castShadow>
        <boxGeometry args={[width + t * 2, t, depth + 0.03]} />
        {metal}
      </mesh>
      <mesh position={[-width / 2 - t / 2, 0, 0]} castShadow>
        <boxGeometry args={[t, height, depth + 0.03]} />
        {metal}
      </mesh>
      <mesh position={[width / 2 + t / 2, 0, 0]} castShadow>
        <boxGeometry args={[t, height, depth + 0.03]} />
        {metal}
      </mesh>
      <mesh position={[0, height / 2 - 0.01, z]}>
        <boxGeometry args={[width, 0.02, 0.015]} />
        <meshStandardMaterial color="#c5ccd3" roughness={0.28} metalness={0.7} />
      </mesh>
    </group>
  );
}

function SelectionOutline({ width, height, depth }: { width: number; height: number; depth: number }) {
  const geometry = useMemo(() => new THREE.BoxGeometry(width + 0.05, height + 0.05, depth + 0.05), [width, height, depth]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments>
      <edgesGeometry args={[geometry]} />
      <lineBasicMaterial color="#d4892a" />
    </lineSegments>
  );
}

function FaceMaterial({
  obj,
  face,
  index,
  selected,
  assets,
}: {
  obj: SceneObject;
  face: FaceId;
  index: number;
  selected: boolean;
  assets: GraphicAsset[];
}) {
  const graphic = obj.faces[face];
  const asset = graphic ? assets.find((a) => a.id === graphic.assetId) : undefined;
  const [map, setMap] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    let cancelled = false;
    let created: THREE.CanvasTexture | null = null;
    if (!graphic || !asset) {
      setMap(null);
      return;
    }
    const size = faceSize(obj, face);
    void makeFaceTexture(asset.dataUrl, size.w, size.h, graphic.fit, obj.color).then((tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      created = tex;
      setMap(tex);
    });
    return () => {
      cancelled = true;
      created?.dispose();
    };
  }, [graphic?.assetId, graphic?.fit, asset?.dataUrl, obj.width, obj.height, obj.depth, obj.color, face]);

  return (
    <meshStandardMaterial
      attach={`material-${index}`}
      color={map ? "#ffffff" : obj.color}
      map={map}
      roughness={map ? 0.48 : 0.62}
      metalness={map ? 0.04 : 0.03}
      emissive={selected ? "#c9842a" : "#000000"}
      emissiveIntensity={selected ? 0.28 : 0}
    />
  );
}

export function BoxObject({
  obj,
  selected,
  selectedFace,
  assets,
  onDragStart,
}: {
  obj: SceneObject;
  selected: boolean;
  selectedFace: FaceId | null;
  assets: GraphicAsset[];
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
}) {
  const materials = useMemo(() => FACE_ORDER, []);
  void materials;

  return (
    <group position={[obj.x, obj.y, obj.z]} rotation={[0, obj.rotationY, 0]}>
      <mesh
        castShadow
        receiveShadow
        userData={{ objectId: obj.id }}
        onPointerDown={(e) => {
          e.stopPropagation();
          const face = faceFromMaterial(e.face?.materialIndex ?? 4);
          selectObject(obj.id, face);
          const assetId = pendingAssetId();
          if (assetId) {
            applyGraphic(obj.id, face, assetId);
            return;
          }
          onDragStart(obj.id, e);
        }}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <boxGeometry args={[obj.width, obj.height, obj.depth]} />
        {FACE_ORDER.map((face, index) => (
          <FaceMaterial
            key={face}
            obj={obj}
            face={face}
            index={index}
            selected={selected && selectedFace === face}
            assets={assets}
          />
        ))}
      </mesh>
      {selected && <SelectionOutline width={obj.width} height={obj.height} depth={obj.depth} />}
      {obj.kind === "panel" && <PanelFrame width={obj.width} height={obj.height} depth={obj.depth} />}
      {obj.kind === "podium" && (
        <>
          <mesh position={[0, obj.height / 2 + 0.045, 0]} castShadow receiveShadow>
            <boxGeometry args={[obj.width + 0.16, 0.09, obj.depth + 0.16]} />
            <meshStandardMaterial color="#6e533c" roughness={0.38} metalness={0.08} />
          </mesh>
          <mesh position={[0, -obj.height / 2 + 0.06, 0]} castShadow receiveShadow>
            <boxGeometry args={[obj.width + 0.08, 0.12, obj.depth + 0.08]} />
            <meshStandardMaterial color="#3f342c" roughness={0.5} metalness={0.12} />
          </mesh>
        </>
      )}
      {obj.kind === "table" && (
        <>
          <mesh position={[0, obj.height / 2 + 0.035, 0]} castShadow receiveShadow>
            <boxGeometry args={[obj.width + 0.08, 0.07, obj.depth + 0.08]} />
            <meshStandardMaterial color="#f4efe6" roughness={0.32} metalness={0.06} />
          </mesh>
          <mesh position={[0, -obj.height / 2 + 0.05, 0]} receiveShadow>
            <boxGeometry args={[obj.width * 0.92, 0.1, obj.depth * 0.92]} />
            <meshStandardMaterial color="#cfc6b8" roughness={0.55} />
          </mesh>
        </>
      )}
      {obj.kind === "counter" && (
        <>
          <mesh position={[0, obj.height / 2 + 0.05, 0]} castShadow receiveShadow>
            <boxGeometry args={[obj.width + 0.2, 0.1, obj.depth + 0.2]} />
            <meshStandardMaterial color="#efe8dc" roughness={0.28} metalness={0.04} />
          </mesh>
          <mesh position={[0, -obj.height / 2 + 0.08, obj.depth / 2 - 0.04]} receiveShadow>
            <boxGeometry args={[obj.width - 0.1, 0.16, 0.08]} />
            <meshStandardMaterial color="#8a7560" roughness={0.6} />
          </mesh>
        </>
      )}
    </group>
  );
}

let armedAsset: string | null = null;

export function armAsset(id: string | null) {
  armedAsset = id;
}

export function pendingAssetId(): string | null {
  return armedAsset;
}

function PropShell({
  obj,
  selected,
  onDragStart,
  children,
}: {
  obj: SceneObject;
  selected: boolean;
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
  children: React.ReactNode;
}) {
  return (
    <group
      position={[obj.x, 0, obj.z]}
      rotation={[0, obj.rotationY, 0]}
      userData={{ objectId: obj.id }}
      onPointerDown={(e) => {
        e.stopPropagation();
        selectObject(obj.id, null);
        onDragStart(obj.id, e);
      }}
    >
      {children}
      {selected && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(obj.width, obj.depth) * 0.55, Math.max(obj.width, obj.depth) * 0.7, 32]} />
          <meshBasicMaterial color="#d4892a" />
        </mesh>
      )}
    </group>
  );
}

export function PersonModel({
  obj,
  selected,
  onDragStart,
}: {
  obj: SceneObject;
  selected: boolean;
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
}) {
  return (
    <PropShell obj={obj} selected={selected} onDragStart={onDragStart}>
      <PersonFigure height={obj.height} shirt={obj.color} />
    </PropShell>
  );
}

export function ChairModel({
  obj,
  selected,
  onDragStart,
}: {
  obj: SceneObject;
  selected: boolean;
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
}) {
  return (
    <PropShell obj={obj} selected={selected} onDragStart={onDragStart}>
      <mesh position={[0, 1.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.55, 0.16, 1.52]} />
        <meshStandardMaterial color={obj.color} roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.6, 0.02]} castShadow>
        <boxGeometry args={[1.42, 0.1, 1.38]} />
        <meshStandardMaterial color="#8a684c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.28, -0.68]} castShadow>
        <boxGeometry args={[1.52, 1.42, 0.12]} />
        <meshStandardMaterial color={obj.color} roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.3, -0.6]} castShadow>
        <boxGeometry args={[1.34, 1.18, 0.08]} />
        <meshStandardMaterial color="#8a684c" roughness={0.82} />
      </mesh>
      {[
        [-0.62, -0.6],
        [0.62, -0.6],
        [-0.62, 0.6],
        [0.62, 0.6],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.7, z]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 1.4, 10]} />
          <meshStandardMaterial color="#4a382c" roughness={0.45} metalness={0.08} />
        </mesh>
      ))}
    </PropShell>
  );
}

export function PlantModel({
  obj,
  selected,
  onDragStart,
}: {
  obj: SceneObject;
  selected: boolean;
  onDragStart: (id: string, event: ThreeEvent<PointerEvent>) => void;
}) {
  return (
    <PropShell obj={obj} selected={selected} onDragStart={onDragStart}>
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.3, 1.04, 20]} />
        <meshStandardMaterial color="#b56a45" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.02, 0]} castShadow>
        <cylinderGeometry args={[0.44, 0.42, 0.1, 20]} />
        <meshStandardMaterial color="#9a5738" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.18, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.08, 16]} />
        <meshStandardMaterial color="#3d3228" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.05, 0]} castShadow>
        <sphereGeometry args={[0.72, 20, 16]} />
        <meshStandardMaterial color={obj.color} roughness={0.78} />
      </mesh>
      <mesh position={[0.28, 2.72, 0.12]} castShadow>
        <sphereGeometry args={[0.52, 18, 14]} />
        <meshStandardMaterial color="#3d8554" roughness={0.76} />
      </mesh>
      <mesh position={[-0.26, 2.85, -0.08]} castShadow>
        <sphereGeometry args={[0.46, 18, 14]} />
        <meshStandardMaterial color="#34744a" roughness={0.76} />
      </mesh>
      <mesh position={[-0.08, 3.35, 0.04]} castShadow>
        <sphereGeometry args={[0.38, 16, 12]} />
        <meshStandardMaterial color="#4c9a62" roughness={0.74} />
      </mesh>
    </PropShell>
  );
}
