/**
 * GLTF scenery (assets/assets/models/scenery/*.gltf): golden pines + lanterns
 * outside the gate, dead trees / arches / crypt / graves / fences / pumpkins /
 * candles in the cursed academy. Loads asynchronously after the world is built.
 */
import { loadGLTF, enableShadows } from './models.js';

const BASE = 'scenery/';

function spawn(template, parent, x, y, z, rotY = 0, scale = 1) {
  const obj = template.clone(true);
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
  obj.scale.setScalar(scale);
  enableShadows(obj);
  parent.add(obj);
  return obj;
}

export function loadAcademyScenery(world) {
  const golden = world.goldenOnly;
  const cursed = world.cursedOnly;
  const root = world.root;
  const load = (name) => loadGLTF(BASE + name + '.gltf');
  const safe = (promise, label) => promise.then((template) => ({ template, label })).catch((err) => { console.warn(`Scenery ${label} failed to load`, err); return null; });

  // Gate arch (visible in both themes)
  safe(load('arch'), 'arch').then((r) => { if (r) spawn(r.template, root, 0, 0, 16.1, 0, 1.55); });

  // Golden courtyard: pine trees + lantern posts
  safe(load('tree_pine_yellow_large'), 'pineYellow').then((r) => {
    if (!r) return;
    for (const side of [-1, 1]) for (const z of [21, 28, 35, 42]) { const x = side * 12.6; spawn(r.template, golden, x, 0.45, z, side * 0.4 + z, 0.9); world.circleCollider(x, z, 0.7); }
  });
  safe(load('tree_pine_orange_large'), 'pineOrange').then((r) => {
    if (!r) return;
    for (const side of [-1, 1]) for (const z of [24.5, 31.5, 38.5, 44]) { const x = side * 18.2; spawn(r.template, golden, x, 0.45, z, z * 0.7, 0.82); world.circleCollider(x, z, 0.7); }
  });
  safe(load('post_lantern'), 'postLanternGolden').then((r) => {
    if (!r) return;
    for (const z of [22, 31, 40]) for (const side of [-1, 1]) {
      const x = side * 5.3;
      spawn(r.template, golden, x, 0, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.95);
      world.circleCollider(x, z, 0.3);
    }
  });

  // Cursed courtyard: dead trees
  const dead = [
    ['tree_dead_large_decorated', [-20.8, 12.0, 1.0], [20.8, 12.0, 1.05], [-8.6, -23.4, 0.95]],
    ['tree_dead_large', [21.0, 1.2, 1.0], [8.8, -23.8, 0.95], [-20.9, 2.6, 0.95]],
    ['tree_dead_medium', [-12.0, -16.6, 0.9], [5.6, 11.8, 0.85], [-3.2, -24.6, 0.8]],
    ['tree_dead_small', [-16.8, 13.6, 0.9], [16.8, 13.4, 0.9], [12.6, -17.6, 0.85]],
  ];
  for (const [name, ...spots] of dead) {
    safe(load(name), name).then((r) => {
      if (!r) return;
      spots.forEach(([x, z, s], i) => { spawn(r.template, cursed, x, 0.28 * s, z, i * 1.7 + x, s); world.circleCollider(x, z, 0.55); });
    });
  }

  // Crypt + graveyard
  safe(load('crypt'), 'crypt').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -6.2, 0, -30.6, 0, 0.62);
    world.boxCollider(-8.1, -4.3, -33.2, -28.0);
  });
  safe(load('grave_A'), 'graveA').then((r) => { if (r) { spawn(r.template, cursed, -10.8, 0, -28.6, 0.2, 0.85); } });
  safe(load('grave_B'), 'graveB').then((r) => { if (r) { spawn(r.template, cursed, -10.4, 0, -25.8, -0.15, 0.85); } });
  safe(load('gravestone'), 'gravestone').then((r) => { if (r) { spawn(r.template, cursed, -2.6, 0, -27.2, 0.1, 0.9); } });
  safe(load('gravemarker_A'), 'gravemarker').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -9.3, 0, -31.4, 0.3, 1);
    spawn(r.template, cursed, -3.4, 0, -30.6, -0.2, 1);
  });
  safe(load('fence'), 'fence').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -12.2, 0, -23.4, 0, 0.9);
    spawn(r.template, cursed, 12.4, 0, -17.4, 0, 0.9);
  });

  // Cursed lanterns / skull posts / candles / pumpkins
  safe(load('post_skull'), 'postSkull').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -14.2, 0, -19.4, 0.35, 0.95);
    spawn(r.template, cursed, -19.8, 0, -19.4, -0.35, 0.95);
    spawn(r.template, cursed, 21.0, 0, 11.2, -0.5, 0.95);
    world.circleCollider(-14.2, -19.4, 0.3); world.circleCollider(-19.8, -19.4, 0.3); world.circleCollider(21.0, 11.2, 0.3);
  });
  safe(load('post_lantern'), 'postLanternCursed').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -6.4, 0, 11.6, 0.55, 0.95);
    spawn(r.template, cursed, 6.6, 0, 11.4, -0.55, 0.95);
    world.circleCollider(-6.4, 11.6, 0.3); world.circleCollider(6.6, 11.4, 0.3);
  });
  safe(load('lantern_standing'), 'lanternStanding').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, 11.6, 0, -10.8, 0, 1.1);
    spawn(r.template, cursed, 11.6, 0, -7.2, 0, 1.1);
    spawn(r.template, cursed, -10.2, 0, 6.8, 0, 1.05);
  });
  safe(load('candle_triple'), 'candleTriple').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -6.2, 0, 4.3, 0.3, 1.4);
    spawn(r.template, cursed, -9.9, 0, 4.5, -0.4, 1.4);
  });
  safe(load('skull_candle'), 'skullCandle').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, 6.3, 0, 4.4, 0.5, 1.3);
    spawn(r.template, cursed, 10.7, 0, 4.2, -0.6, 1.3);
  });
  safe(load('candle'), 'candle').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, 12.6, 0, -6.1, 0, 1.5);
    spawn(r.template, cursed, 12.6, 0, -11.9, 0, 1.5);
  });
  safe(load('pumpkin_orange_jackolantern'), 'jack').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -13.6, 0, 12.6, 0.5, 1.05);
    spawn(r.template, cursed, 3.4, 0, -15.8, -0.4, 1.05);
    spawn(r.template, cursed, 12.2, 0, -5.2, 0.2, 0.9);
  });
  safe(load('pumpkin_yellow'), 'pumpkin').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -12.4, 0, 13.6, 0.9, 1.1);
    spawn(r.template, cursed, 14.3, 0, 12.5, 0.2, 1.0);
  });
  safe(load('pumpkin_orange_small'), 'pumpkinSmall').then((r) => {
    if (!r) return;
    spawn(r.template, cursed, -7.2, 0, -15.4, 0.4, 1.2);
    spawn(r.template, cursed, 13.2, 0, 13.4, 1.1, 1.2);
    spawn(r.template, cursed, 11.3, 0, -5.8, 0.7, 1.2);
  });
}
