import * as THREE from 'three';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// 1 below/at a, 0 at/above b (requires a < b)
const fallDown = (a, b, x) => 1 - smoothstep(a, b, x);

const X_AXIS = V3(1, 0, 0);
const Y_AXIS = V3(0, 1, 0);
const Z_AXIS = V3(0, 0, 1);

function solveIK2(A, targetB, L1, L2, poleDir) {
  const ab = targetB.clone().sub(A);
  let d = ab.length() || 1e-6;
  const maxD = (L1 + L2) * 0.998;
  const minD = Math.max(Math.abs(L1 - L2) + 0.004, (L1 + L2) * 0.12);
  let target = targetB.clone();
  if (d > maxD) { target = A.clone().add(ab.clone().setLength(maxD)); d = maxD; }
  if (d < minD) {
    if (ab.lengthSq() < 1e-10) ab.set(0, -1, 0);
    target = A.clone().add(ab.clone().setLength(minD));
    d = minD;
  }
  const dir = target.clone().sub(A).normalize();
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const aLen = L1 * cosA;
  const hLen = Math.sqrt(Math.max(0, L1 * L1 - aLen * aLen));
  const p = (poleDir && poleDir.lengthSq() > 1e-8) ? poleDir.clone() : V3(0, 0, 1);
  p.addScaledVector(dir, -p.dot(dir));
  if (p.lengthSq() < 1e-8) p.copy(Z_AXIS).addScaledVector(dir, -dir.z);
  if (p.lengthSq() < 1e-8) p.copy(X_AXIS);
  p.normalize();
  return { mid: A.clone().addScaledVector(dir, aLen).addScaledVector(p, hLen), target };
}

// Distance from point p to segment [a, b]; also returns parameter t in [0, 1].
function segClosest(p, a, b, outPoint = null) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz || 1e-12;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2, 0, 1);
  const cx = a.x + abx * t, cy = a.y + aby * t, cz = a.z + abz * t;
  const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
  if (outPoint) outPoint.set(cx, cy, cz);
  return { dist: Math.hypot(dx, dy, dz), t };
}

// Piecewise-linear interpolation on a sorted table of [key, value] pairs.
function interpTable(table, x) {
  if (x <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i], b = table[i + 1];
    if (x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0] || 1e-9);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return last[1];
}

function orthoBasisQuat(yDir, zRef) {
  const y = yDir.clone().normalize();
  const z = zRef.clone().addScaledVector(y, -zRef.dot(y));
  if (z.lengthSq() < 1e-10) {
    z.copy(X_AXIS).addScaledVector(y, -X_AXIS.dot(y));
    if (z.lengthSq() < 1e-10) z.copy(Z_AXIS).addScaledVector(y, -Z_AXIS.dot(y));
  }
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

// Child hinge bone orientation: shares parent's local +X hinge axis exactly (zero axial twist).
// Parent local +Y is parent bone dir and local +Z lies in the flexion plane, so child dir y2 lies
// in that same span and X_parent is already perpendicular to y2.
function childHingeQuat(parentRootQ, childDir) {
  const y = childDir.clone().normalize();
  const xp = X_AXIS.clone().applyQuaternion(parentRootQ);
  const x = xp.clone().addScaledVector(y, -xp.dot(y));
  if (x.lengthSq() < 1e-10) {
    x.copy(Z_AXIS).applyQuaternion(parentRootQ);
    x.addScaledVector(y, -x.dot(y));
  }
  x.normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

// ---- Measured anatomy of race_assets/swimmer.glb in its bind pose ----
// Raw GLB is normalized to Y in [-0.5, 0.5] facing +X with arms along Z.
// After rotateY(-PI/2) and scale(1.88), unshifted coordinates are (x left, y up, z face/belly forward).
// All landmark tables below are measured in THAT exact frame (height = 1.88 m before hip-origin shift).
const HIPS_Y = -0.03; // pelvis center height in unshifted mesh coordinates; hips bone origin sits here

const ANATOMY = {
  torso: {
    hips:  V3(0, -0.03, 0),
    spine: V3(0, 0.14, 0),
    chest: V3(0, 0.33, 0),
    neck:  V3(0, 0.64, -0.005),
    head:  V3(0, 0.72, 0),
  },
  arm: {
    S: V3(0.195, 0.545, -0.038),  // glenohumeral center (mirrored x by side)
    E: V3(0.284, 0.255, -0.064),  // elbow hinge center
    W: V3(0.3205, 0.035, -0.014), // wrist joint center (narrowest wrist cross-section)
  },
  handAxis: V3(-0.0764, -0.9959, 0.0494), // wrist -> finger direction (left hand)
  palmNormal: V3(-0.9889, 0.0693, -0.1316), // left palm outward normal (measured from mesh normals)
  fingersL: {
    thumb:  { p1: [0.2895, -0.0583, 0.0442], p2: [0.2854, -0.0827, 0.0498], tip: [0.281, -0.1091, 0.056],   skinTip: [0.2805, -0.1117, 0.0566] },
    index:  { p1: [0.3098, -0.0739, 0.0234], p2: [0.3044, -0.1164, 0.0236], tip: [0.2982, -0.1644, 0.0239], skinTip: [0.2976, -0.1692, 0.0239] },
    middle: { p1: [0.3106, -0.0766, 0.002],  p2: [0.3006, -0.1193, 0.0014], tip: [0.2893, -0.1675, 0.0006], skinTip: [0.2882, -0.1723, 0.0006] },
    ring:   { p1: [0.3118, -0.0756, -0.02],  p2: [0.3022, -0.1168, -0.0227], tip: [0.2913, -0.1633, -0.0258], skinTip: [0.2902, -0.168, -0.0261] },
    pinky:  { p1: [0.3107, -0.0714, -0.0461], p2: [0.3064, -0.1028, -0.0488], tip: [0.3015, -0.1382, -0.0519], skinTip: [0.301, -0.1417, -0.0522] },
  },
  leg: {
    H: V3(0.090, -0.045, 0.005),   // femoral head (hip joint center)
    K: V3(0.097, -0.425, -0.008),  // knee hinge center
    A: V3(0.073, -0.815, -0.066),  // ankle/talocrural joint center
    B: V3(0.112, -0.915, 0.085),   // ball of foot (metatarsal head)
    T: V3(0.106, -0.925, 0.152),   // toe tip center
  },
  footToeOut: V3(0.20, 0, 1), // horizontal toe-out direction of foot in bind pose
  // Air-corridor x boundaries (left side, h = |x|) vs SHIFTED y (y_shifted = y_unshifted + 0.03):
  // separates torso/hips/thighs from arms/hands all the way down to fingertips (no arm<->hip cross-talk).
  airGapXLo: [[-0.25, 0.205], [0.06, 0.205], [0.08, 0.178], [0.13, 0.174], [0.18, 0.17], [0.23, 0.157], [0.28, 0.151], [0.33, 0.161], [0.38, 0.178]],
  airGapXHi: [[-0.25, 0.258], [0.05, 0.262], [0.08, 0.286], [0.13, 0.278], [0.18, 0.251], [0.23, 0.236], [0.28, 0.227], [0.33, 0.216], [0.38, 0.196]],
};

/**
 * SwimmerRigV3 — continuous smooth skinning of the original textured swimmer.glb mesh.
 *
 * Unlike the old broken rig:
 *  - NO discard bone, NO per-triangle chopping, NO rigid limbMeshes. Every triangle of the
 *    original mesh stays intact and every vertex receives smooth, continuous skin weights.
 *  - Bone positions come from measured joint centers of the actual mesh (wrist at the wrist,
 *    thumb on the thumb side, ankle at the ankle, hip at the femoral head).
 *  - Each limb bone's local +Y runs along the bone and local +Z along its hinge/palm reference,
 *    so elbow and knee IK are pure hinge rotations in a shared flexion plane (no axial twisting).
 */
export class SwimmerRigV3 {
  constructor(sourceMesh, opts = {}) {
    this.opts = Object.assign({ height: 1.88, capColor: '#0e3a7a', muscular: true }, opts);
    const t = this.opts.height;
    this.s = t / 1.88;
    const s = this.s;

    // Convert an unshifted measured landmark to rig local coordinates (pelvis-centered, scaled by s).
    const L = (x, y, z) => V3(x * s, (y - HIPS_Y) * s, z * s);
    // Same point in unscaled rig coordinates (for skin-weight distance math).
    const Lu_pt = (x, y, z) => V3(x, y - HIPS_Y, z);

    this.boneDefs = [];
    this.restLocalPos = [];   // scaled THREE local positions at bind
    this.restLocalQuat = [];  // local quaternions at bind
    this.q0 = {};             // bind root-space quaternions
    this.p0 = {};             // bind root-space positions (scaled)

    const pushBone = (name, parent, worldPos, q0) => {
      const parentQ0Inv = parent ? this.q0[parent].clone().invert() : new THREE.Quaternion();
      const parentP0 = parent ? this.p0[parent] : V3();
      const localPos = parent ? worldPos.clone().sub(parentP0).applyQuaternion(parentQ0Inv) : worldPos.clone();
      const localQuat = parentQ0Inv.clone().multiply(q0);
      this.boneDefs.push({ name, parent });
      const i = this.boneDefs.length - 1;
      this.restLocalPos.push(localPos);
      this.restLocalQuat.push(localQuat);
      this.q0[name] = q0.clone();
      this.p0[name] = worldPos.clone();
      return i;
    };

    // --- Torso (bind basis = identity so hipX/spineX/... behave in intuitive anatomical axes) ---
    const I = new THREE.Quaternion();
    pushBone('hips', null, L(0, ANATOMY.torso.hips.y, 0), I);
    pushBone('spine', 'hips', L(0, ANATOMY.torso.spine.y, 0), I);
    pushBone('chest', 'spine', L(0, ANATOMY.torso.chest.y, 0), I);
    pushBone('neck', 'chest', L(0, ANATOMY.torso.neck.y, ANATOMY.torso.neck.z), I);
    pushBone('head', 'neck', L(0, ANATOMY.torso.head.y, ANATOMY.torso.head.z), I);

    this.fingerNames = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    this.fingerDefs = this.fingerNames.map((n) => ({ name: n })); // compatibility shape
    this.fingerData = {};
    this.legLen = {};
    this.armLen = {};
    this.dorsumInShin = {};

    for (const side of [1, -1]) {
      const suf = side > 0 ? 'L' : 'R';
      const mx = (v) => V3(side * v.x, v.y, v.z);

      // Arm chain
      const S = L(side * ANATOMY.arm.S.x, ANATOMY.arm.S.y, ANATOMY.arm.S.z);
      const E = L(side * ANATOMY.arm.E.x, ANATOMY.arm.E.y, ANATOMY.arm.E.z);
      const W = L(side * ANATOMY.arm.W.x, ANATOMY.arm.W.y, ANATOMY.arm.W.z);
      const yUp = E.clone().sub(S).normalize();
      const bendVec = W.clone().sub(E);
      // Inner-elbow flexion direction in bind pose (component of forearm perpendicular to humerus)
      const innerElbow0 = bendVec.clone().addScaledVector(yUp, -bendVec.dot(yUp)).normalize();
      const qUp0 = orthoBasisQuat(E.clone().sub(S), innerElbow0);
      const yFore = W.clone().sub(E).normalize();
      const zFore0 = innerElbow0.clone().addScaledVector(yFore, -innerElbow0.dot(yFore)).normalize();
      const qFore0 = orthoBasisQuat(W.clone().sub(E), zFore0);

      const fDirH = mx(ANATOMY.handAxis).normalize();
      const palmN = mx(ANATOMY.palmNormal).normalize();
      const qHand0 = orthoBasisQuat(fDirH, palmN);

      pushBone('upperArm' + suf, 'chest', S, qUp0);
      pushBone('forearm' + suf, 'upperArm' + suf, E, qFore0);
      pushBone('hand' + suf, 'forearm' + suf, W, qHand0);

      this.armLen[suf] = { Lu: E.distanceTo(S), Lf: W.distanceTo(E) };
      this.Lu = E.distanceTo(S); // for default 1.88 m (scaled values also stored per side)
      this.Lf = W.distanceTo(E);

      // Finger chains: proximal (fn1: P1->P2) and distal (fn2: P2->tip)
      const fDat = {};
      for (const fn of this.fingerNames) {
        const f = ANATOMY.fingersL[fn];
        const p1 = L(side * f.p1[0], f.p1[1], f.p1[2]);
        const p2 = L(side * f.p2[0], f.p2[1], f.p2[2]);
        const tip = L(side * f.skinTip[0], f.skinTip[1], f.skinTip[2]);
        const y1 = p2.clone().sub(p1).normalize();
        const z1 = palmN.clone().addScaledVector(y1, -palmN.dot(y1)).normalize();
        const q1 = orthoBasisQuat(p2.clone().sub(p1), z1);
        const q2 = orthoBasisQuat(tip.clone().sub(p2), z1);
        pushBone(fn + '1' + suf, 'hand' + suf, p1, q1);
        pushBone(fn + '2' + suf, fn + '1' + suf, p2, q2);
        const L1 = p2.distanceTo(p1), L2 = tip.distanceTo(p2);
        // Knuckle lateral coordinate along local hand X to compute outward finger spread direction
        const handQInv = qHand0.clone().invert();
        const relK = p1.clone().sub(W).applyQuaternion(handQInv);
        const relM = L(side * ANATOMY.fingersL.middle.p1[0], ANATOMY.fingersL.middle.p1[1], ANATOMY.fingersL.middle.p1[2])
          .sub(W).applyQuaternion(handQInv);
        fDat[fn] = { L1, L2, spreadX: relK.x - relM.x, side };
      }
      this.fingerData[suf] = fDat;

      // Leg chain
      const H = L(side * ANATOMY.leg.H.x, ANATOMY.leg.H.y, ANATOMY.leg.H.z);
      const K = L(side * ANATOMY.leg.K.x, ANATOMY.leg.K.y, ANATOMY.leg.K.z);
      const A = L(side * ANATOMY.leg.A.x, ANATOMY.leg.A.y, ANATOMY.leg.A.z);
      const B = L(side * ANATOMY.leg.B.x, ANATOMY.leg.B.y, ANATOMY.leg.B.z);
      const T = L(side * ANATOMY.leg.T.x, ANATOMY.leg.T.y, ANATOMY.leg.T.z);
      // Local +Z = posterior / calf side (direction shin folds toward on knee flexion)
      const posterior0 = V3(0, 0, -1);
      const yTh = K.clone().sub(H).normalize();
      const zTh0 = posterior0.clone().addScaledVector(yTh, -posterior0.dot(yTh)).normalize();
      const qTh0 = orthoBasisQuat(K.clone().sub(H), zTh0);
      const ySh = A.clone().sub(K).normalize();
      const zSh0 = zTh0.clone().addScaledVector(ySh, -zTh0.dot(ySh)).normalize();
      const qSh0 = orthoBasisQuat(A.clone().sub(K), zSh0);

      const yFoot = L(side * ANATOMY.footToeOut.x, HIPS_Y, ANATOMY.footToeOut.z)
        .sub(L(0, HIPS_Y, 0)).normalize(); // direction (side*0.2, 0, 1) scaled
      const dorsum0 = V3(0, 1, 0);
      const zFoot0 = dorsum0.clone().addScaledVector(yFoot, -dorsum0.dot(yFoot)).normalize();
      const qFoot0 = orthoBasisQuat(yFoot, zFoot0);
      const qToe0 = orthoBasisQuat(T.clone().sub(B), zFoot0);

      pushBone('thigh' + suf, 'hips', H, qTh0);
      pushBone('shin' + suf, 'thigh' + suf, K, qSh0);
      pushBone('foot' + suf, 'shin' + suf, A, qFoot0);
      pushBone('toe' + suf, 'foot' + suf, B, qToe0);

      this.legLen[suf] = { Lt: K.distanceTo(H), Ls: A.distanceTo(K) };
      this.Lt = K.distanceTo(H);
      this.Ls = A.distanceTo(K);
      this.Lfoot = T.distanceTo(A);
      this.Lh = 0.14 * s; // nominal hand length for FX
      this.dorsumInShin[suf] = zFoot0.clone().applyQuaternion(qSh0.clone().invert());
    }

    this.boneIndex = {};
    this.boneDefs.forEach((b, i) => { this.boneIndex[b.name] = i; });
    this.bi = (n) => this.boneIndex[n];

    // ---- Geometry: keep ORIGINAL topology & UVs, transform into rig bind space ----
    const geom = sourceMesh.geometry.clone();
    sourceMesh.updateWorldMatrix(true, false);
    geom.applyMatrix4(sourceMesh.matrixWorld);
    geom.rotateY(-Math.PI / 2);
    geom.scale(t, t, t);
    geom.translate(0, -HIPS_Y * s, 0); // place pelvis center at hips bone (0,0,0)

    // ---- Bone hierarchy & skeleton ----
    this.group = new THREE.Group();
    this.group.name = 'Original swimmer.glb — smooth articulated';
    this.bones = this.boneDefs.map((b, i) => {
      const bn = new THREE.Bone();
      bn.name = b.name;
      bn.position.copy(this.restLocalPos[i]);
      bn.quaternion.copy(this.restLocalQuat[i]);
      return bn;
    });
    this.boneDefs.forEach((b, i) => {
      if (b.parent) this.bones[this.bi(b.parent)].add(this.bones[i]);
      else this.group.add(this.bones[i]);
    });
    this.restRootPos = {};
    this.boneDefs.forEach((b, i) => {
      this.restRootPos[b.name] = b.parent
        ? this.restRootPos[b.parent].clone().add(this.restLocalPos[i]) : this.restLocalPos[i].clone();
    });

    this.addSkinAttributes(geom);

    const mat = sourceMesh.material.clone();
    mat.roughness = 0.46;
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.62;
    if (mat.map) mat.map.anisotropy = 8;
    if (mat.normalScale) mat.normalScale.set(0.7, 0.7);

    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);

    this.mesh = new THREE.SkinnedMesh(geom, mat);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'Swimmer continuous skin';
    this.group.add(this.mesh);
    this.mesh.bind(this.skeleton);

    // Glossy competition cap band aligned to the actual swim-cap crown
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.088 * s, 0.0105 * s, 10, 36),
      new THREE.MeshPhysicalMaterial({
        color: this.opts.capColor, roughness: 0.22, metalness: 0.10,
        clearcoat: 0.85, clearcoatRoughness: 0.18, envMapIntensity: 1.0,
      })
    );
    band.rotation.x = Math.PI / 2;
    band.scale.set(1, 1.16, 1); // local Y of torus becomes world Z depth after X rotation
    band.position.set(0, 0.145 * s, 0.016 * s);
    band.name = 'Lane cap band';
    this.bones[this.bi('head')].add(band);
    this.capBand = band;

    this.zeroV = V3();
    this.Q = {}; this.P = {};
    this.resetAll();
  }

  // Smooth anatomical skin weights over the ENTIRE mesh (top-4 normalized LBS weights).
  addSkinAttributes(geom) {
    const pos = geom.attributes.position;
    const s = this.s;
    const nb = this.boneDefs.length;
    const idxArr = new Uint16Array(pos.count * 4);
    const wArr = new Float32Array(pos.count * 4);

    // Precompute unscaled rig-space landmark coordinates (rig root frame, s divided out)
    const pt = (v) => V3(v.x / s, v.y / s, v.z / s);
    const chains = {};
    for (const side of [1, -1]) {
      const suf = side > 0 ? 'L' : 'R';
      const S = pt(this.p0['upperArm' + suf]);
      const E = pt(this.p0['forearm' + suf]);
      const W = pt(this.p0['hand' + suf]);
      const midTip = V3(side * ANATOMY.fingersL.middle.skinTip[0], ANATOMY.fingersL.middle.skinTip[1] - HIPS_Y, ANATOMY.fingersL.middle.skinTip[2]);
      const mcpM = V3(0, 0, 0);
      for (const fn of ['index', 'middle', 'ring', 'pinky']) {
        const f = ANATOMY.fingersL[fn];
        mcpM.add(V3(side * f.p1[0], f.p1[1] - HIPS_Y, f.p1[2]));
      }
      mcpM.multiplyScalar(0.25);

      // Arm polyline S -> E -> W -> mcp -> midTip for arc parameter uArm and distance dArm
      const armPts = [S, E, W, mcpM, midTip];
      const armArc = [0];
      for (let i = 1; i < armPts.length; i++) armArc.push(armArc[i - 1] + armPts[i].distanceTo(armPts[i - 1]));

      const H = pt(this.p0['thigh' + suf]);
      const K = pt(this.p0['shin' + suf]);
      const A = pt(this.p0['foot' + suf]);
      const B = pt(this.p0['toe' + suf]);
      const T = L_toeTip(side);
      function L_toeTip(sd) {
        return V3(sd * ANATOMY.leg.T.x, ANATOMY.leg.T.y - HIPS_Y, ANATOMY.leg.T.z);
      }

      const legLen = this.legLen[suf]; // scaled lengths; divide by s for unscaled
      const Lt0 = legLen.Lt / s, Ls0 = legLen.Ls / s;
      const Lu0 = this.armLen[suf].Lu / s, Lf0 = this.armLen[suf].Lf / s;

      // Foot forward axis in unscaled bind coords (for toe ball parameter)
      const footFwd = V3(side * ANATOMY.footToeOut.x, 0, ANATOMY.footToeOut.z).normalize();
      const sBall = B.clone().sub(A).dot(footFwd);

      // Per-finger segment data (unscaled)
      const fsegs = this.fingerNames.map((fn) => {
        const f = ANATOMY.fingersL[fn];
        const P1 = V3(side * f.p1[0], f.p1[1] - HIPS_Y, f.p1[2]);
        const P2 = V3(side * f.p2[0], f.p2[1] - HIPS_Y, f.p2[2]);
        const TT = V3(side * f.skinTip[0], f.skinTip[1] - HIPS_Y, f.skinTip[2]);
        const dir = P2.clone().sub(P1).normalize();
        const L1 = P1.distanceTo(P2);
        return { name: fn, P1, P2, TT, dir, L1 };
      });

      chains[suf] = {
        side, S, E, W, H, K, A, B, armPts, armArc, Lt0, Ls0, Lu0, Lf0,
        uW: Lu0 + Lf0, sBall, footFwd, fsegs,
      };
    }

    const wbuf = new Float32Array(nb);
    const addW = (mapIdx, val) => { if (val > 0) wbuf[mapIdx] += val; };
    const pVec = new THREE.Vector3();

    for (let a = 0; a < pos.count; a++) {
      wbuf.fill(0);
      const x = pos.getX(a) / s, y = pos.getY(a) / s, z = pos.getZ(a) / s;
      pVec.set(x, y, z);
      const h = Math.abs(x);

      // ---- Torso ladder partition: adjacent pairs only, ribcage/shoulders owned by chest above y=0.34 ----
      let wHips = 1, wSpine = 0, wChest = 0, wNeck = 0, wHead = 0;
      let mv = wHips * smoothstep(0.02, 0.16, y); wHips -= mv; wSpine += mv;
      mv = wSpine * smoothstep(0.21, 0.33, y); wSpine -= mv; wChest += mv;
      mv = wChest * smoothstep(0.59, 0.68, y); wChest -= mv; wNeck += mv;
      mv = wNeck * smoothstep(0.70, 0.78, y); wNeck -= mv; wHead += mv;

      // ---- Legs: continuous smooth chain weights per side ----
      let mLegSum = 0;
      const legMask = { L: 0, R: 0 };
      const legDetail = {};
      for (const suf of ['L', 'R']) {
        const C = chains[suf], side = C.side;
        const dT = segClosest(pVec, C.H, C.K), dS = segClosest(pVec, C.K, C.A);
        let uLeg, dLeg;
        if (dT.dist <= dS.dist) { uLeg = dT.t * C.Lt0; dLeg = dT.dist; }
        else { uLeg = C.Lt0 + dS.t * C.Ls0; dLeg = dS.dist; }
        const gateY = fallDown(0.0, 0.07, y);
        const dGate = fallDown(0.085, 0.14, dLeg);
        const sideGate = smoothstep(-0.006, 0.006, side * x);
        const hipLatCeil = fallDown(0.215, 0.25, h); // arms/hands never receive leg weights
        let m = gateY * dGate * sideGate * hipLatCeil;

        // Foot zone: below shifted y=-0.80 the ONLY geometry on each side is the foot itself.
        // Give 100% leg-chain ownership to the entire foot so toes/heels never pull on hips.
        const footZone = fallDown(-0.80, -0.745, y) * smoothstep(0.005, 0.022, side * x);
        m = Math.max(m, footZone);

        legMask[suf] = m;
        mLegSum += m;
        legDetail[suf] = { uLeg };
      }
      // ---- Arms: lateral air-corridor gate + radial distance gate + arc-length chain blend ----
      const mArmArr = { L: 0, R: 0 };
      const armU = {};
      for (const suf of ['L', 'R']) {
        const C = chains[suf], side = C.side;
        let bestD = Infinity, bestU = 0;
        for (let i = 0; i < C.armPts.length - 1; i++) {
          const r = segClosest(pVec, C.armPts[i], C.armPts[i + 1]);
          if (r.dist < bestD) {
            bestD = r.dist;
            bestU = C.armArc[i] + r.t * (C.armArc[i + 1] - C.armArc[i]);
          }
        }
        armU[suf] = bestU;
        // Include ALL five finger chains and palm width in radial arm distance so no finger/palm vertex
        // is ever left with a residual torso/hips weight.
        let dHandAll = bestD;
        for (const fs of C.fsegs) {
          const d1 = segClosest(pVec, fs.P1, fs.P2).dist;
          const d2 = segClosest(pVec, fs.P2, fs.TT).dist;
          dHandAll = Math.min(dHandAll, d1, d2);
        }
        dHandAll = Math.min(dHandAll, segClosest(pVec, C.W, C.armPts[3]).dist);
        const dGateArm = fallDown(0.068, 0.115, Math.min(bestD, dHandAll));

        // Lateral air-corridor gate between torso/hips/legs and arm/hand at all heights
        const xLo = interpTable(ANATOMY.airGapXLo, y);
        const xHi = interpTable(ANATOMY.airGapXHi, y);
        const gapGate = smoothstep(xLo, xHi, h);
        const axBlend = smoothstep(0.39, 0.47, y); // above armpit -> shoulder blend
        const xGate = gapGate + (1 - gapGate) * axBlend;

        const sideGateArm = smoothstep(-0.012, 0.012, side * x);
        mArmArr[suf] = dGateArm * xGate * sideGateArm;
      }
      // Unified partition of unity: limb chain masks share <= 1 of total weight, torso gets the exact remainder.
      const rawLimbSum = legMask.L + legMask.R + mArmArr.L + mArmArr.R;
      const limbScale = rawLimbSum > 1 ? 1 / rawLimbSum : 1;
      const torsoShare = Math.max(0, 1 - rawLimbSum * limbScale);

      addW(this.bi('head'), wHead * torsoShare);
      addW(this.bi('neck'), wNeck * torsoShare);
      addW(this.bi('chest'), wChest * torsoShare);
      addW(this.bi('spine'), wSpine * torsoShare);
      addW(this.bi('hips'), wHips * torsoShare);

      for (const suf of ['L', 'R']) {
        const m = legMask[suf] * limbScale;
        if (m <= 1e-5) continue;
        const C = chains[suf];
        const uLeg = legDetail[suf].uLeg;
        const pShin = smoothstep(C.Lt0 - 0.06, C.Lt0 + 0.06, uLeg);
        const pFoot = fallDown(-0.815, -0.755, y);
        const wThigh = m * (1 - pShin);
        const afterTh = m - wThigh;
        const wShin = afterTh * (1 - pFoot);
        const afterSh = afterTh - wShin;
        const sFoot = pVec.clone().sub(C.A).dot(C.footFwd);
        const pToe = smoothstep(C.sBall - 0.015, C.sBall + 0.03, sFoot);
        addW(this.bi('thigh' + suf), wThigh);
        addW(this.bi('shin' + suf), wShin);
        addW(this.bi('foot' + suf), afterSh * (1 - pToe));
        addW(this.bi('toe' + suf), afterSh * pToe);
      }

      for (const suf of ['L', 'R']) {
        const mArm = mArmArr[suf] * limbScale;
        if (mArm <= 1e-5) continue;
        const C = chains[suf];
        const uArm = armU[suf];

        // Proximal shoulder blend: near shoulder pivot arm vertices share chest/clavicle weight
        const pUp = smoothstep(0.0, 0.16, uArm);
        addW(this.bi('chest'), mArm * (1 - pUp));
        const rem = mArm * pUp;

        const pFore = smoothstep(C.Lu0 - 0.055, C.Lu0 + 0.055, uArm);
        const wUpper = rem * (1 - pFore);
        const afterU = rem - wUpper;
        const pHand = smoothstep(C.uW - 0.028, C.uW + 0.028, uArm);
        const wFore = afterU * (1 - pHand);
        const handGroup = afterU - wFore;

        addW(this.bi('upperArm' + suf), wUpper);
        addW(this.bi('forearm' + suf), wFore);

        if (handGroup > 1e-5) {
          // Finger shares normalized by Gaussian proximity to each finger chain
          const kw = [];
          const along = [];
          const kws = [];
          for (const fs of C.fsegs) {
            const d1 = segClosest(pVec, fs.P1, fs.P2).dist;
            const d2 = segClosest(pVec, fs.P2, fs.TT).dist;
            const df = Math.min(d1, d2);
            const k = Math.exp(-(df / 0.0095) * (df / 0.0095));
            const al = pVec.clone().sub(fs.P1).dot(fs.dir);
            kw.push(k); along.push(al); kws.push(k);
          }
          const sumK = kws.reduce((a, b) => a + b, 0) || 1e-9;
          let inFingers = 0;
          const fShares = kws.map((k) => k / sumK);
          for (let k = 0; k < 5; k++) {
            inFingers += fShares[k] * smoothstep(-0.014, 0.012, along[k]);
          }
          addW(this.bi('hand' + suf), handGroup * (1 - inFingers));
          for (let k = 0; k < 5; k++) {
            const fs = C.fsegs[k];
            const pip = smoothstep(fs.L1 - 0.011, fs.L1 + 0.011, along[k]);
            const base = handGroup * inFingers * fShares[k];
            addW(this.bi(fs.name + '1' + suf), base * (1 - pip));
            addW(this.bi(fs.name + '2' + suf), base * pip);
          }
        }
      }

      // Collect top-4 weights and normalize to sum = 1
      const entries = [];
      for (let b = 0; b < nb; b++) if (wbuf[b] > 1e-6) entries.push([b, wbuf[b]]);
      entries.sort((a, b) => b[1] - a[1]);
      let sum = 0;
      for (let k = 0; k < Math.min(4, entries.length); k++) sum += entries[k][1];
      if (sum <= 0) {
        idxArr[a * 4] = this.bi('hips'); wArr[a * 4] = 1;
      } else {
        for (let k = 0; k < 4; k++) {
          if (k < entries.length) {
            idxArr[a * 4 + k] = entries[k][0];
            wArr[a * 4 + k] = entries[k][1] / sum;
          } else {
            idxArr[a * 4 + k] = 0; wArr[a * 4 + k] = 0;
          }
        }
      }
    }

    geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idxArr, 4));
    geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wArr, 4));
  }

  // ---------- FK / posing ----------
  resetAll() {
    for (let i = 0; i < this.bones.length; i++) {
      this.bones[i].position.copy(this.restLocalPos[i]);
      this.bones[i].quaternion.copy(this.restLocalQuat[i]);
    }
    this.updateFK();
  }

  updateFK() {
    this.Q = {}; this.P = {};
    for (let i = 0; i < this.boneDefs.length; i++) {
      const def = this.boneDefs[i], bn = this.bones[i];
      const pQ = def.parent ? this.Q[def.parent] : null;
      const pP = def.parent ? this.P[def.parent] : this.zeroV;
      this.Q[def.name] = pQ ? pQ.clone().multiply(bn.quaternion) : bn.quaternion.clone();
      this.P[def.name] = pP.clone().add(bn.position.clone().applyQuaternion(pQ || new THREE.Quaternion()));
    }
  }

  setTorso(o = {}) {
    const q = (rx, ry, rz) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ'));
    let qHip = q(o.hipX, o.hipY, o.hipZ);
    if (o.hipRollZ) qHip = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, o.hipRollZ).multiply(qHip);
    this.bones[this.bi('hips')].quaternion.copy(qHip);
    this.bones[this.bi('spine')].quaternion.copy(q(o.spineX, o.spineY, o.spineZ));
    this.bones[this.bi('chest')].quaternion.copy(q(o.chestX, o.chestY, o.chestZ));
    this.bones[this.bi('neck')].quaternion.copy(q(o.neckX, o.neckY || 0, 0));
    this.bones[this.bi('head')].quaternion.copy(q(o.headX, o.headY, o.headZ || 0));
    this.updateFK();
  }

  placeRootQ(name, qDesiredRoot) {
    const def = this.boneDefs[this.bi(name)];
    const pQ = def.parent ? this.Q[def.parent] : new THREE.Quaternion();
    this.bones[this.bi(name)].quaternion.copy(pQ.clone().invert().multiply(qDesiredRoot));
    this.bones[this.bi(name)].position.copy(this.restLocalPos[this.bi(name)]);
    this.updateFK();
  }

  qFromBasis(yDir, zRef) { return orthoBasisQuat(yDir, zRef); }

  jointPos(name) { return this.P[name].clone(); }

  // World position of a point defined in bind root space attached to a given bone
  bindPointToWorld(boneName, bindRootPoint, out = new THREE.Vector3()) {
    const b = this.bones[this.bi(boneName)];
    const local = bindRootPoint.clone().sub(this.restRootPos[boneName]).applyQuaternion(this.q0[boneName].clone().invert());
    return out.copy(local).applyMatrix4(b.matrixWorld);
  }

  /**
   * Arm IK in root space (+X character left in rest, +Z toward head/travel direction).
   * poleDir = elbow-apex direction (where the elbow point moves toward in solveIK2).
   * handDir = wrist->knuckle direction; palmNormal = direction the palm faces (flexion side).
   */
  ikArm(suf, wristTarget, poleDir, handDir = null, handTwist = 0, palmNormal = null) {
    const upName = 'upperArm' + suf, foName = 'forearm' + suf, haName = 'hand' + suf;
    const { Lu, Lf } = this.armLen[suf];
    const S = this.jointPos(upName);
    const { mid: E, target: W } = solveIK2(S, wristTarget, Lu, Lf, poleDir);

    const Q_up = orthoBasisQuat(E.clone().sub(S), poleDir.clone().negate());
    this.placeRootQ(upName, Q_up);

    const Q_fore = childHingeQuat(Q_up, W.clone().sub(E));
    this.placeRootQ(foName, Q_fore);

    const hDir = (handDir ? handDir.clone() : W.clone().sub(E)).normalize();
    let Q_hand;
    if (palmNormal) {
      Q_hand = orthoBasisQuat(hDir, palmNormal);
      if (handTwist) Q_hand.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, handTwist));
    } else {
      Q_hand = this.Q[foName].clone().multiply(this.restLocalQuat[this.bi(haName)]);
      const curY = Y_AXIS.clone().applyQuaternion(Q_hand);
      const qSwing = new THREE.Quaternion().setFromUnitVectors(curY, hDir);
      Q_hand.premultiply(qSwing);
      if (handTwist) Q_hand.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, handTwist));
    }
    this.placeRootQ(haName, Q_hand);
    return { shoulder: S, elbow: this.jointPos(foName), wrist: this.jointPos(haName) };
  }

  /**
   * Leg IK in root space. poleDir = kneecap direction (anterior knee side).
   * footAngle: radians of plantarflexion relative to bind ankle angle (positive = point toes,
   * negative = dorsiflex/pull toes up). Or pass a Vector3 footDir for legacy direction aiming.
   */
  ikLeg(suf, ankleTarget, poleDir, footAngle = 0.32, turnOut = 0) {
    const thName = 'thigh' + suf, shName = 'shin' + suf, ftName = 'foot' + suf;
    const { Lt, Ls } = this.legLen[suf];
    const H = this.jointPos(thName);
    const { mid: K, target: A } = solveIK2(H, ankleTarget, Lt, Ls, poleDir);

    const Q_th = orthoBasisQuat(K.clone().sub(H), poleDir.clone().negate());
    this.placeRootQ(thName, Q_th);

    const Q_sh = childHingeQuat(Q_th, A.clone().sub(K));
    this.placeRootQ(shName, Q_sh);

    if (footAngle && footAngle.isVector3) {
      const dorsumRef = this.dorsumInShin[suf].clone().applyQuaternion(this.Q[shName]);
      const Qf = orthoBasisQuat(footAngle, dorsumRef);
      this.placeRootQ(ftName, Qf);
    } else {
      const ang = typeof footAngle === 'number' ? clamp(footAngle, -0.75, 1.35) : 0.32;
      let fq = new THREE.Quaternion().setFromAxisAngle(X_AXIS, ang).multiply(this.restLocalQuat[this.bi(ftName)]);
      if (turnOut) fq = fq.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, turnOut));
      this.bones[this.bi(ftName)].quaternion.copy(fq);
      this.updateFK();
    }
    return { hip: H, knee: this.jointPos(shName), ankle: this.jointPos(ftName) };
  }

  /**
   * Finger posing. Fingers curl toward +Z local (palm normal), so positive curl closes the hand.
   * opts: { curl, spread, thumbCurl, curlDistalRatio }
   */
  poseFingers(suf, opts = {}) {
    const curl = clamp(opts.curl ?? 0.12, -0.06, 1.05);
    const spread = clamp(opts.spread ?? 0.0, 0, 0.35);
    const thumbCurl = clamp(opts.thumbCurl ?? curl * 0.8, -0.05, 1.0);
    const distalRatio = opts.curlDistalRatio ?? 1.18;
    const side = suf === 'L' ? 1 : -1;

    for (const fn of this.fingerNames) {
      const isThumb = fn === 'thumb';
      const fd = this.fingerData[suf][fn];
      const b1 = this.bones[this.bi(fn + '1' + suf)];
      const b2 = this.bones[this.bi(fn + '2' + suf)];
      const c = isThumb ? thumbCurl : curl * (fn === 'pinky' ? 1.06 : 1);
      // Local +X rotation moves +Y (phalanx) toward +Z (palm normal) = flexion toward palm.
      const qCurl1 = new THREE.Quaternion().setFromAxisAngle(X_AXIS, c * (isThumb ? 0.85 : 1));
      const qCurl2 = new THREE.Quaternion().setFromAxisAngle(X_AXIS, c * distalRatio * (isThumb ? 0.8 : 1));
      if (isThumb) {
        // Gentle thumb opposition toward index finger across palm
        const qOpp = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, side * thumbCurl * 0.18);
        b1.quaternion.copy(qOpp.multiply(qCurl1));
      } else if (spread > 0.001) {
        // Local X points from thumb side toward pinky side; spread fan sign from measured knuckle offset
        const dirX = fd.spreadX >= 0 ? 1 : -1;
        const qSpread = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -dirX * spread * (fn === 'middle' ? 0.15 : 0.5));
        b1.quaternion.copy(qSpread.multiply(qCurl1));
      } else {
        b1.quaternion.copy(qCurl1);
      }
      b2.quaternion.copy(qCurl2);
    }
    this.updateFK();
  }

  curlFingers(suf, amount) {
    this.poseFingers(suf, { curl: amount, spread: 0 });
  }

  boneWorldPos(name, out = new THREE.Vector3()) {
    return out.setFromMatrixPosition(this.bones[this.bi(name)].matrixWorld);
  }

  fingertipWorld(suf, out = new THREE.Vector3()) {
    const b = this.bones[this.bi('middle2' + suf)];
    const L2 = this.fingerData[suf].middle.L2;
    return out.set(0, L2, 0).applyMatrix4(b.matrixWorld);
  }

  updateWorld() { this.group.updateMatrixWorld(true); }
}
