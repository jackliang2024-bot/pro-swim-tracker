import * as THREE from 'three';
import { SwimmerRigV3 } from './swimmer_rig_v3.js?v=13';
import {
  poseTrackStart, poseFlight, poseUnderwater, poseBackstrokeStart, poseBackstrokeUnderwater,
  trackStartHipPos, backStartHipPos, TRACK_START_READY, BACK_START_READY, blendPoseTo,
  applyStroke, poseTurn, applyFlipTurn, breaststrokeGroupY, butterflyGroupY,
} from './motion_v3.js?v=18';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const BEEP = 0.85;
const TAKEOFF_DUR = 0.62;
const FLIGHT_DUR = 0.86;
const FLIGHT_VY0 = 1.35;
const FLIGHT_G = 4.905;
const BK_DRIVE_DUR = 0.85;
const UW_DUR = 1.80;
const TURN_DUR = 1.85;
const FLIP_TURN_DUR = 2.45;
const FADE_DUR = 1.80;
const STROKE_HZ = { freestyle: 0.86, backstroke: 0.76, breaststroke: 0.72, butterfly: 0.88 };

export class RacerV3 {
  constructor(opts) {
    Object.assign(this, {
      laneNo: 4, laneZ: -1.25, stroke: 'freestyle', distance: 100,
      targetTime: 53.5, color: '#22d3ee', capColor: '#0e3a7a', reaction: 0,
      sourceMesh: null, course: 'LCM',
    }, opts);
    this.course = (this.course === 'SCM' || this.course === 'SCY') ? this.course : 'LCM';
    this.rig = new SwimmerRigV3(this.sourceMesh, { height: 1.88, capColor: this.capColor });
    this.group = this.rig.group;
    this.group.position.set(-26.95, 1.95, this.laneZ);
    this.fadeMaterials = [];
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      materials.forEach((m) => this.fadeMaterials.push({
        m, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite,
      }));
    });
    this.fadeOpacity = 1;
    this.buildTimeline();
    this.evalAt(0);
  }

  buildTimeline() {
    const segs = [];
    const dist = clamp(Math.round(this.distance), 25, 2000);
    const course = this.course || 'LCM';
    const lapNative = course === 'LCM' ? 50 : 25;
    const lapMeters = course === 'LCM' ? 50 : (course === 'SCM' ? 25 : 25 * 0.9144);
    const lengths = Math.max(1, Math.ceil(dist / lapNative));
    const back = this.stroke === 'backstroke';
    const startX = back ? BACK_START_READY.x : TRACK_START_READY.x;
    const startY = back ? BACK_START_READY.y : TRACK_START_READY.y;
    const entryX = back ? -21.35 : -21.55;
    const breakoutX = -14.20;
    const startDist = Math.abs(breakoutX - startX);
    const WALL_NEG_FACE = -24.13, WALL_POS_FACE_LCM = 24.314;
    const wallPosFace = course === 'LCM' ? WALL_POS_FACE_LCM : (WALL_NEG_FACE + lapMeters);
    const wallFaceFor = (dir) => (dir > 0 ? wallPosFace : WALL_NEG_FACE);
    const wallHipsFor = (dir) => (course === 'LCM' ? (dir > 0 ? 24.25 : -24.25) : (dir > 0 ? wallPosFace - 0.064 : -24.25));
    const startDistNative = course === 'LCM'
      ? startDist
      : startDist * ((wallPosFace - WALL_NEG_FACE) / (WALL_POS_FACE_LCM - WALL_NEG_FACE));
    const pushLen = course === 'LCM' ? 5.9 : Math.max(4.2, lapMeters * 0.19);
    const openPush = Math.min(1.60, lapMeters * 0.064);

    this.lapNative = lapNative;
    this.lapMeters = lapMeters;
    this.wallPosFace = wallPosFace;

    const finishTime = Math.max(12, this.targetTime);
    const tStart = BEEP + this.reaction;
    const tTakeoffEnd = tStart + TAKEOFF_DUR;
    const tEntry = back ? tStart + BK_DRIVE_DUR : tTakeoffEnd + FLIGHT_DUR;
    const tBreakout = tEntry + UW_DUR;

    if (back) {
      const bkEndY = backStartHipPos(1)[1];
      segs.push({ type: 'ready', t0: 0, t1: tStart, x0: startX, x1: startX, y0: startY, y1: startY, yaw: Math.PI / 2 });
      segs.push({ type: 'backstart', t0: tStart, t1: tEntry, x0: startX, x1: entryX, y0: startY, y1: bkEndY, yaw: Math.PI / 2 });
      segs.push({ type: 'underwater', t0: tEntry, t1: tBreakout, x0: entryX, x1: breakoutX, y0: bkEndY, y1: -0.08, yaw: Math.PI / 2 });
    } else {
      const lo = trackStartHipPos(1);
      const flyEndY = lo[1] + FLIGHT_VY0 * FLIGHT_DUR - FLIGHT_G * FLIGHT_DUR * FLIGHT_DUR;
      segs.push({ type: 'ready', t0: 0, t1: tStart, x0: startX, x1: startX, y0: startY, y1: startY, yaw: Math.PI / 2 });
      segs.push({ type: 'takeoff', t0: tStart, t1: tTakeoffEnd, x0: startX, x1: lo[0], y0: startY, y1: lo[1], yaw: Math.PI / 2 });
      segs.push({ type: 'flight', t0: tTakeoffEnd, t1: tEntry, x0: lo[0], x1: entryX, y0: lo[1], y1: flyEndY, yaw: Math.PI / 2 });
      segs.push({ type: 'underwater', t0: tEntry, t1: tBreakout, x0: entryX, x1: breakoutX, y0: flyEndY, y1: -0.08, yaw: Math.PI / 2 });
    }

    const turnCount = lengths - 1;
    const isFlip = this.stroke === 'freestyle' || this.stroke === 'backstroke';
    const turnDur = isFlip ? FLIP_TURN_DUR : TURN_DUR;
    const turnsTime = turnCount * turnDur;
    const swimTotal = Math.max(2.0, finishTime - tBreakout - turnsTime);
    const lengthDists = [];
    for (let i = 0; i < lengths; i++) lengthDists.push(Math.min(lapNative, dist - i * lapNative) - (i === 0 ? startDistNative : 0));
    const sumSwim = lengthDists.reduce((a, b) => a + b, 0);
    const swimTimes = lengthDists.map((d) => swimTotal * d / Math.max(1, sumSwim));

    let t = tBreakout;
    let x = breakoutX;
    let yaw = Math.PI / 2;
    let phaseAcc = 0;
    for (let li = 0; li < lengths; li++) {
      const dir = li % 2 === 0 ? 1 : -1;
      yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const wallHipsX = wallHipsFor(dir);
      const wallFaceX = wallFaceFor(dir);
      const isLast = li === lengths - 1;
      const fullEndX = isLast ? wallHipsX : (wallHipsX - dir * 1.45);
      let swimEndX = fullEndX;
      if (course !== 'LCM' && isLast) {
        const remNative = dist - li * lapNative;
        if (remNative < lapNative - 1e-6) {
          const frac = clamp(remNative / lapNative, 0.12, 1);
          swimEndX = x + (wallHipsX - x) * frac;
        }
      }
      const dur = swimTimes[li];
      segs.push({
        type: 'swim', t0: t, t1: t + dur, x0: x, x1: swimEndX,
        y0: -0.08, y1: -0.08, yaw, dir, phase0: phaseAcc, hz: STROKE_HZ[this.stroke] || 0.85, wallFaceX,
      });
      phaseAcc += dur * (STROKE_HZ[this.stroke] || 0.85);
      t += dur;
      x = swimEndX;
      if (!isLast) {
        const tx1 = isFlip ? (wallFaceX - dir * pushLen) : (wallHipsX - dir * openPush);
        segs.push({
          type: 'turn', t0: t, t1: t + turnDur,
          x0: swimEndX, x1: tx1,
          y0: -0.08, y1: -0.08, yaw, dir, phaseIn: phaseAcc, phaseOut: phaseAcc, wallFaceX,
        });
        t += turnDur;
        x = tx1;
      }
    }
    // Snap final timing to target so the wall LED and HUD show the configured target time.
    const scale = (finishTime - tBreakout) / Math.max(0.01, t - tBreakout);
    if (Math.abs(scale - 1) > 1e-4) {
      for (const s of segs) if (s.t0 >= tBreakout) { s.t0 = tBreakout + (s.t0 - tBreakout) * scale; s.t1 = tBreakout + (s.t1 - tBreakout) * scale; }
    }
    const last = segs[segs.length - 1];
    const finalDir = last.dir || 1;
    const wallHipsX = wallHipsFor(finalDir);
    segs.push({
      type: 'fade', t0: last.t1, t1: last.t1 + FADE_DUR,
      x0: wallHipsX - finalDir * 0.10, x1: wallHipsX - finalDir * 0.10,
      y0: back ? 0.05 : 0.02, y1: back ? 0.05 : 0.02, yaw: finalDir > 0 ? Math.PI / 2 : -Math.PI / 2, dir: finalDir, wallFaceX: wallFaceFor(finalDir),
    });

    this.segments = segs;
    const startSegs = segs.filter((s) => s.type === 'takeoff' || s.type === 'flight' || s.type === 'backstart' || s.type === 'underwater');
    const startDx = startSegs.reduce((a, s) => a + Math.abs(s.x1 - s.x0), 0);
    let covered = 0, swimIdx = 0;
    for (const s of segs) {
      if (startSegs.includes(s)) {
        const d = startDistNative * Math.abs(s.x1 - s.x0) / Math.max(1e-5, startDx);
        s.m0 = covered; covered += d; s.m1 = covered;
      } else if (s.type === 'swim') {
        const d = lengthDists[swimIdx++];
        s.m0 = covered; covered += d; s.m1 = covered;
      } else {
        s.m0 = covered; s.m1 = covered;
      }
    }
    this.firstSwimSeg = segs.find((s) => s.type === 'swim') || null;
    this.finishTime = last.t1;
    this.climbEnd = segs[segs.length - 1].t1;
  }

  evalAt(time) {
    const t = Math.max(0, time);
    const seg = this.segments.find((s) => t <= s.t1 + 1e-6) || this.segments[this.segments.length - 1];
    const u = clamp((t - seg.t0) / Math.max(1e-5, seg.t1 - seg.t0), 0, 1);
    const rig = this.rig;
    rig.resetAll();
    const g = this.group;
    g.rotation.order = 'YXZ';
    g.rotation.set(0, seg.yaw, 0);
    g.position.z = this.laneZ;

    const swimBaseY = (phase, tt) => {
      if (this.stroke === 'backstroke') return 0.05 + 0.004 * Math.sin(tt * 4);
      if (this.stroke === 'breaststroke') return breaststrokeGroupY(phase);
      if (this.stroke === 'butterfly') return butterflyGroupY(phase);
      return 0.02 + 0.004 * Math.sin(tt * 4);
    };

    let phase = 'ready', strokePhase = null;
    if (seg.type === 'ready') {
      g.position.x = seg.x0; g.position.y = seg.y0;
      if (this.stroke === 'backstroke') poseBackstrokeStart(rig, 0, t);
      else poseTrackStart(rig, 0, t);
      phase = 'ready';
    } else if (seg.type === 'takeoff') {
      const hp = trackStartHipPos(u);
      g.position.x = hp[0]; g.position.y = hp[1];
      poseTrackStart(rig, u, t);
      phase = 'takeoff';
    } else if (seg.type === 'backstart') {
      const hp = backStartHipPos(u);
      g.position.x = hp[0]; g.position.y = hp[1];
      poseBackstrokeStart(rig, u, t);
      phase = 'backstart';
    } else if (seg.type === 'flight') {
      g.position.x = lerp(seg.x0, seg.x1, u);
      // True ballistic parabola off the block; hands pierce the surface ahead of hips before body submerges.
      const d = (t - seg.t0);
      g.position.y = seg.y0 + FLIGHT_VY0 * d - FLIGHT_G * d * d;
      poseFlight(rig, u, t);
      phase = 'flight';
    } else if (seg.type === 'underwater') {
      g.position.x = lerp(seg.x0, seg.x1, u);
      const fs = this.firstSwimSeg;
      const ySwim = fs ? swimBaseY(fs.phase0 || 0, fs.t0) : -0.02;
      if (this.stroke === 'backstroke') {
        const yMid = lerp(seg.y0, -0.24, smooth(0, 0.32, u));
        g.position.y = lerp(yMid, ySwim, smooth(0.58, 1.0, u));
        poseBackstrokeUnderwater(rig, t, u);
        if (fs) blendPoseTo(rig, () => { rig.resetAll(); applyStroke(rig, this.stroke, fs.phase0 || 0, t); }, smooth(0.72, 1.0, u));
      } else {
        const yMid = lerp(seg.y0, -0.40, smooth(0, 0.32, u));
        g.position.y = lerp(yMid, ySwim, smooth(0.58, 1.0, u));
        poseUnderwater(rig, t, u);
        if (fs) blendPoseTo(rig, () => { rig.resetAll(); applyStroke(rig, this.stroke, fs.phase0 || 0, t); }, smooth(0.72, 1.0, u));
      }
      phase = 'underwater';
    } else if (seg.type === 'swim') {
      g.position.x = lerp(seg.x0, seg.x1, u);
      strokePhase = (seg.phase0 || 0) + (t - seg.t0) * (seg.hz || 0.85);
      g.position.y = swimBaseY(strokePhase, t);
      applyStroke(rig, this.stroke, strokePhase, t);
      phase = 'swim';
    } else if (seg.type === 'turn') {
      if (this.stroke === 'freestyle' || this.stroke === 'backstroke') {
        applyFlipTurn(rig, u, this.stroke, t, seg);
        phase = 'turn';
      } else {
      // Hips travel in to within ~0.4m of the wall so the feet can actually plant on it,
      // then drive away on push-off.
      const approach = smooth(0.0, 0.52, u);
      const pushAway = smooth(0.58, 1.0, u);
      const nearWallX = seg.x0 + seg.dir * 0.85;
      g.position.x = lerp(seg.x0, nearWallX, approach) + (seg.x1 - nearWallX) * pushAway;
      g.position.y = -0.08 - 0.18 * Math.sin(u * Math.PI);
      const yawFlip = Math.PI * smooth(0.18, 0.72, u);
      g.rotation.y = seg.yaw + yawFlip;
      poseTurn(rig, u, this.stroke, t, yawFlip);
      phase = 'turn';
      }
    } else if (seg.type === 'fade') {
      const finalSwim = this.segments[this.segments.length - 2];
      g.position.x = seg.x0; g.position.y = seg.y0;
      strokePhase = (finalSwim.phase0 || 0) + (finalSwim.t1 - finalSwim.t0) * (finalSwim.hz || 0.85);
      applyStroke(rig, this.stroke, strokePhase, t);
      phase = 'fade';
    }
    const opacity = seg.type === 'fade' ? 1 - u : 1;
    if (Math.abs(opacity - this.fadeOpacity) > 0.0001) {
      const wasFading = this.fadeOpacity < 0.999, fading = opacity < 0.999;
      this.fadeMaterials.forEach((f) => {
        if (wasFading !== fading) {
          f.m.transparent = fading || f.transparent;
          f.m.needsUpdate = true;
        }
        f.m.opacity = opacity;
        f.m.depthWrite = fading ? false : f.depthWrite;
      });
      this.fadeOpacity = opacity;
    }
    rig.updateWorld();
    const meters = clamp(lerp(seg.m0 ?? 0, seg.m1 ?? 0, smooth(0, 1, u)), 0, this.distance);
    const result = { phase, u, progress: Math.min(this.distance, meters), segType: seg.type, segU: u, dir: seg.dir || 1, strokePhase };
    this.lastEval = result;
    return result;
  }
}
