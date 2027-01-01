/* ============================================================
   Pro Swim Tracker · AI Motion Analysis
   Browser-only pose estimation (MediaPipe Pose Landmarker).
   The video never leaves the device: pose is detected locally
   from the uploaded clip and keypoints drive the feedback.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function L(en, zh) { return (window.PST_I18N && PST_I18N.get && PST_I18N.get() === 'zh') ? zh : en; }

  var VISION_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var POSE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

  var POSE_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
    [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
    [12, 14], [14, 16], [16, 18], [18, 20], [18, 22],
    [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28],
    [27, 29], [28, 30], [29, 31], [30, 32], [27, 31], [28, 32]
  ];
  var I = { nose: 0, lsh: 11, rsh: 12, lel: 13, rel: 14, lwr: 15, rwr: 16, lhp: 23, rhp: 24, lkn: 25, rkn: 26, lan: 27, ran: 28 };

  var state = {
    video: null, canvas: null, ctx: null, input: null,
    landmarker: null, loading: null,
    analyzing: false, raf: 0, lastDetect: 0, lastTs: 0,
    samples: [], lastLm: null, mode: 'auto', aspect: 1, url: null
  };

  /* ---------------- small math helpers ---------------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); var m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function percentile(a, p) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); var idx = (s.length - 1) * p; var lo = Math.floor(idx), hi = Math.ceil(idx); return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (idx - lo); }
  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) }; }
  function dot(a, b) { return a.x * b.x + a.y * b.y + (a.z || 0) * (b.z || 0); }
  function len(a) { return Math.sqrt(a.x * a.x + a.y * a.y + (a.z || 0) * (a.z || 0)); }
  function norm(a) { var l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: (a.z || 0) / l }; }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 }; }
  function visOK(lm, idx, th) { var p = lm && lm[idx]; return !!p && (p.visibility == null || p.visibility > (th == null ? 0.3 : th)); }

  /* ---------------- styles ---------------- */
  function injectCss() {
    if ($('ai-style')) return;
    var st = document.createElement('style');
    st.id = 'ai-style';
    st.textContent =
      '.ai-fb-card{border:1px solid rgba(148,163,184,.18);border-radius:12px;padding:10px 12px;background:rgba(8,13,25,.6)}' +
      '.ai-fb-card.warn{border-color:rgba(251,146,60,.42);background:rgba(251,146,60,.06)}' +
      '.ai-fb-card.good{border-color:rgba(52,211,153,.35);background:rgba(52,211,153,.06)}' +
      '.ai-fb-head{display:flex;align-items:center;justify-content:space-between;gap:8px}' +
      '.ai-fb-label{font-size:12px;font-weight:800;color:#e2e8f0}' +
      '.ai-fb-val{font-size:12px;font-weight:800;color:#67e8f9;font-family:ui-monospace,Consolas,monospace;white-space:nowrap}' +
      '.ai-fb-text{font-size:12px;color:#94a3b8;margin-top:5px;line-height:1.5}' +
      '.ai-fb-card.warn .ai-fb-val{color:#fdba74}.ai-fb-card.good .ai-fb-val{color:#6ee7b7}' +
      '.ai-fb-note{font-size:11px;color:#64748b;margin-top:2px;line-height:1.5}';
    document.head.appendChild(st);
  }

  /* ---------------- overlay drawing ---------------- */
  function syncCanvas() {
    var v = state.video, c = state.canvas;
    if (!v || !c) return;
    if (v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    state.aspect = (v.videoWidth && v.videoHeight) ? v.videoWidth / v.videoHeight : 1;
  }
  function clearOverlay() {
    if (state.ctx && state.canvas) state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
  }
  function drawOverlay(lm) {
    var c = state.canvas, ctx = state.ctx;
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    var W = c.width, H = c.height, lw = Math.max(2, W / 320), rad = Math.max(2.5, W / 230);
    ctx.lineWidth = lw;
    ctx.strokeStyle = 'rgba(34,211,238,.92)';
    ctx.lineCap = 'round';
    for (var i = 0; i < POSE_CONNECTIONS.length; i++) {
      var a = lm[POSE_CONNECTIONS[i][0]], b = lm[POSE_CONNECTIONS[i][1]];
      if (!a || !b) continue;
      if ((a.visibility == null ? 1 : a.visibility) < 0.25) continue;
      if ((b.visibility == null ? 1 : b.visibility) < 0.25) continue;
      ctx.beginPath(); ctx.moveTo(a.x * W, a.y * H); ctx.lineTo(b.x * W, b.y * H); ctx.stroke();
    }
    for (var j = 0; j < lm.length; j++) {
      var p = lm[j]; if (!p) continue;
      if ((p.visibility == null ? 1 : p.visibility) < 0.25) continue;
      ctx.beginPath(); ctx.arc(p.x * W, p.y * H, rad, 0, Math.PI * 2);
      ctx.fillStyle = (j === I.lwr || j === I.rwr) ? '#fbbf24' : '#e0feff';
      ctx.fill();
    }
  }

  /* ---------------- status / feedback UI ---------------- */
  function setStatus(txt) { var el = $('ai-status'); if (el) el.textContent = txt; }
  function setBusy(b) {
    var a = $('ai-analyze-btn'), s = $('ai-stop-btn'), ch = $('ai-choose-btn');
    if (a) a.disabled = !!b;
    if (ch) ch.disabled = !!b;
    if (s) s.disabled = !state.analyzing;
  }
  function renderEmptyFeedback(txt) {
    var box = $('ai-feedback'); if (!box) return;
    box.innerHTML = '<p class="text-[12.5px] text-slate-400">' + (txt || L('Your metrics and coaching tips will appear here after analysis.', '分析完成后，指标与改进建议会显示在这里。')) + '</p>';
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function renderFeedback(result) {
    var box = $('ai-feedback'); if (!box) return;
    var html = '';
    result.items.forEach(function (it) {
      html += '<div class="ai-fb-card ' + it.level + '"><div class="ai-fb-head"><span class="ai-fb-label">' + escapeHtml(it.label) +
        '</span><span class="ai-fb-val">' + escapeHtml(it.value) + '</span></div><p class="ai-fb-text">' + escapeHtml(it.text) + '</p></div>';
    });
    if (result.note) html += '<p class="ai-fb-note">' + escapeHtml(result.note) + '</p>';
    box.innerHTML = html;
  }

  /* ---------------- pose model (lazy) ---------------- */
  function ensureModel() {
    if (state.landmarker) return Promise.resolve(state.landmarker);
    if (state.loading) return state.loading;
    state.loading = (async function () {
      var vision = await import(VISION_BASE + '/vision_bundle.mjs');
      var fileset = await vision.FilesetResolver.forVisionTasks(VISION_BASE + '/wasm');
      function opts(delegate) {
        return {
          baseOptions: { modelAssetPath: POSE_MODEL, delegate: delegate },
          runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        };
      }
      var lm;
      try { lm = await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
      catch (e) { lm = await vision.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
      state.landmarker = lm;
      return lm;
    })();
    state.loading.catch(function () { state.loading = null; });
    return state.loading;
  }

  /* ---------------- video analysis loop ---------------- */
  function onFrame(res, t) {
    var lm = res && res.landmarks && res.landmarks[0];
    var wl = res && res.worldLandmarks && res.worldLandmarks[0];
    state.lastLm = lm || null;
    if (lm && wl) state.samples.push({ t: t, lm: lm, wl: wl });
    drawOverlay(state.lastLm);
  }

  function tick(now) {
    if (!state.analyzing) return;
    var v = state.video;
    if (!v) return;
    if (v.readyState >= 2 && !v.ended && !v.paused) {
      if (now - state.lastDetect >= 90) {
        state.lastDetect = now;
        try {
          var ts = Math.max(state.lastTs + 1, Math.round(performance.now()));
          state.lastTs = ts;
          var res = state.landmarker.detectForVideo(v, ts);
          onFrame(res, v.currentTime);
        } catch (e) { console.warn('[ai] detect failed', e); }
      }
    }
    if (v.ended) { finishAnalysis(); return; }
    state.raf = requestAnimationFrame(tick);
  }

  async function startAnalysis() {
    var v = state.video;
    if (!v || !v.src) { setStatus(L('Choose a video first.', '请先选择视频。')); return; }
    if (state.analyzing) return;
    setBusy(true);
    setStatus(L('Loading the pose model (first time only)…', '正在加载姿态模型（仅首次需要）…'));
    try {
      await ensureModel();
    } catch (e) {
      console.error('[ai] model load failed', e);
      setBusy(false);
      setStatus(L('Could not load the pose model. Check your internet connection and try again.', '无法加载姿态模型，请检查网络后重试。'));
      return;
    }
    state.samples = [];
    state.lastLm = null;
    clearOverlay();
    try { v.currentTime = 0; } catch (e) {}
    state.analyzing = true;
    setBusy(false);
    setStatus(L('Analyzing… the video plays with the skeleton overlay.', '分析中… 视频正在播放并叠加骨骼关键点。'));
    try { await v.play(); } catch (e) { console.warn('[ai] play failed', e); }
    state.lastDetect = 0;
    state.raf = requestAnimationFrame(tick);
  }

  function stopAnalysis(quiet) {
    state.analyzing = false;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    if (state.video && !state.video.paused) { try { state.video.pause(); } catch (e) {} }
    setBusy(false);
    if (!quiet) setStatus(L('Stopped.', '已停止。'));
  }

  function finishAnalysis() {
    state.analyzing = false;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    setBusy(false);
    drawOverlay(state.lastLm);
    if (state.samples.length < 6) {
      setStatus(L('Could not detect a swimmer clearly. Try a clip with the swimmer fully in frame.', '未能清晰识别到游泳者，请尝试让游泳者完整出现在画面中的视频。'));
      renderEmptyFeedback(L('No reliable pose found. Keep the swimmer fully in frame, steady camera, side or front view.', '未识别到可靠的人体姿态。请保持游泳者完整入镜、镜头稳定，使用侧面或正面视角。'));
      return;
    }
    var result = computeMetrics(state.samples, state.aspect);
    if (!result.ok) {
      setStatus(L('Analysis finished, but not enough keypoints were visible.', '分析完成，但可见的关键点不足。'));
      renderEmptyFeedback(result.error);
      return;
    }
    renderFeedback(result);
    setStatus(L('Analysis complete — see feedback on the right.', '分析完成 — 请查看右侧文字反馈。'));
  }

  /* ---------------- metrics ---------------- */
  function smoothVals(arr, win) {
    var out = new Array(arr.length);
    for (var i = 0; i < arr.length; i++) {
      var s = 0, n = 0;
      for (var k = -win; k <= win; k++) { var j = i + k; if (j >= 0 && j < arr.length) { s += arr[j]; n++; } }
      out[i] = s / n;
    }
    return out;
  }
  function countCycles(series, minGap) {
    if (series.length < 6) return 0;
    var vals = series.map(function (p) { return p.v; });
    var sm = smoothVals(vals, 2);
    var mn = Infinity, mx = -Infinity;
    for (var k = 0; k < sm.length; k++) { if (sm[k] < mn) mn = sm[k]; if (sm[k] > mx) mx = sm[k]; }
    var amp = mx - mn;
    if (!(amp > 0.015)) return 0;
    var meanv = (mx + mn) / 2, band = amp * 0.12;
    var count = 0, armed = true, lastT = -1e9;
    for (var i = 0; i < sm.length; i++) {
      var v = sm[i], t = series[i].t;
      if (armed && v > meanv + band) {
        if (t - lastT >= minGap) { count++; lastT = t; }
        armed = false;
      } else if (!armed && v < meanv - band) { armed = true; }
    }
    return count;
  }
  function armRate(series) {
    if (series.length < 6) return null;
    var dur = series[series.length - 1].t - series[0].t;
    if (dur < 1.2) return null;
    var cycles = countCycles(series, 0.22);
    if (!(cycles > 0)) return null;
    return { cycles: cycles, dur: dur, spm: cycles / dur * 60 };
  }

  function computeMetrics(samples, aspect) {
    var per = [];
    for (var s = 0; s < samples.length; s++) {
      var smp = samples[s], p = smp.wl, lm = smp.lm;
      if (!p || !lm) continue;
      var need = [I.lsh, I.rsh, I.lhp, I.rhp, I.lan, I.ran];
      var okAll = true;
      for (var n = 0; n < need.length; n++) if (!p[need[n]]) { okAll = false; break; }
      if (!okAll) continue;
      var shM = mid(p[I.lsh], p[I.rsh]), hpM = mid(p[I.lhp], p[I.rhp]), anM = mid(p[I.lan], p[I.ran]);
      var torso = sub(shM, hpM), leg = sub(anM, hpM);
      var tl = len(torso), ll = len(leg);
      if (!(tl > 0.05 && ll > 0.05)) continue;
      var bend = Math.max(0, 180 - Math.acos(clamp(dot(torso, leg) / (tl * ll), -1, 1)) * 180 / Math.PI);
      var pitch = Math.asin(clamp(Math.abs(torso.y) / tl, 0, 1)) * 180 / Math.PI;
      var sw = len(sub(p[I.rsh], p[I.lsh]));
      var roll = sw > 0.05 ? Math.asin(clamp((p[I.rsh].y - p[I.lsh].y) / sw, -1, 1)) * 180 / Math.PI : 0;
      var sh2 = { x: (lm[I.lsh].x + lm[I.rsh].x) / 2, y: (lm[I.lsh].y + lm[I.rsh].y) / 2 };
      var hp2 = { x: (lm[I.lhp].x + lm[I.rhp].x) / 2, y: (lm[I.lhp].y + lm[I.rhp].y) / 2 };
      var torso2d = Math.hypot((sh2.x - hp2.x) * aspect, sh2.y - hp2.y);
      var shoulder2d = Math.hypot((lm[I.lsh].x - lm[I.rsh].x) * aspect, lm[I.lsh].y - lm[I.rsh].y);
      var ratio2d = torso2d > 1e-4 ? shoulder2d / torso2d : 0;
      var fwd = p[I.nose] ? norm(sub(p[I.nose], hpM)) : null;
      per.push({ t: smp.t, bend: bend, pitch: pitch, roll: roll, ratio2d: ratio2d, sw: sw, p: p, lm: lm, fwd: fwd });
    }
    if (per.length < 4) {
      return { ok: false, error: L('Not enough full-body keypoints were detected. Keep the whole swimmer in frame.', '检测到的完整身体关键点不足，请让游泳者完整入镜。') };
    }

    /* view detection */
    var ratioMed = median(per.map(function (x) { return x.ratio2d; }));
    var autoView = ratioMed >= 0.45 ? 'front' : 'side';
    var view = state.mode === 'auto' ? autoView : state.mode;

    /* streamline */
    var bendMed = median(per.map(function (x) { return x.bend; }));
    var pitchMed = median(per.map(function (x) { return x.pitch; }));
    var streamScore = Math.round(clamp(100 - bendMed * 1.7 - pitchMed * 2.2, 5, 99));

    /* roll */
    var absRolls = per.map(function (x) { return Math.abs(x.roll); });
    var rollAvg = mean(absRolls), rollPeak = percentile(absRolls, 0.9);

    /* stroke rate from wrist vertical oscillation */
    var leftSeries = [], rightSeries = [];
    samples.forEach(function (smp) {
      var lm = smp.lm; if (!lm) return;
      if (visOK(lm, I.lsh) && visOK(lm, I.lwr)) leftSeries.push({ t: smp.t, v: lm[I.lwr].y - lm[I.lsh].y });
      if (visOK(lm, I.rsh) && visOK(lm, I.rwr)) rightSeries.push({ t: smp.t, v: lm[I.rwr].y - lm[I.rsh].y });
    });
    var rateL = armRate(leftSeries), rateR = armRate(rightSeries);
    var totalSpm = (rateL ? rateL.spm : 0) + (rateR ? rateR.spm : 0);
    if (!(totalSpm > 0)) totalSpm = null;

    /* entry point per arm */
    function entryFor(arm) {
      var wIdx = arm === 'left' ? I.lwr : I.rwr;
      var shIdx = arm === 'left' ? I.lsh : I.rsh;
      var otherIdx = arm === 'left' ? I.rsh : I.lsh;
      var arr = [];
      per.forEach(function (row) {
        var p = row.p, lm = row.lm;
        if (!row.fwd || !p[wIdx] || !p[shIdx] || !p[otherIdx]) return;
        if (!visOK(lm, wIdx, 0.25)) return;
        var side = norm(sub(p[shIdx], p[otherIdx]));
        var outward = dot(sub(p[wIdx], p[shIdx]), side);
        var ref = p[I.nose] || p[shIdx];
        var ahead = dot(sub(p[wIdx], ref), row.fwd);
        arr.push({ outward: outward, ahead: ahead, t: row.t });
      });
      if (arr.length < 4) return null;
      var maxAhead = -Infinity;
      arr.forEach(function (x) { if (x.ahead > maxAhead) maxAhead = x.ahead; });
      var top = arr.filter(function (x) { return x.ahead >= maxAhead - 0.12; });
      return { outward: mean(top.map(function (x) { return x.outward; })), ahead: mean(top.map(function (x) { return x.ahead; })), samples: arr.length };
    }
    var entryL = entryFor('left'), entryR = entryFor('right');

    /* ---- build feedback items ---- */
    var items = [];

    // 1. streamline
    var slLevel = streamScore >= 75 ? 'good' : streamScore >= 55 ? 'info' : 'warn';
    var slText;
    if (bendMed > 22 && pitchMed > 13) {
      slText = L('The hips bend about ' + Math.round(bendMed) + '° and the torso tilts ' + Math.round(pitchMed) + '°. Engage your core and keep a straight line from head to toe.',
        '髋部弯曲约 ' + Math.round(bendMed) + '°，躯干倾斜约 ' + Math.round(pitchMed) + '°。建议收紧核心，保持从头到脚的直线流线。');
    } else if (bendMed > 22) {
      slText = L('The hips sag about ' + Math.round(bendMed) + '° mid-body — tighten your core and keep the legs up in line with the torso.',
        '身体中段髋部下沉约 ' + Math.round(bendMed) + '°——建议收紧核心，让腿部保持与躯干成一条直线。');
    } else if (pitchMed > 13) {
      slText = L('The body is a bit off horizontal (' + Math.round(pitchMed) + '° tilt). Keep the chest slightly down and hips high while kicking.',
        '身体不够水平（倾斜约 ' + Math.round(pitchMed) + '°）。打腿时注意压胸、提臀，保持身体水平。');
    } else {
      slText = L('Body line is straight and well aligned (' + Math.round(bendMed) + '° hip bend). Keep it long and streamlined.',
        '身体线条笔直、对齐良好（髋部弯曲约 ' + Math.round(bendMed) + '°）。继续保持伸展流线型。');
    }
    items.push({ label: L('Body streamline', '身体流线型'), value: streamScore + '/100', level: slLevel, text: slText });

    // 2. stroke rate
    var srValue = totalSpm ? ('~' + Math.round(totalSpm) + ' /min') : '—';
    var srLevel = 'info', srText;
    if (!totalSpm) {
      srText = L('Could not measure a clear stroke cycle. Make sure the arms and shoulders stay visible in frame.', '未能测出清晰的划水周期。请确保手臂与肩部始终在画面中可见。');
    } else {
      srText = L('About ' + Math.round(totalSpm) + ' arm strokes per minute' +
        (rateL ? ' (left ' + Math.round(rateL.spm) + '/min' : '') +
        (rateL && rateR ? ', right ' + Math.round(rateR.spm) + '/min)' : (rateR ? ' (right ' + Math.round(rateR.spm) + '/min)' : ')')) + '. ',
        '估计每分钟约 ' + Math.round(totalSpm) + ' 次手臂划水' +
        (rateL ? '（左 ' + Math.round(rateL.spm) + ' 次/分' : '') +
        (rateL && rateR ? '，右 ' + Math.round(rateR.spm) + ' 次/分）' : (rateR ? '（右 ' + Math.round(rateR.spm) + ' 次/分）' : '）')) + '。');
      if (totalSpm > 85) srText += L('Rate is high — make sure each catch still feels powerful.', '频率偏快——注意每次抱水依然要有力、有效。');
      else if (totalSpm < 35) srText += L('Rate is low — try a steadier rhythm and quicker recovery.', '频率偏慢——可以尝试更稳定的节奏和更快的移臂。');
      else { srText += L('Rhythm looks solid — keep it steady.', '节奏不错——保持稳定。'); srLevel = 'good'; }
    }
    items.push({ label: L('Stroke rate', '划水频率'), value: srValue, level: srLevel, text: srText });

    // 3. entry point
    var entryIssues = [];
    var entryVal = '—';
    function describeEntry(e, sideName, sideZh) {
      if (!e) return L(sideName + ' hand: keypoints not clear enough.', sideZh + ' 手：关键点不够清晰。');
      var outCm = Math.round(Math.abs(e.outward) * 100);
      var aheadCm = Math.round(e.ahead * 100);
      var parts = [];
      if (e.outward > 0.045) {
        parts.push(L(sideName + ' hand enters about ' + outCm + ' cm outside the shoulder line — bring it inward.', sideZh + ' 手入水点偏外约 ' + outCm + ' cm，建议内收。'));
        entryIssues.push({ arm: sideName, kind: 'wide', cm: outCm });
      } else if (e.outward < -0.10) {
        parts.push(L(sideName + ' hand crosses too far inside (' + outCm + ' cm) — line it up with the shoulder.', sideZh + ' 手入水过中线约 ' + outCm + ' cm，建议对齐肩部。'));
        entryIssues.push({ arm: sideName, kind: 'inside', cm: outCm });
      } else {
        parts.push(L(sideName + ' hand enters in line with the shoulder.', sideZh + ' 手入水点与肩线对齐。'));
      }
      if (e.ahead < 0.20) {
        parts.push(L('Entry is only ' + aheadCm + ' cm ahead of the head — reach a little further.', '入水点距离头部前方仅约 ' + aheadCm + ' cm，可以再向前伸展一些。'));
        entryIssues.push({ arm: sideName, kind: 'short', cm: aheadCm });
      } else if (e.ahead > 0.85) {
        parts.push(L('Entry is ' + aheadCm + ' cm ahead of the head — slightly over-reaching.', '入水点距离头部前方约 ' + aheadCm + ' cm，略有过伸。'));
        entryIssues.push({ arm: sideName, kind: 'far', cm: aheadCm });
      } else {
        parts.push(L('Entry point is ' + aheadCm + ' cm ahead of the head — a good distance.', '入水点位于头部前方约 ' + aheadCm + ' cm，距离合适。'));
      }
      return parts.join(' ');
    }
    if (entryL || entryR) {
      entryVal = (entryR ? ('R ' + Math.round(entryR.outward * 100) + 'cm') : '') + (entryL && entryR ? ' · ' : '') + (entryL ? ('L ' + Math.round(entryL.outward * 100) + 'cm') : '');
      items.push({
        label: L('Hand entry point', '入水点位置'),
        value: entryVal,
        level: entryIssues.length ? 'warn' : 'good',
        text: [describeEntry(entryL, 'Left', '左'), describeEntry(entryR, 'Right', '右')].join(' ')
      });
    } else {
      items.push({ label: L('Hand entry point', '入水点位置'), value: '—', level: 'info', text: L('Could not read the hand entry — keep both arms visible during the stroke.', '未能读取入水点——请确保划水过程中双臂可见。') });
    }

    // 4. roll / turn angle
    var rollLevel = (rollPeak < 18 || rollPeak > 65) ? 'warn' : 'good';
    var rollText;
    if (rollPeak < 18) rollText = L('Shoulder roll is limited (' + Math.round(rollAvg) + '° average). Rotate the shoulders more around your long axis on each stroke.', '转体幅度不足（平均 ' + Math.round(rollAvg) + '°）。建议每次划水时围绕身体纵轴更多转动肩部。');
    else if (rollPeak > 65) rollText = L('Roll looks excessive (up to ' + Math.round(rollPeak) + '°). Keep the head steady and roll from the core.', '转体幅度过大（峰值约 ' + Math.round(rollPeak) + '°）。建议保持头部稳定，由核心带动转体。');
    else rollText = L('Shoulder roll is in a healthy range — about ' + Math.round(rollAvg) + '° average, up to ' + Math.round(rollPeak) + '°.', '肩部转体幅度良好——平均约 ' + Math.round(rollAvg) + '°，峰值约 ' + Math.round(rollPeak) + '°。');
    items.push({ label: L('Body roll (turn angle)', '转体角度（转身）'), value: '~' + Math.round(rollPeak) + '°', level: rollLevel, text: rollText });

    var note = L('View: ' + (view === 'front' ? 'front' : 'side') + ' · ' + samples.length + ' frames analyzed. Estimates are based on pose keypoints — not official coaching or medical advice.',
      '视角：' + (view === 'front' ? '正面' : '侧面') + ' · 共分析 ' + samples.length + ' 帧。结果基于骨骼关键点估算，仅供参考，不构成专业训练或医疗建议。');

    return { ok: true, view: view, score: streamScore, items: items, note: note };
  }

  /* ---------------- init / events ---------------- */
  function onFileChange() {
    var f = state.input && state.input.files && state.input.files[0];
    if (!f) return;
    stopAnalysis(true);
    if (state.url) { try { URL.revokeObjectURL(state.url); } catch (e) {} }
    state.url = URL.createObjectURL(f);
    var v = state.video;
    v.style.display = 'block';
    var empty = $('ai-empty'); if (empty) empty.style.display = 'none';
    v.src = state.url;
    state.samples = []; state.lastLm = null;
    clearOverlay();
    v.onloadedmetadata = function () {
      syncCanvas();
      clearOverlay();
      setStatus(L('Video loaded. Pick the view and click Analyze video.', '视频已加载。选择视角后点击“分析视频”。'));
      renderEmptyFeedback();
    };
    try { v.load(); } catch (e) {}
  }

  function bindViewSeg() {
    var seg = $('ai-view-seg'); if (!seg) return;
    var btns = seg.querySelectorAll('button[data-view]');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(btns, function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        state.mode = b.getAttribute('data-view') || 'auto';
      });
    });
  }

  function init() {
    state.video = $('ai-video');
    state.canvas = $('ai-canvas');
    state.input = $('ai-video-input');
    if (!state.video || !state.canvas) return;
    state.ctx = state.canvas.getContext('2d');
    injectCss();
    if (state.input) state.input.addEventListener('change', onFileChange);
    var choose = $('ai-choose-btn');
    if (choose) choose.addEventListener('click', function () { state.input && state.input.click(); });
    var analyze = $('ai-analyze-btn');
    if (analyze) analyze.addEventListener('click', startAnalysis);
    var stop = $('ai-stop-btn');
    if (stop) stop.addEventListener('click', function () { stopAnalysis(false); });
    bindViewSeg();
    setBusy(false);
    renderEmptyFeedback();
  }

  window.AIMotion = {
    show: function () {
      if (!state.ctx) init();
      if (state.video && state.video.videoWidth) syncCanvas();
    },
    hide: function () { stopAnalysis(true); },
    analyze: startAnalysis,
    stop: function () { stopAnalysis(false); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
