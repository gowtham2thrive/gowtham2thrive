import { useMemo, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import useStore from '../../store/useStore';

const STARFIELD_VERTEX = `
  attribute float size;
  varying vec3 vColor;
  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    if (-mvPosition.z <= 0.5) {
      gl_PointSize = 0.0;
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      return;
    }
    gl_PointSize = size * (74.8 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STARFIELD_FRAGMENT = `
  varying vec3 vColor;
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float d2 = dot(coord, coord);
    if (d2 > 0.25) discard;
    float opacity = smoothstep(0.25, 0.025, d2);
    gl_FragColor = vec4(vColor, opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Static GPU-efficient starfield with zero per-frame loop and clean disposal. */
export default function ParticleField() {
  const deviceTier = useStore((s) => s.deviceTier);
  const invalidate = useThree((s) => s.invalidate);
  const count = deviceTier === 'low' ? 600 : deviceTier === 'medium' ? 1500 : 2600;

  const geometry = useMemo(() => {
    const radius = 90;
    const depth = 50;
    const factor = 3.2;
    const saturation = 0.1;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    const color = new THREE.Color();
    const spherical = new THREE.Spherical();
    const vec = new THREE.Vector3();

    let seed = 918273;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let r = radius + depth;
    const increment = depth / count;
    for (let i = 0; i < count; i++) {
      r -= increment * rnd();
      spherical.set(r, Math.acos(1 - rnd() * 2), rnd() * Math.PI * 2);
      vec.setFromSpherical(spherical);
      const i3 = i * 3;
      positions[i3] = vec.x;
      positions[i3 + 1] = vec.y;
      positions[i3 + 2] = vec.z;

      color.setHSL(i / count, saturation, 0.9);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;

      sizes[i] = (0.5 + 0.5 * rnd()) * factor;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return geom;
  }, [count]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: STARFIELD_VERTEX,
      fragmentShader: STARFIELD_FRAGMENT,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexColors: true,
    });
  }, []);

  useEffect(() => {
    invalidate();
  }, [geometry, invalidate]);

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

  return <points geometry={geometry} material={material} />;
}
