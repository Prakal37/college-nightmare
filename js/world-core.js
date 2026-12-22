/** World core: sky, lights, theme blending (golden <-> cursed), colliders. */
import * as THREE from 'three'; import { THEME_PRESETS } from './world1-data.js'; export const PLAYER_START = { x: 0, z: 38 }; export const CURSED_START = { x: 0, z: 10.5 }; export const GATE_TRIGGER_Z = 13.6; export const clamp = (v, min, max) => Math.max(min, Math.min(max, v)); export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; export const lerp = (a, b, t) => a + (b - a) * t; function mapColors(preset) { const out = {}; for (const [key, value] of Object.entries(preset)) if (typeof value === 'string' && value.startsWith('#')) out[key] = new THREE.Color(value); return out; }
export function makeLabelSprite(text, options = {}) { const fontSize = options.fontSize ?? 46; const canvas = document.createElement('canvas'); let ctx = canvas.getContext('2d'); ctx.font = `700 ${fontSize}px Georgia, serif`;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 52; canvas.height = fontSize + 34; ctx = canvas.getContext('2d'); ctx.font = `700 ${fontSize}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = options.bg ?? 'rgba(13,7,24,0.82)'; ctx.fillRect(2, 2, canvas.width - 4, canvas.height - 4); ctx.strokeStyle = 'rgba(245,196,94,0.7)'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4); ctx.fillStyle = options.color ?? '#ffe6a1'; ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2); const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })); const h = 0.5 * (options.scale ?? 1); sprite.scale.set(h * (canvas.width / canvas.height), h, 1); return sprite; }
function makeSpeechSprite(text) {
  const lines = []; let line = ''; for (const word of String(text).split(/\s+/)) { if ((line + ' ' + word).trim().length > 26) { if (line) lines.push(line.trim()); line = word; } else line = (line + ' ' + word).trim(); } if (line) lines.push(line.trim());
  const fontSize = 34; let canvas = document.createElement('canvas'); let ctx = canvas.getContext('2d'); ctx.font = `700 ${fontSize}px Georgia, serif`;
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width)); const w = Math.ceil(textW + 56); const h = Math.ceil(lines.length * (fontSize + 12) + 50); const r = 24;
  canvas.width = w; canvas.height = h; ctx = canvas.getContext('2d');
  ctx.beginPath(); ctx.moveTo(r, 2); ctx.lineTo(w - r, 2); ctx.quadraticCurveTo(w - 2, 2, w - 2, r); ctx.lineTo(w - 2, h - 26 - r); ctx.quadraticCurveTo(w - 2, h - 26, w - r, h - 26); ctx.lineTo(w / 2 + 16, h - 26); ctx.lineTo(w / 2, h - 2); ctx.lineTo(w / 2 - 16, h - 26); ctx.lineTo(r, h - 26); ctx.quadraticCurveTo(2, h - 26, 2, h - 26 - r); ctx.lineTo(2, r); ctx.quadraticCurveTo(2, 2, r, 2); ctx.closePath();
  ctx.fillStyle = 'rgba(250,243,255,0.96)'; ctx.fill(); ctx.strokeStyle = '#b066ff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.font = `700 ${fontSize}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#241238'; lines.forEach((l, i) => ctx.fillText(l, w / 2, 25 + (fontSize + 12) * (i + 0.5)));
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false })); sprite.renderOrder = 30;
  const hWorld = 0.95 + lines.length * 0.36; sprite.scale.set(hWorld * (w / h), hWorld, 1); return sprite;
}
export class WorldCore { constructor(scene) { this.scene = scene; this.golden = THEME_PRESETS.golden; this.cursed = THEME_PRESETS.cursed; this.goldenColors = mapColors(this.golden); this.cursedColors = mapColors(this.cursed); this.themeT = 0; this.themeHooks = []; this.transforming = false; this.transformElapsed = 0; this.transformDuration = 3.2; this.sealed = false; this.exposure = this.golden.exposure; this.themedMats = []; this.colliders = []; this.torchLights = []; this.goldenLights = []; this.root = new THREE.Group(); this.goldenOnly = new THREE.Group(); this.cursedOnly = new THREE.Group(); this.root.add(this.goldenOnly, this.cursedOnly); scene.add(this.root); this.scene.fog = new THREE.Fog(0xffffff, 10, 100); this.buildSky(); this.buildLights();
    this.applyTheme(0);
  }
  themedMat(colorKey, options = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.golden[colorKey] ?? '#ffffff'),
      roughness: options.roughness ?? 0.85,
      metalness: options.metalness ?? 0.05,
      flatShading: Boolean(options.flatShading),
    });
    const entry = { mat, colorKey };
    if (options.emissiveKey) {
      mat.emissive = new THREE.Color(this.golden[options.emissiveKey] ?? '#ffffff');
      mat.emissiveIntensity = this.golden[options.emissiveIntensityKey] ?? 1;
      entry.emissiveKey = options.emissiveKey;
      entry.emissiveIntensityKey = options.emissiveIntensityKey;
    }
    this.themedMats.push(entry);
    return mat;
  }
  boxCollider(minX, maxX, minZ, maxZ) { this.colliders.push({ minX, maxX, minZ, maxZ }); }
  circleCollider(x, z, r) { this.colliders.push({ x, z, r }); }
  addThemeHook(fn) { this.themeHooks.push(fn); }
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { topColor: { value: new THREE.Color() }, bottomColor: { value: new THREE.Color() }, offset: { value: 18 }, exponent: { value: 0.7 } },
      vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main(){ float h = normalize(vWorldPosition + offset).y; gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h,0.0), exponent), 0.0)), 1.0); }',
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 12), this.skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);
    const addOrb = (position, radius, mat, haloMat, haloRadius) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat);
      orb.position.set(...position);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(haloRadius, 20, 14), haloMat);
      halo.position.set(...position);
      this.skyGroup.add(orb, halo);
    };
    this.sunMat = new THREE.MeshBasicMaterial({ color: 0xfff2b8, transparent: true, fog: false });
    this.sunHaloMat = new THREE.MeshBasicMaterial({ color: 0xffd77a, transparent: true, opacity: 0.22, depthWrite: false, fog: false });
    addOrb([-70, 85, -170], 13, this.sunMat, this.sunHaloMat, 24);
    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xff4a3d, transparent: true, opacity: 0, fog: false });
    this.moonHaloMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, depthWrite: false, fog: false });
    addOrb([75, 95, -180], 15, this.moonMat, this.moonHaloMat, 27);
    const stars = [];
    for (let i = 0; i < 260; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const y = 0.12 + Math.random() * 0.88;
      const h = Math.sqrt(Math.max(0, 1 - y * y)) * 285;
      stars.push(Math.cos(theta) * h, y * 285, Math.sin(theta) * h);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xe4d4ff, size: 1.5, transparent: true, opacity: 0, fog: false });
    this.skyGroup.add(new THREE.Points(starGeo, this.starMat));
  }
  buildLights() {
    this.speech = new Map();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.5);
    this.dir = new THREE.DirectionalLight(0xffffff, 2);
    this.dir.position.set(28, 58, 34);
    this.dir.castShadow = true;
    this.dir.shadow.mapSize.set(1024, 1024);
    this.dir.shadow.camera.left = -38; this.dir.shadow.camera.right = 38;
    this.dir.shadow.camera.top = 38; this.dir.shadow.camera.bottom = -38;
    this.dir.shadow.camera.near = 5; this.dir.shadow.camera.far = 150;
    this.dir.shadow.bias = -0.0008; this.dir.shadow.normalBias = 0.04;
    this.scene.add(this.hemi, this.dir, this.dir.target);
  }
  setSpeech(key, text, anchor, duration = 0) {
    const existing = this.speech.get(key);
    if (existing && existing.text === text) { existing.anchor.set(anchor.x, anchor.y, anchor.z); existing.ttl = duration; existing.age = 0; existing.sprite.material.opacity = 1; return; }
    if (existing) this.removeSpeech(key);
    const sprite = makeSpeechSprite(text); sprite.position.set(anchor.x, anchor.y, anchor.z); this.scene.add(sprite);
    this.speech.set(key, { sprite, text, anchor: new THREE.Vector3(anchor.x, anchor.y, anchor.z), ttl: duration, age: 0, phase: Math.random() * 6 });
  }
  removeSpeech(key) {
    const e = this.speech.get(key); if (!e) return;
    this.scene.remove(e.sprite); e.sprite.material.map?.dispose(); e.sprite.material.dispose(); this.speech.delete(key);
  }
  clearSpeech(key) { this.removeSpeech(key); }
  updateSpeech(dt, elapsed) {
    for (const [key, e] of this.speech) {
      e.sprite.position.y = e.anchor.y + Math.sin(elapsed * 2.2 + e.phase) * 0.07;
      if (e.ttl > 0) { e.age += dt; const left = e.ttl - e.age; if (left < 0.6) e.sprite.material.opacity = Math.max(0, left / 0.6); if (e.age >= e.ttl) this.removeSpeech(key); }
    }
  }
  addTorchLight(x, y, z, color, base, phase = 0) {
    const light = new THREE.PointLight(color, 0, 28, 1.8);
    light.position.set(x, y, z);
    this.scene.add(light);
    this.torchLights.push({ light, base, phase });
    return light;
  }
  addGoldenLight(x, y, z, color, base, phase = 0) {
    const light = new THREE.PointLight(color, 0, 24, 1.8);
    light.position.set(x, y, z);
    this.scene.add(light);
    this.goldenLights.push({ light, base, phase });
    return light;
  }
  applyTheme(t) {
    for (const e of this.themedMats) {
      if (e.colorKey) e.mat.color.copy(this.goldenColors[e.colorKey]).lerp(this.cursedColors[e.colorKey], t);
      if (e.emissiveKey) e.mat.emissive.copy(this.goldenColors[e.emissiveKey]).lerp(this.cursedColors[e.emissiveKey], t);
      if (e.emissiveIntensityKey) e.mat.emissiveIntensity = lerp(this.golden[e.emissiveIntensityKey], this.cursed[e.emissiveIntensityKey], t);
    }
    const uni = this.skyMat.uniforms;
    uni.topColor.value.copy(this.goldenColors.skyTop).lerp(this.cursedColors.skyTop, t);
    uni.bottomColor.value.copy(this.goldenColors.skyBottom).lerp(this.cursedColors.skyBottom, t);
    const fog = this.scene.fog;
    fog.color.copy(this.goldenColors.fogColor).lerp(this.cursedColors.fogColor, t);
    fog.near = lerp(this.golden.fogNear, this.cursed.fogNear, t);
    fog.far = lerp(this.golden.fogFar, this.cursed.fogFar, t);
    this.hemi.color.copy(this.goldenColors.hemiSky).lerp(this.cursedColors.hemiSky, t);
    this.hemi.groundColor.copy(this.goldenColors.hemiGround).lerp(this.cursedColors.hemiGround, t);
    this.hemi.intensity = lerp(this.golden.hemiIntensity, this.cursed.hemiIntensity, t);
    this.dir.color.copy(this.goldenColors.dirColor).lerp(this.cursedColors.dirColor, t);
    this.dir.intensity = lerp(this.golden.dirIntensity, this.cursed.dirIntensity, t);
    this.exposure = lerp(this.golden.exposure, this.cursed.exposure, t);
    const sun = clamp(1 - t * 2.2, 0, 1);
    const moon = clamp((t - 0.1) * 1.8, 0, 1);
    this.sunMat.opacity = sun;
    this.sunHaloMat.opacity = 0.22 * sun;
    this.moonMat.opacity = moon;
    this.moonHaloMat.opacity = 0.18 * moon;
    this.starMat.opacity = clamp((t - 0.2) * 1.6, 0, 0.95);
    this.goldenOnly.visible = t < 0.18;
    this.cursedOnly.visible = t > 0.18;
    for (const hook of this.themeHooks) hook(t);
  }
  startTransformation() {
    if (this.transforming || this.themeT >= 1) return;
    this.transforming = true;
    this.transformElapsed = 0;
  }
  setCursedInstant() {
    this.transforming = false;
    this.transformElapsed = this.transformDuration;
    this.themeT = 1;
    this.sealGate();
    this.applyTheme(1);
  }
  sealGate() {
    if (this.sealed) return;
    this.sealed = true;
    this.gateSealCollider = { minX: -3.6, maxX: 3.6, minZ: 15.5, maxZ: 16.9 };
    this.colliders.push(this.gateSealCollider);
    this.applyTheme(this.themeT);
  }
  resetToGolden() {
    if (this.gateSealCollider) {
      const i = this.colliders.indexOf(this.gateSealCollider);
      if (i >= 0) this.colliders.splice(i, 1);
      this.gateSealCollider = null;
    }
    this.sealed = false;
    this.transforming = false;
    this.transformElapsed = 0;
    this.themeT = 0;
    this.applyTheme(0);
  }
  updateTheme(dt, elapsed, camera) {
    if (this.transforming) {
      this.transformElapsed += dt;
      const progress = clamp(this.transformElapsed / this.transformDuration, 0, 1);
      this.themeT = smoothstep(0.15, 0.8, progress);
      if (progress >= 1) this.transforming = false;
      this.applyTheme(this.themeT);
    }
    if (camera) this.skyGroup.position.set(camera.position.x, 0, camera.position.z);
    for (const item of this.torchLights) item.light.intensity = item.base * this.themeT * (0.82 + 0.18 * Math.sin(elapsed * 7 + item.phase));
    for (const item of this.goldenLights) item.light.intensity = item.base * (1 - this.themeT) * (0.9 + 0.1 * Math.sin(elapsed * 3 + item.phase));
    this.moonHaloMat.opacity = 0.18 * clamp((this.themeT - 0.1) * 1.8, 0, 1) * (0.85 + 0.15 * Math.sin(elapsed * 1.4));
    this.updateSpeech(dt, elapsed);
  }
}
