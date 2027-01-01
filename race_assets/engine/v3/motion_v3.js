import * as THREE from 'three';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X_AXIS = V3(1, 0, 0), Y_AXIS = V3(0, 1, 0), Z_AXIS = V3(0, 0, 1);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Smooth Catmull-Rom interpolation through keyframed 3D vectors (clamped ends for non-cyclic motions)
function keyPath(keys, u) {
  const n = keys.length;
  const s = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(s));
  const t = s - i;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n - 1, i + 2)];
  const out = new THREE.Vector3();
  for (const c of ['x', 'y', 'z']) {
    const a = p0[c], b = p1[c], cc = p2[c], d = p3[c];
    out[c] = 0.5 * ((2 * b) + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (-a + 3 * b - 3 * cc + d) * t * t * t);
  }
  return out;
}

function keyNum(keys, u) {
  const n = keys.length, s = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(s)), t = s - i;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n - 1, i + 2)];
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}

// Periodic Catmull-Rom on cyclic tables of rows [phase, ...values], with keys wrapping over phase in [0, 1].
function cyclicSample(rows, p) {
  const m = rows[rows.length - 1][0] === 1 ? rows.length - 1 : rows.length;
  const cycP = ((p % 1) + 1) % 1;
  // Find interval among rows (assume last entry at phase 1 or wrap from last to first)
  let i = m - 1, u = 0;
  for (let k = 0; k < m; k++) {
    const t0 = rows[k][0], t1 = k + 1 < m ? rows[k + 1][0] : 1;
    if (cycP >= t0 && cycP <= t1) { i = k; u = (cycP - t0) / Math.max(1e-6, t1 - t0); break; }
    if (k === m - 1) { i = m - 1; const t0 = rows[m - 1][0]; u = (cycP - t0 + (cycP < t0 ? 1 : 0)) / Math.max(1e-6, 1 - t0); }
  }
  const idx = (k) => rows[((k % m) + m) % m];
  const r0 = idx(i - 1), r1 = idx(i), r2 = idx(i + 1), r3 = idx(i + 2);
  const out = new Array(r1.length - 1);
  const t = clamp(u, 0, 1), t2 = t * t, t3 = t2 * t;
  for (let c = 1; c < r1.length; c++) {
    const a = r0[c], b = r1[c], cc = r2[c], d = r3[c];
    out[c - 1] = 0.5 * ((2 * b) + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
  }
  return out;
}

function qEuler(x, y, z) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(x || 0, y || 0, z || 0, 'YXZ')); }

// ---- Coordinate helpers ----
// Pelvis anatomical frame: +x = character's left, +y = along spine toward head, +z = belly/chest front.
// This frame moves & rotates with the hips bone, so prone, supine, rolled and diving poses share ONE intuitive authoring space.
function pelvisQ(rig) { return rig.Q['hips'] || new THREE.Quaternion(); }
function bPos(rig, vPelvis) { return vPelvis.clone().applyQuaternion(pelvisQ(rig)).add(rig.jointPos('hips')); }
function bDir(rig, vPelvis) { return vPelvis.clone().applyQuaternion(pelvisQ(rig)); }

// Pole vector for IK that reproduces a desired joint mid position E/K exactly from A -> B chord.
function poleForChord(A, Mid, B) {
  const ab = B.clone().sub(A);
  const l2 = ab.lengthSq() || 1e-9;
  const p = Mid.clone().sub(A).addScaledVector(ab, -(Mid.clone().sub(A)).dot(ab) / l2);
  if (p.lengthSq() < 1e-8) p.copy(ab).cross(X_AXIS);
  return p.normalize();
}

// Arm placement from upper-arm & forearm directions in ROOT space: exact bone lengths, exact elbow hinge, explicit palm normal.
function armFromDirs(rig, suf, uDir, fDir, handDir, palmNormal, fingerOpts = null, handTwist = 0) {
  const S = rig.jointPos('upperArm' + suf);
  const { Lu, Lf } = rig.armLen[suf];
  const u = uDir.clone().normalize(), f = fDir.clone().normalize();
  const E = S.clone().addScaledVector(u, Lu);
  const W = E.clone().addScaledVector(f, Lf);
  rig.ikArm(suf, W, poleForChord(S, E, W), handDir, handTwist, palmNormal);
  if (fingerOpts) {
    if (typeof fingerOpts === 'number') rig.curlFingers(suf, fingerOpts);
    else rig.poseFingers(suf, fingerOpts);
  }
}

// Arm placement from pelvis-local wrist target, elbow-apex pole, finger direction, palm normal and finger shape.
function armPelvis(rig, suf, wristPelvis, polePelvis, handDirPelvis, palmPelvis, fingerOpts = { curl: 0.12 }) {
  const wristRoot = bPos(rig, wristPelvis);
  const poleRoot = bDir(rig, polePelvis);
  const hDirRoot = bDir(rig, handDirPelvis);
  const palmRoot = bDir(rig, palmPelvis);
  rig.ikArm(suf, wristRoot, poleRoot, hDirRoot, 0, palmRoot);
  if (fingerOpts) {
    if (typeof fingerOpts === 'number') rig.curlFingers(suf, fingerOpts);
    else rig.poseFingers(suf, fingerOpts);
  }
}

/**
 * Anatomical leg placement from joint angles (degrees of freedom match real hip/knee/ankle mechanics).
 * Angles in radians:
 *  hipFlex:  positive = thigh swings toward belly (+z pelvis, hip flexion), negative = toward back (-z).
 *  hipAbd:   positive = leg abducts away from midline (outward).
 *  kneeFlex: positive = knee bends shin toward calf/butt (-z pelvis). Always >= 0 anatomically (clamped here).
 *  footAngle: plantarflexion relative to neutral (positive = point toes).
 */
export function legAnatomical(rig, suf, hipFlex, hipAbd = 0, kneeFlex = 0.05, footAngle = 0.6, turnOut = 0, ankleOut = 0) {
  const side = suf === 'L' ? 1 : -1;
  const kf = Math.max(0, kneeFlex);
  // Thigh direction in pelvis local frame: -y is straight down the leg at rest.
  const dTh = V3(side * Math.sin(hipAbd), -Math.cos(hipAbd) * Math.cos(hipFlex), Math.sin(hipFlex)).normalize();
  // Knee flexion rotates shin direction toward posterior calf (-z pelvis) around lateral knee hinge axis.
  let axis = new THREE.Vector3().crossVectors(dTh, V3(0, 0, -1));
  if (axis.lengthSq() < 1e-6) axis = X_AXIS.clone();
  axis.normalize();
  const dSh = dTh.clone().applyAxisAngle(axis, kf).normalize();

  const thName = 'thigh' + suf, shName = 'shin' + suf;
  const { Lt, Ls } = rig.legLen[suf];
  const H = rig.jointPos(thName);
  const dThRoot = bDir(rig, dTh).normalize();
  const dShRoot = bDir(rig, dSh).normalize();
  const K = H.clone().addScaledVector(dThRoot, Lt);
  const A = K.clone().addScaledVector(dShRoot, Ls);
  if (ankleOut) A.x += side * ankleOut * rig.s;
  // Kneecap faces +z in pelvis (anterior); turnOut is positive = soles/toes turn outward for BOTH feet.
  const pole = poleForChord(H, K, A);
  rig.ikLeg(suf, A, pole, footAngle, side * turnOut);
  return { knee: K, ankle: A };
}

// Periodic monotone cubic Hermite (Fritsch-Carlson harmonic-mean tangents): C1 smooth, never overshoots,
// holds flat segments perfectly flat, wraps cyclically over phase in [0, 1].
function monotoneHermiteScalars(rows, p) {
  const m = rows[rows.length - 1][0] === 1 ? rows.length - 1 : rows.length;
  const cycP = ((p % 1) + 1) % 1;
  let i = m - 1, t0 = rows[m - 1][0], t1 = 1 + rows[0][0];
  for (let k = 0; k < m; k++) {
    const a = rows[k][0], b = k + 1 < m ? rows[k + 1][0] : 1 + rows[0][0];
    if (cycP >= a && cycP <= b) { i = k; t0 = a; t1 = b; break; }
  }
  const x = clamp((cycP < t0 ? cycP + 1 : cycP) - t0, 0, t1 - t0) / Math.max(1e-5, t1 - t0);
  const timeAt = (k) => {
    if (k < 0) return rows[m - 1][0] - 1;
    if (k >= m) return 1 + rows[k - m][0];
    return rows[k][0];
  };
  const get = (k) => rows[((k % m) + m) % m];
  const out = [];
  for (let c = 1; c < rows[0].length; c++) {
    const v0 = get(i)[c], v1 = get(i + 1)[c], d = (v1 - v0) / Math.max(1e-5, t1 - t0);
    if (Math.abs(d) < 1e-9) { out.push(v0); continue; }
    const dP = (v0 - get(i - 1)[c]) / Math.max(1e-5, timeAt(i) - timeAt(i - 1));
    const dN = (get(i + 2)[c] - v1) / Math.max(1e-5, timeAt(i + 2) - timeAt(i + 1));
    const m0 = dP * d <= 0 ? 0 : (2 * dP * d) / (dP + d);
    const m1 = dN * d <= 0 ? 0 : (2 * dN * d) / (dN + d);
    const h = t1 - t0, x2 = x * x, x3 = x2 * x;
    out.push((2 * x3 - 3 * x2 + 1) * v0 + (x3 - 2 * x2 + x) * h * m0 + (-2 * x3 + 3 * x2) * v1 + (x3 - x2) * h * m1);
  }
  return out;
}

// Baked symmetric arm pose: uP/fP (upper-arm & forearm unit dirs in pelvis local), hP (finger dir), palmP (palm normal), curl.
// Reconstructed in pelvis frame then mapped through hips rotation -> exact mirror symmetry, zero twist flips.
function poseBakedArm(rig, baked, p) {
  const sc = monotoneHermiteScalars(baked, p);
  const curl = sc[12];
  const fingerOpts = { curl, spread: 0.02 + 0.04 * curl, thumbCurl: curl * 0.85 };
  for (const [suf, side] of [['L', 1], ['R', -1]]) {
    const uR = bDir(rig, V3(side * sc[0], sc[1], sc[2])).normalize();
    const fR = bDir(rig, V3(side * sc[3], sc[4], sc[5])).normalize();
    const hRoot = bDir(rig, V3(side * sc[6], sc[7], sc[8])).normalize();
    const palmRoot = bDir(rig, V3(side * sc[9], sc[10], sc[11])).normalize();
    armFromDirs(rig, suf, uR, fR, hRoot, palmRoot, fingerOpts);
  }
}


// Zero-twist toe alignment for pointed-toe segments: maps exact foot local toe axis to desired toe direction
// and foot lateral axis to outward horizontal, removing duck-foot splay without flipping sole/dorsum roll.
const FOOT_Q_LINV = {
  L: new THREE.Quaternion(0.18895557, 0.65506198, -0.20984826, 0.7008233),
  R: new THREE.Quaternion(0.18895557, -0.65506198, 0.20984826, 0.7008233),
};
function poseFootPoint(rig, suf, pointAmt, pitch = 0.1) {
  if (pointAmt <= 0.001) return;
  const amt = clamp(pointAmt, 0, 1);
  const ankle = rig.jointPos('foot' + suf), shin = rig.jointPos('shin' + suf);
  const shinDir = ankle.clone().sub(shin).normalize();
  const yW = shinDir.clone().add(V3(0, -pitch, 0)).normalize();
  const side = suf === 'L' ? 1 : -1;
  const zHint = V3(side, 0, 0);
  const zW = zHint.clone().addScaledVector(yW, -zHint.dot(yW)).normalize();
  const xW = new THREE.Vector3().crossVectors(yW, zW).normalize();
  const mW = new THREE.Matrix4().makeBasis(xW, yW, zW);
  const qPoint = new THREE.Quaternion().setFromRotationMatrix(mW).multiply(FOOT_Q_LINV[suf]);
  const qCur = rig.Q['foot' + suf].clone();
  qCur.slerp(qPoint, amt);
  rig.placeRootQ('foot' + suf, qCur);
}

// Streamline hand/finger setup: palms facing each other (in pelvis local: L palm -x, R palm +x), fingers long & straight.
function streamlineArms(rig, spreadX = 0.046, forwardY = 1.075, zPelvis = -0.01, curl = 0.03) {
  for (const [suf, side] of [['L', 1], ['R', -1]]) {
    armPelvis(
      rig, suf,
      V3(side * spreadX, forwardY, zPelvis),
      V3(side * 0.35, 0.0, -0.55), // elbow-apex slightly toward back/outside so arms stay straight & parallel
      V3(0, 1, 0.02),
      V3(-side * 1, 0, 0),        // palms facing inward toward each other
      { curl, spread: 0, thumbCurl: curl * 1.2 },
    );
  }
}

// ================= START SHARED HELPERS =================
// Non-wrapping Catmull-Rom on rows [[u, value], ...] with non-uniform u keys.
function splineKeys(rows, u) {
  const n = rows.length;
  const tt = clamp(u, rows[0][0], rows[n - 1][0]);
  let j = 1;
  while (j < n - 1 && tt > rows[j][0]) j++;
  const a = rows[j - 1], b = rows[j];
  const span = Math.max(1e-6, b[0] - a[0]);
  const t = clamp((tt - a[0]) / span, 0, 1);
  const prev = rows[Math.max(0, j - 2)], next = rows[Math.min(n - 1, j + 1)];
  const m0 = (j === 1 ? (b[1] - a[1]) / span : (b[1] - prev[1]) / Math.max(1e-6, b[0] - prev[0])) * span;
  const m1 = (j === n - 1 ? (b[1] - a[1]) / span : (next[1] - a[1]) / Math.max(1e-6, next[0] - a[0])) * span;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * m1;
}

// World <-> rig-root local transform for group rotated only around Y (matches RacerV3 / Group).
function rootFromWorld(g, wx, wy, wz, out = new THREE.Vector3()) {
  const dx = wx - g.position.x, dy = wy - g.position.y, dz = wz - g.position.z;
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  return out.set(c * dx - s * dz, dy, s * dx + c * dz);
}

// Smoothly crossfade current bone local quaternions into applyTargetFn() pose; w=1 runs target exactly.
const _blendSaved = [];
const _blendTmp = new THREE.Quaternion();
export function blendPoseTo(rig, applyTargetFn, w) {
  if (w <= 0.0001) return;
  const bones = rig.bones;
  if (_blendSaved.length !== bones.length) {
    _blendSaved.length = 0;
    for (let i = 0; i < bones.length; i++) _blendSaved.push(new THREE.Quaternion());
  }
  for (let i = 0; i < bones.length; i++) _blendSaved[i].copy(bones[i].quaternion);
  applyTargetFn();
  if (w >= 0.9999) return;
  for (let i = 0; i < bones.length; i++) {
    _blendTmp.copy(bones[i].quaternion);
    bones[i].quaternion.copy(_blendSaved[i]).slerp(_blendTmp, w);
  }
  rig.updateFK();
}

// Prone streamline launch/dive line shared by end of takeoff and start of flight.
function poseDiveLine(rig, hipPitch = 1.44) {
  rig.resetAll();
  torso(rig, { hipX: hipPitch, spineX: 0, chestX: 0, headX: -0.16 });
  streamlineArms(rig, 0.046, 1.075, -0.01, 0.03);
  legAnatomical(rig, 'L', 0.02, 0.008, 0.04, 0.80);
  legAnatomical(rig, 'R', 0.02, 0.008, 0.04, 0.80);
}

// ================= TRACK START (freestyle / breaststroke / butterfly) =================
// Verified geometry: block top surface yTop(wx) = 1.605 - 0.10*(wx + 26.6), front lip at wx = -26.16, y = 1.561.
// Group origin is the pelvis; yaw = +PI/2 maps root +Z -> world +X (toward pool) and root +X -> world -Z.
export const TRACK_START_READY = { x: -26.60, y: 2.06 };

export function trackStartHipPos(u) {
  const uu = clamp(u, 0, 1);
  return [
    splineKeys([[0, TRACK_START_READY.x], [0.64, -26.37], [1, -25.82]], uu),
    splineKeys([[0, TRACK_START_READY.y], [0.64, 2.20], [1, 2.38]], uu),
  ];
}

function poseTrackStartReady(rig) {
  const g = rig.group, laneZ = g.position.z;
  torso(rig, { hipX: 1.50, spineX: 0.16, chestX: 0.06, neckX: 0.04, headX: -0.12 });
  const yTop = (x) => 1.605 - 0.10 * (x + 26.6);
  const ankL = rootFromWorld(g, -26.90, yTop(-26.90) + 0.085, laneZ - 0.15);
  const ankR = rootFromWorld(g, -26.35, yTop(-26.35) + 0.085, laneZ + 0.15);
  rig.ikLeg('L', ankL, V3(0.16, 0.35, 1).normalize(), 0.28);
  rig.ikLeg('R', ankR, V3(-0.14, 0.45, 1).normalize(), 0.22);

  const hDir = V3(0, -0.55, 0.835).normalize(), palmN = V3(0, -0.835, -0.55).normalize();
  const wrL = rootFromWorld(g, -26.235, 1.655, laneZ - 0.15);
  const wrR = rootFromWorld(g, -26.235, 1.655, laneZ + 0.15);
  rig.ikArm('L', wrL, V3(0.35, -0.25, -1).normalize(), hDir, 0, palmN);
  rig.ikArm('R', wrR, V3(-0.35, -0.25, -1).normalize(), hDir, 0, palmN);
  rig.poseFingers('L', { curl: 0.775, spread: 0.02, thumbCurl: 0.62 });
  rig.poseFingers('R', { curl: 0.775, spread: 0.02, thumbCurl: 0.62 });
}

export function poseTrackStart(rig, u, t = 0) {
  rig.resetAll();
  if (u <= 0.00001) { poseTrackStartReady(rig); return; }

  const g = rig.group, laneZ = g.position.z, uu = clamp(u, 0, 1);
  torso(rig, {
    hipX: splineKeys([[0, 1.50], [0.35, 1.62], [0.68, 1.48], [1, 1.44]], uu),
    spineX: lerp(0.16, 0, smooth(0, 0.72, uu)),
    chestX: lerp(0.06, 0, smooth(0, 0.72, uu)),
    neckX: lerp(0.04, 0, smooth(0, 0.6, uu)),
    headX: lerp(-0.12, -0.16, smooth(0, 0.7, uu)),
  });

  // Feet stay glued to block in WORLD space until liftoff; front foot releases slightly before rear foot.
  const yTop = (x) => 1.605 - 0.10 * (x + 26.6);
  const footSpecs = [
    { suf: 'L', ax: -26.90, az: laneZ - 0.15, fa0: 0.28, leaveU: 0.64, pole0: V3(0.16, 0.35, 1), sideP: 1 },
    { suf: 'R', ax: -26.35, az: laneZ + 0.15, fa0: 0.22, leaveU: 0.53, pole0: V3(-0.14, 0.45, 1), sideP: -1 },
  ];
  for (const f of footSpecs) {
    const ay = yTop(f.ax) + 0.085;
    const lockedRoot = rootFromWorld(g, f.ax, ay, f.az);
    let ankRoot = lockedRoot.clone();
    let fa = f.fa0;
    if (uu > f.leaveU) {
      const k = smooth(f.leaveU, Math.min(0.98, f.leaveU + 0.28), uu);
      const streamAnk = bPos(rig, V3(f.sideP * 0.085, -0.78, -0.02));
      ankRoot.lerp(streamAnk, k);
      fa = lerp(f.fa0, 0.80, k);
    }
    const pole = f.pole0.clone().lerp(V3(f.sideP * 0.04, -0.15, 1), smooth(0.2, 0.85, uu)).normalize();
    rig.ikLeg(f.suf, ankRoot, pole, fa);
  }

  // Hands pull on lip briefly, then whip directly forward into tight streamline before liftoff.
  const uRel = 0.06;
  const hDir0 = V3(0, -0.55, 0.835).normalize(), palmN0 = V3(0, -0.835, -0.55).normalize();
  const armSpecs = [
    { suf: 'L', sideRoot: 1, sidePelv: 1, wz: laneZ - 0.15, pole0: V3(0.35, -0.25, -1).normalize() },
    { suf: 'R', sideRoot: -1, sidePelv: -1, wz: laneZ + 0.15, pole0: V3(-0.35, -0.25, -1).normalize() },
  ];
  const kSwing = clamp((uu - uRel) / (0.54 - uRel), 0, 1);
  for (const a of armSpecs) {
    const k0 = rootFromWorld(g, -26.235, 1.655, a.wz);
    const swLat = bPos(rig, V3(a.sidePelv * 0.046, 1.075, -0.01)); // exact streamline wrist in root space
    const k1 = V3(a.sideRoot * 0.16, -0.05, 0.72);
    const k2 = V3(a.sideRoot * 0.06, 0.14, 1.02);
    const wr = uu <= uRel ? k0 : keyPath([k0, k1, k2, swLat], kSwing);
    // Converge elbow pole, finger dir and palm normal to the EXACT streamlineArms parameters.
    const streamPole = bDir(rig, V3(a.sidePelv * 0.35, 0.0, -0.55)).normalize();
    const pole = a.pole0.clone().lerp(streamPole, smooth(uRel, 0.46, uu)).normalize();
    const hDir = hDir0.clone().lerp(bDir(rig, V3(0, 1, 0.02)).normalize(), smooth(uRel, 0.46, uu)).normalize();
    const palm = palmN0.clone().lerp(bDir(rig, V3(-a.sidePelv, 0, 0)).normalize(), smooth(uRel, 0.46, uu)).normalize();
    rig.ikArm(a.suf, wr, pole, hDir, 0, palm);
  }
  const grip = lerp(0.775, 0.03, smooth(uRel, 0.46, uu));
  const sp = lerp(0.02, 0, smooth(uRel, 0.46, uu));
  rig.poseFingers('L', { curl: grip, spread: sp, thumbCurl: grip * 1.2 });
  rig.poseFingers('R', { curl: grip, spread: sp, thumbCurl: grip * 1.2 });

  // Exact seamless handoff into poseFlight(u=0), starting only after both feet have left the block.
  blendPoseTo(rig, () => poseDiveLine(rig, 1.44), smooth(0.66, 1.0, uu));
}

// ================= FLIGHT / STREAMLINE ENTRY =================
export function poseFlight(rig, u, t = 0) {
  rig.resetAll();
  // Launch slightly nose-up off block, level over the arc, then clean ~30 deg nose-down entry line.
  const pitch = splineKeys([[0, 1.44], [0.38, 1.63], [1, 2.08]], clamp(u, 0, 1));
  poseDiveLine(rig, pitch);
}

// ================= UNDERWATER STREAMLINE + DOLPHIN KICKS =================
export function poseUnderwater(rig, t, u = 0) {
  rig.resetAll();
  const uu = clamp(u, 0, 1);
  const kickAmp = smooth(0.06, 0.28, uu) * (1 - smooth(0.80, 1.0, uu));
  const w = t * 8.5;
  const wave = Math.sin(w), wave2 = Math.sin(w - 0.85);
  const pitch = splineKeys([[0, 2.08], [0.32, 1.62], [1, 1.57]], uu);
  torso(rig, {
    hipX: pitch + 0.045 * wave * kickAmp,
    spineX: 0.045 * wave2 * kickAmp, chestX: 0.035 * Math.sin(w - 1.5) * kickAmp,
    headX: -0.16,
  });
  streamlineArms(rig, lerp(0.046, 0.044, kickAmp), lerp(1.075, 1.08, kickAmp), -0.01, 0.03);
  const hipF = 0.20 * Math.sin(w - 0.4) * kickAmp + 0.02 * (1 - kickAmp);
  const kneeF = 0.04 * (1 - kickAmp) + (0.20 + 0.18 * Math.sin(w - 1.35)) * kickAmp;
  const ankP = 0.80 * (1 - kickAmp) + (0.78 + 0.22 * Math.sin(w - 2.1)) * kickAmp;
  legAnatomical(rig, 'L', hipF, 0.008, kneeF, ankP);
  legAnatomical(rig, 'R', hipF, 0.008, kneeF, ankP);
}

// ================= FREESTYLE =================
// Arm direction curves adapted from mike007jd/poolside-club src/stroke.js (author's permission).
// Each row: [phase, upper(out,up,ahead), palm(inward,pitch,roll), forearm(out,up,ahead)] in reference prone root frame.
const FREESTYLE_FRAMES = [
  [0,    .189,.134,.97,  .143,.131,.17,  -.224,-.014,.974],
  [.076, .247,.176,.954, .194,.21,.17,   -.27,-.081,.96],
  [.149, .36,.233,.9,    .25,.439,.148,  -.341,-.263,.906],
  [.201, .534,.207,.817, .32,.753,.131,  -.501,-.503,.716],
  [.247, .692,.054,.703, .42,1.08,.118,  -.56,-.731,.389],
  [.292, .79,-.27,.52,   .48,1.53,.055,  -.62,-.79,.06],
  [.334, .76,-.61,.21,   .43,1.91,.04,   -.58,-.75,-.32],
  [.376, .62,-.75,-.25,  .28,2.31,.143,  -.47,-.59,-.65],
  [.418, .41,-.54,-.74,  .11,2.73,.34,   -.25,-.37,-.89],
  [.461, .27,-.12,-.95,  -.04,2.97,.60,  .04,-.235,-.97],
  [.501, .31,.34,-.89,   -.24,2.86,.88,  .19,-.265,-.94],
  [.54,  .39,.69,-.60,   -.37,2.65,1.06, .345,-.323,-.89],
  [.574, .44,.83,-.34,   -.5,2.39,1.18,  .55,-.36,-.75],
  [.612, .46,.89,-.03,   -.61,2.08,1.29, .786,-.381,-.489],
  [.651, .48,.847,.22,   -.687,1.55,1.21,.902,-.361,-.053],
  [.687, .48,.765,.439,  -.589,1.01,1.04,.806,-.309,.399],
  [.72,  .465,.68,.58,   -.29,.688,.82,  .49,-.263,.777],
  [.754, .453,.621,.619, .139,.521,.52,  -.075,-.286,.93],
  [.788, .439,.516,.695, .296,.419,.292,-.327,-.361,.889],
  [.833, .411,.366,.823, .245,.289,.215,-.384,-.291,.9],
  [.894, .283,.213,.919, .184,.19,.167, -.287,-.171,.938],
  [.965, .183,.132,.97,  .133,.106,.152,-.224,-.038,.974],
  [1,    .189,.134,.97,  .143,.131,.17, -.224,-.014,.974],
];

const pulse01 = (u) => u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 2 : 0;

function sampleStrokeFrame(nodes, time) {
  const tt = clamp(time, 0, 1);
  let j = 1;
  while (j < nodes.length - 1 && tt > nodes[j][0]) j++;
  const a = nodes[j - 1], b = nodes[j], m = nodes[Math.max(j - 2, 0)], n = nodes[Math.min(j + 1, nodes.length - 1)];
  const u = clamp((tt - a[0]) / (b[0] - a[0] || 1e-6), 0, 1), q = u * u;
  const span = b[0] - a[0];
  const lead = (q * u - 2 * q + u) * span / Math.max(1e-6, b[0] - m[0]);
  const tail = (q * u - q) * span / Math.max(1e-6, n[0] - a[0]);
  const c = 3 * q - 2 * u * q, out = new Array(9);
  for (let k = 1; k < a.length; k++) out[k - 1] = a[k] + c * (b[k] - a[k]) + lead * (b[k] - m[k]) + tail * (n[k] - a[k]);
  return out;
}

// Cyclic palm-normal keys in reference prone root frame (left hand: -x inward, -y down to floor, -z back toward feet).
const FREE_PALM_KEYS = [
  [0.00, -0.92, -0.10, -0.35],
  [0.10, -0.80, -0.30, -0.50],
  [0.22, -0.38, -0.55, -0.74],
  [0.34, -0.15, -0.40, -0.90], // pull: palm pushes water back toward feet (-Z root)
  [0.46, -0.10, -0.35, -0.92], // push-off past hip
  [0.56, -0.65, -0.55, -0.20], // relaxed exit, palm faces thigh/back
  [0.70, -0.80, -0.45,  0.15], // recovery: palm relaxed inward-down
  [0.86, -0.90, -0.20,  0.10],
  [1.00, -0.92, -0.10, -0.35],
];

function freestyleArm(rig, suf, side, phase, otherPhase, qDelta) {
  const p = ((phase % 1) + 1) % 1;
  const other = ((otherPhase % 1) + 1) % 1;
  const overlap = smooth(.35, .59, other) * (1 - smooth(.864, .988, other));
  const sampleTime = p - .046 * pulse01(p / .31) * overlap;
  const f = sampleStrokeFrame(FREESTYLE_FRAMES, sampleTime);

  const upper = V3(side * f[0], f[1], f[2]);
  const fore = V3(side * f[6], f[7], f[8]);
  const catchShape = smooth(.08, .16, p) * (1 - smooth(.30, .42, p));
  const pullShape = smooth(.24, .34, p) * (1 - smooth(.43, .52, p));
  const recovery = smooth(.50, .61, p) * (1 - smooth(.90, .99, p));

  upper.x += side * (.08 * catchShape + .23 * recovery);
  upper.y += .07 * catchShape + .07 * recovery;
  upper.z += .04 * recovery;
  fore.x += side * (.07 * recovery - .06 * pullShape);
  fore.y += -.10 * catchShape + .05 * recovery;
  fore.z += -.11 * pullShape + .06 * recovery;
  upper.normalize(); fore.normalize();

  // Reference-frame directions mapped into current (rolled) body root frame via qDelta.
  const uRoot = upper.applyQuaternion(qDelta);
  const fRoot = fore.applyQuaternion(qDelta);

  const inward = f[3], pitch = f[4] - .07 * catchShape + .10 * recovery;
  const handRef = V3(-side * Math.sin(inward), -Math.cos(inward) * Math.sin(pitch), Math.cos(inward) * Math.cos(pitch));
  handRef.x += side * 0.30 * recovery; // keep recovering hand clear of the swim cap
  handRef.normalize();
  const hDir = handRef.applyQuaternion(qDelta);

  const pk = cyclicSample(FREE_PALM_KEYS, p);
  // FREE_PALM_KEYS written for left hand (side=+1): mirror x for right hand
  const palmRef = V3(pk[0] * side, pk[1], pk[2]).normalize();
  const palmN = palmRef.applyQuaternion(qDelta);

  armFromDirs(rig, suf, uRoot, fRoot, hDir, palmN, { curl: 0.07 + 0.06 * recovery, spread: 0.02, thumbCurl: 0.06 }, side * 0.05);
}

export function poseFreestyle(rig, phase, t = 0) {
  const p = ((phase % 1) + 1) % 1;
  const pL = p, pR = (phase + 0.5) % 1;
  // True longitudinal body roll around root Z axis: recovering (L) shoulder rises while opposite pulls.
  const roll = -0.38 * Math.sin(phase * Math.PI * 2);
  const breathe = smooth(.50, .62, pL) * (1 - smooth(.82, .94, pL));

  torso(rig, {
    hipX: 1.57, hipRollZ: roll, hipZ: 0,
    spineX: 0.02 * Math.sin(p * Math.PI * 4), chestX: 0.015,
    headX: -0.22 - 0.06 * breathe, headY: 0.62 * breathe,
  });

  // Rotate reference stroke directions by delta between current hips rotation and nominal 90-deg prone pitch.
  const qRef = qEuler(1.57, 0, 0);
  const qDelta = rig.Q['hips'].clone().multiply(qRef.clone().invert());

  freestyleArm(rig, 'L', 1, pL, pR, qDelta);
  freestyleArm(rig, 'R', -1, pR, pL, qDelta);

  // 6-beat flutter kick driven by stroke phase: 3 full left/right cycles per arm cycle, pelvis-local angles.
  const kf = phase * Math.PI * 6;
  const lFlex = 0.16 * Math.sin(kf), rFlex = 0.16 * Math.sin(kf + Math.PI);
  legAnatomical(rig, 'L', lFlex, 0.018, 0.20 + 0.13 * Math.sin(kf - 0.9), 0.72 + 0.16 * Math.sin(kf - 1.6));
  legAnatomical(rig, 'R', rFlex, 0.018, 0.20 + 0.13 * Math.sin(kf + Math.PI - 0.9), 0.72 + 0.16 * Math.sin(kf + Math.PI - 1.6));
}

function backstrokeLegs(rig, phase) {
  const kf = phase * Math.PI * 4; // flutter kick on back, knees point toward +z pelvis (up toward surface)
  const lFlex = 0.14 * Math.sin(kf), rFlex = 0.14 * Math.sin(kf + Math.PI);
  legAnatomical(rig, 'L', lFlex, 0.02, 0.14 + 0.11 * Math.sin(kf - 0.9), 0.68 + 0.12 * Math.sin(kf - 1.5));
  legAnatomical(rig, 'R', rFlex, 0.02, 0.14 + 0.11 * Math.sin(kf + Math.PI - 0.9), 0.68 + 0.12 * Math.sin(kf + Math.PI - 1.5));
}

// Backstroke wrist paths in pelvis local coordinates (+y headward, +z belly = UP toward sky on back, -z = pool floor side).
// Thumb exits first (palm inward), pinky enters first (palm outward) — palm normal rotates continuously over recovery.
const BACK_WRIST_KEYS = [
  [0.00, 0.27, 1.01, -0.02],
  [0.10, 0.32, 0.83, -0.18],
  [0.23, 0.35, 0.44, -0.30],
  [0.36, 0.26, 0.13, -0.15],
  [0.46, 0.27, 0.11,  0.10],
  [0.60, 0.31, 0.38,  0.43],
  [0.76, 0.29, 0.84,  0.36],
  [0.90, 0.27, 1.00,  0.14],
  [1.00, 0.27, 1.01, -0.02],
];
const BACK_PALM_KEYS = [
  [0.00, 0.88, -0.42, -0.15], // pinky-first entry: palm faces outward (+side*x) & slightly toward feet
  [0.12, 0.22, -0.92, -0.30], // catch: palm turns to push water toward feet (-y pelvis)
  [0.28, 0.05, -0.96, -0.25], // pull under body
  [0.40, 0.18, -0.95, -0.05], // push past hip
  [0.48, -0.92, -0.25, 0.25], // thumb-first exit: palm faces inward (-side*x)
  [0.65, -0.45, -0.10, 0.88], // overhead recovery: palm faces sky/up (+z pelvis)
  [0.82, 0.25, -0.25, 0.93],  // hand rotates open for pinky-first entry
  [0.93, 0.72, -0.55, 0.42],
  [1.00, 0.88, -0.42, -0.15],
];

function backstrokeArm(rig, suf, side, phase) {
  const p = ((phase % 1) + 1) % 1;
  const wk = cyclicSample(BACK_WRIST_KEYS, p);
  const wristP = V3(side * wk[0], wk[1], wk[2]);
  const pk = cyclicSample(BACK_PALM_KEYS, p);
  const palmP = V3(side * pk[0], pk[1], pk[2]).normalize();

  // Elbow-apex pole in pelvis frame: outward and toward belly/sky during underwater pull (elbow bends naturally, not locked straight)
  const pullW = smooth(0.03, 0.14, p) * (1 - smooth(0.40, 0.52, p));
  const poleP = V3(side * lerp(0.85, 0.72, pullW), lerp(0.15, -0.25, pullW), lerp(0.35, 0.55, pullW)).normalize();

  // Finger direction follows forearm-ish line toward wrist from shoulder, with slight natural angle
  const hDirP = wristP.clone().sub(V3(side * 0.195, 0.575, -0.04)).normalize().lerp(V3(0, 1, -0.1).normalize(), 0.25).normalize();
  armPelvis(rig, suf, wristP, poleP, hDirP, palmP, { curl: 0.09, spread: 0.015, thumbCurl: 0.08 });
}

// ================= BACKSTROKE (head-first, supine) =================
export function poseBackstroke(rig, phase, t = 0) {
  const roll = 0.14 * Math.sin(phase * Math.PI * 2); // gentle axial roll about root Z
  torso(rig, {
    hipX: -1.57, hipZ: Math.PI, hipRollZ: roll,
    spineX: 0.015, chestX: 0.01, headX: -0.08,
  });
  const pL = ((phase % 1) + 1) % 1, pR = (((phase + 0.5) % 1) + 1) % 1;
  backstrokeArm(rig, 'L', 1, pL);
  backstrokeArm(rig, 'R', -1, pR);
  backstrokeLegs(rig, phase);
}

// ================= BACKSTROKE START (grip overhead wall-mounted bars -> push off wall) =================
// Supine frame: hipZ = PI, hipX in (-PI, -PI/2) keeps belly facing sky and head pool-ward (root +Z).
// Bars are cantilevered over the water at bar center (x = -23.10, y = 0.62), lanes at laneZ +/- 0.24 (L on +Z side).
export const BACK_START_READY = { x: -23.66, y: -0.08 };
const BK_ANK_WX = -24.116, BK_ANK_WY = -0.22;        // soles/balls on touchpad front face x = -24.175
const BK_WRIST_WX = -23.02, BK_WRIST_WY = 0.725;     // snug overhand grip around bar (-23.10, 0.62)

export function backStartHipPos(u) {
  const uu = clamp(u, 0, 1);
  return [
    splineKeys([[0, BACK_START_READY.x], [0.20, -23.70], [0.48, -23.43], [1, -21.35]], uu),
    splineKeys([[0, BACK_START_READY.y], [0.20, -0.03], [0.48, 0.07], [0.68, 0.22], [1, -0.04]], uu),
  ];
}

function poseBackSupineLine(rig) {
  rig.resetAll();
  torso(rig, { hipX: -1.53, hipZ: Math.PI, spineX: 0, chestX: 0, headX: -0.08 });
  streamlineArms(rig, 0.046, 1.075, -0.01, 0.04);
  legAnatomical(rig, 'L', 0.02, 0.01, 0.04, 0.76);
  legAnatomical(rig, 'R', 0.02, 0.01, 0.04, 0.76);
}

export function poseBackstrokeStart(rig, u = 0, t = 0) {
  rig.resetAll();
  const g = rig.group, laneZ = g.position.z;

  if (u <= 0.00001) {
    torso(rig, { hipX: -2.36, hipZ: Math.PI, spineX: -0.06, chestX: -0.03, neckX: 0, headX: -0.20 });
    const td = V3(0, 0.9889, 0.1483).normalize();
    // L side is on world +Z (laneZ + offset) in this supine orientation.
    rig.ikLeg('L', rootFromWorld(g, BK_ANK_WX, BK_ANK_WY, laneZ + 0.16), V3(0.0984, 0.9841, 0.1476).normalize(), td);
    rig.ikLeg('R', rootFromWorld(g, BK_ANK_WX, BK_ANK_WY, laneZ - 0.16), V3(-0.0984, 0.9841, 0.1476).normalize(), td);
    const hDir = V3(0, -0.4512, -0.8924).normalize(), palmN = V3(0, -0.8924, 0.4512).normalize();
    rig.ikArm('L', rootFromWorld(g, BK_WRIST_WX, BK_WRIST_WY, laneZ + 0.24), V3(-0.8602, -0.4838, 0.1613).normalize(), hDir, 0, palmN);
    rig.ikArm('R', rootFromWorld(g, BK_WRIST_WX, BK_WRIST_WY, laneZ - 0.24), V3(0.8602, -0.4838, 0.1613).normalize(), hDir, 0, palmN);
    rig.poseFingers('L', { curl: 0.8, spread: 0.02, thumbCurl: 0.64 });
    rig.poseFingers('R', { curl: 0.8, spread: 0.02, thumbCurl: 0.64 });
    return;
  }

  const uu = clamp(u, 0, 1);
  torso(rig, {
    hipX: splineKeys([[0, -2.36], [0.20, -2.42], [0.48, -1.98], [0.72, -1.70], [1, -1.53]], uu),
    hipZ: Math.PI,
    spineX: splineKeys([[0, -0.06], [0.2, -0.10], [0.5, -0.08], [1, 0]], uu),
    chestX: splineKeys([[0, -0.03], [0.25, -0.06], [1, 0]], uu),
    headX: lerp(-0.20, -0.08, smooth(0.1, 0.75, uu)),
  });

  // Feet stay planted on touchpad until push-off liftoff (u = 0.48).
  const tdReady = V3(0, 0.9889, 0.1483).normalize();
  const legSpecs = [
    { suf: 'L', az: laneZ + 0.16, pole: V3(0.0984, 0.9841, 0.1476).normalize(), sidePelv: 1 },
    { suf: 'R', az: laneZ - 0.16, pole: V3(-0.0984, 0.9841, 0.1476).normalize(), sidePelv: -1 },
  ];
  const uFeet = 0.48;
  const toeDirStream = bDir(rig, V3(0, -1, -0.02)).normalize();
  for (const l of legSpecs) {
    const lockedRoot = rootFromWorld(g, BK_ANK_WX, BK_ANK_WY, l.az);
    const ankRoot = lockedRoot.clone();
    if (uu > uFeet) {
      const k = smooth(uFeet, 0.80, uu);
      const streamAnk = bPos(rig, V3(l.sidePelv * 0.085, -0.78, -0.02));
      ankRoot.lerp(streamAnk, k);
    }
    const footDir = tdReady.clone().lerp(toeDirStream, smooth(uFeet - 0.06, 0.78, uu)).normalize();
    const pole = l.pole.clone().lerp(bDir(rig, V3(l.sidePelv * 0.05, -0.35, -1)).normalize(), smooth(0.34, 0.50, uu)).normalize();
    rig.ikLeg(l.suf, ankRoot, pole, footDir);
  }

  // Hands stay gripping bar until release (u = 0.20), then whip overhead into streamline.
  const uRel = 0.20;
  const hDir0 = V3(0, -0.4512, -0.8924).normalize(), palmN0 = V3(0, -0.8924, 0.4512).normalize();
  const armSpecs = [
    { suf: 'L', wz: laneZ + 0.24, pole0: V3(-0.8602, -0.4838, 0.1613).normalize(), sidePelv: 1 },
    { suf: 'R', wz: laneZ - 0.24, pole0: V3(0.8602, -0.4838, 0.1613).normalize(), sidePelv: -1 },
  ];
  const kSwing = clamp((uu - uRel) / (0.68 - uRel), 0, 1);
  for (const a of armSpecs) {
    const k0 = rootFromWorld(g, BK_WRIST_WX, BK_WRIST_WY, a.wz);
    const sw = bPos(rig, V3(a.sidePelv * 0.046, 1.075, -0.01));
    const k1 = V3(sw.x * 1.25, 0.62, 0.74);
    const k2 = V3(sw.x * 1.08, 0.42, 1.03);
    const wr = uu <= uRel ? k0 : keyPath([k0, k1, k2, sw], kSwing);
    const pole = a.pole0.clone().lerp(bDir(rig, V3(a.sidePelv * 0.35, 0, -0.55)).normalize(), smooth(uRel, 0.56, uu)).normalize();
    const hDir = hDir0.clone().lerp(bDir(rig, V3(0, 1, 0.02)).normalize(), smooth(uRel, 0.56, uu)).normalize();
    const palm = palmN0.clone().lerp(bDir(rig, V3(-a.sidePelv, 0, 0)).normalize(), smooth(uRel, 0.56, uu)).normalize();
    rig.ikArm(a.suf, wr, pole, hDir, 0, palm);
  }
  const grip = lerp(0.8, 0.04, smooth(uRel, 0.56, uu));
  const sp = lerp(0.02, 0, smooth(uRel, 0.56, uu));
  rig.poseFingers('L', { curl: grip, spread: sp, thumbCurl: grip * 1.2 });
  rig.poseFingers('R', { curl: grip, spread: sp, thumbCurl: grip * 1.2 });

  blendPoseTo(rig, () => poseBackSupineLine(rig), smooth(0.70, 1.0, uu));
}

// Underwater backstroke streamline matching poseBackstrokeStart(1) at u = 0, adding smooth kick after submersion.
export function poseBackstrokeUnderwater(rig, t, u = 0) {
  poseBackSupineLine(rig);
  const amp = smooth(0.0, 0.22, clamp(u, 0, 1));
  if (amp <= 0.0001) return;
  const kick = Math.sin(t * 9) * 0.075 * amp;
  legAnatomical(rig, 'L', 0.02 + kick, 0.01, 0.04 + 0.06 * amp, 0.75);
  legAnatomical(rig, 'R', 0.02 - kick, 0.01, 0.04 + 0.06 * amp, 0.75);
}

// ================= BREASTSTROKE =================
// Competitive "long glide -> outsweep -> high-elbow catch -> insweep & breath -> shoot forward & draw heels -> whip kick -> glide".
// Solved offline by exact 2-bone closed-form IK on a specified 3D wrist path with high-elbow placement, then baked.
// ARM columns: [p, uPx,uPy,uPz, fPx,fPy,fPz, hPx,hPy,hPz, palmPx,palmPy,palmPz, curl]
// All vectors are LEFT-arm unit directions in pelvis-local space (+x left, +y along spine to head, +z belly front);
// right arm mirrors x. Rows end with phase=1 closure row for seamless looping.
const BR_ARM_KEYS = [
  [0, -0.22161, 0.97454, -0.03414, -0.28618, 0.95223, 0.10655, -0.07971, 0.9966, 0.02072, 0.07965, -0.04061, 0.996, 0.04],
  [0.16, -0.22161, 0.97454, -0.03414, -0.28618, 0.95223, 0.10655, -0.07971, 0.9966, 0.02072, 0.07965, -0.04061, 0.996, 0.04],
  [0.27, 0.38363, 0.92273, -0.03747, -0.09539, 0.89647, 0.43272, 0.25014, 0.91875, 0.3055, 0.85536, -0.2542, 0.45137, 0.07],
  [0.37, 0.49752, 0.85424, 0.15083, -0.33462, 0.22116, 0.91603, -0.21715, -0.19348, 0.95677, -0.05013, -0.96386, 0.26166, 0.09],
  [0.47, 0.27964, 0.89503, 0.34746, -0.74445, -0.10643, 0.65914, -0.69811, 0.4795, 0.53171, -0.20177, -0.8441, 0.49677, 0.1],
  [0.57, -0.06925, 0.99556, 0.06375, -0.43281, 0.6123, 0.66164, -0.15217, 0.9367, 0.31535, 0, -0.43917, 0.8984, 0.06],
  [0.68, -0.19135, 0.97957, -0.06194, -0.31391, 0.92643, 0.20782, -0.07968, 0.99618, 0.03565, 0.05982, -0.04566, 0.99716, 0.04],
  [0.76, -0.22161, 0.97454, -0.03414, -0.28618, 0.95223, 0.10655, -0.07971, 0.9966, 0.02072, 0.07965, -0.04061, 0.996, 0.04],
  [1, -0.22161, 0.97454, -0.03414, -0.28618, 0.95223, 0.10655, -0.07971, 0.9966, 0.02072, 0.07965, -0.04061, 0.996, 0.04]
];

// Body table: [p, hipX, spineX, chestX, headX] (spineX/chestX negative = arch chest up, headX negative = lift chin)
const BR_BODY_KEYS = [
  [0, 1.58, 0, 0, -0.16],
  [0.16, 1.58, 0, 0, -0.16],
  [0.27, 1.565, -0.015, -0.01, -0.28],
  [0.37, 1.53, -0.035, -0.028, -0.5],
  [0.48, 1.5, -0.05, -0.04, -0.64],
  [0.58, 1.53, -0.025, -0.02, -0.44],
  [0.68, 1.575, 0, 0, -0.2],
  [0.76, 1.58, 0, 0, -0.16]
];

// Leg table: [p, hipFlex, hipAbd, kneeFlex, footAngle, turnOut, ankleOut]
// footAngle ~1.08 = toes pointed along shin; negative footAngle (~-0.46) + turnOut ~0.4 hooks soles out-back to catch water.
const BR_LEG_KEYS = [
  [0, -0.02, 0.015, 0.03, 1.08, 0, 0],
  [0.28, -0.02, 0.015, 0.03, 1.08, 0, 0],
  [0.38, 0.08, 0.04, 0.28, 0.75, 0.08, 0],
  [0.48, 0.32, 0.12, 0.88, 0.05, 0.32, 0],
  [0.58, 0.52, 0.15, 1.24, -0.46, 0.4, 0],
  [0.65, 0.34, 0.14, 0.68, 0.1, 0.38, 0],
  [0.73, 0.06, 0.04, 0.14, 0.85, 0.08, 0],
  [0.8, -0.02, 0.015, 0.03, 1.08, 0, 0]
];

// Exact group vertical offset (m) matching RacerV3 swim branch and offline baking environment.
export function breaststrokeGroupY(phase) {
  const p = ((phase % 1) + 1) % 1;
  return 0.022 * (smooth(0.26, 0.48, p) * (1 - smooth(0.55, 0.74, p)));
}

export function poseBreaststroke(rig, phase, t = 0) {
  const p = ((phase % 1) + 1) % 1;
  const b = monotoneHermiteScalars(BR_BODY_KEYS, p);
  torso(rig, { hipX: b[0], spineX: b[1], chestX: b[2], headX: b[3] });
  poseBakedArm(rig, BR_ARM_KEYS, p);
  const l = monotoneHermiteScalars(BR_LEG_KEYS, p);
  legAnatomical(rig, 'L', l[0], l[1], l[2], l[3], l[4], l[5]);
  legAnatomical(rig, 'R', l[0], l[1], l[2], l[3], l[4], l[5]);
  poseFootPoint(rig, 'L', smooth(-0.05, 0.65, l[3]), 0.08);
  poseFootPoint(rig, 'R', smooth(-0.05, 0.65, l[3]), 0.08);
}

// ================= BUTTERFLY =================
// Strengthened butterfly: chest-press wave, high-elbow catch, keyhole pull, long straight push to hip,
// powerful two-beat dolphin kick (kick 2 timed with hand exit), elbow-led over-water recovery skimming the surface.
const FLY_ARM_KEYS = [
  [0, 0.1323, 0.97662, -0.16943, -0.02311, 0.98965, 0.14165, 0.0201, 0.99725, 0.07139, 0.25318, -0.07314, 0.96465, 0.05],
  [0.05, 0.19946, 0.95519, -0.21868, -0.02506, 0.97319, 0.22865, 0.05042, 0.97166, 0.23096, 0.15513, -0.05097, 0.98658, 0.06],
  [0.12, 0.43419, 0.87811, -0.20101, -0.16275, 0.70747, 0.68775, -0.11675, 0.26745, 0.95647, 0, -0.91716, 0.39851, 0.09],
  [0.21, 0.14311, 0.89586, 0.42066, -0.51882, -0.26901, 0.81146, -0.46352, -0.50165, 0.73041, -0.25014, -0.91482, 0.31708, 0.1],
  [0.27, 0.51585, -0.09743, 0.85112, -0.8841, 0.05812, 0.46367, -0.70125, -0.41141, 0.58222, -0.1003, -0.96693, 0.23447, 0.1],
  [0.32, 0.25755, -0.91693, 0.30479, -0.36499, -0.01203, 0.93093, -0.27351, -0.5085, 0.81647, 0, -0.98901, 0.14786, 0.1],
  [0.39, 0.1067, -0.99149, 0.0746, -0.03276, -0.92021, 0.39006, 0.04987, -0.99558, 0.07964, 0, -0.97244, 0.23316, 0.12],
  [0.41, 0.31158, -0.94992, -0.02364, -0.12594, -0.89608, 0.42564, -0.1441, -0.98426, -0.10232, -0.04702, -0.72507, 0.68707, 0.148],
  [0.445, 0.52801, -0.82573, -0.19844, 0.00181, -0.8548, 0.51896, 0.00219, -0.99906, -0.04335, -0.38745, -0.78814, 0.47824, 0.189],
  [0.48, 0.7133, -0.62072, -0.32544, 0.25929, -0.74375, 0.61612, 0.33418, -0.93988, 0.07037, -0.67011, -0.62546, 0.39969, 0.215],
  [0.515, 0.82759, -0.37453, -0.41812, 0.53571, -0.48891, 0.68847, 0.73244, -0.66048, 0.16522, -0.86397, -0.37544, 0.33556, 0.219],
  [0.55, 0.84271, -0.24951, -0.47706, 0.71976, 0.01883, 0.69396, 0.98472, 0.02257, 0.1727, -0.94925, -0.05736, 0.30926, 0.214],
  [0.585, 0.8882, -0.14336, -0.43653, 0.6495, 0.52926, 0.54593, 0.78046, 0.62516, 0.00768, -0.90784, 0.27878, 0.31323, 0.203],
  [0.62, 0.92798, 0.06956, -0.36609, 0.41439, 0.83688, 0.35765, 0.44777, 0.89414, -0.0037, -0.77001, 0.54785, 0.32702, 0.191],
  [0.655, 0.8931, 0.28942, -0.34439, 0.22899, 0.93821, 0.25949, 0.23909, 0.97096, -0.00866, -0.58594, 0.7301, 0.35161, 0.178],
  [0.69, 0.80407, 0.48751, -0.34029, 0.14025, 0.96743, 0.21072, 0.14458, 0.98944, -0.01054, -0.38533, 0.8396, 0.38288, 0.161],
  [0.725, 0.69713, 0.63423, -0.3343, 0.08994, 0.98088, 0.17261, 0.09194, 0.9957, -0.01098, -0.20796, 0.88033, 0.42636, 0.14],
  [0.76, 0.59408, 0.73872, -0.31838, 0.04667, 0.98946, 0.13709, 0.04739, 0.99874, -0.01662, -0.05172, 0.86628, 0.49688, 0.119],
  [0.795, 0.49267, 0.81873, -0.29488, 0.01882, 0.9935, 0.11223, 0.01904, 0.99945, -0.02731, 0.07565, 0.81304, 0.57727, 0.1],
  [0.83, 0.40257, 0.87336, -0.27419, 0.0038, 0.99379, 0.11124, 0.00384, 0.99963, -0.02685, 0.15765, 0.74244, 0.6511, 0.087],
  [0.865, 0.31696, 0.91199, -0.2604, 0.00772, 0.9911, 0.1329, 0.00783, 0.99985, -0.01554, 0.19573, 0.68159, 0.70508, 0.076],
  [0.9, 0.25212, 0.93775, -0.23889, 0.00338, 0.99012, 0.14022, 0.00343, 0.99996, -0.00822, 0.2187, 0.62653, 0.74808, 0.067],
  [0.935, 0.21923, 0.95414, -0.20384, -0.0295, 0.99196, 0.12308, -0.02984, 0.99955, -0.00353, 0.23092, 0.57665, 0.78367, 0.059],
  [0.97, 0.18688, 0.96736, -0.17114, -0.05211, 0.99211, 0.11401, -0.05259, 0.99848, 0.01663, 0.23189, 0.53383, 0.81317, 0.053],
  [1, 0.1323, 0.97662, -0.16943, -0.02311, 0.98965, 0.14165, 0.0201, 0.99725, 0.07139, 0.25318, -0.07314, 0.96465, 0.05]
];

// Synchronized body-wave + dolphin-kick table: [p, hipX, spineX, chestX, headX, hipFlex, kneeFlex, footAngle]
const FLY_BODY_KEYS = [
  [0, 1.6, 0.005, 0.005, -0.24, 0.2, 0.2, 1.08],
  [0.07, 1.63, 0.025, 0.015, -0.27, 0.36, 0.14, 1.1],
  [0.14, 1.62, 0.015, 0.01, -0.3, 0.5, 0.07, 1.14],
  [0.26, 1.56, -0.04, -0.03, -0.46, 0.1, 0.2, 1.08],
  [0.35, 1.505, -0.06, -0.045, -0.62, 0.36, 0.2, 1.02],
  [0.4, 1.5, -0.06, -0.045, -0.62, 0.62, 0.05, 1.16],
  [0.49, 1.55, -0.03, -0.02, -0.52, 0.36, 0.16, 1.12],
  [0.64, 1.6, -0.005, -0.005, -0.33, 0.08, 0.12, 1.1],
  [0.78, 1.61, 0.01, 0.005, -0.26, 0.06, 0.12, 1.1],
  [0.9, 1.6, 0.01, 0.005, -0.24, 0.16, 0.22, 1.06]
];

// Exact group vertical offset (m) matching RacerV3 swim branch and offline baking environment.
export function butterflyGroupY(phase) {
  const p = ((phase % 1) + 1) % 1;
  return -0.012 + 0.038 * (smooth(0.20, 0.36, p) * (1 - smooth(0.48, 0.68, p))) - 0.016 * (smooth(0.0, 0.08, p) * (1 - smooth(0.16, 0.26, p)));
}

export function poseButterfly(rig, phase, t = 0) {
  const p = ((phase % 1) + 1) % 1;
  const b = monotoneHermiteScalars(FLY_BODY_KEYS, p);
  torso(rig, { hipX: b[0], spineX: b[1], chestX: b[2], headX: b[3] });
  poseBakedArm(rig, FLY_ARM_KEYS, p);
  legAnatomical(rig, 'L', b[4], 0.012, b[5], b[6]);
  legAnatomical(rig, 'R', b[4], 0.012, b[5], b[6]);
  poseFootPoint(rig, 'L', smooth(0.1, 0.75, b[6]), 0.1);
  poseFootPoint(rig, 'R', smooth(0.1, 0.75, b[6]), 0.1);
}

export function applyStroke(rig, stroke, phase, t = 0) {
  if (stroke === 'backstroke') poseBackstroke(rig, phase, t);
  else if (stroke === 'breaststroke') poseBreaststroke(rig, phase, t);
  else if (stroke === 'butterfly') poseButterfly(rig, phase, t);
  else poseFreestyle(rig, phase, t);
}

// ================= FLIP TURNS (freestyle & backstroke) =================
// Real front-somersault turn mechanics: whole-body rotation around lateral axis in the vertical travel plane,
// locked foot plant on the measured wall face, coupled leg-drive push-off, underwater streamline glide with kick,
// and C0/C1 bone-quaternion + root transform blending into/out of adjacent swim segments.
const TURN_WALL_POS_X = 24.314; // measured inner pool wall face at +X end (raycast Object_19)
const TURN_WALL_NEG_X = -24.13; // measured inner pool wall face at -X end
const FLIP_TURN_ANKLE_WALL_DIST = 0.129; // ankle-joint distance from bare wall face during locked plant (sole skin sits ~4mm off wall)

function turnWallFaceX(dir) { return dir > 0 ? TURN_WALL_POS_X : TURN_WALL_NEG_X; }

// Non-periodic Fritsch-Carlson monotone cubic Hermite on [rows[0][0], rows[last][0]] (never overshoots, C1 smooth)
function turnCurve(rows, x) {
  const n = rows.length;
  const cols = rows[0].length - 1;
  const xx = clamp(x, rows[0][0], rows[n - 1][0]);
  let i = n - 2;
  for (let k = 0; k < n - 1; k++) { if (xx >= rows[k][0] && xx <= rows[k + 1][0]) { i = k; break; } }
  const h0 = rows[1][0] - rows[0][0], h1 = rows[2][0] - rows[1][0];
  const hN0 = rows[n - 1][0] - rows[n - 2][0], hN1 = rows[n - 2][0] - rows[n - 3][0];
  const t0 = rows[i][0], t1 = rows[i + 1][0], h = t1 - t0, s = (xx - t0) / h;
  const out = [];
  for (let c = 1; c <= cols; c++) {
    const sec = [];
    for (let k = 0; k < n - 1; k++) sec.push((rows[k + 1][c] - rows[k][c]) / (rows[k + 1][0] - rows[k][0]));
    const tang = new Array(n).fill(0);
    for (let k = 1; k < n - 1; k++) { const d0 = sec[k - 1], d1 = sec[k]; tang[k] = d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1); }
    const endT = (ha, hb, d0, d1) => { let m = ((2 * ha + hb) * d0 - ha * d1) / (ha + hb); if (m * d0 <= 0) m = 0; else if (d0 * d1 <= 0 && Math.abs(m) > Math.abs(3 * d0)) m = 3 * d0; return m; };
    tang[0] = endT(h0, h1, sec[0], sec[1]);
    tang[n - 1] = endT(hN0, hN1, sec[n - 2], sec[n - 3]);
    const v0 = rows[i][c], v1 = rows[i + 1][c], m0 = tang[i], m1 = tang[i + 1], s2 = s * s, s3 = s2 * s;
    out.push((2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * m1);
  }
  return out;
}

// World spine-to-head axis Ydir and world belly normal Bdir at turn progress u.
function flipTurnAxes(u, dir, stroke) {
  const back = stroke === 'backstroke';
  const theta = back ? Math.PI * smooth(0.09, 0.38, u) : Math.PI * smooth(0.04, 0.37, u);
  const psi = back ? Math.PI * smooth(0.03, 0.17, u) : Math.PI * smooth(0.55, 0.82, u);
  const s0 = back ? 1 : -1; // initial belly direction sign relative to +Up (supine backstroke +1, prone freestyle -1)
  const D = V3(dir, 0, 0), Up = V3(0, 1, 0);
  const Ydir = D.clone().multiplyScalar(Math.cos(theta)).addScaledVector(Up, -Math.sin(theta)).normalize();
  const BdirBase = Up.clone().multiplyScalar(s0 * Math.cos(theta)).addScaledVector(D, s0 * Math.sin(theta));
  const Bdir = BdirBase.applyAxisAngle(Ydir, psi).normalize();
  return { Ydir, Bdir, back };
}

export function turnGroupQuaternion(u, dir, stroke, outQ = new THREE.Quaternion()) {
  const { Ydir, Bdir, back } = flipTurnAxes(u, dir, stroke);
  const Zr = Ydir;
  const Yr = back ? Bdir.clone() : Bdir.clone().negate(); // root +y aligns with swim root +y at u=0 and u=1
  const Xr = new THREE.Vector3().crossVectors(Yr, Zr).normalize();
  const m = new THREE.Matrix4().makeBasis(Xr, Yr, Zr);
  return outQ.setFromRotationMatrix(m);
}

function setFlipTurnTorso(rig, qGroup, u, dir, stroke, spineX, chestX, headX) {
  const { Ydir, Bdir } = flipTurnAxes(u, dir, stroke);
  const Xp = new THREE.Vector3().crossVectors(Ydir, Bdir).normalize();
  const mPel = new THREE.Matrix4().makeBasis(Xp, Ydir, Bdir);
  const qPelWorld = new THREE.Quaternion().setFromRotationMatrix(mPel);
  const qHipLocal = qGroup.clone().invert().multiply(qPelWorld);
  rig.bones[rig.bi('hips')].quaternion.copy(qHipLocal);
  rig.bones[rig.bi('spine')].quaternion.copy(qEuler(spineX, 0, 0));
  rig.bones[rig.bi('chest')].quaternion.copy(qEuler(chestX, 0, 0));
  rig.bones[rig.bi('neck')].quaternion.copy(qEuler(0, 0, 0));
  rig.bones[rig.bi('head')].quaternion.copy(qEuler(headX, 0, 0));
  rig.updateFK();
}

// Singularity-free anatomical leg placement for flip turns (knee hinge axis projected from pelvis X so it never flips at hipFlex=PI/2).
function flipLegAnatomical(rig, suf, hipFlex, hipAbd, kneeFlex, footAngle) {
  const side = suf === 'L' ? 1 : -1;
  const kf = Math.max(0, kneeFlex);
  const dTh = V3(side * Math.sin(hipAbd), -Math.cos(hipAbd) * Math.cos(hipFlex), Math.sin(hipFlex)).normalize();
  const axis = V3(1, 0, 0).addScaledVector(dTh, -dTh.x).normalize();
  const dSh = dTh.clone().applyAxisAngle(axis, kf).normalize();
  const thName = 'thigh' + suf, shName = 'shin' + suf;
  const { Lt, Ls } = rig.legLen[suf];
  const H = rig.jointPos(thName);
  const dThRoot = bDir(rig, dTh).normalize();
  const dShRoot = bDir(rig, dSh).normalize();
  const K = H.clone().addScaledVector(dThRoot, Lt);
  const A = K.clone().addScaledVector(dShRoot, Ls);
  const pole = poleForChord(H, K, A);
  rig.ikLeg(suf, A, pole, footAngle, 0);
  return { knee: K, ankle: A };
}

function flipLegCurve(stroke, u) {
  if (stroke === 'backstroke') {
    return turnCurve([
      [0.00, 0.14, 0.16, 0.02, 0.68],
      [0.10, 0.65, 0.88, 0.02, 0.80],
      [0.21, 1.70, 2.25, 0.03, 0.95],
      [0.29, 1.55, 2.05, 0.035, 0.80],
      [0.36, 1.05, 1.42, 0.035, 0.55],
      [0.425, 0.88, 1.30, 0.035, 0.22],
      [0.535, 0.88, 1.30, 0.035, 0.22],
      [0.62, 0.04, 0.04, 0.01, 1.05],
      [0.80, 0.04, 0.04, 0.01, 1.04],
      [1.00, 0.05, 0.05, 0.01, 1.00],
    ], u);
  }
  return turnCurve([
    [0.00, 0.16, 0.20, 0.018, 0.72],
    [0.09, 0.82, 1.12, 0.03, 0.85],
    [0.20, 1.76, 2.28, 0.03, 0.95],
    [0.28, 1.62, 2.12, 0.035, 0.80],
    [0.35, 1.05, 1.42, 0.035, 0.55],
    [0.425, 0.88, 1.30, 0.035, 0.22],
    [0.535, 0.88, 1.30, 0.035, 0.22],
    [0.62, 0.04, 0.04, 0.01, 1.05],
    [0.80, 0.04, 0.04, 0.01, 1.04],
    [1.00, 0.05, 0.05, 0.01, 1.00],
  ], u);
}

function flipArmCurveWrist(stroke, u) {
  if (stroke === 'backstroke') {
    return turnCurve([
      [0.00, 0.27, 1.01, -0.02],
      [0.09, 0.32, 0.56, -0.30],
      [0.19, 0.24, 0.44, 0.26],
      [0.30, 0.22, 0.44, 0.28],
      [0.38, 0.18, 0.62, 0.20],
      [0.48, 0.046, 1.075, -0.01],
      [1.00, 0.046, 1.075, -0.01],
    ], u);
  }
  return turnCurve([
    [0.00, 0.22, 0.95, -0.05],
    [0.09, 0.30, 0.54, -0.30],
    [0.19, 0.23, 0.46, 0.26],
    [0.29, 0.22, 0.44, 0.30],
    [0.37, 0.20, 0.56, 0.28],
    [0.46, 0.13, 0.86, 0.06],
    [0.54, 0.046, 1.075, -0.01],
    [1.00, 0.046, 1.075, -0.01],
  ], u);
}

// Arm IK with chord-orthogonalized elbow pole and Gram-Schmidt palm axis (no geodesic quaternion slerp on arms).
function flipArmIK(rig, suf, wristPelvis, polePelvis, handDirPelvis, palmPelvis, fingerOpts) {
  const wristRoot = bPos(rig, wristPelvis);
  const S = rig.jointPos('upperArm' + suf);
  const chord = wristRoot.clone().sub(S).normalize();
  const p = bDir(rig, polePelvis);
  p.addScaledVector(chord, -p.dot(chord));
  if (p.lengthSq() < 1e-6) p.copy(Y_AXIS).addScaledVector(chord, -chord.y);
  p.normalize();

  let hDirP = handDirPelvis.clone();
  if (hDirP.lengthSq() < 1e-6) hDirP.set(0, 1, 0);
  hDirP.normalize();
  let palmP = palmPelvis.clone().addScaledVector(hDirP, -palmPelvis.dot(hDirP));
  if (palmP.lengthSq() < 1e-6) {
    palmP = V3(suf === 'L' ? -1 : 1, 0, 0).addScaledVector(hDirP, -(suf === 'L' ? -1 : 1) * hDirP.x);
    if (palmP.lengthSq() < 1e-6) palmP.set(0, 0, 1);
  }
  palmP.normalize();

  const hDirRoot = bDir(rig, hDirP).normalize();
  const palmRoot = bDir(rig, palmP).normalize();
  rig.ikArm(suf, wristRoot, p, hDirRoot, 0, palmRoot);
  if (fingerOpts) rig.poseFingers(suf, fingerOpts);
}

function flipArmParams(stroke, u) {
  const back = stroke === 'backstroke';
  const w = flipArmCurveWrist(stroke, u);
  const wStream = smooth(back ? 0.36 : 0.38, back ? 0.48 : 0.52, u);
  const out = {};
  for (const [suf, side] of [['L', 1], ['R', -1]]) {
    const wristF = V3(side * w[0], w[1], w[2]);
    const wristS = V3(side * 0.046, 1.075, -0.01);
    const wristP = wristF.lerp(wristS, wStream);
    const poleP = V3(side * 0.85, -0.35, -0.25).lerp(V3(side * 0.35, 0.0, -0.55), wStream).normalize();
    const hDirRaw = wristF.clone().sub(V3(side * 0.195, 0.575, -0.04)).normalize().lerp(V3(0, 1, 0.12).normalize(), 0.35).normalize();
    const hDirP = hDirRaw.lerp(V3(0, 1, 0.02).normalize(), wStream).normalize();
    const palmP = V3(-side * 0.95, -0.2, 0.12).normalize().lerp(V3(-side, 0, 0).normalize(), wStream).normalize();
    const curl = lerp(0.16, 0.04, wStream);
    out[suf] = { wristP, poleP, hDirP, palmP, curl };
  }
  return out;
}

function poseFlipTurnBody(rig, u, stroke, t) {
  const back = stroke === 'backstroke';
  const qGroup = rig.group.quaternion;
  const dirUse = rig.group.userData.flipDir || 1;
  const tuck = smooth(0.04, 0.18, u) * (1 - smooth(0.34, 0.43, u));
  const spineX = 0.10 * tuck, chestX = 0.08 * tuck;
  const headX = lerp(-0.14, 0.24, tuck);
  setFlipTurnTorso(rig, qGroup, u, dirUse, stroke, spineX, chestX, headX);

  const l = flipLegCurve(stroke, u);
  const hipF = l[0], kneeF = l[1], hipA = l[2], footA = l[3];
  const kw = smooth(0.64, 0.72, u) * (1 - smooth(0.84, 0.92, u));
  if (kw > 0.0001) {
    const w = t * (back ? 10.5 : 8.5);
    for (const [suf, side] of [['L', 1], ['R', -1]]) {
      const hf = hipF + (back ? side * 0.18 * Math.sin(w) * kw : 0.15 * Math.sin(w - 0.4) * kw);
      const kf = Math.max(0.03, kneeF + (back ? 0.06 : 0.15 * Math.sin(w - 1.35)) * kw);
      const fa = footA + 0.10 * kw * Math.sin(w - 2.0);
      flipLegAnatomical(rig, suf, hf, hipA, kf, fa);
    }
  } else {
    flipLegAnatomical(rig, 'L', hipF, hipA, kneeF, footA);
    flipLegAnatomical(rig, 'R', hipF, hipA, kneeF, footA);
  }

  const wSole = smooth(0.35, 0.42, u) * (1 - smooth(0.54, 0.61, u));
  if (wSole > 0.0001) {
    const dir = rig.group.userData.flipDir || 1;
    const qInv = rig.group.quaternion.clone().invert();
    const toeDirRoot = V3(0, 1, 0).applyQuaternion(qInv);
    const dorsumRoot = V3(-dir, 0, 0).applyQuaternion(qInv);
    for (const suf of ['L', 'R']) {
      const bn = rig.bones[rig.bi('foot' + suf)];
      const qRootDesired = rig.qFromBasis(toeDirRoot, dorsumRoot);
      const qLocalDesired = rig.Q['shin' + suf].clone().invert().multiply(qRootDesired);
      bn.quaternion.slerp(qLocalDesired, wSole);
    }
    rig.updateFK();
  }
}

const ARM_IK_BONES = new Set(['upperArmL', 'forearmL', 'handL', 'upperArmR', 'forearmR', 'handR']);

// Capture each arm bone's exact y (bone axis) and z (roll reference) columns in root space.
function captureArmBasisColumns(rig) {
  const out = {};
  for (const suf of ['L', 'R']) {
    out[suf] = {};
    for (const [key, bone] of [['U', 'upperArm'], ['F', 'forearm'], ['H', 'hand']]) {
      const q = rig.Q[bone + suf];
      out[suf]['y' + key] = Y_AXIS.clone().applyQuaternion(q).normalize();
      out[suf]['z' + key] = Z_AXIS.clone().applyQuaternion(q).normalize();
    }
  }
  return out;
}

function bezDir(a, b, t, biasVec) {
  const va = a.clone().normalize(), vb = b.clone().normalize();
  const mRaw = va.clone().add(vb).addScaledVector(biasVec, 0.55);
  if (mRaw.lengthSq() < 1e-6) mRaw.copy(biasVec);
  const mDir = mRaw.normalize();
  const ctrl = mDir.multiplyScalar(2).addScaledVector(va, -0.5).addScaledVector(vb, -0.5);
  const s = 1 - t;
  const q = va.clone().multiplyScalar(s * s).addScaledVector(ctrl, 2 * s * t).addScaledVector(vb, t * t);
  const ql = q.length();
  return ql > 1e-6 ? q.divideScalar(ql) : mDir.clone();
}

function solveBlendedArmsBasis(rig, strokeCols, flipCols, kFlip) {
  for (const suf of ['L', 'R']) {
    const side = suf === 'L' ? 1 : -1;
    const sa = strokeCols[suf], fa = flipCols[suf];
    const biasY = bDir(rig, V3(side * 0.35, 0.85, 0.35)).normalize();
    for (const seg of ['U', 'F', 'H']) {
      const y = bezDir(sa['y' + seg], fa['y' + seg], kFlip, biasY).normalize();
      // Roll references projected into plane perpendicular to y, then interpolated in that common plane.
      const zS = sa['z' + seg].clone().addScaledVector(y, -sa['z' + seg].dot(y));
      const zF = fa['z' + seg].clone().addScaledVector(y, -fa['z' + seg].dot(y));
      if (zS.lengthSq() < 1e-6 || zF.lengthSq() < 1e-6) {
        rig.placeRootQ(seg === 'U' ? 'upperArm' + suf : seg === 'F' ? 'forearm' + suf : 'hand' + suf, rig.qFromBasis(y, biasY));
        continue;
      }
      zS.normalize(); zF.normalize();
      const zd = zS.dot(zF);
      const zq = zS.clone().lerp(zF, kFlip);
      const R = new THREE.Vector3().crossVectors(y, zS).normalize();
      const wAnti = smooth(-0.70, -0.95, zd);
      zq.addScaledVector(R, 4 * kFlip * (1 - kFlip) * wAnti * 0.55);
      const zql = zq.length();
      const Q = zql > 1e-4 ? rig.qFromBasis(y, zq) : rig.qFromBasis(y, zS);
      rig.placeRootQ(seg === 'U' ? 'upperArm' + suf : seg === 'F' ? 'forearm' + suf : 'hand' + suf, Q);
    }
  }
  rig.updateFK();
}

function applyPureFlipArms(rig, flipArms) {
  for (const suf of ['L', 'R']) {
    const fp = flipArms[suf];
    flipArmIK(rig, suf, fp.wristP, fp.poleP, fp.hDirP, fp.palmP, { curl: fp.curl, spread: 0.02, thumbCurl: fp.curl * 1.2 });
  }
  rig.updateFK();
}

export function poseFlipTurn(rig, u, stroke, t = 0, phaseIn = 0, phaseOut = 0) {
  poseFlipTurnBody(rig, u, stroke, t);
  const flipArms = flipArmParams(stroke, u);
  const wIn = 1 - smooth(0.0, 0.16, u);
  const wOut = smooth(0.86, 1.0, u);

  if (wIn <= 0 && wOut <= 0) {
    applyPureFlipArms(rig, flipArms);
    return;
  }

  const bones = rig.bones;
  const nonArmIdx = [];
  for (let i = 0; i < bones.length; i++) {
    if (!ARM_IK_BONES.has(rig.boneDefs[i].name)) nonArmIdx.push(i);
  }
  applyPureFlipArms(rig, flipArms);
  const flipCols = captureArmBasisColumns(rig);
  const q0 = nonArmIdx.map((i) => bones[i].quaternion.clone());
  const p0 = nonArmIdx.map((i) => bones[i].position.clone());

  const doBlend = (phaseStroke, kStroke) => {
    applyStroke(rig, stroke, phaseStroke, t);
    const strokeCols = captureArmBasisColumns(rig);
    const q1 = nonArmIdx.map((i) => bones[i].quaternion.clone());
    const p1 = nonArmIdx.map((i) => bones[i].position.clone());
    for (let k = 0; k < nonArmIdx.length; k++) {
      const i = nonArmIdx[k];
      if (kStroke >= 0.999999) bones[i].quaternion.copy(q1[k]);
      else bones[i].quaternion.slerpQuaternions(q0[k], q1[k], kStroke);
      bones[i].position.lerpVectors(p0[k], p1[k], kStroke);
    }
    rig.updateFK();
    solveBlendedArmsBasis(rig, strokeCols, flipCols, 1 - kStroke);
  };

  if (wIn > 0) doBlend(phaseIn, wIn);
  if (wOut > 0) doBlend(phaseOut, wOut);
  rig.updateFK();
}

// Full flip turn step for RacerV3: sets group world quaternion & position, body pose, and exact wall foot lock.
export function applyFlipTurn(rig, u, stroke, t, seg) {
  const g = rig.group;
  const dir = seg.dir || 1;
  g.rotation.order = 'YXZ';
  const qGroup = turnGroupQuaternion(u, dir, stroke);
  g.quaternion.copy(qGroup);
  g.userData.flipDir = dir;

  const wallX = seg.wallFaceX !== undefined ? seg.wallFaceX : turnWallFaceX(dir);
  const s0 = (wallX - seg.x0) * dir; // initial hip distance from wall (matches previous swim end x exactly)
  const sEnd = (wallX - seg.x1) * dir; // final breakout hip distance from wall (matches seg.x1 exactly)
  const kPush = sEnd < 5.9 ? sEnd / 5.9 : 1;
  const s = turnCurve([
    [0.00, s0],
    [0.12, s0 * 0.94],
    [0.24, 1.16],
    [0.34, 1.10],
    [0.425, 0.745],
    [0.535, 0.80],
    [0.61, 1.38 * kPush],
    [0.72, 3.20 * kPush],
    [0.84, 4.95 * kPush],
    [1.00, sEnd],
  ], u)[0];
  const yBase = stroke === 'backstroke' ? 0.05 : 0.02;
  const yIn = yBase + 0.004 * Math.sin(seg.t0 * 4);
  const yOut = yBase + 0.004 * Math.sin(seg.t1 * 4);
  const yHip = turnCurve([
    [0.00, yIn],
    [0.12, -0.22],
    [0.24, -0.40],
    [0.34, -0.45],
    [0.425, -0.545],
    [0.535, -0.57],
    [0.64, -0.66],
    [0.82, -0.52],
    [1.00, yOut],
  ], u)[0];
  g.position.x = wallX - dir * s;
  g.position.y = yHip;
  // g.position.z already set to laneZ by caller

  const hz = stroke === 'backstroke' ? 0.76 : 0.86;
  const phaseInNow = (seg.phaseIn || 0) + (t - seg.t0) * hz;
  const phaseOutNow = (seg.phaseOut || 0) + (t - seg.t1) * hz;
  poseFlipTurn(rig, u, stroke, t, phaseInNow, phaseOutNow);

  // Lock ankle midpoint to one fixed spot on the bare wall below the touchpad during plant & leg drive:
  // ankles stay motionless on the wall while hip/knee extension drives hips away; toes release smoothly last.
  const wPlant = smooth(0.38, 0.425, u) * (1 - smooth(0.54, 0.61, u));
  if (wPlant > 0.00001) {
    const aMidLocal = rig.jointPos('footL').add(rig.jointPos('footR')).multiplyScalar(0.5);
    const offW = aMidLocal.applyQuaternion(g.quaternion);
    const targetX = wallX - dir * FLIP_TURN_ANKLE_WALL_DIST;
    const targetY = turnCurve([[0.38, -0.40], [0.54, -0.40], [0.61, -0.35]], u)[0];
    const cx = targetX - offW.x;
    const cy = targetY - offW.y;
    g.position.x = lerp(g.position.x, cx, wPlant);
    g.position.y = lerp(g.position.y, cy, wPlant);
    rig.updateWorld();
  }
}

// ================= TURN =================
export function poseTurn(rig, u, stroke, t = 0, yawFlip = 0) {
  const open = stroke === 'breaststroke' || stroke === 'butterfly';
  if (!open) { poseFlipTurn(rig, u, stroke, t, 0, 0); return; }
  const qY = qEuler(0, -yawFlip, 0);
  const R = (v) => v.clone().applyQuaternion(qY);
  // Breaststroke / butterfly open turn: two-hand touch, rotate, feet plant, push off into streamline.
  const touch = smooth(0.05, 0.22, u) * (1 - smooth(0.5, 0.72, u));
  const tuck = smooth(0.18, 0.46, u) * (1 - smooth(0.62, 0.86, u));
  torso(rig, {
    hipX: 1.50 + 0.18 * tuck, hipRollZ: 0.30 * tuck,
    spineX: 0.08 * tuck, chestX: 0.05 * tuck, headX: -0.16 - 0.08 * touch,
  });

  // Knees draw in via anatomical angles then extend on push-off
  const hipF = 0.05 + 0.75 * tuck, hipA = 0.04 + 0.18 * tuck, kneeF = 0.05 + 1.15 * tuck;
  legAnatomical(rig, 'L', hipF, hipA, kneeF, lerp(0.55, 0.75, u), 0);
  legAnatomical(rig, 'R', hipF, hipA, kneeF, lerp(0.55, 0.75, u), 0);

  const wl = keyPath([
    V3(0.16, 0.06, 0.86), V3(0.20, 0.22, 0.80), V3(0.18, 0.22, 0.45), V3(0.046, 0.02, 1.07),
  ], u);
  const wr = keyPath([
    V3(-0.16, 0.06, 0.86), V3(-0.20, 0.20, 0.72), V3(-0.34, -0.04, -0.10), V3(-0.046, 0.02, 1.07),
  ], u);
  const hDir = R(V3(0, 0.05, 1));
  rig.ikArm('L', R(wl), R(V3(0.6, -0.2, 0)), hDir, 0, R(V3(0, -0.3, -0.9)));
  rig.ikArm('R', R(wr), R(V3(-0.6, -0.2, 0)), hDir, 0, R(V3(0, -0.3, -0.9)));
  rig.poseFingers('L', { curl: 0.12 });
  rig.poseFingers('R', { curl: 0.12 });
}

// ================= CLIMB-OUT (kept for API completeness) =================
export function poseClimbOut(rig, u, edgeY = 1.12) {
  const stand = smooth(0.48, 0.84, u);
  torso(rig, {
    hipX: lerp(1.54, 0.06, smooth(0.08, 0.86, u)),
    spineX: 0.08 * (1 - stand), chestX: 0.04 * (1 - stand), headX: lerp(-0.10, 0.08, stand),
  });
  const wl = keyPath([
    V3(0.18, -0.05, 0.35), V3(0.18, 0.35, 0.40), V3(0.20, -0.05, 0.40),
    V3(0.22, -0.30, 0.25), V3(0.22, -0.55, 0.08),
  ], u);
  const wr = V3(-wl.x, wl.y, wl.z);
  rig.ikArm('L', wl, V3(0.5, -0.4, -0.1), V3(0, -0.2, 0.98), 0, V3(0, -0.95, -0.2));
  rig.ikArm('R', wr, V3(-0.5, -0.4, -0.1), V3(0, -0.2, 0.98), 0, V3(0, -0.95, -0.2));
  rig.poseFingers('L', { curl: 0.3 * (1 - stand) });
  rig.poseFingers('R', { curl: 0.3 * (1 - stand) });

  const ankL = keyPath([
    V3(0.10, -0.25, -0.65), V3(0.12, -0.35, -0.35), V3(0.14, -0.15, -0.10),
    V3(0.11, -0.35, 0.25), V3(0.10, -0.75, 0.08),
  ], u);
  const ankR = keyPath([
    V3(-0.10, -0.25, -0.65), V3(-0.12, -0.42, -0.45), V3(-0.14, -0.45, -0.48),
    V3(-0.11, -0.35, -0.02), V3(-0.10, -0.75, 0.08),
  ], u);
  const poleBlend = smooth(0.55, 0.8, u);
  rig.ikLeg('L', ankL, V3(0.1, 0.6, -0.2).lerp(V3(0.1, 0.1, 0.95), poleBlend), 0.15);
  rig.ikLeg('R', ankR, V3(-0.1, 0.6, -0.2).lerp(V3(-0.1, 0.1, 0.95), poleBlend), 0.15);
}

function torso(rig, o) { rig.setTorso(o); }
