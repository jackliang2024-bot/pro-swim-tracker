"""Copy only the files AquaTrack needs at runtime into github-upload/.

Non-destructive: never deletes or modifies any file outside github-upload/.
Run:  python prepare_github.py
"""
import os
import shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, 'github-upload')

RELEASE_FILES = [
    # Root app
    'index.html',
    'race.html',
    'ai-analysis.js',
    'ai-demo.js',
    'challenge.js',
    'cloud.js',
    'i18n.js',
    'launch-kit.js',
    'weekly-card.js',
    # Servers & launchers
    'serve_pool.py',
    'server.mjs',
    'package.json',
    'supabase_setup.sql',
    'prepare_github.py',
    '启动AquaTrack.bat',
    '启动 Pro Swim Tracker.bat',
    'allow_phone_access.ps1',
    # Docs & GitHub Pages config
    'README.md',
    'LICENSE',
    'CREDITS.md',
    'og-cover.jpg',
    '.gitignore',
    '.nojekyll',
    # 3D models actually loaded by race.html / venue_v3.js / ai-demo.js
    'race_assets/azure_swimming_pool_pripyat.glb',
    'race_assets/swimmer.glb',
    # Three.js core & loaders
    'race_assets/engine/three.module.js',
    'race_assets/engine/OrbitControls.js',
    'race_assets/engine/GLTFLoader.js',
    'race_assets/engine/fx.js',
    'race_assets/utils/BufferGeometryUtils.js',
    # v3 engine modules (import graph of race.html and ai-demo.js)
    'race_assets/engine/v3/motion_v3.js',
    'race_assets/engine/v3/racer_v3.js',
    'race_assets/engine/v3/swimmer_rig_v3.js',
    'race_assets/engine/v3/venue_v3.js',
    'race_assets/engine/v3/poolside_water.js',
    'race_assets/engine/v3/poolside_heightfield.js',
    'race_assets/engine/v3/water_caustics.js',
    # Poolside water runtime assets
    'race_assets/engine/v3/poolside/ripples.wasm',
    'race_assets/engine/v3/poolside/wave.png',
    'race_assets/engine/v3/poolside/SOURCE_NOTICE.txt',
]


def main():
    missing = [f for f in RELEASE_FILES if not os.path.isfile(os.path.join(ROOT, f))]
    if missing:
        raise SystemExit('Missing required release files:\n  ' + '\n  '.join(missing))

    # Clean only previously generated files inside github-upload/ (or create fresh)
    if os.path.exists(OUT_DIR):
        for entry in os.listdir(OUT_DIR):
            full = os.path.join(OUT_DIR, entry)
            if os.path.isdir(full) and not os.path.islink(full):
                shutil.rmtree(full)
            else:
                os.remove(full)
    else:
        os.makedirs(OUT_DIR)

    total = 0
    largest = (0, '')
    for rel in RELEASE_FILES:
        src = os.path.join(ROOT, rel)
        dst = os.path.join(OUT_DIR, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        sz = os.path.getsize(dst)
        total += sz
        if sz > largest[0]:
            largest = (sz, rel)

    print('Generated: %s' % OUT_DIR)
    print('Files: %d' % len(RELEASE_FILES))
    print('Total size: %.2f MB' % (total / 1024 / 1024))
    print('Largest file: %s (%.2f MB)' % (largest[1], largest[0] / 1024 / 1024))
    print('Upload the CONTENTS of github-upload/ to your GitHub repository root.')


if __name__ == '__main__':
    main()
