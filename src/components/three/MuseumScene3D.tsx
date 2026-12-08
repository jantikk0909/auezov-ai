"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { museumRoomDesign } from "@/lib/museum/room-design";
import { ExhibitEntity, Locale } from "@/types/platform";

type Point = [number, number];
type Neighbor = { slug: string; title: string };
type Motion = { x: number; y: number };

interface MuseumSceneProps {
  roomSlug: string;
  roomTitle: string;
  exhibits: ExhibitEntity[];
  locale: Locale;
  previousRoom?: Neighbor;
  nextRoom?: Neighbor;
  selectedExhibitId: string | null;
  onSelectRoom: (slug: string) => void;
  onSelectExhibit: (exhibit: ExhibitEntity) => void;
  autoTourTarget: [number, number, number] | null;
  joystickVector: Motion;
  onPlayerMove: (position: Point, yaw: number) => void;
  onUnavailable: () => void;
}

const keys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
const maxX = 6.45;
const maxZ = 6.2;

function FirstPersonRig({
  roomSlug, autoTourTarget, joystickVector, waypoint, disabled, onPlayerMove, onUnavailable, onWalk
}: {
  roomSlug: string;
  autoTourTarget: MuseumSceneProps["autoTourTarget"];
  joystickVector: Motion;
  waypoint: Point | null;
  disabled: boolean;
  onPlayerMove: MuseumSceneProps["onPlayerMove"];
  onUnavailable: () => void;
  onWalk: () => void;
}) {
  const { camera, gl } = useThree();
  const pressed = useRef(new Set<string>());
  const angles = useRef({ yaw: 0, pitch: -0.04 });
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastPosition = useRef([Infinity, Infinity, Infinity]);
  const euler = useMemo(() => new THREE.Euler(0, 0, 0, "YXZ"), []);
  const tourPosition = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    camera.position.set(0, 1.72, 5.65);
    angles.current = { yaw: 0, pitch: -0.04 };
    lastPosition.current = [Infinity, Infinity, Infinity];
  }, [camera, roomSlug]);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.tabIndex = 0;
    const resetInput = () => {
      pointer.current = null;
      pressed.current.clear();
    };
    const keyDown = (event: KeyboardEvent) => {
      if (disabled || document.activeElement !== canvas || !keys.includes(event.code)) return;
      event.preventDefault();
      pressed.current.add(event.code);
    };
    const keyUp = (event: KeyboardEvent) => { pressed.current.delete(event.code); };
    const pointerDown = (event: PointerEvent) => {
      if (disabled || event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const pointerMove = (event: PointerEvent) => {
      const last = pointer.current;
      if (!last || last.id !== event.pointerId) return;
      angles.current.yaw -= (event.clientX - last.x) * 0.0042;
      angles.current.pitch = THREE.MathUtils.clamp(angles.current.pitch - (event.clientY - last.y) * 0.0032, -0.55, 0.55);
      pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const pointerUp = (event: PointerEvent) => {
      if (pointer.current?.id === event.pointerId) pointer.current = null;
    };
    canvas.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    canvas.addEventListener("blur", resetInput);
    canvas.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerUp);
    canvas.addEventListener("webglcontextlost", onUnavailable);

    return () => {
      resetInput();
      canvas.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      canvas.removeEventListener("blur", resetInput);
      canvas.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("pointercancel", pointerUp);
      canvas.removeEventListener("webglcontextlost", onUnavailable);
    };
  }, [disabled, gl, onUnavailable]);

  useFrame((_, delta) => {
    if (disabled) return;
    const step = Math.min(delta, 0.05);
    const { position } = camera;
    const orientation = angles.current;

    if (autoTourTarget) {
      const [x, , z] = autoTourTarget;
      tourPosition.set(x * 0.66, 1.75, Math.min(maxZ, z + 3.15));
      position.lerp(tourPosition, 1 - Math.exp(-step * 2.7));
      camera.lookAt(x, 1.45, z);
      euler.setFromQuaternion(camera.quaternion);
      orientation.yaw = euler.y;
      orientation.pitch = euler.x;
    } else {
      const isDown = (first: string, second: string) =>
        Number(pressed.current.has(first) || pressed.current.has(second));
      const forward = isDown("KeyW", "ArrowUp") - isDown("KeyS", "ArrowDown") + joystickVector.y;
      const side = isDown("KeyD", "ArrowRight") - isDown("KeyA", "ArrowLeft") + joystickVector.x;

      if (forward || side) {
        if (waypoint) onWalk();
        const speed = step * 3.8 / Math.max(1, Math.hypot(forward, side));
        const sin = Math.sin(orientation.yaw);
        const cos = Math.cos(orientation.yaw);
        position.x += (cos * side - sin * forward) * speed;
        position.z += (-cos * forward - sin * side) * speed;
      } else if (waypoint) {
        const blend = 1 - Math.exp(-step * 3.5);
        position.x = THREE.MathUtils.lerp(position.x, waypoint[0], blend);
        position.z = THREE.MathUtils.lerp(position.z, waypoint[1], blend);
      }

      position.x = THREE.MathUtils.clamp(position.x, -maxX, maxX);
      position.z = THREE.MathUtils.clamp(position.z, -maxZ, maxZ);
      position.y = 1.72;
      camera.quaternion.setFromEuler(euler.set(orientation.pitch, orientation.yaw, 0, "YXZ"));
    }

    const [lastX, lastZ, lastYaw] = lastPosition.current;
    if (Math.hypot(lastX - position.x, lastZ - position.z) >= 0.09 || Math.abs(lastYaw - orientation.yaw) >= 0.045) {
      lastPosition.current = [position.x, position.z, orientation.yaw];
      onPlayerMove([position.x, position.z], orientation.yaw);
    }
  });

  return null;
}

function FramedArtwork({ url, width, height }: { url: string; width: number; height: number }) {
  const texture = useLoader(THREE.TextureLoader, url);
  texture.colorSpace = THREE.SRGBColorSpace;
  return (
    <mesh position={[0, 0, 0.046]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function WallLabel({ label, width = 2.15, height = 0.46, color }: { label: string; width?: number; height?: number; color: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = Math.round(768 * height / width);
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#16202a";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = color;
      context.lineWidth = 5;
      context.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
      context.font = `600 ${Math.min(62, canvas.height * 0.57)}px Georgia, serif`;
      context.fillStyle = "#faf0dc";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, canvas.width / 2, canvas.height / 2, canvas.width - 56);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [color, height, label, width]);

  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function RoomPortal({ side, destination, color, onSelect }: {
  side: -1 | 1;
  destination: Neighbor;
  color: string;
  onSelect: (slug: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <group
      position={[side * 4.8, 0, -6.84]}
      onPointerOver={(event) => { event.stopPropagation(); setHovered(true); }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta < 7) onSelect(destination.slug);
      }}
    >
      <mesh position={[0, 1.43, 0]}>
        <boxGeometry args={[2.44, 2.86, 0.14]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.33, 0.081]}>
        <boxGeometry args={[2.19, 2.66, 0.025]} />
        <meshStandardMaterial color={hovered ? "#3b555d" : "#14252f"} emissive={color} emissiveIntensity={hovered ? 0.36 : 0.08} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.04, 0.37]}>
        <boxGeometry args={[2.26, 0.06, 1.05]} />
        <meshBasicMaterial color={color} transparent opacity={hovered ? 0.75 : 0.33} />
      </mesh>
      <group position={[0, 1.58, 0.15]}>
        <WallLabel label={destination.title} color={color} />
      </group>
      <group position={[0, 2.93, 0.16]}>
        <WallLabel label={side === -1 ? "‹" : "›"} width={0.66} height={0.43} color={color} />
      </group>
    </group>
  );
}

function Artifact({ shape }: { shape: ExhibitEntity["artifactShape"] }) {
  if (shape === "medal") {
    return (
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh><cylinderGeometry args={[0.25, 0.25, 0.055, 28]} /><meshStandardMaterial color="#d3a958" metalness={0.65} roughness={0.31} /></mesh>
        <mesh position={[0, 0.04, 0]}><torusGeometry args={[0.18, 0.018, 8, 24]} /><meshStandardMaterial color="#775343" metalness={0.5} roughness={0.42} /></mesh>
      </group>
    );
  }
  if (shape === "globe") {
    return (
      <group>
        <mesh><sphereGeometry args={[0.27, 18, 14]} /><meshStandardMaterial color="#405e65" roughness={0.46} /></mesh>
        <mesh rotation={[0, 0.35, 0.35]}><torusGeometry args={[0.31, 0.019, 8, 32]} /><meshStandardMaterial color="#d4ac76" metalness={0.6} roughness={0.4} /></mesh>
      </group>
    );
  }
  if (shape === "dombra") {
    return (
      <group rotation={[0.2, 0, -0.42]} scale={0.83}>
        <mesh position={[0, -0.16, 0]} scale={[1, 1.18, 0.36]}><sphereGeometry args={[0.21, 16, 12]} /><meshStandardMaterial color="#af7545" roughness={0.53} /></mesh>
        <mesh position={[0, 0.23, 0]}><boxGeometry args={[0.055, 0.57, 0.04]} /><meshStandardMaterial color="#c99b68" roughness={0.5} /></mesh>
      </group>
    );
  }

  const isBook = shape === "book";
  const isPortrait = shape === "portrait";
  const isDesk = shape === "desk";

  return (
    <group rotation={isPortrait ? [0, 0, 0] : [0.27, 0, 0]}>
      <mesh>
        <boxGeometry args={isPortrait ? [0.5, 0.61, 0.06] : isDesk ? [0.67, 0.22, 0.42] : [0.58, 0.09, 0.42]} />
        <meshStandardMaterial color={isPortrait || isDesk ? "#885e43" : isBook ? "#58423c" : "#b78b58"} roughness={0.62} />
      </mesh>
      <mesh position={isPortrait ? [0, 0, 0.037] : [0, 0.056, 0]}>
        <boxGeometry args={isPortrait ? [0.4, 0.505, 0.02] : [0.51, 0.025, 0.35]} />
        <meshStandardMaterial color={isDesk ? "#65412e" : "#eee0be"} roughness={0.74} />
      </mesh>
    </group>
  );
}

function ExhibitPedestal({ exhibit, locale, selected, onSelect }: {
  exhibit: ExhibitEntity; locale: Locale; selected: boolean; onSelect: (exhibit: ExhibitEntity) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [x, y, z] = exhibit.coords_3d;
  const active = hovered || selected;
  const title = locale === "kz" ? exhibit.title_kz : exhibit.title_ru;
  const titleWords = title.split(" ");
  const shortTitle = titleWords.length > 5 ? titleWords.slice(0, 5).join(" ") + "…" : title;

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.54, 0]}>
        <boxGeometry args={[0.92, 1.08, 0.8]} />
        <meshStandardMaterial color="#233039" roughness={0.66} />
      </mesh>
      <mesh position={[0, 1.09, 0]}>
        <boxGeometry args={[1.02, 0.055, 0.89]} />
        <meshStandardMaterial color="#d4ac76" emissive="#d4ac76" emissiveIntensity={active ? 0.42 : 0.06} metalness={0.37} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.53, 0]}
        onPointerOver={(event) => { event.stopPropagation(); setHovered(true); }}
        onPointerOut={() => setHovered(false)}
        onClick={(event) => { event.stopPropagation(); if (event.delta < 7) onSelect(exhibit); }}>
        <boxGeometry args={[1.05, 0.86, 0.91]} />
        <meshStandardMaterial color="#ead7bc" transparent opacity={active ? 0.24 : 0.1} depthWrite={false} roughness={0.22} />
      </mesh>
      <group position={[0, y + 0.24, 0]}><Artifact shape={exhibit.artifactShape} /></group>
      <group position={[0, 0.67, 0.41]}><WallLabel label={shortTitle} width={0.83} height={0.23} color="#d4ac76" /></group>
    </group>
  );
}

export default function MuseumScene3D({
  roomSlug, roomTitle, exhibits, locale, previousRoom, nextRoom, selectedExhibitId, onSelectRoom,
  onSelectExhibit, autoTourTarget, joystickVector, onPlayerMove, onUnavailable
}: MuseumSceneProps) {
  const design = museumRoomDesign(roomSlug) ?? museumRoomDesign("abai-zholy-hall")!;
  const [waypoint, setWaypoint] = useState<{ room: string; point: Point } | null>(null);
  const { walls, floor, trim, light, artwork, artworkWidth, artworkHeight } = design;


  return (
    <Canvas dpr={[1, 1.5]} gl={{ antialias: true }} camera={{ fov: 62, near: 0.1, far: 40 }}
      className="h-full w-full touch-none" aria-label={roomTitle}>
      <color attach="background" args={["#151d25"]} />
      <fog attach="fog" args={["#151d25", 16, 27]} />
      <ambientLight intensity={1.2} color={light} />
      <hemisphereLight args={["#f9e8c8", "#30455b", 0.8]} />
      <pointLight position={[0, 4.3, -1.5]} intensity={40} color={light} distance={14} />

      <FirstPersonRig roomSlug={roomSlug} autoTourTarget={autoTourTarget} joystickVector={joystickVector}
        waypoint={waypoint?.room === roomSlug ? waypoint.point : null} disabled={Boolean(selectedExhibitId)}
        onWalk={() => setWaypoint(null)} onPlayerMove={onPlayerMove} onUnavailable={onUnavailable} />

      <mesh rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => {
          if (event.delta < 7) setWaypoint({ room: roomSlug, point: [event.point.x, event.point.z] });
        }}>
        <planeGeometry args={[15, 15]} />
        <meshStandardMaterial color={floor} roughness={0.88} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 7.35, 0, 0]}>
          <mesh position={[0, 2.5, 0]}>
            <boxGeometry args={[0.25, 5, 15]} />
            <meshStandardMaterial color={walls} roughness={0.79} />
          </mesh>
          <mesh position={[-0.145 * side, 1.05, 0]}>
            <boxGeometry args={[0.04, 0.07, 15]} />
            <meshStandardMaterial color={trim} roughness={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.5, -7.24]}>
        <boxGeometry args={[15, 5, 0.25]} />
        <meshStandardMaterial color={walls} roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.5, 7.35]}>
        <boxGeometry args={[15, 5, 0.25]} />
        <meshStandardMaterial color={walls} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.93, -1.75]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.75, 0.045, 8, 40]} />
        <meshBasicMaterial color={trim} />
      </mesh>
      <mesh position={[0, 0.009, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.45, 1.49, 44]} />
        <meshBasicMaterial color={trim} transparent opacity={0.72} />
      </mesh>

      <group position={[0, 2.48, -6.99]}>
        <mesh>
          <boxGeometry args={[artworkWidth + 0.17, artworkHeight + 0.17, 0.079]} />
          <meshStandardMaterial color={trim} metalness={0.35} roughness={0.55} />
        </mesh>
        <Suspense fallback={null}><FramedArtwork url={artwork} width={artworkWidth} height={artworkHeight} /></Suspense>
        {design.artworkIsIllustration && (
          <group position={[0, -artworkHeight / 2 - 0.22, 0.055]}>
            <WallLabel label={locale === "kz" ? "Көркем иллюстрация" : "Художественная иллюстрация"} width={2.15} height={0.23} color={trim} />
          </group>
        )}
      </group>
      <group position={[0, 4.35, -6.93]}><WallLabel label={roomTitle} width={5.7} height={0.53} color={trim} /></group>

      {previousRoom && <RoomPortal side={-1} destination={previousRoom} color={trim} onSelect={onSelectRoom} />}
      {nextRoom && <RoomPortal side={1} destination={nextRoom} color={trim} onSelect={onSelectRoom} />}
      {exhibits.map((exhibit) => (
        <ExhibitPedestal key={exhibit.id} exhibit={exhibit} locale={locale} selected={selectedExhibitId === exhibit.id}
          onSelect={(chosen) => { setWaypoint(null); onSelectExhibit(chosen); }} />
      ))}
    </Canvas>
  );
}

