/**
 * Procedural prop builders for mission items, torches, floating books, barrier.
 */
import * as THREE from 'three';
import { makeLabelSprite } from './world-core.js';

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function glowMat(color, emissive, intensity = 1.4) {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.15 });
}

export function buildBoardProp(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f3d, roughness: 0.9 });
  const board = new THREE.MeshStandardMaterial({ color: 0x6b4630, roughness: 0.85 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf1e4c2, roughness: 0.9 });
  group.add(box(0.18, 2.6, 0.18, wood, -1.05, 1.3, 0));
  group.add(box(0.18, 2.6, 0.18, wood, 1.05, 1.3, 0));
  group.add(box(2.7, 1.55, 0.16, board, 0, 2.15, 0));
  group.add(box(2.95, 0.16, 0.42, wood, 0, 3.02, 0));
  for (let i = 0; i < 3; i += 1) {
    group.add(box(0.6, 0.78, 0.03, paper, -0.8 + i * 0.8, 2.15 + (i === 1 ? 0.08 : 0), 0.1));
  }
  const label = makeLabelSprite('NOTICE BOARD', { scale: 0.95 });
  label.position.set(0, 3.7, 0);
  group.add(label);
  return { group };
}

export function buildCardProp(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a2c52, roughness: 0.85 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.95, 8), stone);
  pedestal.position.y = 0.48;
  group.add(pedestal);
  const spinner = new THREE.Group();
  spinner.position.y = 1.75;
  const cardMat = glowMat(0xfff1c4, 0xffc94d, 1.1);
  spinner.add(box(0.64, 0.44, 0.06, cardMat));
  spinner.add(box(0.16, 0.3, 0.07, glowMat(0x5b2a9d, 0x7a3dff, 0.7), -0.18, 0, 0.01));
  spinner.add(box(0.34, 0.05, 0.07, new THREE.MeshStandardMaterial({ color: 0x3a2c52 }), 0.12, 0.08, 0.01));
  spinner.add(box(0.28, 0.04, 0.07, new THREE.MeshStandardMaterial({ color: 0x3a2c52 }), 0.09, -0.04, 0.01));
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 6, 24), glowMat(0xffe6a1, 0xffc94d, 1.6));
  glow.rotation.x = Math.PI / 2;
  spinner.add(glow);
  group.add(spinner);
  const label = makeLabelSprite('STUDENT ID', { scale: 0.8 });
  label.position.set(0, 2.75, 0);
  group.add(label);
  return { group, spinner };
}

export function buildMarkerProp(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 0.07, item.z);
  const mat = glowMat(0xffd47a, 0xffb63d, 1.5);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.07, 8, 32), mat);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 6, 24), mat);
  inner.rotation.x = Math.PI / 2;
  group.add(inner);
  return { group, ring };
}

export function buildPageProp(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 1.25, item.z);
  const pageMat = glowMat(0xf6e8c6, 0xffcf70, 0.75);
  const page = box(0.56, 0.74, 0.035, pageMat);
  group.add(page);
  const ink = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.9 });
  for (let i = 0; i < 4; i += 1) group.add(box(0.36, 0.03, 0.01, ink, 0, 0.22 - i * 0.14, 0.026));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.025, 6, 24), glowMat(0xffe6a1, 0xffc94d, 1.5));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.55;
  group.add(ring);
  return { group, page };
}

export function buildKeyProp(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 1.3, item.z);
  const gold = glowMat(0xffe6a1, 0xffc94d, 1.5);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18), gold);
  bow.position.x = -0.3;
  const shaft = box(0.55, 0.085, 0.085, gold, 0.12, 0, 0);
  const toothA = box(0.09, 0.18, 0.085, gold, 0.34, -0.13, 0);
  const toothB = box(0.09, 0.13, 0.085, gold, 0.2, -0.1, 0);
  group.add(bow, shaft, toothA, toothB);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 6, 26), glowMat(0xc9a6ff, 0x9b5cff, 1.6));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.75;
  group.add(ring);
  return { group };
}

export function buildExitPortal(exit) {
  const group = new THREE.Group();
  group.position.set(exit.x, 0, -32.72);
  const frame = new THREE.MeshStandardMaterial({ color: 0x2a1d3f, roughness: 0.8 });
  group.add(box(0.42, 4.1, 0.5, frame, -1.45, 2.05, 0));
  group.add(box(0.42, 4.1, 0.5, frame, 1.45, 2.05, 0));
  group.add(box(3.5, 0.45, 0.55, frame, 0, 4.15, 0));
  const portalMat = new THREE.MeshBasicMaterial({ color: 0x6d3bb5, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.7), portalMat);
  portal.position.set(0, 2.05, 0.02);
  group.add(portal);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x9b5cff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 28), ringMat);
  ringA.position.set(0, 2.05, 0.08);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 24), ringMat);
  ringB.position.set(0, 2.05, 0.1);
  group.add(ringA, ringB);
  const label = makeLabelSprite('LIBRARY EXIT', { scale: 0.9 });
  label.position.set(0, 4.85, 0.1);
  group.add(label);
  return { group, portalMat, ringMat, ringA, ringB };
}

export function buildTorch(x, z, phase = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1226, roughness: 0.7, metalness: 0.3 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.2, 6), dark);
  post.position.y = 1.1;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.14, 0.3, 8), dark);
  bowl.position.y = 2.28;
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xb768ff });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xf4dcff });
  const flame = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), outerMat);
  flame.position.y = 2.68;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), innerMat);
  core.position.y = 2.72;
  group.add(post, bowl, flame, core);
  return { group, flame, core, phase };
}

export function buildFloatingBook(x, y, z, color, phase = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const coverMat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const pagesMat = new THREE.MeshStandardMaterial({ color: 0xf0e2bf, roughness: 0.9 });
  group.add(box(0.64, 0.88, 0.1, coverMat));
  group.add(box(0.56, 0.78, 0.09, pagesMat, 0.02, 0, 0.02));
  group.add(box(0.2, 0.2, 0.11, glowMat(0xffe6a1, 0xffc94d, 1.2), -0.1, 0.18, 0.01));
  group.rotation.set(0.2, phase, 0.12);
  return { group, baseY: y, phase };
}

export function buildBarrier() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xb066ff,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 7.2), mat);
  plane.position.set(0, 3.5, 16);
  group.add(plane);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xd9b3ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.55, 0.045, 6, 32), ringMat);
    ring.position.set(0, 3.5, 16.05);
    group.add(ring);
  }
  group.visible = false;
  return { group, mat };
}
