/**
 * Shared helpers for procedural world building.
 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const ARENA_RADIUS = 24.2;

export function makeRng(seed) {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.05, ...opts });
}

export function glow(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

export function mesh(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerpAngle(a, b, t) {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + d * t;
}

/** Dispose geometries, materials and textures under a root object. */
export function disposeObject(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

/** Soft radial gradient texture used for ground mist patches. */
export function makeMistTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Add the shared light rig: one hemisphere, one directional and a few point lights. */
export function addLights(env, rig) {
  const hemi = new THREE.HemisphereLight(rig.hemiSky, rig.hemiGround, rig.hemiIntensity ?? 1);
  env.group.add(hemi);
  const dir = new THREE.DirectionalLight(rig.dirColor, rig.dirIntensity ?? 1.5);
  dir.position.set(...(rig.dirPos ?? [8, 20, 10]));
  env.group.add(dir);
  env.lights = { hemi, dir, points: [] };
  for (const p of rig.points ?? []) {
    const light = new THREE.PointLight(p.color, p.intensity, p.distance ?? 28, p.decay ?? 1.6);
    light.position.set(p.x, p.y, p.z);
    env.group.add(light);
    env.lights.points.push(light);
  }
}

/**
 * Ground disc, central path, glowing rings and the arena boundary ring.
 * Shared by all four themes so the playspace always reads the same.
 */
export function makeGround(env, { ground, path, accent, accentMuted }) {
  const outer = mesh(new THREE.CircleGeometry(150, 48), std(ground, { roughness: 0.96, metalness: 0 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.02;
  env.group.add(outer);

  const disc = mesh(new THREE.CircleGeometry(46, 72), std(ground, { roughness: 0.95, metalness: 0 }));
  disc.rotation.x = -Math.PI / 2;
  env.group.add(disc);

  const strip = mesh(
    new THREE.PlaneGeometry(5.2, 40),
    std(path, { roughness: 0.9, metalness: 0.02 }),
    0,
    0.012,
    -3
  );
  strip.rotation.x = -Math.PI / 2;
  env.group.add(strip);

  // Thin accent edges along the central path.
  const edgeMat = glow(accent, { transparent: true, opacity: 0.35, depthWrite: false });
  for (const side of [-1, 1]) {
    const edge = mesh(new THREE.PlaneGeometry(0.1, 40), edgeMat, side * 2.62, 0.014, -3);
    edge.rotation.x = -Math.PI / 2;
    env.group.add(edge);
  }

  for (const r of [8, 15, 22]) {
    const ring = mesh(
      new THREE.RingGeometry(r - 0.06, r + 0.06, 120),
      glow(accent, { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
      0,
      0.02,
      0
    );
    ring.rotation.x = -Math.PI / 2;
    env.group.add(ring);
  }

  // Arena edge.
  const boundary = mesh(
    new THREE.TorusGeometry(ARENA_RADIUS + 0.5, 0.065, 6, 160),
    glow(accentMuted ?? accent, { transparent: true, opacity: 0.65 })
  );
  boundary.rotation.x = Math.PI / 2;
  boundary.position.y = 0.12;
  env.group.add(boundary);

  // Low posts around the boundary so the edge is readable from any angle.
  const postMat = std(0x14101c, { roughness: 0.7 });
  const postCount = 24;
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 6), postMat, postCount);
  const caps = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    glow(accent, { transparent: true, opacity: 0.9 }),
    postCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * TAU + 0.13;
    const r = ARENA_RADIUS + 0.5;
    dummy.position.set(Math.cos(a) * r, 0.55, Math.sin(a) * r);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 1.18;
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  env.group.add(posts, caps);
}

/** A floating blob shadow that grounds a prop or character. */
export function blobShadow(radius = 0.7, opacity = 0.4) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  return m;
}
