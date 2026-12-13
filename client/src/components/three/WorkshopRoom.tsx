import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  createGiftWrapTexture,
  createRugTexture,
  createStoneTextures,
  createWoodPlankTextures,
} from "./textures";

const WOOD_DARK = "#3b2210";
const WOOD_MID = "#5e381d";
const BRASS = "#d4a64a";

export interface RoomInteractHandlers {
  onHoverObject: (info: { label: string; x: number; y: number } | null) => void;
  onStokeFire: () => void;
  onStarClick: () => void;
  onOpenNiceList: () => void;
}

function WrappedGift({
  position,
  size,
  color,
  stripe,
  ribbon = "#f2c96b",
  rotation = [0, 0, 0],
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  stripe: string;
  ribbon?: string;
  rotation?: [number, number, number];
}) {
  const tex = useMemo(() => createGiftWrapTexture(color, stripe), [color, stripe]);
  const [w, h, d] = size;
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={tex} roughness={0.45} metalness={0.08} />
      </mesh>
      {/* Cross ribbons */}
      <mesh position={[0, 0.002, 0]}>
        <boxGeometry args={[w + 0.015, h + 0.015, Math.min(w, d) * 0.18]} />
        <meshStandardMaterial color={ribbon} roughness={0.3} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.002, 0]}>
        <boxGeometry args={[Math.min(w, d) * 0.18, h + 0.015, d + 0.015]} />
        <meshStandardMaterial color={ribbon} roughness={0.3} metalness={0.4} />
      </mesh>
      {/* Bow on top */}
      <mesh position={[0, h / 2 + 0.03, 0]} rotation={[0, Math.PI / 4, 0]}>
        <torusGeometry args={[Math.min(w, d) * 0.16, 0.025, 8, 16]} />
        <meshStandardMaterial color={ribbon} roughness={0.28} metalness={0.45} />
      </mesh>
    </group>
  );
}

function StringLights({ reduced }: { reduced: boolean }) {
  const bulbs = useMemo(() => {
    const colors = ["#ff5564", "#f5ce73", "#4dd493", "#64b2ff", "#ff88dc"];
    return Array.from({ length: 27 }, (_, i) => {
      const t = i / 26;
      const x = -6.8 + t * 13.6;
      const y = 4.95 - Math.sin(t * Math.PI * 3) ** 2 * 0.52;
      return { x, y, color: colors[i % colors.length] };
    });
  }, []);

  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (reduced) return;
    group.current?.children.forEach((c, i) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m) m.emissiveIntensity = 1.6 + Math.sin(clock.elapsedTime * 2.2 + i * 1.4) * 0.7;
    });
  });

  return (
    <group ref={group} position={[0, 0, -4.1]}>
      {bulbs.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, 0]}>
          <sphereGeometry args={[0.075, 12, 12]} />
          <meshStandardMaterial
            color={b.color}
            emissive={b.color}
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Chandelier({ reduced }: { reduced: boolean }) {
  const candles = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return [Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85] as [number, number, number];
      }),
    [],
  );
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!reduced && group.current) {
      group.current.rotation.y = Math.sin(clock.elapsedTime * 0.25) * 0.03;
    }
  });

  return (
    <group ref={group} position={[0, 4.95, 0.15]}>
      {/* Hanging chain rod */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.2, 8]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Brass ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.85, 0.045, 12, 32]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Candle bulbs */}
      {candles.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.035, 0.04, 0.16, 10]} />
            <meshStandardMaterial color="#f8eed8" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshStandardMaterial
              color="#ffcf70"
              emissive="#ffaa33"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, -0.3, 0]} color="#ffdfa8" intensity={11} distance={10} decay={1.6} />
    </group>
  );
}

function Fireplace({
  reduced,
  onHover,
  onStoke,
}: {
  reduced: boolean;
  onHover: RoomInteractHandlers["onHoverObject"];
  onStoke: () => void;
}) {
  const stone = useMemo(() => createStoneTextures(2, 2.5), []);
  const light = useRef<THREE.PointLight>(null);
  const flame1 = useRef<THREE.Mesh>(null);
  const flame2 = useRef<THREE.Mesh>(null);
  const flame3 = useRef<THREE.Mesh>(null);
  const [stokedUntil, setStokedUntil] = useState(0);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const boost = t < stokedUntil ? 1.7 : 1;
    if (light.current) {
      light.current.intensity =
        (11 + (reduced ? 0 : Math.sin(t * 8.5) * 1.8 + Math.sin(t * 21) * 0.9)) * boost;
    }
    if (!reduced) {
      if (flame1.current) {
        flame1.current.scale.set(1 + Math.sin(t * 11) * 0.08, (1 + Math.sin(t * 14) * 0.18) * boost, 1);
      }
      if (flame2.current) {
        flame2.current.scale.set(1 + Math.cos(t * 9) * 0.1, (1 + Math.cos(t * 16) * 0.22) * boost, 1);
      }
      if (flame3.current) {
        flame3.current.scale.set(1 + Math.sin(t * 13) * 0.08, (1 + Math.sin(t * 19) * 0.2) * boost, 1);
      }
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setStokedUntil(performance.now() / 1000 + 3.2);
    onStoke();
  };

  return (
    <group
      position={[-5.35, 0, -2.0]}
      rotation={[0, Math.PI / 4, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover({ label: "🔥 Stoke the fireplace", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover({ label: "🔥 Stoke the fireplace", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerOut={() => onHover(null)}
      onClick={handleClick}
    >
      {/* Raised stone hearth */}
      <mesh position={[0, 0.1, 0.45]} receiveShadow castShadow>
        <boxGeometry args={[2.9, 0.2, 1.4]} />
        <meshStandardMaterial map={stone.map} bumpMap={stone.bumpMap} bumpScale={0.04} roughness={0.9} />
      </mesh>
      {/* Chimney & surround */}
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.8, 0.9]} />
        <meshStandardMaterial map={stone.map} bumpMap={stone.bumpMap} bumpScale={0.05} roughness={0.92} />
      </mesh>
      {/* Upper chimney taper */}
      <mesh position={[0, 4.1, -0.08]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 2.8, 0.72]} />
        <meshStandardMaterial map={stone.map} bumpMap={stone.bumpMap} bumpScale={0.05} roughness={0.92} />
      </mesh>
      {/* Timber mantlepiece */}
      <mesh position={[0, 2.58, 0.12]} castShadow receiveShadow>
        <boxGeometry args={[2.9, 0.22, 1.12]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.65} />
      </mesh>
      {/* Hanging Christmas stockings for the 3 elves */}
      {[
        { x: -0.75, c: "#2f7a4e" },
        { x: 0, c: "#d94a6a" },
        { x: 0.75, c: "#7b4bd1" },
      ].map((s, i) => (
        <group key={i} position={[s.x, 2.25, 0.68]}>
          <mesh>
            <boxGeometry args={[0.2, 0.34, 0.08]} />
            <meshStandardMaterial color={s.c} roughness={0.85} />
          </mesh>
          <mesh position={[0.06, -0.14, 0]}>
            <boxGeometry args={[0.26, 0.12, 0.08]} />
            <meshStandardMaterial color={s.c} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.24, 0.09, 0.1]} />
            <meshStandardMaterial color="#f5ede0" roughness={0.95} />
          </mesh>
        </group>
      ))}
      {/* Firebox recess */}
      <mesh position={[0, 0.85, 0.46]}>
        <boxGeometry args={[1.4, 1.25, 0.1]} />
        <meshStandardMaterial color="#160a04" roughness={1} />
      </mesh>
      {/* Charred logs */}
      <mesh position={[-0.18, 0.34, 0.56]} rotation={[0, 0.3, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.1, 0.8, 10]} />
        <meshStandardMaterial color="#2a160b" roughness={0.95} />
      </mesh>
      <mesh position={[0.15, 0.36, 0.54]} rotation={[0, -0.35, Math.PI / 2]}>
        <cylinderGeometry args={[0.085, 0.095, 0.78, 10]} />
        <meshStandardMaterial color="#30180c" roughness={0.95} />
      </mesh>
      {/* Ember bed */}
      <mesh position={[0, 0.24, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.05, 0.4]} />
        <meshStandardMaterial color="#ff5500" emissive="#ff4800" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
      {/* Animated 3D flames */}
      <mesh ref={flame1} position={[0, 0.58, 0.56]}>
        <coneGeometry args={[0.26, 0.65, 8]} />
        <meshStandardMaterial color="#ff9d2e" emissive="#ff6d00" emissiveIntensity={3.2} transparent opacity={0.9} toneMapped={false} />
      </mesh>
      <mesh ref={flame2} position={[-0.22, 0.5, 0.57]}>
        <coneGeometry args={[0.18, 0.48, 8]} />
        <meshStandardMaterial color="#ffc44d" emissive="#ff8800" emissiveIntensity={3.4} transparent opacity={0.88} toneMapped={false} />
      </mesh>
      <mesh ref={flame3} position={[0.22, 0.52, 0.57]}>
        <coneGeometry args={[0.17, 0.5, 8]} />
        <meshStandardMaterial color="#ffae38" emissive="#ff6600" emissiveIntensity={3.0} transparent opacity={0.88} toneMapped={false} />
      </mesh>

      <Sparkles count={22} scale={[1.0, 0.9, 0.3]} position={[0, 0.9, 0.6]} color="#ffb347" size={3.2} speed={1.6} />
      <pointLight ref={light} position={[0, 0.95, 1.3]} color="#ff9642" intensity={11} distance={10} decay={1.6} />
    </group>
  );
}

function ChristmasTree({
  reduced,
  onHover,
  onStarClick,
}: {
  reduced: boolean;
  onHover: RoomInteractHandlers["onHoverObject"];
  onStarClick: () => void;
}) {
  const [twinkleBoost, setTwinkleBoost] = useState(0);
  const starRef = useRef<THREE.Mesh>(null);
  const bulbsRef = useRef<THREE.Group>(null);

  const ornaments = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const h = 0.65 + (i / 30) * 2.5;
        const r = (1 - (h - 0.5) / 3.2) * 1.18;
        const a = i * 2.35;
        return {
          p: [Math.cos(a) * r, h, Math.sin(a) * r] as [number, number, number],
          c: ["#f2c96b", "#c92434", "#2e8b57", "#64b2ff"][i % 4],
          isBulb: i % 2 === 0,
        };
      }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const boost = t < twinkleBoost ? 2.2 : 1;
    if (starRef.current && !reduced) {
      starRef.current.rotation.y = t * 0.7;
    }
    bulbsRef.current?.children.forEach((c, i) => {
      if (i % 2 === 0 && !reduced) {
        const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m && m.emissiveIntensity !== undefined) {
          m.emissiveIntensity = (2.2 + Math.sin(t * 3 + i) * 0.9) * boost;
        }
      }
    });
  });

  return (
    <group
      position={[5.2, 0, -1.8]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover({ label: "⭐ Twinkle the tree", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover({ label: "⭐ Twinkle the tree", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        setTwinkleBoost(performance.now() / 1000 + 2.5);
        onStarClick();
      }}
    >
      {/* Tree stand & trunk */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.45, 0.52, 0.24, 16]} />
        <meshStandardMaterial color="#8e1b26" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.7, 12]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
      </mesh>

      {/* Layered pine boughs */}
      {[
        { y: 1.05, r: 1.48, h: 1.35, c: "#19432b" },
        { y: 1.75, r: 1.22, h: 1.3, c: "#1d4d32" },
        { y: 2.4, r: 0.94, h: 1.2, c: "#215738" },
        { y: 3.0, r: 0.64, h: 1.05, c: "#266240" },
      ].map((tier, i) => (
        <mesh key={i} position={[0, tier.y, 0]} castShadow receiveShadow>
          <coneGeometry args={[tier.r, tier.h, 24]} />
          <meshStandardMaterial color={tier.c} roughness={0.86} />
        </mesh>
      ))}

      {/* Glowing 3D North Star topper */}
      <mesh ref={starRef} position={[0, 3.68, 0]}>
        <octahedronGeometry args={[0.24]} />
        <meshStandardMaterial color="#ffe28a" emissive="#f2c96b" emissiveIntensity={3.4} toneMapped={false} />
      </mesh>

      {/* Metallic baubles & fairy lights */}
      <group ref={bulbsRef}>
        {ornaments.map((o, i) => (
          <mesh key={i} position={o.p}>
            <sphereGeometry args={[o.isBulb ? 0.048 : 0.075, 12, 12]} />
            {o.isBulb ? (
              <meshStandardMaterial color={o.c} emissive={o.c} emissiveIntensity={2.6} toneMapped={false} />
            ) : (
              <meshStandardMaterial color={o.c} metalness={0.85} roughness={0.14} />
            )}
          </mesh>
        ))}
      </group>

      {/* Presents piled under the tree */}
      <WrappedGift position={[-0.75, 0.22, 0.85]} size={[0.48, 0.44, 0.48]} color="#b3202e" stripe="#f2c96b" rotation={[0, 0.4, 0]} />
      <WrappedGift position={[0.68, 0.19, 0.92]} size={[0.42, 0.38, 0.42]} color="#2f7a4e" stripe="#ffffff" ribbon="#d63a3a" rotation={[0, -0.3, 0]} />
      <WrappedGift position={[0.05, 0.16, 1.15]} size={[0.38, 0.32, 0.5]} color="#7b4bd1" stripe="#f2c96b" rotation={[0, 0.15, 0]} />

      <pointLight position={[0, 2.2, 1.2]} color="#f5ce73" intensity={4.5} distance={6.5} decay={1.6} />
    </group>
  );
}

function WindowView({ reduced }: { reduced: boolean }) {
  return (
    <group position={[0, 2.75, -4.35]}>
      {/* Night sky backdrop */}
      <mesh>
        <planeGeometry args={[3.6, 2.7]} />
        <meshBasicMaterial color="#0b1b38" />
      </mesh>
      {/* Crescent moon */}
      <mesh position={[0.95, 0.65, 0.01]}>
        <circleGeometry args={[0.3, 32]} />
        <meshBasicMaterial color="#fff7dc" toneMapped={false} />
      </mesh>
      <mesh position={[1.08, 0.72, 0.02]}>
        <circleGeometry args={[0.27, 32]} />
        <meshBasicMaterial color="#0b1b38" />
      </mesh>
      {/* Distant snowy hills */}
      <mesh position={[0, -1.05, 0.01]}>
        <planeGeometry args={[3.6, 0.6]} />
        <meshBasicMaterial color="#cfdcf0" />
      </mesh>
      {/* Falling snow outside */}
      <Sparkles
        count={reduced ? 20 : 85}
        scale={[3.4, 2.6, 0.3]}
        position={[0, 0, 0.08]}
        color="#ffffff"
        size={2.4}
        speed={reduced ? 0 : 0.65}
        noise={0.4}
      />
      {/* Deep wooden frame & mullions */}
      {[
        [0, 1.4, 3.85, 0.18, 0.18],
        [0, -1.4, 3.95, 0.2, 0.24],
        [-1.85, 0, 0.18, 2.98, 0.18],
        [1.85, 0, 0.18, 2.98, 0.18],
        [0, 0, 0.09, 2.7, 0.12],
        [0, 0, 3.6, 0.09, 0.12],
      ].map(([x, y, w, h, d], i) => (
        <mesh key={i} position={[x, y, 0.06]} castShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
        </mesh>
      ))}
      {/* Snow drift on window sill */}
      <mesh position={[0, -1.27, 0.12]}>
        <boxGeometry args={[3.5, 0.08, 0.14]} />
        <meshStandardMaterial color="#eef5ff" roughness={0.85} />
      </mesh>
      {/* Cool moonlight spill */}
      <pointLight position={[0, 0, 1.8]} color="#8ab4ff" intensity={3.2} distance={7.5} decay={1.6} />
    </group>
  );
}

function NiceListLectern({
  onHover,
  onClick,
}: {
  onHover: RoomInteractHandlers["onHoverObject"];
  onClick: () => void;
}) {
  return (
    <group
      position={[2.95, 0, -2.9]}
      rotation={[0, -0.45, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover({ label: "📜 Open Santa's Nice List", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover({ label: "📜 Open Santa's Nice List", x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Wooden pedestal */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.12, 0.24, 1.1, 14]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.12, 0]} rotation={[0.32, 0, 0]} castShadow>
        <boxGeometry args={[0.72, 0.08, 0.55]} />
        <meshStandardMaterial color={WOOD_MID} roughness={0.6} />
      </mesh>
      {/* Glowing parchment scroll */}
      <mesh position={[0, 1.19, 0.02]} rotation={[0.32, 0, 0]}>
        <boxGeometry args={[0.52, 0.03, 0.4]} />
        <meshStandardMaterial color="#f5e3b8" emissive="#f2c96b" emissiveIntensity={0.22} roughness={0.85} />
      </mesh>
      {/* Scroll rollers */}
      <mesh position={[0, 1.25, -0.17]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.62, 12]} />
        <meshStandardMaterial color={BRASS} metalness={0.75} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.14, 0.21]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.62, 12]} />
        <meshStandardMaterial color={BRASS} metalness={0.75} roughness={0.25} />
      </mesh>
    </group>
  );
}

function Shelves() {
  const shelfGifts = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: (i % 6) * 0.52 - 1.3 + (i % 2) * 0.04,
        y: i < 6 ? 1.22 : 2.18,
        s: 0.22 + ((i * 37) % 10) / 65,
        c: ["#b3202e", "#e3b04b", "#2f7a4e", "#7b4bd1", "#d94a6a"][i % 5],
      })),
    [],
  );

  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 4.35, 0, -4.1]}>
          {[1.05, 2.0, 2.95].map((y) => (
            <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.5, 0.1, 0.52]} />
              <meshStandardMaterial color={WOOD_MID} roughness={0.7} />
            </mesh>
          ))}
          {shelfGifts.map((g, i) => (
            <mesh
              key={i}
              position={[g.x, g.y + g.s / 2 - 0.14, 0.02]}
              rotation={[0, i * 0.45, 0]}
              castShadow
            >
              <boxGeometry args={[g.s, g.s, g.s]} />
              <meshStandardMaterial color={g.c} roughness={0.5} metalness={0.1} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export function WorkshopRoom({
  reduced,
  handlers,
}: {
  reduced: boolean;
  handlers: RoomInteractHandlers;
}) {
  const floorTex = useMemo(() => createWoodPlankTextures(5, 5, "floor"), []);
  const wallTex = useMemo(() => createWoodPlankTextures(4, 2, "wall"), []);
  const rugTex = useMemo(() => createRugTexture(), []);

  return (
    <>
      {/* Planked oak floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial
          map={floorTex.map}
          bumpMap={floorTex.bumpMap}
          bumpScale={0.025}
          roughness={0.72}
          metalness={0.04}
        />
      </mesh>

      {/* Woven circular rug under the table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.15]} receiveShadow>
        <circleGeometry args={[3.4, 64]} />
        <meshStandardMaterial map={rugTex} roughness={0.95} />
      </mesh>

      {/* Enclosed 4 cabin walls + ceiling so orbiting 360° stays inside a real room */}
      {/* Back wall */}
      <mesh position={[0, 3.1, -4.45]} receiveShadow>
        <planeGeometry args={[16, 6.2]} />
        <meshStandardMaterial map={wallTex.map} bumpMap={wallTex.bumpMap} bumpScale={0.03} roughness={0.85} />
      </mesh>
      {/* Front wall behind camera */}
      <mesh position={[0, 3.1, 8.2]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[16, 6.2]} />
        <meshStandardMaterial map={wallTex.map} bumpMap={wallTex.bumpMap} bumpScale={0.03} roughness={0.85} />
      </mesh>
      {/* Left wall */}
      <mesh position={[-7.2, 3.1, 1.8]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6.2]} />
        <meshStandardMaterial map={wallTex.map} bumpMap={wallTex.bumpMap} bumpScale={0.03} roughness={0.85} />
      </mesh>
      {/* Right wall */}
      <mesh position={[7.2, 3.1, 1.8]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6.2]} />
        <meshStandardMaterial map={wallTex.map} bumpMap={wallTex.bumpMap} bumpScale={0.03} roughness={0.85} />
      </mesh>
      {/* Ceiling */}
      <mesh position={[0, 6.1, 1.8]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#341d0d" roughness={0.9} />
      </mesh>

      {/* Heavy timber ceiling beams */}
      {[-3.6, -1.2, 1.2, 3.6].map((z) => (
        <mesh key={z} position={[0, 5.85, z]} castShadow>
          <boxGeometry args={[14.5, 0.32, 0.36]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.78} />
        </mesh>
      ))}

      {/* Baseboard trim along walls */}
      <mesh position={[0, 0.14, -4.4]}>
        <boxGeometry args={[14.5, 0.28, 0.1]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
      </mesh>

      <Chandelier reduced={reduced} />
      <WindowView reduced={reduced} />
      <Shelves />
      <StringLights reduced={reduced} />
      <Fireplace reduced={reduced} onHover={handlers.onHoverObject} onStoke={handlers.onStokeFire} />
      <ChristmasTree reduced={reduced} onHover={handlers.onHoverObject} onStarClick={handlers.onStarClick} />
      <NiceListLectern onHover={handlers.onHoverObject} onClick={handlers.onOpenNiceList} />
    </>
  );
}
