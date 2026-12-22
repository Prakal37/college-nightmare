/**
 * GameWorld - owns the Three.js renderer, scene, camera, player, collision,
 * interactables and the per-world environment. Driven by app.js with dt + input.
 */
import * as THREE from 'three';
import { ARENA_RADIUS, TAU, clamp, lerpAngle, disposeObject } from './world/helpers.js';
import { ENV_BUILDERS } from './world/environments.js';
import { createPlayer, buildInteractable } from './world/props.js';
import { getAvatar } from './data.js';

const PLAYER_RADIUS = 0.5;
export const SPAWN = { x: 0, z: 15 };
const INTERACT_RANGE = 3.1;
const BOSS_RANGE = 3.6;

export const THEME_ACCENTS = {
  campus: { accent: 0xb36bff, accent2: 0xff62d6 },
  forest: { accent: 0x66ff9e, accent2: 0xc06bff },
  shadow: { accent: 0x6be6ff, accent2: 0xa26bff },
  throne: { accent: 0xff5a70, accent2: 0xffc36b },
};

export class GameWorld {
  constructor(canvas, { avatar } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 260);
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3(0, 1.6, 0);
    this.camYaw = 0;
    this.camPitch = 0.31;
    this.camDist = 12.2;

    this.time = 0;
    this.worldDef = null;
    this.env = null;
    this.currentMission = null;
    this.currentStep = null;
    this.interactables = [];
    this.effects = [];
    this.bossDefeatT = null;

    this.vel = new THREE.Vector2(0, 0);
    this.heading = Math.PI;
    this.walkPhase = 0;

    this.effectsGroup = new THREE.Group();
    this.scene.add(this.effectsGroup);
    this.missionGroup = new THREE.Group();
    this.scene.add(this.missionGroup);

    // Player (shadow is a separate mesh so it always stays flat on the ground).
    this.player = createPlayer(getAvatar(avatar));
    this.player.group.position.set(SPAWN.x, 0, SPAWN.z);
    this.player.group.rotation.y = this.heading;
    this.player.shadow.position.set(SPAWN.x, 0.035, SPAWN.z);
    this.scene.add(this.player.group);
    this.scene.add(this.player.shadow);

    // Pointer drag orbits the follow camera.
    this._dragging = false;
    this._lastX = 0;
    this._lastY = 0;
    this._pointerId = null;
    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this._dragging = true;
      this._pointerId = e.pointerId;
      this._lastX = e.clientX;
      this._lastY = e.clientY;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      this.canvas.classList.add('dragging');
    };
    this._onPointerMove = (e) => {
      if (!this._dragging) return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = clamp(this.camPitch + dy * 0.004, 0.22, 1.05);
    };
    this._onPointerUp = (e) => {
      if (!this._dragging) return;
      if (this._pointerId !== null && e.pointerId !== this._pointerId) return;
      this._dragging = false;
      this._pointerId = null;
      this.canvas.classList.remove('dragging');
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    this._onContext = (e) => e.preventDefault();
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('contextmenu', this._onContext);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  /* ------------------------------------------------------------------ */
  /*  Size                                                               */
  /* ------------------------------------------------------------------ */

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth || 1280;
    const h = this.canvas.clientHeight || window.innerHeight || 720;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  }

  /* ------------------------------------------------------------------ */
  /*  World + step loading                                               */
  /* ------------------------------------------------------------------ */

  loadWorld(worldDef) {
    this.clearInteractables();
    this.clearEnvironment();
    this.clearEffects();
    this.bossDefeatT = null;
    this.worldDef = worldDef;
    this.currentMission = null;
    this.currentStep = null;

    const builder = ENV_BUILDERS[worldDef.theme];
    if (!builder) throw new Error(`Unknown world theme: ${worldDef.theme}`);
    const env = builder();
    this.env = env;
    this.scene.add(env.group);
    this.scene.background = new THREE.Color(env.bg);
    this.scene.fog = new THREE.FogExp2(env.fogColor, env.fogDensity);
    this.scene.add(this.missionGroup);
    this.scene.add(this.effectsGroup);
    this.resetPlayer();
  }

  clearEnvironment() {
    if (this.env) {
      this.scene.remove(this.env.group);
      disposeObject(this.env.group);
      this.env = null;
    }
  }

  /** Build the interactables for the current step of the current mission. */
  loadStep(step, mission) {
    this.clearInteractables();
    this.currentStep = step;
    this.currentMission = mission;
    const accents = THEME_ACCENTS[this.worldDef.theme] || THEME_ACCENTS.campus;

    const spawnOne = (def) => {
      const isBoss = def.model === 'boss';
      const built = buildInteractable({
        ...def,
        accent: isBoss ? 0xff445f : accents.accent,
        accent2: accents.accent2,
      });
      this.missionGroup.add(built.root);
      const item = {
        ...def,
        ...built,
        phase: this.interactables.length * 1.7 + 0.4,
        collected: false,
        promptText: `${def.action} ${def.label}`,
      };
      this.interactables.push(item);
      return item;
    };

    if (step.kind === 'collect') {
      step.items.forEach((item, i) => {
        spawnOne({
          id: `collect-${i}`,
          kind: 'collect',
          x: item.x,
          z: item.z,
          label: item.name,
          action: step.action || 'Collect',
          model: item.model || 'orb',
          reach: INTERACT_RANGE,
          solid: 0,
        });
      });
    } else if (step.kind === 'quiz' || step.kind === 'order') {
      const isBoss = step.stationModel === 'boss';
      spawnOne({
        id: 'station',
        kind: 'station',
        x: step.station.x,
        z: step.station.z,
        label: step.stationName,
        action: step.verb || 'Use',
        model: step.stationModel,
        reach: isBoss ? BOSS_RANGE : INTERACT_RANGE,
        solid: isBoss ? 0 : 0.85,
      });
    }
  }

  clearInteractables() {
    for (const it of this.interactables) {
      this.missionGroup.remove(it.root);
      disposeObject(it.root);
    }
    this.interactables = [];
  }

  /** The interactable in reach of the player, or null. */
  nearestInteractable() {
    const p = this.player.group.position;
    let best = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (it.collected) continue;
      const d = Math.hypot(p.x - it.x, p.z - it.z);
      if (d <= (it.reach || INTERACT_RANGE) && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    return best;
  }

  /** Remove an interactable with a small pickup burst. */
  collectInteractable(id) {
    const it = this.interactables.find((i) => i.id === id && !i.collected);
    if (!it) return null;
    it.collected = true;
    const accents = THEME_ACCENTS[this.worldDef?.theme] || THEME_ACCENTS.campus;
    this.spawnBurst(it.x, it.kind === 'station' ? 1.6 : 1.4, it.z, it.kind === 'station' ? 0xffffff : accents.accent2);
    this.missionGroup.remove(it.root);
    disposeObject(it.root);
    this.interactables = this.interactables.filter((i) => i !== it);
    return it;
  }

  /* ------------------------------------------------------------------ */
  /*  Effects                                                            */
  /* ------------------------------------------------------------------ */

  spawnBurst(x, y, z, color) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const geo = new THREE.OctahedronGeometry(0.095, 0);
    const particles = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      const a = (i / 16) * TAU + Math.random() * 0.5;
      const sp = 2 + Math.random() * 3.2;
      particles.push({ m, vx: Math.cos(a) * sp, vy: 1.8 + Math.random() * 4.2, vz: Math.sin(a) * sp });
      group.add(m);
    }
    this.effectsGroup.add(group);
    this.effects.push({ group, particles, geo, life: 0.7, max: 0.7 });
  }

  clearEffects() {
    for (const fx of this.effects) {
      this.effectsGroup.remove(fx.group);
      fx.geo.dispose();
      for (const p of fx.particles) p.m.material.dispose();
    }
    this.effects = [];
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      const k = Math.max(fx.life, 0) / fx.max;
      for (const p of fx.particles) {
        p.m.position.x += p.vx * dt;
        p.m.position.y += p.vy * dt;
        p.m.position.z += p.vz * dt;
        p.vy -= 9 * dt;
        p.m.material.opacity = k;
        p.m.scale.setScalar(0.5 + k * 0.9);
      }
      if (fx.life <= 0) {
        this.effectsGroup.remove(fx.group);
        fx.geo.dispose();
        for (const p of fx.particles) p.m.material.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  /** Start the Witch Queen's defeat animation (rise, spin, vanish). */
  setBossDefeated() {
    if (this.bossDefeatT === null) {
      this.bossDefeatT = 0;
      if (this.env?.boss) {
        const p = this.env.boss.position;
        this.spawnBurst(p.x, p.y + 3, p.z, 0xffc36b);
        this.spawnBurst(p.x, p.y + 2, p.z, 0xff4d6d);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Player + camera                                                    */
  /* ------------------------------------------------------------------ */

  resetPlayer() {
    this.player.group.position.set(SPAWN.x, 0, SPAWN.z);
    this.vel.set(0, 0);
    this.heading = Math.PI;
    this.player.group.rotation.y = this.heading;
    this.walkPhase = 0;
    this.camYaw = 0;
    this.camPitch = 0.31;
    this.snapCamera();
  }

  teleport(x, z) {
    const r = Math.hypot(x, z);
    const k = r > ARENA_RADIUS ? ARENA_RADIUS / r : 1;
    this.player.group.position.set(x * k, 0, z * k);
    this.vel.set(0, 0);
    this.player.shadow.position.set(x * k, 0.035, z * k);
    this.snapCamera();
  }

  teleportToInteractable(id, standoff = 1.6) {
    const it = this.interactables.find((i) => i.id === id);
    if (!it) return null;
    // Stand on the +z side of the target unless that would leave the arena.
    let tx = it.x;
    let tz = it.z + standoff;
    if (it.kind === 'station' && it.model === 'boss') {
      tx = it.x;
      tz = it.z + 1.2;
    }
    this.teleport(tx, tz);
    return { x: tx, z: tz };
  }

  cameraTarget(out = new THREE.Vector3()) {
    const p = this.player.group.position;
    const cp = Math.cos(this.camPitch);
    const sp = Math.sin(this.camPitch);
    out.set(p.x + Math.sin(this.camYaw) * cp * this.camDist, sp * this.camDist + 1.4, p.z + Math.cos(this.camYaw) * cp * this.camDist);
    return out;
  }

  snapCamera() {
    this.cameraTarget(this.camPos);
    const p = this.player.group.position;
    this.camLook.set(p.x, 1.55, p.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  updatePlayer(dt, input) {
    const allow = input?.allowMove !== false;
    let ix = 0;
    let iz = 0;
    if (allow) {
      if (input?.forward) iz += 1;
      if (input?.back) iz -= 1;
      if (input?.right) ix += 1;
      if (input?.left) ix -= 1;
    }
    const len = Math.hypot(ix, iz);
    const moving = len > 0;
    const running = moving && Boolean(input?.run);
    const speed = running ? 8.6 : 5.2;

    let vx = 0;
    let vz = 0;
    if (moving) {
      // Camera-relative movement basis.
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      vx = ((fwdX * iz + rightX * ix) / len) * speed;
      vz = ((fwdZ * iz + rightZ * ix) / len) * speed;
    }
    const k = 1 - Math.exp(-dt * 14);
    this.vel.x += (vx - this.vel.x) * k;
    this.vel.y += (vz - this.vel.y) * k;

    const pos = this.player.group.position;
    let nx = pos.x + this.vel.x * dt;
    let nz = pos.z + this.vel.y * dt;

    // Resolve against circular colliders (environment props + solid stations).
    const colliders = this.env ? this.env.obstacles : [];
    for (let iter = 0; iter < 2; iter++) {
      for (const c of colliders) {
        const dx = nx - c.x;
        const dz = nz - c.z;
        const rr = c.r + PLAYER_RADIUS;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          nx = c.x + (dx / d) * rr;
          nz = c.z + (dz / d) * rr;
        }
      }
      for (const it of this.interactables) {
        if (!it.solid) continue;
        const dx = nx - it.x;
        const dz = nz - it.z;
        const rr = it.solid + PLAYER_RADIUS;
        const d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          nx = it.x + (dx / d) * rr;
          nz = it.z + (dz / d) * rr;
        }
      }
      const br = Math.hypot(nx, nz);
      if (br > ARENA_RADIUS) {
        nx = (nx / br) * ARENA_RADIUS;
        nz = (nz / br) * ARENA_RADIUS;
      }
    }
    pos.x = nx;
    pos.z = nz;

    if (moving) {
      const target = Math.atan2(vx, vz);
      this.heading = lerpAngle(this.heading, target, 1 - Math.exp(-dt * 14));
    }
    this.player.group.rotation.y = this.heading;

    // Procedural walk / idle / cape animation.
    const horizSpeed = Math.hypot(this.vel.x, this.vel.y);
    const ratio = Math.min(horizSpeed / 8.6, 1);
    const p = this.player.parts;
    if (horizSpeed > 0.45) {
      this.walkPhase += dt * (6.5 + ratio * 8.0);
      const swing = Math.sin(this.walkPhase) * (0.32 + ratio * 0.5);
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.85;
      p.armR.rotation.x = swing * 0.85;
      p.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07 * (0.5 + ratio);
      p.body.rotation.z = Math.sin(this.walkPhase) * 0.03;
    } else {
      const idle = Math.sin(this.time * 2);
      p.legL.rotation.x *= 0.85;
      p.legR.rotation.x *= 0.85;
      p.armL.rotation.x = idle * 0.05 + 0.04;
      p.armR.rotation.x = -idle * 0.05 + 0.04;
      p.body.position.y = idle * 0.025;
      p.body.rotation.z = 0;
    }
    p.cape.rotation.x = 0.08 + ratio * 0.45 + Math.sin(this.time * 3.1) * 0.035;
    this.player.shadow.position.set(nx, 0.035, nz);
  }

  updateCamera(dt) {
    const target = this.cameraTarget(new THREE.Vector3());
    const k = 1 - Math.exp(-dt * 9);
    this.camPos.lerp(target, k);
    this.camera.position.copy(this.camPos);
    const p = this.player.group.position;
    this.camLook.lerp(new THREE.Vector3(p.x, 1.55, p.z), 1 - Math.exp(-dt * 12));
    this.camera.lookAt(this.camLook);
  }

  /* ------------------------------------------------------------------ */
  /*  Per-frame update                                                   */
  /* ------------------------------------------------------------------ */

  update(dt, input = {}) {
    this.time += dt;

    if (this.env) {
      for (const fn of this.env.updates) fn(this.time, dt, this);
    }

    // Witch Queen defeat animation.
    if (this.env?.boss && this.bossDefeatT !== null) {
      this.bossDefeatT += dt;
      const p = Math.min(this.bossDefeatT / 1.8, 1);
      const ease = p * p * (3 - 2 * p);
      this.env.boss.position.y = this.env.bossBaseY + ease * 7;
      this.env.boss.rotation.y += dt * (4 + ease * 9);
      this.env.boss.scale.setScalar(1.12 * Math.max(0.001, 1 - ease));
      if (this.env.bossLight) this.env.bossLight.intensity = 55 * (1 - ease);
      if (this.env.aura) {
        this.env.aura.material.opacity = 0.65 * (1 - ease);
        this.env.aura.scale.setScalar(1 + ease * 1.5);
      }
      if (p >= 1) this.env.boss.visible = false;
    }

    this.updatePlayer(dt, input);

    for (const it of this.interactables) {
      const bob = it.kind === 'station' ? 0.14 : 0.2;
      it.floating.position.y = it.baseY + Math.sin(this.time * 1.9 + it.phase) * bob;
      it.floating.rotation.y += dt * (it.kind === 'station' ? 0.45 : 1.05);
      it.ring.scale.setScalar(1 + Math.sin(this.time * 2.3 + it.phase) * 0.05);
      it.ringMat.opacity = 0.66 + Math.sin(this.time * 2.7 + it.phase) * 0.18;
    }

    this.updateEffects(dt);
    this.updateCamera(dt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  setAvatar(id) {
    this.player.setAvatar(getAvatar(id));
  }

  /* ------------------------------------------------------------------ */
  /*  Introspection (used by HUD + test hooks)                           */
  /* ------------------------------------------------------------------ */

  getState() {
    const p = this.player.group.position;
    return {
      theme: this.worldDef?.theme ?? null,
      time: this.time,
      player: { x: p.x, z: p.z, heading: this.heading },
      camera: { yaw: this.camYaw, pitch: this.camPitch },
      interactables: this.interactables.map((it) => ({
        id: it.id,
        kind: it.kind,
        x: it.x,
        z: it.z,
        label: it.label,
        action: it.action,
        prompt: it.promptText,
      })),
      bossDefeatT: this.bossDefeatT,
    };
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('contextmenu', this._onContext);
    window.removeEventListener('resize', this._onResize);
    this.clearInteractables();
    this.clearEnvironment();
    this.clearEffects();
    disposeObject(this.player.group);
    this.player.shadow.geometry.dispose();
    this.player.shadow.material.dispose();
    this.renderer.dispose();
  }
}
