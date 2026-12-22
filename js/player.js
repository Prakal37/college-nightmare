/**
 * Player: purple-robed student, third-person orbit camera, WASD + mouse controls,
 * cylinder-vs-box/circle collision resolution.
 */
import * as THREE from 'three';

const PLAYER_RADIUS = 0.5;
const WALK_SPEED = 5.4;
const RUN_SPEED = 9.2;
const CAM_DISTANCE = 6.4;
const CAM_TARGET_Y = 1.75;

function makeStudent() {
  const group = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x4b2388, roughness: 0.85, flatShading: true });
  const robeDark = new THREE.MeshStandardMaterial({ color: 0x2c1455, roughness: 0.9, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c15a, roughness: 0.45, metalness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b79c, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1d1322, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x17101f, roughness: 0.8 });

  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.45, 10), robeMat);
  robe.position.y = 0.78;
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.36, 10), robeMat);
  shoulders.position.y = 1.52;
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 6, 16), goldMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.14;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 6, 14), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.68;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skinMat);
  head.position.y = 1.95;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.y = 1.98;
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.14), hairMat);
  fringe.position.set(0, 2.13, 0.17);
  fringe.rotation.x = 0.35;
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.16), new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.85 }));
  satchel.position.set(0.42, 1.02, 0.22);
  satchel.rotation.z = -0.25;
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 5, 16), new THREE.MeshStandardMaterial({ color: 0x5a341c, roughness: 0.85 }));
  strap.position.set(0.08, 1.35, 0.1);
  strap.rotation.set(Math.PI / 2, 0.2, -0.85);

  const armGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.72, 7);
  const sleeveL = new THREE.Mesh(armGeo, robeDark);
  sleeveL.geometry.translate(0, -0.36, 0);
  sleeveL.position.set(-0.42, 1.6, 0);
  const sleeveR = sleeveL.clone();
  sleeveR.position.x = 0.42;
  const trimL = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.07, 7), goldMat);
  trimL.geometry.translate(0, -0.66, 0);
  sleeveL.add(trimL);
  const trimR = trimL.clone();
  sleeveR.add(trimR);

  const legMat = robeDark;
  const legGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.5, 6);
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.position.set(-0.18, 0.25, 0);
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.position.set(0.18, 0.25, 0);
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.3), shoeMat);
  shoeL.position.set(0, -0.24, 0.05);
  legL.add(shoeL);
  legR.add(shoeL.clone());

  group.add(robe, shoulders, hem, collar, head, hair, fringe, satchel, strap, sleeveL, sleeveR, legL, legR);
  return { group, sleeveL, sleeveR, legL, legR, robe };
}

export class Player {
  constructor(camera, domElement, world, initialSensitivity = 1) {
    this.camera = camera;
    this.dom = domElement;
    this.world = world;
    this.sensitivity = initialSensitivity;
    this.enabled = false;
    this.keys = new Set();
    this.dragging = false;
    this.dragPointerId = null;
    this.lastDrag = { x: 0, y: 0 };
    this.camYaw = 0;
    this.camPitch = 0.3;
    this.facing = Math.PI;
    this.walkPhase = 0;
    this.moving = false;
    this.running = false;
    this.camPos = new THREE.Vector3(0, 5, 44);
    this.lookAt = new THREE.Vector3(0, 1.7, 38);

    const built = makeStudent();
    this.mesh = built.group;
    this.parts = built;
    this.world.root.add(this.mesh);
    this.position = this.mesh.position;
    this.setPosition(0, 38);

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    domElement.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    domElement.addEventListener('click', () => {
      if (this.enabled && this.isPointerLocked() === false) this.requestPointerLock();
    });
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  isPointerLocked() {
    return document.pointerLockElement === this.dom;
  }

  requestPointerLock() {
    try {
      const result = this.dom.requestPointerLock?.();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      /* pointer lock unavailable — drag fallback still works */
    }
  }

  exitPointerLock() {
    try {
      if (document.pointerLockElement === this.dom) document.exitPointerLock?.();
    } catch {
      /* ignore */
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.dragging = false;
    }
  }

  setSensitivity(value) {
    this.sensitivity = value;
  }

  setPosition(x, z, yaw = 0) {
    this.position.set(x, 0, z);
    this.camYaw = yaw;
    this.facing = yaw + Math.PI;
    this.mesh.rotation.y = this.facing;
    this.snapCamera();
  }

  snapCamera() {
    this.updateCamera(1, true);
  }

  onKeyDown(e) {
    if (!this.enabled) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    }
  }

  onMouseMove(e) {
    if (!this.enabled) return;
    let dx = 0;
    let dy = 0;
    if (this.isPointerLocked()) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.dragging && e.pointerId === this.dragPointerId) {
      dx = e.clientX - this.lastDrag.x;
      dy = e.clientY - this.lastDrag.y;
      this.lastDrag.x = e.clientX;
      this.lastDrag.y = e.clientY;
    } else {
      return;
    }
    const scale = 0.0024 * this.sensitivity;
    this.camYaw -= dx * scale;
    this.camPitch = Math.max(-0.12, Math.min(0.95, this.camPitch + dy * scale));
  }

  onPointerDown(e) {
    if (!this.enabled || this.isPointerLocked()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Drag fallback only engages when pointer lock is not active.
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.lastDrag = { x: e.clientX, y: e.clientY };
  }

  onPointerUp(e) {
    if (e.pointerId === this.dragPointerId) {
      this.dragging = false;
      this.dragPointerId = null;
    }
  }

  resolveCollisions(pos) {
    const r = PLAYER_RADIUS;
    for (let pass = 0; pass < 2; pass += 1) {
      for (const c of this.world.colliders) {
        if (c.r !== undefined) {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const min = r + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 0.0001;
            const push = (min - d) / d;
            pos.x += dx * push;
            pos.z += dz * push;
          }
        } else {
          const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
          const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
          let dx = pos.x - nx;
          let dz = pos.z - nz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (d2 > 0.000001) {
              const d = Math.sqrt(d2);
              const push = (r - d) / d;
              pos.x += dx * push;
              pos.z += dz * push;
            } else {
              const left = pos.x - c.minX;
              const right = c.maxX - pos.x;
              const near = pos.z - c.minZ;
              const far = c.maxZ - pos.z;
              const m = Math.min(left, right, near, far);
              if (m === left) pos.x = c.minX - r;
              else if (m === right) pos.x = c.maxX + r;
              else if (m === near) pos.z = c.minZ - r;
              else pos.z = c.maxZ + r;
            }
          }
        }
      }
    }
    pos.x = Math.max(-30, Math.min(30, pos.x));
    pos.z = Math.max(-46, Math.min(47, pos.z));
  }

  /**
   * @param {number} dt seconds
   * @param {{motion?: boolean}} options motion=false freezes movement (cutscene)
   */
  update(dt, options = {}) {
    const allowMove = this.enabled && options.motion !== false;
    let moveX = 0;
    let moveZ = 0;
    if (allowMove) {
      const k = this.keys;
      const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const strafe = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      if (fwd !== 0 || strafe !== 0) {
        // Forward is the direction the camera looks (negative Z at yaw 0).
        const sin = Math.sin(this.camYaw);
        const cos = Math.cos(this.camYaw);
        const len = Math.hypot(fwd, strafe) || 1;
        moveX = (strafe * cos - fwd * sin) / len;
        moveZ = (-strafe * sin - fwd * cos) / len;
      }
      this.running = k.has('ShiftLeft') || k.has('ShiftRight');
    } else {
      this.running = false;
    }

    this.moving = moveX !== 0 || moveZ !== 0;
    if (this.moving) {
      const speed = this.running ? RUN_SPEED : WALK_SPEED;
      this.position.x += moveX * speed * dt;
      this.position.z += moveZ * speed * dt;
      this.resolveCollisions(this.position);
      const targetFacing = Math.atan2(moveX, moveZ);
      let diff = targetFacing - this.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.facing += diff * Math.min(1, dt * 12);
      this.walkPhase += dt * (this.running ? 13 : 8.5);
    } else {
      this.walkPhase += dt * 2;
    }
    this.mesh.rotation.y = this.facing;

    // Simple limb swing + bob.
    const swing = this.moving ? Math.sin(this.walkPhase) * (this.running ? 0.75 : 0.5) : Math.sin(this.walkPhase * 0.5) * 0.04;
    this.parts.sleeveL.rotation.x = swing;
    this.parts.sleeveR.rotation.x = -swing;
    this.parts.legL.rotation.x = -swing * 0.8;
    this.parts.legR.rotation.x = swing * 0.8;
    const bob = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.07 : Math.sin(this.walkPhase * 0.5) * 0.02;
    this.parts.robe.position.y = 0.78 + bob * 0.4;
    this.mesh.position.y = 0;

    this.updateCamera(dt, false);
  }

  updateCamera(dt, snap) {
    const tx = this.position.x;
    const ty = CAM_TARGET_Y;
    const tz = this.position.z;
    const dist = CAM_DISTANCE;
    const cp = Math.cos(this.camPitch);
    const desiredX = tx + Math.sin(this.camYaw) * cp * dist;
    const desiredZ = tz + Math.cos(this.camYaw) * cp * dist;
    const desiredY = ty + Math.sin(this.camPitch) * dist + 0.6;
    const k = snap ? 1 : 1 - Math.exp(-dt * 10);
    this.camPos.x += (desiredX - this.camPos.x) * k;
    this.camPos.y += (desiredY - this.camPos.y) * k;
    this.camPos.z += (desiredZ - this.camPos.z) * k;
    this.lookAt.x += (tx - this.lookAt.x) * k;
    this.lookAt.y += (ty - this.lookAt.y) * k;
    this.lookAt.z += (tz - this.lookAt.z) * k;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAt);
  }
}
