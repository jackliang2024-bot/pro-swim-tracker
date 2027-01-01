import * as THREE from 'three';
import {
  PoolsideHeightField, POOLSIDE_GRID, POOLSIDE_SCALE, loadPoolsideSolver,
} from './poolside_heightfield.js?v=6';

// Water algorithms adapted from mike007jd/poolside-club src/ripples.js and src/shaders.js.
// Used with the author's permission. The Three.js scene/depth/reflection adapter is new.

const FIELD_GLSL = /* glsl */`
  uniform sampler2D waterMap0;
  uniform sampler2D waterMap1;
  uniform vec4 field0;
  uniform vec4 field1;
  vec4 readField(sampler2D tex, vec4 field, vec2 xz) {
    vec2 q = vec2(xz.y - field.y, xz.x - field.x);
    vec2 uv = q * field.z + .5 + .5 / 144.;
    vec4 h = texture2D(tex, clamp(uv, vec2(.001), vec2(.999)));
    h.rgb = (255. * h.rgb - 128.) * vec3(1. / 130., 1. / 130., .00039216);
    float edge = 1. - smoothstep(.417, .485, max(abs(uv.x - .5), abs(uv.y - .5)));
    return h * edge * field.w;
  }
  vec4 waterField(vec2 xz) {
    return readField(waterMap0, field0, xz) + readField(waterMap1, field1, xz);
  }
`;

const WATER_VERTEX = /* glsl */`
  uniform float time;
  uniform mat4 textureMatrix;
  varying vec3 vWorld;
  varying vec4 vReflect;
  varying vec4 vScreen;
  ${FIELD_GLSL}
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    float ambient = .0035 * sin(dot(world.xz, vec2(1.4, 1.1)) + time * 2.1)
      + .002 * sin(dot(world.xz, vec2(-2.7, 2.2)) - time * 1.7);
    world.y += ambient + waterField(world.xz).z;
    vWorld = world.xyz;
    vReflect = textureMatrix * world;
    vScreen = projectionMatrix * viewMatrix * world;
    gl_Position = vScreen;
  }
`;

const WATER_FRAGMENT = /* glsl */`
  #include <packing>
  uniform float time;
  uniform float waterY;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform sampler2D waveMap;
  uniform sampler2D baseMap;
  uniform sampler2D mirrorMap;
  uniform sampler2D depthMap;
  uniform vec3 sunDirection;
  varying vec3 vWorld;
  varying vec4 vReflect;
  varying vec4 vScreen;
  ${FIELD_GLSL}
  float sat(float x) { return clamp(x, 0., 1.); }
  float poolsideCaustic(vec2 uv) {
    vec2 uv0 = uv * .24;
    vec2 w = texture2D(waveMap, uv0 * .64 + vec2(time * .020, .01 * time)).rg - .5;
    vec3 a = texture2D(waveMap, uv0 + w * .048 + vec2(.019, -.013) * time).rgb;
    float b = texture2D(waveMap, uv0.yx * .86 + vec2(-.017, .012) * time + a.rg * .055).b;
    return 1.97 * (a.b * a.b + b * b);
  }
  void main() {
    vec2 q = vWorld.xz;
    vec3 eye = cameraPosition;
    vec3 V = normalize(eye - vWorld);
    vec3 dir = -V;
    float viewDepth = distance(eye, vWorld);
    vec2 A = texture2D(waveMap, q * .219 + time * vec2(.026, -.026)).gr - .5;
    vec2 B = texture2D(waveMap, q.yx * .348 + .038 * A + time * vec2(-.024, .031)).gr - .5;
    vec2 C = texture2D(waveMap, q * .813 + .08 * B + time * vec2(.016, .041)).rg - .5;
    float small = 1. - smoothstep(.1, 3.1, viewDepth);
    vec2 grad = (A * .209 + B * .136 + C * (.034 + small * .056))
      * mix(1., .52, smoothstep(1., 15., viewDepth));
    vec2 wind = texture2D(waveMap, q * vec2(.167, .676) + .029 * B + vec2(-.006, -.049) * time).rg - .5;
    grad += vec2(.064, .179) * wind * smoothstep(.28, 2.8, viewDepth);
    grad += .019 * vec2(sin(dot(q, vec2(4.9, 7.9)) + time * 2.45),
      cos(dot(q, vec2(1.4, 10.9)) - time * 2.12));
    vec4 sweep = waterField(q);
    vec2 distorted = q - dir.xz * sweep.z / max(.33, abs(dir.y)) + .028 * (C + .57 * B);
    vec4 local = waterField(distorted);
    vec2 capillary = texture2D(waveMap, distorted * 2.74 + time * vec2(.065, -.071) + sweep.rg * .081).rg - .5;
    vec2 push = local.xy;
    float force = sat(length(push) * 2.67 + local.w * .74);
    grad += push * 1.08 + (C * .282 + capillary * .331) * force;
    float damp = 1. - smoothstep(.04, 1.79, viewDepth);
    vec2 tiny = texture2D(waveMap, q.yx * 1.332 + vec2(-1., .94) * time * .041 + .043 * C).gr - .5;
    grad += damp * (.028 * tiny + .013 * capillary);
    grad *= 1.24;
    vec3 n = normalize(vec3(grad.x, 1., grad.y));
    if (eye.y < waterY) n = -n;

    vec2 screenUV = vScreen.xy / vScreen.w * .5 + .5;
    float waterDepth = gl_FragCoord.z;
    float waterViewZ = perspectiveDepthToViewZ(waterDepth, cameraNear, cameraFar);
    float rawSceneDepth = texture2D(depthMap, screenUV).x;
    float rawSceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, cameraNear, cameraFar);
    float thickness = clamp(waterViewZ - rawSceneViewZ, .003, 7.);
    float bend = mix(.012, .062, smoothstep(.25, 2.2, thickness));
    vec2 rUV = screenUV + n.xz * bend * vec2(1., 1.7) + push * .018;
    rUV = clamp(rUV, vec2(.001), vec2(.999));
    float bentSceneDepth = texture2D(depthMap, rUV).x;
    if (bentSceneDepth < waterDepth - .00001) rUV = screenUV;
    vec3 below = texture2D(baseMap, rUV).rgb;
    float bentViewZ = perspectiveDepthToViewZ(texture2D(depthMap, rUV).x, cameraNear, cameraFar);
    thickness = clamp(waterViewZ - bentViewZ, .003, 7.);
    float opticalDepth = thickness / max(.28, abs(dir.y));
    vec3 absorption = exp(-vec3(.63, .19, .12) * opticalDepth);
    vec3 scatter = vec3(.012, .092, .125) * (.96 + .32 * A.x + .16 * B.y);
    vec3 transmitted = below * absorption + scatter * (1. - absorption);
    float ca = poolsideCaustic(q * 1.29 + vec2(-1.3, .09));
    transmitted += vec3(.10, .19, .22) * smoothstep(.30, 1.16, ca) * exp(-opticalDepth * .28);

    vec2 refUV = vReflect.xy / max(.0001, vReflect.w);
    refUV += n.xz * mix(.008, .026, force);
    vec3 sky = texture2D(mirrorMap, clamp(refUV, vec2(.001), vec2(.999))).rgb;
    float F = .021 + .979 * pow(1. - sat(dot(n, V)), 4.67);
    F *= eye.y > waterY ? .72 : 1.18;
    if (eye.y < waterY) F = mix(.82, .12, smoothstep(.55, .78, dot(dir, n)));
    vec3 color = mix(transmitted, sky * .92, sat(F));

    float foam = 0.;
    if (local.w > .001) {
      vec2 bubbles = texture2D(waveMap, q * 2.93 + A * .15 + time * .059).rb;
      vec2 flecks = texture2D(waveMap, q * 8.63 + B * .28 + time * .097).rg;
      foam = local.w * (.014 + .8 * smoothstep(.41, .731, bubbles.x)
        * smoothstep(.31, .67, flecks.r) + .46 * smoothstep(.49, .62, flecks.g)
        * smoothstep(.47, .64, bubbles.y));
    }
    color += vec3(.74, .94, 1.06) * foam;
    color += vec3(.056, .201, .22) * pow(sat(length(push) * 1.64), 1.86)
      * (.45 + .79 * B.y + .73 * C.x + .51 * capillary.x);
    vec3 refl = reflect(dir, n);
    vec3 sun = normalize(sunDirection);
    float solarBloom = pow(sat(dot(refl, sun)), 167.);
    float facets = pow(sat(dot(reflect(dir, normalize(n + vec3(capillary.x, 0., capillary.y)
      * (.057 + .27 * force))), sun)), 1080.);
    color += vec3(1., .91, .72) * (solarBloom * .10 + facets * .72);
    color = max(color, vec3(.002, .008, .012));
    gl_FragColor = vec4(color, .965);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const FLOOR_VERTEX = /* glsl */`
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FLOOR_FRAGMENT = /* glsl */`
  uniform float time;
  uniform float strength;
  uniform sampler2D waveMap;
  varying vec3 vWorld;
  float poolsideCaustic(vec2 uv) {
    vec2 uv0 = uv * .24;
    vec2 w = texture2D(waveMap, uv0 * .64 + vec2(time * .020, .01 * time)).rg - .5;
    vec3 a = texture2D(waveMap, uv0 + w * .048 + vec2(.019, -.013) * time).rgb;
    float b = texture2D(waveMap, uv0.yx * .86 + vec2(-.017, .012) * time + a.rg * .055).b;
    return 1.97 * (a.b * a.b + b * b);
  }
  void main() {
    float ca = poolsideCaustic(vWorld.xz * 1.29 + vec2(-1.3, .09));
    float aa = fwidth(ca) * .45;
    float web = smoothstep(.24 - aa, 1.08 + aa, ca);
    float viewDist = distance(cameraPosition, vWorld);
    float footprint = fwidth(vWorld.x) + fwidth(vWorld.z);
    float detail = 1. - smoothstep(.055, .42, footprint);
    float fade = 1. - smoothstep(55., 105., viewDist);
    float alpha = web * .72 * mix(.22, 1., detail) * fade * strength;
    gl_FragColor = vec4(vec3(.76, .93, 1.0), alpha);
  }
`;

export const WATER_QUALITY = {
  smooth: { refrScale: 0.50, maxRefrW: 960, reflRatio: 0.42, refrEvery: 4, aniso: 4 },
  high:   { refrScale: 0.68, maxRefrW: 1280, reflRatio: 0.58, refrEvery: 4, aniso: 8 },
  ultra:  { refrScale: 0.92, maxRefrW: 2048, reflRatio: 0.72, refrEvery: 2, aniso: 16 },
};

export class PoolsideWaterSystem {
  static async create(renderer, options = {}) {
    const base = options.assetBase || './race_assets/engine/v3/poolside';
    const [waveMap, wasm] = await Promise.all([
      new THREE.TextureLoader().loadAsync(`${base}/wave.png?v=5`),
      loadPoolsideSolver(`${base}/ripples.wasm?v=5`),
    ]);
    return new PoolsideWaterSystem(renderer, waveMap, wasm, options);
  }

  constructor(renderer, waveMap, wasm, options) {
    this.renderer = renderer;
    this.waterY = options.waterY ?? 0.015;
    this.waveMap = waveMap;
    waveMap.flipY = false;
    waveMap.wrapS = waveMap.wrapT = THREE.RepeatWrapping;
    waveMap.minFilter = THREE.LinearMipmapLinearFilter;
    waveMap.magFilter = THREE.LinearFilter;
    waveMap.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    waveMap.needsUpdate = true;
    this.fields = [new PoolsideHeightField(wasm), new PoolsideHeightField(wasm)];
    this.fieldTextures = this.fields.map((field) => {
      const tex = new THREE.DataTexture(field.pixels, POOLSIDE_GRID, POOLSIDE_GRID, THREE.RGBAFormat);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      return tex;
    });
    this.fieldRevisions = [-1, -1];
    this.refraction = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false,
    });
    this.refraction.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.reflection = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false,
    });
    this.textureMatrix = new THREE.Matrix4();
    this.mirrorCamera = new THREE.PerspectiveCamera();
    this.mirrorTarget = new THREE.Vector3();
    this.mirrorUp = new THREE.Vector3();
    this.lookDir = new THREE.Vector3();
    this.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.waterY - 0.003);
    this.refractionClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), this.waterY + 0.22);
    this._ptScratch = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.uniforms = {
      time: { value: 0 },
      waterY: { value: this.waterY },
      cameraNear: { value: 0.1 },
      cameraFar: { value: 350 },
      waveMap: { value: waveMap },
      baseMap: { value: this.refraction.texture },
      mirrorMap: { value: this.reflection.texture },
      depthMap: { value: this.refraction.depthTexture },
      textureMatrix: { value: this.textureMatrix },
      waterMap0: { value: this.fieldTextures[0] },
      waterMap1: { value: this.fieldTextures[1] },
      field0: { value: new THREE.Vector4(0, -1.25, POOLSIDE_SCALE / POOLSIDE_GRID, 1) },
      field1: { value: new THREE.Vector4(0, 1.25, POOLSIDE_SCALE / POOLSIDE_GRID, 1) },
      sunDirection: { value: new THREE.Vector3(-18, 30, 16).normalize() },
    };
    const geometry = new THREE.PlaneGeometry(options.width || 50, options.depth || 20.4, 128, 48);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Poolside real-time reflective water';
    this.mesh.position.y = this.waterY;
    this.mesh.renderOrder = 3;
    this.floorUniforms = { time: this.uniforms.time, waveMap: { value: waveMap }, strength: { value: 1 } };
    this.causticFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(options.width || 50, options.depth || 20.4),
      new THREE.ShaderMaterial({
        uniforms: this.floorUniforms,
        vertexShader: FLOOR_VERTEX,
        fragmentShader: FLOOR_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.causticFloor.name = 'Poolside wave-map caustics';
    this.causticFloor.rotation.x = -Math.PI / 2;
    this.causticFloor.position.y = options.floorY ?? -1.855;
    this.causticFloor.renderOrder = 1;
    this.simTime = 0;
    this.lastTime = 0;
    this.accumulator = 0;
    this.renderFrame = 0;
    this.racerRefs = [];
    this.contacts = [];
    this.qualityName = options.quality || 'high';
    this.q = WATER_QUALITY[this.qualityName] || WATER_QUALITY.high;
    this.resize();
  }

  setQuality(name) {
    const next = WATER_QUALITY[name] || WATER_QUALITY.high;
    this.qualityName = WATER_QUALITY[name] ? name : 'high';
    const changedScale = !this.q || this.q.refrScale !== next.refrScale || this.q.maxRefrW !== next.maxRefrW;
    this.q = next;
    if (this.waveMap) {
      this.waveMap.anisotropy = Math.min(next.aniso, this.renderer.capabilities.getMaxAnisotropy());
      this.waveMap.needsUpdate = true;
    }
    this.resize();
    if (changedScale) this.renderFrame = 0;
  }

  resize() {
    const q = this.q || WATER_QUALITY.high;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const scale = Math.min(q.refrScale, q.maxRefrW / Math.max(1, size.x));
    const w = Math.max(2, Math.round(size.x * scale));
    const h = Math.max(2, Math.round(size.y * scale));
    this.refraction.setSize(w, h);
    this.reflection.setSize(Math.max(2, Math.round(w * q.reflRatio)), Math.max(2, Math.round(h * q.reflRatio)));
  }

  reset(racers = [], startTime = 0) {
    this.simTime = this.lastTime = startTime;
    this.accumulator = 0;
    this.racerRefs = racers.slice();
    this.contacts = racers.map(() => ({ points: null, bodyX: null, phase: 'ready' }));
    this.fields.forEach((field, i) => field.reset(racers[i]?.group.position.x || 0));
  }

  applyRacer(racer, field, contact, time, racerIndex) {
    const ev = racer.lastEval || racer.evalAt(time);
    const centerX = racer.group.position.x;
    const active = ev.phase === 'swim' || ev.phase === 'underwater' || ev.phase === 'turn' || ev.phase === 'backstart';
    const points = this._ptScratch;
    racer.rig.boneWorldPos('handL', points[0]); racer.rig.fingertipWorld('L', points[1]);
    racer.rig.boneWorldPos('handR', points[2]); racer.rig.fingertipWorld('R', points[3]);
    field.step(centerX, (f) => {
      if (!contact.points) contact.points = points.map((p) => ({ prior: p.clone(), valid: false }));
      points.forEach((p, j) => {
        const state = contact.points[j];
        if (!state.valid) {
          state.prior.copy(p);
          state.valid = true;
          return;
        }
        const prior = state.prior;
        const dx = (p.z - prior.z) * 60;
        const dz = (p.x - prior.x) * 60;
        const dy = (p.y - prior.y) * 60;
        const speed = Math.sqrt(dx * dx + dz * dz + 0.62 * dy * dy);
        const near = THREE.MathUtils.clamp(1 - Math.max(0, Math.abs(p.y - this.waterY) - 0.029) / 0.166, 0, 1);
        const push = Math.min(2.45, speed) * near;
        const entry = active && p.y < this.waterY + 0.004 && prior.y >= this.waterY + 0.004;
        const detailScale = j % 2 ? 0.62 : 1;
        const drag = (active ? 0.00091 : 0.000297) * push * near * detailScale;
        const force = entry ? 0.012 * detailScale : drag;
        if (near > 0) {
          f.impulse(p.z - racer.laneZ, p.x - centerX, 0.089 + push * 0.017,
            force, entry ? 0.61 * detailScale : push * near * (active ? 0.012 : 0.0007),
            dx / (speed + 0.01), dz / (speed + 0.01));
        }
        prior.copy(p);
      });
      if (active) {
        const bodySpeed = contact.bodyX == null ? 0 : Math.min(3.3, Math.abs(centerX - contact.bodyX) * 60);
        const dir = ev.dir || 1;
        const turnBoost = ev.phase === 'turn' ? Math.sin(Math.PI * ev.u) * 0.0008 : 0;
        const q = bodySpeed * 0.00083 * (ev.phase === 'turn' ? 0 : 1) + turnBoost;
        for (const side of [-1, 1]) {
          f.impulse(side * 0.116, -dir * 0.168, 0.156, q, Math.abs(q) * 7,
            side * 0.65, -dir * 0.8);
        }
        if (contact.phase === 'flight' && ev.phase === 'underwater') {
          f.impulse(0, 0, 0.31, 0.022, 0.86, 0, dir);
        }
      }
    });
    contact.bodyX = centerX;
    contact.phase = ev.phase;
    this.uniforms[racerIndex ? 'field1' : 'field0'].value.y = racer.laneZ;
  }

  update(t, racers) {
    this.uniforms.time.value = t;
    if (this.racerRefs.length !== racers.length || this.racerRefs.some((r, i) => r !== racers[i])) {
      this.reset(racers, t);
    }
    if (t < this.lastTime - 0.001) this.reset(racers, t);
    let dt = t - this.lastTime;
    if (dt > 4) {
      this.reset(racers, Math.max(0, t - 4));
      dt = t - this.lastTime;
    }
    this.lastTime = t;
    const step = 1 / 60;
    this.accumulator = Math.min(this.accumulator + Math.max(0, dt), step * 4);
    while (this.accumulator >= step - 1e-7) {
      this.accumulator -= step;
      this.simTime += step;
      racers.forEach((racer, i) => this.applyRacer(racer, this.fields[i], this.contacts[i], this.simTime, i));
    }
    this.fields.forEach((field, i) => {
      if (field.revision !== this.fieldRevisions[i]) {
        this.fieldRevisions[i] = field.revision;
        const center = field.texture();
        this.uniforms[i ? 'field1' : 'field0'].value.x = center;
        this.fieldTextures[i].needsUpdate = true;
      }
    });
  }

  updateMirrorCamera(camera) {
    camera.getWorldDirection(this.lookDir);
    this.mirrorTarget.copy(camera.position).add(this.lookDir);
    this.mirrorCamera.copy(camera);
    this.mirrorCamera.position.copy(camera.position);
    this.mirrorCamera.position.y = 2 * this.waterY - camera.position.y;
    this.mirrorTarget.y = 2 * this.waterY - this.mirrorTarget.y;
    this.mirrorUp.set(0, 1, 0).transformDirection(camera.matrixWorld);
    this.mirrorUp.y *= -1;
    this.mirrorCamera.up.copy(this.mirrorUp);
    this.mirrorCamera.lookAt(this.mirrorTarget);
    this.mirrorCamera.updateMatrixWorld(true);
    this.textureMatrix.set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    );
    this.textureMatrix.multiply(this.mirrorCamera.projectionMatrix);
    this.textureMatrix.multiply(this.mirrorCamera.matrixWorldInverse);
  }

  render(scene, camera, opts = {}) {
    if (!this.mesh.visible) {
      this.renderer.render(scene, camera);
      return;
    }
    const renderer = this.renderer;
    const previousTarget = renderer.getRenderTarget();
    const previousClipping = renderer.clippingPlanes;
    const forceMaps = !!(opts && opts.forceMaps);
    const f = this.renderFrame++;
    // Interleave offscreen passes so refraction and reflection NEVER run on the same frame.
    const q = this.q || WATER_QUALITY.high;
    const every = Math.max(2, q.refrEvery | 0);
    const refreshRefr = forceMaps || (f % every) === 0;
    const refreshRefl = forceMaps || (f % every) === Math.floor(every / 2);
    this.uniforms.cameraNear.value = camera.near;
    this.uniforms.cameraFar.value = camera.far;
    this.mesh.visible = false;
    if (refreshRefr) {
      // Clip above-water natatorium out of refraction (also keeps 1 clipping plane like reflection).
      renderer.clippingPlanes = [this.refractionClipPlane];
      renderer.setRenderTarget(this.refraction);
      renderer.clear();
      renderer.render(scene, camera);
    }
    if (refreshRefl) {
      this.updateMirrorCamera(camera);
      this.causticFloor.visible = false;
      renderer.clippingPlanes = [this.clipPlane];
      renderer.setRenderTarget(this.reflection);
      renderer.clear();
      renderer.render(scene, this.mirrorCamera);
    }
    renderer.clippingPlanes = previousClipping;
    renderer.setRenderTarget(previousTarget);
    this.mesh.visible = true;
    // The floor is already present in refraction. Drawing it directly again would
    // double the light and leak through the raised rim outside the water plane.
    const underwater = camera.position.y < this.waterY - 0.002;
    this.causticFloor.visible = underwater;
    this.floorUniforms.strength.value = underwater ? 0.34 : 1;
    renderer.render(scene, camera);
    this.causticFloor.visible = true;
    this.floorUniforms.strength.value = 1;
  }

  setVisible(visible) {
    this.mesh.visible = visible;
    this.causticFloor.visible = visible;
  }

  get stats() {
    return {
      quality: this.qualityName,
      wasm: this.fields.map((field) => !!field.fast),
      revisions: this.fields.map((field) => field.revision),
      energy: this.fields.map((field) => field.energy()),
      refraction: [this.refraction.width, this.refraction.height],
      reflection: [this.reflection.width, this.reflection.height],
      renderFrame: this.renderFrame,
      time: this.uniforms.time.value,
    };
  }
}
