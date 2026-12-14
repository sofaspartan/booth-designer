import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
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
  floorDrag: boolean;
  worldPerPixel: number;
  rightX: number;
  rightZ: number;
  forwardX: number;
  forwardZ: number;
};

function makeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#c8c2b6";
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const shade = ((x + y) / 64) % 2 === 0 ? "#d2cdc3" : "#c3bdb2";
        ctx.fillStyle = shade;
        ctx.fillRect(x + 1, y + 1, 62, 62);
      }
    }
    ctx.strokeStyle = "rgba(90, 82, 72, 0.18)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    const previous = scene.environment;
    scene.environment = env;
    scene.environmentIntensity = 0.42;
    return () => {
      scene.environment = previous;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Backdrop() {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color("#e7eef5") },
        bottom: { value: new THREE.Color("#b7c3d0") },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        varying vec3 vWorld;
        uniform vec3 top;
        uniform vec3 bottom;
        void main() {
          float h = clamp(vWorld.y / 28.0 + 0.15, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottom, top, h), 1.0);
        }
      `,
    });
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh material={material}>
      <sphereGeometry args={[70, 32, 20]} />
    </mesh>
  );
}

function FloorPlane({ onFloor }: { onFloor: (point: THREE.Vector3) => void }) {
  const texture = useMemo(() => makeFloorTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onPointerDown={() => selectObject(null)}
        onPointerMove={(e) => onFloor(e.point)}
      >
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial map={texture} color="#f3efe8" roughness={0.82} metalness={0.02} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial color="#8d8478" roughness={0.9} metalness={0} transparent opacity={0.28} />
      </mesh>
    </group>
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
      if (!drag.floorDrag) {
        const dx = ev.clientX - drag.originX;
        const dy = ev.clientY - drag.originY;
        moveObject(
          drag.id,
          drag.startX + dx * drag.worldPerPixel * drag.rightX + dy * drag.worldPerPixel * drag.forwardX,
          drag.startZ + dx * drag.worldPerPixel * drag.rightZ + dy * drag.worldPerPixel * drag.forwardZ,
        );
        return;
      }
      const rect = el.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane.current, hit)) return;
      if (hit.distanceTo(camera.position) > 70) return;
      const obj = getState().objects.find((o) => o.id === drag.id);
      if (obj && Math.hypot(hit.x - obj.x, hit.z - obj.z) > 24) return;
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
    const floorDrag = Boolean(
      hitFloor &&
        floor.distanceTo(camera.position) <= 70 &&
        Math.hypot(floor.x - obj.x, floor.z - obj.z) <= 16,
    );
    const persp = camera as THREE.PerspectiveCamera;
    const dist = camera.position.distanceTo(new THREE.Vector3(obj.x, obj.y, obj.z));
    const viewHeight = gl.domElement.getBoundingClientRect().height || 800;
    const worldPerPixel = (2 * Math.tan(((persp.fov ?? 42) * Math.PI) / 360) * dist) / viewHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    right.y = 0;
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const forward = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2);
    forward.y = 0;
    forward.multiplyScalar(-1);
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    forward.normalize();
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
      floorDrag,
      worldPerPixel,
      rightX: right.x,
      rightZ: right.z,
      forwardX: forward.x,
      forwardZ: forward.z,
    });
  };

  return (
    <>
      <color attach="background" args={["#d5dee8"]} />
      <StudioEnvironment />
      <Backdrop />
      <ambientLight intensity={0.28} />
      <hemisphereLight args={["#f7f4ee", "#8d8478", 0.55]} />
      <directionalLight
        position={[10, 16, 8]}
        intensity={1.85}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-bias={-0.00025}
        shadow-normalBias={0.035}
        shadow-radius={3}
      />
      <directionalLight position={[-8, 8, -6]} intensity={0.45} color="#d7e4f2" />
      <directionalLight position={[2, 6, -10]} intensity={0.35} color="#fff4e4" />
      <FloorPlane onFloor={() => undefined} />
      <ContactShadows position={[0, 0.012, 0]} opacity={0.38} scale={36} blur={2.2} far={8} resolution={1024} color="#3a332c" />
      <Grid
        position={[0, 0.02, 0]}
        args={[60, 60]}
        cellSize={1}
        cellThickness={0.55}
        cellColor="#9a9286"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#6f675c"
        fadeDistance={46}
        fadeStrength={1.2}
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
        dpr={[1, 2]}
        camera={{ position: [9, 7.5, 11], fov: 42, near: 0.1, far: 140 }}
        onPointerMissed={() => selectObject(null)}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFShadowMap;
        }}
      >
        <SceneContent drag={drag} setDrag={setDrag} />
      </Canvas>
      <div className="hint">Drag empty space to orbit · Right-drag to pan · Scroll to zoom · Drag an object to move it</div>
    </div>
  );
}
