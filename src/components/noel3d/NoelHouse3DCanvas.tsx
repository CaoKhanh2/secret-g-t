import React, { Component, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createNoelProceduralTextures,
  isSoftwareWebGL,
  isWebGLAvailable,
} from './texturesAndMaterials.ts';
import {
  ChaletRoomShell,
  ChristmasTree3D,
  CozyArmchairCorner3D,
  DoubleNoelDoors3D,
  DynamicGiftBoxes3D,
  FestiveDustMotes3D,
  FireplaceNook3D,
  RightCabinetAndWindow3D,
} from './NoelRoomObjects.tsx';

export type NoelCameraPreset = 'overview' | 'tree' | 'hearth' | 'cabinet';

const CAMERA_PRESETS: Record<
  NoelCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0, 1.92, 4.18], target: [0, 1.38, -1.35] },
  tree: { pos: [0.18, 1.28, 1.55], target: [0, 0.9, -1.15] },
  hearth: { pos: [-0.28, 1.48, 2.05], target: [-2.35, 0.96, -1.25] },
  cabinet: { pos: [0.38, 1.52, 1.78], target: [2.35, 1.22, -2.15] },
};

// Reusable scratch vectors (zero per-frame GC allocation)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _doorLookAt = new THREE.Vector3(0, 1.4, -1.25);

// ============================================================================
// STUDIO ENVIRONMENT (RoomEnvironment) + WARM/COOL CHRISTMAS LIGHTING RIG
// ============================================================================
const ChristmasEnvironmentAndLights: React.FC<{ shadowsEnabled: boolean }> = ({
  shadowsEnabled,
}) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);

    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.52;
    scene.background = new THREE.Color('#130A08');
    scene.fog = new THREE.Fog('#160B09', 8.2, 16.5);

    return () => {
      scene.environment = null;
      envRT.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return (
    <>
      {/* Balanced Warm Hearth / Cool Winter Sky Hemisphere Fill */}
      <hemisphereLight args={['#B8D4F5', '#6E3218', 0.82]} />

      {/* Warm Festive Interior Key Light (Shadow Caster) */}
      <directionalLight
        position={[2.4, 4.4, 3.5]}
        intensity={1.55}
        color="#FFE2B3"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />

      {/* Cool Winter Moonlight Rim Fill Coming From Right Snowy Window */}
      <directionalLight position={[4.5, 2.8, -2.2]} intensity={0.45} color="#93C5FD" />
    </>
  );
};

// ============================================================================
// DOOR-OPENING CINEMATIC CAMERA FLY-THROUGH CONTROLLER
// ============================================================================
const DoorWalkthroughRig: React.FC<{
  doorProgressRef: React.MutableRefObject<number>;
}> = ({ doorProgressRef }) => {
  const { camera } = useThree();
  const elapsedRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = 0;
    doorProgressRef.current = 0;
    camera.position.set(0, 1.56, 5.55);
    camera.lookAt(_doorLookAt);
  }, [camera, doorProgressRef]);

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;

    // 0.08s -> 1.05s: Double 3D Noel doors swing wide open
    doorProgressRef.current = THREE.MathUtils.clamp((t - 0.08) / 0.96, 0, 1);

    // 0.28s -> 1.82s: Camera smoothly glides straight through open doorway into the room
    const camT = THREE.MathUtils.clamp((t - 0.28) / 1.54, 0, 1);
    const eased = 1 - Math.pow(1 - camT, 3);

    camera.position.set(
      0,
      THREE.MathUtils.lerp(1.56, 1.72, eased),
      THREE.MathUtils.lerp(5.55, 2.18, eased)
    );
    _doorLookAt.set(0, THREE.MathUtils.lerp(1.48, 1.26, eased), -1.25);
    camera.lookAt(_doorLookAt);
  });

  return null;
};

// ============================================================================
// INTERACTIVE ROOM CAMERA & CONSTRAINED ORBIT CONTROLS
// ============================================================================
const InteractiveRoomCamera: React.FC<{
  preset: NoelCameraPreset;
  presetVersion: number;
  softwareGl: boolean;
}> = ({ preset, presetVersion, softwareGl }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const transitioningRef = useRef(true);

  useEffect(() => {
    transitioningRef.current = true;
  }, [preset, presetVersion]);

  useFrame((_, delta) => {
    if (!transitioningRef.current || !controlsRef.current) return;
    const spec = CAMERA_PRESETS[preset];
    _camGoalPos.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    _camGoalTarget.set(spec.target[0], spec.target[1], spec.target[2]);

    const dt = Math.min(delta, 0.05);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 5.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 5.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 5.5, dt);

    controlsRef.current.target.x = THREE.MathUtils.damp(
      controlsRef.current.target.x,
      _camGoalTarget.x,
      5.5,
      dt
    );
    controlsRef.current.target.y = THREE.MathUtils.damp(
      controlsRef.current.target.y,
      _camGoalTarget.y,
      5.5,
      dt
    );
    controlsRef.current.target.z = THREE.MathUtils.damp(
      controlsRef.current.target.z,
      _camGoalTarget.z,
      5.5,
      dt
    );
    controlsRef.current.update();

    if (
      camera.position.distanceToSquared(_camGoalPos) < 0.0008 &&
      controlsRef.current.target.distanceToSquared(_camGoalTarget) < 0.0008
    ) {
      transitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping={!softwareGl}
      dampingFactor={0.07}
      minDistance={2.2}
      maxDistance={5.5}
      minAzimuthAngle={-0.62}
      maxAzimuthAngle={0.62}
      minPolarAngle={0.78}
      maxPolarAngle={1.48}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
};

// ============================================================================
// FULL 3D CHRISTMAS ROOM SCENE CONTENT
// ============================================================================
const NoelHouseSceneContent: React.FC<{
  drawnCount: number;
  mode: 'door-intro' | 'room';
  preset: NoelCameraPreset;
  presetVersion: number;
  softwareGl: boolean;
}> = ({ drawnCount, mode, preset, presetVersion, softwareGl }) => {
  const { gl } = useThree();
  const doorProgressRef = useRef(0);

  const textures = useMemo(() => {
    const maxAniso = softwareGl ? 1 : Math.min(8, gl.capabilities.getMaxAnisotropy());
    return createNoelProceduralTextures(maxAniso);
  }, [gl, softwareGl]);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  const shadowsEnabled = !softwareGl;

  return (
    <>
      <ChristmasEnvironmentAndLights shadowsEnabled={shadowsEnabled} />

      <ChaletRoomShell textures={textures} shadowsEnabled={shadowsEnabled} />
      <ChristmasTree3D glowTexture={textures.glowSprite} shadowsEnabled={shadowsEnabled} />
      <DynamicGiftBoxes3D drawnCount={drawnCount} shadowsEnabled={shadowsEnabled} />
      <FireplaceNook3D textures={textures} shadowsEnabled={shadowsEnabled} />
      <CozyArmchairCorner3D textures={textures} shadowsEnabled={shadowsEnabled} />
      <RightCabinetAndWindow3D textures={textures} shadowsEnabled={shadowsEnabled} />
      <FestiveDustMotes3D glowTexture={textures.glowSprite} />

      {mode === 'door-intro' ? (
        <>
          <DoubleNoelDoors3D openProgressRef={doorProgressRef} />
          <DoorWalkthroughRig doorProgressRef={doorProgressRef} />
        </>
      ) : (
        <InteractiveRoomCamera
          preset={preset}
          presetVersion={presetVersion}
          softwareGl={softwareGl}
        />
      )}
    </>
  );
};

// ============================================================================
// GRACEFUL WEBGL ERROR BOUNDARY
// ============================================================================
class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface NoelHouse3DCanvasProps {
  drawnCount: number;
  mode: 'door-intro' | 'room';
  preset?: NoelCameraPreset;
  presetVersion?: number;
  className?: string;
}

export const NoelHouse3DCanvas: React.FC<NoelHouse3DCanvasProps> = ({
  drawnCount,
  mode,
  preset = 'overview',
  presetVersion = 0,
  className = 'w-full h-full',
}) => {
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const softwareGl = useMemo(() => isSoftwareWebGL(), []);

  const fallbackUI = (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#2B150E] to-[#120806] text-amber-100 px-4 text-center">
      <div className="font-festive-serif text-lg font-bold text-[#FDE68A]">
        Ngôi Nhà Giáng Sinh 3D
      </div>
      <div className="mt-1 text-xs text-amber-200/80">
        Hiện có {Math.max(0, drawnCount)} hộp quà dưới cây thông Noel.
      </div>
    </div>
  );

  if (!webglSupported) {
    return <div className={className}>{fallbackUI}</div>;
  }

  return (
    <div className={`relative ${className}`}>
      <WebGLErrorBoundary fallback={fallbackUI}>
        <Canvas
          dpr={softwareGl ? 1 : [1, 2]}
          shadows={!softwareGl}
          camera={
            mode === 'door-intro'
              ? { position: [0, 1.56, 5.55], fov: 50, near: 0.1, far: 45 }
              : { position: [0, 1.92, 4.18], fov: 52, near: 0.1, far: 45 }
          }
          gl={{
            antialias: !softwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <NoelHouseSceneContent
            drawnCount={drawnCount}
            mode={mode}
            preset={preset}
            presetVersion={presetVersion}
            softwareGl={softwareGl}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};
