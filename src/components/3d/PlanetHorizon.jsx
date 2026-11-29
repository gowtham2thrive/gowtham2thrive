import { useMemo, useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import useStore from '../../store/useStore';
import PlanetInscription from './PlanetInscription';
import { getPortalLayout } from './sceneUtils';

const TERRAIN_TILE_W = 28.0;
const TERRAIN_TILE_H = 14.0;
const TERRAIN_TEX_W = 512;
const TERRAIN_TEX_H = 256;
const TERRAIN_MAX_H = 1.5;
const TERRAIN_GRAD_SCALE = 3.5;

let cachedTerrainTexture = null;

function hashInt2D(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function periodicSmoothNoise(u, v, periodX, periodY, seed) {
  const px = u * periodX;
  const py = v * periodY;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);

  const ix0 = ((ix % periodX) + periodX) % periodX;
  const iy0 = ((iy % periodY) + periodY) % periodY;
  const ix1 = (ix0 + 1) % periodX;
  const iy1 = (iy0 + 1) % periodY;

  const a = hashInt2D(ix0, iy0, seed);
  const b = hashInt2D(ix1, iy0, seed);
  const c = hashInt2D(ix0, iy1, seed);
  const d = hashInt2D(ix1, iy1, seed);

  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  return ab + (cd - ab) * uy;
}

/** Pre-bake 4-octave lunar crater heightmap + bump gradient into a seamless DataTexture. */
function getTerrainTexture() {
  if (cachedTerrainTexture) return cachedTerrainTexture;

  const w = TERRAIN_TEX_W;
  const h = TERRAIN_TEX_H;
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const maria = periodicSmoothNoise(u, v, 4, 2, 11);
      const n1 = periodicSmoothNoise(u + 0.13, v + 0.67, 16, 8, 29);
      const r1 = 1.0 - Math.abs(n1 * 2.0 - 1.0);
      const rim1 = r1 * r1 * r1;

      const n2 = periodicSmoothNoise(u + 0.41, v + 0.23, 38, 19, 53);
      const r2 = 1.0 - Math.abs(n2 * 2.0 - 1.0);
      const rim2 = Math.pow(r2, 2.2) * 0.45;

      const n3 = periodicSmoothNoise(u + 0.79, v + 0.59, 98, 49, 89);
      const fine = (1.0 - Math.abs(n3 * 2.0 - 1.0)) * 0.2;

      heights[y * w + x] = (rim1 + rim2 + fine) * (0.4 + 0.6 * maria);
    }
  }

  const data = new Uint8Array(w * h * 4);
  const invTwoDx = w / (2.0 * TERRAIN_TILE_W);
  const invTwoDy = h / (2.0 * TERRAIN_TILE_H);

  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const idx = y * w + x;
      const hVal = heights[idx];
      const dhdx = (heights[y * w + xp] - heights[y * w + xm]) * invTwoDx;
      const dhdy = (heights[yp * w + x] - heights[ym * w + x]) * invTwoDy;

      const p = idx * 4;
      data[p] = Math.round(Math.max(0, Math.min(1, hVal / TERRAIN_MAX_H)) * 255);
      data[p + 1] = Math.round(
        (Math.max(-1, Math.min(1, dhdx / TERRAIN_GRAD_SCALE)) * 0.5 + 0.5) * 255
      );
      data[p + 2] = Math.round(
        (Math.max(-1, Math.min(1, dhdy / TERRAIN_GRAD_SCALE)) * 0.5 + 0.5) * 255
      );
      data[p + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;

  cachedTerrainTexture = tex;
  return tex;
}

const vertexShader = `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = `
  uniform sampler2D uTerrainMap;
  uniform vec3 uStudentLightPos;
  uniform vec3 uEntrepreneurLightPos;
  uniform vec3 uStudentColor;
  uniform vec3 uEntrepreneurColor;
  uniform float uCrestY;
  uniform float uRadius;
  uniform float uTime;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 normal = normalize(vWorldNormal);
    if (!gl_FrontFacing) normal = -normal;
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);

    // 1. Single hardware-filtered lookup for height + seamless bump gradient
    vec2 terrainUv = vec2(
      (vWorldPosition.x + uTime) * ${(1.0 / TERRAIN_TILE_W).toFixed(6)},
      vWorldPosition.y * ${(1.0 / TERRAIN_TILE_H).toFixed(6)}
    );
    vec3 terrainSample = texture2D(uTerrainMap, terrainUv).rgb;
    float h0 = terrainSample.r * ${TERRAIN_MAX_H.toFixed(2)};
    vec2 bumpGrad = (terrainSample.gb * 2.0 - 1.0) * 0.42;
    vec3 bumpNormal = normalize(normal - vec3(bumpGrad.x, bumpGrad.y, 0.0));

    // 2. Ultra-deep obsidian basalt rock base (rich, nocturnal, almost black)
    vec3 basaltDark = vec3(0.006, 0.007, 0.010);
    vec3 basaltMid  = vec3(0.014, 0.017, 0.022);
    vec3 surfaceBase = mix(basaltDark, basaltMid, h0 * 0.45);

    // Deep shadowed floors inside crater depressions
    float craterFloor = smoothstep(0.40, 0.08, h0);
    surfaceBase = mix(surfaceBase, vec3(0.002, 0.003, 0.005), craterFloor * 0.50);

    // 3. Exact distance relative to the curved planetary crest
    float expectedCrestY = uCrestY - (vWorldPosition.x * vWorldPosition.x) / (2.0 * uRadius);
    float dy = vWorldPosition.y - expectedCrestY;

    // 4. Dynamic light from Student Portal (left)
    vec3 toS = uStudentLightPos - vWorldPosition;
    float distS = length(toS);
    vec3 dirS = toS / max(distS, 0.0001);
    float attenS = 1.0 / (1.0 + 0.038 * distS * distS);
    vec3 halfS = normalize(dirS + viewDir);
    float diffS = max(0.0, dot(bumpNormal, dirS));
    float specRawS = max(0.0, dot(bumpNormal, halfS));
    float s2 = specRawS * specRawS;
    float s4 = s2 * s2;
    float s8 = s4 * s4;
    float specS = s8 * s8 * s4 * s2;

    // 5. Dynamic light from Entrepreneur Portal (right)
    vec3 toE = uEntrepreneurLightPos - vWorldPosition;
    float distE = length(toE);
    vec3 dirE = toE / max(distE, 0.0001);
    float attenE = 1.0 / (1.0 + 0.038 * distE * distE);
    vec3 halfE = normalize(dirE + viewDir);
    float diffE = max(0.0, dot(bumpNormal, dirE));
    float specRawE = max(0.0, dot(bumpNormal, halfE));
    float e2 = specRawE * specRawE;
    float e4 = e2 * e2;
    float e8 = e4 * e4;
    float specE = e8 * e8 * e4 * e2;

    // 6. Horizon Crest Grazing Rim Reflection
    float NdotV = clamp(dot(bumpNormal, viewDir), 0.0, 1.0);
    float omv = max(0.0, 1.0 - NdotV);
    float fresnel = omv * omv * omv * sqrt(omv);
    float crestBand = exp(-abs(dy) * 5.2);

    vec3 rimLight = (uStudentColor * attenS * 1.85 + uEntrepreneurColor * attenE * 1.85) * (crestBand * 0.92 + fresnel * 0.18);

    // 7. Subtle surface reflection: tight, faint portal sheen on the dark rock face
    float slopeDepth = max(0.0, -dy);
    float depthGrad = 1.0 / (1.0 + 0.20 * slopeDepth);
    vec3 surfaceReflection = (uStudentColor * (diffS * 0.10 + specS * 0.18) * attenS +
                              uEntrepreneurColor * (diffE * 0.10 + specE * 0.18) * attenE) * depthGrad;

    // 8. Dark celestial body tone gently fading with depth into deep space shadow
    vec3 body = surfaceBase * (0.30 + 0.15 * (attenS + attenE)) * (0.25 + 0.75 * depthGrad);

    gl_FragColor = vec4(body + surfaceReflection + rimLight, 1.0);
  }
`;

export default function PlanetHorizon() {
  const viewport = useThree((s) => s.viewport);
  const size = useThree((s) => s.size);
  const selectedRole = useStore((s) => s.selectedRole);
  const deviceTier = useStore((s) => s.deviceTier);
  const materialRef = useRef();

  const { isMobile, portalSpacing, portalY } = getPortalLayout(size, viewport);
  const isLow = deviceTier === 'low';

  const crestY = -1.65;
  const radius = 38;
  const zPos = -2.6;
  const width = Math.max(viewport.width * 1.6, 68);
  const height = 16.0;

  const terrainGeometry = useMemo(() => {
    const segmentsX = isLow ? 48 : isMobile ? 64 : 84;
    const segmentsY = isLow ? 22 : isMobile ? 32 : 44;
    const geom = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);
    const pos = geom.attributes.position;
    const crestV = 0.05;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const rawY = pos.getY(i);
      const v = (height / 2 - rawY) / height;

      const curveY = -(x * x) / (2.0 * radius);
      const curveZ = -(x * x) / (4.0 * radius);

      let y;
      let z;

      if (v < crestV) {
        const backFraction = (crestV - v) / crestV;
        y = crestY + curveY - backFraction * backFraction * 0.35;
        z = zPos + curveZ - backFraction * 1.2;
      } else {
        const frontV = (v - crestV) / (1.0 - crestV);
        y = crestY + curveY - frontV * (height * 0.75);
        z = zPos + curveZ + frontV * 3.2;
      }

      pos.setX(i, x);
      pos.setY(i, y);
      pos.setZ(i, z);
    }
    geom.computeVertexNormals();
    return geom;
  }, [width, height, crestY, radius, zPos, isMobile, isLow]);

  useEffect(() => {
    return () => terrainGeometry.dispose();
  }, [terrainGeometry]);

  const studentLightPos = useMemo(
    () => new THREE.Vector3(-portalSpacing, portalY, 0.5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const entrepreneurLightPos = useMemo(
    () => new THREE.Vector3(portalSpacing, portalY, 0.5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const studentColor = useMemo(() => new THREE.Color('#00e8ff'), []);
  const entrepreneurColor = useMemo(() => new THREE.Color('#ffba00'), []);

  useEffect(() => {
    studentLightPos.set(-portalSpacing, portalY, 0.5);
    entrepreneurLightPos.set(portalSpacing, portalY, 0.5);
    if (materialRef.current?.uniforms) {
      materialRef.current.uniforms.uStudentLightPos.value.copy(studentLightPos);
      materialRef.current.uniforms.uEntrepreneurLightPos.value.copy(entrepreneurLightPos);
    }
  }, [portalSpacing, portalY, studentLightPos, entrepreneurLightPos]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTerrainMap: { value: getTerrainTexture() },
        uStudentLightPos: { value: studentLightPos },
        uEntrepreneurLightPos: { value: entrepreneurLightPos },
        uStudentColor: { value: studentColor },
        uEntrepreneurColor: { value: entrepreneurColor },
        uCrestY: { value: crestY },
        uRadius: { value: radius },
        uTime: { value: 0.0 },
      },
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  if (selectedRole) return null;

  return (
    <PlanetScene
      terrainGeometry={terrainGeometry}
      material={material}
      materialRef={materialRef}
      crestY={crestY}
      planetRadius={radius}
      zPos={zPos}
    />
  );
}

/* Separated into its own component so useFrame can run inside PlanetHorizon's render tree */
function PlanetScene({ terrainGeometry, material, materialRef, crestY, planetRadius, zPos }) {
  useFrame((_, delta) => {
    if (materialRef.current?.uniforms?.uTime) {
      materialRef.current.uniforms.uTime.value =
        (materialRef.current.uniforms.uTime.value + Math.min(delta, 0.033) * 0.12) %
        TERRAIN_TILE_W;
    }
  });

  return (
    <group>
      <mesh
        geometry={terrainGeometry}
        position={[0, 0, 0]}
        renderOrder={1}
      >
        <primitive object={material} ref={materialRef} attach="material" />
      </mesh>

      <PlanetInscription
        crestY={crestY}
        planetRadius={planetRadius}
        zPos={zPos}
      />
    </group>
  );
}
