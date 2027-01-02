# AquaTrack · Pro Swim Tracker

[![Open Live Website](https://img.shields.io/badge/Live%20Demo-Open%20AquaTrack-06b6d4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://jackliang2024-bot.github.io/pro-swim-tracker/)

## 🌐 Live Demo — Open the Website Directly (No Download Needed)

👉 **[Click here to open AquaTrack](https://jackliang2024-bot.github.io/pro-swim-tracker/)**
🔗 **[https://jackliang2024-bot.github.io/pro-swim-tracker/](https://jackliang2024-bot.github.io/pro-swim-tracker/)**

> **Why does clicking a `.bat` file here only show code?**
> GitHub is a code repository: clicking any file on this page (such as `启动AquaTrack.bat`) only **previews its source code as text** — it never runs it in the browser.
> - **Just want to use the app?** Click the live website link above (works on phones and computers, easy to bookmark and share).
> - **Want to run the `.bat` launcher locally on Windows?** Click **`Code` → `Download ZIP`** on this page, extract the ZIP on your computer, and double-click `启动AquaTrack.bat`. It starts a local server on your PC and opens the website automatically in your browser.

---

A pure front-end swim training and competition platform: PB & time tracking, pace conversion, time standards, training logs, an 8-lane **3D Race Simulator**, and privacy-first **local AI motion analysis**. Zero build step and no backend server required — hosted directly on **GitHub Pages**.

- **Pure static app**: HTML, CSS and native ES Modules JavaScript.
- **Compact release**: ~22.6 MB total across 40 files; largest single file ~15.4 MB (well below GitHub's 100 MB limit and the 25 MB browser-upload limit).
- **Bilingual UI**: one-click **English / 中文** switch across the main site and the simulator (pure target language, no mixed UI strings).

---

## ✨ Features

The main site has **16 functional pages**, dark themes, custom backgrounds and a persistent swimmer profile:

| Module | What it does |
| --- | --- |
| **Dashboard** | Overview summary, PB highlights, weekly volume and quick shortcuts (Download cards appear only on the Overview sub-tab) |
| **Swimming Records** | Log swims by distance, stroke and course (`LCM` / `SCM` / `SCY`); edit/delete; real PBs kept separate from simulation results |
| **Training Log** | Log sessions with distance, sets, RPE intensity and notes |
| **Goals** | Set target times and weekly volume goals and track progress |
| **Leaderboard** | Unified **Public Leaderboard + Weekly Challenge** (separate Friends Ranking removed; personal local ranking retained) |
| **Weekly Card** | Canvas-rendered weekly recap card with one-click PNG download |
| **AI Motion Analysis** | In-browser MediaPipe pose analysis (**videos never leave your device**), technique feedback, **3D corrected-technique demo** and an **uploadable reference video** player with 0.25× slow motion |
| **Race Simulator** | 8-lane 3D natatorium — see highlights below |
| **Performance Analytics** | Chart.js progression curves, PR trends and stroke distribution |
| **Training Calendar** | Monthly calendar view with per-day training details |
| **Time Standards** | Age-group standards reference (USA Swimming / Swimcloud style benchmarks) |
| **Time Converter** | Convert and predict times across `50m`, `25m` and `25yd` pools |
| **Swim Timers** | Multi-lane stopwatch timers with splits |
| **Dryland Coach** | Swim-specific dryland strength and core routines |
| **Set Builder** | Generate swim sets by distance/intensity, plus an offline-capable AI coach chat (bring your own API key) |
| **Profile & Settings** | **Custom avatar upload & center-crop**, swimmer details, background themes, language switch, JSON backup export/import |

---

## 🏊 Race Simulator Highlights

- **8-lane natatorium** with high-resolution water refraction/reflection, caustics and a real-time wave heightfield solver.
- **Three pool lengths**: `50m LCM`, `25m SCM`, `25yd SCY`, plus custom distances; **all four strokes** (freestyle, backstroke, breaststroke, butterfly) with tuned starts, underwater phases, turns and finishes.
- **PB ghost opponent**: load your real PB for the same stroke, distance and course from the main site into Lane 5 as a shadow competitor.
- **Three quality presets**: `HD` (default, balanced sharpness and FPS) / `ULTRA` / `FAST`, switchable from the top toolbar and friendly to Windows 125% / 150% display scaling.
- **Camera system**:
  - `Follow`, `Side`, **`Underwater`** (dives below the surface with deep-blue fog, bubble trails and streamline effects), `Start`, `Finish`, `Overview` (tracks the leader so athletes never swim out of frame) and **`Free`** orbit camera (drag to rotate, scroll to zoom, right-drag/pinch to pan anywhere).
  - Smooth cinematic transitions between presets and one-click fullscreen.
  - Keyboard shortcuts: **`1`–`7`** switch cameras, **`Space`** starts/pauses the race.
- **Start & finish ceremony**: amber standby → red set → green start lights synced across a poolside signal tree, 8 starting-block LED strips and touchpads, plus synthesized Web Audio start horn and touchpad chimes (toggleable).
- **Hi-DPI live LED scoreboard**: rank medals, lane capsules, progress bars, start light indicator and live margin (`LEAD` / `-0.8m`). Winner triggers gold + lane-color fireworks and a clean champion banner.
- **Auto-hiding settings panel**: starting a race collapses the left setup panel automatically for an unobstructed view.
- **Clean language modes**: UI labels and banners render strictly in the selected language (pure English or pure Chinese).

---

## 🚀 Run Locally (Pick One)

> **Do not open `index.html` directly via `file://`.** Browser security blocks ES Modules, `.wasm` and `.glb` model loading over `file://`. Use any of the local servers below instead.

### Option 1: Double-click a Windows launcher (easiest, no Node required)
- Double-click **`启动AquaTrack.bat`** — starts the server (with HTTP Range support) and opens the browser.
- Or double-click **`启动 Pro Swim Tracker.bat`** — starts the server minimized in the background and opens the page.
- Close the console window to stop the server.

### Option 2: Python (3.8+, zero third-party packages)
```bash
python serve_pool.py
# Custom port:
python serve_pool.py --port 8080
# Legacy positional port is also supported:
python serve_pool.py 8080
```
Then open `http://127.0.0.1:8080/`.

### Option 3: Node.js (18+, zero dependencies, no `npm install` needed)
```bash
npm run dev
# Custom port and host:
npm run dev -- --port 8080 --host 0.0.0.0
# Or directly:
node server.mjs --port 8080
```
Default URL: `http://127.0.0.1:7100/`.

### Open on your phone (same Wi-Fi)
1. Right-click `allow_phone_access.ps1` and **Run with PowerShell (as Administrator)**.
2. The script opens the inbound firewall port (default TCP 8080), auto-detects your PC's LAN IPv4 address (no hardcoded IP), and starts `serve_pool.py --host 0.0.0.0` if a server is not already listening.
3. On your phone (same Wi-Fi), open the printed `http://<LAN-IP>:8080/` address.

---

## 🌐 Hosting on GitHub Pages

This site is already deployed at:
**`https://jackliang2024-bot.github.io/pro-swim-tracker/`**

If you fork this repository or publish under your own account:

1. Push the repository to GitHub. The included **`.gitignore`** excludes all raw source assets, oversized 8K textures, local backups and old prototypes (exact same 40-file set verified).
2. A blank **`.nojekyll`** file is included so GitHub serves files directly without Jekyll processing. All asset paths are relative and tested under sub-path hosting with zero 404s.
3. In your repository on GitHub, go to **Settings → Pages → Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` and **`/ (root)`**, then click **Save**.
4. Wait 1–3 minutes. Your site will be live at `https://<username>.github.io/<repo>/`.

> First load requires internet access to public CDNs for Tailwind CSS, Chart.js, Lucide icons, the Supabase JS client and MediaPipe model files. GitHub Pages provides HTTPS, so camera capture and MediaPipe work online.

---

## ☁️ Cloud Sync & Public Leaderboard (Supabase)

AquaTrack works in two modes:

1. **Guest Mode (default, 100% local & offline-capable)** — swim logs, PBs, training logs, goals and avatar stay in the visitor's own browser `localStorage`. Visitors never see your personal local data, and they can try the app immediately using the built-in **Demo Mode** without creating an account.
2. **Cloud accounts & global Public Leaderboard (connected on the live site)** — the hosted site at `https://jackliang2024-bot.github.io/pro-swim-tracker/` is connected to a Supabase project configured in `cloud.js` (lines 28–29, using a public `sb_publishable_` key protected by Row Level Security).

### Live cloud behavior & safeguards
- **Instant sign-up**: email/password accounts sign in immediately (`Confirm email` is disabled on this deployment so visitors never get stuck behind low-quota default emails).
- **Privacy enforced by Postgres RLS**: every table (`swim_logs`, `user_settings`, `public_results`) has Row Level Security enabled and policies scoped to `auth.uid() = user_id`. Anonymous or other users cannot read, insert, or modify another user's private rows (verified with two independent real user JWTs).
- **What appears on Public Leaderboard**: only **nickname + best real time per event** (`get_public_leaderboard` RPC returns only `nickname` and `best_sec`, never `user_id`), and only for signed-in users who explicitly turn on "Show my best times publicly". Simulation swims (`wtype: 'Simulation'`) are excluded from public bests.
- **Google sign-in button auto-adapts**: the auth modal probes `/auth/v1/settings` and only shows "Continue with Google" if the Google provider is enabled in Supabase (email/password only by default).
- **Graceful offline fallback**: if the cloud is unreachable or a free Supabase project is paused, the leaderboard shows a friendly message with a 30-second cooldown while local logs and the Weekly Challenge keep working.

### Connect your own Supabase project (for forks / self-hosting)
To point a copy of this site at **your own** Supabase database:

1. Create a free project at [supabase.com](https://supabase.com) and note its Project URL and **Publishable** key (`sb_publishable_...`).
2. In Supabase **SQL Editor**, run the full contents of `supabase_setup.sql` (creates tables, indexes, RLS policies, explicit grants and the `get_public_leaderboard` RPC; safe to re-run without deleting data).
3. Replace lines **28–29** of `cloud.js`:
   ```js
   var SUPABASE_URL = 'YOUR_SUPABASE_PROJECT_URL';
   var SUPABASE_KEY = 'YOUR_PUBLISHABLE_KEY';
   ```
4. In Supabase **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-username>.github.io/<your-repo>/`
   - **Redirect URLs**: add `https://<your-username>.github.io/<your-repo>/` and (for local testing) `http://127.0.0.1:8080/**`
5. Choose your email-confirmation setting in **Authentication → Sign In / Providers**:
   - `Confirm email` **off**: instant sign-up, no dependency on email delivery (recommended for small community sites).
   - `Confirm email` **on**: users must click a verification email link. In this case **configure a custom SMTP provider** (e.g. Resend free tier) under **Project Settings → Authentication → SMTP Settings**, because Supabase's built-in sender has very low hourly rate limits for external addresses.
6. Enable Google sign-in optionally under **Authentication → Providers → Google** (the front-end button appears automatically once enabled).

> **Supabase Free tier note**: free projects automatically **pause after 7 days with no API activity** — data is not lost; clicking **Restore** in the Supabase dashboard brings the project back within a couple of minutes. Active site traffic keeps a project awake.

---

## 🔒 Privacy & API Keys

- This repository contains **no private API secrets** (scanned before publishing).
- LLM keys (OpenAI, OpenRouter, or local LM Studio at `http://localhost:1234/v1`) are entered by each user in their own browser settings and stored only in their browser's `localStorage`.
- Pose estimation in AI Motion Analysis runs locally in the browser via MediaPipe; uploaded videos are never uploaded to a server.

---

## 📁 Project Structure & What Stays Local

Files included in the GitHub repository (40 files, ~22.56 MB):

```text
index.html                  # Main entry (16 feature modules)
race.html                   # 8-lane 3D Race Simulator
ai-analysis.js              # Local MediaPipe pose analysis
ai-demo.js                  # 3D technique reference demo
challenge.js                # Weekly Challenge
cloud.js                    # Supabase sync + public leaderboard (with offline fallback)
i18n.js                     # English / Chinese localization (browser-language default)
launch-kit.js               # Welcome guide, isolated Demo Mode, Privacy & Credits modals
weekly-card.js              # Canvas weekly recap card & PNG download
serve_pool.py               # Python local server (HTTP Range support, correct MIME types)
server.mjs                  # Zero-dependency Node local server (Range + CLI port forwarding)
package.json                # npm run dev / start scripts
supabase_setup.sql          # One-shot SQL schema, RLS and leaderboard RPC
prepare_github.py           # Regenerates the clean github-upload/ folder
启动AquaTrack.bat           # Windows double-click launcher
启动 Pro Swim Tracker.bat   # Windows minimized-background launcher
allow_phone_access.ps1      # Phone-over-Wi-Fi firewall helper script
README.md
LICENSE                     # MIT for original code (third-party assets excluded)
CREDITS.md                  # Full asset attribution & license notices
og-cover.jpg                # Social share cover image (Open Graph)
.gitignore
.nojekyll
race_assets/
  azure_swimming_pool_pripyat.glb        # Venue model (~15.4 MB)
  swimmer.glb                           # Swimmer skinned model (~3.6 MB)
  engine/                               # Three.js core, loaders, fx and v3 engine modules
    v3/poolside/                        # Water heightfield wasm, wave texture & SOURCE_NOTICE.txt
  utils/BufferGeometryUtils.js          # Dependency of GLTFLoader.js
```

### Excluded from Git (kept safely on your local machine only)

`.gitignore` keeps the following out of GitHub — **none of your local files are deleted**:

- `assests/` (~721 MB of source assets, including two ~284 MB 8K normal maps — **above GitHub's 100 MB per-file hard limit**)
- `pool tiles/` (~669 MB texture sources, also containing ~284 MB maps)
- `new swimming pool/`, `java_pool/`, `env/` (source models and unused `.exr` environment maps)
- `backups/` (local snapshots from development)
- Unused static pose GLBs (`swimmer_01_*` … `swimmer_08_*`), `olympic_swimming_venue.glb`, `starting_block.glb`
- Old prototypes `race_v2.html`, `race_v3.html`, `index.html.bak`, `race_assets.zip`, local comparison images `race_*.png`
- `github-upload/`, `node_modules/` and temporary test folders

After editing code locally, run `python prepare_github.py` to refresh the clean `github-upload/` directory (it never touches anything outside that folder). With `.gitignore` in place, `git add -A` stages the exact same 40 files.

---

## 🙌 Asset Credits & License Notes

Original application code in this repository is released under the **MIT License** (`LICENSE`), with third-party assets explicitly excluded and governed by their own terms. Full details and links are in **[CREDITS.md](CREDITS.md)**, and AquaTrack visitors can also open them anytime from the site's footer **Asset Credits** link.

- **Natatorium 3D model ("Azure Swimming Pool Pripyat")** — `race_assets/azure_swimming_pool_pripyat.glb`
  - **Author**: **Ya** — [sketchfab.com/Yarik16](https://sketchfab.com/Yarik16)
  - **Source**: [Azure Swimming Pool Pripyat on Sketchfab](https://sketchfab.com/3d-models/azure-swimming-pool-pripyat-0ff412bf322b4e1db0c97a4ebae17e62)
  - **License**: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) (verified from `asset.extras` metadata embedded in the GLB file).
  - **Changes made**: Materials, lighting and placement adapted and integrated into AquaTrack's 3D Race Simulator and venue engine.
- **Swimmer base mesh** — `race_assets/swimmer.glb`
  - AI-generated base mesh (`asset.generator: "3d_generator"`), obtained from a free/open usage source as confirmed by the project owner; no CC license string is embedded in the GLB. AquaTrack's joint rig, smooth skinning and procedural stroke animations are original code. Keep your original download record/license page for reference.
- **Water heightfield & shaders** — `ripples.wasm` and `wave.png` adapted from [Poolside Club](https://github.com/mike007jd/poolside-club) (author `mike007jd`), integrated with the author's permission as recorded in `race_assets/engine/v3/poolside/SOURCE_NOTICE.txt`. Please review that notice alongside `CREDITS.md`.
- **Three.js** (`three.module.js` and its `GLTFLoader.js` / `OrbitControls.js` / `BufferGeometryUtils.js` addons) — MIT License.

## 🧭 Public-Launch Conveniences Built In

- **First-visit Welcome card + isolated Demo Mode**: New visitors can load a rich sample swimmer profile with one click. Demo records live in a dedicated storage scope (`dataScope = 'demo'`) and are **never** mixed with real Guest/account PBs, never synced to cloud, and disappear from view on Exit Demo.
- **Privacy & Terms and Asset Credits modals**: Linked in the site footer, fully bilingual, disclosing local storage, zero video uploads, third-party CDN/API calls and training-result disclaimers.
- **Browser-language default**: First-time visitors default to Chinese for `zh` browser locales and English otherwise; manual language toggles are remembered.
- **Social share cards**: Open Graph / Twitter Card meta tags with a 1200×630 cover (`og-cover.jpg`).
