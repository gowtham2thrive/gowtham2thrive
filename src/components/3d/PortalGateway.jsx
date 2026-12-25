import { useRef, useCallback, useEffect, useLayoutEffect, useMemo, useState, memo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import useStore, { sharedMouse } from '../../store/useStore';
import FloatingObject from './FloatingObject';
import GlowDisc from './GlowDisc';
import {
  createAsteroidGeometry,
  getPortalLayout,
  getSharedDodecahedronGeometry,
  getVortexNoiseTexture,
  mergePartGeometries,
} from './sceneUtils';

const prefetchPortfolio = (role) => {
  if (role === 'student') {
    void import('../pages/StudentPortfolio');
  } else if (role === 'entrepreneur') {
    void import('../pages/EntrepreneurPortfolio');
  }
};

/* ── Ken Perlin's Smootherstep ── */
function smootherStep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

const HOVER_SPEED_BOOST = 0.85 / 0.42;

/* ═══════════════════════════════════════════════════════════
   ██  PREMIUM COSMIC VORTEX SHADER (Medium/High)
   ═══════════════════════════════════════════════════════════ */
const PortalVortexShaderFull = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform sampler2D uNoiseMap;
    uniform vec3 uColorCore;
    uniform vec3 uColorInner;
    uniform vec3 uColorMid;
    uniform vec3 uColorOuter;
    uniform float uSpeed;
    uniform float uIntensity;
    uniform float uExpansion;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5, 0.5);
      vec2 p = vUv - center;
      float r = length(p);

      float t = mod(uTime, 628.31853);
      float rNorm = r * 2.0;
      float theta = atan(p.y, p.x);
      float spd = uSpeed;

      // Single hardware texture lookup replaces 8 procedural hash evaluations and eliminates polar seam
      float noiseSample = texture2D(
        uNoiseMap,
        vec2(
          theta * 0.15915494 + sin(t * 0.5 * spd) * 0.029,
          r * 0.916 + cos(t * 0.5 * spd) * 0.058
        )
      ).r;
      float thetaDistorted = theta + noiseSample * 0.32;

      float logR1 = log(r + 0.018);
      float logR2 = log(r + 0.035);
      float logR3 = log(r + 0.06);

      float spiral1 = thetaDistorted * 2.5 + 4.6 * logR1 - t * (1.1 * spd);
      float spiral2 = -thetaDistorted * 3.5 + 3.2 * logR2 + t * (0.80 * spd);
      float spiral3 = thetaDistorted * 5.0 + 2.0 * logR3 - t * (1.20 * spd);

      float wave1 = sin(spiral1 * 4.5) * 0.5 + 0.5;
      float wave2 = cos(spiral2 * 3.5) * 0.5 + 0.5;
      float wave3 = sin(spiral3 * 2.5) * 0.5 + 0.5;

      float armRaw = max(wave1 * 0.52 + wave2 * 0.30 + wave3 * 0.18, 0.0001);
      float arms = pow(armRaw, 1.75);

      float ripple = sin(r * 36.0 - t * (4.2 * spd)) * 0.5 + 0.5;
      float ripple2 = sin(r * 20.0 + t * (2.6 * spd)) * 0.5 + 0.5;
      float energy = arms * 0.72 + ripple * 0.18 + ripple2 * 0.10;

      float armFade = smoothstep(1.0, 0.52, rNorm);
      energy *= armFade;

      float pulse = sin(theta * 3.0 + r * 7.5 - t * 3.2 * spd) * 0.15 + 0.85;
      energy *= pulse;

      float voidEye = smoothstep(0.052, 0.012, r);
      float photonRing = smoothstep(0.03, 0.065, r) * smoothstep(0.12, 0.065, r);
      float photonBrightness = photonRing * (1.6 + sin(t * 5.5 * spd) * 0.3);
      float innerGlow = smoothstep(0.24, 0.035, r);

      float accretion = smoothstep(0.32, 0.44, r) * smoothstep(0.5, 0.44, r);
      float accretionEnergy = accretion * (0.7 + arms * 0.55);

      float edgeRaw = max(smoothstep(1.0, 0.52, rNorm), 0.0001);
      float edgeFade = pow(edgeRaw, 1.45);
      float outerGlow = smoothstep(1.0, 0.68, rNorm) * 0.16;
      float alpha = edgeFade * (0.84 + 0.16 * energy) + outerGlow;
      alpha *= smoothstep(0.5, 0.485, r);

      vec3 col = uColorOuter;
      col = mix(col, uColorMid, smoothstep(0.48, 0.25, r));
      col = mix(col, uColorInner, smoothstep(0.30, 0.08, r));

      col += uColorCore * (photonBrightness * 2.2 + innerGlow * 0.58);
      col = mix(col, uColorCore * 1.2, accretionEnergy * 0.5);
      col += uColorInner * energy * 0.55;

      col = mix(col, vec3(0.0, 0.0, 0.02), voidEye * 0.94);

      col *= (uIntensity + uExpansion * 3.5);
      alpha = clamp(alpha * (1.0 + uExpansion * 0.9), 0.0, 1.0);

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

/* ── Streamlined High-Performance Vortex Shader for Low-Tier Devices ── */
const PortalVortexShaderLow = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uColorCore;
    uniform vec3 uColorInner;
    uniform vec3 uColorMid;
    uniform vec3 uColorOuter;
    uniform float uSpeed;
    uniform float uIntensity;
    uniform float uExpansion;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5, 0.5);
      vec2 p = vUv - center;
      float r = length(p);

      float t = mod(uTime, 628.31853);
      float rNorm = r * 2.0;
      float theta = atan(p.y, p.x);
      float spd = uSpeed;

      float spiral1 = theta * 2.5 + 4.8 * log(r + 0.016) - t * (1.1 * spd);
      float spiral2 = -theta * 3.5 + 3.3 * log(r + 0.035) + t * (0.80 * spd);

      float wave1 = sin(spiral1 * 4.5) * 0.5 + 0.5;
      float wave2 = cos(spiral2 * 3.5) * 0.5 + 0.5;
      float energyRaw = max(wave1 * 0.6 + wave2 * 0.4, 0.0001);
      float energy = pow(energyRaw, 1.6);

      float innerGlow = smoothstep(0.24, 0.04, r);
      float voidEye = smoothstep(0.052, 0.012, r);

      energy *= smoothstep(1.0, 0.52, rNorm);
      float edgeRaw = max(smoothstep(1.0, 0.52, rNorm), 0.0);
      float edgeFade = edgeRaw * sqrt(max(edgeRaw, 0.0001));
      float outerGlow = smoothstep(1.0, 0.68, rNorm) * 0.15;
      float alpha = edgeFade * (0.84 + 0.16 * energy) + outerGlow;
      alpha *= smoothstep(0.5, 0.485, r);

      vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.48, 0.22, r));
      col = mix(col, uColorInner, smoothstep(0.26, 0.07, r));
      col += uColorCore * innerGlow * 0.75;
      col += uColorInner * energy * 0.45;
      col = mix(col, vec3(0.0, 0.0, 0.02), voidEye * 0.90);

      col *= (uIntensity + uExpansion * 3.5);
      alpha = clamp(alpha * (1.0 + uExpansion * 0.9), 0.0, 1.0);

      gl_FragColor = vec4(col, alpha);
    }
  `,
};

function PortalVortex({ colorCore, colorInner, colorMid, colorOuter, matRef, deviceTier }) {
  const isLow = deviceTier === 'low';
  const segments = isLow ? 24 : deviceTier === 'medium' ? 40 : 48;
  const shaderSource = isLow ? PortalVortexShaderLow : PortalVortexShaderFull;

  const geometry = useMemo(() => new THREE.CircleGeometry(1.85, segments), [segments]);

  // Only recompile ShaderMaterial when switching between Low and Full shaders (not medium <-> high)
  const material = useMemo(() => {
    const uniforms = {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(colorCore) },
      uColorInner: { value: new THREE.Color(colorInner) },
      uColorMid: { value: new THREE.Color(colorMid) },
      uColorOuter: { value: new THREE.Color(colorOuter) },
      uSpeed: { value: 1.0 },
      uIntensity: { value: 1.0 },
      uExpansion: { value: 0.0 },
    };
    if (!isLow) {
      uniforms.uNoiseMap = { value: getVortexNoiseTexture() };
    }
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shaderSource.vertexShader,
      fragmentShader: shaderSource.fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorCore, colorInner, colorMid, colorOuter, isLow]);

  useEffect(() => {
    if (matRef) {
      matRef.current = material;
    }
  }, [material, matRef]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh position={[0, 0, -0.04]} geometry={geometry}>
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/* ═══════════════════════════════════════════════════════════
   ██  PREMIUM MULTI-TIER GATEWAY RINGS
   ═══════════════════════════════════════════════════════════ */
function InstancedSparks({ count, role, hoveredRef, transitionRef }) {
  const meshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const sparkData = useMemo(() => {
    if (count <= 0) return [];
    const data = [];
    let s = 123;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      data.push({
        angle: (i / count) * Math.PI * 2,
        speed: 0.7 + rnd() * 0.9,
        radius: 1.48 + (rnd() - 0.5) * 0.15,
        baseScale: 0.024 + rnd() * 0.016,
      });
    }
    return data;
  }, [count]);

  const anglesRef = useRef([]);

  useLayoutEffect(() => {
    anglesRef.current = sparkData.map((d) => d.angle);
    if (!meshRef.current || sparkData.length === 0) return;
    for (let i = 0; i < sparkData.length; i++) {
      const item = sparkData[i];
      dummy.position.set(Math.cos(item.angle) * item.radius, Math.sin(item.angle) * item.radius, 0.02);
      dummy.scale.setScalar(item.baseScale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [sparkData, dummy]);

  useFrame((state, delta) => {
    if (!meshRef.current || sparkData.length === 0) return;
    const dt = Math.min(delta, 0.033);
    const time = state.clock.elapsedTime % 628.31853;
    const hovered = hoveredRef.current === role;
    const isWarping = transitionRef.current.active && transitionRef.current.role === role;
    const speedMultiplier = isWarping ? 5.0 : hovered ? 2.5 : 1.0;

    for (let i = 0; i < sparkData.length; i++) {
      const item = sparkData[i];
      const prevAngle = anglesRef.current[i] ?? item.angle;
      anglesRef.current[i] = (prevAngle + dt * item.speed * speedMultiplier) % (Math.PI * 2);
      const curAngle = anglesRef.current[i];
      const pulse = Math.sin(time * 5.0 + i * 1.7) * 0.35 + 0.9;

      dummy.position.set(Math.cos(curAngle) * item.radius, Math.sin(curAngle) * item.radius, 0.02);
      dummy.scale.setScalar(item.baseScale * pulse);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (count <= 0) return null;

  return (
    <instancedMesh key={count} ref={meshRef} args={[null, null, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial
        color="#ffffff"
        transparent
        opacity={0.95}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

function MultiTierPortalRing({ role, color, glowColor, hoveredRef, transitionRef, deviceTier }) {
  const mainRingRef = useRef();
  const innerGlowRingRef = useRef();
  const gyroRingRef = useRef();
  const outerRippleRef = useRef();
  const glowMatRef = useRef();
  const pointLightRef = useRef();

  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';
  const sparkCount = isLow ? 6 : isMed ? 10 : 16;

  const innerTorusGeom = useMemo(() => new THREE.TorusGeometry(1.50, 0.018, 10, isLow ? 32 : 56), [isLow]);
  const mainTorusGeom = useMemo(() => new THREE.TorusGeometry(1.78, 0.018, 12, isLow ? 32 : 56), [isLow]);
  const gyroTorusGeom = useMemo(() => (!isLow ? new THREE.TorusGeometry(2.08, 0.016, 12, isMed ? 36 : 56) : null), [isLow, isMed]);
  const outerTorusGeom = useMemo(() => (!isLow && !isMed ? new THREE.TorusGeometry(2.14, 0.008, 10, 56) : null), [isLow, isMed]);

  useEffect(() => {
    return () => {
      innerTorusGeom.dispose();
      mainTorusGeom.dispose();
      if (gyroTorusGeom) gyroTorusGeom.dispose();
      if (outerTorusGeom) outerTorusGeom.dispose();
    };
  }, [innerTorusGeom, mainTorusGeom, gyroTorusGeom, outerTorusGeom]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.033);
    const time = state.clock.elapsedTime % 628.31853;
    const hovered = hoveredRef.current === role;
    const isWarping = transitionRef.current.active && transitionRef.current.role === role;

    if (glowMatRef.current?.uniforms?.uOpacity) {
      glowMatRef.current.uniforms.uOpacity.value = THREE.MathUtils.damp(
        glowMatRef.current.uniforms.uOpacity.value,
        hovered ? 0.28 : 0.14,
        6,
        dt
      );
    }

    if (pointLightRef.current) {
      pointLightRef.current.intensity = THREE.MathUtils.damp(
        pointLightRef.current.intensity,
        isWarping ? 25 : hovered ? 12 : 5,
        6,
        dt
      );
    }

    if (mainRingRef.current) {
      mainRingRef.current.rotation.z =
        (mainRingRef.current.rotation.z + dt * (isWarping ? 3.2 : hovered ? 0.75 : 0.3)) %
        (Math.PI * 200);
      const targetScale = isWarping ? 1.15 : hovered ? 1.06 : 1.0;
      mainRingRef.current.scale.x = THREE.MathUtils.damp(mainRingRef.current.scale.x, targetScale, 6, dt);
      mainRingRef.current.scale.y = mainRingRef.current.scale.x;
      mainRingRef.current.scale.z = mainRingRef.current.scale.x;

      const mat = mainRingRef.current.material;
      if (mat) {
        const basePulse = Math.sin(time * 2.8) * 0.3 + 0.7;
        mat.emissiveIntensity = THREE.MathUtils.damp(
          mat.emissiveIntensity,
          isWarping ? 8.0 : hovered ? 4.5 * basePulse + 1.5 : 2.2 * basePulse + 0.5,
          5,
          dt
        );
      }
    }

    if (innerGlowRingRef.current) {
      innerGlowRingRef.current.rotation.z =
        (innerGlowRingRef.current.rotation.z - dt * (isWarping ? 4.0 : hovered ? 1.2 : 0.6)) %
        (Math.PI * 200);
      const glowPulse = Math.sin(time * 3.5) * 0.15 + 1.0;
      const mat = innerGlowRingRef.current.material;
      if (mat) {
        mat.opacity = THREE.MathUtils.damp(mat.opacity, hovered ? 0.6 * glowPulse : 0.3 * glowPulse, 5, dt);
      }
    }

    if (!isLow && gyroRingRef.current) {
      gyroRingRef.current.rotation.z =
        (gyroRingRef.current.rotation.z - dt * (isWarping ? 2.6 : hovered ? 0.6 : 0.2)) %
        (Math.PI * 200);
      const gyroScale = isWarping ? 1.2 : hovered ? 1.05 : 1.0;
      gyroRingRef.current.scale.x = THREE.MathUtils.damp(gyroRingRef.current.scale.x, gyroScale, 6, dt);
      gyroRingRef.current.scale.y = gyroRingRef.current.scale.x;
      gyroRingRef.current.scale.z = gyroRingRef.current.scale.x;
    }

    if (!isLow && !isMed && outerRippleRef.current) {
      outerRippleRef.current.rotation.z = (outerRippleRef.current.rotation.z + dt * 0.15) % (Math.PI * 200);
      const breath = Math.sin(time * 2.0) * 0.04 + (hovered ? 1.08 : 1.02);
      outerRippleRef.current.scale.x = THREE.MathUtils.damp(outerRippleRef.current.scale.x, breath, 5, dt);
      outerRippleRef.current.scale.y = outerRippleRef.current.scale.x;
      outerRippleRef.current.scale.z = outerRippleRef.current.scale.x;
    }
  });

  return (
    <group>
      <GlowDisc
        color={glowColor}
        radius={isLow ? 2.2 : 3.2}
        opacity={0.14}
        segments={isLow ? 20 : isMed ? 28 : 36}
        position={[0, 0, -0.12]}
        matRef={glowMatRef}
      />

      <mesh ref={innerGlowRingRef} geometry={innerTorusGeom}>
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.35}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <mesh ref={mainRingRef} geometry={mainTorusGeom}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2.0}
          metalness={0.9}
          roughness={0.1}
          toneMapped={false}
        />
      </mesh>

      {!isLow && gyroTorusGeom && (
        <group ref={gyroRingRef}>
          <mesh geometry={gyroTorusGeom}>
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={1.6}
              metalness={0.88}
              roughness={0.15}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {!isLow && !isMed && outerTorusGeom && (
        <mesh ref={outerRippleRef} geometry={outerTorusGeom}>
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.25}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      <InstancedSparks
        count={sparkCount}
        role={role}
        hoveredRef={hoveredRef}
        transitionRef={transitionRef}
      />

      <pointLight
        ref={pointLightRef}
        color={color}
        intensity={5}
        distance={7.5}
        decay={2}
        position={[0, 0, 0.45]}
      />
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════
   ██  HYPERSPACE WARP STREAKS (100% GPU-Accelerated Shader)
   ═══════════════════════════════════════════════════════════ */
const WarpStreaksShader = {
  vertexShader: `
    uniform float uTime;
    uniform float uSpeedMultiplier;
    attribute float aSpeed;
    attribute vec2 aPolar;
    attribute float aOffsetZ;
    varying float vAlpha;

    void main() {
      float span = 26.0;
      float z = mod(aOffsetZ + uTime * aSpeed * uSpeedMultiplier + 16.0, span) - 16.0;

      vec3 pos = vec3(cos(aPolar.y) * aPolar.x, sin(aPolar.y) * aPolar.x, z);
      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      if (-mvPosition.z <= 0.1) {
        gl_PointSize = 0.0;
        gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
        vAlpha = 0.0;
        return;
      }
      gl_Position = projectionMatrix * mvPosition;

      gl_PointSize = clamp(260.0 / -mvPosition.z, 2.0, 36.0);
      float depthFade = smoothstep(-16.0, -10.0, z) * smoothstep(9.5, 4.0, z);
      vAlpha = depthFade;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    varying float vAlpha;

    void main() {
      vec2 coord = gl_PointCoord - vec2(0.5);
      float r = length(coord) * 2.0;
      if (r > 1.0) discard;
      float falloff = pow(max(1.0 - r, 0.0001), 1.6);
      gl_FragColor = vec4(uColor, falloff * vAlpha * 0.92);
    }
  `,
};

function WarpStreaks({ groupRef, color, deviceTier, isActive = false }) {
  const streakCount = deviceTier === 'low' ? 40 : deviceTier === 'medium' ? 100 : 200;
  const matRef = useRef();

  const geometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const polar = new Float32Array(streakCount * 2);
    const speeds = new Float32Array(streakCount);
    const offsetsZ = new Float32Array(streakCount);
    const positions = new Float32Array(streakCount * 3);

    let seed = 42;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < streakCount; i++) {
      const angle = rnd() * Math.PI * 2;
      const radius = 0.4 + rnd() * 4.5;
      polar[i * 2] = radius;
      polar[i * 2 + 1] = angle;
      speeds[i] = 22.0 + rnd() * 28.0;
      offsetsZ[i] = (rnd() - 0.5) * 26.0;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aPolar', new THREE.BufferAttribute(polar, 2));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aOffsetZ', new THREE.BufferAttribute(offsetsZ, 1));
    return geom;
  }, [streakCount]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpeedMultiplier: { value: 1.0 },
        uColor: { value: new THREE.Color(color || '#00f0ff') },
      },
      vertexShader: WarpStreaksShader.vertexShader,
      fragmentShader: WarpStreaksShader.fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (matRef.current?.uniforms?.uColor) {
      matRef.current.uniforms.uColor.value.set(color || '#00f0ff');
    }
  }, [color]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, delta) => {
    if (!groupRef.current || !groupRef.current.visible) return;
    const dt = Math.min(delta, 0.033);
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += dt;
    }
  });

  return (
    <group ref={groupRef} visible={isActive}>
      <points geometry={geometry}>
        <primitive object={material} ref={matRef} attach="material" />
      </points>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════
   ██  STUDENT ORBITING OBJECTS (Merged Static Geometries)
   ═══════════════════════════════════════════════════════════ */
const StudentObjects = memo(function StudentObjects({ hoveredRef, deviceTier }) {
  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';

  const bracketsGeom = useMemo(
    () =>
      mergePartGeometries([
        { geometry: new THREE.BoxGeometry(0.08, 0.45, 0.08), position: [-0.42, 0.18, 0], rotation: [0, 0, Math.PI / 4] },
        { geometry: new THREE.BoxGeometry(0.08, 0.45, 0.08), position: [-0.42, -0.18, 0], rotation: [0, 0, -Math.PI / 4] },
        { geometry: new THREE.BoxGeometry(0.08, 0.45, 0.08), position: [0.42, 0.18, 0], rotation: [0, 0, -Math.PI / 4] },
        { geometry: new THREE.BoxGeometry(0.08, 0.45, 0.08), position: [0.42, -0.18, 0], rotation: [0, 0, Math.PI / 4] },
      ]),
    []
  );

  const atomRingsGeom = useMemo(() => {
    if (isLow) return null;
    const segs = isMed ? 24 : 36;
    return mergePartGeometries([
      { geometry: new THREE.TorusGeometry(0.7, 0.025, 6, segs), rotation: [0.4, 0, 0] },
      { geometry: new THREE.TorusGeometry(0.7, 0.025, 6, segs), rotation: [0.4, 0, Math.PI / 3] },
      { geometry: new THREE.TorusGeometry(0.7, 0.025, 6, segs), rotation: [0.4, 0, -Math.PI / 3] },
    ]);
  }, [isLow, isMed]);

  const atomElectronsGeom = useMemo(() => {
    if (isLow) return null;
    return mergePartGeometries([
      { geometry: new THREE.SphereGeometry(0.06, 8, 8), position: [0.7, 0, 0] },
      { geometry: new THREE.SphereGeometry(0.06, 8, 8), position: [-0.35, 0.6, 0.1] },
      { geometry: new THREE.SphereGeometry(0.06, 8, 8), position: [-0.35, -0.6, -0.1] },
    ]);
  }, [isLow]);

  useEffect(() => {
    return () => {
      bracketsGeom.dispose();
    };
  }, [bracketsGeom]);

  useEffect(() => {
    return () => {
      if (atomRingsGeom) atomRingsGeom.dispose();
    };
  }, [atomRingsGeom]);

  useEffect(() => {
    return () => {
      if (atomElectronsGeom) atomElectronsGeom.dispose();
    };
  }, [atomElectronsGeom]);

  return (
    <group position={[0, 0, 0.2]}>
      {/* Graduation Cap */}
      <FloatingObject orbitRadius={2.4} orbitSpeed={0.42} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="student" delay={0} scale={0.42}>
        <group rotation={[0.08, 0, 0]}>
          <mesh position={[0, 0.08, 0]} rotation={[0, Math.PI / 4, 0]}>
            <boxGeometry args={[1.2, 0.05, 1.2]} />
            <meshStandardMaterial color="#00f0ff" emissive="#00aaff" emissiveIntensity={0.65} metalness={0.5} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.38, 0.3, 0.32, isLow ? 10 : isMed ? 14 : 20]} />
            <meshStandardMaterial color="#0055bb" emissive="#003388" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.04, isLow ? 6 : 12]} />
            <meshStandardMaterial color="#ffffff" emissive="#00f0ff" emissiveIntensity={1.3} />
          </mesh>
          <mesh position={[0.26, 0.1, 0.15]} rotation={[0, 0, -0.1]}>
            <boxGeometry args={[0.5, 0.02, 0.03]} />
            <meshStandardMaterial color="#00ffff" emissive="#00f0ff" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0.52, -0.05, 0.15]}>
            <cylinderGeometry args={[0.03, 0.06, 0.28, isLow ? 6 : 10]} />
            <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.5} />
          </mesh>
        </group>
      </FloatingObject>

      {/* Code Brackets </> (merged 4-to-1 draw call) */}
      <FloatingObject orbitRadius={2.65} orbitSpeed={0.42 * 0.75} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="student" delay={0.25} scale={0.36}>
        <group>
          <mesh geometry={bracketsGeom}>
            <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0, 0, 0]} rotation={[0, 0, -Math.PI / 7]}>
            <boxGeometry args={[0.08, 0.95, 0.08]} />
            <meshStandardMaterial color="#00aaff" emissive="#0088ff" emissiveIntensity={1.0} />
          </mesh>
        </group>
      </FloatingObject>

      {/* Atom symbol (Medium and High tiers, merged rings & electrons) */}
      {!isLow && atomRingsGeom && atomElectronsGeom && (
        <FloatingObject orbitRadius={2.3} orbitSpeed={0.42 * 1.15} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="student" delay={0.5} scale={0.32}>
          <group>
            <mesh>
              <sphereGeometry args={[0.22, isMed ? 12 : 18, isMed ? 12 : 18]} />
              <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={1.8} />
            </mesh>
            <mesh geometry={atomRingsGeom}>
              <meshStandardMaterial color="#0088ff" emissive="#0088ff" emissiveIntensity={0.8} />
            </mesh>
            <mesh geometry={atomElectronsGeom}>
              <meshStandardMaterial color="#ffffff" emissive="#00f0ff" emissiveIntensity={2.0} />
            </mesh>
          </group>
        </FloatingObject>
      )}

      {/* Book (Medium and High tiers) */}
      {!isLow && (
        <FloatingObject orbitRadius={2.55} orbitSpeed={0.42 * 0.85} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="student" delay={0.75} scale={0.36}>
          <group rotation={[0.22, 0.3, 0]}>
            <mesh position={[0.02, 0, 0.06]}>
              <boxGeometry args={[0.76, 1, 0.04]} />
              <meshStandardMaterial color="#00d4ff" emissive="#0088ff" emissiveIntensity={0.55} />
            </mesh>
            <mesh position={[0.02, 0, -0.06]}>
              <boxGeometry args={[0.76, 1, 0.04]} />
              <meshStandardMaterial color="#0066cc" emissive="#0044aa" emissiveIntensity={0.45} />
            </mesh>
            <mesh position={[0.04, 0, 0]}>
              <boxGeometry args={[0.7, 0.94, 0.08]} />
              <meshStandardMaterial color="#eef8ff" emissive="#aaddff" emissiveIntensity={0.2} roughness={0.8} />
            </mesh>
            <mesh position={[-0.38, 0, 0]}>
              <boxGeometry args={[0.06, 1.02, 0.16]} />
              <meshStandardMaterial color="#003388" emissive="#002266" emissiveIntensity={0.65} />
            </mesh>
            <mesh position={[0.1, -0.52, 0]}>
              <boxGeometry args={[0.08, 0.22, 0.01]} />
              <meshStandardMaterial color="#00ffff" emissive="#00f0ff" emissiveIntensity={1.3} />
            </mesh>
          </group>
        </FloatingObject>
      )}
    </group>
  );
});

const EntrepreneurObjects = memo(function EntrepreneurObjects({ hoveredRef, deviceTier }) {
  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';

  const rocketFinsGeom = useMemo(() => {
    const parts = [
      { geometry: new THREE.BoxGeometry(0.16, 0.32, 0.03), position: [0.25, -0.22, 0], rotation: [0, 0, -0.2] },
      { geometry: new THREE.BoxGeometry(0.16, 0.32, 0.03), position: [-0.25, -0.22, 0], rotation: [0, 0, 0.2] },
    ];
    if (!isLow && !isMed) {
      parts.push(
        { geometry: new THREE.BoxGeometry(0.03, 0.32, 0.16), position: [0, -0.22, 0.25], rotation: [0.2, 0, 0] },
        { geometry: new THREE.BoxGeometry(0.03, 0.32, 0.16), position: [0, -0.22, -0.25], rotation: [-0.2, 0, 0] }
      );
    }
    return mergePartGeometries(parts);
  }, [isLow, isMed]);

  const bulbThreadsGeom = useMemo(() => {
    if (isLow || isMed) return null;
    return mergePartGeometries([
      { geometry: new THREE.TorusGeometry(0.152, 0.015, 6, 18), position: [0, -0.2, 0] },
      { geometry: new THREE.TorusGeometry(0.152, 0.015, 6, 18), position: [0, -0.26, 0] },
    ]);
  }, [isLow, isMed]);

  useEffect(() => {
    return () => {
      rocketFinsGeom.dispose();
    };
  }, [rocketFinsGeom]);

  useEffect(() => {
    return () => {
      if (bulbThreadsGeom) bulbThreadsGeom.dispose();
    };
  }, [bulbThreadsGeom]);

  return (
    <group position={[0, 0, 0.2]}>
      {/* Rocket */}
      <FloatingObject orbitRadius={2.4} orbitSpeed={0.42} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="entrepreneur" delay={0} scale={0.36}>
        <group rotation={[0, 0, Math.PI / 10]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 0.72, isLow ? 10 : isMed ? 14 : 20]} />
            <meshStandardMaterial color="#ff8800" emissive="#ff6600" emissiveIntensity={0.65} metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <coneGeometry args={[0.2, 0.44, isLow ? 10 : isMed ? 14 : 20]} />
            <meshStandardMaterial color="#ffb800" emissive="#ff8800" emissiveIntensity={0.85} metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.15, 0.22]}>
            <torusGeometry args={[0.07, 0.018, 6, isLow ? 8 : 16]} />
            <meshStandardMaterial color="#ffcc00" emissive="#ff9900" emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, 0.15, 0.21]}>
            <circleGeometry args={[0.065, isLow ? 8 : 16]} />
            <meshStandardMaterial color="#88ffff" emissive="#44ccff" emissiveIntensity={1.2} />
          </mesh>
          <mesh geometry={rocketFinsGeom}>
            <meshStandardMaterial color="#ff4400" emissive="#ff3300" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[0, -0.34, 0]}>
            <cylinderGeometry args={[0.12, 0.16, 0.1, isLow ? 8 : 14]} />
            <meshStandardMaterial color="#553311" emissive="#331100" emissiveIntensity={0.4} metalness={0.9} />
          </mesh>
          <mesh position={[0, -0.6, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.14, 0.44, isLow ? 8 : 14]} />
            <meshStandardMaterial color="#ff3300" emissive="#ff5500" emissiveIntensity={2.6} transparent opacity={0.88} />
          </mesh>
          <mesh position={[0, -0.52, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.07, 0.28, isLow ? 6 : 12]} />
            <meshStandardMaterial color="#ffff00" emissive="#ffea00" emissiveIntensity={3.2} />
          </mesh>
        </group>
      </FloatingObject>

      {/* Lightbulb */}
      <FloatingObject orbitRadius={2.65} orbitSpeed={0.42 * 0.75} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="entrepreneur" delay={0.25} scale={0.36}>
        <group>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.36, isLow ? 10 : isMed ? 14 : 18, isLow ? 10 : isMed ? 14 : 18]} />
            <meshStandardMaterial color="#ffdd00" emissive="#ffbb00" emissiveIntensity={1.4} transparent opacity={0.85} roughness={0.1} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.26, 0.15, 0.22, isLow ? 8 : 14]} />
            <meshStandardMaterial color="#ffcc00" emissive="#ff9900" emissiveIntensity={1.2} transparent opacity={0.8} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffff88" emissiveIntensity={3.0} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.16, isLow ? 8 : 14]} />
            <meshStandardMaterial color="#cca43b" metalness={0.9} roughness={0.2} />
          </mesh>
          {bulbThreadsGeom && (
            <mesh geometry={bulbThreadsGeom}>
              <meshStandardMaterial color="#eedd88" metalness={0.95} />
            </mesh>
          )}
          <mesh position={[0, -0.33, 0]}>
            <sphereGeometry args={[0.05, isLow ? 6 : 10, isLow ? 6 : 10]} />
            <meshStandardMaterial color="#222222" roughness={0.8} />
          </mesh>
        </group>
      </FloatingObject>

      {/* Growth Chart (Medium and High tiers) */}
      {!isLow && (
        <FloatingObject orbitRadius={2.3} orbitSpeed={0.42 * 1.15} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="entrepreneur" delay={0.5} scale={0.35}>
          <group>
            <mesh position={[0, -0.38, 0]}>
              <boxGeometry args={[1.1, 0.04, 0.14]} />
              <meshStandardMaterial color="#ff8800" emissive="#ff6600" emissiveIntensity={0.55} />
            </mesh>
            <mesh position={[-0.32, -0.2, 0]}>
              <boxGeometry args={[0.18, 0.36, 0.14]} />
              <meshStandardMaterial color="#ff7700" emissive="#ff5500" emissiveIntensity={0.65} />
            </mesh>
            <mesh position={[-0.02, -0.04, 0]}>
              <boxGeometry args={[0.18, 0.68, 0.14]} />
              <meshStandardMaterial color="#ffaa00" emissive="#ff8800" emissiveIntensity={0.75} />
            </mesh>
            <mesh position={[0.28, 0.14, 0]}>
              <boxGeometry args={[0.18, 1.04, 0.14]} />
              <meshStandardMaterial color="#ffcc00" emissive="#ffaa00" emissiveIntensity={0.95} />
            </mesh>
            <mesh position={[0.02, 0.22, 0.1]} rotation={[0, 0, -Math.PI / 4.5]}>
              <boxGeometry args={[0.05, 1.05, 0.05]} />
              <meshStandardMaterial color="#ffea00" emissive="#ffaa00" emissiveIntensity={1.25} />
            </mesh>
            <mesh position={[0.42, 0.62, 0.1]} rotation={[0, 0, -Math.PI / 4.5]}>
              <coneGeometry args={[0.12, 0.26, 12]} />
              <meshStandardMaterial color="#ffea00" emissive="#ffcc00" emissiveIntensity={1.9} />
            </mesh>
          </group>
        </FloatingObject>
      )}

      {/* Diamond / Gem (Medium and High tiers) */}
      {!isLow && (
        <FloatingObject orbitRadius={2.55} orbitSpeed={0.42 * 0.85} hoverBoost={HOVER_SPEED_BOOST} hoveredRef={hoveredRef} role="entrepreneur" delay={0.75} scale={0.34}>
          <group rotation={[0.2, 0, 0]}>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.24, 0.44, 0.2, 8]} />
              <meshStandardMaterial color="#ffb800" emissive="#ff8800" emissiveIntensity={0.95} metalness={0.95} roughness={0.1} />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.45, 0.45, 0.04, 8]} />
              <meshStandardMaterial color="#ffcc00" emissive="#ffaa00" emissiveIntensity={1.15} metalness={0.98} roughness={0.1} />
            </mesh>
            <mesh position={[0, -0.22, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.44, 0.44, 8]} />
              <meshStandardMaterial color="#ff9900" emissive="#ff6600" emissiveIntensity={0.85} metalness={0.95} roughness={0.12} />
            </mesh>
          </group>
        </FloatingObject>
      )}
    </group>
  );
});

/* ═══════════════════════════════════════════════════════════
   ██  PROCEDURAL 3D FLOATING ASTEROID PEDESTAL
   ═══════════════════════════════════════════════════════════ */
const PEDESTAL_DEBRIS = [
  { pos: [-1.7, -0.05, 0.1], rot: [0.4, 0.8, 0.3], scale: 0.1, color: '#141628' },
  { pos: [1.65, -0.15, 0.1], rot: [0.8, 0.3, 0.5], scale: 0.085, color: '#141628' },
  { pos: [-1.3, -0.45, -0.2], rot: [0.2, 0.5, 0.7], scale: 0.07, color: '#0e1020' },
  { pos: [0.9, -0.55, 0.1], rot: [1.1, 0.2, 0.4], scale: 0.06, color: '#121426' },
];

const AsteroidPedestal = memo(function AsteroidPedestal({ deviceTier, seed = 42 }) {
  const groupRef = useRef();
  const isLow = deviceTier === 'low';
  const isMed = deviceTier === 'medium';
  const segments = isLow ? 12 : isMed ? 18 : 26;

  const mainRockGeom = useMemo(() => {
    return createAsteroidGeometry(seed, 1.65, 1.1, 0.7, segments);
  }, [seed, segments]);

  const subRockGeom = useMemo(() => {
    if (isLow) return null;
    return createAsteroidGeometry(seed + 100, 1.1, 0.55, 0.45, isMed ? 12 : 18);
  }, [seed, isLow, isMed]);

  const debrisGeom = useMemo(() => (!isLow && !isMed ? getSharedDodecahedronGeometry() : null), [isLow, isMed]);

  useEffect(() => {
    return () => {
      mainRockGeom.dispose();
      if (subRockGeom) subRockGeom.dispose();
    };
  }, [mainRockGeom, subRockGeom]);

  useFrame((state) => {
    const time = state.clock.elapsedTime % 628.31853;
    if (groupRef.current) {
      const bob = Math.sin(time * 1.5 + (seed % 10)) * 0.035;
      groupRef.current.position.y = -1.62 + bob;
      groupRef.current.position.z = -0.85;
      groupRef.current.rotation.y = Math.sin(time * 0.4 + (seed % 10)) * 0.03;
    }
  });

  return (
    <group ref={groupRef} position={[0, -1.62, -0.85]}>
      <mesh geometry={mainRockGeom}>
        <meshStandardMaterial color="#101222" roughness={0.78} metalness={0.22} flatShading={true} />
      </mesh>

      {subRockGeom && (
        <mesh geometry={subRockGeom} position={[0, -0.42, 0]}>
          <meshStandardMaterial color="#0b0d18" roughness={0.88} metalness={0.18} flatShading={true} />
        </mesh>
      )}

      {debrisGeom &&
        PEDESTAL_DEBRIS.map((d, i) => (
          <mesh key={i} geometry={debrisGeom} position={d.pos} rotation={d.rot} scale={d.scale}>
            <meshStandardMaterial color={d.color} roughness={0.8} flatShading={true} />
          </mesh>
        ))}
    </group>
  );
});

/* ═══════════════════════════════════════════════════════════
   ██  UNIFIED PORTAL UNIT
   ═══════════════════════════════════════════════════════════ */
function PortalUnit({
  role,
  groupRef,
  textGroupRef,
  textMeshRef,
  vortexMatRef,
  hoveredRef,
  transitionRef,
  title,
  color,
  glowColor,
  colorMid,
  colorOuter,
  initialTextVisible = true,
  deviceTier,
  onClick,
  onPointerEnter,
  onPointerLeave,
  children,
}) {
  const hitGeom = useMemo(() => new THREE.CircleGeometry(2.0, 16), []);
  useEffect(() => () => hitGeom.dispose(), [hitGeom]);

  return (
    <group
      ref={groupRef}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <mesh position={[0, 0, 0]} geometry={hitGeom}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      <MultiTierPortalRing
        role={role}
        color={color}
        glowColor={glowColor}
        hoveredRef={hoveredRef}
        transitionRef={transitionRef}
        deviceTier={deviceTier}
      />

      <PortalVortex
        matRef={vortexMatRef}
        colorCore="#ffffff"
        colorInner={color}
        colorMid={colorMid}
        colorOuter={colorOuter}
        deviceTier={deviceTier}
      />

      {children}

      <AsteroidPedestal
        deviceTier={deviceTier}
        seed={role === 'student' ? 1234 : 5678}
      />

      <group ref={textGroupRef} visible={initialTextVisible} renderOrder={10}>
        <Text
          ref={textMeshRef}
          position={[0, -2.18, 0.35]}
          fontSize={0.36}
          color={color}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.022}
          outlineColor={color}
          outlineOpacity={0.35}
          letterSpacing={0.22}
          fillOpacity={0.95}
          toneMapped={false}
        >
          {title}
        </Text>
      </group>
    </group>
  );
}

/* ═══════════════════════════════════════════════════════════
   ██  MAIN PORTAL GATEWAY CONTROLLER
   ═══════════════════════════════════════════════════════════ */
export default function PortalGateway({ portalTriggerRef }) {
  const setSelectedRole = useStore((s) => s.setSelectedRole);
  const setTransitioning = useStore((s) => s.setTransitioning);
  const isTransitioning = useStore((s) => s.isTransitioning);
  const transitionRole = useStore((s) => s.transitionRole);
  const recentSwitchRole = useStore((s) => s.recentSwitchRole);
  const deviceTier = useStore((s) => s.deviceTier);
  const camera = useThree((s) => s.camera);
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);

  const [initialTextVisible] = useState(() => Boolean(recentSwitchRole));
  const hoveredPortalRef = useRef(null);
  const mainSceneGroupRef = useRef();
  const studentGroupRef = useRef();
  const entrepreneurGroupRef = useRef();
  const studentTextGroupRef = useRef();
  const entrepreneurTextGroupRef = useRef();
  const studentTextMeshRef = useRef();
  const entrepreneurTextMeshRef = useRef();
  const studentVortexMatRef = useRef();
  const entrepreneurVortexMatRef = useRef();
  const warpStreaksGroupRef = useRef();
  const arrivalDampRef = useRef(recentSwitchRole ? 0.0 : 1.0);

  const entranceRef = useRef({
    active: !recentSwitchRole,
    startTime: -1,
    duration: deviceTier === 'low' ? 1000 : 1400,
    studentDelay: 0,
    entrepreneurDelay: 180,
    textRevealed: Boolean(recentSwitchRole),
  });

  const transitionRef = useRef({
    active: false,
    role: null,
    startTime: 0,
    duration: 1150,
    targetPos: [0, 0, 0],
    startCamPos: new THREE.Vector3(0, 0, 8),
    startFov: 60,
  });

  const { portalScale, portalSpacing, portalY } = getPortalLayout(size, viewport);

  const studentPos = useMemo(() => [-portalSpacing, portalY, 0], [portalSpacing, portalY]);
  const entrepreneurPos = useMemo(() => [portalSpacing, portalY, 0], [portalSpacing, portalY]);

  const layoutRef = useRef({ portalScale, studentPos, entrepreneurPos });
  useLayoutEffect(() => {
    layoutRef.current = { portalScale, studentPos, entrepreneurPos };
  }, [portalScale, studentPos, entrepreneurPos]);

  // Apply initial transforms imperatively so React re-renders never overwrite active animations
  useLayoutEffect(() => {
    if (entranceRef.current.active) {
      if (studentGroupRef.current) {
        studentGroupRef.current.position.set(studentPos[0] - 5.0, studentPos[1] + 2.5, -14);
        studentGroupRef.current.scale.setScalar(0.001);
      }
      if (entrepreneurGroupRef.current) {
        entrepreneurGroupRef.current.position.set(entrepreneurPos[0] + 5.0, entrepreneurPos[1] + 2.5, -14);
        entrepreneurGroupRef.current.scale.setScalar(0.001);
      }
    } else {
      if (studentGroupRef.current) {
        studentGroupRef.current.position.set(studentPos[0], studentPos[1], studentPos[2]);
        studentGroupRef.current.scale.setScalar(portalScale);
      }
      if (entrepreneurGroupRef.current) {
        entrepreneurGroupRef.current.position.set(entrepreneurPos[0], entrepreneurPos[1], entrepreneurPos[2]);
        entrepreneurGroupRef.current.scale.setScalar(portalScale);
      }
    }
    // Only on initial mount; subsequent layout updates are smoothly applied in useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const transitionDuration = deviceTier === 'low' ? 950 : 1150;

  const handlePortalClick = useCallback(
    (role, forceBypassEntrance = false) => {
      if (transitionRef.current.active) return;

      const entrance = entranceRef.current;
      if (entrance.active && !forceBypassEntrance) {
        // Allow responsive clicks once portals have emerged into view (~450ms) instead of dropping clicks during the tail ease
        const elapsedSinceStart =
          entrance.startTime === -1 ? 0 : performance.now() - entrance.startTime;
        if (elapsedSinceStart < 450) return;
      }

      if (entrance.active) {
        entrance.active = false;
        entrance.textRevealed = true;
        if (studentGroupRef.current) {
          studentGroupRef.current.position.set(studentPos[0], studentPos[1], studentPos[2]);
          studentGroupRef.current.scale.setScalar(portalScale);
          studentGroupRef.current.rotation.z = 0;
        }
        if (entrepreneurGroupRef.current) {
          entrepreneurGroupRef.current.position.set(entrepreneurPos[0], entrepreneurPos[1], entrepreneurPos[2]);
          entrepreneurGroupRef.current.scale.setScalar(portalScale);
          entrepreneurGroupRef.current.rotation.z = 0;
        }
      }

      if (arrivalDampRef.current < 1.0) {
        arrivalDampRef.current = 1.0;
        if (mainSceneGroupRef.current) {
          mainSceneGroupRef.current.scale.set(1, 1, 1);
        }
      }

      document.body.style.cursor = 'default';
      prefetchPortfolio(role);

      const targetX = role === 'student' ? studentPos[0] : entrepreneurPos[0];
      const targetY = role === 'student' ? studentPos[1] : entrepreneurPos[1];

      transitionRef.current = {
        active: true,
        role,
        startTime: performance.now(),
        duration: transitionDuration,
        targetPos: [targetX, targetY, 0],
        startCamPos: camera.position.clone(),
        startFov: camera.fov,
      };

      if (warpStreaksGroupRef.current) {
        warpStreaksGroupRef.current.position.set(targetX, targetY, 0);
      }

      if (studentTextGroupRef.current) studentTextGroupRef.current.visible = false;
      if (entrepreneurTextGroupRef.current) entrepreneurTextGroupRef.current.visible = false;

      setTransitioning(true, role);
    },
    [camera, studentPos, entrepreneurPos, portalScale, setTransitioning, transitionDuration]
  );

  useEffect(() => {
    if (!portalTriggerRef) return;
    portalTriggerRef.current = (role) => handlePortalClick(role, true);
    return () => {
      portalTriggerRef.current = null;
    };
  }, [portalTriggerRef, handlePortalClick]);

  const handleStudentEnter = useCallback(() => {
    if (transitionRef.current.active) return;
    prefetchPortfolio('student');
    if (entranceRef.current.active) return;
    hoveredPortalRef.current = 'student';
    document.body.style.cursor = 'pointer';
  }, []);

  const handleEntrepreneurEnter = useCallback(() => {
    if (transitionRef.current.active) return;
    prefetchPortfolio('entrepreneur');
    if (entranceRef.current.active) return;
    hoveredPortalRef.current = 'entrepreneur';
    document.body.style.cursor = 'pointer';
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (transitionRef.current.active) return;
    hoveredPortalRef.current = null;
    document.body.style.cursor = 'default';
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default';
      if (transitionRef.current.active) {
        transitionRef.current.active = false;
        setTransitioning(false, null);
      }
    };
  }, [setTransitioning]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.033);
    const warping = transitionRef.current.active;
    const isLow = deviceTier === 'low';
    const hovered = hoveredPortalRef.current;

    const TIME_WRAP = 628.31853;
    if (studentVortexMatRef.current) {
      studentVortexMatRef.current.uniforms.uTime.value =
        (studentVortexMatRef.current.uniforms.uTime.value + dt) % TIME_WRAP;
    }
    if (entrepreneurVortexMatRef.current) {
      entrepreneurVortexMatRef.current.uniforms.uTime.value =
        (entrepreneurVortexMatRef.current.uniforms.uTime.value + dt) % TIME_WRAP;
    }

    const entrance = entranceRef.current;
    if (entrance.active) {
      if (entrance.startTime === -1) {
        entrance.startTime = performance.now();
        if (studentTextGroupRef.current) studentTextGroupRef.current.visible = false;
        if (entrepreneurTextGroupRef.current) entrepreneurTextGroupRef.current.visible = false;
      }

      const now = performance.now();
      const baseElapsed = now - entrance.startTime;

      const studentElapsed = Math.max(0, baseElapsed - entrance.studentDelay);
      const entrepreneurElapsed = Math.max(0, baseElapsed - entrance.entrepreneurDelay);
      const tStudent = Math.min(1.0, studentElapsed / entrance.duration);
      const tEntrepreneur = Math.min(1.0, entrepreneurElapsed / entrance.duration);

      const entranceEase = (t) => {
        const s = smootherStep(t);
        const elastic =
          s < 0.85 ? s / 0.85 : 1.0 + Math.sin(((s - 0.85) / 0.15) * Math.PI) * 0.06;
        return Math.min(elastic, 1.06);
      };

      const eStudent = entranceEase(tStudent);
      const eEntrepreneur = entranceEase(tEntrepreneur);

      if (studentGroupRef.current) {
        const clampedE = Math.min(eStudent, 1.0);
        studentGroupRef.current.position.x = THREE.MathUtils.lerp(studentPos[0] - 5.0, studentPos[0], clampedE);
        studentGroupRef.current.position.y = THREE.MathUtils.lerp(studentPos[1] + 2.5, studentPos[1], clampedE);
        studentGroupRef.current.position.z = THREE.MathUtils.lerp(-14, studentPos[2] || 0, clampedE);

        const s = portalScale * Math.min(eStudent, 1.0);
        const overshoot = eStudent > 1.0 ? eStudent : 1.0;
        const finalS = s * (tStudent < 1.0 ? overshoot : 1.0);
        studentGroupRef.current.scale.set(finalS, finalS, finalS);

        if (!isLow) {
          studentGroupRef.current.rotation.z = THREE.MathUtils.lerp(0.3, 0, smootherStep(tStudent));
        }
      }

      if (entrepreneurGroupRef.current) {
        const clampedE = Math.min(eEntrepreneur, 1.0);
        entrepreneurGroupRef.current.position.x = THREE.MathUtils.lerp(entrepreneurPos[0] + 5.0, entrepreneurPos[0], clampedE);
        entrepreneurGroupRef.current.position.y = THREE.MathUtils.lerp(entrepreneurPos[1] + 2.5, entrepreneurPos[1], clampedE);
        entrepreneurGroupRef.current.position.z = THREE.MathUtils.lerp(-14, entrepreneurPos[2] || 0, clampedE);

        const s = portalScale * Math.min(eEntrepreneur, 1.0);
        const overshoot = eEntrepreneur > 1.0 ? eEntrepreneur : 1.0;
        const finalS = s * (tEntrepreneur < 1.0 ? overshoot : 1.0);
        entrepreneurGroupRef.current.scale.set(finalS, finalS, finalS);

        if (!isLow) {
          entrepreneurGroupRef.current.rotation.z = THREE.MathUtils.lerp(-0.3, 0, smootherStep(tEntrepreneur));
        }
      }

      if (studentVortexMatRef.current) {
        studentVortexMatRef.current.uniforms.uSpeed.value = THREE.MathUtils.lerp(3.5, 1.0, smootherStep(tStudent));
        studentVortexMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(1.8, 1.0, smootherStep(tStudent));
      }
      if (entrepreneurVortexMatRef.current) {
        entrepreneurVortexMatRef.current.uniforms.uSpeed.value = THREE.MathUtils.lerp(3.5, 1.0, smootherStep(tEntrepreneur));
        entrepreneurVortexMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.lerp(1.8, 1.0, smootherStep(tEntrepreneur));
      }

      if (tStudent >= 1.0 && tEntrepreneur >= 1.0) {
        entrance.active = false;

        if (!entrance.textRevealed) {
          entrance.textRevealed = true;
          if (studentTextGroupRef.current) studentTextGroupRef.current.visible = true;
          if (entrepreneurTextGroupRef.current) entrepreneurTextGroupRef.current.visible = true;
        }

        if (studentGroupRef.current) {
          studentGroupRef.current.position.set(studentPos[0], studentPos[1], studentPos[2] || 0);
          studentGroupRef.current.scale.set(portalScale, portalScale, portalScale);
          studentGroupRef.current.rotation.z = 0;
        }
        if (entrepreneurGroupRef.current) {
          entrepreneurGroupRef.current.position.set(entrepreneurPos[0], entrepreneurPos[1], entrepreneurPos[2] || 0);
          entrepreneurGroupRef.current.scale.set(portalScale, portalScale, portalScale);
          entrepreneurGroupRef.current.rotation.z = 0;
        }
      }
    }

    if (arrivalDampRef.current < 1.0) {
      arrivalDampRef.current = THREE.MathUtils.damp(arrivalDampRef.current, 1.0, 4.2, dt);
      if (arrivalDampRef.current > 0.999) {
        arrivalDampRef.current = 1.0;
      }
      if (mainSceneGroupRef.current) {
        const arrivalScale = THREE.MathUtils.lerp(0.92, 1.0, arrivalDampRef.current);
        mainSceneGroupRef.current.scale.set(arrivalScale, arrivalScale, arrivalScale);
      }
    }

    if (!warping && !entrance.active && mainSceneGroupRef.current) {
      const targetRotY = sharedMouse.x * 0.07;
      const targetRotX = -sharedMouse.y * 0.05;
      mainSceneGroupRef.current.rotation.y = THREE.MathUtils.damp(
        mainSceneGroupRef.current.rotation.y,
        targetRotY,
        4,
        dt
      );
      mainSceneGroupRef.current.rotation.x = THREE.MathUtils.damp(
        mainSceneGroupRef.current.rotation.x,
        targetRotX,
        4,
        dt
      );
    }

    if (!entrance.active && studentVortexMatRef.current) {
      const isHov = hovered === 'student';
      studentVortexMatRef.current.uniforms.uSpeed.value = THREE.MathUtils.damp(
        studentVortexMatRef.current.uniforms.uSpeed.value,
        isHov ? 2.2 : 1.0,
        5,
        dt
      );
      studentVortexMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.damp(
        studentVortexMatRef.current.uniforms.uIntensity.value,
        isHov ? 1.45 : 1.0,
        5,
        dt
      );
    }

    if (!entrance.active && entrepreneurVortexMatRef.current) {
      const isHov = hovered === 'entrepreneur';
      entrepreneurVortexMatRef.current.uniforms.uSpeed.value = THREE.MathUtils.damp(
        entrepreneurVortexMatRef.current.uniforms.uSpeed.value,
        isHov ? 2.2 : 1.0,
        5,
        dt
      );
      entrepreneurVortexMatRef.current.uniforms.uIntensity.value = THREE.MathUtils.damp(
        entrepreneurVortexMatRef.current.uniforms.uIntensity.value,
        isHov ? 1.45 : 1.0,
        5,
        dt
      );
    }

    // Zero-re-render label hover glow
    if (studentTextMeshRef.current) {
      const isHov = hovered === 'student';
      studentTextMeshRef.current.outlineOpacity = THREE.MathUtils.damp(
        studentTextMeshRef.current.outlineOpacity ?? 0.35,
        isHov ? 0.85 : 0.35,
        8,
        dt
      );
      studentTextMeshRef.current.fillOpacity = THREE.MathUtils.damp(
        studentTextMeshRef.current.fillOpacity ?? 0.95,
        isHov ? 1.0 : 0.95,
        8,
        dt
      );
    }
    if (entrepreneurTextMeshRef.current) {
      const isHov = hovered === 'entrepreneur';
      entrepreneurTextMeshRef.current.outlineOpacity = THREE.MathUtils.damp(
        entrepreneurTextMeshRef.current.outlineOpacity ?? 0.35,
        isHov ? 0.85 : 0.35,
        8,
        dt
      );
      entrepreneurTextMeshRef.current.fillOpacity = THREE.MathUtils.damp(
        entrepreneurTextMeshRef.current.fillOpacity ?? 0.95,
        isHov ? 1.0 : 0.95,
        8,
        dt
      );
    }

    if (!warping && !entrance.active) {
      const { portalScale: curScale, studentPos: sPos, entrepreneurPos: ePos } = layoutRef.current;
      if (studentGroupRef.current) {
        studentGroupRef.current.position.x = THREE.MathUtils.damp(studentGroupRef.current.position.x, sPos[0], 12, dt);
        studentGroupRef.current.position.y = THREE.MathUtils.damp(studentGroupRef.current.position.y, sPos[1], 12, dt);
        studentGroupRef.current.position.z = THREE.MathUtils.damp(studentGroupRef.current.position.z, sPos[2] || 0, 12, dt);
        const ts = curScale * (hovered === 'student' ? 1.05 : 1.0);
        studentGroupRef.current.scale.x = THREE.MathUtils.damp(studentGroupRef.current.scale.x, ts, 6, dt);
        studentGroupRef.current.scale.y = studentGroupRef.current.scale.x;
        studentGroupRef.current.scale.z = studentGroupRef.current.scale.x;
      }
      if (entrepreneurGroupRef.current) {
        entrepreneurGroupRef.current.position.x = THREE.MathUtils.damp(entrepreneurGroupRef.current.position.x, ePos[0], 12, dt);
        entrepreneurGroupRef.current.position.y = THREE.MathUtils.damp(entrepreneurGroupRef.current.position.y, ePos[1], 12, dt);
        entrepreneurGroupRef.current.position.z = THREE.MathUtils.damp(entrepreneurGroupRef.current.position.z, ePos[2] || 0, 12, dt);
        const ts = curScale * (hovered === 'entrepreneur' ? 1.05 : 1.0);
        entrepreneurGroupRef.current.scale.x = THREE.MathUtils.damp(entrepreneurGroupRef.current.scale.x, ts, 6, dt);
        entrepreneurGroupRef.current.scale.y = entrepreneurGroupRef.current.scale.x;
        entrepreneurGroupRef.current.scale.z = entrepreneurGroupRef.current.scale.x;
      }
    }

    if (warping) {
      const { startTime, duration, targetPos, startCamPos, startFov, role } = transitionRef.current;
      const elapsed = performance.now() - startTime;
      const t = Math.min(1.0, elapsed / duration);

      const smoothEase = smootherStep(t);
      const tPlunge = Math.pow(smoothEase, 1.8);

      const alignProgress = Math.min(1.0, smoothEase * 1.6);
      const cam = state.camera;
      cam.position.x = THREE.MathUtils.lerp(startCamPos.x, targetPos[0], alignProgress);
      cam.position.y = THREE.MathUtils.lerp(startCamPos.y, targetPos[1], alignProgress);
      cam.position.z = THREE.MathUtils.lerp(startCamPos.z, -6.5, tPlunge);

      if (!isLow && smoothEase > 0.3 && smoothEase < 0.7) {
        const shakeIntensity = Math.sin(((smoothEase - 0.3) / 0.4) * Math.PI) * 0.04;
        const shakeTime = state.clock.elapsedTime * 35;
        cam.position.x += Math.sin(shakeTime) * shakeIntensity;
        cam.position.y += Math.cos(shakeTime * 1.3) * shakeIntensity * 0.7;
      }

      const fovProgress = Math.pow(smoothEase, 1.5);
      cam.fov = THREE.MathUtils.lerp(startFov, 96, fovProgress);
      cam.updateProjectionMatrix();
      cam.lookAt(targetPos[0], targetPos[1], -25);

      const isStudent = role === 'student';
      const selectedGroup = isStudent ? studentGroupRef.current : entrepreneurGroupRef.current;
      const unselectedGroup = isStudent ? entrepreneurGroupRef.current : studentGroupRef.current;
      const selectedVortex = isStudent ? studentVortexMatRef.current : entrepreneurVortexMatRef.current;

      if (unselectedGroup) {
        const fadeScale = Math.max(0, 1.0 - smoothEase * 2.8) * portalScale;
        unselectedGroup.scale.set(fadeScale, fadeScale, fadeScale);
        unselectedGroup.visible = fadeScale > 0.001;
      }

      if (selectedVortex) {
        selectedVortex.uniforms.uSpeed.value = 1.0 + smoothEase * 6.5;
        selectedVortex.uniforms.uIntensity.value = 1.0 + smoothEase * 3.8;
        if (smoothEase > 0.6) {
          const breach = Math.pow((smoothEase - 0.6) / 0.4, 2.0);
          selectedVortex.uniforms.uExpansion.value = breach * 7.5;
        }
      }

      if (selectedGroup) {
        let expandMultiplier = 1.0;
        if (smoothEase > 0.62) {
          expandMultiplier = 1.0 + Math.pow((smoothEase - 0.62) / 0.38, 1.6) * 8.0;
        }
        const s = portalScale * expandMultiplier;
        selectedGroup.scale.set(s, s, s);
      }

      if (t >= 1.0) {
        transitionRef.current.active = false;
        cam.position.set(0, 0, 8);
        cam.fov = 60;
        cam.updateProjectionMatrix();
        cam.lookAt(0, 0, 0);
        if (studentTextGroupRef.current) studentTextGroupRef.current.visible = true;
        if (entrepreneurTextGroupRef.current) entrepreneurTextGroupRef.current.visible = true;
        setSelectedRole(role);
        setTransitioning(false, null);
      }
    }
  });

  return (
    <group ref={mainSceneGroupRef}>
      <PortalUnit
        role="student"
        groupRef={studentGroupRef}
        textGroupRef={studentTextGroupRef}
        textMeshRef={studentTextMeshRef}
        vortexMatRef={studentVortexMatRef}
        hoveredRef={hoveredPortalRef}
        transitionRef={transitionRef}
        title="STUDENT"
        color="#00e8ff"
        glowColor="#0066dd"
        colorMid="#0044cc"
        colorOuter="#020018"
        initialTextVisible={initialTextVisible}
        deviceTier={deviceTier}
        onClick={() => handlePortalClick('student')}
        onPointerEnter={handleStudentEnter}
        onPointerLeave={handlePointerLeave}
      >
        <StudentObjects hoveredRef={hoveredPortalRef} deviceTier={deviceTier} />
      </PortalUnit>

      <PortalUnit
        role="entrepreneur"
        groupRef={entrepreneurGroupRef}
        textGroupRef={entrepreneurTextGroupRef}
        textMeshRef={entrepreneurTextMeshRef}
        vortexMatRef={entrepreneurVortexMatRef}
        hoveredRef={hoveredPortalRef}
        transitionRef={transitionRef}
        title="ENTREPRENEUR"
        color="#ffba00"
        glowColor="#cc5500"
        colorMid="#cc4400"
        colorOuter="#0a0014"
        initialTextVisible={initialTextVisible}
        deviceTier={deviceTier}
        onClick={() => handlePortalClick('entrepreneur')}
        onPointerEnter={handleEntrepreneurEnter}
        onPointerLeave={handlePointerLeave}
      >
        <EntrepreneurObjects hoveredRef={hoveredPortalRef} deviceTier={deviceTier} />
      </PortalUnit>

      <WarpStreaks
        groupRef={warpStreaksGroupRef}
        color={transitionRole === 'entrepreneur' ? '#ffba00' : '#00e8ff'}
        deviceTier={deviceTier}
        isActive={isTransitioning}
      />

      <ambientLight intensity={deviceTier === 'low' ? 0.35 : 0.2} />
      <directionalLight position={[5, 5, 6]} intensity={0.4} />
    </group>
  );
}
