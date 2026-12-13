import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getMouth } from "../../lib/speech";
import type { ElfId } from "../../types";

interface ElfMouth3DProps {
  elfId: ElfId;
  modelRoot: THREE.Object3D;
  isTypingSpeaker?: boolean;
}

/** Exact mouth-target anchor (in model local units) and outward face normal hint for each elf. */
const MOUTH_ANCHOR: Record<ElfId, { target: [number, number, number]; frontDir: [number, number, number] }> = {
  practical: { target: [-0.34, 0.414, -0.02], frontDir: [0.22, -0.02, 1] },
  sentimental: { target: [-0.004, 0.414, -0.14], frontDir: [0, -0.02, 1] },
  chaotic: { target: [0.323, 0.415, 0.025], frontDir: [-0.25, -0.02, 1] },
};

/**
 * Raycasts onto the fused 3D elf mesh in local model space to find the front
 * surface of each elf's mouth, then animates a 3D viseme mouth at 60fps.
 */
export function ElfMouth3D({ elfId, modelRoot, isTypingSpeaker = false }: ElfMouth3DProps) {
  const cavityRef = useRef<THREE.Mesh>(null);
  const teethRef = useRef<THREE.Mesh>(null);
  const tongueRef = useRef<THREE.Mesh>(null);

  const placement = useMemo(() => {
    const { target, frontDir } = MOUTH_ANCHOR[elfId];
    modelRoot.updateMatrixWorld(true);

    // Build ray in world space from just in front of the face back toward the mouth anchor
    const localTarget = new THREE.Vector3(...target);
    const localDir = new THREE.Vector3(...frontDir).normalize();
    const localOrigin = localTarget.clone().addScaledVector(localDir, 0.25);

    const worldOrigin = localOrigin.clone().applyMatrix4(modelRoot.matrixWorld);
    const worldTarget = localTarget.clone().applyMatrix4(modelRoot.matrixWorld);
    const worldRayDir = worldTarget.sub(worldOrigin).normalize();

    const raycaster = new THREE.Raycaster(worldOrigin, worldRayDir);
    const hits = raycaster.intersectObject(modelRoot, true);

    if (hits.length > 0) {
      const hit = hits[0];
      // Convert hit point back into modelRoot's local space (since ElfMouth3D is inside <group scale={SCALE}>)
      const localPos = modelRoot.worldToLocal(hit.point.clone());
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
      const worldNormal = hit.face
        ? hit.face.normal.clone().applyMatrix3(normalMatrix).normalize()
        : localDir.clone();
      // Convert world normal to local space direction
      const invWorld = modelRoot.matrixWorld.clone().invert();
      const localNormal = worldNormal.transformDirection(invWorld).normalize();

      localPos.addScaledVector(localNormal, 0.004);
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
      return { pos: localPos, quat };
    }

    const fallbackPos = localTarget.clone().addScaledVector(localDir, 0.04);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), localDir);
    return { pos: fallbackPos, quat };
  }, [elfId, modelRoot]);

  const smooth = useRef({ sx: 0.85, sy: 0.12 });

  useFrame(({ clock }, dt) => {
    const mouth = getMouth();
    const isSpeaking = mouth.speaker === elfId;

    let targetX = 0.85;
    let targetY = 0.12;
    let showTeeth = false;
    let showTongue = false;

    if (isSpeaking) {
      const { viseme, open } = mouth.pose;
      switch (viseme) {
        case "rest":
          targetX = 0.85;
          targetY = 0.1;
          break;
        case "closed":
          targetX = 0.9;
          targetY = 0.06;
          break;
        case "open":
          targetX = 0.95;
          targetY = 0.35 + open * 0.95;
          showTongue = open > 0.25;
          break;
        case "wide":
          targetX = 1.2;
          targetY = 0.25 + open * 0.6;
          showTeeth = true;
          showTongue = open > 0.35;
          break;
        case "round":
          targetX = 0.58;
          targetY = 0.4 + open * 0.65;
          break;
        case "fv":
          targetX = 0.95;
          targetY = 0.28;
          showTeeth = true;
          break;
        case "mid":
          targetX = 0.9;
          targetY = 0.25 + open * 0.6;
          showTeeth = true;
          showTongue = open > 0.3;
          break;
      }
    } else if (isTypingSpeaker) {
      const t = clock.elapsedTime * 14;
      const wave = Math.max(0, Math.sin(t) * 0.6 + Math.sin(t * 2.3) * 0.4);
      targetX = 0.85 + Math.sin(t * 0.7) * 0.2;
      targetY = 0.15 + wave * 0.85;
      showTeeth = wave > 0.4;
      showTongue = wave > 0.55;
    }

    const k = 1 - Math.exp(-dt * 24);
    smooth.current.sx = THREE.MathUtils.lerp(smooth.current.sx, targetX, k);
    smooth.current.sy = THREE.MathUtils.lerp(smooth.current.sy, targetY, k);

    if (cavityRef.current) {
      cavityRef.current.scale.set(smooth.current.sx, smooth.current.sy, 1);
    }
    if (teethRef.current) {
      teethRef.current.visible = showTeeth && smooth.current.sy > 0.18;
      teethRef.current.scale.set(smooth.current.sx * 0.75, 1, 1);
      teethRef.current.position.y = smooth.current.sy * 0.0042;
    }
    if (tongueRef.current) {
      tongueRef.current.visible = showTongue && smooth.current.sy > 0.3;
      tongueRef.current.scale.set(smooth.current.sx * 0.58, smooth.current.sy * 0.45, 1);
      tongueRef.current.position.y = -smooth.current.sy * 0.0028;
    }
  });

  return (
    <group position={placement.pos} quaternion={placement.quat}>
      {/* Mouth cavity */}
      <mesh ref={cavityRef} scale={[0.85, 0.12, 1]}>
        <circleGeometry args={[0.0095, 20]} />
        <meshBasicMaterial color="#3b100e" />
      </mesh>
      {/* Upper teeth */}
      <mesh ref={teethRef} position={[0, 0.002, 0.0006]} visible={false}>
        <planeGeometry args={[0.011, 0.0032]} />
        <meshBasicMaterial color="#fdf8ec" />
      </mesh>
      {/* Tongue */}
      <mesh ref={tongueRef} position={[0, -0.002, 0.0006]} visible={false}>
        <circleGeometry args={[0.0075, 14]} />
        <meshBasicMaterial color="#d96268" />
      </mesh>
    </group>
  );
}
