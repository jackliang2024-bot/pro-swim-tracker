import * as THREE from 'three';
import { BoardDisplay } from '../fx.js?v=11';
import { PoolsideWaterSystem } from './poolside_water.js?v=10';

export const POOL_HALF_L = 25;
export const LANE_W = 2.5;
export const LANE_Z = [-8.75, -6.25, -3.75, -1.25, 1.25, 3.75, 6.25, 8.75];

/**
 * Verified alignment for azure_swimming_pool_pripyat.glb:
 *  water_1/Object_6 -> X [-25,25], Y ~0, Z [-16.8,18.0]
 *  lane divider ropes -> X [-24.3,24.9], Z [-10.14,10.13] (8 lanes @ 2.5m)
 */
export async function buildVenue(scene, loader, renderer) {
  const gltf = await loader.loadAsync('./race_assets/azure_swimming_pool_pripyat.glb?v=4');
  const root = gltf.scene;
  const maxAniso = renderer && renderer.capabilities ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  root.rotation.y = Math.PI / 2;
  root.scale.set(1, 1, 50 / 53.0);
  root.position.set(-11.32, 0.60, 0.60);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const nm = o.name || '';
    // Hide the primitive original water sheet, the tiny diving board, and the original
    // lane dividers whose floats are 0.597 m in diameter (5x real competition size).
    if (nm === 'Object_6' || nm === 'Object_32' ||
        ['Object_34', 'Object_35', 'Object_36', 'Object_37', 'Object_38'].includes(nm)) {
      o.visible = false; return;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      m.side = THREE.DoubleSide;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
        if (m[k]) m[k].anisotropy = maxAniso;
      }
      if (m.envMapIntensity !== undefined) m.envMapIntensity = (m.metalness || 0) > 0.4 ? 0.95 : 0.36;
    }
  });
  scene.add(root);

  const decor = new THREE.Group();
  decor.name = 'Competition fittings';

  // Poolside Club height-field waves, real scene-color/depth refraction and mirrored reflection.
  const waterSystem = await PoolsideWaterSystem.create(renderer, {
    waterY: 0.015, width: 50, depth: 20.4, floorY: -1.855,
  });
  const water = waterSystem.mesh;
  decor.add(water);

  // Dark lane-bottom stripes for visual depth / perspective
  const bottom = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 20.4),
    new THREE.MeshBasicMaterial({ color: 0x0a3e63, transparent: true, opacity: 0.42, depthWrite: false })
  );
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.set(0, -1.9, 0);
  decor.add(bottom);
  decor.add(waterSystem.causticFloor);

  // --- Competition lane ropes: real FINA scale (0.09 m float diameter, 0.16 m pitch) ---
  const ropeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.085, 10);
  ropeGeo.rotateZ(Math.PI / 2);
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 });
  const ropesFull = new THREE.Group();
  ropesFull.name = 'Full 50m lane ropes';
  {
    const perColor = 9 * 200;
    const blueFloats = new THREE.InstancedMesh(ropeGeo, blueMat, perColor);
    const whiteFloats = new THREE.InstancedMesh(ropeGeo, whiteMat, perColor);
    const dummy = new THREE.Object3D();
    let bi = 0, wi = 0;
    for (let line = 0; line < 9; line++) {
      const lz = -10 + line * 2.5;
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 49.6, 6),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 })
      );
      cable.rotation.z = Math.PI / 2;
      cable.position.set(0, 0.02, lz);
      ropesFull.add(cable);
      for (let k = 0; k < 310; k++) {
        dummy.position.set(-24.75 + k * 0.16, 0.02, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (k % 2 === 0) blueFloats.setMatrixAt(bi++, dummy.matrix);
        else whiteFloats.setMatrixAt(wi++, dummy.matrix);
      }
    }
    blueFloats.count = bi; whiteFloats.count = wi;
    blueFloats.instanceMatrix.needsUpdate = true; whiteFloats.instanceMatrix.needsUpdate = true;
    ropesFull.add(blueFloats, whiteFloats);
  }
  decor.add(ropesFull);

  // --- Short-course movable bulkhead (used only for SCM / SCY; LCM keeps full 50m pool untouched) ---
  const shortCourseCache = {};
  function buildShortCourse(course, lapMeters) {
    if (shortCourseCache[course]) return shortCourseCache[course];
    const wallFaceX = -24.13 + lapMeters;
    const grp = new THREE.Group();
    grp.name = course + ' bulkhead';
    const bulkMat = new THREE.MeshStandardMaterial({ color: 0xd9eefb, roughness: 0.45, metalness: 0.04 });
    const wallPanel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 20.4), bulkMat);
    wallPanel.position.set(wallFaceX + 0.25, -0.55, 0);
    grp.add(wallPanel);

    const capMat = new THREE.MeshStandardMaterial({ color: 0x143d6b, roughness: 0.5 });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.10, 20.9), capMat);
    cap.position.set(wallFaceX + 0.25, 0.60, 0);
    grp.add(cap);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.3, emissive: 0x0891b2, emissiveIntensity: 0.25 });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 20.9), trimMat);
    trim.position.set(wallFaceX - 0.15, 0.63, 0);
    grp.add(trim);

    const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const markMat = new THREE.MeshBasicMaterial({ color: 0x0b2540, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const z = LANE_Z[i];
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 2.18), padMat);
      pad.position.set(wallFaceX - 0.03, 0.30, z);
      grp.add(pad);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 2.18), blueMat);
      rim.position.set(wallFaceX - 0.03, 0.63, z);
      grp.add(rim);
      // Wall "T" target markings facing the approaching swimmer (-X side of bulkhead)
      const stem = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.22), markMat);
      stem.rotation.y = -Math.PI / 2;
      stem.position.set(wallFaceX - 0.004, -0.93, z);
      grp.add(stem);
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.24), markMat);
      cross.rotation.y = -Math.PI / 2;
      cross.position.set(wallFaceX - 0.005, -1.48, z);
      grp.add(cross);
    }

    // Touchpad top LED strips on bulkhead (per lane, cloned material for independent flashes)
    const scStripMats = [];
    for (let i = 0; i < 8; i++) {
      const sm = new THREE.MeshStandardMaterial({ color: 0x0e7490, emissive: 0x38bdf8, emissiveIntensity: 0.2, roughness: 0.3 });
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 2.1), sm);
      st.position.set(wallFaceX - 0.03, 0.652, LANE_Z[i]);
      grp.add(st);
      scStripMats.push(sm);
    }
    grp.userData.stripMats = scStripMats;

    // Backstroke 5m pennant flags before the bulkhead (single vertex-colored mesh)
    const flagX = wallFaceX - 5.0;
    const strMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const fString = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 21.2, 5), strMat);
    fString.rotation.x = Math.PI / 2;
    fString.position.set(flagX, 1.88, 0);
    grp.add(fString);
    for (const zPost of [-10.6, 10.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 2.4, 8), metal);
      post.position.set(flagX, 0.75, zPost);
      grp.add(post);
    }
    const posArr = [], colArr = [];
    const palette = [[0.13, 0.83, 0.93], [0.96, 0.99, 1.0], [0.13, 0.83, 0.93], [0.23, 0.51, 0.96]];
    for (let k = 0; k < 52; k++) {
      const z = -10.1 + k * 0.4;
      const c = palette[k % palette.length];
      posArr.push(flagX, 1.88, z - 0.14, flagX, 1.88, z + 0.14, flagX, 1.56, z);
      for (let v = 0; v < 3; v++) colArr.push(c[0], c[1], c[2]);
    }
    const penGeo = new THREE.BufferGeometry();
    penGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    penGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    const penMesh = new THREE.Mesh(penGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    grp.add(penMesh);

    // Short-course lane ropes spanning start wall to bulkhead only
    const ropesShort = new THREE.Group();
    const xA = -24.13, xB = wallFaceX - 0.02;
    const span = xB - xA;
    const maxFloatsPerColor = 9 * 160;
    const bf = new THREE.InstancedMesh(ropeGeo, blueMat, maxFloatsPerColor);
    const wf = new THREE.InstancedMesh(ropeGeo, whiteMat, maxFloatsPerColor);
    const d = new THREE.Object3D();
    let bi = 0, wi = 0;
    for (let line = 0; line < 9; line++) {
      const lz = -10 + line * 2.5;
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, span, 6), strMat);
      cable.rotation.z = Math.PI / 2;
      cable.position.set((xA + xB) / 2, 0.02, lz);
      ropesShort.add(cable);
      const nF = Math.floor(span / 0.16);
      for (let k = 0; k < nF; k++) {
        d.position.set(xA + 0.08 + k * 0.16, 0.02, lz);
        d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix();
        if (k % 2 === 0 && bi < maxFloatsPerColor) bf.setMatrixAt(bi++, d.matrix);
        else if (k % 2 === 1 && wi < maxFloatsPerColor) wf.setMatrixAt(wi++, d.matrix);
      }
    }
    bf.count = bi; wf.count = wi;
    bf.instanceMatrix.needsUpdate = true; wf.instanceMatrix.needsUpdate = true;
    ropesShort.add(bf, wf);

    grp.visible = false; ropesShort.visible = false;
    decor.add(grp, ropesShort);
    shortCourseCache[course] = { grp, ropes: ropesShort, lapMeters, wallFaceX };
    return shortCourseCache[course];
  }

  // --- Starting blocks at the -X end, set back from the wall to leave a clear climb-out deck ---

  const metal = new THREE.MeshStandardMaterial({ color: 0x9cb4c6, metalness: 0.6, roughness: 0.35 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x143d6b, roughness: 0.45 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x1d4f8c, roughness: 0.62 });
  const touchMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 });
  const numCanvas = (n) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d2c50'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 84px "Segoe UI", Arial'; ctx.textAlign = 'center';
    ctx.fillText(String(n), 64, 94);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
  };
  const blockLightBars = [];
  const negStripMats = [], posStripMats = [];
  for (let i = 0; i < 8; i++) {
    const z = LANE_Z[i];
    const blk = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.50, 0.62), metal);
    ped.position.set(0, 0.75, 0); blk.add(ped);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.84), deckMat);
    base.position.set(0, 0.06, 0); blk.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.10, 0.86), topMat);
    top.position.set(0.05, 1.55, 0); top.rotation.z = -0.10; blk.add(top);
    // grip rails at the rear
    for (const dz of [-0.32, 0.32]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), metal);
      rail.position.set(-0.26, 1.75, dz); rail.rotation.z = -0.28; blk.add(rail);
    }
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26),
      new THREE.MeshBasicMaterial({ map: numCanvas(i + 1), toneMapped: false }));
    badge.rotation.y = Math.PI / 2; badge.position.set(0.285, 1.05, 0); blk.add(badge);
    // Per-lane start/finish status LED light bar above lane badge
    const bm = new THREE.MeshStandardMaterial({ color: 0x164e63, emissive: 0x22d3ee, emissiveIntensity: 0.5, roughness: 0.25 });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.46), bm);
    ledBar.position.set(0.288, 1.34, 0);
    blk.add(ledBar);
    blockLightBars.push(bm);
    blk.position.set(-26.60, 0.0, z);
    decor.add(blk);

    // Touchpads at both 50m walls
    for (const x of [-24.20, 24.20]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 2.18), touchMat);
      pad.position.set(x, 0.26, z); decor.add(pad);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 2.18),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 }));
      rim.position.set(x, 0.61, z); decor.add(rim);
      const sm = new THREE.MeshStandardMaterial({ color: 0x0e7490, emissive: 0x38bdf8, emissiveIntensity: 0.2, roughness: 0.3 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 2.10), sm);
      strip.position.set(x, 0.652, z);
      decor.add(strip);
      if (x < 0) negStripMats.push(sm); else posStripMats.push(sm);
    }
  }

  // --- Referee start-signal beacon on start deck (between lanes 4 and 5, on deck y=0.60) ---
  const beaconMats = [];
  const beaconHalos = [];
  (() => {
    const bx = -27.28, bz = 0, floorY = 0.60;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.05, 24), poleMat);
    foot.position.set(bx, floorY + 0.025, bz); decor.add(foot);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.28, 16), poleMat);
    pole.position.set(bx, floorY + 0.64, bz); decor.add(pole);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.35 }));
    housing.position.set(bx, floorY + 1.36, bz); decor.add(housing);

    // Soft radial halo texture shared by all three lamps
    const hc = document.createElement('canvas'); hc.width = hc.height = 128;
    const hctx = hc.getContext('2d');
    const grad = hctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    hctx.fillStyle = grad; hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(hc);

    const lampDefs = [
      { key: 'red', on: 0xff3b3b, off: 0x2a1215, dy: 0.155 },
      { key: 'amber', on: 0xffc82e, off: 0x2a2210, dy: 0 },
      { key: 'green', on: 0x2dff8a, off: 0x0e2a1c, dy: -0.155 },
    ];
    lampDefs.forEach((d) => {
      const mats = [], halos = [];
      for (const side of [-1, 1]) {
        const m = new THREE.MeshBasicMaterial({ color: d.off, toneMapped: false });
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.058, 28), m);
        disc.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        disc.position.set(bx + side * 0.067, floorY + 1.36 + d.dy, bz);
        decor.add(disc);
        mats.push({ m, on: d.on, off: d.off });

        const hm = new THREE.MeshBasicMaterial({
          map: haloTex, color: d.on, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), hm);
        halo.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        halo.position.set(bx + side * 0.072, floorY + 1.36 + d.dy, bz);
        halo.visible = false;
        decor.add(halo);
        halos.push(halo);
      }
      beaconMats.push({ key: d.key, mats });
      beaconHalos.push({ key: d.key, halos });
    });
  })();

  // --- Backstroke overhead start bars cantilevered over the water (grip bars at x=-23.10, y=0.62, laneZ +/- 0.24) ---
  const bkMetal = new THREE.MeshStandardMaterial({ color: 0xdbe7f3, metalness: 0.68, roughness: 0.26 });
  const bkPlateMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 });
  const _upV = new THREE.Vector3(0, 1, 0);
  const strutBetween = (ax, ay, az, bx, by, bz, r) => {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), bkMetal);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(_upV, b.clone().sub(a).normalize());
    decor.add(m);
  };
  for (let i = 0; i < 8; i++) {
    const z = LANE_Z[i];
    for (const s of [-1, 1]) {
      const zArm = z + s * 0.36;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.09), bkPlateMat);
      plate.position.set(-24.118, 0.70, zArm);
      decor.add(plate);
      strutBetween(-24.12, 0.60, zArm, -24.12, 0.80, zArm, 0.02);      // wall post
      strutBetween(-24.12, 0.80, zArm, -23.04, 0.80, zArm, 0.019);     // cantilever arm
      strutBetween(-24.12, 0.62, zArm, -23.44, 0.80, zArm, 0.012);     // diagonal brace
    }
    strutBetween(-23.10, 0.80, z - 0.36, -23.10, 0.80, z + 0.36, 0.018); // top crossbar
    for (const s of [-1, 1]) {
      const zBar = z + s * 0.24;
      strutBetween(-23.10, 0.80, zBar, -23.10, 0.62, zBar, 0.013);     // drop hanger to grip bar
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 12), bkMetal);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(-23.10, 0.62, zBar);
      decor.add(bar);
    }
  }

  // --- Wall LED timing board (professional display, double-sided visibility) ---
  const board = new BoardDisplay(scene);
  board.board.position.set(26.2, 4.35, 0);
  // second screen on the side wall so Follow/Side cameras also see the clock
  const sideScreen = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.8), board.mat);
  sideScreen.position.set(0, 5.4, -19.2);
  sideScreen.rotation.y = 0;
  const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(7.9, 4.1, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x0b1526, metalness: 0.55, roughness: 0.35 }));
  sideFrame.position.set(0, 5.4, -19.30);
  decor.add(sideFrame, sideScreen);

  scene.add(decor);

  let currentCourse = 'LCM';
  function setCourse(course) {
    const c = (course === 'SCM' || course === 'SCY') ? course : 'LCM';
    currentCourse = c;
    Object.keys(shortCourseCache).forEach((k) => {
      shortCourseCache[k].grp.visible = false;
      shortCourseCache[k].ropes.visible = false;
    });
    if (c === 'LCM') {
      ropesFull.visible = true;
      return;
    }
    ropesFull.visible = false;
    const lapMeters = c === 'SCM' ? 25 : 25 * 0.9144;
    const sc = buildShortCourse(c, lapMeters);
    sc.grp.visible = true;
    sc.ropes.visible = true;
  }

  function setStartLights(st) {
    const state = st || { red: false, amber: false, green: true };
    for (const b of beaconMats) {
      const on = !!state[b.key];
      for (const entry of b.mats) entry.m.color.setHex(on ? entry.on : entry.off);
    }
    for (const b of beaconHalos) {
      const on = !!state[b.key];
      for (const h of b.halos) h.visible = on;
    }
  }

  // Block LED bars + touchpad LED strips driven by race clock; purely visual, zero timing impact.
  function updateRaceLights(raceTime, racers, infos) {
    const laneSet = new Set();
    racers.forEach((r, i) => {
      const li = (r.laneNo || 4) - 1;
      laneSet.add(li);
      const bm = blockLightBars[li];
      if (bm) {
        if (raceTime >= r.finishTime) {
          const dtF = raceTime - r.finishTime;
          bm.color.setHex(0x78350f);
          bm.emissive.setHex(0xfbbf24);
          bm.emissiveIntensity = dtF < 2.5 ? (1.6 + 1.2 * Math.sin(dtF * 14)) * (1 - dtF / 3.2) + 0.3 : 0.5;
        } else if (raceTime >= 0.85) {
          bm.color.setHex(0x14532d); bm.emissive.setHex(0x22c55e); bm.emissiveIntensity = 1.8;
        } else if (raceTime >= 0.50) {
          bm.color.setHex(0x7f1d1d); bm.emissive.setHex(0xef4444); bm.emissiveIntensity = 2.4;
        } else {
          bm.color.setHex(0x164e63); bm.emissive.setHex(0x22d3ee); bm.emissiveIntensity = 0.55;
        }
      }
      const inf = (infos && infos[i]) || r.lastEval || {};
      const dir = inf.dir || 1;
      const active = raceTime >= r.finishTime;
      const dtF = active ? raceTime - r.finishTime : 99;
      const pulse = dtF < 2.2 ? Math.max(0, 1 - dtF / 2.2) : 0;
      const setStrip = (mat) => {
        if (!mat) return;
        if (pulse > 0) {
          mat.emissive.setHex(0xfbbf24);
          mat.emissiveIntensity = 0.3 + 2.6 * pulse * (0.75 + 0.25 * Math.sin(dtF * 24));
        } else if (raceTime >= 0.85 && !active) {
          mat.emissive.setHex(0x22c55e); mat.emissiveIntensity = 0.35;
        } else {
          mat.emissive.setHex(0x38bdf8); mat.emissiveIntensity = 0.2;
        }
      };
      // Reset all strips of this lane to baseline, then highlight approach/finish side.
      for (let k = 0; k < 8; k++) {
        for (const m of [negStripMats[k], posStripMats[k]]) {
          if (m && k !== li) { m.emissive.setHex(0x38bdf8); m.emissiveIntensity = 0.16; }
        }
        if (shortCourseCache[currentCourse]) {
          const sm = shortCourseCache[currentCourse].grp.userData.stripMats[k];
          if (sm && k !== li) { sm.emissive.setHex(0x38bdf8); sm.emissiveIntensity = 0.16; }
        }
      }
      if (currentCourse === 'LCM') {
        setStrip(dir > 0 ? posStripMats[li] : negStripMats[li]);
      } else if (dir > 0 && shortCourseCache[currentCourse]) {
        setStrip(shortCourseCache[currentCourse].grp.userData.stripMats[li]);
      } else {
        setStrip(negStripMats[li]);
      }
    });
  }

  return {
    root, decor, board, water, waterSystem, setCourse, setStartLights, updateRaceLights,
    setQuality(q) { waterSystem.setQuality(q); },
    update(t, racers) { waterSystem.update(t, racers); },
    render(sceneRef, camera, opts) { waterSystem.render(sceneRef, camera, opts); },
    resize() { waterSystem.resize(); },
    setWaterVisible(visible) { waterSystem.setVisible(visible); },
  };
}
