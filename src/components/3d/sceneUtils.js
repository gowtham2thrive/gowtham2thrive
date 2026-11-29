import * as THREE from 'three';

/** Generate deterministic craggy asteroid BufferGeometry using ridge + value FBM noise. */
export function createAsteroidGeometry(
  seed,
  radiusTop = 1.7,
  radiusBottom = 1.15,
  height = 0.44,
  segments = 16,
  depthScale = 0.45
) {
  const heightSegs = Math.max(6, Math.floor(segments / 2));
  const geom = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    segments,
    heightSegs
  );
  const pos = geom.attributes.position;

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 0.0137) * 43758.5453;
    return n - Math.floor(n);
  };

  const noise2D = (px, py) => {
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    return (
      hash(ix, iy) * (1 - ux) * (1 - uy) +
      hash(ix + 1, iy) * ux * (1 - uy) +
      hash(ix, iy + 1) * (1 - ux) * uy +
      hash(ix + 1, iy + 1) * ux * uy
    );
  };

  const ridgeNoise = (px, py) => 1.0 - Math.abs(noise2D(px, py) * 2.0 - 1.0);

  const fbmRough = (px, py) =>
    0.4 * ridgeNoise(px, py) +
    0.25 * ridgeNoise(px * 2.3 + 5.3, py * 2.3 + 2.7) +
    0.15 * noise2D(px * 4.7 + 1.7, py * 4.7 + 8.1) +
    0.12 * ridgeNoise(px * 9.1 + 3.2, py * 9.1 + 6.4) +
    0.08 * noise2D(px * 17.0 + 7.5, py * 17.0 + 2.1);

  let jitterSeed = seed;
  const jitter = () => {
    jitterSeed = (jitterSeed * 9301 + 49297) % 233280;
    return jitterSeed / 233280 - 0.5;
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const radius = Math.sqrt(x * x + z * z);

    if (radius < 0.001) {
      const centerNoise = (hash(seed + i, seed - i) - 0.5) * 0.04;
      pos.setY(i, y + centerNoise);
      continue;
    }

    const angle = Math.atan2(z, x);
    const normalizedY = (y + height / 2) / height;

    const bigBump =
      Math.sin(angle * 3 + seed * 1.1) * 0.18 +
      Math.sin(angle * 5 + seed * 2.7) * 0.1 +
      Math.sin(angle * 8 + seed * 0.3) * 0.06 +
      Math.sin(angle * 13 + seed * 4.1) * 0.035;

    const roughNoise =
      (fbmRough(angle * 2.2 + seed * 0.05, normalizedY * 4.0) - 0.4) * 0.4;

    const topDamping =
      normalizedY > 0.75 ? 1.0 - ((normalizedY - 0.75) / 0.25) * 0.65 : 1.0;
    const bottomBoost =
      normalizedY < 0.35 ? 1.0 + ((0.35 - normalizedY) / 0.35) * 0.7 : 1.0;
    const microJitter = jitter() * 0.06 * (1.0 - normalizedY * 0.4);

    const newRadius =
      radius + (bigBump + roughNoise + microJitter) * topDamping * bottomBoost;

    const vertRough =
      (fbmRough(angle * 3.0 + 10, radius * 6.0 + seed * 0.03) - 0.4) * 0.1;
    const vertDisp = (vertRough + jitter() * 0.03) * topDamping;

    pos.setXYZ(
      i,
      Math.cos(angle) * newRadius,
      y + vertDisp,
      Math.sin(angle) * newRadius * depthScale
    );
  }

  geom.computeVertexNormals();
  return geom;
}

/** Shared responsive layout metrics for side-by-side portals and their horizon lights. */
export function getPortalLayout(size, viewport) {
  const isMobile =
    size.width < 768 || viewport.aspect < 1.08 || viewport.width < 8.2;
  const isMedium = !isMobile && (size.width < 1024 || viewport.width < 12);

  const portalScale = isMobile
    ? Math.min(0.55, Math.max(0.42, viewport.width * 0.115))
    : isMedium
      ? Math.min(0.82, Math.max(0.6, viewport.width / 18.0))
      : Math.min(1.0, Math.max(0.7, viewport.width / 16.0));

  const portalSpacing = isMobile
    ? Math.min(viewport.width * 0.24, 1.65)
    : isMedium
      ? Math.min(3.0, Math.max(2.2, viewport.width * 0.2))
      : Math.min(3.5, Math.max(2.6, viewport.width * 0.22));

  const portalY = isMobile ? 1.65 : isMedium ? 1.2 : 1.05;

  return { isMobile, isMedium, portalScale, portalSpacing, portalY };
}
