import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  Sparkles,
  useGLTF,
  useProgress,
} from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { sfx } from "../../lib/audio";
import { ELVES } from "../../lib/elves";
import { useSettings } from "../../lib/settings";
import { getMouth } from "../../lib/speech";
import type { ElfId } from "../../types";
import { ElfMouth3D } from "./ElfMouth3D";
import { createGiftWrapTexture } from "./textures";
import { WorkshopRoom } from "./WorkshopRoom";

const MODEL_URL = "/models/workshop.glb";
const SCALE = 4;

export type SceneView =
  | "landing"
  | "intro"
  | "form"
  | "loading"
  | "debate"
  | "verdict"
  | "nicelist"
  | "error";

export type VerdictPhase = "entrance" | "box" | "opening" | "revealed";

const SEATS: Record<ElfId, { x: number; z: number; head: number }> = {
  practical: { x: -0.36, z: 0.02, head: 0.48 },
  sentimental: { x: 0, z: -0.12, head: 0.52 },
  chaotic: { x: 0.36, z: 0.02, head: 0.48 },
};

const START_POS = new THREE.Vector3(0, 3.8, 7.6);
const HOME_CAM = { pos: new THREE.Vector3(0, 2.35, 6.0), look: new THREE.Vector3(0, 1.15, 0) };

function getCameraTarget(
  view: SceneView,
  focusElf: ElfId | null,
  elapsed: number,
): { pos: THREE.Vector3; look: THREE.Vector3 } {
  if (focusElf) {
    const s = SEATS[focusElf];
    const head = new THREE.Vector3(s.x * SCALE, s.head * SCALE, s.z * SCALE);
    const look = head.clone().add(new THREE.Vector3(0, -0.45, 0));
    return {
      pos: head.clone().add(new THREE.Vector3(s.x * 0.85, 0.45, 3.45)),
      look,
    };
  }

  switch (view) {
    case "intro":
      return { pos: new THREE.Vector3(0, 2.2, 5.2), look: new THREE.Vector3(0, 1.25, 0) };
    case "form":
      return { pos: new THREE.Vector3(-0.6, 2.8, 6.4), look: new THREE.Vector3(0, 1.1, -0.4) };
    case "loading": {
      const a = elapsed * 0.35;
      return {
        pos: new THREE.Vector3(Math.sin(a) * 4.8, 2.6, Math.cos(a) * 5.2),
        look: new THREE.Vector3(0, 1.1, 0),
      };
    }
    case "debate":
      return { pos: new THREE.Vector3(0, 2.25, 5.15), look: new THREE.Vector3(0, 1.15, 0) };
    case "verdict":
      return { pos: new THREE.Vector3(0, 2.05, 4.15), look: new THREE.Vector3(0, 1.0, 0.35) };
    case "nicelist":
      return { pos: new THREE.Vector3(-1.4, 2.3, 5.8), look: new THREE.Vector3(2.8, 1.35, -2.2) };
    case "error":
      return HOME_CAM;
    case "landing":
    default:
      return HOME_CAM;
  }
}

function CameraRig({
  view,
  focusElf,
  freeOrbit,
  reduced,
}: {
  view: SceneView;
  focusElf: ElfId | null;
  freeOrbit: boolean;
  reduced: boolean;
}) {
  const { camera, pointer, size } = useThree();
  const look = useRef(HOME_CAM.look.clone());
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) {
      camera.position.copy(reduced ? HOME_CAM.pos : START_POS);
      camera.lookAt(HOME_CAM.look);
      started.current = true;
    }
  }, [camera, reduced]);

  useFrame(({ clock }, dt) => {
    if (freeOrbit) return;
    const t = getCameraTarget(view, focusElf, reduced ? 0 : clock.elapsedTime);
    const back = Math.min(1.9, Math.max(1, 1.0 / (size.width / size.height)));
    const parallax = reduced ? 0 : focusElf ? 0.18 : 0.45;
    const goal = t.pos
      .clone()
      .sub(t.look)
      .multiplyScalar(back)
      .add(t.look)
      .add(new THREE.Vector3(pointer.x * parallax, pointer.y * parallax * 0.4, 0));

    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.4);
    camera.position.lerp(goal, k);
    look.current.lerp(t.look, k);
    camera.lookAt(look.current);
  });

  return null;
}

type HoverInfo = { label: string; color?: string; x: number; y: number } | null;

function ActiveSpeakerRing({ elfId }: { elfId: ElfId }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = getMouth();
    const boost = m.speaker === elfId ? 1 + m.pose.open * 0.16 : 1;
    if (ringRef.current) ringRef.current.scale.set(boost, boost, 1);
  });
  return (
    <group position={[SEATS[elfId].x, 0.015, SEATS[elfId].z]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.21, 32]} />
        <meshBasicMaterial color={ELVES[elfId].color} transparent opacity={0.85} />
      </mesh>
      <pointLight position={[0, 0.62, 0.15]} color={ELVES[elfId].color} intensity={1.6} distance={1.8} />
    </group>
  );
}

function ElvesModel({
  activeElf,
  isSpeakingView,
  clickable,
  onHover,
  onPick,
  onReady,
}: {
  activeElf: ElfId | null;
  isSpeakingView: boolean;
  clickable: boolean;
  onHover: (h: HoverInfo) => void;
  onPick: (id: ElfId) => void;
  onReady: () => void;
}) {
  const { scene } = useGLTF(MODEL_URL);
  useEffect(onReady, [onReady]);

  useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat) {
          mat.envMapIntensity = 0.75;
          if (mat.map) mat.map.anisotropy = 8;
        }
      }
    });
  }, [scene]);

  return (
    <group scale={SCALE}>
      <primitive object={scene} />

      {/* 3D viseme lip-sync mouths raycasted onto each elf's face */}
      {(Object.keys(SEATS) as ElfId[]).map((id) => (
        <ElfMouth3D
          key={id}
          elfId={id}
          modelRoot={scene}
          isTypingSpeaker={isSpeakingView && activeElf === id}
        />
      ))}

      {/* Active speaker/focus glow ring & rim light */}
      {activeElf && <ActiveSpeakerRing elfId={activeElf} />}

      {/* Hit boxes for clicking elves */}
      {clickable &&
        (Object.keys(SEATS) as ElfId[]).map((id) => {
          const s = SEATS[id];
          return (
            <mesh
              key={id}
              position={[s.x, 0.33, s.z]}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHover({
                  label: ELVES[id].name,
                  color: ELVES[id].color,
                  x: e.nativeEvent.clientX,
                  y: e.nativeEvent.clientY,
                });
              }}
              onPointerMove={(e) => {
                e.stopPropagation();
                onHover({
                  label: ELVES[id].name,
                  color: ELVES[id].color,
                  x: e.nativeEvent.clientX,
                  y: e.nativeEvent.clientY,
                });
              }}
              onPointerOut={() => onHover(null)}
              onClick={(e) => {
                e.stopPropagation();
                onPick(id);
              }}
            >
              <boxGeometry args={[0.3, 0.62, 0.3]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          );
        })}
    </group>
  );
}

/** 3D Mystery Gift Box that appears on the table during Verdict. */
function VerdictGiftBox({
  phase,
  reduced,
  onHover,
  onUnwrap,
}: {
  phase: VerdictPhase;
  reduced: boolean;
  onHover: (h: HoverInfo) => void;
  onUnwrap: () => void;
}) {
  const wrapTex = useMemo(() => createGiftWrapTexture("#b3202e", "#f2c96b"), []);
  const boxRef = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (boxRef.current && !reduced) {
      if (phase === "box") {
        boxRef.current.rotation.z = Math.sin(t * 7) * 0.05;
        boxRef.current.position.y = 0.94 + Math.abs(Math.sin(t * 3.5)) * 0.05;
      } else {
        boxRef.current.rotation.z = 0;
        boxRef.current.position.y = 0.94;
      }
    }
    if (lidRef.current) {
      const targetY = phase === "opening" || phase === "revealed" ? 0.65 : 0.21;
      const targetRot = phase === "opening" || phase === "revealed" ? -0.8 : 0;
      lidRef.current.position.y = THREE.MathUtils.lerp(lidRef.current.position.y, targetY, 0.12);
      lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, targetRot, 0.12);
    }
  });

  if (phase === "revealed") {
    return (
      <group position={[0, 1.05, 0.38]}>
        <Sparkles count={40} scale={[1.4, 1.0, 1.4]} color="#f2c96b" size={4} speed={1.2} />
        <pointLight color="#f2c96b" intensity={4} distance={3.5} />
      </group>
    );
  }

  return (
    <group
      ref={boxRef}
      position={[0, 0.94, 0.38]}
      onPointerOver={(e) => {
        if (phase !== "box") return;
        e.stopPropagation();
        onHover({ label: "🎁 Click to unwrap Santa's pick!", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        if (phase !== "box") return;
        e.stopPropagation();
        onUnwrap();
      }}
    >
      {/* Box base */}
      <mesh castShadow>
        <boxGeometry args={[0.46, 0.38, 0.46]} />
        <meshStandardMaterial map={wrapTex} roughness={0.4} metalness={0.1} />
      </mesh>
      {/* Ribbons */}
      <mesh>
        <boxGeometry args={[0.48, 0.39, 0.08]} />
        <meshStandardMaterial color="#f2c96b" roughness={0.28} metalness={0.5} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.08, 0.39, 0.48]} />
        <meshStandardMaterial color="#f2c96b" roughness={0.28} metalness={0.5} />
      </mesh>
      {/* Animated lid */}
      <group ref={lidRef} position={[0, 0.21, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.5, 0.1, 0.5]} />
          <meshStandardMaterial map={wrapTex} roughness={0.4} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[0, Math.PI / 4, 0]}>
          <torusGeometry args={[0.09, 0.025, 8, 16]} />
          <meshStandardMaterial color="#f2c96b" roughness={0.25} metalness={0.55} />
        </mesh>
      </group>
      <Sparkles count={24} scale={[0.9, 0.9, 0.9]} color="#ffe28a" size={3} speed={1.1} />
      <pointLight position={[0, 0.35, 0.2]} color="#f2c96b" intensity={2.8} distance={3} />
    </group>
  );
}

function SceneLoader() {
  const { progress } = useProgress();
  return (
    <div className="pointer-events-none fixed inset-0 z-10 grid place-items-center bg-night/80">
      <div className="rounded-2xl border border-gold/30 bg-black/70 px-6 py-4 text-center font-display text-cream shadow-2xl backdrop-blur-md">
        <p className="text-lg font-bold text-gold-light">Opening the workshop doors…</p>
        <p className="mt-1 text-sm text-cream/70">{Math.round(progress)}%</p>
      </div>
    </div>
  );
}

export interface WorkshopStageProps {
  view: SceneView;
  activeElf: ElfId | null;
  exploreMode: boolean;
  verdictPhase: VerdictPhase;
  onPickElf: (id: ElfId) => void;
  onStarClick: () => void;
  onOpenNiceList: () => void;
  onUnwrapVerdict: () => void;
  onToast: (msg: string) => void;
}

export function WorkshopStage({
  view,
  activeElf,
  exploreMode,
  verdictPhase,
  onPickElf,
  onStarClick,
  onOpenNiceList,
  onUnwrapVerdict,
  onToast,
}: WorkshopStageProps) {
  const { settings } = useSettings();
  const reduced = settings.reducedMotion;
  const [ready, setReady] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);
  const onReady = useCallback(() => setReady(true), []);

  // OrbitControls are active on Landing (when not focused on an elf) or whenever Explore Mode is toggled on.
  const freeOrbit = (view === "landing" && !activeElf) || exploreMode;
  const clickable = view === "landing" || exploreMode;

  useEffect(() => {
    document.body.style.cursor = hoverInfo ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hoverInfo]);

  const handleStokeFire = useCallback(() => {
    sfx.sparkle();
    onToast("🔥 You stoked the workshop fireplace! Cozy levels +100.");
  }, [onToast]);

  return (
    <div className="fixed inset-0 z-0 select-none overflow-hidden" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 44, near: 0.1, far: 50, position: START_POS.toArray() }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        style={{ background: "#140b06" }}
      >
        <fog attach="fog" args={["#160c07", 9.5, 20]} />

        {/* Procedural IBL Environment for realistic wood, brass, and ornament reflections */}
        <Environment resolution={256}>
          <Lightformer form="circle" intensity={2.5} color="#ff9d42" position={[-5, 2, -2]} scale={4} />
          <Lightformer form="ring" intensity={2.2} color="#ffdf9e" position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={3} />
          <Lightformer form="rect" intensity={1.8} color="#8ab4ff" position={[0, 3, -5]} scale={[4, 3, 1]} />
        </Environment>

        <ambientLight intensity={0.35} color="#ffe3c2" />
        <hemisphereLight args={["#ffead0", "#3a2210", 0.5]} />
        <directionalLight
          position={[2.5, 5.8, 4.5]}
          intensity={1.35}
          color="#fff0d8"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={18}
          shadow-camera-left={-7}
          shadow-camera-right={7}
          shadow-camera-top={7}
          shadow-camera-bottom={-7}
          shadow-bias={-0.0005}
        />

        <Suspense fallback={null}>
          <WorkshopRoom
            reduced={reduced}
            handlers={{
              onHoverObject: setHoverInfo,
              onStokeFire: handleStokeFire,
              onStarClick,
              onOpenNiceList,
            }}
          />
          <ElvesModel
            activeElf={activeElf}
            isSpeakingView={view === "debate" || view === "intro"}
            clickable={clickable}
            onHover={setHoverInfo}
            onPick={onPickElf}
            onReady={onReady}
          />
          {view === "loading" && (
            <Sparkles
              count={55}
              scale={[2.6, 1.4, 2.2]}
              position={[0, 1.5, 0]}
              color="#f2c96b"
              size={3.5}
              speed={reduced ? 0 : 1.4}
            />
          )}
          {view === "verdict" && (
            <VerdictGiftBox
              phase={verdictPhase}
              reduced={reduced}
              onHover={setHoverInfo}
              onUnwrap={onUnwrapVerdict}
            />
          )}
          <ContactShadows
            position={[0, 0.012, 0]}
            opacity={0.55}
            scale={9}
            blur={2.2}
            far={3.5}
            resolution={512}
            frames={1}
          />
        </Suspense>

        {freeOrbit && (
          <OrbitControls
            makeDefault
            target={[0, 1.15, 0]}
            enablePan={false}
            enableDamping
            dampingFactor={0.07}
            minDistance={2.2}
            maxDistance={7.4}
            minPolarAngle={Math.PI * 0.16}
            maxPolarAngle={Math.PI * 0.48}
            minAzimuthAngle={-Math.PI * 0.55}
            maxAzimuthAngle={Math.PI * 0.55}
          />
        )}

        <CameraRig view={view} focusElf={activeElf} freeOrbit={freeOrbit} reduced={reduced} />
      </Canvas>

      {!ready && <SceneLoader />}

      {/* Floating 3D hover tooltip */}
      {hoverInfo && (
        <span
          className="pointer-events-none fixed z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-sm font-bold text-cream shadow-xl ring-1 ring-white/25"
          style={{
            background: hoverInfo.color ?? "rgba(24, 14, 9, 0.9)",
            left: hoverInfo.x,
            top: hoverInfo.y - 44,
          }}
        >
          {hoverInfo.label}
        </span>
      )}
    </div>
  );
}

useGLTF.preload(MODEL_URL);
