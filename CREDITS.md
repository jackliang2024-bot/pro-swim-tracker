# Asset Credits & Third-Party Notices

AquaTrack's original application code is released under the [MIT License](LICENSE). Third-party components listed below remain under their own licenses and terms.

---

## 1. Natatorium 3D Model — "Azure Swimming Pool Pripyat"

- **File**: `race_assets/azure_swimming_pool_pripyat.glb`
- **Title**: Azure Swimming Pool Pripyat
- **Author / Creator**: **Ya** — [https://sketchfab.com/Yarik16](https://sketchfab.com/Yarik16)
- **Source URL**: [https://sketchfab.com/3d-models/azure-swimming-pool-pripyat-0ff412bf322b4e1db0c97a4ebae17e62](https://sketchfab.com/3d-models/azure-swimming-pool-pripyat-0ff412bf322b4e1db0c97a4ebae17e62)
- **License**: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/) — license identifier and links verified from the `asset.extras` metadata embedded in the GLB file itself.
- **Changes made**: Materials, lighting and spatial placement/alignment were adapted and integrated into the AquaTrack 3D Race Simulator and `venue_v3.js` environment; surrounding race furniture, timing boards, starting light strips and procedural effects were built separately.
- **In-app credit**: Also displayed live inside AquaTrack via the footer link **Privacy / Asset Credits** (rendered by `launch-kit.js`).

## 2. Swimmer Base Mesh — `swimmer.glb`

- **File**: `race_assets/swimmer.glb`
- **Generator metadata**: `asset.generator = "3d_generator"`, version `2.0` (AI-generated 3D mesh; embedded AIGC content-producer record `001191110108MACG2KBH8F10000`, ProduceID `282693a8f9c94a5dd6bbbf6f26a08bd8` present in `asset.extras`).
- **License provenance**: The GLB does not embed a specific Creative Commons license string in its metadata. Project owner confirms it was obtained from a free/open usage source. If you redistribute this repository, keep a copy of the original generator download page / license receipt for your records.
- **AquaTrack modifications**: Custom joint hierarchy and smooth-skinning deformation (`swimmer_rig_v3.js`), procedural swimming strokes, dive starts, underwater phases and turns (`motion_v3.js`, `racer_v3.js`), and lane-specific swim cap materials. Rigging and animation code are original to AquaTrack.

## 3. Water Heightfield Solver & Shaders — Poolside Club

- **Files**: `race_assets/engine/v3/poolside/ripples.wasm`, `race_assets/engine/v3/poolside/wave.png`, plus adapted logic in `poolside_water.js` and `poolside_heightfield.js`
- **Upstream project**: [https://github.com/mike007jd/poolside-club](https://github.com/mike007jd/poolside-club)
- **Upstream author**: `mike007jd`
- **Permission / provenance**: Integrated with the author's permission as recorded in `race_assets/engine/v3/poolside/SOURCE_NOTICE.txt`. That notice records provenance and does not replace or broaden the author's permission or any third-party asset terms. Please read `SOURCE_NOTICE.txt` alongside this file.

## 4. Three.js and Addons (MIT License)

- **Files**: `race_assets/engine/three.module.js`, `GLTFLoader.js`, `OrbitControls.js`, `race_assets/utils/BufferGeometryUtils.js`
- **Upstream**: [https://threejs.org/](https://threejs.org/) — [https://github.com/mrdoob/three.js](https://github.com/mrdoob/three.js)
- **License**: MIT License (Three.js copyright © Three.js authors).

## 5. External CDN Libraries & Models Loaded at Runtime

Loaded over HTTPS at runtime from their respective official CDNs (not redistributed inside this repository):
- **Tailwind CSS** (`cdn.tailwindcss.com`) — MIT License.
- **Chart.js** (`cdn.jsdelivr.net/npm/chart.js@4.4.1`) — MIT License.
- **Lucide icons** (`cdn.jsdelivr.net/npm/lucide`) — ISC License.
- **Supabase JS client** (`cdn.jsdelivr.net/npm/@supabase/supabase-js`) — MIT License.
- **MediaPipe Tasks Vision & Pose Landmarker model** (`cdn.jsdelivr.net/npm/@mediapipe/tasks-vision`, `storage.googleapis.com/mediapipe-models`) — Apache License 2.0 (model files subject to MediaPipe model card terms).
- **Fonts**: Manrope and JetBrains Mono via Google Fonts (SIL Open Font License 1.1).
- **Map / pool search data**: OpenStreetMap data via Overpass API when the optional nearby-pool tool is used — © OpenStreetMap contributors, Open Database License (ODbL).
