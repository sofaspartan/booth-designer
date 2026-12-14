import { useEffect, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { BoxObject, ChairModel, PersonModel, PlantModel, armAsset } from "./models";
import { addObject, applyGraphic, beginMove, getState, moveObject, selectObject, useDesign } from "./store";
import type { ObjectKind } from "./types";
import { faceFromMaterial } from "./types";

type DragState = {
  id: string;
  grabX: number;
  grabZ: number;
  startX: number;
  startZ: number;
  originX: number;
  originY: number;
  moved: boolean;
};

function FloorPlane({ onFloor }: { onFloor: (point: THREE.Vector3) => void }) {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
      onPointerDown={() => selectObject(null)}
      onPointerMove={(e) => onFloor(e.point)}
    >
      <planeGeometry args={[80, 80]} />
      <meshStandardMaterial color="#d5dbe3" roughness={0.95} />
    </mesh>
  );
}

function SceneContent({
  drag,
  setDrag,
}: {
  drag: DragState | null;
  setDrag: (d: DragState | null) => void;
}) {
  const design = useDesign();
  const controls = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl, raycaster, pointer } = useThree();
  const plane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  useEffect(() => {
    const el = gl.domElement;
    const onMove = (ev: PointerEvent) => {
      if (!drag) return;
      const dist = Math.hypot(ev.clientX - drag.originX, ev.clientY - drag.originY);
      if (!drag.moved && dist < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        beginMove();
      }
      const rect = el.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane.current, hit)) return;
      moveObject(drag.id, drag.startX + (hit.x - drag.grabX), drag.startZ + (hit.z - drag.grabZ));
    };
    const onUp = () => {
      if (!drag) return;
      setDrag(null);
      if (controls.current) controls.current.enabled = true;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [drag, camera, gl, pointer, raycaster, setDrag]);

  const startDrag = (id: string, event: ThreeEvent<PointerEvent>) => {
    const obj = getState().objects.find((o) => o.id === id);
    if (!obj) return;
    const floor = new THREE.Vector3();
    const hitFloor = event.ray.intersectPlane(plane.current, floor);
    if (controls.current) controls.current.enabled = false;
    setDrag({
      id,
      grabX: hitFloor ? floor.x : event.point.x,
      grabZ: hitFloor ? floor.z : event.point.z,
      startX: obj.x,
      startZ: obj.z,
      originX: event.clientX,
      originY: event.clientY,
      moved: false,
    });
  };

  return (
    <>
      <color attach="background" args={["#c9d3de"]} />
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />
      <hemisphereLight args={["#f4f7fb", "#9aa7b5", 0.45]} />
      <FloorPlane onFloor={() => undefined} />
      <Grid
        position={[0, 0.01, 0]}
        args={[60, 60]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#b7c2ce"
        sectionSize={5}
        sectionThickness={1.1}
        sectionColor="#8d9aab"
        fadeDistance={42}
        fadeStrength={1}
        infiniteGrid
      />
      {design.objects.map((obj) => {
        const selected = design.selectedId === obj.id;
        if (obj.kind === "person") {
          return <PersonModel key={obj.id} obj={obj} selected={selected} onDragStart={startDrag} />;
        }
        if (obj.kind === "chair") {
          return <ChairModel key={obj.id} obj={obj} selected={selected} onDragStart={startDrag} />;
        }
        if (obj.kind === "plant") {
          return <PlantModel key={obj.id} obj={obj} selected={selected} onDragStart={startDrag} />;
        }
        return (
          <BoxObject
            key={obj.id}
            obj={obj}
            selected={selected}
            selectedFace={design.selectedFace}
            assets={design.assets}
            onDragStart={startDrag}
          />
        );
      })}
      <OrbitControls
        ref={controls}
        makeDefault
        target={[0, 2.2, 0]}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minDistance={4}
        maxDistance={40}
        enableDamping
      />
      <CameraBridge />
    </>
  );
}

function CameraBridge() {
  const { camera, scene, gl, raycaster } = useThree();
  useEffect(() => {
    const api = {
      project(id: string) {
        const obj = getState().objects.find((o) => o.id === id);
        if (!obj) return null;
        const v = new THREE.Vector3(obj.x, obj.y, obj.z);
        v.project(camera);
        const rect = gl.domElement.getBoundingClientRect();
        return {
          x: rect.left + ((v.x + 1) / 2) * rect.width,
          y: rect.top + ((-v.y + 1) / 2) * rect.height,
        };
      },
      pick(clientX: number, clientY: number) {
        const rect = gl.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(scene.children, true);
        const hit = hits.find((h) => {
          let node: THREE.Object3D | null = h.object;
          while (node) {
            if (node.userData?.objectId) return true;
            node = node.parent;
          }
          return false;
        });
        if (!hit) return null;
        let node: THREE.Object3D | null = hit.object;
        let id: string | null = null;
        while (node) {
          if (node.userData?.objectId) {
            id = node.userData.objectId as string;
            break;
          }
          node = node.parent;
        }
        return {
          id,
          face: hit.face ? faceFromMaterial(hit.face.materialIndex ?? 4) : "front",
          point: hit.point.toArray(),
        };
      },
      state: () => getState(),
    };
    (window as unknown as { __booth?: typeof api }).__booth = api;
  }, [camera, scene, gl, raycaster]);
  return null;
}

export function BoothCanvas() {
  const [drag, setDrag] = useState<DragState | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  return (
    <div
      className="viewport"
      ref={wrap}
      data-testid="viewport"
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        e.preventDefault();
        const assetId = e.dataTransfer.getData("text/asset-id");
        const prop = e.dataTransfer.getData("text/prop-kind") as ObjectKind | "";
        const canvas = wrap.current?.querySelector("canvas");
        const api = (window as unknown as { __booth?: { pick: (x: number, y: number) => { id: string | null; face: string | null; point: number[] } | null } }).__booth;
        if (!canvas || !api) return;
        if (assetId) {
          const hit = api.pick(e.clientX, e.clientY);
          if (hit?.id) {
            applyGraphic(hit.id, (hit.face ?? "front") as "front", assetId);
          }
          armAsset(null);
          return;
        }
        if (prop) {
          const hit = api.pick(e.clientX, e.clientY);
          const point = hit?.point;
          addObject(prop, point ? { x: point[0], z: point[2] } : undefined);
        }
      }}
    >
      <Canvas
        shadows
        camera={{ position: [9, 7.5, 11], fov: 42, near: 0.1, far: 120 }}
        onPointerMissed={() => selectObject(null)}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
      >
        <SceneContent drag={drag} setDrag={setDrag} />
      </Canvas>
      <div className="hint">Drag empty space to orbit · Right-drag to pan · Scroll to zoom · Drag an object to move it</div>
    </div>
  );
}
