/**
 * Characters: witch professors and courtyard ghost using Rogue_Hooded.glb
 * (tinted dark) with Idle / Walking_A / Spellcasting animations.
 */
import * as THREE from 'three';
import { loadGLTF, cloneCharacter, normalizeModelHeight, enableShadows, tintModel, createAnimator } from './models.js';
import { makeLabelSprite } from './world-core.js';

function makeBook(color = 0x5a1e7a) {
  const book = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: 0x3a1460, emissiveIntensity: 0.9 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xf3e7c8, emissive: 0xffc94d, emissiveIntensity: 0.7, roughness: 0.9 });
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.05), coverMat);
  left.position.x = -0.22; left.rotation.y = 0.4;
  const right = left.clone(); right.position.x = 0.22; right.rotation.y = -0.4;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.04), pageMat);
  book.add(left, right, pages);
  return book;
}

export function buildWitch({ x, z, professor = false, scale = 1, face = 0, phase = 0, ghost = false }) {
  const group = new THREE.Group();
  group.position.set(x, ghost ? 0.55 : 0, z);
  group.rotation.y = face;

  const rec = {
    group, phase, professor, ghost, scale, face, homeX: x, homeZ: z,
    mixer: null, animator: null, casting: false, t: phase,
    orb: null, orbMat: null, book: null,
  };

  if (professor) {
    const book = makeBook();
    book.position.set(0, 1.6, 0.72);
    group.add(book);
    rec.book = book;
    const label = makeLabelSprite('PROF. MORRIGAN', { scale: 0.75, color: '#bff1ff' });
    label.position.set(0, 2.85, 0);
    group.add(label);
    rec.label = label;
  }

  loadGLTF('characters/Rogue_Hooded.glb').then((gltf) => {
    const model = cloneCharacter(gltf.scene);
    normalizeModelHeight(model, 1.95 * scale);
    if (ghost) {
      tintModel(model, { color: 0x8fdcff, amount: 0.05, emissive: 0x5aa0ff, emissiveIntensity: 1.2, opacity: 0.5 });
      model.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    } else if (professor) {
      tintModel(model, { color: 0x6a35b0, amount: 0.45, emissive: 0x4b1f8a, emissiveIntensity: 0.75 });
      enableShadows(model);
    } else {
      tintModel(model, { color: 0x4a2a80, amount: 0.7, emissive: 0x2a0f4a, emissiveIntensity: 0.35 });
      enableShadows(model);
    }
    group.add(model);
    rec.model = model;
    rec.animator = createAnimator(model, gltf.animations);
    rec.mixer = rec.animator.mixer;
    rec.animator.play(professor ? 'Idle' : ghost ? 'Spellcasting' : 'Walking_A', 0);
  }).catch((err) => console.warn('Rogue_Hooded.glb failed to load:', err));

  rec.setCasting = (on) => {
    rec.casting = on;
    if (rec.animator) rec.animator.play(on ? 'Spellcasting' : 'Idle', 0.3);
  };

  rec.update = (dt, elapsed) => {
    if (rec.mixer) rec.mixer.update(dt);
    if (ghost) {
      group.position.y = 0.55 + Math.sin(elapsed * 1.5 + phase) * 0.18;
      group.rotation.y = face + Math.sin(elapsed * 0.5 + phase) * 0.3;
      if (rec.animator) rec.animator.play('Spellcasting', 0.3);
      if (rec.book) rec.book.rotation.y = elapsed * 0.8;
      return;
    }
    if (professor) {
      if (!rec.casting && rec.animator) rec.animator.play('Idle', 0.3);
      if (rec.book) {
        rec.book.position.y = 1.6 + Math.sin(elapsed * 2.2 + phase) * 0.08;
        rec.book.rotation.y = Math.sin(elapsed * 0.9 + phase) * 0.25;
      }
      return;
    }
    if (!rec.animator) return;
    // Slow patrol along X, casting when paused at the turns.
    rec.t += dt;
    const nx = rec.homeX + Math.sin(rec.t * 0.45) * 1.7;
    const nz = rec.homeZ + Math.cos(rec.t * 0.45) * 0.5;
    const dx = nx - group.position.x;
    const dz = nz - group.position.z;
    const moved = Math.hypot(dx, dz);
    group.position.x = nx;
    group.position.z = nz;
    const walking = moved > dt * 0.12;
    if (walking) {
      const target = Math.atan2(dx, dz);
      let diff = target - group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      group.rotation.y += diff * Math.min(1, dt * 6);
      rec.animator.play('Walking_A', 0.25);
    } else {
      rec.animator.play(Math.sin(rec.t * 1.3) > 0 ? 'Spellcasting' : 'Idle', 0.3);
    }
  };

  return rec;
}

export function buildProfessorMarker(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 3.95, z);
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xffe6a1, emissive: 0xffbf3d, emissiveIntensity: 2.4, roughness: 0.3 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), gemMat);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd47a, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  group.add(gem, ring);
  group.visible = false;
  return { group, gem, ring, baseY: 3.95 };
}
