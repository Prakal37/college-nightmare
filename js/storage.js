/**
 * localStorage save system. Every access is wrapped in try/catch so the game
 * keeps working in private-mode browsers or when storage is unavailable.
 */
import { AVATARS, WORLDS } from './data.js';

export const SAVE_KEY = 'college-nightmare-save-v1';
export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS = Object.freeze({ muted: false, music: 0.45, sfx: 0.7 });

function freshWorlds() {
  const worlds = {};
  for (const world of WORLDS) {
    worlds[world.id] = { completed: false, score: 0, cgpa: 0 };
  }
  return worlds;
}

export function createSave(name = 'Student', avatarId = AVATARS[0].id) {
  return {
    version: SAVE_VERSION,
    name: sanitizeName(name),
    avatar: AVATARS.some((a) => a.id === avatarId) ? avatarId : AVATARS[0].id,
    unlocked: 1,
    currentWorld: 1,
    worlds: freshWorlds(),
    runs: {},
    settings: { ...DEFAULT_SETTINGS },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function sanitizeName(name) {
  const clean = String(name ?? '').replace(/[<>]/g, '').trim().slice(0, 20);
  return clean || 'Student';
}

function toScore(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    s.muted = Boolean(raw.muted);
    if (Number.isFinite(Number(raw.music))) s.music = Math.max(0, Math.min(1, Number(raw.music)));
    if (Number.isFinite(Number(raw.sfx))) s.sfx = Math.max(0, Math.min(1, Number(raw.sfx)));
  }
  return s;
}

function sanitizeMissions(raw, world) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const mission of world.missions) {
    if (Number.isFinite(Number(raw[mission.id]))) out[mission.id] = toScore(raw[mission.id]);
  }
  return out;
}

/** Validate and repair anything loaded from storage. Returns null if unusable. */
export function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const save = createSave(raw.name, raw.avatar);
  save.unlocked = Math.max(1, Math.min(WORLDS.length, Math.floor(Number(raw.unlocked)) || 1));
  save.currentWorld = Math.max(1, Math.min(WORLDS.length, Math.floor(Number(raw.currentWorld)) || 1));

  for (const world of WORLDS) {
    const stored = raw.worlds && typeof raw.worlds === 'object' ? raw.worlds[world.id] : null;
    if (!stored || typeof stored !== 'object') continue;
    const score = toScore(stored.score);
    save.worlds[world.id] = {
      completed: Boolean(stored.completed),
      score: stored.completed ? score : 0,
      cgpa: stored.completed ? Math.round((score / 10) * 100) / 100 : 0,
    };
  }

  if (raw.runs && typeof raw.runs === 'object') {
    for (const world of WORLDS) {
      const run = raw.runs[world.id];
      if (!run || typeof run !== 'object') continue;
      const worldDef = world;
      const missionIndex = Math.max(0, Math.min(worldDef.missions.length - 1, Math.floor(Number(run.missionIndex)) || 0));
      save.runs[world.id] = {
        missionIndex,
        missionScores: sanitizeMissions(run.missionScores, worldDef),
      };
    }
  }

  // Unlock consistency: completing world N always unlocks N+1.
  for (const world of WORLDS) {
    if (save.worlds[world.id]?.completed) {
      save.unlocked = Math.max(save.unlocked, Math.min(WORLDS.length, world.id + 1));
    }
  }
  save.settings = sanitizeSettings(raw.settings);
  if (Number.isFinite(Number(raw.createdAt))) save.createdAt = Number(raw.createdAt);
  save.updatedAt = Date.now();
  return save;
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return sanitizeSave(JSON.parse(raw));
  } catch (err) {
    console.warn('[College Nightmare] Could not read save:', err);
    return null;
  }
}

export function writeSave(save) {
  try {
    save.updatedAt = Date.now();
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (err) {
    console.warn('[College Nightmare] Could not write save:', err);
    return false;
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    return true;
  } catch (err) {
    console.warn('[College Nightmare] Could not clear save:', err);
    return false;
  }
}
