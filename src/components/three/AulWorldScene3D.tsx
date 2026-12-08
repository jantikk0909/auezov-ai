"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Locale, WorldHotspot, WorldNpc } from "@/types/platform";

export type TimeOfDay = "dawn" | "noon" | "sunset" | "night";

const TIME_PALETTES: Record<
  TimeOfDay,
  {
    sky: string;
    fog: string;
    ambient: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    fireIntensity: number;
  }
> = {
  dawn: {
    sky: "#2D2938",
    fog: "#332B33",
    ambient: 0.65,
    sunColor: "#F2B880",
    sunIntensity: 1.1,
    sunPos: [-12, 5, -10],
    fireIntensity: 0.6
  },
  noon: {
    sky: "#2E4045",
    fog: "#2B3A3E",
    ambient: 1.05,
    sunColor: "#FFF6E0",
    sunIntensity: 1.45,
    sunPos: [4, 15, 6],
    fireIntensity: 0.25
  },
  sunset: {
    sky: "#3A221B",
    fog: "#36201A",
    ambient: 0.72,
    sunColor: "#E88448",
    sunIntensity: 1.35,
    sunPos: [14, 4, -8],
    fireIntensity: 1.15
  },
  night: {
    sky: "#0E1116",
    fog: "#0E1116",
    ambient: 0.35,
    sunColor: "#7986CB",
    sunIntensity: 0.35,
    sunPos: [-8, 12, -8],
    fireIntensity: 2.35
  }
};

function Campfire({ intensity }: { intensity: number }) {
  const flameRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (flameRef.current) {
      const t = state.clock.elapsedTime;
      flameRef.current.scale.y = 1 + Math.sin(t * 9) * 0.18;
      flameRef.current.rotation.y = t * 1.5;
    }
  });

  return (
    <group position={[0, 0.05, 3.6]}>
      {/* Каменное кольцо очага */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55]}>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#3E3B34" roughness={0.9} />
          </mesh>
        );
      })}
      <mesh ref={flameRef} position={[0, 0.38, 0]}>
        <coneGeometry args={[0.32, 0.78, 7]} />
        <meshBasicMaterial color="#FF9800" transparent opacity={0.88} />
      </mesh>
      <pointLight
        position={[0, 0.85, 0]}
        intensity={intensity}
        color="#FF8F33"
        distance={11}
      />
    </group>
  );
}

function KazakhYurtCenter() {
  // Открытая в разрезе большая белая юрта (Ақ орда) с кереге, уыками и шаныраком
  const uykAngles = useMemo(
    () => Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2),
    []
  );

  return (
    <group position={[0, 0, -0.8]}>
      {/* Текемет (узорный войлочный ковёр на полу юрты) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[3.75, 36]} />
        <meshStandardMaterial color="#4A2E23" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <ringGeometry args={[2.1, 2.45, 32]} />
        <meshBasicMaterial color="#D1B078" transparent opacity={0.65} />
      </mesh>

      {/* Стены кереге (полуоткрыты спереди для обзора быта внутри юрты!) */}
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry
          args={[3.7, 3.7, 2.1, 28, 1, true, Math.PI * 0.32, Math.PI * 1.36]}
        />
        <meshStandardMaterial
          color="#D9CEB8"
          side={THREE.DoubleSide}
          roughness={0.8}
        />
      </mesh>

      {/* Орнаментальная лента басқұр */}
      <mesh position={[0, 2.06, 0]}>
        <cylinderGeometry
          args={[3.73, 3.73, 0.18, 28, 1, true, Math.PI * 0.32, Math.PI * 1.36]}
        />
        <meshStandardMaterial color="#78543B" side={THREE.DoubleSide} />
      </mesh>

      {/* Купольные жерди — уықтар */}
      {uykAngles.map((ang, idx) => {
        const midR = 2.3;
        return (
          <mesh
            key={idx}
            position={[Math.cos(ang) * midR, 2.95, Math.sin(ang) * midR]}
            rotation={[0, -ang, 0.55]}
          >
            <cylinderGeometry args={[0.025, 0.03, 2.9, 6]} />
            <meshStandardMaterial color="#A67442" />
          </mesh>
        );
      })}

      {/* Священный Шаңырақ на вершине купола */}
      <group position={[0, 3.85, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.95, 0.065, 10, 28]} />
          <meshStandardMaterial color="#D1B078" metalness={0.45} roughness={0.35} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 1.85, 8]} />
          <meshStandardMaterial color="#D1B078" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.85, 8]} />
          <meshStandardMaterial color="#D1B078" />
        </mesh>
      </group>

      {/* Сундук-жүкаяқ и одеяла на почётном тёре */}
      <mesh position={[0, 0.35, -2.75]}>
        <boxGeometry args={[1.7, 0.65, 0.65]} />
        <meshStandardMaterial color="#6D4428" roughness={0.6} />
      </mesh>
    </group>
  );
}

export default function AulWorldScene3D({
  timeOfDay,
  hotspots,
  npcs,
  visitedHotspots,
  talkedNpcs,
  locale,
  onSelectHotspot,
  onSelectNpc
}: {
  timeOfDay: TimeOfDay;
  hotspots: WorldHotspot[];
  npcs: WorldNpc[];
  visitedHotspots: string[];
  talkedNpcs: string[];
  locale: Locale;
  onSelectHotspot: (hs: WorldHotspot) => void;
  onSelectNpc: (npc: WorldNpc) => void;
}) {
  const pal = TIME_PALETTES[timeOfDay];

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 3.6, 9.8], fov: 54 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      className="h-full w-full rounded-2xl"
    >
      <color attach="background" args={[pal.sky]} />
      <fog attach="fog" args={[pal.fog, 14, 36]} />

      <ambientLight intensity={pal.ambient} color="#F5EFE3" />
      <directionalLight
        position={pal.sunPos}
        intensity={pal.sunIntensity}
        color={pal.sunColor}
      />

      <OrbitControls
        enablePan={true}
        maxPolarAngle={Math.PI / 2 - 0.06}
        minDistance={4}
        maxDistance={16}
        target={[0, 1.4, 0.5]}
      />

      {/* Степная долина Жидебая */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial
          color={timeOfDay === "night" ? "#151B14" : "#283322"}
          roughness={0.95}
        />
      </mesh>

      {/* Силуэты гор Шыңғыстау на горизонте */}
      {[
        [-14, 2.5, -18, 6.5],
        [-4, 3.4, -20, 8.2],
        [7, 2.8, -19, 7.2],
        [16, 2.2, -17, 6.0]
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y - 1, z]}>
          <coneGeometry args={[r, y * 2.2, 6]} />
          <meshStandardMaterial color="#1E2822" roughness={0.9} />
        </mesh>
      ))}

      {/* Дальние соседние юрты аула */}
      {[
        [-8.5, 0, -5.5],
        [9.0, 0, -4.8]
      ].map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]} scale={[0.62, 0.62, 0.62]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[3.2, 3.2, 2.0, 18]} />
            <meshStandardMaterial color="#CFC4AE" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.6, 0]}>
            <coneGeometry args={[3.3, 1.4, 18]} />
            <meshStandardMaterial color="#DDD2BC" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Главная юрта (Ақ орда) и костёр */}
      <KazakhYurtCenter />
      <Campfire intensity={pal.fireIntensity} />

      {/* Интерактивные этнографические объекты (Hotspots) */}
      {hotspots.map((hs) => {
        const done = visitedHotspots.includes(hs.id);
        return (
          <group key={hs.id} position={hs.position}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelectHotspot(hs);
              }}
            >
              <octahedronGeometry args={[0.26, 0]} />
              <meshStandardMaterial
                color={done ? "#4CAF50" : "#D1B078"}
                emissive={done ? "#35483C" : "#D1B078"}
                emissiveIntensity={0.65}
              />
            </mesh>
            <Html position={[0, 0.48, 0]} center distanceFactor={10}>
              <button
                type="button"
                onClick={() => onSelectHotspot(hs)}
                className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-md transition-transform hover:scale-105 ${
                  done
                    ? "border-emerald-300 bg-emerald-steppe/95 text-parchment"
                    : "border-brass bg-obsidian/90 text-brass-light"
                }`}
              >
                ✦ {locale === "kz" ? hs.title_kz : hs.title_ru}
              </button>
            </Html>
          </group>
        );
      })}

      {/* Интерактивные персонажи романа (NPC: Абай, Зере, Ұлжан, Құнанбай) */}
      {npcs.map((npc) => {
        const talked = talkedNpcs.includes(npc.id);
        return (
          <group key={npc.id} position={npc.position}>
            {/* Силуэт персонажа в национальном чапане */}
            <mesh
              position={[0, 0.72, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNpc(npc);
              }}
            >
              <cylinderGeometry args={[0.24, 0.36, 1.35, 16]} />
              <meshStandardMaterial color={npc.robeColor} roughness={0.65} />
            </mesh>
            <mesh
              position={[0, 1.56, 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNpc(npc);
              }}
            >
              <sphereGeometry args={[0.21, 16, 16]} />
              <meshStandardMaterial color="#E6C7A6" roughness={0.6} />
            </mesh>
            {/* Головной убор (кимешек / тюбетейка / бөрік) */}
            <mesh position={[0, 1.75, 0]}>
              <cylinderGeometry args={[0.22, 0.23, 0.14, 16]} />
              <meshStandardMaterial
                color={
                  npc.id === "npc-zere" || npc.id === "npc-ulzhan"
                    ? "#F5EFE3"
                    : "#1D1F18"
                }
              />
            </mesh>

            <Html position={[0, 2.15, 0]} center distanceFactor={10}>
              <button
                type="button"
                onClick={() => onSelectNpc(npc)}
                className={`whitespace-nowrap rounded-xl border px-3 py-1 text-xs font-bold shadow-lg transition-transform hover:scale-105 ${
                  talked
                    ? "border-emerald-300 bg-emerald-steppe text-parchment"
                    : "border-brass bg-brass text-obsidian"
                }`}
              >
                💬 {locale === "kz" ? npc.name_kz : npc.name_ru}
              </button>
            </Html>
          </group>
        );
      })}
    </Canvas>
  );
}
