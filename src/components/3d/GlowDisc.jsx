import { useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';

const GlowDiscShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uOpacity;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5);
      float r = length(vUv - center) * 2.0;
      float d = max(0.0, 1.0 - r);
      float alpha = d * d * sqrt(max(d, 0.0001)) * uOpacity;
      vec3 col = uColor * (1.0 + d * 0.5);
      gl_FragColor = vec4(col, alpha);
    }
  `,
};

/** Radial additive glow disc used behind portals and floating asteroids. */
export default function GlowDisc({
  color = '#ffb800',
  radius = 3.0,
  opacity = 0.15,
  segments = 28,
  position = [0, 0, -0.1],
  matRef: externalMatRef,
}) {
  const internalMatRef = useRef();

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
      },
      vertexShader: GlowDiscShader.vertexShader,
      fragmentShader: GlowDiscShader.fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const geometry = useMemo(
    () => new THREE.CircleGeometry(radius, segments),
    [radius, segments]
  );

  useEffect(() => {
    if (externalMatRef) {
      externalMatRef.current = material;
    }
  }, [externalMatRef, material]);

  useEffect(() => {
    if (internalMatRef.current?.uniforms?.uColor) {
      internalMatRef.current.uniforms.uColor.value.set(color);
    }
    if (internalMatRef.current?.uniforms?.uOpacity) {
      internalMatRef.current.uniforms.uOpacity.value = opacity;
    }
  }, [color, opacity]);

  useEffect(() => {
    return () => {
      material.dispose();
      geometry.dispose();
    };
  }, [material, geometry]);

  return (
    <mesh position={position} geometry={geometry}>
      <primitive object={material} ref={internalMatRef} attach="material" />
    </mesh>
  );
}
