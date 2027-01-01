/* ============================================================
   Pro Swim Tracker · Weekly Story Card
   Generates a shareable vertical PNG (HTML canvas) summarising
   the current week: summary, PB refresh, pace trend, training
   completion and an encouragement line.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function L(en, zh) { return (window.PST_I18N && PST_I18N.get && PST_I18N.get() === 'zh') ? zh : en; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function dkey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function weekStartOf(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (x.getDay() + 6) % 7; // Monday = 0
    x.setDate(x.getDate() - day);
    return x;
  }
  function monthsShort() { return ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']; }
  function fmtRange(ws, we) {
    var M = monthsShort();
    var a = M[ws.getMonth()] + ' ' + ws.getDate();
    var b = M[we.getMonth()] + ' ' + we.getDate();
    return a + ' – ' + b;
  }
  function fmtPace(secPer100) {
    if (!(secPer100 > 0)) return '—';
    var m = Math.floor(secPer100 / 60);
    var s = Math.round(secPer100 - m * 60);
    if (s === 60) { m += 1; s = 0; }
    return m + ':' + pad2(s);
  }
  function fmtMin(min) {
    if (!(min > 0)) return '0m';
    var h = Math.floor(min / 60), m = Math.round(min % 60);
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm';
  }
  function evLabel(l) {
    try { if (window.AQH && AQH.evLabel) return AQH.evLabel(l); } catch (e) {}
    return (l.dist || '') + ' ' + (l.stroke || '');
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function computeData() {
    var logs = (window.AQ && AQ.logs) ? (AQ.logs() || []) : [];
    var training = (window.AQH && AQH.getTraining) ? (AQH.getTraining() || []) : [];
    var goal = (window.AQ && AQ.goal) ? (+AQ.goal() || 3000) : 3000;
    var profile = (window.AQ && AQ.profile) ? (AQ.profile() || {}) : {};

    var now = new Date();
    var wsDate = weekStartOf(now);
    var weDate = new Date(wsDate); weDate.setDate(weDate.getDate() + 6);
    var ws = dkey(wsDate), we = dkey(weDate);
    var pwsDate = new Date(wsDate); pwsDate.setDate(pwsDate.getDate() - 7);
    var pweDate = new Date(wsDate); pweDate.setDate(pweDate.getDate() - 1);
    var pws = dkey(pwsDate), pwe = dkey(pweDate);

    var logsW = logs.filter(function (l) { return l && l.date >= ws && l.date <= we; });
    var logsP = logs.filter(function (l) { return l && l.date >= pws && l.date <= pwe; });
    var trainW = training.filter(function (t) { return t && t.date >= ws && t.date <= we; });

    var swimDist = logsW.reduce(function (a, l) { return a + (parseInt(l.dist) || 0); }, 0);
    var trainDist = trainW.reduce(function (a, t) { return a + (parseInt(t.dist) || 0); }, 0);
    var dist = swimDist + trainDist;
    var swimMin = logsW.reduce(function (a, l) { return a + (parseFloat(l.dur) || 0); }, 0);
    var trainMin = trainW.reduce(function (a, t) { return a + (parseFloat(t.dur) || 0); }, 0);
    var minutes = Math.round(swimMin + trainMin);
    var sessions = logsW.length + trainW.length;

    /* PB refresh this week (improved over a previous best) */
    var sorted = logs.slice().sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || '')) || ((a.id || 0) - (b.id || 0));
    });
    var best = {}, newPB = 0, pbLabels = [];
    sorted.forEach(function (l) {
      if (!l || !(l.timeSec > 0) || !l.dist || !l.stroke || !l.course) return;
      var k = l.dist + '|' + l.stroke + '|' + l.course;
      var inWeek = l.date >= ws && l.date <= we;
      if (best[k] == null) { best[k] = l.timeSec; return; }
      if (l.timeSec < best[k] - 1e-9) {
        best[k] = l.timeSec;
        if (inWeek) {
          newPB++;
          var lb = evLabel(l);
          if (pbLabels.indexOf(lb) < 0) pbLabels.push(lb);
        }
      }
    });

    /* pace trend */
    function avgPace(list) {
      var arr = list.filter(function (l) { return l && l.timeSec > 0 && (+l.dist) > 0; });
      if (!arr.length) return null;
      var t = arr.reduce(function (a, l) { return a + l.timeSec; }, 0);
      var d = arr.reduce(function (a, l) { return a + (+l.dist); }, 0);
      return d > 0 ? t / (d / 100) : null;
    }
    var paceW = avgPace(logsW), paceP = avgPace(logsP);
    var pacePct = (paceW && paceP) ? Math.round(((paceP - paceW) / paceP) * 1000) / 10 : null;

    /* training completion against weekly distance goal */
    var completionPct = goal > 0 ? Math.round(dist / goal * 100) : 0;
    var completionDraw = Math.max(0, Math.min(100, completionPct));

    /* encouragement */
    var encourage;
    if (newPB > 0) encourage = L('New personal best! The work is showing.', '刷新个人最好成绩！你的努力正在见效。');
    else if (completionPct >= 100) encourage = L('Weekly goal smashed — keep the momentum!', '本周目标已达成——保持这股势头！');
    else if (sessions === 0) encourage = L('A new week is waiting. One swim starts everything.', '新的一周正在等待，从一次游泳开始吧。');
    else if (pacePct != null && pacePct > 0) encourage = L('Faster than last week — keep chasing it.', '比上周更快了——继续追逐进步。');
    else encourage = L('Consistency beats intensity. See you at the pool.', '坚持比强度更重要，泳池见。');

    var summary;
    if (sessions === 0) summary = L('No sessions logged this week yet. Log a swim or training and your card will update automatically.', '本周还没有记录游泳或训练。记录一次成绩或训练，周报会自动更新。');
    else summary = L('You logged ' + sessions + ' session' + (sessions === 1 ? '' : 's') + ' and ' + dist.toLocaleString() + ' m this week.',
      '本周你记录了 ' + sessions + ' 次训练，共 ' + dist.toLocaleString() + ' 米。');

    return {
      ws: ws, we: we, wsDate: wsDate, weDate: weDate, range: fmtRange(wsDate, weDate),
      name: profile.name || 'Swimmer',
      dist: dist, sessions: sessions, minutes: minutes,
      newPB: newPB, pbLabels: pbLabels,
      paceW: paceW, paceP: paceP, pacePct: pacePct,
      completionPct: completionPct, completionDraw: completionDraw, goal: goal,
      encourage: encourage, summary: summary
    };
  }

  /* ---------------- canvas drawing ---------------- */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function radial(ctx, cx, cy, r, color) {
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  function waveLine(ctx, baseY, amp, phase, color, lw) {
    ctx.beginPath();
    for (var x = 0; x <= 720; x += 8) {
      var y = baseY + Math.sin((x / 720) * Math.PI * 2 * phase + 0.6) * amp;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color; ctx.lineWidth = lw || 3; ctx.stroke();
  }
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    var words = String(text).split(/\s+/);
    var line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + '…';
    }
    lines.forEach(function (ln, idx) { ctx.fillText(ln, x, y + idx * lineH); });
    return lines.length * lineH;
  }
  function setFont(ctx, weight, size, family) {
    ctx.font = weight + ' ' + size + 'px ' + (family || '"Segoe UI", system-ui, Arial, sans-serif');
  }

  function drawCard(canvas, d) {
    if (!canvas) return;
    var W = 720, H = 1280;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#07233f'); g.addColorStop(0.5, '#041222'); g.addColorStop(1, '#020814');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    radial(ctx, 590, 140, 380, 'rgba(34,211,238,.20)');
    radial(ctx, 110, 1010, 360, 'rgba(59,130,246,.16)');
    waveLine(ctx, 1136, 22, 1.4, 'rgba(34,211,238,.16)', 3);
    waveLine(ctx, 1172, 26, 1.8, 'rgba(56,189,248,.12)', 3);
    waveLine(ctx, 1206, 22, 2.2, 'rgba(125,211,252,.09)', 3);

    var x = 56;
    /* brand + week range */
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    setFont(ctx, '800', 17); ctx.fillStyle = 'rgba(103,232,249,.9)';
    ctx.fillText('PRO SWIM TRACKER', x, 88);
    setFont(ctx, '700', 18); ctx.fillStyle = 'rgba(148,163,184,.9)';
    ctx.fillText(d.range, x, 120);

    /* title */
    setFont(ctx, '900', 56); ctx.fillStyle = '#ffffff';
    ctx.fillText('MY SWIM WEEK', x, 196);
    ctx.fillStyle = '#22d3ee'; ctx.fillRect(x, 214, 86, 5);

    /* big distance */
    setFont(ctx, '900', 124); ctx.fillStyle = '#e0feff';
    var distTxt = d.dist.toLocaleString();
    ctx.fillText(distTxt, x, 362);
    var dw = ctx.measureText(distTxt).width;
    setFont(ctx, '800', 36); ctx.fillStyle = '#67e8f9';
    ctx.fillText('m', x + dw + 14, 362);
    setFont(ctx, '700', 20); ctx.fillStyle = 'rgba(148,163,184,.95)';
    ctx.fillText(L('distance this week', '本周游距'), x, 398);

    /* 3 mini stats */
    var stats = [
      { l: L('Sessions', '训练次数'), v: String(d.sessions) },
      { l: L('Training time', '训练时长'), v: fmtMin(d.minutes) },
      { l: L('Weekly goal', '每周目标'), v: d.completionPct + '%' }
    ];
    var bw = 194, bh = 96, gap = 13, by = 438;
    stats.forEach(function (st, i) {
      var bx = x + i * (bw + gap);
      rr(ctx, bx, by, bw, bh, 18);
      ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,.22)'; ctx.lineWidth = 2; ctx.stroke();
      setFont(ctx, '800', 28); ctx.fillStyle = '#f1f5f9';
      ctx.fillText(st.v, bx + 18, by + 46);
      setFont(ctx, '700', 14); ctx.fillStyle = 'rgba(148,163,184,.95)';
      ctx.fillText(st.l, bx + 18, by + 76);
    });

    /* PB banner */
    var py = 566, ph = 104;
    rr(ctx, x, py, 608, ph, 20);
    if (d.newPB > 0) {
      var pg = ctx.createLinearGradient(x, py, x + 608, py + ph);
      pg.addColorStop(0, 'rgba(251,191,36,.22)'); pg.addColorStop(1, 'rgba(245,158,11,.08)');
      ctx.fillStyle = pg; ctx.fill();
      ctx.strokeStyle = 'rgba(251,191,36,.55)'; ctx.lineWidth = 2; ctx.stroke();
      setFont(ctx, '900', 26); ctx.fillStyle = '#fcd34d';
      ctx.fillText('★ ' + L('PB REFRESHED', '刷新个人最好成绩') + ' ★', x + 22, py + 46);
      setFont(ctx, '700', 19); ctx.fillStyle = '#fde68a';
      var pbTxt = d.pbLabels.slice(0, 3).join(' · ') + (d.pbLabels.length > 3 ? ' +' + (d.pbLabels.length - 3) : '');
      wrapText(ctx, pbTxt, x + 22, py + 80, 566, 24, 1);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,.22)'; ctx.lineWidth = 2; ctx.stroke();
      setFont(ctx, '800', 22); ctx.fillStyle = '#cbd5e1';
      ctx.fillText(L('No new PB this week — next one is coming.', '本周暂未刷新 PB——下一个就在路上。'), x + 22, py + 60);
    }

    /* pace trend */
    var qy = 694, qh = 104;
    rr(ctx, x, qy, 608, qh, 20);
    ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,.2)'; ctx.lineWidth = 2; ctx.stroke();
    setFont(ctx, '700', 15); ctx.fillStyle = 'rgba(148,163,184,.95)';
    ctx.fillText(L('PACE / 100M', '配速（每 100 米）'), x + 22, qy + 36);
    setFont(ctx, '900', 34); ctx.fillStyle = '#f1f5f9';
    ctx.fillText(d.paceW ? (fmtPace(d.paceW) + ' /100m') : L('No timed swim', '暂无计时成绩'), x + 22, qy + 80);
    if (d.pacePct != null) {
      var faster = d.pacePct > 0;
      ctx.textAlign = 'right';
      setFont(ctx, '900', 26); ctx.fillStyle = faster ? '#6ee7b7' : (d.pacePct < 0 ? '#fdba74' : '#cbd5e1');
      ctx.fillText((faster ? '▲ ' : (d.pacePct < 0 ? '▼ ' : '')) + Math.abs(d.pacePct) + '%', x + 586, qy + 58);
      setFont(ctx, '700', 14); ctx.fillStyle = 'rgba(148,163,184,.9)';
      ctx.fillText(L('vs last week', '较上周'), x + 586, qy + 80);
      ctx.textAlign = 'left';
    }

    /* completion ring */
    var cy = 878, cx = x + 92, r = 66;
    ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148,163,184,.18)'; ctx.stroke();
    var end = -Math.PI / 2 + Math.PI * 2 * (d.completionDraw / 100);
    if (d.completionDraw > 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, end);
      ctx.strokeStyle = d.completionPct >= 100 ? '#34d399' : '#22d3ee'; ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    setFont(ctx, '900', 34); ctx.fillStyle = '#ffffff';
    ctx.fillText(d.completionPct + '%', cx, cy + 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    setFont(ctx, '900', 24); ctx.fillStyle = '#e2e8f0';
    ctx.fillText(L('Training completion', '训练完成率'), x + 190, cy - 22);
    setFont(ctx, '700', 17); ctx.fillStyle = 'rgba(148,163,184,.95)';
    ctx.fillText(d.dist.toLocaleString() + ' / ' + d.goal.toLocaleString() + ' m', x + 190, cy + 6);
    setFont(ctx, '700', 15); ctx.fillStyle = 'rgba(103,232,249,.9)';
    ctx.fillText(L('Weekly goal progress', '每周距离目标进度'), x + 190, cy + 32);

    /* encouragement */
    var ey = 1004, eh = 130;
    rr(ctx, x, ey, 608, eh, 22);
    var eg = ctx.createLinearGradient(x, ey, x + 608, ey + eh);
    eg.addColorStop(0, 'rgba(34,211,238,.16)'); eg.addColorStop(1, 'rgba(59,130,246,.08)');
    ctx.fillStyle = eg; ctx.fill();
    ctx.strokeStyle = 'rgba(34,211,238,.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#67e8f9'; setFont(ctx, '900', 40);
    ctx.fillText('“', x + 20, ey + 48);
    setFont(ctx, '700', 21); ctx.fillStyle = '#e0f2fe';
    wrapText(ctx, d.encourage, x + 58, ey + 50, 520, 30, 2);

    /* footer */
    setFont(ctx, '800', 16); ctx.fillStyle = 'rgba(148,163,184,.9)';
    ctx.fillText((d.name || 'Swimmer') + ' · ' + L('Week of', '周起始') + ' ' + d.range.split(' – ')[0], x, 1216);
    ctx.textAlign = 'right';
    ctx.fillText('proswimtracker', x + 608, 1216);
    ctx.textAlign = 'left';
  }

  /* ---------------- download / share ---------------- */
  function cardBlob(canvas) {
    return new Promise(function (resolve) {
      if (!canvas) return resolve(null);
      try { canvas.toBlob(function (b) { resolve(b); }, 'image/png'); }
      catch (e) { resolve(null); }
    });
  }
  function toast(msg) { try { if (window.AQEXT && AQEXT.toast) AQEXT.toast(msg); } catch (e) {} }

  async function downloadCard(canvas, d) {
    var blob = await cardBlob(canvas);
    if (!blob) { toast(L('Could not create the image.', '无法生成图片。')); return; }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'swim-week-' + d.ws + '.png';
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
    toast(L('Card downloaded.', '周报卡片已下载。'));
  }

  async function shareCard(canvas, d) {
    var blob = await cardBlob(canvas);
    var text = L('My swim week: ' + d.dist.toLocaleString() + ' m in ' + d.sessions + ' session(s). ' + d.encourage,
      '我的游泳周报：本周 ' + d.sessions + ' 次训练，共 ' + d.dist.toLocaleString() + ' 米。' + d.encourage);
    try {
      if (blob && navigator.canShare) {
        var file = new File([blob], 'swim-week-' + d.ws + '.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: L('My Swim Week', '我的游泳周报'), text: text });
          return;
        }
      }
      if (navigator.share) { await navigator.share({ title: L('My Swim Week', '我的游泳周报'), text: text }); return; }
    } catch (e) { /* user cancelled or unsupported */ }
    /* fallback: copy text and download image */
    try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text); } catch (e) {}
    await downloadCard(canvas, d);
    toast(L('Sharing is not available here — card downloaded and text copied.', '当前环境不支持直接分享——已下载卡片并复制文字。'));
  }

  /* ---------------- UI wiring ---------------- */
  var wired = false;
  function wireButtons() {
    if (wired) return; wired = true;
    var d = computeData();
    var pairs = [
      [$('wc-download'), $('wc-canvas')],
      [$('wc-dash-download'), $('wc-dash-canvas')]
    ];
    pairs.forEach(function (p) {
      if (p[0] && p[1]) p[0].addEventListener('click', function () { downloadCard(p[1], computeData()); });
    });
    var shares = [[$('wc-share'), $('wc-canvas')], [$('wc-dash-share'), $('wc-dash-canvas')]];
    shares.forEach(function (p) {
      if (p[0] && p[1]) p[0].addEventListener('click', function () { shareCard(p[1], computeData()); });
    });
  }

  function statMini(label, val) {
    return '<div class="aq-mini"><div class="aq-mini-l">' + escapeHtml(label) + '</div><div class="aq-mini-v !text-base">' + escapeHtml(val) + '</div></div>';
  }

  function renderDash() {
    var d = computeData();
    var cv = $('wc-dash-canvas');
    if (cv) drawCard(cv, d);
    var sub = $('wc-dash-sub'); if (sub) sub.textContent = d.range;
    var txt = $('wc-dash-text'); if (txt) txt.textContent = d.summary + ' ' + d.encourage;
    wireButtons();
  }

  function show() {
    var d = computeData();
    var cv = $('wc-canvas');
    if (cv) drawCard(cv, d);
    var txt = $('wc-text'); if (txt) txt.textContent = d.summary;
    var stats = $('wc-stats');
    if (stats) {
      stats.innerHTML =
        statMini(L('Distance', '游距'), d.dist.toLocaleString() + ' m') +
        statMini(L('Sessions', '训练次数'), String(d.sessions)) +
        statMini(L('PB refreshed', '刷新 PB'), d.newPB > 0 ? (d.newPB + ' ✓') : '—') +
        statMini(L('Pace vs last week', '配速较上周'), d.pacePct == null ? '—' : ((d.pacePct > 0 ? '+' : '') + d.pacePct + '%')) +
        statMini(L('Training completion', '训练完成率'), d.completionPct + '%') +
        statMini(L('Training time', '训练时长'), fmtMin(d.minutes));
    }
    wireButtons();
  }

  window.WeeklyCard = { show: show, renderDash: renderDash, computeData: computeData };

  function init() {
    renderDash();
    var cv = $('wc-canvas'); if (cv) drawCard(cv, computeData());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
