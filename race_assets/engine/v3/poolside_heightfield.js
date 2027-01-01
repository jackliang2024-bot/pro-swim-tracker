// Adapted from mike007jd/poolside-club src/ripples.js (used with the author's permission).
// The damped height-field stencil, Wasm ABI, texture packing and JS fallback are retained;
// AquaTrack supplies world-space swimmer contacts instead of the original game controller.

export const POOLSIDE_GRID = 144;
export const POOLSIDE_SCALE = 48;

const N = POOLSIDE_GRID;
const S = POOLSIDE_SCALE;
const clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;

function solver(bytes) {
  if (!bytes || N !== 144 || S !== 48) return null;
  try {
    return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  } catch {
    return null;
  }
}

export class PoolsideHeightField {
  constructor(bytes = null) {
    const fast = solver(bytes);
    this.fast = fast;
    const grid = (key, n = N * N) => fast
      ? new Float32Array(fast.memory.buffer, fast[key].value, n)
      : new Float32Array(n);
    this.height = grid('height');
    this.velocity = grid('velocity');
    this.froth = grid('foam');
    this.drag = grid('drag', fast ? 9 * N : N * N);
    this.pixels = fast
      ? new Uint8Array(fast.memory.buffer, fast.pixels.value, N * N * 4)
      : new Uint8Array(N * N * 4);
    this.texels = new Uint32Array(this.pixels.buffer, this.pixels.byteOffset, N * N);
    this.calm = new Uint32Array(Uint8Array.of(128, 128, 128, 0).buffer)[0];
    this.texels.fill(this.calm);
    this.buffers = [this.height, this.velocity, this.froth];
    this.seed = 6642;
    this.center = 600;
    this.revision = 0;
    this.lo = N;
    this.hi = 0;
    this.paintedLo = N;
    this.paintedHi = 0;
    this.packed = true;
    this.dirty = false;
    for (let z = 0; z < this.drag.length / N; z++) {
      for (let x = 0; x < N; x++) {
        this.drag[z * N + x] = clamp(Math.min(x, z, N - x - 1, N - z - 1) * 0.123, 0, 0.955);
      }
    }
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  shift(z) {
    const c = Math.round(z * S);
    const rows = c - this.center;
    const skip = rows * N;
    if (!skip) return;
    this.center = c;
    if (this.lo >= this.hi) return;
    const prevLo = this.lo;
    const prevHi = this.hi;
    this.lo = Math.max(0, this.lo - rows);
    this.hi = Math.min(N, this.hi - rows);
    if (this.lo >= this.hi) this.lo = N, this.hi = 0;
    this.dirty = true;
    this.packed = false;
    if (this.fast) {
      this.fast.shift(skip);
      return;
    }
    if (this.lo >= this.hi) {
      const s0 = prevLo * N;
      const e0 = prevHi * N;
      this.height.fill(0, s0, e0);
      this.velocity.fill(0, s0, e0);
      this.froth.fill(0, s0, e0);
      return;
    }
    if (skip > 0) {
      const srcStart = Math.max(prevLo, rows) * N;
      const srcEnd = prevHi * N;
      const dstStart = this.lo * N;
      const zStart = Math.max(prevLo, this.hi) * N;
      const zEnd = prevHi * N;
      for (const buf of this.buffers) {
        buf.copyWithin(dstStart, srcStart, srcEnd);
        if (zStart < zEnd) buf.fill(0, zStart, zEnd);
      }
    } else {
      const srcStart = prevLo * N;
      const srcEnd = Math.min(prevHi, N + rows) * N;
      const dstStart = this.lo * N;
      const zStart = prevLo * N;
      const zEnd = Math.min(prevHi, this.lo) * N;
      for (const buf of this.buffers) {
        buf.copyWithin(dstStart, srcStart, srcEnd);
        if (zStart < zEnd) buf.fill(0, zStart, zEnd);
      }
    }
  }

  impulse(x, z, r, amount, foam, vx, vz) {
    if (Math.abs(amount) < 0.00001 && foam < 0.001) return;
    const X = x * S + N * 0.5;
    const Z = z * S + N * 0.5;
    const R = Math.max(0.001, r * S);
    const ir = 1 / R;
    const top = Math.max(1, Math.ceil(Z - R));
    const end = Math.min(N - 1, Math.floor(Z + R) + 1);
    const left = Math.max(1, Math.ceil(X - R));
    const right = Math.min(N - 2, Math.floor(X + R));
    if (top >= end || left > right) return;
    this.lo = Math.min(this.lo, top);
    this.hi = Math.max(this.hi, end);
    this.dirty = true;
    this.packed = false;
    if (this.fast) {
      this.seed = this.fast.impulse(X, Z, R, amount, foam, vx, vz, this.seed) >>> 0;
      return;
    }
    for (let j = top; j < end; j++) {
      for (let i = left; i <= right; i++) {
        const dx = (i - X) * ir;
        const dz = (j - Z) * ir;
        const d = dx * dx + dz * dz;
        if (d >= 1) continue;
        const k = i + j * N;
        const response = (1 - d) * (1 - d);
        this.velocity[k] += amount * response * (4 * d - 1 + 1.75 * (vx * dx + vz * dz));
        this.froth[k] = Math.min(1, this.froth[k] + foam * response * (0.29 + 0.98 * this.random()));
      }
    }
  }

  step(centerZ, emit) {
    this.shift(centerZ);
    emit(this);
    if (this.lo >= this.hi) {
      if (this.dirty) this.revision++;
      return;
    }
    this.revision++;
    this.lo = Math.max(0, this.lo - 1);
    this.hi = Math.min(N, this.hi + 1);
    const r0 = Math.max(1, this.lo);
    const r1 = Math.min(N - 1, this.hi);
    if (this.fast && r1 - r0 >= 56) {
      this.fast.advance();
      this.packed = true;
      this.dirty = false;
      this.paintedLo = Math.max(1, this.lo - 1) * N;
      this.paintedHi = Math.min(N - 1, this.hi + 1) * N;
      return;
    }
    this.dirty = true;
    this.packed = false;
    if (this.fast) {
      for (let j = r0; j < r1; j++) {
        const row = j * N;
        const dRow = (j < 8 ? j : j < N - 8 ? 8 : N - 1 - j) * N;
        for (let i = 0; i < N; i++) {
          const k = row + i;
          const lap = this.height[k - 1] + this.height[k + 1] + this.height[k - N] + this.height[k + N] - 4 * this.height[k];
          const v = (this.velocity[k] + 0.287 * lap) * this.drag[dRow + i];
          this.velocity[k] = v < -0.024 ? -0.024 : v > 0.024 ? 0.024 : v;
        }
      }
    } else {
      const start = r0 * N;
      const end = r1 * N;
      for (let k = start; k < end; k++) {
        const lap = this.height[k - 1] + this.height[k + 1] + this.height[k - N] + this.height[k + N] - 4 * this.height[k];
        const v = (this.velocity[k] + 0.287 * lap) * this.drag[k];
        this.velocity[k] = v < -0.024 ? -0.024 : v > 0.024 ? 0.024 : v;
      }
    }
    const start = r0 * N;
    const end = r1 * N;
    for (let k = start; k < end; k++) {
      const h = (this.height[k] + this.velocity[k]) * 0.982;
      this.height[k] = h < -0.049 ? -0.049 : h > 0.049 ? 0.049 : h;
      this.froth[k] *= 0.934;
    }
  }

  texture() {
    if (!this.packed) {
      this.packed = true;
      this.dirty = false;
      if (this.lo >= this.hi) {
        if (this.paintedLo < this.paintedHi) this.texels.fill(this.calm, this.paintedLo, this.paintedHi);
        this.paintedLo = N;
        this.paintedHi = 0;
      } else {
        const r0 = Math.max(1, this.lo - 1);
        const r1 = Math.min(N - 1, this.hi + 1);
        const start = r0 * N;
        const end = r1 * N;
        if (this.paintedLo < start) this.texels.fill(this.calm, this.paintedLo, Math.min(start, this.paintedHi));
        if (this.paintedHi > end) this.texels.fill(this.calm, Math.max(end, this.paintedLo), this.paintedHi);
        this.paintedLo = start;
        this.paintedHi = end;
        if (this.fast && r1 - r0 >= 64) this.fast.pack();
        else {
          for (let k = start; k < end; k++) {
            const j = k * 4;
            const r = 128 + (this.height[k - 1] - this.height[k + 1]) * 3120;
            const g = 128 + (this.height[k - N] - this.height[k + N]) * 3120;
            const b = 128 + this.height[k] * 2550;
            this.pixels[j] = r < 0 ? 0 : r > 255 ? 255 : r;
            this.pixels[j + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
            this.pixels[j + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
            this.pixels[j + 3] = this.froth[k] * 255;
          }
        }
      }
    } else if (this.dirty) {
      this.dirty = false;
    }
    return this.center / S;
  }

  reset(centerZ = 0) {
    if (this.lo < this.hi) {
      const s0 = this.lo * N;
      const e0 = this.hi * N;
      this.height.fill(0, s0, e0);
      this.velocity.fill(0, s0, e0);
      this.froth.fill(0, s0, e0);
    }
    if (this.paintedLo < this.paintedHi) this.texels.fill(this.calm, this.paintedLo, this.paintedHi);
    this.lo = N;
    this.hi = 0;
    this.paintedLo = N;
    this.paintedHi = 0;
    this.packed = true;
    this.dirty = false;
    this.center = Math.round(centerZ * S);
    this.seed = 6642;
    this.revision++;
  }

  energy() {
    let height = 0;
    let foam = 0;
    for (let k = 0; k < N * N; k++) {
      height += Math.abs(this.height[k]);
      foam += this.froth[k];
    }
    return { height, foam };
  }
}

export async function loadPoolsideSolver(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await response.arrayBuffer();
  } catch {
    return null;
  }
}
