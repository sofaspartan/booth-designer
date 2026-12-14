import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { faceFromMaterial, type FaceId, type GraphicAsset, type SceneObject } from "./types";
import { faceSize } from "./geometry";
import { makeFaceTexture } from "./textures";
import { applyGraphic, selectObject } from "./store";

const FACE_ORDER: FaceId[] = ["right", "left", "top", "bottom", "front", "back"];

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
      roughness={0.72}
      metalness={0.02}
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
      {obj.kind === "podium" && (
        <mesh position={[0, obj.height / 2 + 0.04, 0]} castShadow>
          <boxGeometry args={[obj.width + 0.12, 0.08, obj.depth + 0.12]} />
          <meshStandardMaterial color="#cfc6b6" roughness={0.6} />
        </mesh>
      )}
      {obj.kind === "table" && (
        <mesh position={[0, obj.height / 2 + 0.03, 0]}>
          <boxGeometry args={[obj.width + 0.06, 0.06, obj.depth + 0.06]} />
          <meshStandardMaterial color="#f7f3ec" roughness={0.55} />
        </mesh>
      )}
      {obj.kind === "counter" && (
        <mesh position={[0, obj.height / 2 + 0.04, 0]} castShadow>
          <boxGeometry args={[obj.width + 0.16, 0.08, obj.depth + 0.16]} />
          <meshStandardMaterial color="#efe7db" roughness={0.5} />
        </mesh>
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
  const h = obj.height;
  const skin = "#e6c2a8";
  return (
    <PropShell obj={obj} selected={selected} onDragStart={onDragStart}>
      <mesh position={[-0.18, h * 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.11, h * 0.32, 4, 8]} />
        <meshStandardMaterial color="#2c3340" />
      </mesh>
      <mesh position={[0.18, h * 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.11, h * 0.32, 4, 8]} />
        <meshStandardMaterial color="#2c3340" />
      </mesh>
      <mesh position={[0, h * 0.58, 0]} castShadow>
        <capsuleGeometry args={[0.28, h * 0.28, 4, 10]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      <mesh position={[-0.4, h * 0.58, 0]} rotation={[0, 0, 0.15]} castShadow>
        <capsuleGeometry args={[0.08, h * 0.26, 4, 8]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      <mesh position={[0.4, h * 0.58, 0]} rotation={[0, 0, -0.15]} castShadow>
        <capsuleGeometry args={[0.08, h * 0.26, 4, 8]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      <mesh position={[0, h * 0.9, 0]} castShadow>
        <sphereGeometry args={[h * 0.075, 16, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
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
      <mesh position={[0, 1.45, 0]} castShadow>
        <boxGeometry args={[1.5, 0.12, 1.5]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      <mesh position={[0, 2.25, -0.68]} castShadow>
        <boxGeometry args={[1.5, 1.5, 0.12]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      {[
        [-0.6, -0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [0.6, 0.6],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.72, z]} castShadow>
          <boxGeometry args={[0.1, 1.44, 0.1]} />
          <meshStandardMaterial color="#3f3228" />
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
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.32, 1.1, 16]} />
        <meshStandardMaterial color="#b56a45" />
      </mesh>
      <mesh position={[0, 1.9, 0]} castShadow>
        <sphereGeometry args={[0.7, 16, 12]} />
        <meshStandardMaterial color={obj.color} />
      </mesh>
      <mesh position={[0.25, 2.7, 0.1]} castShadow>
        <sphereGeometry args={[0.55, 16, 12]} />
        <meshStandardMaterial color="#3d8554" />
      </mesh>
      <mesh position={[-0.2, 3.15, -0.05]} castShadow>
        <sphereGeometry args={[0.42, 16, 12]} />
        <meshStandardMaterial color="#4c9a62" />
      </mesh>
    </PropShell>
  );
}
