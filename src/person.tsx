import type { ThreeEvent } from "@react-three/fiber";
import type { SceneObject } from "./types";

const FIGURE_HEIGHT = 5 + 10 / 12;

function Skin({ color = "#e2b394" }: { color?: string }) {
  return <meshStandardMaterial color={color} roughness={0.52} metalness={0.02} />;
}

function Cloth({ color, roughness = 0.78 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={0.01} />;
}

/**
 * Life-sized standing figure. Built at 5 ft 10 in, then scaled to the object's height.
 * Local origin is between the feet, on the floor.
 */
export function PersonFigure({ height, shirt }: { height: number; shirt: string }) {
  const scale = height / FIGURE_HEIGHT;
  const trousers = "#2a3344";
  const shoe = "#1c1a19";
  const hair = "#2c211c";
  const skin = "#e0b08e";

  return (
    <group scale={scale}>
      {/* Legs, with a slight stance so the pose reads as standing rather than rigid. */}
      <group position={[-0.16, 0, 0.02]} rotation={[0.04, 0, 0.03]}>
        <mesh position={[0, 0.09, 0.06]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.16, 0.42]} />
          <meshStandardMaterial color={shoe} roughness={0.45} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <capsuleGeometry args={[0.105, 0.95, 6, 12]} />
          <Cloth color={trousers} />
        </mesh>
        <mesh position={[0, 1.95, 0.01]} castShadow>
          <capsuleGeometry args={[0.13, 1.15, 6, 12]} />
          <Cloth color={trousers} />
        </mesh>
      </group>
      <group position={[0.17, 0, -0.03]} rotation={[-0.03, 0, -0.025]}>
        <mesh position={[0, 0.09, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.16, 0.42]} />
          <meshStandardMaterial color={shoe} roughness={0.45} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <capsuleGeometry args={[0.105, 0.95, 6, 12]} />
          <Cloth color={trousers} />
        </mesh>
        <mesh position={[0, 1.95, 0]} castShadow>
          <capsuleGeometry args={[0.13, 1.15, 6, 12]} />
          <Cloth color={trousers} />
        </mesh>
      </group>

      <mesh position={[0, 2.72, 0]} castShadow>
        <capsuleGeometry args={[0.28, 0.22, 6, 12]} />
        <Cloth color={trousers} />
      </mesh>

      {/* Torso and shirt */}
      <mesh position={[0, 3.55, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.32, 1.15, 8, 16]} />
        <Cloth color={shirt} roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.18, 0.02]} castShadow>
        <sphereGeometry args={[0.36, 18, 14]} />
        <Cloth color={shirt} roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.28, 0.16]} castShadow>
        <boxGeometry args={[0.28, 0.16, 0.08]} />
        <Cloth color="#f4f1ea" roughness={0.65} />
      </mesh>

      {/* Arms relaxed at the sides, elbows slightly bent. */}
      <group position={[-0.46, 4.22, 0]} rotation={[0.08, 0, 0.18]}>
        <mesh position={[0, -0.42, 0]} castShadow>
          <capsuleGeometry args={[0.085, 0.62, 6, 12]} />
          <Cloth color={shirt} roughness={0.7} />
        </mesh>
        <group position={[0, -0.86, 0.02]} rotation={[0.28, 0, 0.04]}>
          <mesh position={[0, -0.34, 0]} castShadow>
            <capsuleGeometry args={[0.07, 0.52, 6, 12]} />
            <Skin color={skin} />
          </mesh>
          <mesh position={[0, -0.7, 0.02]} castShadow>
            <sphereGeometry args={[0.075, 12, 10]} />
            <Skin color={skin} />
          </mesh>
        </group>
      </group>
      <group position={[0.46, 4.22, 0]} rotation={[0.02, 0, -0.14]}>
        <mesh position={[0, -0.42, 0]} castShadow>
          <capsuleGeometry args={[0.085, 0.62, 6, 12]} />
          <Cloth color={shirt} roughness={0.7} />
        </mesh>
        <group position={[0, -0.86, 0]} rotation={[0.16, 0, -0.02]}>
          <mesh position={[0, -0.34, 0]} castShadow>
            <capsuleGeometry args={[0.07, 0.52, 6, 12]} />
            <Skin color={skin} />
          </mesh>
          <mesh position={[0, -0.7, 0.02]} castShadow>
            <sphereGeometry args={[0.075, 12, 10]} />
            <Skin color={skin} />
          </mesh>
        </group>
      </group>

      <mesh position={[0, 4.62, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.24, 12]} />
        <Skin color={skin} />
      </mesh>

      {/* Head. Hair crown reaches the figure height. */}
      <mesh position={[0, 5.28, 0.02]} castShadow>
        <sphereGeometry args={[0.36, 24, 18]} />
        <Skin color={skin} />
      </mesh>
      <mesh position={[0, 5.46, -0.02]} scale={[1.04, 0.78, 1.05]} castShadow>
        <sphereGeometry args={[0.37, 20, 14]} />
        <meshStandardMaterial color={hair} roughness={0.85} />
      </mesh>
      <mesh position={[-0.35, 5.26, 0]} castShadow>
        <sphereGeometry args={[0.07, 10, 8]} />
        <Skin color={skin} />
      </mesh>
      <mesh position={[0.35, 5.26, 0]} castShadow>
        <sphereGeometry args={[0.07, 10, 8]} />
        <Skin color={skin} />
      </mesh>
      <mesh position={[-0.12, 5.32, 0.32]}>
        <sphereGeometry args={[0.038, 10, 8]} />
        <meshStandardMaterial color="#f7f4ef" roughness={0.35} />
      </mesh>
      <mesh position={[0.12, 5.32, 0.32]}>
        <sphereGeometry args={[0.038, 10, 8]} />
        <meshStandardMaterial color="#f7f4ef" roughness={0.35} />
      </mesh>
      <mesh position={[-0.12, 5.32, 0.35]}>
        <sphereGeometry args={[0.018, 8, 8]} />
        <meshStandardMaterial color="#2a3340" roughness={0.3} />
      </mesh>
      <mesh position={[0.12, 5.32, 0.35]}>
        <sphereGeometry args={[0.018, 8, 8]} />
        <meshStandardMaterial color="#2a3340" roughness={0.3} />
      </mesh>
      <mesh position={[0, 5.22, 0.35]} rotation={[0.5, 0, 0]} castShadow>
        <coneGeometry args={[0.038, 0.11, 8]} />
        <Skin color="#d49a7c" />
      </mesh>
    </group>
  );
}

export type PersonDrag = (id: string, event: ThreeEvent<PointerEvent>) => void;
