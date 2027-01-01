# AquaTrack · Pro Swim Tracker

## 🌐 在线网站直达 / Live Demo（点此直接进入网站，无需下载）

### 👉 **[点击这里打开 AquaTrack 网站](https://jackliang2024-bot.github.io/pro-swim-tracker/)**
### 👉 **[https://jackliang2024-bot.github.io/pro-swim-tracker/](https://jackliang2024-bot.github.io/pro-swim-tracker/)**

> **为什么点 `.bat` 只会看到代码？**
> GitHub 网页是代码仓库，点任何文件（如 `启动AquaTrack.bat`）都只是在**在线预览源代码**，不会运行它。
> - **想直接用网站**：点上面蓝色的在线网址即可（手机、电脑都能打开，可收藏/分享）。
> - **`.bat` 怎么用**：它只在你自己的 Windows 电脑上生效——先把整个仓库下载/克隆到本地（**Code → Download ZIP**，解压后双击 `启动AquaTrack.bat`），它会在你电脑上启动本地服务器并自动打开浏览器进入网站。

---

一个纯前端的游泳训练与比赛平台：包含成绩与 PB 管理、配速换算、泳姿标准、训练日志、3D 比赛模拟器（Race Simulator）以及保护隐私的本地 AI 动作分析。无需构建步骤、无需后端服务器即可运行；托管到 **GitHub Pages** 即可直接上线。

> 纯静态网站（HTML / CSS / 原生 ES Modules JavaScript），总运行文件约 **23 MB**，最大单文件约 **15.4 MB**，远低于 GitHub 100 MB 单文件限制（也低于网页上传 25 MB 限制）。

---

## ✨ 功能一览

主站共 **16 个功能页面**，支持 **中文 / English 一键切换**、深色主题与自定义背景：

| 模块 | 说明 |
| --- | --- |
| Dashboard（仪表盘） | Overview 总览、PB 摘要、本周训练概览、快捷入口（非 Overview 子页不再重复显示 Download 卡片） |
| Swimming Records（游泳记录） | 录入成绩（含池型 LCM/SCM/SCY 与泳姿距离）、编辑删除、真实 PB 与模拟赛成绩隔离 |
| Training Log（训练日志） | 记录每次训练的距离、内容、RPE 强度与备注 |
| Goals（目标） | 设定目标成绩并追踪完成进度 |
| Leaderboard（排行榜） | 合并后的 **Public Leaderboard + Weekly Challenge**（原独立 Friends Ranking 已移除；本地个人排名保留） |
| Weekly Card（周报卡） | Canvas 生成精美周总结卡片，一键下载 PNG 分享 |
| AI Motion Analysis（AI 动作分析） | 浏览器本地 MediaPipe 姿态分析（**视频不上传服务器**）、纠错建议、**纠正后标准泳姿 3D 示范**与**参考模仿视频**（支持 0.25× 慢放） |
| Race Simulator（3D 比赛模拟器） | 见下方详细介绍 |
| Performance Analytics（数据分析） | Chart.js 成绩曲线、进步趋势、泳姿分布 |
| Training Calendar（训练日历） | 月历视图查看训练与打卡分布 |
| Time Standards（成绩标准） | USA Swimming / Swimcloud 分年龄组达标线对照 |
| Time Converter（成绩换算） | 50m / 25m / 25y 池型换算与成绩预测 |
| Swim Timers（计时器） | 多泳道秒表计时与分段记录 |
| Dryland Coach（陆上训练） | 游泳专项陆上力量与核心训练动作指导 |
| Set Builder（训练计划生成） | 按距离/强度生成训练组合，附离线动作指导对话 |
| Profile & Settings（个人与设置） | **自定义头像上传与裁剪**、泳者资料、背景主题、中英语言、本地数据备份导出/导入 |

---

## 🏊 新版 Race Simulator 亮点

- **8 道标准游泳馆**，真实高清水面折射/反射与池底波光（Poolside 高度场求解器 + Three.js 渲染）。
- **三种泳池长度**：`50m 长池 (LCM)`、`25m 短池 (SCM)`、`25yd 短池 (SCY)`，外加自定义距离；四种泳姿（自由泳、仰泳、蛙泳、蝶泳）全套出发台动作、水下腿、转身与冲刺。
- **读取我的 PB 影子对手**：从主站真实游泳记录载入同泳姿、同距离、同池型的 PB 作为对手（第 5 道影子 PB）。
- **三档画质**：`高清 HD`（默认，兼顾清晰度与流畅）/ `超清 ULTRA` / `流畅 FAST`，顶部一键切换；适配高分屏系统缩放。
- **炫酷镜头系统**：
  - `追踪` `侧面` `水下`（潜入水下蓝雾环境跟拍）`出发台` `终点` `全景`（自动跟随领先者，不再游出画面）`自由`（鼠标拖拽旋转、滚轮缩放、右键/双指平移，任何地方都能看）。
  - 手动切镜头为平滑推拉运镜；全屏模式一键进入。
  - 键盘快捷键：`1`–`7` 切换镜头，`Space` 开始 / 暂停。
- **出发与终点仪式感**：出发前琥珀预备灯 → 红色就位灯 → 绿色出发灯联动（池岸三灯位信号灯柱 + 8 个出发台 LED 灯条 + Web Audio 发令音，可静音），选手头顶实时泳道与速度标签、名次徽章。
- **超清 LED 实时大屏**：名次牌、泳道彩色胶囊、进度条、领先差距（`LEAD` / `-0.8m`）与三灯号同步；率先触壁触发金 + 泳道色礼花炮与冠军横幅。
- **设置面板自动收回**：点击开始比赛后左侧设置面板自动收起，比赛过程视野干净。
- **纯净语言模式**：界面只使用当前所选语言（纯中文或纯英文），不混入多余内部信息。

---

## 🚀 本地运行（三选一）

> **不要直接双击 `index.html` 用 `file://` 打开**：浏览器安全策略会拦截 ES Module、`.wasm` 与 `.glb` 模型的加载，请通过下面任意一种本地服务器打开。

### 方式 1：双击启动脚本（Windows 推荐，无需安装 Node）
- 双击 **`启动AquaTrack.bat`**（自动启动带 Range 支持的服务器并打开浏览器）。
- 或双击 **`启动 Pro Swim Tracker.bat`**（后台最小化运行服务器并打开页面）。
- 关闭黑色命令行窗口即停止服务器。

### 方式 2：使用 Python（3.8+，零第三方依赖）
```bash
python serve_pool.py
# 或指定端口：
python serve_pool.py --port 8080
# 兼容旧的位置参数写法：python serve_pool.py 8080
```
浏览器打开 `http://127.0.0.1:8080/`。

### 方式 3：使用 Node.js（18+，零第三方依赖，无需 `npm install`）
```bash
npm run dev
# 指定端口与监听地址：
npm run dev -- --port 8080 --host 0.0.0.0
# 也可以直接：node server.mjs --port 8080
```
默认监听 `http://127.0.0.1:7100/`。

### 手机同一 Wi-Fi 访问
1. 右键以**管理员身份**运行 PowerShell 执行 `allow_phone_access.ps1`（自动放行防火墙端口 8080、自动获取本机局域网 IP，并在未启动服务器时自动以 `0.0.0.0` 启动服务器）。
2. 手机连接同一 Wi-Fi，浏览器打开脚本打印的 `http://<电脑局域网IP>:8080/`。

---

## 🌐 部署到 GitHub Pages

项目已内置空的 **`.nojekyll`** 文件（跳过 Jekyll 构建，确保所有文件原样托管），所有资源路径均为**相对路径**，已实测部署在子路径（如 `/aquatrack/`）下零 404。

### 准备干净的上传目录（推荐）

如果你是在包含原始素材的完整工作目录里操作，先运行一次：

```bash
python prepare_github.py
```

它会把网站真正运行所需的文件复制到根目录下的 **`github-upload/`** 文件夹（不会删除或修改你本地任何文件）。直接上传 `github-upload/` 里面的内容即可。

### 方法一：用 Git 命令行上传（最稳妥，自动包含隐藏文件）

把整个仓库上传到 GitHub（`.gitignore` 已自动排除约 2 GB 的原始素材、284 MB 8K 贴图、本地备份与旧原型文件）：

```bash
git init
git add .
git status          # 建议确认一下没有超过 25 MB 的文件
git commit -m "Initial release: AquaTrack Pro Swim Tracker"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

> 若使用 `git` 上传仓库根目录，`github-upload/` 已在 `.gitignore` 中被忽略，不会重复入库。

### 方法二：不用命令行，直接在 GitHub 网页上传

1. 在 GitHub 新建一个空仓库（不要勾选自动生成 README，避免冲突）。
2. 打开仓库页面 → **Add file → Upload files**，把 **`github-upload/` 文件夹里的所有内容**（包括 `.nojekyll` 和 `.gitignore` 两个点开头的文件）拖进去。
3. 点击 **Commit changes**。
   - 注意：不要把 `github-upload` 这层外层文件夹本身传上去，要保证仓库根目录直接是 `index.html`、`.nojekyll` 等文件。

### 开启 GitHub Pages

1. 进入仓库 **Settings → Pages**（左侧菜单 Code and automation → Pages）。
2. **Build and deployment → Source** 选择 **`Deploy from a branch`**。
3. **Branch** 选择 **`main`**，文件夹选择 **`/ (root)`**，点击 **Save**。
4. 等 1–3 分钟部署完成，访问：
   `https://<你的用户名>.github.io/<仓库名>/`

> 因为 GitHub Pages 自带 HTTPS，手机/电脑的摄像头与 MediaPipe 姿态分析在线上也能正常使用。
> 首次打开页面需要联网加载公共 CDN（Tailwind CSS、Chart.js、Lucide 图标、Supabase JS 客户端与 MediaPipe 模型）。

---

## ☁️ 云同步与公共排行榜（Supabase，可选）

**访客模式（Guest Mode）开箱即用**：成绩、PB、训练日志、目标、头像等全部保存在浏览器 `localStorage` 中，不联网也能正常使用全部核心功能。

### 当前仓库默认配置的说明
`cloud.js` 中预填的 Supabase 项目地址（`https://awarhwsvwhcbvqvzpneq.supabase.co`）在测试时已无法通过 DNS 解析（通常表示该免费项目已被删除或回收）。页面已经做了**友好降级处理**：

- Public Leaderboard 会自动显示离线提示，并有 30 秒失败冷却（不会反复请求报错）；
- 本地记录、PB 和下方的 **Weekly Challenge** 完全不受影响。

### 如何开启你自己的云端账号同步 + 全球公共排行榜

本仓库附带了一键建表脚本 **`supabase_setup.sql`**（包含数据表、行级安全策略 RLS 与 `get_public_leaderboard` RPC）：

1. 到 [supabase.com](https://supabase.com) 新建一个免费项目。
2. 打开左侧 **SQL Editor → New query**，把 `supabase_setup.sql` 的全部内容粘贴进去，点击 **Run**。
3. 打开 **Project Settings → API**，复制 **Project URL** 和 **Publishable / anon public key**。
4. 打开 `cloud.js` 第 **28–29 行**，替换：
   ```js
   var SUPABASE_URL = '你的 Project URL';
   var SUPABASE_KEY = '你的 publishable / anon key';
   ```
5. （如需邮箱登录跳转正常）在 Supabase **Authentication → URL Configuration** 中：
   - Site URL 填 `https://<你的用户名>.github.io/<仓库名>/`
   - Redirect URLs 添加 `https://<你的用户名>.github.io/<仓库名>/**`（本地调试可再加 `http://127.0.0.1:8080/**`）。

**安全提醒**：
- `cloud.js` 里只能放 `publishable` / `anon` key（设计上就可以公开，数据库安全靠上面的 RLS 策略保证）。
- **千万不要**把 `service_role` key 或 `sb_secret_...` 写进任何前端文件或上传到 GitHub！
- 公开排行榜只同步用户主动开启“公开”后共享的**昵称和各项目最好成绩**，私人训练明细只保存在该用户自己的数据行中（RLS 隔离）。

---

## 🔒 隐私与 API Key 说明

- 本仓库代码中**不包含任何私密 API 密钥**（已扫描确认）。
- AI 大模型对话使用的 OpenAI / OpenRouter 等 Key，由每位访问者自己在页面设置中填写，仅保存在其个人浏览器的 `localStorage`，不会上传。
- 默认 AI 接口地址支持 OpenAI 兼容接口（如 `https://api.openai.com/v1`、`https://openrouter.ai/api/v1` 或本机 LM Studio `http://localhost:1234/v1`）。
- AI Motion Analysis 的姿态估计在浏览器本地通过 MediaPipe 完成，上传的视频文件不会发送到任何服务器。

---

## 📁 项目目录结构与 `.gitignore` 说明

发布到 GitHub 所需的文件（`github-upload/` 中的内容）：

```text
index.html                  # 主站入口（16 个功能页面）
race.html                   # 新版 3D Race Simulator
ai-analysis.js              # 本地 MediaPipe 姿态分析
ai-demo.js                  # AI 动作纠正 3D 示范与水体效果
challenge.js                # Weekly Challenge
cloud.js                    # Supabase 云同步与公共排行榜（含离线降级）
i18n.js                     # 中英文国际化
weekly-card.js              # 周报卡 Canvas 生成与下载
serve_pool.py               # Python 本地服务器（支持 HTTP Range / wasm / 大模型分块）
server.mjs                  # Node 零依赖本地服务器（支持 Range 与 CLI 端口转发）
package.json                # npm run dev / start 脚本
supabase_setup.sql          # 一键建库 SQL（表 + RLS + 排行榜 RPC）
启动AquaTrack.bat           # Windows 一键启动
启动 Pro Swim Tracker.bat   # Windows 一键后台启动并打开页面
allow_phone_access.ps1      # 手机局域网访问防火墙配置脚本
prepare_github.py           # 重新生成 github-upload/ 发布目录的脚本
README.md
.gitignore
.nojekyll
race_assets/
  azure_swimming_pool_pripyat.glb        # 游泳馆模型 (~15.4 MB)
  swimmer.glb                           # 泳者骨骼蒙皮模型 (~3.6 MB)
  engine/                               # Three.js 运行时、GLTFLoader、OrbitControls、fx 及 v3 引擎
    v3/poolside/                        # 水体高度场 wasm、波形贴图与来源说明 SOURCE_NOTICE.txt
  utils/BufferGeometryUtils.js          # GLTFLoader 依赖的几何工具模块
```

### 只留在本地、不上传 GitHub 的内容（已由 `.gitignore` 排除）

- `assests/`（约 721 MB 原始素材，含两张约 284 MB 的 8K NormalDX/GL 贴图，**超过 GitHub 单文件 100 MB 硬限制**）
- `pool tiles/`（约 669 MB 贴图源文件，同样含 284 MB 超大贴图）
- `new swimming pool/`、`java_pool/`、`env/`（源模型与未使用的 `.exr` 环境贴图）
- `backups/`（历次本地修改备份）
- `race_assets/swimmer_01_...` 至 `swimmer_08_...` 共 8 个静态姿势 GLB（代码无引用，约 33 MB）
- `race_assets/olympic_swimming_venue.glb`、`starting_block.glb`（未被当前页面引用）
- `race_v2.html`、`race_v3.html`、`index.html.bak`、`race_assets.zip`、本地对比截图 `race_*.png`
- `_qa*/`、`github-upload/`、`node_modules/` 等

以上排除仅针对 Git 上传，**你本地硬盘上的这些文件一个都不会被删除**。

---

## 🙌 素材与开源许可 / Asset Credits

- **Three.js**（MIT License）：`race_assets/engine/three.module.js` 及 `GLTFLoader.js` / `OrbitControls.js` / `BufferGeometryUtils.js`。
- **水体系统**：高度场求解器 `ripples.wasm` 与 `wave.png` 来源于 Poolside Club（上游项目 `https://github.com/mike007jd/poolside-club`），具体来源与授权说明见 `race_assets/engine/v3/poolside/SOURCE_NOTICE.txt`。
- **3D 模型**：场馆模型（`azure_swimming_pool_pripyat.glb`）与泳者模型（`swimmer.glb`）为项目既有资产。
- ⚠️ **公开仓库前请确认**：将仓库设为 Public 即表示你确认有权公开分发上述模型与水体资产（或符合原作者的许可要求）。若版权/授权不确定，建议先将 GitHub 仓库保持为 **Private**（私有仓库同样可以开启 GitHub Pages，部分方案下 Pages 公开访问以账户套餐为准）。

---

## English Quick Start

AquaTrack is a zero-build, static swim tracking web app with an 8-lane 3D Race Simulator and privacy-first, in-browser MediaPipe motion analysis.

**Run locally**
- Windows: double-click `启动AquaTrack.bat`.
- Python: `python serve_pool.py --port 8080` → open `http://127.0.0.1:8080/`.
- Node (no dependencies): `npm run dev` → open `http://127.0.0.1:7100/` (supports `-- --port <port> --host <host>` and HTTP Range).

**Deploy to GitHub Pages**
1. Push the repository to GitHub (`github-upload/` contains only the ~23 MB runtime files; large raw 8K textures and local backups are excluded via `.gitignore`). Run `python prepare_github.py` to regenerate that clean folder.
2. In GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
3. Your site goes live at `https://<username>.github.io/<repo>/`. Sub-path hosting and HTTPS camera access are supported.

**Optional cloud sync (Supabase)**
- Guest mode works 100% offline via `localStorage`. The default Supabase URL in `cloud.js` is currently unreachable, and the public leaderboard gracefully falls back to an offline notice without affecting local data.
- To enable your own cloud accounts and global leaderboard: create a Supabase project, run `supabase_setup.sql` in the SQL Editor, then put your new `Project URL` and `publishable` (anon) key into lines 28–29 of `cloud.js`. Never commit a `service_role` or `sb_secret_` key.
