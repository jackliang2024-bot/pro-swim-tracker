/* ============================================================
   Pro Swim Tracker · Community Weekly Challenge
   A fresh virtual event every week (rotates by ISO week).
   Swimmers submit their best time and climb the leaderboard;
   rankings reset each Monday and the top 3 earn a virtual medal.
   No realtime play — pure leaderboard.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function L(en, zh) { return (window.PST_I18N && PST_I18N.get && PST_I18N.get() === 'zh') ? zh : en; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function dkey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function weekStartOf(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - day);
    return x;
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var EVENTS = [
    { dist: 50, stroke: 'Freestyle', en: '50m Freestyle', zh: '50 米自由泳', base: 31.5 },
    { dist: 100, stroke: 'Breaststroke', en: '100m Breaststroke', zh: '100 米蛙泳', base: 88 },
    { dist: 50, stroke: 'Breaststroke', en: '50m Breaststroke', zh: '50 米蛙泳', base: 40 },
    { dist: 100, stroke: 'Freestyle', en: '100m Freestyle', zh: '100 米自由泳', base: 68 },
    { dist: 50, stroke: 'Backstroke', en: '50m Backstroke', zh: '50 米仰泳', base: 34 },
    { dist: 100, stroke: 'Backstroke', en: '100m Backstroke', zh: '100 米仰泳', base: 75 },
    { dist: 50, stroke: 'Butterfly', en: '50m Butterfly', zh: '50 米蝶泳', base: 33 },
    { dist: 100, stroke: 'Butterfly', en: '100m Butterfly', zh: '100 米蝶泳', base: 72 }
  ];
  var RIVAL_NAMES = ['Nova Lane', 'Reef Runner', 'Tidal Fox', 'Misty Blue', 'Current Kid', 'Aqua Dash', 'Splash Cadet', 'Deep End', 'Wave Rider', 'Lane Shark', 'Pool Panther', 'Ripple Pro'];

  function fmtTime(sec) {
    if (!(sec > 0)) return '—';
    var cs = Math.round(sec * 100), m = Math.floor(cs / 6000), r = (cs - m * 6000) / 100;
    return (m > 0 ? m + ':' + r.toFixed(2).padStart(5, '0') : r.toFixed(2));
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- week / event ---------------- */
  function weekInfo() {
    var now = new Date();
    var ws = weekStartOf(now);
    var REF = new Date(2024, 0, 1); // a Monday
    var days = Math.round((ws - REF) / 864e5);
    var weekNum = Math.floor(days / 7);
    var idx = ((weekNum % EVENTS.length) + EVENTS.length) % EVENTS.length;
    var we = new Date(ws); we.setDate(we.getDate() + 7);
    return { ws: dkey(ws), next: we, weekNum: weekNum, event: EVENTS[idx] };
  }
  function eventLabel(ev) { return L(ev.en, ev.zh); }

  /* ---------------- storage ---------------- */
  function storeKey(ws) { return 'aq_chal_' + ws; }
  function loadSubs(ws) {
    try { var v = JSON.parse(localStorage.getItem(storeKey(ws)) || '[]'); return Array.isArray(v) ? v.filter(function (e) { return e && e.timeSec > 0; }) : []; }
    catch (e) { return []; }
  }
  function saveSubs(ws, list) {
    try { localStorage.setItem(storeKey(ws), JSON.stringify(list)); } catch (e) {}
  }

  /* deterministic weekly pace-setters so the board is never empty */
  function seedRivals(ev, ws) {
    var rnd = mulberry32(hashStr(ws + '|' + ev.dist + '|' + ev.stroke));
    var names = RIVAL_NAMES.slice();
    var out = [];
    var count = 6;
    for (var i = 0; i < count && names.length; i++) {
      var k = Math.floor(rnd() * names.length);
      var nm = names.splice(k, 1)[0];
      var t = ev.base * (0.93 + rnd() * 0.28);
      out.push({ name: nm, timeSec: Math.round(t * 100) / 100, virtual: true });
    }
    return out;
  }

  function buildBoard() {
    var info = weekInfo();
    var ev = info.event;
    var rivals = seedRivals(ev, info.ws);
    var subs = loadSubs(info.ws).map(function (s) { return { name: s.name, timeSec: s.timeSec, mine: true, id: s.id, createdAt: s.createdAt || 0 }; });
    var all = rivals.concat(subs);
    all.sort(function (a, b) { return (a.timeSec - b.timeSec) || ((a.createdAt || 0) - (b.createdAt || 0)); });
    return { info: info, ev: ev, rows: all };
  }

  /* ---------------- board rendering ---------------- */
  function injectCss() {
    if ($('ch-style')) return;
    var st = document.createElement('style');
    st.id = 'ch-style';
    st.textContent =
      '.ch-row{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;border:1px solid rgba(148,163,184,.15);background:rgba(8,13,25,.55)}' +
      '.ch-row.mine{border-color:rgba(34,211,238,.5);background:rgba(34,211,238,.08)}' +
      '.ch-row.top1{border-color:rgba(251,191,36,.55);background:rgba(251,191,36,.08)}' +
      '.ch-row.top2{border-color:rgba(203,213,225,.5);background:rgba(203,213,225,.06)}' +
      '.ch-row.top3{border-color:rgba(251,146,60,.5);background:rgba(251,146,60,.06)}' +
      '.ch-rank{width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;flex:none}' +
      '.ch-rank.r1{background:linear-gradient(135deg,#fcd34d,#f59e0b);color:#3b2600}' +
      '.ch-rank.r2{background:linear-gradient(135deg,#e5e7eb,#94a3b8);color:#1e293b}' +
      '.ch-rank.r3{background:linear-gradient(135deg,#fdba74,#ea580c);color:#2b1200}' +
      '.ch-rank.rn{background:rgba(148,163,184,.16);color:#cbd5e1}' +
      '.ch-name{flex:1;min-width:0;font-weight:700;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.ch-time{font-family:ui-monospace,Consolas,monospace;font-weight:800;color:#67e8f9}' +
      '.ch-medal{font-size:11px;font-weight:800;padding:2px 7px;border-radius:999px;border:1px solid rgba(251,191,36,.4);color:#fcd34d;background:rgba(251,191,36,.1);white-space:nowrap}' +
      '.ch-you{font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;background:rgba(34,211,238,.2);color:#67e8f9;border:1px solid rgba(34,211,238,.4)}';
    document.head.appendChild(st);
  }

  function renderBoard() {
    var info = weekInfo();
    var ev = info.event;
    var evEl = $('ch-event'); if (evEl) evEl.textContent = eventLabel(ev);
    var resetEl = $('ch-reset');
    if (resetEl) {
      var ms = info.next - new Date();
      var h = Math.floor(ms / 3600000), d = Math.floor(h / 24); h = h % 24;
      resetEl.textContent = L('Resets in ' + (d > 0 ? d + 'd ' : '') + h + 'h', '距离刷新 ' + (d > 0 ? d + ' 天 ' : '') + h + ' 小时');
    }
    var board = buildBoard();
    var rows = board.rows;
    var countEl = $('ch-count');
    if (countEl) countEl.textContent = L(rows.length + ' swimmers', rows.length + ' 位泳者');
    var box = $('ch-board'); if (!box) return;

    var medals = ['🥇', '🥈', '🥉'];
    var html = '';
    rows.forEach(function (r, i) {
      var rank = i + 1;
      var cls = 'ch-row' + (rank <= 3 ? ' top' + rank : '') + (r.mine ? ' mine' : '');
      html += '<div class="' + cls + '">' +
        '<span class="ch-rank ' + (rank <= 3 ? 'r' + rank : 'rn') + '">' + rank + '</span>' +
        '<span class="ch-name">' + escapeHtml(r.name) + (r.mine ? ' <span class="ch-you">' + L('You', '我') + '</span>' : '') + '</span>' +
        (rank <= 3 ? '<span class="ch-medal">' + medals[rank - 1] + ' ' + L('Medal', '勋章') + '</span>' : '') +
        '<span class="ch-time">' + fmtTime(r.timeSec) + '</span>' +
        '</div>';
    });
    box.innerHTML = html;
  }

  /* ---------------- submit ---------------- */
  function parseTime(txt) {
    if (window.AQH && AQH.parseTimeText) { try { var v = AQH.parseTimeText(txt); if (v > 0) return v; } catch (e) {} }
    var s = String(txt == null ? '' : txt).trim().replace(/[^0-9:.]/g, '');
    if (!s) return NaN;
    if (s.indexOf(':') >= 0) {
      var p = s.split(':');
      if (p.length !== 2) return NaN;
      var mm = parseInt(p[0], 10), ss = parseFloat(p[1]);
      if (!(mm >= 0) || !(ss >= 0) || ss >= 60) return NaN;
      return Math.round((mm * 60 + ss) * 100) / 100;
    }
    var v = parseFloat(s);
    return (v > 0 && v < 3600) ? Math.round(v * 100) / 100 : NaN;
  }

  function handleSubmit() {
    var info = weekInfo();
    var msg = $('ch-msg');
    var nameEl = $('ch-name'), timeEl = $('ch-time');
    var profile = (window.AQ && AQ.profile) ? (AQ.profile() || {}) : {};
    var name = (nameEl && nameEl.value.trim()) || profile.name || 'Swimmer';
    name = name.slice(0, 24);
    var timeSec = parseTime(timeEl ? timeEl.value : '');
    if (!(timeSec > 0)) {
      if (msg) { msg.style.color = '#fca5a5'; msg.textContent = L('Enter a valid time, e.g. 0:32.50 or 32.50', '请输入有效成绩，例如 0:32.50 或 32.50'); }
      if (timeEl) timeEl.focus();
      return;
    }
    if (msg) msg.textContent = '';
    var subs = loadSubs(info.ws);
    var entry = { id: 's' + Date.now() + Math.random().toString(36).slice(2, 6), name: name, timeSec: timeSec, date: dkey(new Date()), createdAt: Date.now() };
    subs.push(entry);
    saveSubs(info.ws, subs);
    if (nameEl) nameEl.value = name;
    renderBoard();

    var rows = buildBoard().rows;
    var rank = 0;
    for (var i = 0; i < rows.length; i++) { if (rows[i].mine && rows[i].id === entry.id) { rank = i + 1; break; } }
    var medal = rank > 0 && rank <= 3;
    if (msg) {
      msg.style.color = medal ? '#fcd34d' : '#6ee7b7';
      msg.textContent = L(
        medal ? ('Submitted! You are #' + rank + ' and earned a virtual medal! 🏅') : ('Submitted! You are #' + rank + ' on the leaderboard.'),
        medal ? ('提交成功！你目前排名第 ' + rank + ' 名，获得一枚虚拟勋章！🏅') : ('提交成功！你目前在排行榜第 ' + rank + ' 名。')
      );
    }
    try { if (window.AQEXT && AQEXT.toast) AQEXT.toast(medal ? L('Virtual medal earned!', '获得虚拟勋章！') : L('Time submitted', '成绩已提交')); } catch (e) {}
  }

  /* ---------------- show ---------------- */
  var wired = false;
  var lastPrefillWs = '';
  function prefill() {
    var info = weekInfo();
    var profile = (window.AQ && AQ.profile) ? (AQ.profile() || {}) : {};
    var nameEl = $('ch-name');
    if (nameEl && !nameEl.value) nameEl.value = profile.name || '';
    if (lastPrefillWs === info.ws) return;
    lastPrefillWs = info.ws;
    var timeEl = $('ch-time');
    if (!timeEl) return;
    var logs = (window.AQ && AQ.logs) ? (AQ.logs() || []) : [];
    var mine = logs.filter(function (l) { return l && l.dist === info.event.dist && l.stroke === info.event.stroke && l.timeSec > 0; })
      .sort(function (a, b) { return a.timeSec - b.timeSec; });
    if (mine.length && !timeEl.value) timeEl.value = fmtTime(mine[0].timeSec);
  }

  function wire() {
    if (wired) return; wired = true;
    var btn = $('ch-submit'); if (btn) btn.addEventListener('click', handleSubmit);
    var timeEl = $('ch-time');
    if (timeEl) timeEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); handleSubmit(); } });
  }

  function show() {
    injectCss();
    wire();
    prefill();
    renderBoard();
  }

  window.VirtualChallenge = { show: show, submit: handleSubmit, weekInfo: weekInfo };

  function init() {
    injectCss();
    wire();
    // run once so board is ready even before visiting the tab
    if ($('ch-board')) { prefill(); renderBoard(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
