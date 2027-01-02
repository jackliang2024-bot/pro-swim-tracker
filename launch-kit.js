/* AquaTrack public-launch kit: first-visit welcome, isolated Demo Mode, Privacy & Terms, Asset Credits.
   Demo Mode uses the app's built-in 'demo' storage scope (aqua_acct_demo_*) so real Guest/account
   records, PBs, training logs and goals are never mixed with sample data. */
(function () {
  'use strict';

  if (window.AQLaunch) return;

  function isZh() {
    try { return !!(window.PST_I18N && PST_I18N.get() === 'zh'); } catch (e) { return false; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var T = {
    en: {
      privacyLink: 'Privacy & Terms',
      creditsLink: 'Asset Credits',
      demoLink: 'Try Demo Data',
      guideLink: 'Welcome Guide',
      topDemo: 'Try Demo',
      topDemoExit: 'Exit Demo',
      welcomeTitle: 'Welcome to AquaTrack',
      welcomeSub: 'Your swimming hub: PB tracking, a 3D race pool and private on-device motion analysis.',
      wFeat1: '<b>Track your PBs</b> by stroke, distance and pool length (LCM, SCM, SCY), with charts and goals.',
      wFeat2: '<b>Race in 3D</b> against your own PB ghost in an 8-lane natatorium with four strokes.',
      wFeat3: '<b>Analyze technique privately</b>: pose videos are processed in your browser and never uploaded.',
      wTryDemo: 'Try with sample data (recommended)',
      wStartOwn: 'Start with my own records',
      wFoot: 'Sample data lives in a separate Demo space and never touches your real PBs.',
      privacyBtn: 'Privacy & Terms',
      demoBannerTitle: 'DEMO MODE',
      demoBannerText: 'Viewing sample data — your real records & PBs are untouched.',
      demoRace: 'Race demo PB',
      demoReset: 'Reset',
      demoExit: 'Exit demo',
      toastEnter: 'Demo Mode on — sample records are isolated from your real PBs.',
      toastExit: 'Back to your real records. Demo data is kept separately.',
      toastReset: 'Fresh sample data loaded into Demo Mode.',
      signedInTitle: 'Demo Mode uses Guest space',
      signedInBody: 'You are currently signed in to a cloud account. Demo Mode stores sample records in an isolated Guest space so they never sync to your account or mix with your cloud PBs. Switch to Guest to continue?',
      signOutAndDemo: 'Switch to Guest & load demo',
      cancel: 'Cancel',
      close: 'Close',
      gotIt: 'Got it',
      privacyTitle: 'Privacy Policy & Terms of Use',
      privacyUpdated: 'Plain-language summary · Last updated: January 2027',
      pSec1: '1. Data stays in your browser by default',
      pBody1: 'In Guest Mode, your swim times, training logs, goals, settings and avatar are saved only in your browser\'s local storage on this device. We run no advertising pixels, analytics trackers or tracking cookies. Clearing your browser site data erases local records, so please export a JSON backup regularly in Profile & Settings → Backup and restore. You can delete individual swims in Swimming Records or use "Clear all" there.',
      pSec2: '2. Videos never leave your device for pose analysis',
      pBody2: 'AI Motion Analysis runs pose estimation locally in your browser using MediaPipe. Your uploaded video files are not uploaded to our server, and video frames or images are never sent to AI chat APIs. If you choose to enter your own AI provider key (OpenAI, OpenRouter, or a local model endpoint), text prompts and extracted training context are sent to that provider under its own privacy terms and at your own API cost. Keys you type are stored only in your browser\'s localStorage.',
      pSec3: '3. Optional third-party connections',
      pBody3: '<ul><li><b>Cloud accounts & public leaderboard (Supabase)</b>: Only if you create an account and sign in are your swim logs and settings synced to Supabase. Your nickname and best times appear on the Public Leaderboard only if you explicitly turn sharing on. You can delete your cloud data from the Account panel.</li><li><b>Static libraries & models (CDNs)</b>: Tailwind, Chart.js, Lucide and Supabase JS load from jsDelivr/Tailwind CDN; fonts load from Google Fonts; MediaPipe pose model files load from Google Cloud Storage.</li><li><b>Nearby pool lookup (OpenStreetMap)</b>: If you use the offline coach\'s nearby pool/shop tool, approximate coordinates (5 km radius query) are sent to the OpenStreetMap Overpass API. Map data © OpenStreetMap contributors (ODbL).</li></ul>',
      pSec4: '4. Health, training & results disclaimer',
      pBody4: 'AquaTrack is a training reference and visualization tool, not a medical device, certified coach or official timing system. AI suggestions, dryland routines and training plans are for general informational purposes only — always warm up, progress gradually, and consult a qualified coach or medical professional for injuries or health conditions. Logged times and rankings are self-reported and unverified. Time standards are estimates for guidance only; this project is not affiliated with or endorsed by USA Swimming or Swimcloud. Race Simulator outcomes are virtual simulations and do not count as official swim times.',
      pSec5: '5. Your control',
      pBody5: 'You can use Guest Mode without an account, export or import backups anytime, sign out or delete your cloud data, and remove Demo Mode data with one click. By using AquaTrack you accept these terms.',
      creditsTitle: 'Asset Credits & Open-Source Notices',
      creditsIntro: 'AquaTrack combines open-source libraries and freely licensed 3D assets. Full notices ship in CREDITS.md in the repository.',
      cPoolTitle: 'Natatorium 3D Model ("Azure Swimming Pool Pripyat")',
      cPoolBody: 'Author: <b>Ya</b> · License: <b>Creative Commons Attribution 4.0 International (CC BY 4.0)</b>. Changes made: model materials, lighting and placement adapted and integrated into the AquaTrack 3D Race Simulator and venue engine.',
      cPoolAuthor: 'Author profile (sketchfab.com/Yarik16)',
      cPoolSource: 'Original model (Sketchfab)',
      cPoolLicense: 'CC BY 4.0 license text',
      cSwimTitle: 'Swimmer Character Mesh (swimmer.glb)',
      cSwimBody: 'AI-generated 3D swimmer base mesh (model metadata generator: "3d_generator"), obtained under free/open usage terms and adapted with custom articulated rigging and procedural stroke animation in AquaTrack. Underlying animation and rigging code are original to AquaTrack.',
      cWaterTitle: 'Poolside Water Heightfield & Shaders',
      cWaterBody: 'Wave heightfield solver, ripples.wasm and wave.png adapted from Poolside Club (upstream author: mike007jd) with the author\'s permission as recorded in the project\'s SOURCE_NOTICE.txt file.',
      cThreeTitle: 'Three.js & Rendering Libraries',
      cThreeBody: 'Three.js (MIT License) and its GLTFLoader, OrbitControls and BufferGeometryUtils addons.',
      openCreditLink: 'Open link',
      okBtn: 'Done',
      loadingSwitch: 'Switching…'
    },
    zh: {
      privacyLink: '隐私与使用条款',
      creditsLink: '素材署名与许可',
      demoLink: '体验演示数据',
      guideLink: '新手引导',
      topDemo: '演示数据',
      topDemoExit: '退出演示',
      welcomeTitle: '欢迎使用 AquaTrack',
      welcomeSub: '你的游泳数据与训练中心：PB 追踪、3D 比赛泳池与保护隐私的本地动作分析。',
      wFeat1: '<b>管理 PB 成绩</b>：按泳姿、距离与池型（长池 / 短池 / 码池）记录成绩，自动生成图表与目标进度。',
      wFeat2: '<b>3D 比赛模拟器</b>：8 道游泳馆，四种泳姿，和自己的 PB 影子对手同场比拼。',
      wFeat3: '<b>隐私优先的 AI 动作分析</b>：视频只在你自己的浏览器本地分析，绝不上传服务器。',
      wTryDemo: '一键载入示例数据体验（推荐）',
      wStartOwn: '从零开始录入我的真实成绩',
      wFoot: '演示数据存放在完全独立的 Demo 空间，绝不会碰你的真实 PB。',
      privacyBtn: '隐私与使用条款',
      demoBannerTitle: '演示模式',
      demoBannerText: '当前展示示例数据——你的真实记录与 PB 完全不受影响。',
      demoRace: '去模拟器挑战演示 PB',
      demoReset: '重置演示',
      demoExit: '退出演示',
      toastEnter: '已进入演示模式：示例数据与你的真实 PB 完全隔离。',
      toastExit: '已切回你的真实记录，演示数据已独立保留。',
      toastReset: '已重新载入全新的示例数据。',
      signedInTitle: '演示模式在本地访客空间运行',
      signedInBody: '你当前已登录云端账号。演示模式会把示例数据放在独立的本地访客空间里，绝不会同步到你的账号或混入云端 PB。要切换到访客空间并载入演示数据吗？',
      signOutAndDemo: '切换访客并载入演示',
      cancel: '取消',
      close: '关闭',
      gotIt: '知道了',
      privacyTitle: '隐私政策与使用条款',
      privacyUpdated: '通俗版说明 · 更新日期：2027 年 1 月',
      pSec1: '1. 数据默认只存在你的浏览器里',
      pBody1: '在访客模式下，你的游泳成绩、训练日志、目标、设置和头像只保存在当前设备浏览器的本地存储（localStorage）中。本站不投放广告追踪像素、不使用第三方分析追踪 Cookie。清除浏览器站点数据会删除本地记录，因此建议定期在「个人与设置 → 备份与恢复」导出 JSON 备份。你也可以在「游泳记录」中删除单条成绩或使用「Clear all / 全部清除」。',
      pSec2: '2. 姿态分析视频绝不离开你的设备',
      pBody2: 'AI 动作分析通过 MediaPipe 在你的浏览器本地完成姿态估计：上传的视频文件不会上传到我们的服务器，视频帧或图片也绝不会发给 AI 对话接口。只有当你主动填入自己的大模型 API Key（OpenAI、OpenRouter 或本地模型接口）时，文字提示词与训练摘要才会发送给对应服务商（受其隐私条款约束，API 费用由你自己的账号承担）。你填写的 Key 只保存在你自己浏览器的 localStorage 中。',
      pSec3: '3. 可选的第三方服务连接',
      pBody3: '<ul><li><b>云端账号与公共排行榜（Supabase）</b>：只有当你主动注册并登录账号时，游泳记录与设置才会同步到 Supabase。只有当你明确开启公开开关时，你的昵称与各项目最好成绩才会出现在公共排行榜上。你可以随时在账号面板删除自己的云端数据。</li><li><b>静态库与模型（公共 CDN）</b>：页面会从 jsDelivr / Tailwind CDN 加载 Tailwind、Chart.js、Lucide 等脚本，从 Google Fonts 加载字体，并从 Google Cloud Storage 下载 MediaPipe 模型文件。</li><li><b>附近泳池查询（OpenStreetMap）</b>：如果你使用 AI 离线教练的附近泳池/泳具店查询功能，查询的大致坐标（5 公里半径）会发送给 OpenStreetMap Overpass API。地图数据 © OpenStreetMap contributors（ODbL）。</li></ul>',
      pSec4: '4. 健康、训练与成绩免责声明',
      pBody4: 'AquaTrack 是训练参考与数据可视化工具，不是医疗器械、持证教练或官方计时系统。AI 建议、陆上动作与训练计划仅供一般参考——请务必热身、循序渐进，如有伤病或健康问题请咨询专业教练或医生。录入成绩与排名均为用户自行填写、未经官方核验；成绩标准仅为估算参考。本站与 USA Swimming（美国游泳协会）或 Swimcloud 均无隶属或官方背书关系。比赛模拟器成绩属于虚拟模拟结果，不计入正式比赛成绩。',
      pSec5: '5. 你对数据的控制权',
      pBody5: '你可以不注册账号、直接以访客身份使用全部核心功能，随时导出或导入备份，退出登录或删除云端数据，也可以一键清除演示数据。使用 AquaTrack 即表示你理解并接受以上条款。',
      creditsTitle: '素材署名与开源许可说明',
      creditsIntro: 'AquaTrack 使用了开源库与允许免费使用的 3D 素材。完整声明见仓库根目录的 CREDITS.md。',
      cPoolTitle: '游泳馆 3D 模型（Azure Swimming Pool Pripyat）',
      cPoolBody: '作者：<b>Ya</b> · 许可协议：<b>知识共享署名 4.0 国际版（CC BY 4.0）</b>。所作修改：模型材质、灯光与摆放位置经过调整，并集成到 AquaTrack 3D 比赛模拟器场馆引擎中。',
      cPoolAuthor: '作者主页（sketchfab.com/Yarik16）',
      cPoolSource: '模型原始出处（Sketchfab）',
      cPoolLicense: 'CC BY 4.0 许可全文',
      cSwimTitle: '泳者角色网格（swimmer.glb）',
      cSwimBody: '由 AI 3D 生成器生成的泳者基础网格（模型元数据生成器标识："3d_generator"），按免费/开放使用来源获取，并在 AquaTrack 中重新做了关节绑定与程序化泳姿动画。绑定与动画代码为 AquaTrack 原创。',
      cWaterTitle: '水体高度场与水面着色器（Poolside Club）',
      cWaterBody: '波浪高度场求解器、ripples.wasm 与 wave.png 改编来自 Poolside Club（原作者 mike007jd），按项目内 SOURCE_NOTICE.txt 文件所记录的作者许可集成使用。',
      cThreeTitle: 'Three.js 渲染引擎',
      cThreeBody: 'Three.js（MIT 许可证）及其 GLTFLoader、OrbitControls、BufferGeometryUtils 扩展模块。',
      openCreditLink: '打开链接',
      okBtn: '关闭',
      loadingSwitch: '正在切换…'
    }
  };
  function t() { return T[isZh() ? 'zh' : 'en']; }

  function injectStyles() {
    if (document.getElementById('aqk-styles')) return;
    var st = document.createElement('style');
    st.id = 'aqk-styles';
    st.textContent = [
      '.aqk-foot-row{margin-top:8px;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 18px}',
      '.aqk-link{background:none;border:0;padding:2px 0;color:#67e8f9;font:inherit;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(103,232,249,.35)}',
      '.aqk-link:hover{color:#fff;text-decoration-color:#fff}',
      '.aqk-top-demo{height:36px;padding:0 12px;border-radius:11px;border:1px solid rgba(34,211,238,.45);background:rgba(8,51,68,.55);color:#67e8f9;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;gap:5px;cursor:pointer;flex:none;font-family:inherit;white-space:nowrap;margin-right:4px}',
      '.aqk-top-demo:hover{border-color:#22d3ee;color:#ecfeff;background:rgba(8,51,68,.85)}',
      '.aqk-top-demo.is-on{background:linear-gradient(135deg,#0891b2,#06b6d4);color:#04121f;border-color:#67e8f9}',
      '@media(max-width:1023px){.aqk-top-demo{display:none !important}}',
      '.aqk-overlay{position:fixed;inset:0;z-index:12000;background:rgba(2,8,20,.72);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:"Manrope","Segoe UI",system-ui,sans-serif}',
      '.aqk-overlay[hidden]{display:none !important}',
      '.aqk-card{width:100%;max-width:620px;max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(165deg,rgba(13,28,52,.98),rgba(6,14,28,.98));border:1px solid rgba(56,189,248,.32);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 40px rgba(34,211,238,.08);overflow:hidden;color:#e2e8f0}',
      '.aqk-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:20px 22px 14px;border-bottom:1px solid rgba(148,163,184,.14)}',
      '.aqk-title{margin:0;font-size:20px;font-weight:800;color:#fff;letter-spacing:-.01em}',
      '.aqk-sub{margin:5px 0 0;font-size:12.5px;color:#94a3b8;line-height:1.5}',
      '.aqk-x{flex:none;width:32px;height:32px;border-radius:10px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.6);color:#cbd5e1;font-size:18px;cursor:pointer;line-height:1}',
      '.aqk-x:hover{color:#fff;border-color:#38bdf8}',
      '.aqk-body{padding:18px 22px;overflow-y:auto;font-size:13.5px;line-height:1.65;color:#cbd5e1}',
      '.aqk-body p{margin:0 0 12px}',
      '.aqk-body h4{margin:16px 0 6px;font-size:14px;font-weight:800;color:#7dd3fc}',
      '.aqk-body h4:first-child{margin-top:0}',
      '.aqk-body ul{margin:6px 0 12px;padding-left:20px}',
      '.aqk-body li{margin-bottom:7px}',
      '.aqk-body a{color:#67e8f9;text-decoration:underline;text-underline-offset:2px}',
      '.aqk-feats{display:flex;flex-direction:column;gap:11px;margin:6px 0 16px}',
      '.aqk-feat{display:flex;gap:11px;align-items:flex-start;background:rgba(15,34,62,.65);border:1px solid rgba(56,189,248,.16);border-radius:13px;padding:11px 13px}',
      '.aqk-fico{flex:none;width:28px;height:28px;border-radius:9px;background:rgba(6,182,212,.16);color:#22d3ee;display:grid;place-items:center;font-size:15px;font-weight:900}',
      '.aqk-foot-note{margin-top:12px;font-size:12px;color:#94a3b8;background:rgba(34,211,238,.06);border:1px solid rgba(34,211,238,.16);border-radius:10px;padding:9px 11px}',
      '.aqk-actions{display:flex;flex-wrap:wrap;gap:10px;padding:14px 22px 18px;border-top:1px solid rgba(148,163,184,.14);background:rgba(4,11,24,.45)}',
      '.aqk-btn{border-radius:11px;padding:10px 16px;font-size:13px;font-weight:800;cursor:pointer;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.75);color:#e2e8f0;font-family:inherit}',
      '.aqk-btn:hover{border-color:#38bdf8;color:#fff}',
      '.aqk-btn-pri{background:linear-gradient(135deg,#0284c7,#06b6d4);border-color:#67e8f9;color:#fff;box-shadow:0 8px 24px rgba(6,182,212,.25)}',
      '.aqk-btn-pri:hover{filter:brightness(1.08);color:#fff}',
      '.aqk-btn-ghost{background:transparent;border-color:transparent;color:#67e8f9}',
      '.aqk-credits-links{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:8px}',
      '.aqk-credits-links a{font-size:12px;font-weight:700}',
      '.aqk-banner{position:fixed;left:16px;bottom:18px;z-index:9000;max-width:calc(100vw - 32px);display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;background:rgba(6,24,42,.94);border:1px solid rgba(251,191,36,.55);box-shadow:0 12px 32px rgba(0,0,0,.45);backdrop-filter:blur(10px);font-family:"Manrope","Segoe UI",system-ui,sans-serif;color:#fef3c7;font-size:11.5px;line-height:1.35}',
      '.aqk-banner[hidden]{display:none !important}',
      '.aqk-badge{background:rgba(251,191,36,.2);color:#fbbf24;border:1px solid rgba(251,191,36,.45);border-radius:6px;padding:2px 6px;font-weight:900;font-size:10px;letter-spacing:.06em;white-space:nowrap}',
      '.aqk-banner-txt{min-width:0;flex:1}',
      '.aqk-banner-btns{display:flex;align-items:center;gap:5px;flex:none}',
      '.aqk-bbtn{border:1px solid rgba(251,191,36,.4);background:rgba(40,26,4,.65);color:#fde68a;border-radius:8px;padding:5px 8px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:inherit}',
      '.aqk-bbtn:hover{background:rgba(251,191,36,.2);color:#fff}',
      '.aqk-bbtn-exit{background:linear-gradient(135deg,#0284c7,#06b6d4);border-color:#67e8f9;color:#fff}',
      '@media(max-width:767px){.aqk-banner{left:10px;right:10px;bottom:80px;max-width:none;padding:7px 9px;gap:7px;font-size:10.5px}.aqk-bbtn{padding:4px 7px;font-size:10px}.aqk-bbtn-reset{display:none}}',
      '@media(max-width:400px){.aqk-banner-txt span.aqk-hide-xs{display:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  // ---- Modal management ----
  var currentModal = '';   // '', 'welcome', 'privacy', 'credits', 'signin'

  function overlayEl() {
    var el = document.getElementById('aqk-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aqk-overlay';
      el.className = 'aqk-overlay';
      el.setAttribute('data-aq-launch', '1');
      el.hidden = true;
      document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        if (e.target === el) closeModal();
      });
    }
    return el;
  }

  function shellHTML(kind, title, sub, bodyHTML, footHTML, actionsHTML) {
    return '<div class="aqk-card" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="aqk-head"><div><h3 class="aqk-title">' + title + '</h3>' + (sub ? '<p class="aqk-sub">' + sub + '</p>' : '') + '</div>' +
      '<button type="button" class="aqk-x" data-aqk-close="1" aria-label="' + esc(t().close) + '">×</button></div>' +
      '<div class="aqk-body">' + bodyHTML + '</div>' +
      (actionsHTML ? '<div class="aqk-actions">' + actionsHTML + '</div>' : '') +
      '</div>';
  }

  function openModal(kind) {
    currentModal = kind;
    var tr = t(), el = overlayEl(), html = '';
    if (kind === 'welcome') {
      html = shellHTML('welcome', tr.welcomeTitle, tr.welcomeSub,
        '<div class="aqk-feats">' +
        '<div class="aqk-feat"><div class="aqk-fico">≈</div><div>' + tr.wFeat1 + '</div></div>' +
        '<div class="aqk-feat"><div class="aqk-fico">3D</div><div>' + tr.wFeat2 + '</div></div>' +
        '<div class="aqk-feat"><div class="aqk-fico">AI</div><div>' + tr.wFeat3 + '</div></div>' +
        '</div><div class="aqk-foot-note">' + tr.wFoot + '</div>',
        '',
        '<button type="button" class="aqk-btn aqk-btn-pri" data-aqk-act="demo">' + tr.wTryDemo + '</button>' +
        '<button type="button" class="aqk-btn" data-aqk-act="own">' + tr.wStartOwn + '</button>' +
        '<button type="button" class="aqk-btn aqk-btn-ghost" data-aqk-act="privacy">' + tr.privacyBtn + '</button>');
    } else if (kind === 'privacy') {
      html = shellHTML('privacy', tr.privacyTitle, esc(tr.privacyUpdated),
        '<h4>' + tr.pSec1 + '</h4><p>' + tr.pBody1 + '</p>' +
        '<h4>' + tr.pSec2 + '</h4><p>' + tr.pBody2 + '</p>' +
        '<h4>' + tr.pSec3 + '</h4>' + tr.pBody3 +
        '<h4>' + tr.pSec4 + '</h4><p>' + tr.pBody4 + '</p>' +
        '<h4>' + tr.pSec5 + '</h4><p>' + tr.pBody5 + '</p>',
        '',
        '<button type="button" class="aqk-btn aqk-btn-pri" data-aqk-close="1">' + tr.okBtn + '</button>');
    } else if (kind === 'credits') {
      html = shellHTML('credits', tr.creditsTitle, esc(tr.creditsIntro),
        '<h4>' + tr.cPoolTitle + '</h4><p>' + tr.cPoolBody + '</p>' +
        '<div class="aqk-credits-links">' +
        '<a href="https://sketchfab.com/Yarik16" target="_blank" rel="noopener noreferrer">' + esc(tr.cPoolAuthor) + ' ↗</a>' +
        '<a href="https://sketchfab.com/3d-models/azure-swimming-pool-pripyat-0ff412bf322b4e1db0c97a4ebae17e62" target="_blank" rel="noopener noreferrer">' + esc(tr.cPoolSource) + ' ↗</a>' +
        '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">' + esc(tr.cPoolLicense) + ' ↗</a>' +
        '</div>' +
        '<h4>' + tr.cSwimTitle + '</h4><p>' + tr.cSwimBody + '</p>' +
        '<h4>' + tr.cWaterTitle + '</h4><p>' + tr.cWaterBody + '</p><div class="aqk-credits-links"><a href="https://github.com/mike007jd/poolside-club" target="_blank" rel="noopener noreferrer">github.com/mike007jd/poolside-club ↗</a></div>' +
        '<h4>' + tr.cThreeTitle + '</h4><p>' + tr.cThreeBody + '</p><div class="aqk-credits-links"><a href="https://threejs.org/" target="_blank" rel="noopener noreferrer">threejs.org ↗</a></div>',
        '',
        '<button type="button" class="aqk-btn aqk-btn-pri" data-aqk-close="1">' + tr.okBtn + '</button>');
    } else if (kind === 'signin') {
      html = shellHTML('signin', tr.signedInTitle, '',
        '<p>' + tr.signedInBody + '</p>', '',
        '<button type="button" class="aqk-btn aqk-btn-pri" data-aqk-act="signout-demo" id="aqk-signout-demo">' + tr.signOutAndDemo + '</button>' +
        '<button type="button" class="aqk-btn" data-aqk-close="1">' + tr.cancel + '</button>');
    }
    el.innerHTML = html;
    el.hidden = false;
    el.querySelectorAll('[data-aqk-close]').forEach(function (b) {
      b.addEventListener('click', closeModal);
    });
    el.querySelectorAll('[data-aqk-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-aqk-act');
        if (act === 'demo') { markSeen(); enterDemo(); }
        else if (act === 'own') { markSeen(); closeModal(); if (window.switchTab) window.switchTab('tracker'); }
        else if (act === 'privacy') openModal('privacy');
        else if (act === 'signout-demo') {
          b.disabled = true; b.textContent = tr.loadingSwitch;
          switchToGuestThenDemo();
        }
      });
    });
    var pri = el.querySelector('.aqk-btn-pri');
    if (pri) { try { pri.focus(); } catch (e) {} }
  }

  function closeModal() {
    currentModal = '';
    var el = document.getElementById('aqk-overlay');
    if (el) el.hidden = true;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && currentModal) closeModal();
  });

  // ---- Demo Mode (isolated 'demo' storage scope) ----
  function inDemo() {
    try { return !!(window.AQ && AQ.getScope() === 'demo'); } catch (e) { return false; }
  }

  function dateOffsetKey(daysAgo) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function fmtTime(sec) {
    if (typeof window.formatTime === 'function') return window.formatTime(sec);
    var m = Math.floor(sec / 60), s = (sec - m * 60).toFixed(2);
    return m ? m + ':' + ('0' + s).slice(-5) : (+s).toFixed(2);
  }
  function tierOf(d, stroke, sec, course) {
    try { if (typeof window.getUSATier === 'function') return window.getUSATier(d, stroke, sec, course); } catch (e) {}
    return 'N/A';
  }

  function buildSeed() {
    var profile = { name: 'Alex Rivera', gender: 'Male', ageGroup: '15-16', avatar: '' };
    // [daysAgo, dist, stroke, course, timeSec, wtype, notes] — chronological PB progression
    var rows = [
      [40, '100', 'Freestyle', 'LCM', 61.20, 'Time Trial', 'Baseline time trial'],
      [39, '50', 'Freestyle', 'LCM', 28.40, 'Training', 'Sprint sets'],
      [37, '100', 'Backstroke', 'LCM', 69.80, 'Training', 'Backstroke pace work'],
      [35, '50', 'Butterfly', 'LCM', 31.90, 'Training', 'Fly drill and speed'],
      [33, '100', 'Freestyle', 'LCM', 60.45, 'Time Trial', 'Monthly time trial'],
      [31, '50', 'Freestyle', 'LCM', 28.05, 'Time Trial', '50s off the blocks'],
      [29, '200', 'Freestyle', 'LCM', 138.40, 'Endurance', 'Paced 200s'],
      [27, '100', 'Backstroke', 'LCM', 68.60, 'Training', 'Stroke rate focus'],
      [26, '50', 'Breaststroke', 'LCM', 37.80, 'Training', 'Pullout technique'],
      [24, '50', 'Butterfly', 'LCM', 31.20, 'Time Trial', 'Max speed 50'],
      [22, '100', 'Freestyle', 'LCM', 59.80, 'Time Trial', 'Negative split'],
      [20, '50', 'Freestyle', 'LCM', 27.80, 'Time Trial', 'Breakout work'],
      [19, '100', 'Freestyle', 'SCM', 53.90, 'Time Trial', 'Short course check'],
      [17, '200', 'Freestyle', 'LCM', 134.20, 'Time Trial', 'Even pacing'],
      [15, '100', 'Backstroke', 'LCM', 67.95, 'Time Trial', 'Underwater kick sets'],
      [13, '50', 'Breaststroke', 'LCM', 36.90, 'Training', 'Tempo 50s'],
      [12, '100', 'Freestyle', 'LCM', 59.10, 'Training', 'Broken 100s fast'],
      [10, '50', 'Butterfly', 'LCM', 30.85, 'Training', 'Turn speed'],
      [9, '100', 'Backstroke', 'LCM', 66.80, 'Time Trial', 'Backstroke PB'],
      [8, '100', 'Freestyle', 'SCM', 52.60, 'Time Trial', 'Short course PB'],
      [7, '200', 'Freestyle', 'LCM', 130.50, 'Time Trial', 'Strong finish'],
      [5, '50', 'Breaststroke', 'LCM', 36.20, 'Time Trial', 'Breaststroke PB'],
      [4, '50', 'Freestyle', 'LCM', 27.52, 'Training', 'Fast 25s descent'],
      [3, '50', 'Butterfly', 'LCM', 30.42, 'Time Trial', 'Fly PB'],
      [2, '50', 'Freestyle', 'LCM', 27.31, 'Time Trial', 'Sharpening 50 PB'],
      [1, '100', 'Freestyle', 'LCM', 57.64, 'Time Trial', '100 free PB']
    ];
    var baseId = Date.now() - 100000;
    var logs = rows.map(function (r, i) {
      var sec = r[4];
      return {
        id: baseId + i,
        uid: 'demo-log-' + (i + 1),
        dist: r[1],
        stroke: r[2],
        course: r[3],
        date: dateOffsetKey(r[0]),
        notes: r[6],
        timeSec: sec,
        timeFormatted: fmtTime(sec),
        tier: tierOf(r[1], r[2], sec, r[3]),
        swimmerName: profile.name,
        wtype: r[5]
      };
    });
    logs.sort(function (a, b) { return a.date === b.date ? b.id - a.id : (a.date < b.date ? 1 : -1); });

    var trPlan = [
      [26, 3600, 'Freestyle', 'Aerobic base', 80, 'Easy', 'Long swim + technique'],
      [24, 3800, 'Freestyle', 'Threshold', 85, 'Moderate', '10x200 descend'],
      [22, 2900, 'Butterfly', 'Sprint', 65, 'Hard', 'Fly 50s + core'],
      [20, 3400, 'Backstroke', 'Technique', 75, 'Moderate', 'Back turns & kick'],
      [18, 4100, 'Freestyle', 'Endurance', 90, 'Easy', 'Aerobic pyramid'],
      [16, 3600, 'Breaststroke', 'Technique', 80, 'Moderate', 'Pullouts & tempo'],
      [13, 3900, 'Freestyle', 'Threshold', 85, 'Hard', 'Broken 400s'],
      [11, 3300, 'Backstroke', 'Speed', 70, 'Moderate', 'Underwater dolphin kick'],
      [9, 4200, 'Freestyle', 'Aerobic', 95, 'Moderate', 'Distance swim'],
      [7, 3500, 'Freestyle', 'Pacing', 80, 'Moderate', 'Negative split sets'],
      [5, 3100, 'Breaststroke', 'Speed', 65, 'Moderate', 'Stroke rate 50s'],
      [3, 4000, 'Freestyle', 'Race pace', 90, 'Hard', 'Race pace 100s'],
      [1, 2800, 'Mixed', 'Recovery', 60, 'Easy', 'Pre-meet shakeout']
    ];
    // Map intensity labels to values allowed by the training module (falls back to Moderate)
    var allowedInts = ['Easy', 'Moderate', 'Hard'];
    try {
      var htmlDoc = document.getElementById('tr-int');
      if (!htmlDoc) {
        var sel = Array.from(document.querySelectorAll('select')).find(function (s) {
          return s.options && s.options.length && Array.from(s.options).some(function (o) { return o.value === 'Moderate'; });
        });
        if (sel) allowedInts = Array.from(sel.options).map(function (o) { return o.value; });
      }
    } catch (e) {}
    function mapInt(v) {
      if (allowedInts.indexOf(v) >= 0) return v;
      if (v === 'Easy' && allowedInts.indexOf('Low') >= 0) return 'Low';
      if (v === 'Hard' && allowedInts.indexOf('High') >= 0) return 'High';
      return allowedInts.indexOf('Moderate') >= 0 ? 'Moderate' : (allowedInts[0] || 'Moderate');
    }
    var training = trPlan.map(function (r, i) {
      return {
        id: baseId + 500 + i,
        date: dateOffsetKey(r[0]),
        dist: r[1],
        stroke: r[2],
        event: r[3],
        dur: r[4],
        intensity: mapInt(r[5]),
        notes: r[6]
      };
    }).sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });

    // Weekly goal (~78% progress against last 7 days' volume + race meters)
    var weekCut = dateOffsetKey(6);
    var weekMeters = 0;
    logs.forEach(function (l) { if (l.date >= weekCut) weekMeters += (+l.dist || 0) * 10; }); // conservative estimate below
    var actualWeek = 0;
    logs.forEach(function (l) { if (l.date >= weekCut) actualWeek += 800; });
    training.forEach(function (tr) { if (tr.date >= weekCut) actualWeek += tr.dist; });
    var goal = Math.max(10000, Math.round((actualWeek / 0.78) / 500) * 500);

    var store = window.AQ.store;
    store.set('profile', 'demo', profile);
    store.set('logs', 'demo', logs);
    store.set('training', 'demo', training);
    store.set('goal', 'demo', goal);
    store.set('targets', 'demo', { t50: 27.0, t100: 56.8, monthDays: 16 });
    return { logs: logs.length, training: training.length };
  }

  function ensureDemoSeeded(force) {
    var existing = window.AQ.store.get('logs', 'demo', []);
    if (force || !Array.isArray(existing) || !existing.length) return buildSeed();
    return null;
  }

  function toast(msg) {
    try {
      if (typeof window.aqToast === 'function') { window.aqToast(msg); return; }
    } catch (e) {}
  }

  function switchToGuestThenDemo() {
    try {
      if (window.Cloud && Cloud.signOut) {
        Promise.resolve(Cloud.signOut()).catch(function () {}).then(function () {
          var tries = 0;
          var timer = setInterval(function () {
            tries++;
            var scope = 'guest';
            try { scope = window.AQ.getScope(); } catch (e) {}
            if (scope === 'guest' || tries > 30) {
              clearInterval(timer);
              finishEnterDemo();
            }
          }, 100);
        });
      } else {
        window.AQ.setScope('guest');
        finishEnterDemo();
      }
    } catch (e) {
      finishEnterDemo();
    }
  }

  function enterDemo() {
    markSeen();
    var scope = 'guest';
    try { scope = window.AQ.getScope(); } catch (e) { return; }
    if (scope !== 'guest') {
      openModal('signin');
      return;
    }
    finishEnterDemo();
  }

  function finishEnterDemo() {
    ensureDemoSeeded(false);
    try { window.AQ.setScope('demo'); } catch (e) { console.warn('demo scope switch failed', e); }
    closeModal();
    if (window.switchTab) window.switchTab('dash');
    syncDemoUI();
    toast(t().toastEnter);
  }

  function exitDemo() {
    try { window.AQ.setScope('guest'); } catch (e) {}
    if (window.switchTab) window.switchTab('dash');
    syncDemoUI();
    toast(t().toastExit);
  }

  function resetDemo() {
    if (!inDemo()) return;
    buildSeed();
    try { window.AQ.setScope('demo'); } catch (e) {}
    syncDemoUI();
    toast(t().toastReset);
  }

  function markSeen() {
    try { localStorage.setItem('aq_welcome_seen_v1', '1'); } catch (e) {}
  }

  // ---- Persistent UI: footer links, top button, demo banner ----
  var lastBannerState = '';
  function buildPersistentUI() {
    injectStyles();
    var foot = document.querySelector('footer.aq-foot');
    if (foot && !document.getElementById('aqk-foot-row')) {
      var row = document.createElement('div');
      row.id = 'aqk-foot-row';
      row.className = 'aqk-foot-row';
      foot.appendChild(row);
    }
    var langBtn = document.getElementById('aq-lang-btn');
    if (langBtn && !document.getElementById('aqk-top-demo')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.id = 'aqk-top-demo';
      b.className = 'aqk-top-demo';
      b.addEventListener('click', function () {
        if (inDemo()) exitDemo(); else enterDemo();
      });
      langBtn.parentNode.insertBefore(b, langBtn);
    }
    var banner = document.getElementById('aqk-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'aqk-banner';
      banner.className = 'aqk-banner';
      banner.setAttribute('data-aq-launch', '1');
      banner.hidden = true;
      document.body.appendChild(banner);
    }
    lastBannerState = '';   // force refresh text
    renderPersistentText();
  }

  function renderPersistentText() {
    var tr = t(), demo = inDemo();
    var row = document.getElementById('aqk-foot-row');
    if (row) {
      row.innerHTML =
        '<button type="button" class="aqk-link" data-aqk-nav="privacy">' + tr.privacyLink + '</button>' +
        '<button type="button" class="aqk-link" data-aqk-nav="credits">' + tr.creditsLink + '</button>' +
        '<button type="button" class="aqk-link" data-aqk-nav="demo">' + (demo ? tr.demoExit : tr.demoLink) + '</button>' +
        '<button type="button" class="aqk-link" data-aqk-nav="welcome">' + tr.guideLink + '</button>';
      row.querySelectorAll('[data-aqk-nav]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-aqk-nav');
          if (k === 'privacy') openModal('privacy');
          else if (k === 'credits') openModal('credits');
          else if (k === 'welcome') openModal('welcome');
          else if (k === 'demo') { if (inDemo()) exitDemo(); else enterDemo(); }
        });
      });
    }
    var tb = document.getElementById('aqk-top-demo');
    if (tb) {
      tb.classList.toggle('is-on', demo);
      tb.textContent = demo ? tr.topDemoExit : tr.topDemo;
      tb.title = tr.demoBannerText;
    }
    var banner = document.getElementById('aqk-banner');
    if (banner) {
      banner.hidden = !demo;
      if (demo) {
        var state = 'demo|' + (isZh() ? 'zh' : 'en');
        if (state !== lastBannerState) {
          lastBannerState = state;
          banner.innerHTML =
            '<span class="aqk-badge">● ' + tr.demoBannerTitle + '</span>' +
            '<div class="aqk-banner-txt"><span class="aqk-hide-xs">' + tr.demoBannerText + '</span><span class="aqk-show-xs"></span></div>' +
            '<div class="aqk-banner-btns">' +
            '<button type="button" class="aqk-bbtn aqk-bbtn-race" data-bact="race">' + tr.demoRace + '</button>' +
            '<button type="button" class="aqk-bbtn aqk-bbtn-reset" data-bact="reset">' + tr.demoReset + '</button>' +
            '<button type="button" class="aqk-bbtn aqk-bbtn-exit" data-bact="exit">' + tr.demoExit + '</button>' +
            '</div>';
          // On narrow screens shorten text so it stays on one clean line
          var txtEl = banner.querySelector('.aqk-banner-txt');
          function fitBannerText() {
            var shortSpan = txtEl.querySelector('.aqk-hide-xs');
            if (window.innerWidth < 768) shortSpan.textContent = isZh() ? '示例数据，真实 PB 不受影响' : 'Sample data — real PBs safe';
            else shortSpan.textContent = tr.demoBannerText;
          }
          fitBannerText();
          banner.querySelector('[data-bact="race"]').addEventListener('click', function () { if (window.switchTab) window.switchTab('race'); });
          banner.querySelector('[data-bact="reset"]').addEventListener('click', resetDemo);
          banner.querySelector('[data-bact="exit"]').addEventListener('click', exitDemo);
        }
      }
    }
  }

  function syncDemoUI() {
    var demo = inDemo();
    var banner = document.getElementById('aqk-banner');
    var curHidden = banner ? banner.hidden : true;
    if (curHidden === demo || (!banner && !demo)) {
      lastBannerState = '';
      renderPersistentText();
    }
  }

  // ---- Language sync & startup ----
  window.addEventListener('pst-lang-change', function () {
    try {
      lastBannerState = '';
      renderPersistentText();
      if (currentModal) openModal(currentModal);
    } catch (e) {}
  });
  window.addEventListener('resize', function () {
    if (inDemo()) { lastBannerState = ''; renderPersistentText(); }
  });

  window.AQLaunch = {
    openWelcome: function () { openModal('welcome'); },
    openPrivacy: function () { openModal('privacy'); },
    openCredits: function () { openModal('credits'); },
    closeModal: closeModal,
    enterDemo: enterDemo,
    exitDemo: exitDemo,
    resetDemo: resetDemo,
    inDemo: inDemo,
    get modalKind() { return currentModal; }
  };

  function start() {
    buildPersistentUI();
    // Keep banner truthful if account sign-in/out changes storage scope externally
    setInterval(syncDemoUI, 1500);
    var seen = false;
    try { seen = localStorage.getItem('aq_welcome_seen_v1') === '1'; } catch (e) {}
    if (!seen) {
      setTimeout(function () {
        if (!currentModal && !inDemo()) openModal('welcome');
      }, 700);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
