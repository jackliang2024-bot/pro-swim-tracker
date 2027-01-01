import * as THREE from 'three';

// Deterministic pseudo-random so the water looks identical on every load / video capture.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seamless Voronoi "caustic net": the bright lines sit on the F2-F1 ridges of a
 * jittered feature-point grid, which is exactly how refracted sunlight looks on a
 * swimming-pool floor in the user's reference photo.
 */
export function makeCausticTexture(size = 256, cells = 7, seed = 17) {
  const rnd = mulberry32(seed);
  const pts = [];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pts.push([(cx + 0.18 + 0.64 * rnd()) / cells, (cy + 0.18 + 0.64 * rnd()) / cells]);
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      let f1 = 10, f2 = 10;
      const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const gx = (cx + ox + cells) % cells, gy = (cy + oy + cells) % cells;
          const p = pts[gy * cells + gx];
          let dx = p[0] + Math.round((cx + ox - gx) / cells) * 0 - u;
          let dy = p[1] - v;
          // wrap into [-0.5, 0.5] for seamless tiling
          dx -= Math.round(dx); dy -= Math.round(dy);
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
        }
      }
      const edge = f2 - f1;
      // thin bright ridge + softer halo, plus a broad luminance drift
      const line = Math.exp(-edge * edge * 2200);
      const halo = Math.exp(-edge * edge * 200) * 0.18;
      const drift = 0.82 + 0.18 * Math.sin(u * Math.PI * 4 + 1.2) * Math.cos(v * Math.PI * 3);
      const a = Math.min(1, (line + halo) * drift);
      const i = (y * size + x) * 4;
      data[i] = 225; data[i + 1] = 246; data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Small-amplitude ripple normal map for the water sheet (sum of directional waves). */
export function makeRippleNormalTexture(size = 256) {
  const waves = [
    [1.0, 0.35, 3.0, 0.55], [-0.7, 1.0, 4.0, 0.35],
    [0.4, -1.0, 6.0, 0.22], [-1.0, -0.4, 8.0, 0.14], [0.9, 0.8, 11.0, 0.08],
  ];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2;
      let dx = 0, dy = 0;
      for (const [wx, wy, f, a] of waves) {
        const c = Math.cos(u * wx * f + v * wy * f) * a * f;
        dx += c * wx; dy += c * wy;
      }
      const nx = -dx * 0.10, ny = -dy * 0.10, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      data[i] = Math.round((nx / l * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny / l * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz / l * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
