import { useRef, useMemo, useEffect, useState } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import useStore from '../../store/useStore';

function lerpRGB(c1, c2, t) {
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t),
  ];
}

const INSCRIPTION_STOPS = [
  { t: 0.00, c: [0, 232, 255] },
  { t: 0.22, c: [72, 218, 255] },
  { t: 0.42, c: [214, 240, 255] },
  { t: 0.50, c: [255, 255, 255] },
  { t: 0.58, c: [255, 240, 208] },
  { t: 0.78, c: [255, 194, 60] },
  { t: 1.00, c: [255, 150, 0] },
];

function getInscriptionColor(t) {
  const clampedT = Math.max(0, Math.min(1, t));
  let idx = 0;
  for (let i = 0; i < INSCRIPTION_STOPS.length - 1; i++) {
    if (clampedT >= INSCRIPTION_STOPS[i].t && clampedT <= INSCRIPTION_STOPS[i + 1].t) {
      idx = i;
      break;
    }
  }
  const s0 = INSCRIPTION_STOPS[idx];
  const s1 = INSCRIPTION_STOPS[idx + 1];
  return lerpRGB(s0.c, s1.c, (clampedT - s0.t) / (s1.t - s0.t));
}

function createEmptyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export default function PlanetInscription({
  crestY,
  planetRadius,
  zPos = -2.6,
  terrainHeight = 16.0,
}) {
  const meshRef = useRef();
  const materialRef = useRef();
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);
  const isTransitioning = useStore((s) => s.isTransitioning);
  const deviceTier = useStore((s) => s.deviceTier);
  const [fontsLoaded, setFontsLoaded] = useState(() => {
    if (typeof document === 'undefined' || !document.fonts) return true;
    try {
      return document.fonts.check('700 114px "Cormorant Garamond"');
    } catch {
      return document.fonts.status === 'loaded';
    }
  });

  const isMobile =
    size.width < 768 ||
    viewport.aspect < 1.08 ||
    viewport.width < 8.2;

  const isCompactTex = isMobile || deviceTier === 'low';

  // Wait once for Cormorant Garamond before rasterizing the chiseled stone texture (with timeout safety)
  useEffect(() => {
    if (fontsLoaded || typeof document === 'undefined' || !document.fonts) return;
    let active = true;

    const finish = () => {
      if (active) setFontsLoaded(true);
    };

    const handleLoadingDone = () => {
      try {
        if (document.fonts.check('700 114px "Cormorant Garamond"')) {
          finish();
        }
      } catch {
        // ignore
      }
    };

    document.fonts.addEventListener?.('loadingdone', handleLoadingDone);
    const timer = setTimeout(finish, 1200);
    Promise.allSettled([
      document.fonts.load('700 114px "Cormorant Garamond"'),
      document.fonts.ready,
    ]).then(finish);

    return () => {
      active = false;
      clearTimeout(timer);
      document.fonts.removeEventListener?.('loadingdone', handleLoadingDone);
    };
  }, [fontsLoaded]);

  const texture = useMemo(() => {
    if (!fontsLoaded) {
      return createEmptyTexture();
    }

    const baseWidth = 2048;
    const baseHeight = 280;
    const scale = isCompactTex ? 0.5 : 1;

    const canvas = document.createElement('canvas');
    canvas.width = baseWidth * scale;
    canvas.height = baseHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return createEmptyTexture();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);

    const cx = baseWidth / 2;

    const drawChiseledLine = (
      text,
      charWidths,
      R,
      cyCenter,
      startAngle,
      totalAngle,
      font,
      gradHeight
    ) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let curAngle = startAngle;
      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const halfCw = charWidths[i] / 2;
        const charAngle = curAngle + halfCw / R;
        curAngle += charWidths[i] / R;

        if (char === ' ') continue;

        const charX = cx + R * Math.sin(charAngle);
        const charY = cyCenter - R * Math.cos(charAngle);

        const t = Math.max(0, Math.min(1, (charAngle - startAngle) / totalAngle));
        const rgb = getInscriptionColor(t);
        const colStr = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

        const specRgb = lerpRGB(rgb, [255, 255, 255], 0.70);
        const specStr = `rgba(${specRgb[0]}, ${specRgb[1]}, ${specRgb[2]}, 0.88)`;

        ctx.save();
        ctx.translate(charX, charY);
        ctx.rotate(charAngle);

        const charGrad = ctx.createLinearGradient(0, -gradHeight, 0, gradHeight);
        const topRgb = lerpRGB(rgb, [255, 255, 255], 0.50);
        const botRgb = lerpRGB(rgb, [0, 0, 0], 0.35);
        charGrad.addColorStop(0.00, `rgb(${topRgb[0]}, ${topRgb[1]}, ${topRgb[2]})`);
        charGrad.addColorStop(0.48, colStr);
        charGrad.addColorStop(1.00, `rgb(${botRgb[0]}, ${botRgb[1]}, ${botRgb[2]})`);

        // Deep cavity occlusion
        ctx.fillStyle = 'rgba(0, 0, 0, 0.98)';
        ctx.fillText(char, 2.8, 5.2);

        ctx.shadowColor = 'rgba(0, 0, 0, 0.90)';
        ctx.shadowBlur = 12 * scale;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.95)';
        ctx.fillText(char, 1.4, 3.0);

        // Ambient cavity glow reflecting portal light inside the cut
        const glowColor =
          t < 0.45
            ? 'rgba(0, 232, 255, 0.55)'
            : t > 0.55
              ? 'rgba(255, 160, 0, 0.55)'
              : 'rgba(240, 248, 255, 0.45)';
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 14 * scale;
        ctx.fillStyle = charGrad;
        ctx.fillText(char, 0, 0);

        // Core metallic letter body + specular bevel rim
        ctx.shadowBlur = 0;
        ctx.fillStyle = charGrad;
        ctx.fillText(char, 0, 0);

        ctx.strokeStyle = specStr;
        ctx.lineWidth = 1.45;
        ctx.strokeText(char, -0.6, -1.0);

        ctx.restore();
      }
    };

    const R_arc = 6400;
    const cy_center = 105 + R_arc;
    const text = 'Explore the Two Sides of My Journey';
    const font = '700 114px "Cormorant Garamond", "Cinzel", Georgia, serif';
    ctx.font = font;

    const charWidths = [];
    let totalWidth = 0;
    const charSpacing = 4.0;
    for (let i = 0; i < text.length; i++) {
      const cw = ctx.measureText(text[i]).width + charSpacing;
      charWidths.push(cw);
      totalWidth += cw;
    }

    const totalAngle = totalWidth / R_arc;
    drawChiseledLine(text, charWidths, R_arc, cy_center, -totalAngle / 2, totalAngle, font, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.generateMipmaps = true;
    tex.anisotropy = isCompactTex ? 2 : 4;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [fontsLoaded, isCompactTex]);

  useEffect(() => {
    if (texture) {
      texture.needsUpdate = true;
    }
    if (materialRef.current?.uniforms?.uTexture) {
      materialRef.current.uniforms.uTexture.value = texture;
    }
    return () => {
      if (texture) texture.dispose();
    };
  }, [texture]);

  const ribbonWidth = isMobile
    ? Math.min(viewport.width * 0.96, 12.0)
    : Math.min(viewport.width * 0.75, 11.2);

  const heightFactor = isMobile ? 1.35 : 1.15;
  const ribbonHeight = ribbonWidth * (280 / 2048) * heightFactor;

  const screenBottomY = -viewport.height / 2;
  const visiblePlanetMidY = (crestY + screenBottomY) * 0.5;
  const posY = isMobile ? visiblePlanetMidY + 0.15 : visiblePlanetMidY - 0.04;

  const geometry = useMemo(() => {
    const segmentsX = isCompactTex ? 40 : 64;
    const segmentsY = isCompactTex ? 12 : 20;
    const geom = new THREE.PlaneGeometry(ribbonWidth, ribbonHeight, segmentsX, segmentsY);
    const pos = geom.attributes.position;

    const terrainH = terrainHeight || 16.0;
    const radius = Math.max(planetRadius, 14);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const rawY = pos.getY(i);
      const worldY = posY + rawY;

      const curveY = -(x * x) / (2.0 * radius);
      const curveZ = -(x * x) / (4.0 * radius);
      const crestAtX = crestY + curveY;
      const distBelowCrest = crestAtX - worldY;

      let terrainZ;
      if (distBelowCrest < 0.0) {
        const backFraction = Math.min(1.0, (-distBelowCrest) / 0.5);
        terrainZ = zPos + curveZ - backFraction * 1.2;
      } else {
        const v = distBelowCrest / (terrainH * 0.75);
        terrainZ = zPos + curveZ + v * 3.2;
      }

      pos.setZ(i, terrainZ + 0.038);
    }

    geom.computeVertexNormals();
    return geom;
  }, [ribbonWidth, ribbonHeight, planetRadius, posY, crestY, zPos, terrainHeight, isCompactTex]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  // Single persistent ShaderMaterial — texture updates swap the uniform without recompiling GLSL
  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: texture },
        uTime: { value: 0 },
        uOpacity: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPosition;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vWorldPosition;

        void main() {
          vec4 texColor = texture2D(uTexture, vUv);
          float shimmer = sin(vWorldPosition.x * 1.5 - uTime * 1.2) * 0.10 + 0.95;
          gl_FragColor = vec4(texColor.rgb * shimmer, texColor.a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      blending: THREE.NormalBlending,
      side: THREE.FrontSide,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => shaderMaterial.dispose();
  }, [shaderMaterial]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.033);
    if (materialRef.current?.uniforms?.uTime) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime % 628.31853;
      const targetOpacity = isTransitioning ? 0.0 : 1.0;
      materialRef.current.uniforms.uOpacity.value = THREE.MathUtils.damp(
        materialRef.current.uniforms.uOpacity.value,
        targetOpacity,
        8,
        dt
      );
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[0, posY, 0]}
      renderOrder={5}
      visible={fontsLoaded}
    >
      <primitive object={shaderMaterial} ref={materialRef} attach="material" />
    </mesh>
  );
}
