import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { sharedMouse } from '../../store/useStore';
import GlowDisc from './GlowDisc';
import { createAsteroidGeometry } from './sceneUtils';

export default function AsteroidObject({ deviceTier = 'high', seed = 5678, position = [0, 0.75, 0] }) {
  const groupRef = useRef();
  const { size } = useThree();
  const isMobile = size.width < 768;

  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';
  const segments = isLow ? 14 : isMed ? 20 : 28;

  // Main rock body — identical proportions to portal pedestal
  const mainRockGeom = useMemo(() => {
    return createAsteroidGeometry(seed, 1.65, 1.1, 0.75, segments, 0.55);
  }, [seed, segments]);

  // Secondary sub-crag attached to the underside
  const subRockGeom = useMemo(() => {
    if (isLow) return null;
    return createAsteroidGeometry(seed + 100, 1.15, 0.6, 0.5, isMed ? 12 : 18, 0.5);
  }, [seed, isLow, isMed]);

  // Clean up WebGL resources on unmount
  useEffect(() => {
    return () => {
      mainRockGeom.dispose();
      if (subRockGeom) subRockGeom.dispose();
    };
  }, [mainRockGeom, subRockGeom]);

  const targetScale = isMobile ? 1.15 : 1.45;
  const targetPosY = isMobile ? (position[1] + 0.2) : position[1];

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    if (groupRef.current) {
      // Gentle floating levitation bob
      const bob = Math.sin(time * 1.4) * 0.08;
      groupRef.current.position.y = targetPosY + bob - sharedMouse.y * 0.15;
      groupRef.current.position.x = position[0] + sharedMouse.x * 0.2;
      groupRef.current.position.z = position[2] || 0;

      // Organic tumbling rotation with subtle mouse tilt
      groupRef.current.rotation.y += delta * 0.28;
      groupRef.current.rotation.x = Math.sin(time * 0.45) * 0.12 + sharedMouse.y * 0.1;
      groupRef.current.rotation.z = Math.cos(time * 0.35) * 0.08 - sharedMouse.x * 0.08;
    }
  });

  return (
    <group ref={groupRef} position={[position[0], targetPosY, position[2] || 0]} scale={targetScale}>
      {/* ── Scene Lights around Asteroid ── */}
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 5, 4]} intensity={1.5} color="#ffffff" />
      {/* Warm golden key light reflecting on the rocky facets */}
      <pointLight position={[-2.2, 1.2, 2.0]} intensity={4.2} color="#ffb800" distance={10} />
      {/* Amber rim light from below */}
      <pointLight position={[2.2, -1.2, 1.5]} intensity={3.0} color="#ff6b00" distance={9} />
      {/* Soft back rim light for cosmic rim definition */}
      <pointLight position={[0, 0.5, -2.0]} intensity={2.5} color="#ff9900" distance={8} />

      {/* ── Soft Warm Backdrop Aura Disc ── */}
      <GlowDisc color="#ffb800" radius={2.7} opacity={0.25} position={[0, 0, -0.45]} />

      {/* ── Main Rock Slab ── */}
      <mesh geometry={mainRockGeom}>
        <meshStandardMaterial
          color="#1b1e33"
          roughness={0.72}
          metalness={0.28}
          flatShading={true}
        />
      </mesh>

      {/* ── Lower Craggy Under-slab ── */}
      {subRockGeom && (
        <mesh geometry={subRockGeom} position={[0, -0.45, 0]}>
          <meshStandardMaterial
            color="#111322"
            roughness={0.85}
            metalness={0.22}
            flatShading={true}
          />
        </mesh>
      )}

      {/* ── Orbiting Floating Mini Asteroids / Debris ── */}
      {!isLow && (
        <>
          <mesh position={[-1.85, 0.1, 0.25]} rotation={[0.4, 0.8, 0.3]}>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#1f233d" roughness={0.75} metalness={0.25} flatShading={true} />
          </mesh>
          <mesh position={[1.8, -0.2, 0.2]} rotation={[0.8, 0.3, 0.5]}>
            <dodecahedronGeometry args={[0.11, 0]} />
            <meshStandardMaterial color="#1d2139" roughness={0.75} metalness={0.25} flatShading={true} />
          </mesh>
          <mesh position={[-1.4, -0.55, -0.3]} rotation={[0.2, 0.5, 0.7]}>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#16192c" roughness={0.8} metalness={0.2} flatShading={true} />
          </mesh>
          <mesh position={[1.1, -0.7, 0.25]} rotation={[1.1, 0.2, 0.4]}>
            <dodecahedronGeometry args={[0.08, 0]} />
            <meshStandardMaterial color="#16192c" roughness={0.8} metalness={0.2} flatShading={true} />
          </mesh>
          <mesh position={[0.2, 0.7, -0.6]} rotation={[0.5, 0.9, 0.1]}>
            <dodecahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color="#1e223a" roughness={0.78} metalness={0.25} flatShading={true} />
          </mesh>
        </>
      )}
    </group>
  );
}
