/**
 * World 1 environment: golden opening courtyard, gate, cursed academy,
 * library, classroom, and mission prop wiring.
 */
import * as THREE from 'three'; import { WORLD_1_MISSIONS } from './world1-data.js'; import { WorldCore, makeLabelSprite } from './world-core.js'; import { buildBoardProp, buildCardProp, buildMarkerProp, buildPageProp, buildKeyProp,
  buildExitPortal, buildTorch, buildFloatingBook, buildBarrier,
} from './world-props.js'; import { buildWitch, buildProfessorMarker } from './world-characters.js'; import { loadAcademyScenery } from './world1-scenery.js'; function box(w, h, d, mat, x = 0, y = 0, z = 0) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.set(x, y, z); return mesh; }
export class AcademyWorld extends WorldCore { constructor(scene) { super(scene); this.m = { stone: this.themedMat('stone', { roughness: 0.88 }),
      stoneDark: this.themedMat('stoneDark', { roughness: 0.92 }),
      roof: this.themedMat('roof', { roughness: 0.7, metalness: 0.15 }),
      roofDark: this.themedMat('roofDark', { roughness: 0.8 }),
      ground: this.themedMat('ground', { roughness: 0.96 }),
      path: this.themedMat('path', { roughness: 0.9 }),
      wood: this.themedMat('wood', { roughness: 0.85 }),
      window: this.themedMat('windowEmissive', { emissiveKey: 'windowEmissive', emissiveIntensityKey: 'windowIntensity', roughness: 0.3 }),
    }; this.spinners = []; this.pulsers = []; this.torches = []; this.books = []; this.witches = []; this.bursts = []; this.exits = new Map(); this.missionProps = new Map(); this.buildGround(); this.buildCastle(); this.buildGateAndWalls(); this.buildOuterGolden(); this.buildLibrary(); this.buildClassroom(); this.buildCursedDecor(); this.buildMissionProps(); this.professorMarker = buildProfessorMarker(-3.5, -12.5); this.professorMarker.group.position.y = 5.3; this.professorMarker.baseY = 5.3; this.cursedOnly.add(this.professorMarker.group); this.addThemeHook((t) => { this.barrier.group.visible = this.sealed && t > 0.95; }); this.applyTheme(0); this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); loadAcademyScenery(this); }
  buildGround() { const m = this.m; const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 220), m.ground); ground.rotation.x = -Math.PI / 2; this.root.add(ground); const flat = (w, d, mat, x, y, z) => { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); return mesh; }; this.root.add(flat(6.2, 26, m.path, 0, 0.015, 28.5)); this.root.add(flat(5, 16, m.path, 0, 0.015, 8)); const plaza = new THREE.Mesh(new THREE.CircleGeometry(9, 40), m.path); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.02, -8); this.root.add(plaza); const rim = new THREE.Mesh(new THREE.TorusGeometry(9, 0.09, 6, 48), m.stoneDark); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.04, -8); this.root.add(rim); this.root.add(flat(11.4, 11.5, m.path, -17, 0.025, -27.05)); }
  buildCastle() { const m = this.m; this.root.add(box(26, 18, 10, m.stone, 0, 9, -39)); this.root.add(box(27, 0.8, 10.8, m.stoneDark, 0, 18.3, -39)); for (let i = 0; i < 11; i += 1) this.root.add(box(1.1, 1.1, 0.8, m.stone, -12 + i * 2.4, 19.1, -34.4)); this.root.add(box(8, 10, 8, m.stone, 0, 23, -39)); const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(5.9, 10, 4), m.roof); mainRoof.rotation.y = Math.PI / 4; mainRoof.position.set(0, 33, -39); this.root.add(mainRoof); const finialMat = new THREE.MeshStandardMaterial({ color: 0xffd47a, emissive: 0xffb63d, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.5 }); for (const side of [-1, 1]) { const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 24, 10), m.stone); tower.position.set(side * 13, 12, -38); const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 9, 10), m.roof); roof.position.set(side * 13, 28.5, -38); const finial = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), finialMat); finial.position.set(side * 13, 33.2, -38); this.root.add(tower, roof, finial); }
    for (const y of [6.5, 10.5, 14.5]) for (const x of [-10.5, -8, -5.5, 5.5, 8, 10.5]) this.root.add(box(0.9, 1.8, 0.12, m.window, x, y, -33.92)); for (const y of [22, 25]) for (const x of [-2.4, 2.4]) this.root.add(box(0.9, 1.5, 0.12, m.window, x, y, -34.92)); const rose = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20), m.window); rose.position.set(0, 12.5, -33.9); const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.2, 8, 24), m.stoneDark); roseFrame.position.set(0, 12.5, -33.88); this.root.add(rose, roseFrame); this.root.add(box(5, 6.5, 0.2, m.stoneDark, 0, 3.25, -33.88)); this.root.add(box(8, 6, 1.2, m.stone, 20, 3, -34.2)); this.boxCollider(-16.2, 16.2, -44.5, -33.6); this.boxCollider(16.2, 24, -35, -33.6); for (const side of [-1, 1]) { const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2, 32, 8), m.stone); spire.position.set(side * 21, 16, -38); const tip = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8, 8), m.roof); tip.position.set(side * 21, 36.5, -38); this.cursedOnly.add(spire, tip); }
  }
  buildGateAndWalls() { const m = this.m; this.root.add(box(20.6, 5.6, 1.2, m.stone, -13.7, 2.8, 16)); this.root.add(box(20.6, 5.6, 1.2, m.stone, 13.7, 2.8, 16)); this.boxCollider(-24, -3.4, 15.2, 16.8); this.boxCollider(3.4, 24, 15.2, 16.8); for (let i = 0; i < 8; i += 1) { for (const side of [-1, 1]) { this.root.add(box(1.1, 0.8, 1.2, m.stoneDark, side * (4.9 + i * 2.45), 5.95, 16)); }
    }
    for (const side of [-1, 1]) { this.root.add(box(1.5, 7.6, 1.9, m.stoneDark, side * 3.95, 3.8, 16)); const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.9, 4), m.roof); cap.rotation.y = Math.PI / 4; cap.position.set(side * 3.95, 8.55, 16); this.root.add(cap); }
    this.root.add(box(9, 1.1, 1.7, m.stone, 0, 7.0, 16)); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ color: 0xffd47a, emissive: 0xffb63d, emissiveIntensity: 1.4 })); gem.position.set(0, 7.0, 15.05); this.root.add(gem); for (const side of [-1, 1]) { this.root.add(box(1, 1.6, 30, m.stone, side * 22, 0.8, 31)); this.root.add(box(0.8, 4.5, 49.6, m.stone, side * 23.5, 2.25, -8.8)); this.boxCollider(side > 0 ? 21.9 : -24, side > 0 ? 24 : -21.9, 16, 47); this.boxCollider(side > 0 ? 23.1 : -24.5, side > 0 ? 24.5 : -23.1, -42, 16.8); }
    this.root.add(box(46, 2.2, 1.2, m.stone, 0, 1.1, 46.2)); this.boxCollider(-24, 24, 45.6, 47.4); }
  buildOuterGolden() { /* Pine trees, lantern posts and fences are GLTF scenery loaded by js/world1-scenery.js */ this.addGoldenLight(0, 3.6, 24, 0xffd98a, 26, 0); this.addGoldenLight(0, 3.6, 38, 0xffd98a, 26, 1); }
  buildLibrary() { const m = this.m; const lib = new THREE.Group(); this.cursedOnly.add(lib); lib.add(box(0.6, 4.6, 12.7, m.stone, -23, 2.3, -27.05)); lib.add(box(0.6, 4.6, 12.7, m.stone, -11, 2.3, -27.05)); lib.add(box(12.6, 4.6, 0.6, m.stone, -17, 2.3, -33.1)); lib.add(box(4.8, 4.6, 0.6, m.stone, -20.9, 2.3, -21.0)); lib.add(box(4.8, 4.6, 0.6, m.stone, -13.1, 2.3, -21.0)); lib.add(box(0.3, 5.1, 0.8, m.stoneDark, -18.65, 2.55, -21.0)); lib.add(box(0.3, 5.1, 0.8, m.stoneDark, -15.35, 2.55, -21.0)); lib.add(box(3.9, 0.7, 0.9, m.stoneDark, -17, 5.15, -21.0)); const label = makeLabelSprite('LIBRARY', { scale: 1.15 }); label.position.set(-17, 6.35, -20.7); lib.add(label); this.boxCollider(-23.4, -22.6, -33.4, -20.7); this.boxCollider(-11.4, -10.6, -33.4, -20.7); this.boxCollider(-23.4, -10.6, -33.4, -32.8); this.boxCollider(-23.4, -18.5, -21.3, -20.7); this.boxCollider(-15.5, -10.6, -21.3, -20.7); const shelfZ = [-31.2, -26.6]; const palette = [0x5b2a8c, 0x8c2a4a, 0x2a6a8c, 0xb9842a, 0x6a3d8c, 0x2f5a4a, 0xa34d6a]; const bookCount = shelfZ.length * 2 * 4 * 26; const books = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.5, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }), bookCount); const dummy = new THREE.Object3D(); const color = new THREE.Color(); let idx = 0; for (const rz of shelfZ) { lib.add(box(7.6, 4.0, 0.18, m.wood, -17, 2.0, rz)); lib.add(box(0.18, 4.0, 0.9, m.wood, -20.71, 2.0, rz)); lib.add(box(0.18, 4.0, 0.9, m.wood, -13.29, 2.0, rz)); for (const y of [0.35, 1.25, 2.15, 3.05, 3.95]) lib.add(box(7.6, 0.12, 0.9, m.stoneDark, -17, y, rz)); lib.add(box(8.05, 0.24, 1.02, m.roofDark, -17, 4.15, rz)); for (let level = 0; level < 4; level += 1) { for (const side of [-1, 1]) { for (let i = 0; i < 26; i += 1) { const h = 0.8 + ((i * 7 + level * 3 + (side + 1) * 5) % 10) * 0.035; dummy.position.set(-20.52 + i * 0.282, 0.35 + level * 0.9 + 0.12 + 0.25 * h, rz + side * 0.27); dummy.scale.set(1, h, 1); dummy.updateMatrix(); books.setMatrixAt(idx, dummy.matrix); books.setColorAt(idx, color.setHex(palette[(i * 3 + level + (side + 1) * 2) % palette.length])); idx += 1; }
        }
      }
    }
    books.instanceMatrix.needsUpdate = true; if (books.instanceColor) books.instanceColor.needsUpdate = true; lib.add(books); this.boxCollider(-20.8, -13.2, -31.65, -30.75); this.boxCollider(-20.8, -13.2, -27.05, -26.15); }
  buildClassroom() { const m = this.m; const room = new THREE.Group(); this.cursedOnly.add(room); room.add(box(9, 6.5, 10, m.stone, 18.5, 3.25, -9)); room.add(box(9.8, 0.3, 10.8, m.roofDark, 18.5, 6.6, -9)); const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 3.2, 4), m.roof); roof.rotation.y = Math.PI / 4; roof.position.set(18.5, 8.2, -9); room.add(roof); room.add(box(0.16, 2.8, 1.7, m.wood, 13.95, 1.4, -9)); const glow = new THREE.MeshBasicMaterial({ color: 0xb066ff }); room.add(box(0.1, 3.15, 0.12, glow, 13.84, 1.55, -9.95)); room.add(box(0.1, 3.15, 0.12, glow, 13.84, 1.55, -8.05)); room.add(box(0.1, 0.12, 2.02, glow, 13.84, 3.1, -9)); for (const z of [-11.4, -6.6]) room.add(box(0.12, 1.5, 1.2, m.window, 13.94, 3.85, z)); for (const x of [16.2, 20.4]) room.add(box(1.2, 1.5, 0.12, m.window, x, 3.85, -3.94)); const label = makeLabelSprite('CLASSROOM 1', { scale: 1.0 }); label.position.set(13.7, 5.45, -9); room.add(label); this.boxCollider(14, 23, -14, -4);
  }
  buildCursedDecor() {
    this.barrier = buildBarrier();
    this.root.add(this.barrier.group);
    const torchSpots = [[-5.6, 14.3], [5.6, 14.3], [-10.5, -1], [10.5, -1], [0, -20], [-9.8, -20.9], [13.4, -12]];
    torchSpots.forEach(([x, z], i) => {
      const torch = buildTorch(x, z, i * 0.9);
      this.cursedOnly.add(torch.group);
      this.torches.push(torch);
    });
    this.addTorchLight(0, 4.6, 10, 0xa35bff, 48, 0);
    this.addTorchLight(0, 4.6, -7, 0xa35bff, 52, 1.1);
    this.addTorchLight(-17, 4.2, -27, 0x9b6bff, 55, 1.3);
    this.addTorchLight(12.5, 4.6, -9, 0xb066ff, 42, 0.7);
    this.addTorchLight(7, 4.6, 5, 0xa35bff, 38, 2.1);
    const bookSpots = [
      [-6, 4.6, -2, 0x5a2a8c], [6.2, 5.4, -4, 0x3f2a6e], [-12.5, 4.2, -11, 0x7a2f5c],
      [11.5, 5.8, -16, 0x4a2d7a], [0.5, 6.8, -23, 0x2f4a7a], [-4.5, 5.0, -18.5, 0x6a2f6a],
      [16.5, 4.8, -10.5, 0x4a2d5a], [-14, 5.6, 7, 0x5c2f7a], [3.2, 4.3, 6.5, 0x7a5a2f],
      [-9.5, 5.2, 10.5, 0x3f2a6e], [20, 5.5, -20, 0x5a2a4a],
    ];
    bookSpots.forEach(([x, y, z, color], i) => {
      const book = buildFloatingBook(x, y, z, color, i * 0.7);
      this.cursedOnly.add(book.group);
      this.books.push(book);
    });
    const npcs = [
      { x: -3.5, z: -12.5, professor: true, scale: 1.45, phase: 0.3 },
      { x: 7.5, z: -7, phase: 1.2 },
      { x: -12.5, z: 8.5, phase: 2.4 },
      { x: 13, z: -22, phase: 3.1 },
      { x: 3, z: -27, phase: 4.3 },
      { x: -12.5, z: -18.2, ghost: true, phase: 2.2 },
    ];
    for (const npc of npcs) {
      const face = npc.ghost ? 0.4 : Math.atan2(0 - npc.x, -6 - npc.z);
      const witch = buildWitch({ ...npc, face });
      this.cursedOnly.add(witch.group);
      this.witches.push(witch);
      if (npc.ghost) this.ghost = witch;
      else if (!npc.professor) this.circleCollider(npc.x, npc.z, 0.68 * (npc.scale ?? 1));
    }
    this.professor = this.witches[0];
    // Separate static Professor Morrigan at the quiz spot (chaser uses this.professor).
    const quizFace = Math.atan2(3.5, 6.5);
    const quizProf = buildWitch({ x: -3.5, z: -12.5, professor: true, scale: 1.45, face: quizFace, phase: 0.9 });
    this.cursedOnly.add(quizProf.group);
    this.witches.push(quizProf);
    this.quizProfessor = quizProf;
    const talkLabel = makeLabelSprite('E to talk', { scale: 0.9, color: '#ffe6a1' });
    talkLabel.position.set(0, 4.75, 0);
    talkLabel.visible = false;
    quizProf.group.add(talkLabel);
    quizProf.talkLabel = talkLabel;
  }
  buildMissionProps() {
    for (const mission of WORLD_1_MISSIONS) {
      const groups = new Map();
      for (const item of mission.items ?? []) {
        let built;
        if (item.kind === 'board') {
          built = buildBoardProp(item);
          this.boxCollider(item.x - 1.45, item.x + 1.45, item.z - 0.4, item.z + 0.4);
        } else if (item.kind === 'card') {
          built = buildCardProp(item);
          this.circleCollider(item.x, item.z, 0.55);
          this.spinners.push({ group: built.spinner, baseY: 1.75, spin: 0.9, phase: 0.4 });
        } else if (item.kind === 'classroom') {
          built = buildMarkerProp(item);
          this.pulsers.push({ group: built.group, ring: built.ring, phase: 0.5 });
        } else if (item.kind === 'page') {
          built = buildPageProp(item);
          this.spinners.push({ group: built.group, baseY: 1.25, spin: 1.3, phase: item.x });
        } else if (item.kind === 'key') {
          built = buildKeyProp(item);
          this.spinners.push({ group: built.group, baseY: 1.3, spin: 1.5, phase: item.z });
        } else {
          built = buildMarkerProp(item);
        }
        built.group.visible = false;
        this.cursedOnly.add(built.group);
        groups.set(item.id, built.group);
      }
      if (mission.exit) {
        const built = buildExitPortal(mission.exit);
        built.group.visible = false;
        this.cursedOnly.add(built.group);
        groups.set(mission.exit.id, built.group);
        this.exits.set(`${mission.id}:${mission.exit.id}`, { ...built, unlocked: false, phase: 0.6 });
      }
      this.missionProps.set(mission.id, groups);
    }
  }
  setMissionActive(mission, active) {
    const groups = this.missionProps.get(mission.id);
    if (groups) for (const group of groups.values()) group.visible = active;
    if (mission.type === 'quiz') {
      this.professorMarker.group.visible = active;
      if (this.quizProfessor?.talkLabel) this.quizProfessor.talkLabel.visible = active;
    }
    if (active && mission.exit) this.setExitUnlocked(mission, mission.exit, false);
  }
  setItemHidden(mission, itemId, hidden) {
    const group = this.missionProps.get(mission.id)?.get(itemId);
    if (group) group.visible = !hidden;
  }
  setExitUnlocked(mission, exit, unlocked) {
    const rec = this.exits.get(`${mission.id}:${exit.id}`);
    if (!rec) return;
    rec.unlocked = unlocked;
    rec.portalMat.color.setHex(unlocked ? 0x8ef5e0 : 0x6d3bb5);
    rec.portalMat.opacity = unlocked ? 0.85 : 0.55;
    rec.ringMat.color.setHex(unlocked ? 0xffe08a : 0x9b5cff);
  }
  lightBurst(x, z) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.85, depthWrite: false });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), mat); orb.position.set(x, 1.4, z);
    const light = new THREE.PointLight(0xfff0c0, 90, 26, 1.6); light.position.set(x, 2.2, z);
    this.root.add(orb, light);
    this.bursts.push({ orb, mat, light, age: 0, life: 0.55 });
  }
  update(dt, elapsed, camera) {
    super.updateTheme(dt, elapsed, camera);
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const b = this.bursts[i]; b.age += dt; const k = b.age / b.life;
      b.orb.scale.setScalar(1 + k * 4.5); b.mat.opacity = Math.max(0, 0.85 * (1 - k)); b.light.intensity = 90 * Math.max(0, 1 - k);
      if (k >= 1) { this.root.remove(b.orb, b.light); b.orb.geometry.dispose(); b.mat.dispose(); this.bursts.splice(i, 1); }
    }
    for (const t of this.torches) {
      if (!t.group.visible) continue;
      const flicker = 1 + 0.18 * Math.sin(elapsed * 11 + t.phase);
      t.flame.scale.set(1 + 0.1 * Math.sin(elapsed * 9 + t.phase), flicker, 1 + 0.1 * Math.cos(elapsed * 8 + t.phase));
      t.core.scale.setScalar(0.9 + 0.15 * Math.sin(elapsed * 13 + t.phase));
      t.flame.rotation.y += dt * 1.6;
    }
    for (const b of this.books) { b.group.position.y = b.baseY + Math.sin(elapsed * 1.2 + b.phase) * 0.35; b.group.rotation.y += dt * 0.35; b.group.rotation.z = Math.sin(elapsed * 0.8 + b.phase) * 0.16; }
    for (const w of this.witches) {
      if (w.update) w.update(dt, elapsed);
      if (w.orb) { w.orb.scale.setScalar(1 + 0.12 * Math.sin(elapsed * 4 + w.phase)); w.orbMat.emissiveIntensity = 2 + 0.5 * Math.sin(elapsed * 4 + w.phase); }
    }
    if (this.professorMarker.group.visible) {
      this.professorMarker.gem.rotation.y += dt * 1.8; this.professorMarker.ring.rotation.z += dt * 1.2;
      this.professorMarker.group.position.y = this.professorMarker.baseY + Math.sin(elapsed * 2.4) * 0.12;
    }
    for (const s of this.spinners) { if (!s.group.visible) continue; s.group.position.y = s.baseY + Math.sin(elapsed * 2 + s.phase) * 0.12; s.group.rotation.y += dt * s.spin; }
    for (const p of this.pulsers) { if (!p.group.visible) continue; p.group.scale.setScalar(1 + 0.06 * Math.sin(elapsed * 3 + p.phase)); p.ring.rotation.z += dt * 0.5; }
    for (const rec of this.exits.values()) {
      if (!rec.group.visible) continue;
      rec.ringA.rotation.z += dt * (rec.unlocked ? 1.4 : 0.35);
      rec.ringB.rotation.z -= dt * (rec.unlocked ? 1.1 : 0.25);
      if (rec.unlocked) { rec.portalMat.opacity = 0.75 + 0.15 * Math.sin(elapsed * 3); rec.ringMat.opacity = 0.7 + 0.25 * Math.sin(elapsed * 2.5); }
    }
    if (this.barrier.group.visible) this.barrier.mat.opacity = 0.18 + 0.1 * Math.abs(Math.sin(elapsed * 1.8));
  }
}
