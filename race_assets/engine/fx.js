import * as THREE from 'three';

function makeDiscTexture(soft = false) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  if (soft) {
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(215,245,255,0.55)');
    g.addColorStop(1, 'rgba(190,235,255,0)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.32, 'rgba(245,252,255,0.82)');
    g.addColorStop(0.68, 'rgba(225,246,255,0.32)');
    g.addColorStop(1, 'rgba(210,240,255,0)');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function mulberry32fx(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRingTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,0)');
  g.addColorStop(0.52, 'rgba(255,255,255,0.02)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.82, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.94, 'rgba(255,255,255,0.22)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  // Mottled foam speckles around the ring band so it reads as broken white water, not a solid hoop
  const rnd = mulberry32fx(99173);
  for (let i = 0; i < 180; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 44 + (rnd() - 0.5) * 20;
    const x = 64 + Math.cos(a) * rr, y = 64 + Math.sin(a) * rr;
    const rad = 1.5 + rnd() * 4.2;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const al = 0.12 + rnd() * 0.3;
    rg.addColorStop(0, `rgba(255,255,255,${al})`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export class WaterFX {
  constructor(scene, max = 520) {
    this.max = max;
    // Preallocated particle pool — fixed length, O(1) ring-slot recycling, zero per-frame allocations.
    this.parts = new Array(max);
    for (let i = 0; i < max; i++) {
      this.parts[i] = { active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 0.08, r: 0.85, g: 0.97, b: 1, bubble: false, colored: false };
    }
    this._slot = 0;
    this._seed = 20261231;
    this.activeCount = 0;
    this.density = 1;

    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.siz = new Float32Array(max);
    this.alp = new Float32Array(max);
    this.knd = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(this.knd, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: makeDiscTexture(false) }, uPixelRatio: { value: 1 } },
      vertexShader: `
        attribute float size; attribute float aAlpha; attribute float aKind;
        uniform float uPixelRatio;
        varying vec3 vCol; varying float vA; varying float vKind;
        void main(){
          vCol = color; vKind = aKind;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(0.25, -mv.z);
          float ps = size * uPixelRatio * (390.0 / dist);
          gl_PointSize = clamp(ps, 1.2, 54.0 * uPixelRatio);
          float closeFade = smoothstep(0.22, 0.95, dist);
          vA = aAlpha * mix(0.32, 1.0, closeFade);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uTex; varying vec3 vCol; varying float vA; varying float vKind;
        void main(){
          if (vKind > 0.5) {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float r2 = dot(p, p);
            if (r2 > 1.0) discard;
            float r = sqrt(r2);
            float rim = smoothstep(0.44, 0.86, r) * (1.0 - smoothstep(0.88, 1.0, r));
            float body = (1.0 - r2) * 0.16;
            float spec = 1.0 - smoothstep(0.0, 0.28, length(p - vec2(-0.32, -0.34)));
            float a = (rim * 0.78 + body + spec * 0.65) * vA;
            if (a < 0.02) discard;
            gl_FragColor = vec4(mix(vCol, vec3(1.0), min(1.0, spec)), a);
          } else {
            vec4 t = texture2D(uTex, gl_PointCoord);
            float a = t.a * vA * 0.92;
            if (a < 0.02) discard;
            gl_FragColor = vec4(vCol, a);
          } }`,
      transparent: true, depthWrite: false, vertexColors: true, blending: THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.dropTex = makeDiscTexture(false);

    // Expanding surface foam rings (single instanced draw call, additive brightness fade).
    this.maxRings = 96;
    this.rings = new Array(this.maxRings);
    for (let i = 0; i < this.maxRings; i++) {
      this.rings[i] = { active: false, x: 0, z: 0, y: 0.04, age: 0, life: 1, r0: 0.2, r1: 2, strength: 0.7 };
    }
    this._ringSlot = 0;
    const rGeo = new THREE.PlaneGeometry(2, 2);
    rGeo.rotateX(-Math.PI / 2);
    this.ringAlpha = new Float32Array(this.maxRings);
    rGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(this.ringAlpha, 1));
    const rMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: makeRingTexture() } },
      vertexShader: `
        attribute float aAlpha; varying vec2 vUv; varying float vAlpha;
        void main() {
          vUv = uv; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec2 vUv; varying float vAlpha;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vAlpha;
          if (a < 0.008) discard;
          gl_FragColor = vec4(0.92, 0.98, 1.0, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    });
    this.ringMesh = new THREE.InstancedMesh(rGeo, rMat, this.maxRings);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 4;
    this._dummy = new THREE.Object3D();
    this._dummy.scale.set(0, 0, 0);
    this._dummy.updateMatrix();
    for (let i = 0; i < this.maxRings; i++) this.ringMesh.setMatrixAt(i, this._dummy.matrix);
    this.ringMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.ringMesh);
  }

  _rnd() {
    this._seed = (this._seed + 0x6D2B79F5) | 0;
    let t = Math.imul(this._seed ^ (this._seed >>> 15), 1 | this._seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  setPixelRatio(pr) {
    const u = this.points.material.uniforms.uPixelRatio;
    if (u) u.value = pr || 1;
  }

  spawn(x, y, z, n, opt = {}) {
    const { spread = 0.6, up = 2.2, forward = 0, color = null, size = 0.09, life = 0.75, bubble = false, dirX = 0, dirZ = 0, jet = 0 } = opt;
    const colored = !!color;
    const cr = color ? color[0] : (bubble ? 0.78 : 0.93);
    const cg = color ? color[1] : (bubble ? 0.96 : 0.985);
    const cb = 1.0;
    const count = Math.max(1, Math.round(n * (this.density || 1)));
    for (let i = 0; i < count; i++) {
      const p = this.parts[this._slot];
      this._slot = (this._slot + 1) % this.max;
      const a = this._rnd() * Math.PI * 2, r = this._rnd() * spread;
      const cs = Math.cos(a), sn = Math.sin(a);
      const jf = jet * (0.55 + this._rnd() * 0.85);
      p.active = true;
      p.x = x + cs * r; p.y = y + (this._rnd() - 0.5) * 0.08; p.z = z + sn * r;
      p.vx = cs * r * 2.2 + forward * (0.5 + this._rnd()) + dirX * jf;
      p.vy = bubble ? 0.35 + this._rnd() * 0.45 : up * (0.35 + this._rnd() * 0.75);
      p.vz = sn * r * 2.2 + dirZ * jf;
      p.age = 0; p.life = life * (0.6 + this._rnd() * 0.7);
      p.size = size * (0.55 + this._rnd() * 0.9);
      p.r = cr; p.g = cg; p.b = cb; p.bubble = bubble; p.colored = colored;
    }
  }

  ring(x, z, opt = {}) {
    const r = this.rings[this._ringSlot];
    this._ringSlot = (this._ringSlot + 1) % this.maxRings;
    r.active = true;
    r.x = x; r.z = z; r.y = opt.y !== undefined ? opt.y : 0.042;
    r.age = 0; r.life = opt.life || 1.0;
    r.r0 = opt.r0 !== undefined ? opt.r0 : 0.25;
    r.r1 = opt.r1 !== undefined ? opt.r1 : 2.0;
    r.strength = opt.strength !== undefined ? opt.strength : 0.65;
  }

  update(dt, gravity = 9.8, writeBuffers = true) {
    const parts = this.parts, pos = this.pos, col = this.col, siz = this.siz;
    let k = 0;
    for (let i = 0, n = parts.length; i < n; i++) {
      const p = parts[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; continue; }
      if (p.bubble) {
        p.vx *= 0.97; p.vz *= 0.97; p.vy = Math.min(0.75, p.vy + 0.4 * dt);
      } else {
        p.vy -= gravity * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.bubble && p.y > -0.03) { p.active = false; continue; }
      if (!p.bubble && p.y < -0.05 && p.vy < 0) { p.active = false; continue; }
      if (writeBuffers) {
        const fade = Math.max(0, 1 - p.age / p.life);
        const i3 = k * 3;
        pos[i3] = p.x; pos[i3 + 1] = p.y; pos[i3 + 2] = p.z;
        col[i3] = p.r; col[i3 + 1] = p.g; col[i3 + 2] = p.b;
        siz[k] = p.size * (p.bubble ? 0.9 + 0.3 * (1 - fade) : 0.65 + 0.55 * fade);
        this.knd[k] = p.bubble ? 1 : 0;
        this.alp[k] = p.bubble ? Math.min(0.85, fade * 1.4) * 0.85 : Math.min(0.9, fade * 1.35);
      }
      k++;
    }
    this.activeCount = k;

    const d = this._dummy, ra = this.ringAlpha;
    const rings = this.rings;
    for (let i = 0; i < this.maxRings; i++) {
      const r = rings[i];
      if (r.active) {
        r.age += dt;
        if (r.age >= r.life) r.active = false;
      }
      if (!writeBuffers) continue;
      if (!r.active) {
        d.position.set(0, -50, 0); d.scale.set(0, 0, 0); d.updateMatrix();
        this.ringMesh.setMatrixAt(i, d.matrix);
        ra[i] = 0;
        continue;
      }
      const u = r.age / r.life;
      const inv = 1 - u;
      const radius = r.r0 + (r.r1 - r.r0) * (1 - inv * inv);
      const a = r.strength * Math.pow(inv, 1.25);
      d.position.set(r.x, r.y, r.z);
      d.scale.set(Math.max(0.001, radius), 1, Math.max(0.001, radius));
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      this.ringMesh.setMatrixAt(i, d.matrix);
      ra[i] = a;
    }
    if (writeBuffers) {
      const g = this.points.geometry;
      g.setDrawRange(0, Math.min(this.max, k));
      g.attributes.position.needsUpdate = true;
      g.attributes.color.needsUpdate = true;
      g.attributes.size.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
      g.attributes.aKind.needsUpdate = true;
      this.ringMesh.instanceMatrix.needsUpdate = true;
      this.ringMesh.geometry.attributes.aAlpha.needsUpdate = true;
    }
  }

  clear() {
    for (let i = 0; i < this.max; i++) this.parts[i].active = false;
    for (let i = 0; i < this.maxRings; i++) this.rings[i].active = false;
    this._slot = 0; this._ringSlot = 0; this._seed = 20261231; this.activeCount = 0;
    this.update(0, 9.8, true);
  }
}

// ---------------- Professional LED race clock / scoreboard ----------------
function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class BoardDisplay {
  constructor(scene) {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 1024;
    this.canvas = c;
    this.ctx = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });

    // Wall-mounted timing board above the finish touchpads, facing the start end (-X)
    const board = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 3.55, 7.25),
      new THREE.MeshStandardMaterial({ color: 0x0b1526, metalness: 0.55, roughness: 0.35 }),
    );
    board.add(frame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 3.3), this.mat);
    screen.rotation.y = -Math.PI / 2;
    screen.position.x = -0.115;
    board.add(screen);
    const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 3.3), this.mat);
    screenBack.rotation.y = Math.PI / 2;
    screenBack.position.x = 0.115;
    board.add(screenBack);
    board.position.set(25.45, 4.15, 0);
    scene.add(board);
    this.board = board;

    this.update({ clock: '0:00.00', event: '100 M FREESTYLE', status: 'READY', racers: [] });
  }

  attachVenueScreen(root) {
    root.traverse((o) => {
      if (o.isMesh && o.name === 'Scoreboard_Screens') {
        o.material = this.mat;
      }
    });
  }

  update({ clock, event, status, racers, unit = 'm', lights = null }) {
    const rows = racers.slice(0, 4);
    const lk = lights ? lights.join(',') : '';
    const sig = clock + '|' + event + '|' + status + '|' + unit + '|' + lk + '|' + rows.map((r) =>
      `${r.laneNo}:${r.name}:${(r.color || '').slice(1)}:${Math.round((r.progress || 0) * 400)}:${r.finished ? 1 : 0}:${r.time}:${r.distance}:${r.gapTxt || ''}:${r.rank || 0}`
    ).join(';');
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    const ctx = this.ctx, W = 1024, H = 512;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#050d19'); bg.addColorStop(1, '#091a2e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // Fine LED pixel matrix (pre-rendered into a tiny repeating pattern once)
    if (!this._ledPattern) {
      const pc = document.createElement('canvas'); pc.width = 4; pc.height = 4;
      const pctx = pc.getContext('2d');
      pctx.fillStyle = 'rgba(56,189,248,0.045)'; pctx.fillRect(0, 0, 4, 2);
      pctx.fillRect(0, 0, 2, 4);
      this._ledPattern = ctx.createPattern(pc, 'repeat');
    }
    ctx.fillStyle = this._ledPattern; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#155e75'; ctx.lineWidth = 3; rrPath(ctx, 10, 10, W - 20, H - 20, 14); ctx.stroke();
    const hdr = ctx.createLinearGradient(12, 12, W - 12, 78);
    hdr.addColorStop(0, '#0c2d48'); hdr.addColorStop(1, '#083344');
    ctx.fillStyle = hdr; rrPath(ctx, 12, 12, W - 24, 66, 12); ctx.fill();

    ctx.font = 'bold 27px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#67e8f9'; ctx.textAlign = 'left';
    ctx.fillText('AQUATRACK  ·  NATATORIUM', 30, 54);

    // Start signal LED trio (red / amber / green) on header right
    const lset = lights || (status === 'RACING' ? [false, false, true] : [true, false, false]);
    const cols = ['#ef4444', '#fbbf24', '#22c55e'];
    for (let i = 0; i < 3; i++) {
      const cx = W - 262 + i * 34, cy = 45, on = !!lset[i];
      ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = on ? cols[i] : '#142236';
      if (on) { ctx.shadowColor = cols[i]; ctx.shadowBlur = 16; }
      ctx.fill(); ctx.shadowBlur = 0;
      ctx.lineWidth = 1.5; ctx.strokeStyle = on ? '#ffffff' : '#2c3e57'; ctx.stroke();
    }
    ctx.textAlign = 'right';
    ctx.font = 'bold 25px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = status === 'RACING' ? '#4ade80' : (status === 'FINISH' ? '#fbbf24' : '#fbbf24');
    ctx.fillText(status, W - 30, 54);

    ctx.textAlign = 'center';
    ctx.font = 'bold 25px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText(event, W / 2, 106);
    ctx.font = 'bold 112px "Consolas", "Segoe UI", monospace';
    ctx.fillStyle = '#f0fdff';
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 24;
    ctx.fillText(clock, W / 2, 214);
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#1e3a5f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(34, 240); ctx.lineTo(W - 34, 240); ctx.stroke();

    const roomy = rows.length <= 2;
    const rowH = roomy ? 104 : 62;
    const y0 = roomy ? 300 : 284;
    rows.forEach((r, i) => {
      const y = y0 + i * rowH;
      const accent = r.color || '#38bdf8';
      // Row panel
      ctx.fillStyle = 'rgba(14, 34, 58, 0.72)';
      rrPath(ctx, 28, y - 38, W - 56, rowH - 14, 12); ctx.fill();

      // Rank circle
      ctx.beginPath(); ctx.arc(64, y, 22, 0, Math.PI * 2);
      ctx.fillStyle = r.rank === 1 ? '#fbbf24' : (r.rank === 2 ? '#94a3b8' : '#1e3a5f');
      ctx.fill();
      ctx.font = 'bold 24px "Consolas", Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = r.rank ? '#08131f' : '#67e8f9';
      ctx.fillText(String(r.rank || i + 1), 64, y + 8);

      // Lane pill
      ctx.fillStyle = accent; rrPath(ctx, 100, y - 19, 52, 38, 8); ctx.fill();
      ctx.font = '900 23px "Consolas", Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#04121f'; ctx.fillText('L' + r.laneNo, 126, y + 8);

      // Name + progress bar stacked on roomy layout
      ctx.textAlign = 'left';
      ctx.font = 'bold 25px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(String(r.name || '').slice(0, 18), 168, roomy ? y - 6 : y + 8);

      const bx = roomy ? 168 : 430, bw = roomy ? 470 : 270;
      const by = roomy ? y + 10 : y - 12;
      ctx.fillStyle = '#0a1d33'; rrPath(ctx, bx, by, bw, 14, 7); ctx.fill();
      ctx.fillStyle = accent; rrPath(ctx, bx, by, Math.max(6, bw * Math.min(1, r.progress || 0)), 14, 7); ctx.fill();

      if (r.gapTxt && !r.finished) {
        ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = r.rank === 1 ? '#4ade80' : '#fbbf24';
        ctx.textAlign = 'left';
        ctx.fillText(r.gapTxt, roomy ? 660 : 712, roomy ? y + 23 : y + 7);
      }

      ctx.textAlign = 'right';
      ctx.font = roomy ? 'bold 36px "Consolas", monospace' : 'bold 28px "Consolas", monospace';
      ctx.fillStyle = r.finished ? '#4ade80' : '#e0f2fe';
      ctx.fillText(r.finished ? r.time : `${Math.round((r.progress || 0) * (r.distance || 0))}${unit}`, W - 50, roomy ? y + 12 : y + 9);
    });

    // Bottom telemetry footer strip (uses lower band that used to be blank)
    if (roomy) {
      ctx.fillStyle = '#0b2239'; rrPath(ctx, 28, 462, W - 56, 30, 8); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(40, 473, 8, 8);
      ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif'; ctx.fillStyle = '#7dd3fc'; ctx.textAlign = 'left';
      ctx.fillText('LIVE TIMING & TELEMETRY  ·  TOUCHPAD SYNC', 58, 483);
      ctx.textAlign = 'right'; ctx.fillStyle = '#64748b';
      ctx.fillText('AQUATRACK 3D', W - 44, 483);
    }
    this.tex.needsUpdate = true;
  }
}

export function fmtClock(s) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const cs = Math.round(s * 100);
  const m = Math.floor(cs / 6000);
  const r = (cs - m * 6000) / 100;
  return m + ':' + r.toFixed(2).padStart(5, '0');
}
