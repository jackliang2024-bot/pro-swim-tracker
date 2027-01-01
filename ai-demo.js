/* AI Motion Analysis — Corrected Technique Demo
 * Live 3D standard-stroke demonstration (SwimmerRigV3 + motion_v3) with slow motion,
 * camera presets + free orbit, technique checkpoints, plus optional user video playback.
 * Runs 100% locally in the browser.
 */
import * as THREE from 'three';
import { OrbitControls } from './race_assets/engine/OrbitControls.js';
import { GLTFLoader } from './race_assets/engine/GLTFLoader.js';
import { SwimmerRigV3 } from './race_assets/engine/v3/swimmer_rig_v3.js?v=13';
import {
  applyStroke, breaststrokeGroupY, butterflyGroupY,
} from './race_assets/engine/v3/motion_v3.js?v=18';
import { makeCausticTexture, makeRippleNormalTexture } from './race_assets/engine/v3/water_caustics.js';
import { WaterFX } from './race_assets/engine/fx.js?v=11';

const STROKE_HZ = { freestyle: 0.86, backstroke: 0.76, breaststroke: 0.72, butterfly: 0.88 };
const STROKES = ['freestyle', 'backstroke', 'breaststroke', 'butterfly'];

const UI_TEXT = {
  en: {
    title: 'Corrected Technique Demo',
    sub: 'See what corrected technique looks like before analyzing your own video.',
    mode3d: '3D Standard Demo',
    modeVideo: 'My Demo Video',
    play: 'Pause',
    paused: 'Play',
    camSide: 'Side', camFront: 'Front', camThreeq: '3/4 View', camUnder: 'Underwater',
    strokes: { freestyle: 'Freestyle', backstroke: 'Backstroke', breaststroke: 'Breaststroke', butterfly: 'Butterfly' },
    pointsTitle: 'Corrected technique checkpoints',
    uploadBtn: 'Use my demo video',
    clearVideoBtn: 'Back to 3D demo',
    note3d: 'Drag the 3D view to rotate freely. Your uploaded video stays on this device and is never uploaded.',
    noteVideo: 'Playing your local reference video. Use 0.25× or 0.5× speed to study details. Nothing is uploaded.',
    loading: 'Loading 3D swimmer demo…',
    videoTips: [
      'Compare your video side-by-side with this reference after analysis.',
      'Use 0.25× or 0.5× speed and pause at key moments (catch, push, entry, kick).',
      'Switch back to “3D Standard Demo” anytime to inspect the ideal motion from any angle.'
    ]
  },
  zh: {
    title: '标准动作示范（纠正后参考）',
    sub: '分析自己的视频前，先在这里看看纠正后的标准动作是什么样子的。',
    mode3d: '3D 标准示范',
    modeVideo: '我的示范视频',
    play: '暂停',
    paused: '播放',
    camSide: '侧视', camFront: '前视', camThreeq: '斜 3/4 视角', camUnder: '水下视角',
    strokes: { freestyle: '自由泳', backstroke: '仰泳', breaststroke: '蛙泳', butterfly: '蝶泳' },
    pointsTitle: '纠正后的动作要点',
    uploadBtn: '使用我的示范视频',
    clearVideoBtn: '返回 3D 示范',
    note3d: '按住画面可自由旋转查看 3D 泳者。你上传的视频只在本机播放，绝不会上传到服务器。',
    noteVideo: '正在播放你选择的本地示范视频。可切到 0.25× 或 0.5× 慢放观察细节，视频不会上传。',
    loading: '正在加载 3D 标准泳者示范…',
    videoTips: [
      '完成自己的视频分析后，可以与这里的参考动作逐项对照。',
      '使用 0.25× 或 0.5× 慢放，在抱水、推水、入水、蹬腿等关键时刻暂停观察。',
      '随时可以切回“3D 标准示范”，从任意角度查看理想动作。'
    ]
  }
};

const POINTS = {
  freestyle: {
    en: [
      'Body long and horizontal; hips and shoulders rotate together around the spine.',
      'High-elbow catch: fingertips enter first, elbow stays high as the forearm anchors early.',
      'Accelerate the pull under the body line and push all the way past the hip.',
      'Relaxed recovery with the elbow leading; clean entry in front of the shoulder.',
      'Continuous flutter kick from the hips; breathe sideways without lifting the head.'
    ],
    zh: [
      '身体修长平直，髋部与肩部绕身体中轴线同转。',
      '高肘抱水：指尖先入水，肘部保持高位，前臂尽早对水。',
      '沿身体下方加速划水，推水一直推到大腿旁。',
      '移臂放松、肘部领先，手在肩宽前方干净入水。',
      '髋部带动双腿持续打水，转头侧向换气不抬头。'
    ]
  },
  backstroke: {
    en: [
      'Hips high near the surface; head still, eyes up, ears in the water.',
      'Pinky-finger entry first along the shoulder line, arm straight at entry.',
      'Catch deep and pull under the shoulder line, pushing water to the thigh.',
      'Straight-arm recovery over the side; shoulder rolls smoothly to the sky.',
      'Continuous kick from the hips with feet just breaking the surface.'
    ],
    zh: [
      '髋部贴近水面，头部稳定、眼睛看上方、耳朵浸在水中。',
      '小拇指领先在肩膀延长线入水，入水时手臂伸直。',
      '水下抱水加深，从肩下划过并将水推至大腿旁。',
      '直臂过肩侧上方移臂，肩部围绕纵轴平稳滚动。',
      '髋部持续发力打水，脚背刚好交替露出水面。'
    ]
  },
  breaststroke: {
    en: [
      'Streamline glide after push-off and between strokes; head and shoulders rise together to breathe.',
      'Outsweep shoulder-width, then catch down and inward under the chest.',
      'Keep elbows in front of the shoulders — hands never pull behind the shoulders.',
      'Whips kick: draw knees in moderately, turn soles out, snap legs back and together.',
      'Rhythm: pull & breathe → kick → glide (do not pull and kick at the same instant).'
    ],
    zh: [
      '出发蹬壁与每次动作后保持流线滑行，吸气时头肩自然一同抬起。',
      '先外划至肩宽，再向胸前下方内抱水。',
      '肘部保持在肩前方，双手不要拉到肩膀后面。',
      '鞭状蹬腿：适度屈膝收腿、翻脚外八，随后快速蹬夹并拢。',
      '配合节奏：划手吸气 → 蹬腿 → 滑行（手脚不要同时发力）。'
    ]
  },
  butterfly: {
    en: [
      'Arms move symmetrically together; thumbs enter first shoulder-width apart.',
      'Body wave starts with the chest pressing down; hips rise as hands pull.',
      'Keyhole-shaped catch under the chest accelerating into a strong push to the thighs.',
      'Hands exit first with relaxed elbows, skimming low and wide over the water.',
      'Two kicks per stroke: smaller kick on entry/catch, bigger kick on the push-out.'
    ],
    zh: [
      '双臂对称同步动作，拇指领先在肩宽处入水。',
      '身体波浪从胸部下压开始，抱推水时髋部自然上浮。',
      '在胸前呈钥匙孔路线抱水，加速连贯推水直至大腿旁。',
      '手先出水、肘部放松，双臂贴近水面低平前摆回位。',
      '每次划手两次打腿：入水抱水时小打腿，推水出水时大打腿。'
    ]
  }
};

const CAM_PRESETS = {
  side: { pos: [0.2, 0.66, 3.2], target: [0.08, -0.14, 0] },
  front: { pos: [2.75, 0.45, 0.7], target: [0, -0.12, 0] },
  threeq: { pos: [-2.05, 1.32, 2.3], target: [0, -0.12, 0] },
  under: { pos: [2.35, -0.88, 2.05], target: [0.1, -0.18, 0] },
};

const $ = (id) => document.getElementById(id);

let initialized = false;
let sceneReady = false;
let sceneLoading = null;
let visible = false;
let mode = '3d';               // '3d' | 'video'
let stroke = 'freestyle';
let camKey = 'side';
let rate = 1;
let playing = true;
let phase = 0;
let swimClock = 0;
let videoURL = null;
let videoName = '';
let videoError = '';

let renderer = null, scene = null, camera = null, controls = null, rig = null, fx = null;
let waterNormal = null, causticTex = null;
let rafId = 0, lastTs = 0, fxEmitAcc = 0;
let lastCamKeyApplied = '';
const smoothCam = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

function L() {
  const l = (window.PST_I18N && typeof PST_I18N.get === 'function') ? PST_I18N.get() : (localStorage.getItem('aqua_lang') || 'en');
  return l === 'zh' ? 'zh' : 'en';
}
function T() { return UI_TEXT[L()]; }

function applyLabels() {
  if (!$('ai-demo-card')) return;
  const t = T();
  $('aiDemoTitle').innerHTML = '<i data-lucide="sparkles" class="w-5 h-5 text-cyan-300"></i> ' + t.title;
  $('aiDemoSub').textContent = t.sub;
  $('aiDemoMode3d').textContent = t.mode3d;
  $('aiDemoModeVideo').textContent = t.modeVideo;
  $('aiDemoPointsTitle').textContent = t.pointsTitle;
  $('aiDemoUploadBtn').textContent = t.uploadBtn;
  $('aiDemoClearVideoBtn').textContent = t.clearVideoBtn;
  const camBtns = $('aiDemoCamSeg') ? $('aiDemoCamSeg').querySelectorAll('button[data-dcam]') : [];
  const camNames = { side: t.camSide, front: t.camFront, threeq: t.camThreeq, under: t.camUnder };
  camBtns.forEach(b => { b.textContent = camNames[b.dataset.dcam] || b.textContent; });
  const strokeBtns = $('aiDemoStrokeBar') ? $('aiDemoStrokeBar').querySelectorAll('button[data-dstroke]') : [];
  strokeBtns.forEach(b => { b.textContent = t.strokes[b.dataset.dstroke]; });
  syncUI();
  if (window.lucide) { try { lucide.createIcons(); } catch (e) {} }
}

function renderPoints() {
  const ul = $('aiDemoPoints'); if (!ul) return;
  const titleEl = $('aiDemoPointsTitle');
  if (titleEl) titleEl.textContent = mode === 'video'
    ? (L() === 'zh' ? '如何对照参考视频' : 'How to use your reference video')
    : T().pointsTitle;
  const list = mode === 'video' ? T().videoTips : (POINTS[stroke][L()] || POINTS[stroke].en);
  ul.innerHTML = '';
  list.forEach(text => {
    const li = document.createElement('li');
    li.textContent = text;
    ul.appendChild(li);
  });
}

function syncUI() {
  if (!$('ai-demo-card')) return;
  const t = T();
  const is3d = mode === '3d';
  $('aiDemoMode3d').classList.toggle('active', is3d);
  $('aiDemoModeVideo').classList.toggle('active', !is3d);
  $('aiDemoStrokeBar').style.display = is3d ? '' : 'none';
  $('aiDemoCamSeg').style.display = is3d ? '' : 'none';
  $('aiDemoClearVideoBtn').style.display = (videoURL && !is3d) ? '' : 'none';
  $('aiDemoNote').textContent = (!is3d && videoError)
    ? (L() === 'zh' ? '无法播放该视频文件，建议使用 MP4（H.264）或 WebM 格式。' : 'Could not play this video file. Please use an MP4 (H.264) or WebM video.')
    : (is3d ? t.note3d : t.noteVideo);
  $('aiDemoNote').title = (is3d ? '' : videoName) || '';

  const vid = $('aiDemoVideo');
  if (vid) vid.style.display = is3d ? 'none' : 'block';
  if (renderer && renderer.domElement) renderer.domElement.style.display = is3d ? 'block' : 'none';

  const pb = $('aiDemoPlayBtn');
  if (pb) {
    const isPlayingNow = is3d ? playing : (vid && !vid.paused);
    pb.textContent = isPlayingNow ? t.play : t.paused;
  }

  $('aiDemoStrokeBar').querySelectorAll('button[data-dstroke]').forEach(b => {
    const on = b.dataset.dstroke === stroke;
    b.className = on ? 'aq-btn sm' : 'aq-btn-ghost sm';
  });
  $('aiDemoSpeedSeg').querySelectorAll('button[data-rate]').forEach(b => {
    b.classList.toggle('active', Math.abs(parseFloat(b.dataset.rate) - rate) < 1e-6);
  });
  $('aiDemoCamSeg').querySelectorAll('button[data-dcam]').forEach(b => {
    b.classList.toggle('active', b.dataset.dcam === camKey);
  });
  renderPoints();
}

function setCamPreset(key, instant = false) {
  camKey = key;
  const p = CAM_PRESETS[key] || CAM_PRESETS.side;
  if (!camera || !controls) return;
  if (instant) {
    camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    controls.target.set(p.target[0], p.target[1], p.target[2]);
    controls.update();
    smoothCam.active = false;
  } else {
    smoothCam.pos.set(p.pos[0], p.pos[1], p.pos[2]);
    smoothCam.target.set(p.target[0], p.target[1], p.target[2]);
    smoothCam.active = true;
  }
  syncUI();
}

function setMode(next) {
  if (next === 'video' && !videoURL) {
    const fi = $('aiDemoFileInput');
    if (fi) fi.click();
    return;
  }
  mode = next === 'video' && videoURL ? 'video' : '3d';
  const vid = $('aiDemoVideo');
  if (mode === 'video') {
    vid.playbackRate = rate;
    vid.play().catch(() => {});
  } else if (vid) {
    vid.pause();
  }
  lastCamKeyApplied = '';
  syncUI();
}

function applyPose() {
  if (!rig) return;
  rig.resetAll();
  const g = rig.group;
  g.rotation.order = 'YXZ';
  g.rotation.set(0, Math.PI / 2, 0);
  g.position.x = 0;
  g.position.z = 0;
  if (stroke === 'backstroke') g.position.y = 0.05 + 0.004 * Math.sin(swimClock * 4);
  else if (stroke === 'breaststroke') g.position.y = breaststrokeGroupY(phase);
  else if (stroke === 'butterfly') g.position.y = butterflyGroupY(phase);
  else g.position.y = 0.02 + 0.004 * Math.sin(swimClock * 4);
  applyStroke(rig, stroke, phase, swimClock);
  rig.updateWorld();
}

const fxScratch = { hl: new THREE.Vector3(), hr: new THREE.Vector3(), fl: new THREE.Vector3(), fr: new THREE.Vector3() };
let ringCooldown = 0;

function emitDemoFX(dt) {
  if (!fx || !rig) return;
  fxEmitAcc += dt;
  ringCooldown = Math.max(0, ringCooldown - dt);
  if (fxEmitAcc < 0.08) return;
  fxEmitAcc = 0;
  const { hl, hr, fl, fr } = fxScratch;
  rig.boneWorldPos('handL', hl); rig.boneWorldPos('handR', hr);
  [hl, hr].forEach((h) => {
    if (h.y < 0.2 && h.y > -0.55) {
      fx.spawn(h.x, Math.min(0.02, Math.max(-0.12, h.y)), h.z, 2, { spread: 0.14, up: 0.85, forward: -0.4, size: 0.055, life: 0.55 });
    }
    if (h.y < -0.06) {
      fx.spawn(h.x, h.y, h.z, 1, { spread: 0.1, up: 0.2, forward: -0.3, size: 0.04, life: 0.7, bubble: true, color: [0.72, 0.94, 1.0] });
    }
  });
  rig.boneWorldPos('footL', fl); rig.boneWorldPos('footR', fr);
  [fl, fr].forEach((f) => {
    if (f.y < -0.06 && f.y > -1.2) {
      fx.spawn(f.x, f.y, f.z, 1, { spread: 0.12, up: 0.12, forward: -0.5, size: 0.034, life: 0.65, bubble: true, color: [0.78, 0.96, 1.0] });
    }
  });
  if (ringCooldown <= 0) {
    const src = hl.y > hr.y ? hl : hr;
    if (src.y < 0.16 && src.y > -0.45) {
      fx.ring(src.x, src.z, { r0: 0.12, r1: 0.72, life: 0.95, strength: 0.32 });
      ringCooldown = 0.42;
    }
  }
}

function frame(ts) {
  if (!visible || mode !== '3d') { rafId = 0; return; }
  rafId = requestAnimationFrame(frame);
  const rawDt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
  lastTs = ts;
  if (document.hidden) return;
  const dt = Math.min(0.05, Math.max(0, rawDt));
  if (!sceneReady) return;

  if (playing) {
    const sdt = dt * rate;
    swimClock += sdt;
    phase += sdt * (STROKE_HZ[stroke] || 0.85);
    applyPose();
    emitDemoFX(sdt);
    fx.update(sdt);
    if (waterNormal) { waterNormal.offset.x += sdt * 0.035; waterNormal.offset.y += sdt * 0.018; }
    if (causticTex) { causticTex.offset.x -= sdt * 0.012; causticTex.offset.y += sdt * 0.009; }
  }

  if (smoothCam.active) {
    const k = 1 - Math.pow(0.001, dt);
    camera.position.lerp(smoothCam.pos, k);
    controls.target.lerp(smoothCam.target, k);
    if (camera.position.distanceTo(smoothCam.pos) < 0.01) smoothCam.active = false;
  }
  controls.update();
  renderer.render(scene, camera);
}

function resizeStage() {
  if (!renderer || !camera) return;
  const stage = $('aiDemoStage'); if (!stage) return;
  const w = Math.max(2, stage.clientWidth), h = Math.max(2, stage.clientHeight);
  if (renderer.domElement.clientWidth !== w || renderer.domElement.clientHeight !== h) {
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

async function ensureScene() {
  if (sceneReady) return true;
  if (sceneLoading) return sceneLoading;
  sceneLoading = (async () => {
    const stage = $('aiDemoStage'); if (!stage) return false;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none';
    stage.insertBefore(renderer.domElement, stage.firstChild);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d3558);
    scene.fog = new THREE.Fog(0x0d3558, 8, 24);

    camera = new THREE.PerspectiveCamera(42, Math.max(1, stage.clientWidth / Math.max(1, stage.clientHeight)), 0.05, 80);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.5;
    controls.maxDistance = 13;
    controls.maxPolarAngle = Math.PI * 0.88;
    controls.addEventListener('start', () => { smoothCam.active = false; });
    setCamPreset('side', true);

    scene.add(new THREE.HemisphereLight(0xe8f8ff, 0x1d3f66, 1.45));
    const key = new THREE.DirectionalLight(0xffffff, 1.75); key.position.set(4, 8, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.0); rim.position.set(-5, 2.5, -6); scene.add(rim);

    // Pool floor + caustic light net + lane floor line (large enough to fade smoothly into fog)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 80),
      new THREE.MeshStandardMaterial({ color: 0x1b76a8, roughness: 0.85, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.5;
    scene.add(floor);

    causticTex = makeCausticTexture(256, 7, 17);
    causticTex.repeat.set(28, 19);
    const causticPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 80),
      new THREE.MeshBasicMaterial({ map: causticTex, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    causticPlane.rotation.x = -Math.PI / 2;
    causticPlane.position.y = -1.495;
    scene.add(causticPlane);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0x062f52 });
    const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(110, 0.28), lineMat);
    laneLine.rotation.x = -Math.PI / 2; laneLine.position.set(0, -1.49, 0);
    scene.add(laneLine);
    for (const sx of [-3.5, 3.5]) {
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.3), lineMat);
      cross.rotation.x = -Math.PI / 2; cross.position.set(sx, -1.488, 0);
      scene.add(cross);
    }

    // Neighboring lane ropes (continuous floats, single instanced draw call)
    const floatsPerSide = 65;
    const ropeGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.375, 10);
    ropeGeo.rotateZ(Math.PI / 2);
    const ropeMesh = new THREE.InstancedMesh(ropeGeo, new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.04 }), floatsPerSide * 2);
    const dummy = new THREE.Object3D();
    const cBlue = new THREE.Color(0x0284c7), cWhite = new THREE.Color(0xeaf7ff);
    let ri = 0;
    for (const rz of [-1.35, 1.35]) {
      for (let k = 0; k < floatsPerSide; k++) {
        const fxPos = (k - (floatsPerSide - 1) / 2) * 0.4;
        dummy.position.set(fxPos, 0.015, rz);
        dummy.updateMatrix();
        ropeMesh.setMatrixAt(ri, dummy.matrix);
        ropeMesh.setColorAt(ri, (Math.floor(k / 5) % 4 === 0) ? cBlue : cWhite);
        ri++;
      }
    }
    ropeMesh.instanceMatrix.needsUpdate = true;
    if (ropeMesh.instanceColor) ropeMesh.instanceColor.needsUpdate = true;
    scene.add(ropeMesh);

    // Lightweight flowing water surface (animated normal map, single pass)
    waterNormal = makeRippleNormalTexture(256);
    waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
    waterNormal.repeat.set(36, 24);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.32, roughness: 0.12, metalness: 0.05,
      normalMap: waterNormal, normalScale: new THREE.Vector2(0.42, 0.42),
      side: THREE.DoubleSide, depthWrite: false,
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.015;
    water.renderOrder = 3;
    scene.add(water);

    // Loading swimmer mesh
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('./race_assets/swimmer.glb');
    let mesh = null;
    gltf.scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
    if (!mesh) throw new Error('swimmer mesh not found');
    rig = new SwimmerRigV3(mesh, { height: 1.88, capColor: '#0e3a7a' });
    rig.group.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    scene.add(rig.group);

    fx = new WaterFX(scene, 260);
    applyPose();
    resizeStage();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => resizeStage());
      ro.observe(stage);
    }
    sceneReady = true;
    const ld = $('aiDemoLoading'); if (ld) ld.style.display = 'none';
    return true;
  })().catch((err) => {
    console.warn('AIDemo scene init failed', err);
    const ld = $('aiDemoLoading'); if (ld) ld.textContent = (L() === 'zh' ? '3D 示范加载失败：' : '3D demo failed to load: ') + (err && err.message ? err.message : err);
    throw err;
  });
  return sceneLoading;
}

function handleVideoFile(input) {
  const f = input && input.files && input.files[0];
  if (input) input.value = '';
  if (!f) return;
  if (!f.type || f.type.indexOf('video/') !== 0) return;
  const vid = $('aiDemoVideo');
  if (videoURL) URL.revokeObjectURL(videoURL);
  videoURL = URL.createObjectURL(f);
  videoName = f.name || '';
  videoError = '';
  vid.src = videoURL;
  vid.playbackRate = rate;
  vid.onplay = () => syncUI();
  vid.onpause = () => syncUI();
  vid.onerror = () => { videoError = 'decode'; syncUI(); };
  setMode('video');
}

function init() {
  if (initialized) return;
  initialized = true;
  applyLabels();
  window.addEventListener('pst-lang-change', () => { applyLabels(); });

  $('aiDemoModeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-dmode]'); if (!b) return;
    setMode(b.dataset.dmode);
  });
  $('aiDemoStrokeBar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-dstroke]'); if (!b) return;
    stroke = b.dataset.dstroke;
    if (mode !== '3d') mode = '3d';
    phase = 0;
    if (fx) fx.clear();
    if (rig) applyPose();
    syncUI();
  });
  $('aiDemoSpeedSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-rate]'); if (!b) return;
    rate = parseFloat(b.dataset.rate) || 1;
    const vid = $('aiDemoVideo');
    if (vid) vid.playbackRate = rate;
    syncUI();
  });
  $('aiDemoCamSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-dcam]'); if (!b) return;
    setCamPreset(b.dataset.dcam, false);
  });
  $('aiDemoPlayBtn').addEventListener('click', () => {
    if (mode === '3d') {
      playing = !playing;
    } else {
      const vid = $('aiDemoVideo');
      if (vid) { if (vid.paused) vid.play().catch(() => {}); else vid.pause(); }
    }
    syncUI();
  });
  $('aiDemoUploadBtn').addEventListener('click', () => { const fi = $('aiDemoFileInput'); if (fi) fi.click(); });
  $('aiDemoClearVideoBtn').addEventListener('click', () => setMode('3d'));
  $('aiDemoFileInput').addEventListener('change', (e) => handleVideoFile(e.target));
}

export const AIDemo = {
  init,
  async show() {
    init();
    visible = true;
    syncUI();
    try {
      await ensureScene();
    } catch (e) { return; }
    if (!visible) return;
    resizeStage();
    lastTs = 0;
    if (!rafId && mode === '3d') rafId = requestAnimationFrame(frame);
  },
  hide() {
    visible = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    const vid = $('aiDemoVideo');
    if (vid && !vid.paused) vid.pause();
  },
  get status() {
    return { ready: sceneReady, visible, mode, stroke, rate, playing, phase: +phase.toFixed(3), camKey, hasVideo: !!videoURL, videoPaused: $('aiDemoVideo') ? $('aiDemoVideo').paused : null };
  },
  setStroke(s) { if (STROKES.includes(s)) { stroke = s; phase = 0; if (fx) fx.clear(); if (rig) applyPose(); syncUI(); } },
  setMode,
  setRate(r) { rate = r; if ($('aiDemoVideo')) $('aiDemoVideo').playbackRate = r; syncUI(); },
  setPlaying(p) { playing = !!p; syncUI(); },
  setCameraPreset(k) { setCamPreset(k, true); },
  renderOnce() { if (sceneReady && renderer) { applyPose(); controls.update(); renderer.render(scene, camera); } },
};
