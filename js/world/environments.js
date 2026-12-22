/**
 * One environment builder, four themes:
 *   campus  - World 1, Enchanted Campus (purple twilight, gothic college)
 *   forest  - World 2, Forbidden Forest (twisted trees, green-purple fog, glowing mushrooms)
 *   shadow  - World 3, Shadow Kingdom (black castles, crystals, stormy sky)
 *   throne  - World 4, Witch Queen's Realm (crimson throne room)
 *
 * Every builder returns { group, obstacles, updates, boss?, bg, fogColor, fogDensity, lights }.
 * Obstacles are circle colliders { x, z, r } shared with the player controller.
 */
import * as THREE from 'three';
import {
  TAU,
  makeRng,
  std,
  glow,
  mesh,
  addLights,
  makeGround,
  makeMistTexture,
} from './helpers.js';

function baseEnv(bg, fogColor, fogDensity) {
  return {
    group: new THREE.Group(),
    obstacles: [],
    updates: [],
    boss: null,
    bossBaseY: 0,
    bossLight: null,
    bg,
    fogColor,
    fogDensity,
  };
}

/* ------------------------------------------------------------------ */
/*  WORLD 1 - THE ENCHANTED CAMPUS                                    */
/* ------------------------------------------------------------------ */

export function buildCampus() {
  const env = baseEnv(0x140a2c, 0x261548, 0.0155);
  const accent = 0xb36bff;
  const accent2 = 0xff62d6;

  makeGround(env, { ground: 0x2a2142, path: 0x3c2f5e, accent, accentMuted: 0x9a63ff });

  addLights(env, {
    hemiSky: 0xa98cff,
    hemiGround: 0x1a1230,
    hemiIntensity: 1.15,
    dirColor: 0xc7d5ff,
    dirIntensity: 1.8,
    dirPos: [10, 22, 12],
    points: [
      { color: 0xb36bff, intensity: 70, distance: 32, x: 0, y: 6.5, z: 8 },
      { color: 0xff5ad1, intensity: 130, distance: 38, x: 0, y: 9, z: -17 },
      { color: 0x6e8bff, intensity: 40, distance: 24, x: -15, y: 4.5, z: -6 },
    ],
  });

  /* ---- The gothic college on the northern edge ---- */
  const stone = std(0x1d1530, { roughness: 0.86 });
  const stone2 = std(0x2b2048, { roughness: 0.8 });
  const roofMat = std(0x130c24, { roughness: 0.72 });
  const winPink = glow(0xff7fe6);
  const winViolet = glow(0xa88bff);
  const gold = std(0x8f6b2c, { roughness: 0.45, metalness: 0.6 });

  const college = new THREE.Group();
  college.position.set(0, 0, -34);

  college.add(mesh(new THREE.BoxGeometry(24, 11, 7), stone, 0, 5.5, 0));
  college.add(mesh(new THREE.BoxGeometry(23, 0.7, 7.6), stone2, 0, 11.3, 0));
  // crenellations along the main hall
  for (let i = -6; i <= 6; i++) {
    college.add(mesh(new THREE.BoxGeometry(1.0, 0.9, 0.7), stone2, i * 1.85, 12.1, 3.3));
  }
  // central keep and spire
  college.add(mesh(new THREE.BoxGeometry(8, 23, 8), stone2, 0, 11.5, 0));
  college.add(mesh(new THREE.ConeGeometry(5.8, 12, 4), roofMat, 0, 29, 0, 0, Math.PI / 4, 0));
  college.add(mesh(new THREE.SphereGeometry(0.55, 10, 8), glow(0xff8df0), 0, 35.6, 0));
  // side towers
  for (const side of [-1, 1]) {
    college.add(mesh(new THREE.BoxGeometry(5.6, 17, 6), stone2, side * 10, 8.5, 0));
    college.add(mesh(new THREE.ConeGeometry(4.3, 9, 4), roofMat, side * 10, 21.5, 0, 0, Math.PI / 4, 0));
    college.add(mesh(new THREE.BoxGeometry(2.2, 13, 2.2), stone, side * 14.2, 6.5, 1.5));
    college.add(mesh(new THREE.ConeGeometry(1.9, 5, 4), roofMat, side * 14.2, 15.5, 0, 0, Math.PI / 4, 0));
    college.add(mesh(new THREE.BoxGeometry(0.9, 1.5, 0.4), gold, side * 3.1, 4.6, 3.5));
  }

  // Giant glowing gate at the front (+z face).
  const gateFrame = new THREE.Group();
  gateFrame.position.set(0, 0, 3.6);
  gateFrame.add(mesh(new THREE.BoxGeometry(0.9, 8.4, 1.1), stone, -2.7, 4.2, 0));
  gateFrame.add(mesh(new THREE.BoxGeometry(0.9, 8.4, 1.1), stone, 2.7, 4.2, 0));
  gateFrame.add(mesh(new THREE.BoxGeometry(6.4, 0.9, 1.1), stone, 0, 8.7, 0));
  gateFrame.add(mesh(new THREE.PlaneGeometry(4.4, 7.6), glow(0xff8df0, { transparent: true, opacity: 0.82 }), 0, 4.2, 0.02));
  gateFrame.add(mesh(new THREE.PlaneGeometry(3.0, 6.2), glow(0xffd6fb, { transparent: true, opacity: 0.5 }), 0, 4.0, 0.04));
  // arch over the gate
  gateFrame.add(mesh(new THREE.ConeGeometry(3.9, 3.2, 4), roofMat, 0, 10.6, 0, 0, Math.PI / 4, 0));
  college.add(gateFrame);

  // Glowing windows across the facade.
  const addWindow = (x, y, w = 0.72, h = 1.7, mat = winPink) => {
    college.add(mesh(new THREE.PlaneGeometry(w, h), mat, x, y, 3.53));
    college.add(mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.12), stone2, x, y, 3.46));
  };
  for (const wx of [-9.2, -7.0, -4.8, 4.8, 7.0, 9.2]) {
    for (const wy of [5.2, 8.4]) addWindow(wx, wy, 0.75, 1.7, wx === 4.8 || wx === -7.0 ? winViolet : winPink);
  }
  for (const wx of [-2.1, 2.1]) {
    for (const wy of [13.5, 18.5, 23]) addWindow(wx, wy, 0.8, 2.0, winPink);
  }
  for (const side of [-1, 1]) {
    for (const wy of [10, 14]) {
      college.add(mesh(new THREE.PlaneGeometry(0.7, 1.6), winViolet, side * 10, wy, 3.05));
    }
  }
  college.add(mesh(new THREE.CircleGeometry(1.5, 24), glow(0xffb3f4, { transparent: true, opacity: 0.9 }), 0, 25.5, 4.04));
  college.add(mesh(new THREE.TorusGeometry(1.7, 0.14, 8, 28), winPink, 0, 25.5, 4.06));
  env.group.add(college);

  /* ---- Pillars (colliders) with floating orbs ---- */
  const pillars = [
    [-7.5, 12.5],
    [7.5, 12.5],
    [-11.5, 0.5],
    [11.5, 0.5],
    [-19, 6.5],
    [19, 6.5],
    [-19, -8.5],
    [19, -8.5],
  ];
  const columnMat = std(0x2c2148, { roughness: 0.78 });
  const orbs = [];
  pillars.forEach(([x, z], i) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.add(mesh(new THREE.BoxGeometry(1.9, 0.5, 1.9), stone, 0, 0.25, 0));
    p.add(mesh(new THREE.CylinderGeometry(0.58, 0.72, 5.0, 10), columnMat, 0, 3.0, 0));
    p.add(mesh(new THREE.BoxGeometry(1.7, 0.35, 1.7), stone, 0, 5.65, 0));
    const orb = mesh(new THREE.SphereGeometry(0.32, 14, 10), glow(i % 2 ? accent2 : accent), 0, 6.4, 0);
    orbs.push({ orb, base: 6.4, phase: i * 1.3 });
    p.add(orb);
    env.group.add(p);
    env.obstacles.push({ x, z, r: 1.05 });
  });
  env.updates.push((t) => {
    for (const o of orbs) {
      o.orb.position.y = o.base + Math.sin(t * 1.6 + o.phase) * 0.18;
    }
  });

  /* ---- Floating spellbooks ---- */
  const rng = makeRng(11);
  const bookColors = [0x5b2ea6, 0x8c1f6a, 0x2a3f8f];
  const books = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const color = bookColors[i % bookColors.length];
    const cover = mesh(new THREE.BoxGeometry(0.78, 0.1, 1.0), std(color, { roughness: 0.6, emissive: color, emissiveIntensity: 0.25 }));
    const pages = mesh(new THREE.BoxGeometry(0.7, 0.12, 0.9), std(0xf0e2c4, { roughness: 0.9 }), 0.0, 0.0, 0.04);
    const rune = mesh(new THREE.PlaneGeometry(0.4, 0.4), glow(accent, { side: THREE.DoubleSide }), 0, 0.062, 0);
    rune.rotation.x = -Math.PI / 2;
    g.add(cover, pages, rune);
    const a = rng() * TAU;
    const r = 11 + rng() * 10;
    const baseY = 3.4 + rng() * 4.2;
    g.position.set(Math.cos(a) * r, baseY, Math.sin(a) * r);
    g.scale.setScalar(0.75 + rng() * 0.5);
    g.rotation.set(rng() * 0.6 - 0.3, rng() * TAU, rng() * 0.6 - 0.3);
    env.group.add(g);
    books.push({ g, baseY, phase: rng() * TAU, spin: 0.25 + rng() * 0.35 });
  }
  env.updates.push((t, dt) => {
    for (const b of books) {
      b.g.position.y = b.baseY + Math.sin(t * 0.8 + b.phase) * 0.4;
      b.g.rotation.y += dt * b.spin;
    }
  });

  /* ---- Path lanterns ---- */
  for (const [x, z] of [[-3.5, 11], [3.5, 11], [-3.5, 5], [3.5, 5], [-3.5, -1], [3.5, -1]]) {
    env.group.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.5, 6), std(0x1a132c), x, 0.75, z));
    env.group.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), glow(i2Color(x, z)), x, 1.62, z));
  }

  return env;
}

function i2Color(x, z) {
  return (Math.round(x) + Math.round(z)) % 2 === 0 ? 0xff7fe6 : 0xb388ff;
}

/* ------------------------------------------------------------------ */
/*  WORLD 2 - THE FORBIDDEN FOREST                                    */
/* ------------------------------------------------------------------ */

export function buildForest() {
  const env = baseEnv(0x0c1714, 0x232042, 0.017);
  const accent = 0x66ff9e;
  const accent2 = 0xc06bff;

  makeGround(env, { ground: 0x11241b, path: 0x1a2f26, accent, accentMuted: 0x7b5bd6 });

  addLights(env, {
    hemiSky: 0x9dffcf,
    hemiGround: 0x1a1026,
    hemiIntensity: 0.95,
    dirColor: 0xb9ffd9,
    dirIntensity: 1.35,
    dirPos: [-8, 18, 6],
    points: [
      { color: 0x55ff99, intensity: 45, distance: 18, x: -10, y: 2.6, z: 5 },
      { color: 0xc06bff, intensity: 60, distance: 20, x: 10, y: 2.6, z: 4 },
      { color: 0x55ff99, intensity: 60, distance: 22, x: 0, y: 3.2, z: -9 },
      { color: 0xc06bff, intensity: 40, distance: 18, x: 0, y: 3.0, z: 14 },
    ],
  });

  /* ---- Glowing moss patches ---- */
  const rng = makeRng(23);
  const patchColors = [0x1f1438, 0x123326, 0x261b44, 0x0f2c20];
  for (let i = 0; i < 16; i++) {
    const r = 1.8 + rng() * 3.2;
    const a = rng() * TAU;
    const d = 5 + rng() * 18;
    const patch = mesh(
      new THREE.CircleGeometry(r, 20),
      glow(patchColors[i % patchColors.length], { transparent: true, opacity: 0.62, depthWrite: false }),
      Math.cos(a) * d,
      0.016 + i * 0.0004,
      Math.sin(a) * d
    );
    patch.rotation.x = -Math.PI / 2;
    env.group.add(patch);
  }

  /* ---- Twisted trees ---- */
  const trunkMat = std(0x241b2b, { roughness: 0.95 });
  const leafMatA = std(0x153425, { roughness: 0.92 });
  const leafMatB = std(0x221a3e, { roughness: 0.92 });

  function makeTree(x, z, scale, inner) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    let cx = 0;
    let cy = 0;
    let cz = 0;
    const heights = [3.4, 2.8, 2.2];
    const radii = [0.5, 0.36, 0.24];
    for (let i = 0; i < 3; i++) {
      const h = heights[i];
      const tx = (rng() - 0.5) * (0.28 + i * 0.18);
      const tz = (rng() - 0.5) * (0.28 + i * 0.18);
      const seg = mesh(
        new THREE.CylinderGeometry(radii[i] * 0.72, radii[i], h, 6),
        trunkMat,
        cx,
        cy + h / 2,
        cz,
        tx,
        rng() * TAU,
        tz
      );
      g.add(seg);
      cx += -Math.sin(tz) * h * 0.55;
      cy += Math.cos(tx) * Math.cos(tz) * h * 0.96;
      cz += Math.sin(tx) * h * 0.55;
    }
    const blobs = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < blobs; i++) {
      const blob = mesh(
        new THREE.IcosahedronGeometry(1.5 + rng() * 0.6, 0),
        i % 2 ? leafMatB : leafMatA,
        cx + (rng() - 0.5) * 1.8,
        cy + 0.5 + rng() * 0.9,
        cz + (rng() - 0.5) * 1.8,
        rng() * 3,
        rng() * 3,
        rng() * 3
      );
      blob.scale.y = 0.8;
      g.add(blob);
    }
    // A couple of dangling twisting branches.
    for (let i = 0; i < 2; i++) {
      const branch = mesh(
        new THREE.ConeGeometry(0.2, 2.3, 5),
        trunkMat,
        cx + (rng() - 0.5) * 1.6,
        cy * 0.62,
        cz + (rng() - 0.5) * 1.6,
        0.9 + rng() * 0.8,
        rng() * TAU,
        (rng() - 0.5) * 0.9
      );
      g.add(branch);
    }
    env.group.add(g);
    if (inner) env.obstacles.push({ x, z, r: 0.55 * scale + 0.4 });
  }

  // Perimeter forest wall (outside the arena).
  const perimeterCount = 44;
  for (let i = 0; i < perimeterCount; i++) {
    const a = (i / perimeterCount) * TAU + (rng() - 0.5) * 0.12;
    const r = 27 + rng() * 6;
    makeTree(Math.cos(a) * r, Math.sin(a) * r, 1.15 + rng() * 0.6, false);
  }
  // Inner twisted trees (colliders). Kept clear of every mission spot.
  const innerTrees = [
    [-6, 12],
    [8, 13],
    [-17, 3],
    [17, 2],
    [-7, -3],
    [8, -2],
    [-16, -12],
    [16, -12],
    [-3, -16],
    [5, -17],
  ];
  for (const [x, z] of innerTrees) makeTree(x, z, 0.95 + rng() * 0.25, true);

  /* ---- Glowing mushrooms (instanced) ---- */
  const clearSpots = [
    [-12, 6],
    [12, 6],
    [-7, -10],
    [0, 3],
    [0, -5],
    [0, 15],
    [0, -12.5],
  ];
  const clusters = [];
  let guard = 0;
  while (clusters.length < 20 && guard < 400) {
    guard++;
    const a = rng() * TAU;
    const d = 4 + rng() * 19;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.abs(x) < 3.4 && z > -20) continue; // keep the central path readable
    if (clearSpots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 2.8)) continue;
    if (innerTrees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 2.0)) continue;
    clusters.push({ x, z });
  }

  const stemGeo = new THREE.CylinderGeometry(0.08, 0.16, 0.55, 6);
  const stemMat = std(0xd6e6cf, { roughness: 0.7, emissive: 0x2a4a38, emissiveIntensity: 0.35 });
  const capGeo = new THREE.SphereGeometry(0.42, 8, 5, 0, TAU, 0, Math.PI * 0.56);
  const capGreen = std(0x55ff9a, { emissive: 0x3dff86, emissiveIntensity: 1.25, roughness: 0.5 });
  const capPurple = std(0xc06bff, { emissive: 0xa855ff, emissiveIntensity: 1.25, roughness: 0.5 });

  const stems = [];
  const capsG = [];
  const capsP = [];
  const dummy = new THREE.Object3D();
  for (const c of clusters) {
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const ox = (rng() - 0.5) * 1.9;
      const oz = (rng() - 0.5) * 1.9;
      const s = 0.6 + rng() * 0.9;
      dummy.position.set(c.x + ox, 0.27 * s, c.z + oz);
      dummy.rotation.set((rng() - 0.5) * 0.3, rng() * TAU, (rng() - 0.5) * 0.3);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      stems.push(dummy.matrix.clone());
      dummy.position.y = 0.52 * s;
      dummy.updateMatrix();
      (rng() < 0.5 ? capsG : capsP).push(dummy.matrix.clone());
    }
  }
  const addInstanced = (geo, mat, matrices) => {
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    env.group.add(im);
  };
  addInstanced(stemGeo, stemMat, stems);
  addInstanced(capGeo, capGreen, capsG);
  addInstanced(capGeo, capPurple, capsP);

  /* ---- Spores / fireflies ---- */
  const sporeCount = 220;
  const spos = new Float32Array(sporeCount * 3);
  const scol = new Float32Array(sporeCount * 3);
  const cGreen = new THREE.Color(0x7dffb2);
  const cPurple = new THREE.Color(0xc98bff);
  for (let i = 0; i < sporeCount; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * 25;
    spos[i * 3] = Math.cos(a) * d;
    spos[i * 3 + 1] = 0.5 + rng() * 7.5;
    spos[i * 3 + 2] = Math.sin(a) * d;
    const col = i % 2 ? cGreen : cPurple;
    scol[i * 3] = col.r;
    scol[i * 3 + 1] = col.g;
    scol[i * 3 + 2] = col.b;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  sporeGeo.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  const spores = new THREE.Points(
    sporeGeo,
    new THREE.PointsMaterial({
      size: 0.17,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  env.group.add(spores);

  /* ---- Green-purple ground mist ---- */
  const mistTex = makeMistTexture();
  const mists = [];
  const mistDefs = [
    [-8, 7, 24, 0x58ff9a],
    [9, 3, 22, 0xb86bff],
    [0, -9, 26, 0x58ff9a],
    [-13, -8, 20, 0xb86bff],
    [11, 13, 20, 0x58ff9a],
    [-4, 19, 18, 0xb86bff],
  ];
  for (const [x, z, size, color] of mistDefs) {
    const m = mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
      x,
      0.55 + rng() * 0.3,
      z
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rng() * TAU;
    m.renderOrder = -1;
    env.group.add(m);
    mists.push({ m, spin: (rng() - 0.5) * 0.12 });
  }

  env.updates.push((t, dt) => {
    spores.rotation.y += dt * 0.03;
    spores.position.y = Math.sin(t * 0.5) * 0.35;
    for (const s of mists) {
      s.m.rotation.z += dt * s.spin;
      s.m.material.opacity = 0.24 + Math.sin(t * 0.6 + s.m.position.x) * 0.07;
    }
  });

  return env;
}

/* ------------------------------------------------------------------ */
/*  WORLD 3 - THE SHADOW KINGDOM                                      */
/* ------------------------------------------------------------------ */

export function buildShadow() {
  const env = baseEnv(0x060812, 0x0b0e1d, 0.0165);
  const accent = 0x6be6ff;
  const accent2 = 0xa26bff;

  makeGround(env, { ground: 0x0f101b, path: 0x171a2a, accent, accentMuted: 0x7f7bff });

  addLights(env, {
    hemiSky: 0x7f8cff,
    hemiGround: 0x0a0a14,
    hemiIntensity: 0.85,
    dirColor: 0xa9bcff,
    dirIntensity: 1.25,
    dirPos: [-10, 22, 8],
    points: [
      { color: 0x58e6ff, intensity: 65, distance: 24, x: -10, y: 3.2, z: 5 },
      { color: 0xa26bff, intensity: 75, distance: 26, x: 10, y: 3.2, z: 4 },
      { color: 0x58e6ff, intensity: 95, distance: 30, x: 0, y: 4.2, z: -11 },
    ],
  });

  const rng = makeRng(37);
  const black = std(0x0b0c16, { roughness: 0.9, metalness: 0.15 });
  const dark = std(0x131525, { roughness: 0.82, metalness: 0.1 });
  const winCyan = glow(0x6be6ff);
  const winViolet = glow(0xb388ff);

  /* ---- Arcane cracks across the ground ---- */
  const crackMat = glow(0x6be6ff, { transparent: true, opacity: 0.32, depthWrite: false });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + rng() * 0.4;
    const len = 7 + rng() * 7;
    const crack = mesh(new THREE.PlaneGeometry(0.1, len), crackMat, Math.cos(a) * 13, 0.018, Math.sin(a) * 13);
    crack.rotation.set(-Math.PI / 2, 0, -a + Math.PI / 2 + (rng() - 0.5) * 0.5);
    env.group.add(crack);
  }

  /* ---- Black castle skyline on the northern rim ---- */
  const castle = new THREE.Group();
  castle.position.set(0, 0, -31);
  const wall = mesh(new THREE.BoxGeometry(58, 8, 2.6), black, 0, 4, 0);
  castle.add(wall);
  for (let i = -14; i <= 14; i++) {
    castle.add(mesh(new THREE.BoxGeometry(1.5, 1.1, 1.4), black, i * 2.05, 8.5, 0.7));
  }
  const towers = [
    [-24, -3, 18, 5],
    [-13, -3, 25, 5.5],
    [0, -5, 31, 7],
    [13, -3, 25, 5.5],
    [24, -3, 18, 5],
    [-32, 8, 15, 4.5],
    [32, 8, 15, 4.5],
  ];
  for (const [x, z, h, w] of towers) {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    t.add(mesh(new THREE.BoxGeometry(w, h, w), black, 0, h / 2, 0));
    t.add(mesh(new THREE.BoxGeometry(w * 1.16, 1.0, w * 1.16), dark, 0, h, 0));
    t.add(mesh(new THREE.BoxGeometry(w * 0.78, 3.2, w * 0.78), dark, 0, h + 2.0, 0));
    t.add(mesh(new THREE.ConeGeometry(w * 0.72, 6.5, 4), black, 0, h + 6.8, 0, 0, Math.PI / 4, 0));
    t.add(mesh(new THREE.SphereGeometry(0.28, 8, 6), winCyan, 0, h + 10.4, 0));
    const rows = Math.max(2, Math.floor(h / 6));
    for (let r = 0; r < rows; r++) {
      const wy = 4 + r * 5.2;
      for (const wx of [-w * 0.22, w * 0.22]) {
        t.add(mesh(new THREE.PlaneGeometry(0.62, 1.5), (r + Math.round(wx)) % 2 ? winCyan : winViolet, wx, wy, w / 2 + 0.02));
      }
    }
    castle.add(t);
  }
  env.group.add(castle);

  /* ---- Crystal clusters (inner ones are colliders) ---- */
  const crystalCyan = std(0x63e8ff, {
    emissive: 0x38d6ff,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.2,
    flatShading: true,
  });
  const crystalViolet = std(0xa879ff, {
    emissive: 0x8c55ff,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.2,
    flatShading: true,
  });
  const crystalGeo = new THREE.OctahedronGeometry(0.7, 0);
  const shardGeo = new THREE.OctahedronGeometry(0.32, 0);
  const crystals = [];

  function makeCrystalCluster(x, z, scale, withCollider) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const make = (mat, px, py, pz, sx, sy, tilt) => {
      const c = mesh(crystalGeo, mat, px, py, pz, tilt, rng() * TAU, tilt * 0.7);
      c.scale.set(sx, sy, sx);
      g.add(c);
      crystals.push({ c, phase: rng() * TAU, baseY: py });
    };
    make(crystalCyan, 0, 1.55, 0, 1.0, 2.5, (rng() - 0.5) * 0.2);
    make(crystalViolet, 0.72, 0.85, 0.24, 0.62, 1.5, 0.4);
    make(rng() < 0.5 ? crystalCyan : crystalViolet, -0.66, 0.75, -0.22, 0.55, 1.3, -0.45);
    // little shards at the base
    for (let i = 0; i < 4; i++) {
      const s = mesh(shardGeo, i % 2 ? crystalViolet : crystalCyan, (rng() - 0.5) * 2.0, 0.22, (rng() - 0.5) * 2.0, rng() * 0.6, rng() * TAU, rng() * 0.6);
      s.scale.y = 1.8;
      g.add(s);
    }
    env.group.add(g);
    if (withCollider) env.obstacles.push({ x, z, r: 1.0 * scale });
  }

  const innerCrystals = [
    [-9, 12],
    [9, 12],
    [-18, 4],
    [18, 5],
    [-8, -4],
    [8, -3],
    [-17, -12],
    [17, -11],
    [-2, -17],
    [4, -16],
  ];
  for (const [x, z] of innerCrystals) makeCrystalCluster(x, z, 0.95 + rng() * 0.15, true);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + rng() * 0.15;
    const r = 27 + rng() * 6;
    makeCrystalCluster(Math.cos(a) * r, Math.sin(a) * r, 1.3 + rng() * 1.1, false);
  }

  /* ---- Storm rain ---- */
  const dropCount = 420;
  const rpos = new Float32Array(dropCount * 6);
  const drops = [];
  for (let i = 0; i < dropCount; i++) {
    const d = {
      x: (rng() - 0.5) * 66,
      y: rng() * 24,
      z: (rng() - 0.5) * 66,
      len: 0.7 + rng() * 0.8,
      speed: 24 + rng() * 14,
    };
    drops.push(d);
    writeDrop(rpos, i, d);
  }
  function writeDrop(arr, i, d) {
    arr[i * 6] = d.x;
    arr[i * 6 + 1] = d.y;
    arr[i * 6 + 2] = d.z;
    arr[i * 6 + 3] = d.x + 0.12;
    arr[i * 6 + 4] = d.y - d.len;
    arr[i * 6 + 5] = d.z;
  }
  const rainGeo = new THREE.BufferGeometry();
  const rainAttr = new THREE.BufferAttribute(rpos, 3);
  rainAttr.setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', rainAttr);
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({
      color: 0x9fb4ff,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  env.group.add(rain);

  /* ---- Lightning ---- */
  const flashLight = new THREE.PointLight(0xcfe0ff, 0, 120, 1.3);
  flashLight.position.set(-12, 26, -12);
  env.group.add(flashLight);
  let nextFlash = 2.5 + rng() * 3;
  let flashT = 0;

  env.updates.push((t, dt) => {
    for (let i = 0; i < dropCount; i++) {
      const d = drops[i];
      d.y -= d.speed * dt;
      if (d.y < 0.1) {
        d.y = 22 + rng() * 4;
        d.x = (rng() - 0.5) * 66;
        d.z = (rng() - 0.5) * 66;
      }
      writeDrop(rpos, i, d);
    }
    rainAttr.needsUpdate = true;

    if (t > nextFlash && flashT <= 0) {
      flashT = 0.32;
      nextFlash = t + 4 + rng() * 5;
    }
    if (flashT > 0) {
      flashT -= dt;
      const k = Math.max(flashT, 0) / 0.32;
      flashLight.intensity = 900 * k * (Math.sin(t * 80) > 0 ? 1 : 0.3);
    } else {
      flashLight.intensity = 0;
    }

    for (const c of crystals) {
      c.c.position.y = c.baseY + Math.sin(t * 1.1 + c.phase) * 0.05 * c.baseY;
    }
  });

  return env;
}

/* ------------------------------------------------------------------ */
/*  WORLD 4 - THE WITCH QUEEN'S REALM                                 */
/* ------------------------------------------------------------------ */

function buildBoss() {
  const g = new THREE.Group();
  const gownMat = std(0x8e1230, { roughness: 0.5, emissive: 0x3a0410, emissiveIntensity: 0.65 });
  const darkMat = std(0x1c0910, { roughness: 0.6, metalness: 0.25 });
  const goldMat = std(0xd6a13a, { roughness: 0.35, metalness: 0.7, emissive: 0x4a2f08, emissiveIntensity: 0.4 });
  const skinMat = std(0xe9d9e6, { roughness: 0.8, emissive: 0x3a2233, emissiveIntensity: 0.25 });
  const hairMat = std(0x16101c, { roughness: 0.85 });

  // Gown
  g.add(mesh(new THREE.CylinderGeometry(0.34, 1.18, 3.2, 12), gownMat, 0, 1.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.6, 1.2, 0.25, 12), goldMat, 0, 0.12, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.37, 0.4, 0.3, 12), goldMat, 0, 3.1, 0));
  // High collar wings behind the shoulders
  for (const side of [-1, 1]) {
    const wing = mesh(new THREE.BoxGeometry(0.1, 1.15, 0.7), darkMat, side * 0.62, 3.95, -0.28, -0.2, 0, side * 0.38);
    g.add(wing);
    // Shoulder pauldrons
    const pad = mesh(new THREE.SphereGeometry(0.34, 10, 8), darkMat, side * 0.62, 3.42, 0);
    pad.scale.set(1.15, 0.8, 1);
    g.add(pad);
  }
  // Crossed collar front
  g.add(mesh(new THREE.BoxGeometry(0.16, 1.0, 0.1), goldMat, 0.2, 3.5, 0.3, 0, 0, 0.45));
  g.add(mesh(new THREE.BoxGeometry(0.16, 1.0, 0.1), goldMat, -0.2, 3.5, 0.3, 0, 0, -0.45));

  // Arms
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 1.35, 8), gownMat, 0.78, 2.85, 0.14, 0.25, 0, 0.22));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 1.3, 8), gownMat, -0.78, 2.9, 0.16, -0.3, 0, -0.2));
  g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), skinMat, 0.92, 2.22, 0.34));
  g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), skinMat, -0.9, 2.3, 0.44));

  // Head, hair and crown
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.25, 8), skinMat, 0, 3.72, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), skinMat, 0, 4.0, 0.02));
  const hairTop = mesh(new THREE.SphereGeometry(0.33, 14, 10, 0, TAU, 0, Math.PI * 0.62), hairMat, 0, 4.05, -0.03);
  hairTop.rotation.x = -0.25;
  g.add(hairTop);
  g.add(mesh(new THREE.BoxGeometry(0.56, 1.5, 0.24), hairMat, 0, 3.45, -0.26));
  // Glowing eyes
  for (const side of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), glow(0xff3b5c), side * 0.11, 4.03, 0.29));
  }
  // Crown
  g.add(mesh(new THREE.CylinderGeometry(0.27, 0.32, 0.22, 10), goldMat, 0, 4.36, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.42, 4), goldMat, Math.cos(a) * 0.24, 4.66, Math.sin(a) * 0.24));
  }
  g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(0xff5a7a), 0, 4.92, 0));

  // Staff with a crimson orb
  const staff = new THREE.Group();
  staff.position.set(-1.02, 0, 0.3);
  staff.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 4.4, 6), darkMat, 0, 2.2, 0));
  const staffOrb = mesh(new THREE.SphereGeometry(0.28, 14, 10), glow(0xff4d6d), 0, 4.62, 0);
  staff.add(staffOrb);
  staff.add(mesh(new THREE.TorusGeometry(0.36, 0.05, 6, 20), goldMat, 0, 4.62, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    staff.add(mesh(new THREE.ConeGeometry(0.06, 0.36, 4), goldMat, Math.cos(a) * 0.36, 4.62, Math.sin(a) * 0.36, Math.PI / 2, 0, -a + Math.PI / 2));
  }
  staff.userData.orb = staffOrb;
  g.add(staff);
  g.userData.staffOrb = staffOrb;

  return g;
}

export function buildThrone() {
  const env = baseEnv(0x12040a, 0x2b0712, 0.015);
  const accent = 0xff4f6d;
  const accent2 = 0xffc36b;

  makeGround(env, { ground: 0x1b0a11, path: 0x3a0b16, accent, accentMuted: 0xd24a63 });

  addLights(env, {
    hemiSky: 0xff9a9a,
    hemiGround: 0x18060c,
    hemiIntensity: 0.8,
    dirColor: 0xffc2b8,
    dirIntensity: 1.2,
    dirPos: [0, 20, 8],
    points: [
      { color: 0xff334f, intensity: 60, distance: 28, x: 0, y: 5, z: 5 },
      { color: 0xff334f, intensity: 95, distance: 28, x: 0, y: 6, z: -14 },
      { color: 0xffa24a, intensity: 45, distance: 22, x: -11, y: 4, z: 0 },
      { color: 0xff4f9b, intensity: 45, distance: 22, x: 11, y: 4, z: 0 },
    ],
  });

  const rng = makeRng(53);
  const marble = std(0x241019, { roughness: 0.55, metalness: 0.15 });
  const darkStone = std(0x150810, { roughness: 0.7 });
  const goldMat = std(0xc7943a, { roughness: 0.35, metalness: 0.7, emissive: 0x3a2408, emissiveIntensity: 0.4 });
  const crimson = std(0x8f1230, { roughness: 0.7, emissive: 0x3a0410, emissiveIntensity: 0.5 });

  /* ---- Crimson carpet: gold edging along the central path ---- */
  for (const side of [-1, 1]) {
    env.group.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 34), goldMat, side * 2.62, 0.04, -2));
  }
  // Carpet runes
  for (let i = 0; i < 6; i++) {
    const rune = mesh(
      new THREE.RingGeometry(0.55, 0.63, 20),
      glow(0xff5d7a, { transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      0,
      0.025,
      11 - i * 4.6
    );
    rune.rotation.x = -Math.PI / 2;
    env.group.add(rune);
  }

  /* ---- Back wall, stained glass and rose window ---- */
  env.group.add(mesh(new THREE.BoxGeometry(76, 26, 2), std(0x10050a, { roughness: 0.9 }), 0, 13, -26.4));
  const glassColors = [0xff3f63, 0xff7a9a, 0xffb04a, 0xd63cff];
  const glassXs = [-14.5, -10.2, -5.9, 5.9, 10.2, 14.5];
  glassXs.forEach((gx, i) => {
    const color = glassColors[i % glassColors.length];
    env.group.add(mesh(new THREE.BoxGeometry(2.9, 8.6, 0.24), goldMat, gx, 7.2, -25.25));
    env.group.add(mesh(new THREE.PlaneGeometry(2.3, 7.9), glow(color, { transparent: true, opacity: 0.9 }), gx, 7.2, -25.1));
    env.group.add(mesh(new THREE.PlaneGeometry(0.16, 7.9), glow(0x1c0810), gx, 7.2, -25.07));
    env.group.add(mesh(new THREE.PlaneGeometry(2.3, 0.16), glow(0x1c0810), gx, 7.2, -25.07));
    env.group.add(mesh(new THREE.ConeGeometry(1.45, 1.9, 4), glow(color, { transparent: true, opacity: 0.9 }), gx, 12.15, -25.1, 0, 0, Math.PI / 4));
  });
  env.group.add(mesh(new THREE.CircleGeometry(2.5, 28), goldMat, 0, 15.2, -25.25));
  const rose = mesh(new THREE.CircleGeometry(2.05, 28), glow(0xff6b8a), 0, 15.2, -25.1);
  env.group.add(rose);
  const roseInner = mesh(new THREE.RingGeometry(0.7, 0.92, 24), glow(0xffd39a, { side: THREE.DoubleSide }), 0, 15.2, -25.06);
  env.group.add(roseInner);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const ray = mesh(new THREE.BoxGeometry(0.1, 1.9, 0.04), glow(0x3a0b16), 0, 15.2, -25.04);
    ray.position.x = Math.cos(a) * 1.45;
    ray.position.y = 15.2 + Math.sin(a) * 1.45;
    ray.rotation.z = a - Math.PI / 2;
    env.group.add(ray);
  }

  /* ---- Pillars (inner ones are colliders) ---- */
  const pillarPositions = [
    [-9, 12],
    [9, 12],
    [-15, 5],
    [15, 5],
    [-15, -5],
    [15, -5],
    [-7, -13],
    [7, -13],
  ];
  const flames = [];

  function makePillar(x, z, height, collider, scale = 1) {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.scale.setScalar(scale);
    p.add(mesh(new THREE.BoxGeometry(1.9, 0.6, 1.9), darkStone, 0, 0.3, 0));
    p.add(mesh(new THREE.CylinderGeometry(0.6, 0.78, height, 10), marble, 0, height / 2 + 0.6, 0));
    p.add(mesh(new THREE.BoxGeometry(1.75, 0.4, 1.75), goldMat, 0, height + 0.8, 0));
    p.add(mesh(new THREE.CylinderGeometry(0.55, 0.3, 0.35, 8), goldMat, 0, height + 1.17, 0));
    const flame = mesh(new THREE.ConeGeometry(0.24, 0.8, 6), glow(0xff8a4a), 0, height + 1.75, 0);
    flames.push({ flame, phase: x * 0.7 + z * 0.3, base: height + 1.75 });
    p.add(flame);
    env.group.add(p);
    if (collider) env.obstacles.push({ x, z, r: 1.05 * scale });
  }

  for (const [x, z] of pillarPositions) makePillar(x, z, 8.2, true);
  // Decorative outer colonnade (outside the arena).
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    makePillar(Math.cos(a) * 29, Math.sin(a) * 29, 12, false, 1.35);
  }

  /* ---- Floating candelabras ---- */
  const chandeliers = [];
  for (const [cx, cz] of [[-8, 6], [8, 6]]) {
    const ch = new THREE.Group();
    ch.position.set(cx, 9.2, cz);
    ch.add(mesh(new THREE.TorusGeometry(1.7, 0.09, 8, 28), goldMat, 0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ch.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.32, 5), std(0xf0e2c4), Math.cos(a) * 1.7, 0.25, Math.sin(a) * 1.7));
      ch.add(mesh(new THREE.ConeGeometry(0.1, 0.32, 5), glow(0xffb04a), Math.cos(a) * 1.7, 0.58, Math.sin(a) * 1.7));
    }
    env.group.add(ch);
    chandeliers.push(ch);
  }

  /* ---- Dais and throne ---- */
  const throne = new THREE.Group();
  throne.position.set(0, 0, -19.6);
  throne.add(mesh(new THREE.BoxGeometry(9.5, 0.5, 7.5), darkStone, 0, 0.25, 0));
  throne.add(mesh(new THREE.BoxGeometry(7.2, 0.5, 5.8), marble, 0, 0.75, -0.4));
  throne.add(mesh(new THREE.BoxGeometry(5.0, 0.5, 4.2), darkStone, 0, 1.25, -0.8));
  // stair runner
  for (const [w, d, y, z] of [[2.6, 7.6, 0.53, 0], [2.6, 5.9, 1.03, -0.4], [2.6, 4.3, 1.53, -0.8]]) {
    throne.add(mesh(new THREE.BoxGeometry(w, 0.06, d), crimson, 0, y, z));
  }
  // Chair
  const chairZ = -1.4;
  throne.add(mesh(new THREE.BoxGeometry(2.7, 1.15, 2.2), darkStone, 0, 2.1, chairZ));
  throne.add(mesh(new THREE.BoxGeometry(2.4, 0.28, 1.9), crimson, 0, 2.72, chairZ + 0.05));
  throne.add(mesh(new THREE.BoxGeometry(3.1, 6.4, 0.62), darkStone, 0, 5.3, chairZ - 1.15));
  throne.add(mesh(new THREE.BoxGeometry(2.3, 5.3, 0.16), crimson, 0, 5.2, chairZ - 0.82));
  throne.add(mesh(new THREE.BoxGeometry(3.4, 0.4, 0.8), goldMat, 0, 8.6, chairZ - 1.15));
  for (const dx of [-1.2, 0, 1.2]) {
    throne.add(mesh(new THREE.ConeGeometry(0.3, 1.3, 4), goldMat, dx, 9.4, chairZ - 1.15));
  }
  for (const side of [-1, 1]) {
    throne.add(mesh(new THREE.BoxGeometry(0.5, 1.5, 2.0), darkStone, side * 1.6, 3.05, chairZ));
    throne.add(mesh(new THREE.SphereGeometry(0.26, 10, 8), goldMat, side * 1.6, 3.95, chairZ + 0.9));
  }
  // Floating crown orb above the throne
  const orb = mesh(new THREE.OctahedronGeometry(0.55, 0), glow(0xff4d6d), 0, 10.4, chairZ - 0.6);
  orb.scale.y = 1.35;
  throne.add(orb);
  throne.add(mesh(new THREE.TorusGeometry(1.0, 0.06, 8, 32), goldMat, 0, 10.4, chairZ - 0.6, Math.PI / 2, 0, 0));
  env.group.add(throne);

  /* ---- The Witch Queen ---- */
  const boss = buildBoss();
  boss.position.set(0, 0.3, -15.6);
  boss.scale.setScalar(1.12);
  env.group.add(boss);
  env.boss = boss;
  env.bossBaseY = 0.3;

  const aura = mesh(
    new THREE.RingGeometry(1.9, 2.12, 48),
    glow(0xff3b5c, { transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    0,
    0.05,
    -15.6
  );
  aura.rotation.x = -Math.PI / 2;
  env.group.add(aura);
  env.aura = aura;

  const bossLight = new THREE.PointLight(0xff3355, 55, 18, 1.6);
  bossLight.position.set(0, 3.6, -15.2);
  env.group.add(bossLight);
  env.bossLight = bossLight;

  /* ---- Embers drifting over the carpet ---- */
  const emberCount = 110;
  const epos = new Float32Array(emberCount * 3);
  const ecol = new Float32Array(emberCount * 3);
  const c1 = new THREE.Color(0xff6a4a);
  const c2 = new THREE.Color(0xffc36b);
  for (let i = 0; i < emberCount; i++) {
    const a = rng() * TAU;
    const d = 3 + rng() * 22;
    epos[i * 3] = Math.cos(a) * d;
    epos[i * 3 + 1] = 0.4 + rng() * 8.5;
    epos[i * 3 + 2] = Math.sin(a) * d;
    const col = i % 2 ? c1 : c2;
    ecol[i * 3] = col.r;
    ecol[i * 3 + 1] = col.g;
    ecol[i * 3 + 2] = col.b;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(epos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(ecol, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  env.group.add(embers);

  env.updates.push((t, dt, world) => {
    for (const f of flames) {
      const s = 1 + Math.sin(t * 9 + f.phase) * 0.18;
      f.flame.scale.set(1, s, 1);
      f.flame.position.y = f.base + (s - 1) * 0.2;
    }
    for (let i = 0; i < chandeliers.length; i++) {
      chandeliers[i].rotation.y += dt * (i ? -0.25 : 0.25);
      chandeliers[i].position.y = 9.2 + Math.sin(t * 0.9 + i * 2) * 0.18;
    }
    orb.rotation.y += dt * 0.8;
    orb.position.y = 10.4 + Math.sin(t * 1.4) * 0.2;
    aura.rotation.z += dt * 0.5;
    embers.rotation.y += dt * 0.04;
    embers.position.y = Math.sin(t * 0.45) * 0.4;

    if (world && world.bossDefeatT == null) {
      boss.position.y = env.bossBaseY + Math.sin(t * 1.25) * 0.14;
      boss.rotation.y = Math.sin(t * 0.55) * 0.14;
      const pulse = 1 + Math.sin(t * 3.2) * 0.14;
      boss.userData.staffOrb.scale.setScalar(pulse);
      bossLight.intensity = 55 + Math.sin(t * 2.4) * 12;
      aura.material.opacity = 0.55 + Math.sin(t * 1.6) * 0.15;
    }
  });

  return env;
}

export const ENV_BUILDERS = {
  campus: buildCampus,
  forest: buildForest,
  shadow: buildShadow,
  throne: buildThrone,
};

