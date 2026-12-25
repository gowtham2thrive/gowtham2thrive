import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sharedMouse } from '../../store/useStore';
import GlowDisc from './GlowDisc';
import { createAsteroidGeometry, getSharedDodecahedronGeometry } from './sceneUtils';

const WRAP_PERIOD = Math.PI * 200;

const DEBRIS_SPECS = [
  { pos: [-1.85, 0.1, 0.25], rot: [0.4, 0.8, 0.3], scale: 0.13, color: '#1f233d', roughness: 0.75, metalness: 0.25 },
  { pos: [1.8, -0.2, 0.2], rot: [0.8, 0.3, 0.5], scale: 0.11, color: '#1d2139', roughness: 0.75, metalness: 0.25 },
  { pos: [-1.4, -0.55, -0.3], rot: [0.2, 0.5, 0.7], scale: 0.09, color: '#16192c', roughness: 0.8, metalness: 0.2 },
  { pos: [1.1, -0.7, 0.25], rot: [1.1, 0.2, 0.4], scale: 0.08, color: '#16192c', roughness: 0.8, metalness: 0.2 },
  { pos: [0.2, 0.7, -0.6], rot: [0.5, 0.9, 0.1], scale: 0.07, color: '#1e223a', roughness: 0.78, metalness: 0.25 },
];

export default function AsteroidObject({ deviceTier = 'high', seed = 5678, position = [0, 0.75, 0] }) {
  const groupRef = useRef();
  const { size } = useThree();
  const isMobile = size.width < 768;

  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';
  const segments = isLow ? 14 : isMed ? 20 : 28;

  const mainRockGeom = useMemo(() => {
    return createAsteroidGeometry(seed, 1.65, 1.1, 0.75, segments, 0.55);
  }, [seed, segments]);

  const subRockGeom = useMemo(() => {
    if (isLow) return null;
    return createAsteroidGeometry(seed + 100, 1.15, 0.6, 0.5, isMed ? 12 : 18, 0.5);
  }, [seed, isLow, isMed]);

  const debrisGeom = useMemo(() => (isLow ? null : getSharedDodecahedronGeometry()), [isLow]);

  useEffect(() => {
    return () => {
      mainRockGeom.dispose();
      if (subRockGeom) subRockGeom.dispose();
    };
  }, [mainRockGeom, subRockGeom]);

  const targetScale = isMobile ? 1.15 : 1.45;
  const targetPosY = isMobile ? (position[1] + 0.2) : position[1];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.033);
    const time = state.clock.elapsedTime % WRAP_PERIOD;
    if (groupRef.current) {
      const bob = Math.sin(time * 1.4) * 0.08;
      const targetX = position[0] + sharedMouse.x * 0.2;
      const targetY = targetPosY + bob - sharedMouse.y * 0.15;
      groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, targetX, 6, dt);
      groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 6, dt);
      groupRef.current.position.z = position[2] || 0;

      groupRef.current.rotation.y = (groupRef.current.rotation.y + dt * 0.28) % WRAP_PERIOD;
      const targetRotX = Math.sin(time * 0.45) * 0.12 + sharedMouse.y * 0.1;
      const targetRotZ = Math.cos(time * 0.35) * 0.08 - sharedMouse.x * 0.08;
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetRotX, 6, dt);
      groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, targetRotZ, 6, dt);
    }
  });

  return (
    <group ref={groupRef} position={[position[0], targetPosY, position[2] || 0]} scale={targetScale}>
      <ambientLight intensity={0.65} />
      <directionalLight position={[3, 5, 4]} intensity={1.5} color="#ffffff" />
      <pointLight position={[-2.2, 1.2, 2.0]} intensity={4.2} color="#ffb800" distance={10} />
      <pointLight position={[2.2, -1.2, 1.5]} intensity={3.0} color="#ff6b00" distance={9} />
      <pointLight position={[0, 0.5, -2.0]} intensity={2.5} color="#ff9900" distance={8} />

      <GlowDisc
        color="#ffb800"
        radius={2.7}
        opacity={0.25}
        segments={isLow ? 20 : 28}
        position={[0, 0, -0.45]}
      />

      <mesh geometry={mainRockGeom}>
        <meshStandardMaterial
          color="#1b1e33"
          roughness={0.72}
          metalness={0.28}
          flatShading={true}
        />
      </mesh>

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

      {debrisGeom &&
        DEBRIS_SPECS.map((d, i) => (
          <mesh
            key={i}
            geometry={debrisGeom}
            position={d.pos}
            rotation={d.rot}
            scale={d.scale}
          >
            <meshStandardMaterial
              color={d.color}
              roughness={d.roughness}
              metalness={d.metalness}
              flatShading={true}
            />
          </mesh>
        ))}
    </group>
  );
}
