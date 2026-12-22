/**
 * Procedural hero props: the student avatar and the three shared mechanics'
 * world objects (collectibles, quiz/order stations, boss marker).
 */
import * as THREE from 'three';
import { TAU, std, glow, mesh, blobShadow } from './helpers.js';

/* ------------------------------------------------------------------ */
/*  Player avatar                                                      */
/* ------------------------------------------------------------------ */

export function createPlayer(avatar) {
  const group = new THREE.Group();
  const mats = {
    robe: std(avatar.robe, { roughness: 0.68 }),
    trim: std(avatar.trim, { roughness: 0.4, metalness: 0.45, emissive: avatar.trim, emissiveIntensity: 0.18 }),
    skin: std(avatar.skin, { roughness: 0.85 }),
    hair: std(avatar.hair, { roughness: 0.88 }),
    dark: std(0x1b1428, { roughness: 0.9 }),
    bag: std(0x6b4a2a, { roughness: 0.85 }),
    bagStrap: std(0x3a2817, { roughness: 0.85 }),
  };
  const shadow = blobShadow(0.72, 0.42);

  const body = new THREE.Group();
  group.add(body);

  // Robe + gold hem
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.58, 1.3, 12), mats.robe, 0, 0.85, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.6, 0.61, 0.09, 12, 1, true), mats.trim, 0, 0.22, 0));

  // Cape hanging behind (-z) - animated by the controller.
  const cape = new THREE.Group();
  cape.position.set(0, 1.45, -0.26);
  cape.add(mesh(new THREE.BoxGeometry(0.78, 1.15, 0.06), mats.robe, 0, -0.55, -0.06));
  cape.add(mesh(new THREE.BoxGeometry(0.82, 0.08, 0.08), mats.trim, 0, -1.12, -0.06));
  body.add(cape);

  // Shoulders and collar
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.26, 12), mats.robe, 0, 1.46, 0));
  body.add(mesh(new THREE.TorusGeometry(0.25, 0.055, 8, 18), mats.trim, 0, 1.58, 0, Math.PI / 2, 0, 0));

  // Head (front is +z)
  const head = new THREE.Group();
  head.position.set(0, 1.88, 0);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.27, 18, 14), mats.skin, 0, 0, 0));
  head.add(mesh(new THREE.SphereGeometry(0.295, 18, 12, 0, TAU, 0, Math.PI * 0.6), mats.hair, 0, 0.045, -0.02, -0.32, 0, 0));
  head.add(mesh(new THREE.BoxGeometry(0.48, 0.85, 0.2), mats.hair, 0, -0.3, -0.22));
  head.add(mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), mats.hair, 0.02, 0.2, 0.2, 0, 0, -0.12));
  const eyeGeo = new THREE.SphereGeometry(0.036, 8, 6);
  head.add(mesh(eyeGeo, mats.dark, 0.095, 0.01, 0.25));
  head.add(mesh(eyeGeo, mats.dark, -0.095, 0.01, 0.25));

  // Satchel and strap
  body.add(mesh(new THREE.BoxGeometry(0.07, 1.1, 0.05), mats.bagStrap, 0.05, 1.1, 0.3, 0, 0, -0.62));
  const satchel = mesh(new THREE.BoxGeometry(0.3, 0.34, 0.4), mats.bag, 0.42, 0.98, 0.02);
  satchel.rotation.z = -0.12;
  body.add(satchel);
  body.add(mesh(new THREE.BoxGeometry(0.32, 0.1, 0.42), mats.trim, 0.42, 1.1, 0.02, 0, 0, -0.12));

  // Arms pivot at the shoulders.
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.43, 1.42, 0);
    arm.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.62, 8), mats.robe, 0, -0.3, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.085, 10, 8), mats.skin, 0, -0.65, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.09, 8), mats.trim, 0, -0.53, 0));
    body.add(arm);
    return arm;
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // Boots peeking out from under the robe.
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.18, 0.34, 0);
    leg.add(mesh(new THREE.BoxGeometry(0.17, 0.5, 0.24), mats.dark, 0, -0.1, 0.02));
    leg.add(mesh(new THREE.BoxGeometry(0.19, 0.14, 0.34), mats.bagStrap, 0, -0.29, 0.06));
    body.add(leg);
    return armLike(leg);
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  group.scale.setScalar(1.12);

  function setAvatar(a) {
    mats.robe.color.setHex(a.robe);
    mats.trim.color.setHex(a.trim);
    mats.trim.emissive.setHex(a.trim);
    mats.skin.color.setHex(a.skin);
    mats.hair.color.setHex(a.hair);
  }

  return { group, shadow, parts: { body, cape, armL, armR, legL, legR, head }, mats, setAvatar };
}

function armLike(leg) {
  return leg;
}

/* ------------------------------------------------------------------ */
/*  Collectible models (float and spin above their beacon ring)        */
/* ------------------------------------------------------------------ */

function makeCard(accent) {
  const g = new THREE.Group();
  const paper = std(0xf2efff, { roughness: 0.35, metalness: 0.1, emissive: 0x9fb4ff, emissiveIntensity: 0.35 });
  const stripe = std(accent, { emissive: accent, emissiveIntensity: 0.7, roughness: 0.4 });
  g.add(mesh(new THREE.BoxGeometry(0.98, 0.1, 0.64), paper, 0, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.99, 0.115, 0.16), stripe, 0, 0, -0.2));
  g.add(mesh(new THREE.BoxGeometry(0.2, 0.125, 0.24), std(0x5b6ff0, { roughness: 0.5, emissive: 0x2a3fb0, emissiveIntensity: 0.4 }), -0.32, 0, 0.1));
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.125, 0.06), std(0x9aa2dd), 0.18, 0, 0.08));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.125, 0.05), std(0xc4c9ee), 0.11, 0, 0.15));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.14, 0.1), std(0xd6b25a, { metalness: 0.6, roughness: 0.3 }), 0, 0.08, -0.35));
  return g;
}

function makeBook(accent) {
  const g = new THREE.Group();
  const cover = std(0x6a3fd0, { roughness: 0.55, emissive: 0x3a1f80, emissiveIntensity: 0.5 });
  g.add(mesh(new THREE.BoxGeometry(0.86, 0.09, 1.06), cover, 0, 0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(0.86, 0.09, 1.06), cover, 0, -0.08, 0));
  g.add(mesh(new THREE.BoxGeometry(0.78, 0.18, 0.98), std(0xf0e2c2, { roughness: 0.9 }), 0.02, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.03, 0.42), glow(accent), 0, 0.14, 0));
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.2, 0.6), std(0xff5d7a, { roughness: 0.6 }), 0.3, 0.02, 0.28));
  return g;
}

function makeScroll(accent) {
  const g = new THREE.Group();
  const paper = std(0xf1e3c2, { roughness: 0.85, emissive: 0xffd58a, emissiveIntensity: 0.15 });
  const rod = glow(accent);
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.92, 12), paper, 0, 0, 0, 0, 0, Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), rod, 0.5, 0, 0, 0, 0, Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), rod, -0.5, 0, 0, 0, 0, Math.PI / 2));
  g.add(mesh(new THREE.TorusGeometry(0.19, 0.035, 6, 16), std(0xc81f3a, { roughness: 0.5 }), 0, 0, 0, 0, Math.PI / 2, 0));
  return g;
}

function makeCrystalShard(accent, accent2) {
  const g = new THREE.Group();
  const mat = std(accent, { emissive: accent, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.2, flatShading: true });
  const main = mesh(new THREE.OctahedronGeometry(0.4, 0), mat, 0, 0, 0);
  main.scale.y = 1.45;
  g.add(main);
  const small = mesh(new THREE.OctahedronGeometry(0.2, 0), std(accent2, { emissive: accent2, emissiveIntensity: 1.5, roughness: 0.25, flatShading: true }), 0.46, -0.22, 0.12);
  small.scale.y = 1.4;
  g.add(small);
  return g;
}

function makeGem() {
  const g = new THREE.Group();
  const mat = std(0xff6fb5, { emissive: 0xff2f9a, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.15, flatShading: true });
  const gem = mesh(new THREE.OctahedronGeometry(0.42, 0), mat, 0, 0, 0);
  gem.scale.y = 1.35;
  g.add(gem);
  g.add(mesh(new THREE.TorusGeometry(0.6, 0.045, 8, 28), std(0xf2c14e, { metalness: 0.7, roughness: 0.3, emissive: 0x6b4a12, emissiveIntensity: 0.4 }), 0, 0, 0, Math.PI / 2, 0, 0));
  return g;
}

function makeCertificate() {
  const g = new THREE.Group();
  const paper = std(0xf8eed4, { roughness: 0.6, emissive: 0xffe2a0, emissiveIntensity: 0.28 });
  const gold = std(0xd6a13a, { metalness: 0.65, roughness: 0.3, emissive: 0x4a2f08, emissiveIntensity: 0.4 });
  g.add(mesh(new THREE.BoxGeometry(1.12, 0.07, 0.8), paper, 0, 0, 0));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(1.16, 0.085, 0.06), gold, 0, 0, s * 0.39));
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.085, 0.8), gold, s * 0.56, 0, 0));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 16), std(0xd52445, { roughness: 0.4, emissive: 0x7a0d20, emissiveIntensity: 0.5 }), 0.34, 0.0, 0.16));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.085, 0.07), gold, -0.16, 0, 0.14));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.085, 0.06), gold, -0.24, 0, 0.0));
  g.rotation.x = -0.3;
  return g;
}

function makeDoor(accent) {
  const g = new THREE.Group();
  const frame = std(0xe2b04a, { metalness: 0.55, roughness: 0.35, emissive: 0x4a3208, emissiveIntensity: 0.35 });
  const wood = std(0x3d2458, { roughness: 0.6, emissive: 0x1d1033, emissiveIntensity: 0.5 });
  g.add(mesh(new THREE.BoxGeometry(1.0, 1.7, 0.16), wood, 0, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.76, 1.42, 0.06), std(0x4b2d6e, { roughness: 0.55, emissive: 0x2a1848, emissiveIntensity: 0.5 }), 0, 0, 0.1));
  g.add(mesh(new THREE.BoxGeometry(0.15, 1.96, 0.3), frame, -0.61, 0.05, 0));
  g.add(mesh(new THREE.BoxGeometry(0.15, 1.96, 0.3), frame, 0.61, 0.05, 0));
  g.add(mesh(new THREE.BoxGeometry(1.37, 0.17, 0.3), frame, 0, 1.03, 0));
  g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), frame, 0.34, -0.05, 0.15));
  // Glowing sigil on the door
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 20), glow(accent), 0, 0.25, 0.15));
  g.add(mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), glow(accent), 0, 0.25, 0.16));
  // A little bell above the frame
  g.add(mesh(new THREE.ConeGeometry(0.18, 0.3, 8), frame, 0, 1.42, 0));
  g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), frame, 0, 1.24, 0));
  return g;
}

function makeOrbModel(accent) {
  return mesh(new THREE.IcosahedronGeometry(0.36, 1), std(accent, { emissive: accent, emissiveIntensity: 1.4, roughness: 0.3, flatShading: true }));
}

function makeCollectibleModel(model, accent, accent2) {
  switch (model) {
    case 'card':
      return makeCard(accent);
    case 'book':
      return makeBook(accent);
    case 'scroll':
      return makeScroll(accent);
    case 'fragment':
      return makeCrystalShard(accent, accent2);
    case 'gem':
      return makeGem();
    case 'certificate':
      return makeCertificate();
    case 'door':
      return makeDoor(accent);
    default:
      return makeOrbModel(accent);
  }
}

/* ------------------------------------------------------------------ */
/*  Station models (quiz lecterns, order altars, terminals, crystals)  */
/* ------------------------------------------------------------------ */

function makeStation(model, accent, accent2) {
  const structure = new THREE.Group();
  const float = new THREE.Group();
  let baseY = 2.3;
  let ringRadius = 1.6;

  if (model === 'lectern') {
    const stone = std(0x3a2f5c, { roughness: 0.75 });
    const wood = std(0x5b2a6e, { roughness: 0.55, emissive: 0x2c1040, emissiveIntensity: 0.5 });
    structure.add(mesh(new THREE.CylinderGeometry(0.42, 0.72, 1.35, 8), stone, 0, 0.68, 0));
    structure.add(mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.18, 8), std(0x241c3c, { roughness: 0.8 }), 0, 0.1, 0));
    structure.add(mesh(new THREE.BoxGeometry(0.95, 0.14, 0.75), wood, 0, 1.46, 0, -0.5, 0, 0));
    structure.add(mesh(new THREE.BoxGeometry(0.78, 0.08, 0.62), std(0xf0e2c2, { roughness: 0.9 }), 0, 1.5, 0.04, -0.5, 0, 0));
    float.add(mesh(new THREE.IcosahedronGeometry(0.34, 1), std(accent, { emissive: accent, emissiveIntensity: 1.5, roughness: 0.3, flatShading: true })));
    float.add(mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 28), glow(accent2), 0, 0, 0, Math.PI / 2.4, 0, 0));
    baseY = 2.85;
  } else if (model === 'altar') {
    const stone = std(0x3b3350, { roughness: 0.82 });
    const stoneDark = std(0x241f36, { roughness: 0.85 });
    structure.add(mesh(new THREE.BoxGeometry(2.1, 0.95, 1.15), stoneDark, 0, 0.48, 0));
    structure.add(mesh(new THREE.BoxGeometry(2.4, 0.18, 1.4), stone, 0, 1.03, 0));
    structure.add(mesh(new THREE.BoxGeometry(1.5, 0.03, 0.75), glow(accent, { transparent: true, opacity: 0.75 }), 0, 1.13, 0));
    for (const s of [-1, 1]) {
      structure.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 6), std(0xe9dcc2), s * 1.0, 1.32, -0.5));
      structure.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 6), glow(0xffb04a), s * 1.0, 1.66, -0.5));
    }
    float.add(mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 32), glow(accent2), 0, 0, 0, Math.PI / 2, 0, 0));
    float.add(mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 32), glow(accent), 0, 0.15, 0, Math.PI / 3, 0, 0));
    float.add(mesh(new THREE.OctahedronGeometry(0.24, 0), glow(accent2), 0, 0.05, 0));
    baseY = 2.45;
  } else if (model === 'terminal') {
    const desk = std(0x1a2630, { roughness: 0.55, metalness: 0.3 });
    const metal = std(0x2d3f4c, { roughness: 0.4, metalness: 0.5, emissive: 0x0f2a20, emissiveIntensity: 0.4 });
    structure.add(mesh(new THREE.BoxGeometry(1.9, 0.95, 1.0), desk, 0, 0.48, 0));
    structure.add(mesh(new THREE.BoxGeometry(2.05, 0.1, 1.12), metal, 0, 0.99, 0));
    // Monitor (screen faces +z, toward the spawn side).
    structure.add(mesh(new THREE.BoxGeometry(1.3, 0.88, 0.14), metal, 0, 1.62, -0.28));
    structure.add(mesh(new THREE.PlaneGeometry(1.08, 0.66), glow(0x58ff9a), 0, 1.62, -0.2));
    for (let i = 0; i < 5; i++) {
      structure.add(mesh(new THREE.BoxGeometry(0.28 + ((i * 37) % 5) * 0.1, 0.05, 0.02), glow(0x0a3520), -0.3 + ((i * 17) % 3) * 0.08, 1.86 - i * 0.12, -0.185));
    }
    structure.add(mesh(new THREE.BoxGeometry(0.14, 0.3, 0.14), metal, 0, 1.12, -0.28));
    structure.add(mesh(new THREE.BoxGeometry(1.05, 0.06, 0.38), desk, 0, 1.08, 0.32));
    float.add(mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), std(accent, { emissive: accent, emissiveIntensity: 1.4, roughness: 0.3, flatShading: true })));
    float.add(mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 28), glow(accent2), 0, 0, 0, Math.PI / 2.2, 0, 0));
    baseY = 2.95;
  } else if (model === 'crystal') {
    const stone = std(0x1c2333, { roughness: 0.7, metalness: 0.15 });
    structure.add(mesh(new THREE.CylinderGeometry(0.48, 0.76, 1.1, 8), stone, 0, 0.55, 0));
    structure.add(mesh(new THREE.CylinderGeometry(0.84, 0.9, 0.18, 8), std(0x10141f, { roughness: 0.8 }), 0, 0.09, 0));
    structure.add(mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28), glow(accent), 0, 1.13, 0, Math.PI / 2, 0, 0));
    const mainMat = std(accent, { emissive: accent, emissiveIntensity: 1.55, roughness: 0.22, metalness: 0.2, flatShading: true });
    const sideMat = std(accent2, { emissive: accent2, emissiveIntensity: 1.55, roughness: 0.22, flatShading: true });
    const main = mesh(new THREE.OctahedronGeometry(0.5, 0), mainMat, 0, 0, 0);
    main.scale.y = 1.7;
    float.add(main);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const s = mesh(new THREE.OctahedronGeometry(0.18, 0), sideMat, Math.cos(a) * 0.85, -0.25 + i * 0.18, Math.sin(a) * 0.85);
      s.scale.y = 1.5;
      float.add(s);
    }
    float.add(mesh(new THREE.TorusGeometry(1.0, 0.04, 8, 36), glow(accent), 0, -0.1, 0, Math.PI / 2.6, 0, 0));
    baseY = 2.55;
  } else {
    // 'boss' - the Witch Queen figure is part of the throne-room environment itself.
    ringRadius = 2.05;
    baseY = 0.6;
  }

  return { structure, float, baseY, ringRadius };
}

/* ------------------------------------------------------------------ */
/*  Interactable assembler                                             */
/* ------------------------------------------------------------------ */

export function buildInteractable(def) {
  const { accent, accent2 } = def;
  const root = new THREE.Group();
  root.position.set(def.x, 0, def.z);

  const isStation = def.kind === 'station';
  const isBoss = def.model === 'boss';

  const innerR = isBoss ? 1.95 : isStation ? 1.5 : 0.92;
  const outerR = isBoss ? 2.18 : isStation ? 1.72 : 1.12;
  const ringMat = glow(accent, {
    transparent: true,
    opacity: isBoss ? 0.72 : 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = mesh(new THREE.RingGeometry(innerR, outerR, 48), ringMat, 0, 0.045, 0);
  ring.rotation.x = -Math.PI / 2;
  root.add(ring);

  // Thin outer tick-ring for a more "game objective" feel.
  const tickMat = glow(accent2, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const ticks = mesh(new THREE.RingGeometry(outerR + 0.16, outerR + 0.21, 48, 1, 0, TAU), tickMat, 0, 0.042, 0);
  ticks.rotation.x = -Math.PI / 2;
  root.add(ticks);

  let floating;
  let baseY;
  let beam = null;
  if (isStation) {
    const st = makeStation(def.model, accent, accent2);
    root.add(st.structure);
    floating = st.float;
    baseY = st.baseY;
    floating.position.y = baseY;
    if (!isBoss) {
      beam = mesh(
        new THREE.CylinderGeometry(0.42, 0.78, 11, 16, 1, true),
        glow(accent, { transparent: true, opacity: 0.09, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
        0,
        5.5,
        0
      );
      root.add(beam);
    }
  } else {
    floating = new THREE.Group();
    floating.position.y = 1.75;
    floating.add(makeCollectibleModel(def.model, accent, accent2));
    baseY = 1.75;
    beam = mesh(
      new THREE.CylinderGeometry(0.26, 0.52, 9, 14, 1, true),
      glow(accent, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      0,
      4.5,
      0
    );
    root.add(beam);
  }
  root.add(floating);

  return { root, floating, baseY, ring, ringMat, tickMat, beam, group: root };
}

export { TAU };
