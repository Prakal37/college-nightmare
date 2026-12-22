/**
 * Shared GLTF model loader helpers (Three.js 0.180.0 + addons from the same CDN).
 * Models live in assets/assets/models (double "assets" folder in the repo).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

export const MODEL_BASE = './assets/assets/models/';
const loader = new GLTFLoader();
const cache = new Map();

/** Load (and cache) a glTF/GLB once. Returns a Promise<GLTF>. */
export function loadGLTF(relPath) {
  if (!cache.has(relPath)) {
    cache.set(relPath, new Promise((resolve, reject) => {
      loader.load(MODEL_BASE + relPath, resolve, undefined, (err) => reject(err));
    }));
  }
  return cache.get(relPath);
}

/** Clone a skinned character safely (shares geometry/textures, clones bones). */
export function cloneCharacter(gltfScene) {
  return skeletonClone(gltfScene);
}

/** Scale a model so its bounding-box height equals targetHeight and its feet sit on y = 0. */
export function normalizeModelHeight(model, targetHeight, yOffset = 0) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(0.001, size.y);
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  model.position.y -= box.min.y - yOffset;
  return model;
}

/** Turn on shadow casting/receiving for every mesh under root. */
export function enableShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });
  return root;
}

/**
 * Tint every material on a cloned character/scenery model.
 * Options: { color: THREE.Color|hex, amount: 0..1, emissive, emissiveIntensity, opacity }
 */
export function tintModel(root, options = {}) {
  const tint = new THREE.Color(options.color ?? 0x4a2d80);
  const amount = options.amount ?? 0.7;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = materials.map((src) => {
      const mat = src.clone();
      if (mat.color) {
        const base = mat.color.clone();
        mat.color.copy(base.multiply(tint).lerp(base.clone().multiply(new THREE.Color(0.25, 0.18, 0.42)), amount));
      }
      if (options.emissive !== undefined && 'emissive' in mat) {
        mat.emissive = new THREE.Color(options.emissive);
        mat.emissiveIntensity = options.emissiveIntensity ?? 0.35;
      }
      if (options.opacity !== undefined) {
        mat.transparent = true;
        mat.opacity = options.opacity;
        mat.depthWrite = false;
      }
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
    obj.castShadow = options.opacity === undefined;
  });
  return root;
}

/** Build an AnimationMixer with a name→action map and a crossfade helper. */
export function createAnimator(root, clips) {
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of clips) actions[clip.name] = mixer.clipAction(clip);
  return {
    mixer,
    actions,
    current: null,
    oneShot: null,
    play(name, fade = 0.25, loop = true) {
      const next = actions[name];
      if (!next || next === this.current) return next;
      next.reset();
      next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = !loop;
      next.enabled = true;
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);
      next.play();
      if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
      this.current = next;
      return next;
    },
    playOneShot(name, fade = 0.15) {
      const next = actions[name];
      if (!next) return;
      this.oneShot = next;
      this.play(name, fade, false);
    },
  };
}
