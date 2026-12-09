import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { NoelProceduralTextures } from './texturesAndMaterials.ts';

// Reusable scratch vectors (zero per-frame GC allocation)
const _tmpScale = new THREE.Vector3();

// ============================================================================
// 1. CHALET ROOM ARCHITECTURE (FLOOR, TIMBER WALLS, BEAMS, GARLAND, RUG)
// ============================================================================
export const ChaletRoomShell: React.FC<{
  textures: NoelProceduralTextures;
  shadowsEnabled: boolean;
}> = ({ textures, shadowsEnabled }) => {
  // Draped evergreen ceiling garland curve across back wall
  const garlandCurve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const segs = 36;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = -4.2 + t * 8.4;
      const swag = Math.abs(Math.sin(t * Math.PI * 3));
      const y = 3.62 - swag * 0.34;
      const z = -2.92 + swag * 0.08;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);

  const garlandBulbs = useMemo(() => {
    const colors = ['#FEF08A', '#EF4444', '#34D399', '#FBBF24', '#FFFBEB'];
    const items: Array<{ pos: [number, number, number]; color: string; phase: number }> = [];
    for (let i = 1; i <= 15; i++) {
      const p = garlandCurve.getPoint(i / 16);
      items.push({
        pos: [p.x, p.y - 0.07, p.z + 0.08],
        color: colors[i % colors.length],
        phase: i * 0.7,
      });
    }
    return items;
  }, [garlandCurve]);

  return (
    <group>
      {/* Honey-Walnut Hardwood Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[10.5, 11.5]} />
        <meshStandardMaterial
          map={textures.woodFloor}
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>

      {/* Back Timber Wall */}
      <mesh position={[0, 2.05, -3.1]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[9.4, 4.3]} />
        <meshStandardMaterial map={textures.woodWall} roughness={0.82} metalness={0.03} />
      </mesh>

      {/* Left Timber Wall */}
      <mesh position={[-4.5, 2.05, 0.8]} rotation={[0, Math.PI / 2, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[8.6, 4.3]} />
        <meshStandardMaterial map={textures.woodWall} roughness={0.84} metalness={0.03} />
      </mesh>

      {/* Right Timber Wall */}
      <mesh position={[4.5, 2.05, 0.8]} rotation={[0, -Math.PI / 2, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[8.6, 4.3]} />
        <meshStandardMaterial map={textures.woodWall} roughness={0.84} metalness={0.03} />
      </mesh>

      {/* Warm Dark Timber Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.05, 0]}>
        <planeGeometry args={[10.2, 9.2]} />
        <meshStandardMaterial color="#23120B" roughness={0.9} metalness={0.02} />
      </mesh>

      {/* Lower Timber Wainscoting & Chair Rail Trim (Back Wall) */}
      <mesh position={[0, 0.56, -3.05]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[9.1, 1.12, 0.06]} />
        <meshStandardMaterial color="#2C170E" roughness={0.76} metalness={0.04} />
      </mesh>
      <mesh position={[0, 1.14, -3.01]}>
        <boxGeometry args={[9.15, 0.08, 0.12]} />
        <meshStandardMaterial color="#5A331F" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.08, -3.02]}>
        <boxGeometry args={[9.15, 0.16, 0.11]} />
        <meshStandardMaterial color="#4B2817" roughness={0.6} metalness={0.06} />
      </mesh>

      {/* Exposed Heavy Chalet Ceiling Timber Beams */}
      {[-2.95, -1.0, 1.1].map((bz, idx) => (
        <mesh key={idx} position={[0, 3.88, bz]}>
          <boxGeometry args={[9.2, 0.24, 0.26]} />
          <meshStandardMaterial color="#321A10" roughness={0.78} metalness={0.04} />
        </mesh>
      ))}

      {/* Draped Evergreen Pine Garland Along Top Back Beam */}
      <mesh>
        <tubeGeometry args={[garlandCurve, 48, 0.085, 8, false]} />
        <meshStandardMaterial color="#134E2E" roughness={0.88} metalness={0.02} />
      </mesh>
      {garlandBulbs.map((b, idx) => (
        <TwinklingBulb
          key={idx}
          position={b.pos}
          color={b.color}
          phase={b.phase}
          glowTexture={textures.glowSprite}
          size={0.048}
        />
      ))}

      {/* Woven Royal Crimson & Gold Circular Noel Rug Beneath Tree */}
      <mesh position={[0, 0.016, -0.78]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsEnabled}>
        <circleGeometry args={[2.08, 48]} />
        <meshStandardMaterial
          map={textures.rug}
          roughness={0.94}
          metalness={0.02}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  );
};

// ============================================================================
// HELPER: TWINKLING FAIRY LIGHT BULB + SOFT ADDITIVE BLOOM HALO SPRITE
// ============================================================================
const TwinklingBulb: React.FC<{
  position: [number, number, number];
  color: string;
  phase: number;
  glowTexture: THREE.Texture;
  size?: number;
}> = ({ position, color, phase, glowTexture, size = 0.042 }) => {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const spriteRef = useRef<THREE.Sprite>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.4 + phase);
    if (matRef.current) {
      matRef.current.emissiveIntensity = 1.3 + pulse * 1.4;
    }
    if (spriteRef.current) {
      const s = size * (4.4 + pulse * 2.4);
      spriteRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[size, 10, 10]} />
        <meshStandardMaterial
          ref={matRef}
          color={color}
          emissive={color}
          emissiveIntensity={2.0}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
      <sprite ref={spriteRef} scale={[size * 5.2, size * 5.2, 1]}>
        <spriteMaterial
          map={glowTexture}
          color={color}
          transparent
          opacity={0.75}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
};

// ============================================================================
// 2. MAJESTIC 3D CHRISTMAS TREE (5 TIERS, RIBBON, ORNAMENTS, LIGHTS, STAR)
// ============================================================================
export const ChristmasTree3D: React.FC<{
  glowTexture: THREE.Texture;
  shadowsEnabled: boolean;
}> = ({ glowTexture, shadowsEnabled }) => {
  const starGroupRef = useRef<THREE.Group>(null);
  const starGlowRef = useRef<THREE.Sprite>(null);

  // Sculpted 5-pointed star ExtrudeGeometry
  const starGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const outerR = 0.24;
    const innerR = 0.1;
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(angle) * r;
      const y = -Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    });
    geo.center();
    return geo;
  }, []);

  // Helical Golden Metallic Ribbon Garland spiralling up the tree
  const ribbonCurve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = 0.62 + t * 2.28;
      const radius = 1.12 * (1 - t * 0.84) + 0.05;
      const angle = t * Math.PI * 8.5;
      pts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);

  // Deterministic Glossy Metallic Ornaments & Twinkling Fairy Lights around the Tree
  const { ornaments, fairyLights } = useMemo(() => {
    const ornamentColors = ['#DC2626', '#EAB308', '#10B981', '#FFFBEB', '#B91C1C', '#F59E0B'];
    const bulbColors = ['#FEF08A', '#FBBF24', '#FFFBEB', '#EF4444', '#34D399'];

    const ornList: Array<{ pos: [number, number, number]; color: string; r: number }> = [];
    for (let i = 0; i < 34; i++) {
      const t = (i + 0.5) / 34;
      const y = 0.68 + t * 2.24;
      const coneRadius = 1.12 * (1 - t * 0.82);
      const angle = i * 2.39996; // Golden angle distribution
      ornList.push({
        pos: [Math.cos(angle) * coneRadius, y, Math.sin(angle) * coneRadius],
        color: ornamentColors[i % ornamentColors.length],
        r: 0.052 + (i % 3) * 0.014,
      });
    }

    const lightList: Array<{ pos: [number, number, number]; color: string; phase: number }> = [];
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.3) / 26;
      const y = 0.66 + t * 2.32;
      const coneRadius = 1.16 * (1 - t * 0.82);
      const angle = i * 2.39996 + 1.1;
      lightList.push({
        pos: [Math.cos(angle) * coneRadius, y, Math.sin(angle) * coneRadius],
        color: bulbColors[i % bulbColors.length],
        phase: i * 0.62,
      });
    }

    return { ornaments: ornList, fairyLights: lightList };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (starGroupRef.current) {
      starGroupRef.current.rotation.y = Math.sin(t * 0.8) * 0.35;
    }
    if (starGlowRef.current) {
      const s = 1.05 + Math.sin(t * 2.2) * 0.16;
      starGlowRef.current.scale.set(s, s, 1);
    }
  });

  const tiers = [
    { y: 1.08, radius: 1.16, height: 1.08, color: '#0D4D2E' },
    { y: 1.62, radius: 0.96, height: 0.96, color: '#105A35' },
    { y: 2.1, radius: 0.76, height: 0.86, color: '#12633A' },
    { y: 2.52, radius: 0.56, height: 0.74, color: '#156E40' },
    { y: 2.86, radius: 0.36, height: 0.58, color: '#177A47' },
  ];

  return (
    <group position={[0, 0, -1.25]}>
      {/* Festive Red & Gold Tree Stand */}
      <mesh position={[0, 0.08, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.3, 0.38, 0.16, 20]} />
        <meshStandardMaterial color="#7F1D1D" roughness={0.42} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <torusGeometry args={[0.31, 0.025, 10, 24]} />
        <meshStandardMaterial color="#D4AF37" roughness={0.22} metalness={0.88} />
      </mesh>

      {/* Dark Textured Pine Trunk */}
      <mesh position={[0, 0.45, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.14, 0.19, 0.76, 14]} />
        <meshStandardMaterial color="#3E2012" roughness={0.92} metalness={0.02} />
      </mesh>

      {/* 5 Layered Sculpted Pine Foliage Tiers with Subtle Frosted Rim */}
      {tiers.map((tier, idx) => (
        <group key={idx} position={[0, tier.y, 0]}>
          <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
            <coneGeometry args={[tier.radius, tier.height, 14]} />
            <meshStandardMaterial
              color={tier.color}
              roughness={0.84}
              metalness={0.04}
              flatShading
            />
          </mesh>
          {/* Delicate Snow-Frosted Branch Rim Ring */}
          <mesh position={[0, -tier.height * 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[tier.radius * 0.92, 0.026, 6, 14]} />
            <meshStandardMaterial color="#E0F2FE" roughness={0.78} metalness={0.05} />
          </mesh>
        </group>
      ))}

      {/* Helical Brushed-Gold Garland Ribbon */}
      <mesh>
        <tubeGeometry args={[ribbonCurve, 72, 0.024, 6, false]} />
        <meshStandardMaterial
          color="#F5C542"
          emissive="#B45309"
          emissiveIntensity={0.28}
          roughness={0.22}
          metalness={0.88}
        />
      </mesh>

      {/* Glossy Metallic Ornaments */}
      {ornaments.map((orn, idx) => (
        <mesh key={idx} position={orn.pos} castShadow={shadowsEnabled}>
          <sphereGeometry args={[orn.r, 14, 14]} />
          <meshStandardMaterial
            color={orn.color}
            roughness={0.16}
            metalness={0.86}
          />
        </mesh>
      ))}

      {/* Twinkling Warm Fairy Lights */}
      {fairyLights.map((fl, idx) => (
        <TwinklingBulb
          key={idx}
          position={fl.pos}
          color={fl.color}
          phase={fl.phase}
          glowTexture={glowTexture}
          size={0.036}
        />
      ))}

      {/* Radiant Sculpted Golden Star Topper */}
      <group ref={starGroupRef} position={[0, 3.24, 0]}>
        <mesh geometry={starGeometry}>
          <meshStandardMaterial
            color="#FEF08A"
            emissive="#F59E0B"
            emissiveIntensity={2.1}
            roughness={0.16}
            metalness={0.9}
            toneMapped={false}
          />
        </mesh>
        <sprite ref={starGlowRef} scale={[1.1, 1.1, 1]}>
          <spriteMaterial
            map={glowTexture}
            color="#FDE047"
            transparent
            opacity={0.92}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <pointLight color="#FDE047" intensity={1.8} distance={4.5} decay={2} />
      </group>
    </group>
  );
};

// ============================================================================
// 3. DYNAMIC 3D WRAPPED GIFT BOXES UNDER THE TREE (EXACT 1-TO-1 drawnCount)
// ============================================================================
interface GiftPalette {
  body: string;
  lid: string;
  ribbon: string;
}

const GIFT_PALETTES: GiftPalette[] = [
  { body: '#B91C1C', lid: '#DC2626', ribbon: '#F5C542' }, // Royal Crimson + Gold
  { body: '#0F6B43', lid: '#15803D', ribbon: '#FEF08A' }, // Spruce Emerald + Champagne
  { body: '#D99B26', lid: '#EAB308', ribbon: '#991B1B' }, // Brushed Gold + Velvet Red
  { body: '#1E3A6D', lid: '#254C8F', ribbon: '#FDE68A' }, // Midnight Blue + Gold
  { body: '#F8EBD4', lid: '#FFFBEB', ribbon: '#B91C1C' }, // Snow Cream + Crimson
  { body: '#7C1D3A', lid: '#9D2449', ribbon: '#F5C542' }, // Plum Burgundy + Gold
];

interface GiftPlacement3D {
  index: number;
  position: [number, number, number];
  rotationY: number;
  size: [number, number, number];
  palette: GiftPalette;
  delay: number;
}

function buildGiftPlacements3D(drawnCount: number): GiftPlacement3D[] {
  const count = Math.max(0, Math.floor(drawnCount));
  if (count === 0) return [];

  const scaleFactor =
    count <= 6 ? 1.0 : count <= 14 ? 0.88 : count <= 26 ? 0.76 : 0.65;

  // Arrange gifts in natural concentric semi-circular arcs around the front of the tree
  const rings =
    count <= 6
      ? [{ radius: 0.96, capacity: count }]
      : count <= 16
        ? [
            { radius: 0.86, capacity: Math.ceil(count * 0.45) },
            { radius: 1.32, capacity: count - Math.ceil(count * 0.45) },
          ]
        : [
            { radius: 0.78, capacity: Math.ceil(count * 0.28) },
            { radius: 1.18, capacity: Math.ceil(count * 0.36) },
            { radius: 1.56, capacity: count - Math.ceil(count * 0.28) - Math.ceil(count * 0.36) },
          ];

  const items: GiftPlacement3D[] = [];
  let running = 0;

  rings.forEach((ring, rIdx) => {
    const n = ring.capacity;
    if (n <= 0) return;
    // Spread across the visible front arc of the tree (-0.82*PI/2 to +0.82*PI/2 around +Z)
    const maxArc = Math.min(Math.PI * 1.18, Math.max(0.55, (n - 1) * 0.34));
    for (let c = 0; c < n; c++) {
      const t = n === 1 ? 0.5 : c / (n - 1);
      const jitterAngle = (((running * 17) % 11) - 5) * 0.018;
      const jitterRad = (((running * 13) % 9) - 4) * 0.018;
      const angle = -maxArc / 2 + t * maxArc + jitterAngle;

      const w = ([0.34, 0.42, 0.3, 0.38, 0.32, 0.44][running % 6]) * scaleFactor;
      const h = ([0.26, 0.34, 0.24, 0.3, 0.36, 0.28][(running * 5) % 6]) * scaleFactor;
      const d = ([0.32, 0.36, 0.28, 0.34, 0.3, 0.38][(running * 3) % 6]) * scaleFactor;

      const r = ring.radius + jitterRad;
      const x = Math.sin(angle) * r;
      const z = -1.25 + Math.cos(angle) * r;
      const rotY = -angle * 0.5 + (((running * 29) % 15) - 7) * 0.06;

      items.push({
        index: running,
        position: [x, 0.02, z],
        rotationY: rotY,
        size: [w, h, d],
        palette: GIFT_PALETTES[(running * 7 + rIdx * 2) % GIFT_PALETTES.length],
        delay: Math.min(0.6, running * 0.045),
      });
      running++;
    }
  });

  return items;
}

const SingleGiftBox3D: React.FC<{
  item: GiftPlacement3D;
  shadowsEnabled: boolean;
}> = ({ item, shadowsEnabled }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const elapsedRef = useRef(0);

  const [w, h, d] = item.size;
  const lidH = Math.max(0.045, h * 0.22);
  const bodyH = h - lidH * 0.5;
  const ribbonW = Math.max(0.036, Math.min(w, d) * 0.16);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const localT = Math.max(0, elapsedRef.current - item.delay);
    const popScale = Math.min(1, 1 - Math.pow(1 - Math.min(1, localT / 0.42), 3));
    const targetScale = popScale * (hovered ? 1.08 : 1.0);
    _tmpScale.set(targetScale, targetScale, targetScale);
    groupRef.current.scale.lerp(_tmpScale, Math.min(1, delta * 12));
    const targetY = item.position[1] + (hovered ? 0.05 : 0);
    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 10, delta);
  });

  return (
    <group
      ref={groupRef}
      position={item.position}
      rotation={[0, item.rotationY, 0]}
      scale={[0.01, 0.01, 0.01]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Box Main Body */}
      <mesh position={[0, bodyH / 2, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[w, bodyH, d]} />
        <meshStandardMaterial color={item.palette.body} roughness={0.55} metalness={0.08} />
      </mesh>

      {/* Overhanging Box Lid */}
      <mesh position={[0, h - lidH / 2, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[w + 0.024, lidH, d + 0.024]} />
        <meshStandardMaterial color={item.palette.lid} roughness={0.48} metalness={0.12} />
      </mesh>

      {/* Crossed Satin-Metallic Ribbons */}
      <mesh position={[0, h / 2 + 0.002, 0]}>
        <boxGeometry args={[ribbonW, h + 0.008, d + 0.032]} />
        <meshStandardMaterial color={item.palette.ribbon} roughness={0.24} metalness={0.78} />
      </mesh>
      <mesh position={[0, h / 2 + 0.002, 0]}>
        <boxGeometry args={[w + 0.032, h + 0.008, ribbonW]} />
        <meshStandardMaterial color={item.palette.ribbon} roughness={0.24} metalness={0.78} />
      </mesh>

      {/* Sculpted Top Bow Loops */}
      <mesh position={[-ribbonW * 0.72, h + 0.035, 0]} rotation={[0, 0, 0.45]}>
        <torusGeometry args={[ribbonW * 0.72, ribbonW * 0.22, 8, 16]} />
        <meshStandardMaterial color={item.palette.ribbon} roughness={0.22} metalness={0.82} />
      </mesh>
      <mesh position={[ribbonW * 0.72, h + 0.035, 0]} rotation={[0, 0, -0.45]}>
        <torusGeometry args={[ribbonW * 0.72, ribbonW * 0.22, 8, 16]} />
        <meshStandardMaterial color={item.palette.ribbon} roughness={0.22} metalness={0.82} />
      </mesh>
      <mesh position={[0, h + 0.02, 0]}>
        <sphereGeometry args={[ribbonW * 0.36, 10, 10]} />
        <meshStandardMaterial color={item.palette.ribbon} roughness={0.22} metalness={0.85} />
      </mesh>
    </group>
  );
};

export const DynamicGiftBoxes3D: React.FC<{
  drawnCount: number;
  shadowsEnabled: boolean;
}> = ({ drawnCount, shadowsEnabled }) => {
  const placements = useMemo(() => buildGiftPlacements3D(drawnCount), [drawnCount]);
  return (
    <group>
      {placements.map((item) => (
        <SingleGiftBox3D key={`gift-3d-${item.index}`} item={item} shadowsEnabled={shadowsEnabled} />
      ))}
    </group>
  );
};

// ============================================================================
// 4. LEFT COZY HEARTH: BRICK FIREPLACE, STOCKINGS, CRACKLING FLAMES & WREATH
// ============================================================================
export const FireplaceNook3D: React.FC<{
  textures: NoelProceduralTextures;
  shadowsEnabled: boolean;
}> = ({ textures, shadowsEnabled }) => {
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker = 1 + Math.sin(t * 9.5) * 0.09 + Math.cos(t * 14.2) * 0.06;
    if (flameOuterRef.current) {
      flameOuterRef.current.scale.set(1, flicker, 1);
      flameOuterRef.current.rotation.z = Math.sin(t * 6.5) * 0.08;
    }
    if (flameInnerRef.current) {
      flameInnerRef.current.scale.set(0.95, 0.92 + Math.cos(t * 11) * 0.14, 0.95);
    }
    if (fireLightRef.current) {
      fireLightRef.current.intensity = 4.6 + Math.sin(t * 8.4) * 0.65 + Math.cos(t * 13.7) * 0.35;
    }
  });

  return (
    <group position={[-3.05, 0, -2.55]}>
      {/* Hearth Stone Base Pad */}
      <mesh position={[0, 0.05, 0.25]} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[2.05, 0.1, 0.95]} />
        <meshStandardMaterial color="#3B231C" roughness={0.85} metalness={0.05} />
      </mesh>

      {/* Brick Fireplace Surround & Chimney Breast */}
      <mesh position={[0, 0.92, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[1.76, 1.72, 0.68]} />
        <meshStandardMaterial map={textures.brick} roughness={0.88} metalness={0.03} />
      </mesh>
      <mesh position={[0, 2.86, -0.08]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[1.38, 2.25, 0.52]} />
        <meshStandardMaterial map={textures.brick} roughness={0.9} metalness={0.02} />
      </mesh>

      {/* Carved Mahogany Mantel Shelf */}
      <mesh position={[0, 1.82, 0.08]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
        <boxGeometry args={[1.98, 0.14, 0.86]} />
        <meshStandardMaterial color="#58301B" roughness={0.48} metalness={0.08} />
      </mesh>

      {/* Dark Firebox Recess */}
      <mesh position={[0, 0.58, 0.26]}>
        <boxGeometry args={[1.05, 0.96, 0.24]} />
        <meshStandardMaterial color="#110705" roughness={0.95} />
      </mesh>

      {/* Crossed Burning Firewood Logs */}
      <mesh position={[-0.08, 0.22, 0.28]} rotation={[0, 0.25, Math.PI / 2 - 0.12]}>
        <cylinderGeometry args={[0.065, 0.075, 0.72, 10]} />
        <meshStandardMaterial color="#3A1809" roughness={0.95} />
      </mesh>
      <mesh position={[0.08, 0.24, 0.26]} rotation={[0, -0.35, Math.PI / 2 + 0.14]}>
        <cylinderGeometry args={[0.06, 0.07, 0.68, 10]} />
        <meshStandardMaterial color="#271006" roughness={0.95} />
      </mesh>

      {/* Animated Layered 3D Fire Flames */}
      <mesh ref={flameOuterRef} position={[0, 0.48, 0.28]}>
        <coneGeometry args={[0.24, 0.56, 8]} />
        <meshStandardMaterial
          color="#F97316"
          emissive="#EA580C"
          emissiveIntensity={2.5}
          roughness={0.3}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={flameInnerRef} position={[0, 0.42, 0.31]}>
        <coneGeometry args={[0.14, 0.38, 8]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FDE047"
          emissiveIntensity={3.0}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>
      <sprite position={[0, 0.52, 0.34]} scale={[1.15, 1.15, 1]}>
        <spriteMaterial
          map={textures.glowSprite}
          color="#FF9E3D"
          transparent
          opacity={0.68}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Warm Flickering Hearth Fire PointLight */}
      <pointLight
        ref={fireLightRef}
        position={[0.15, 0.75, 0.85]}
        color="#FF9336"
        intensity={4.8}
        distance={7.5}
        decay={1.8}
      />

      {/* Evergreen Wreath Mounted Above Mantel */}
      <group position={[0, 2.48, 0.22]}>
        <mesh>
          <torusGeometry args={[0.34, 0.085, 10, 24]} />
          <meshStandardMaterial color="#14532D" roughness={0.82} />
        </mesh>
        {/* Red Velvet Bow on Wreath */}
        <mesh position={[0, -0.32, 0.07]}>
          <boxGeometry args={[0.14, 0.09, 0.06]} />
          <meshStandardMaterial color="#DC2626" roughness={0.45} />
        </mesh>
        {/* Golden Berries Around Wreath */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.07]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#EF4444' : '#F5C542'}
                roughness={0.25}
                metalness={0.6}
              />
            </mesh>
          );
        })}
      </group>

      {/* Two Flickering Mantel Candles */}
      {[-0.68, 0.68].map((cx, idx) => (
        <group key={idx} position={[cx, 1.89, 0.22]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.045, 0.048, 0.24, 12]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <sphereGeometry args={[0.026, 8, 8]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#FBBF24"
              emissiveIntensity={2.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Three Hanging Christmas Stockings */}
      {[
        { x: -0.52, color: '#DC2626' },
        { x: 0, color: '#15803D' },
        { x: 0.52, color: '#991B1B' },
      ].map((s, idx) => (
        <group key={idx} position={[s.x, 1.68, 0.44]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.19, 0.08, 0.08]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.92} />
          </mesh>
          <mesh position={[0, -0.17, 0]}>
            <boxGeometry args={[0.15, 0.28, 0.06]} />
            <meshStandardMaterial color={s.color} roughness={0.85} />
          </mesh>
          <mesh position={[0.055, -0.28, 0]}>
            <boxGeometry args={[0.2, 0.11, 0.06]} />
            <meshStandardMaterial color={s.color} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ============================================================================
// 5. CRIMSON VELVET WINGED ARMCHAIR + FIRESIDE SIDE TABLE + STEAMING COCOA
// ============================================================================
export const CozyArmchairCorner3D: React.FC<{
  textures: NoelProceduralTextures;
  shadowsEnabled: boolean;
}> = ({ textures, shadowsEnabled }) => {
  const steamRef1 = useRef<THREE.Mesh>(null);
  const steamRef2 = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (steamRef1.current) {
      const p = (t * 0.45) % 1;
      steamRef1.current.position.y = 0.8 + p * 0.26;
      steamRef1.current.scale.setScalar(0.6 + p * 0.8);
      (steamRef1.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.35;
    }
    if (steamRef2.current) {
      const p = (t * 0.45 + 0.5) % 1;
      steamRef2.current.position.y = 0.8 + p * 0.26;
      steamRef2.current.scale.setScalar(0.6 + p * 0.8);
      (steamRef2.current.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.3;
    }
  });

  return (
    <group>
      {/* Crimson Velvet Winged Noel Armchair (Angled Warmly Toward Tree & Hearth) */}
      <group position={[-2.25, 0, -0.15]} rotation={[0, 0.62, 0]}>
        {/* Four Turned Mahogany Legs */}
        {[
          [-0.38, -0.34],
          [0.38, -0.34],
          [-0.38, 0.34],
          [0.38, 0.34],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.14, lz]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.038, 0.025, 0.28, 10]} />
            <meshStandardMaterial color="#3B1D0F" roughness={0.52} metalness={0.08} />
          </mesh>
        ))}

        {/* Upholstered Base Frame & Plush Seat Cushion */}
        <mesh position={[0, 0.34, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[0.92, 0.18, 0.86]} />
          <meshPhysicalMaterial color="#6D0F16" roughness={0.82} sheen={0.75} sheenColor="#FF9E9E" />
        </mesh>
        <mesh position={[0, 0.48, 0.03]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[0.8, 0.16, 0.76]} />
          <meshPhysicalMaterial color="#961921" roughness={0.78} sheen={0.85} sheenColor="#FFB0B0" />
        </mesh>

        {/* Tall Wingback Backrest */}
        <mesh position={[0, 0.94, -0.34]} rotation={[-0.12, 0, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.88, 0.94, 0.18]} />
          <meshPhysicalMaterial color="#87141C" roughness={0.76} sheen={0.85} sheenColor="#FFA8A8" />
        </mesh>
        {/* Left & Right Wing Cheek Flanks */}
        {[-0.43, 0.43].map((wx, idx) => (
          <mesh key={idx} position={[wx, 0.92, -0.2]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.1, 0.72, 0.24]} />
            <meshPhysicalMaterial color="#791118" roughness={0.78} sheen={0.75} sheenColor="#FFA8A8" />
          </mesh>
        ))}

        {/* Rolled Left & Right Armrests */}
        {[-0.44, 0.44].map((ax, idx) => (
          <group key={idx} position={[ax, 0.56, 0.02]}>
            <mesh castShadow={shadowsEnabled}>
              <boxGeometry args={[0.14, 0.32, 0.78]} />
              <meshPhysicalMaterial color="#7A1219" roughness={0.8} sheen={0.75} sheenColor="#FFA5A5" />
            </mesh>
            <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow={shadowsEnabled}>
              <cylinderGeometry args={[0.085, 0.085, 0.8, 12]} />
              <meshPhysicalMaterial color="#8E1820" roughness={0.75} sheen={0.85} sheenColor="#FFB5B5" />
            </mesh>
          </group>
        ))}

        {/* Festive Tartan Plaid Throw Pillow */}
        <mesh position={[-0.1, 0.72, -0.14]} rotation={[-0.25, 0.22, -0.14]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.38, 0.34, 0.14]} />
          <meshStandardMaterial map={textures.plaid} roughness={0.88} />
        </mesh>

        {/* Cream Knitted Throw Blanket Draped Over Right Armrest */}
        <mesh position={[0.48, 0.66, 0.12]} rotation={[0.05, 0, -0.18]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.14, 0.44, 0.42]} />
          <meshStandardMaterial color="#FEF3C7" roughness={0.94} />
        </mesh>
        <mesh position={[0.52, 0.56, 0.12]} rotation={[0.05, 0, -0.18]}>
          <boxGeometry args={[0.145, 0.04, 0.425]} />
          <meshStandardMaterial color="#B91C1C" roughness={0.9} />
        </mesh>
      </group>

      {/* Round Mahogany Fireside Side Table with Steaming Hot Cocoa */}
      <group position={[-2.92, 0, -0.92]}>
        {/* Tripod Legs & Pedestal */}
        <mesh position={[0, 0.34, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.05, 0.065, 0.62, 12]} />
          <meshStandardMaterial color="#4A2515" roughness={0.5} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.18, 0.25, 0.08, 16]} />
          <meshStandardMaterial color="#3B1D0F" roughness={0.55} />
        </mesh>
        {/* Round Tabletop with Gold Trim Rim */}
        <mesh position={[0, 0.66, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.32, 0.3, 0.05, 22]} />
          <meshStandardMaterial color="#61331D" roughness={0.42} metalness={0.1} />
        </mesh>

        {/* Red Ceramic Mug of Hot Cocoa */}
        <group position={[0.04, 0.685, 0.05]}>
          <mesh position={[0, 0.075, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.065, 0.058, 0.15, 16]} />
            <meshStandardMaterial color="#DC2626" roughness={0.28} metalness={0.1} />
          </mesh>
          {/* Hot Chocolate Surface */}
          <mesh position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.058, 14]} />
            <meshStandardMaterial color="#4A2511" roughness={0.35} />
          </mesh>
          {/* Mug Handle */}
          <mesh position={[0.075, 0.075, 0]}>
            <torusGeometry args={[0.038, 0.012, 8, 14]} />
            <meshStandardMaterial color="#DC2626" roughness={0.28} />
          </mesh>
          {/* Tiny White Marshmallows */}
          <mesh position={[-0.015, 0.148, 0.01]}>
            <cylinderGeometry args={[0.014, 0.014, 0.016, 8]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.8} />
          </mesh>
          <mesh position={[0.018, 0.148, -0.012]}>
            <cylinderGeometry args={[0.013, 0.013, 0.015, 8]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.8} />
          </mesh>
        </group>

        {/* Gently Rising Animated Steam Wisps */}
        <mesh ref={steamRef1} position={[0.04, 0.88, 0.05]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#FFFBEB" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh ref={steamRef2} position={[0.06, 0.96, 0.04]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshBasicMaterial color="#FEF3C7" transparent opacity={0.24} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
};

// ============================================================================
// 6. RIGHT NOOK: SNOWY WINDOW, CARVED MAHOGANY CABINET, LAMP, SNOW GLOBE & CLOCK
// ============================================================================
export const RightCabinetAndWindow3D: React.FC<{
  textures: NoelProceduralTextures;
  shadowsEnabled: boolean;
}> = ({ textures, shadowsEnabled }) => {
  const pendulumRef = useRef<THREE.Group>(null);
  const snowPointsRef = useRef<THREE.Points>(null);

  // Falling 3D snowflakes right outside the window
  const windowSnowGeo = useMemo(() => {
    const count = 48;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = ((i * 73) % 100) / 100 * 1.4 - 0.7;
      pos[i * 3 + 1] = ((i * 41) % 100) / 100 * 1.4 - 0.7;
      pos[i * 3 + 2] = 0.03;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (pendulumRef.current) {
      pendulumRef.current.rotation.z = Math.sin(t * 2.1) * 0.24;
    }
    if (snowPointsRef.current) {
      const attr = snowPointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - delta * 0.28;
        if (y < -0.7) y = 0.7;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* === FROSTED SNOWY WINTER WINDOW ON BACK-RIGHT WALL === */}
      <group position={[2.68, 2.28, -3.02]}>
        {/* Midnight Snowy Sky View Plane */}
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[1.64, 1.54]} />
          <meshBasicMaterial map={textures.windowSky} />
        </mesh>
        {/* Falling 3D Snowflakes Outside Glass */}
        <points ref={snowPointsRef} geometry={windowSnowGeo}>
          <pointsMaterial color="#E0F2FE" size={0.042} transparent opacity={0.9} depthWrite={false} />
        </points>
        {/* Timber Window Outer Frame */}
        <mesh position={[0, 0.81, 0.05]}>
          <boxGeometry args={[1.84, 0.12, 0.14]} />
          <meshStandardMaterial color="#5A321D" roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.82, 0.08]}>
          <boxGeometry args={[1.94, 0.12, 0.22]} />
          <meshStandardMaterial color="#5A321D" roughness={0.52} />
        </mesh>
        <mesh position={[-0.86, 0, 0.05]}>
          <boxGeometry args={[0.12, 1.66, 0.14]} />
          <meshStandardMaterial color="#5A321D" roughness={0.55} />
        </mesh>
        <mesh position={[0.86, 0, 0.05]}>
          <boxGeometry args={[0.12, 1.66, 0.14]} />
          <meshStandardMaterial color="#5A321D" roughness={0.55} />
        </mesh>
        {/* Window Cross Mullions */}
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.07, 1.56, 0.08]} />
          <meshStandardMaterial color="#4A2615" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[1.66, 0.07, 0.08]} />
          <meshStandardMaterial color="#4A2615" roughness={0.6} />
        </mesh>
        {/* Cool Moonlight Rim Light Coming From Snowy Window */}
        <pointLight position={[0, 0.15, 0.65]} color="#60A5FA" intensity={1.15} distance={4.5} decay={2} />
      </group>

      {/* === CARVED MAHOGANY NOEL CABINET / SIDEBOARD UNDER WINDOW === */}
      <group position={[2.68, 0, -2.42]}>
        {/* Turned Wooden Feet */}
        {[
          [-0.86, -0.28],
          [0.86, -0.28],
          [-0.86, 0.28],
          [0.86, 0.28],
        ].map(([fx, fz], i) => (
          <mesh key={i} position={[fx, 0.07, fz]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.045, 0.032, 0.14, 10]} />
            <meshStandardMaterial color="#2C140A" roughness={0.55} />
          </mesh>
        ))}

        {/* Main Carved Cabinet Body */}
        <mesh position={[0, 0.56, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[1.92, 0.88, 0.72]} />
          <meshStandardMaterial color="#4A2515" roughness={0.52} metalness={0.08} />
        </mesh>
        {/* Beveled Countertop */}
        <mesh position={[0, 1.03, 0.02]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[2.04, 0.09, 0.8]} />
          <meshStandardMaterial color="#65351E" roughness={0.4} metalness={0.1} />
        </mesh>

        {/* Two Upper Drawers with Brushed Brass Pulls */}
        {[-0.45, 0.45].map((dx, i) => (
          <group key={i} position={[dx, 0.83, 0.37]}>
            <mesh>
              <boxGeometry args={[0.8, 0.19, 0.04]} />
              <meshStandardMaterial color="#3B1C0F" roughness={0.58} />
            </mesh>
            <mesh position={[0, 0, 0.035]}>
              <sphereGeometry args={[0.032, 10, 10]} />
              <meshStandardMaterial color="#F5C542" roughness={0.2} metalness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Two Lower Paneled Cabinet Doors with Brass Knobs */}
        {[-0.45, 0.45].map((dx, i) => (
          <group key={i} position={[dx, 0.43, 0.37]}>
            <mesh>
              <boxGeometry args={[0.8, 0.52, 0.04]} />
              <meshStandardMaterial color="#3B1C0F" roughness={0.58} />
            </mesh>
            {/* Brass Door Knob */}
            <mesh position={[i === 0 ? 0.31 : -0.31, 0.02, 0.035]}>
              <sphereGeometry args={[0.03, 10, 10]} />
              <meshStandardMaterial color="#F5C542" roughness={0.2} metalness={0.9} />
            </mesh>
          </group>
        ))}

        {/* --- CABINET TOP: VINTAGE BRASS TABLE LAMP (LEFT) --- */}
        <group position={[-0.64, 1.075, 0]}>
          <mesh position={[0, 0.04, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.11, 0.14, 0.08, 16]} />
            <meshStandardMaterial color="#D4AF37" roughness={0.22} metalness={0.88} />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <cylinderGeometry args={[0.025, 0.045, 0.24, 12]} />
            <meshStandardMaterial color="#B8860B" roughness={0.24} metalness={0.86} />
          </mesh>
          {/* Warm Glowing Pleated Cream Lamp Shade */}
          <mesh position={[0, 0.42, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.14, 0.24, 0.28, 18, 1, true]} />
            <meshStandardMaterial
              color="#FFF5D6"
              emissive="#F59E0B"
              emissiveIntensity={1.05}
              roughness={0.7}
              side={THREE.DoubleSide}
            />
          </mesh>
          <sprite position={[0, 0.38, 0.1]} scale={[0.95, 0.95, 1]}>
            <spriteMaterial
              map={textures.glowSprite}
              color="#FDE047"
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
          <pointLight position={[0, 0.35, 0.22]} color="#FFD27D" intensity={2.6} distance={5.2} decay={2} />
        </group>

        {/* --- CABINET TOP: MAGICAL GLASS SNOW GLOBE (CENTER) --- */}
        <group position={[0.08, 1.075, 0.05]}>
          {/* Carved Wooden Pedestal */}
          <mesh position={[0, 0.05, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.13, 0.16, 0.1, 18]} />
            <meshStandardMaterial color="#6B2D16" roughness={0.48} metalness={0.15} />
          </mesh>
          {/* Mini Snowy Ground & Pine Inside Globe */}
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.03, 14]} />
            <meshStandardMaterial color="#EFF6FF" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <coneGeometry args={[0.07, 0.16, 10]} />
            <meshStandardMaterial color="#15803D" roughness={0.8} />
          </mesh>
          {/* Glossy Clearcoat Glass Dome (depthWrite: false per Three.js directive) */}
          <mesh position={[0, 0.22, 0]} renderOrder={4}>
            <meshPhysicalMaterial
              color="#CFEFFF"
              roughness={0.08}
              metalness={0.05}
              clearcoat={1}
              clearcoatRoughness={0.06}
              transparent
              opacity={0.34}
              depthWrite={false}
            />
            <sphereGeometry args={[0.17, 20, 20]} />
          </mesh>
        </group>

        {/* --- CABINET TOP: STACKED NOEL BOOKS & RED PILLAR CANDLE (RIGHT) --- */}
        <group position={[0.64, 1.075, 0.02]}>
          <mesh position={[0, 0.035, 0]} rotation={[0, 0.12, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.38, 0.07, 0.28]} />
            <meshStandardMaterial color="#991B1B" roughness={0.72} />
          </mesh>
          <mesh position={[0.01, 0.1, 0]} rotation={[0, -0.08, 0]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.32, 0.06, 0.24]} />
            <meshStandardMaterial color="#14532D" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.21, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.045, 0.048, 0.18, 12]} />
            <meshStandardMaterial color="#DC2626" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.33, 0]}>
            <sphereGeometry args={[0.026, 8, 8]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#FBBF24"
              emissiveIntensity={2.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>

      {/* === KNITTED EMERALD FOOTSTOOL / POUF BESIDE CABINET === */}
      <group position={[2.22, 0, -0.52]}>
        {[
          [-0.17, -0.17],
          [0.17, -0.17],
          [-0.17, 0.17],
          [0.17, 0.17],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.1, lz]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.03, 0.022, 0.2, 8]} />
            <meshStandardMaterial color="#3B1D0F" roughness={0.55} />
          </mesh>
        ))}
        <mesh position={[0, 0.28, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[0.34, 0.34, 0.22, 22]} />
          <meshPhysicalMaterial color="#14532D" roughness={0.86} sheen={0.7} sheenColor="#86EFAC" />
        </mesh>
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.342, 0.016, 8, 24]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.28} metalness={0.82} />
        </mesh>
      </group>

      {/* === WALL ACCENT 1: FLOATING WOODEN BOOKSHELF (UPPER LEFT-MID WALL) === */}
      <group position={[-1.55, 2.38, -2.96]}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[1.1, 0.065, 0.26]} />
          <meshStandardMaterial color="#58301B" roughness={0.55} />
        </mesh>
        {[
          { x: -0.4, h: 0.28, c: '#991B1B' },
          { x: -0.31, h: 0.24, c: '#166534' },
          { x: -0.22, h: 0.3, c: '#1E3A8A' },
          { x: -0.12, h: 0.23, c: '#B45309' },
        ].map((b, i) => (
          <mesh key={i} position={[b.x, 0.035 + b.h / 2, 0.01]}>
            <boxGeometry args={[0.075, b.h, 0.19]} />
            <meshStandardMaterial color={b.c} roughness={0.75} />
          </mesh>
        ))}
        {/* Mini Potted Noel Pine on Shelf */}
        <mesh position={[0.32, 0.09, 0.02]}>
          <cylinderGeometry args={[0.065, 0.05, 0.11, 10]} />
          <meshStandardMaterial color="#7C2D12" roughness={0.7} />
        </mesh>
        <mesh position={[0.32, 0.24, 0.02]}>
          <coneGeometry args={[0.1, 0.22, 10]} />
          <meshStandardMaterial color="#15803D" roughness={0.82} />
        </mesh>
      </group>

      {/* === WALL ACCENT 2: VINTAGE PENDULUM WALL CLOCK (BETWEEN TREE & WINDOW) === */}
      <group position={[1.38, 2.42, -3.0]}>
        <mesh castShadow={shadowsEnabled}>
          <boxGeometry args={[0.42, 0.86, 0.14]} />
          <meshStandardMaterial color="#4A2515" roughness={0.5} metalness={0.08} />
        </mesh>
        {/* Cream Clock Dial & Gold Bezel */}
        <mesh position={[0, 0.2, 0.075]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.145, 0.145, 0.02, 20]} />
          <meshStandardMaterial color="#FFFBEB" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.2, 0.08]}>
          <torusGeometry args={[0.148, 0.016, 8, 24]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.2} metalness={0.88} />
        </mesh>
        {/* Clock Hands */}
        <mesh position={[0, 0.24, 0.092]}>
          <boxGeometry args={[0.014, 0.09, 0.008]} />
          <meshStandardMaterial color="#1C1917" />
        </mesh>
        <mesh position={[0.035, 0.2, 0.092]}>
          <boxGeometry args={[0.07, 0.014, 0.008]} />
          <meshStandardMaterial color="#7F1D1D" />
        </mesh>
        {/* Swinging Golden Brass Pendulum */}
        <mesh position={[0, -0.18, 0.065]}>
          <boxGeometry args={[0.24, 0.34, 0.02]} />
          <meshStandardMaterial color="#1B0E09" roughness={0.9} />
        </mesh>
        <group ref={pendulumRef} position={[0, -0.02, 0.085]}>
          <mesh position={[0, -0.12, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
            <meshStandardMaterial color="#D4AF37" roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh position={[0, -0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.016, 16]} />
            <meshStandardMaterial color="#F5C542" roughness={0.18} metalness={0.92} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// ============================================================================
// 7. 3D ENTRANCE DOUBLE NOEL DOORS (USED FOR CINEMATIC DOOR-OPENING WALK-THROUGH)
// ============================================================================
export const DoubleNoelDoors3D: React.FC<{
  openProgressRef: React.MutableRefObject<number>;
}> = ({ openProgressRef }) => {
  const leftDoorPivot = useRef<THREE.Group>(null);
  const rightDoorPivot = useRef<THREE.Group>(null);

  useFrame(() => {
    const p = THREE.MathUtils.clamp(openProgressRef.current, 0, 1);
    // Smooth ease-out cubic opening angle (~108 degrees inward into room)
    const eased = 1 - Math.pow(1 - p, 3);
    const angle = eased * 1.88;
    if (leftDoorPivot.current) leftDoorPivot.current.rotation.y = angle;
    if (rightDoorPivot.current) rightDoorPivot.current.rotation.y = -angle;
  });

  return (
    <group position={[0, 0, 3.25]}>
      {/* Surrounding Front Wall Columns & Header Arch Framing the Doorway */}
      <mesh position={[-2.9, 2.05, 0]}>
        <boxGeometry args={[3.4, 4.2, 0.28]} />
        <meshStandardMaterial color="#27130C" roughness={0.85} />
      </mesh>
      <mesh position={[2.9, 2.05, 0]}>
        <boxGeometry args={[3.4, 4.2, 0.28]} />
        <meshStandardMaterial color="#27130C" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.55, 0]}>
        <boxGeometry args={[2.6, 1.2, 0.28]} />
        <meshStandardMaterial color="#27130C" roughness={0.85} />
      </mesh>
      {/* Golden-Trimmed Door Frame Arch */}
      <mesh position={[0, 3.0, 0.12]}>
        <boxGeometry args={[2.62, 0.16, 0.16]} />
        <meshStandardMaterial color="#58301B" roughness={0.48} metalness={0.12} />
      </mesh>
      <mesh position={[-1.25, 1.5, 0.12]}>
        <boxGeometry args={[0.14, 3.04, 0.16]} />
        <meshStandardMaterial color="#58301B" roughness={0.48} metalness={0.12} />
      </mesh>
      <mesh position={[1.25, 1.5, 0.12]}>
        <boxGeometry args={[0.14, 3.04, 0.16]} />
        <meshStandardMaterial color="#58301B" roughness={0.48} metalness={0.12} />
      </mesh>

      {/* LEFT DOOR LEAF (Hinged at x = -1.18) */}
      <group ref={leftDoorPivot} position={[-1.18, 0, 0]}>
        <group position={[0.585, 1.48, 0]}>
          <mesh>
            <boxGeometry args={[1.15, 2.94, 0.1]} />
            <meshStandardMaterial color="#751319" roughness={0.52} metalness={0.1} />
          </mesh>
          {/* Decorative Carved Gold Molding Panels */}
          <mesh position={[0, 0.62, 0.055]}>
            <boxGeometry args={[0.82, 0.96, 0.025]} />
            <meshStandardMaterial color="#590D12" roughness={0.58} />
          </mesh>
          <mesh position={[0, -0.58, 0.055]}>
            <boxGeometry args={[0.82, 0.96, 0.025]} />
            <meshStandardMaterial color="#590D12" roughness={0.58} />
          </mesh>
          {/* Brushed Brass Door Handle */}
          <mesh position={[0.45, -0.02, 0.095]}>
            <cylinderGeometry args={[0.026, 0.026, 0.24, 12]} />
            <meshStandardMaterial color="#F5C542" roughness={0.18} metalness={0.92} />
          </mesh>
          {/* Half-Wreath Accent Mounted on Exterior Face */}
          <mesh position={[0.54, 0.56, 0.095]}>
            <torusGeometry args={[0.3, 0.065, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#14532D" roughness={0.82} />
          </mesh>
        </group>
      </group>

      {/* RIGHT DOOR LEAF (Hinged at x = +1.18) */}
      <group ref={rightDoorPivot} position={[1.18, 0, 0]}>
        <group position={[-0.585, 1.48, 0]}>
          <mesh>
            <boxGeometry args={[1.15, 2.94, 0.1]} />
            <meshStandardMaterial color="#751319" roughness={0.52} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.62, 0.055]}>
            <boxGeometry args={[0.82, 0.96, 0.025]} />
            <meshStandardMaterial color="#590D12" roughness={0.58} />
          </mesh>
          <mesh position={[0, -0.58, 0.055]}>
            <boxGeometry args={[0.82, 0.96, 0.025]} />
            <meshStandardMaterial color="#590D12" roughness={0.58} />
          </mesh>
          <mesh position={[-0.45, -0.02, 0.095]}>
            <cylinderGeometry args={[0.026, 0.026, 0.24, 12]} />
            <meshStandardMaterial color="#F5C542" roughness={0.18} metalness={0.92} />
          </mesh>
          <mesh position={[-0.54, 0.56, 0.095]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.3, 0.065, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#14532D" roughness={0.82} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// ============================================================================
// 8. GENTLE GOLDEN WARM DUST MOTES DRIFTING INSIDE THE CHRISTMAS LIVING ROOM
// ============================================================================
export const FestiveDustMotes3D: React.FC<{ glowTexture: THREE.Texture }> = ({ glowTexture }) => {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const count = 72;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (((i * 67) % 100) / 100 - 0.5) * 7.6;
      positions[i * 3 + 1] = 0.25 + (((i * 43) % 100) / 100) * 3.3;
      positions[i * 3 + 2] = -2.6 + (((i * 89) % 100) / 100) * 5.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useFrame(({ clock }, delta) => {
    if (!pointsRef.current) return;
    const t = clock.getElapsedTime();
    const attr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) + delta * 0.065;
      if (y > 3.65) y = 0.25;
      const x = attr.getX(i) + Math.sin(t * 0.5 + i) * delta * 0.04;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        map={glowTexture}
        color="#FDE68A"
        size={0.1}
        transparent
        opacity={0.55}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
};
