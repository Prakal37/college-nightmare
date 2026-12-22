/**
 * localStorage helpers for World 1 — every access is wrapped in try/catch so
 * private browsing modes or disabled storage never break the game.
 */
import { GAME } from './world1-data.js';

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}
function safeRead(key) {
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function safeWrite(key, value) {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch { return false; }
}
function safeRemove(key) {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch { return false; }
}

function normaliseSave(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const playerName = typeof raw.playerName === 'string' ? raw.playerName.trim().slice(0, 20) : '';
  if (!playerName) return null;
  const scores = {};
  if (raw.missionScores && typeof raw.missionScores === 'object') {
    for (const [id, score] of Object.entries(raw.missionScores)) {
      if (typeof score === 'number' && Number.isFinite(score)) scores[id] = Math.max(0, Math.min(100, Math.round(score)));
    }
  }
  return {
    version: 1,
    playerName,
    worlds: {
      1: {
        missionScores: scores,
        completed: Boolean(raw.completed),
        cgpa: typeof raw.cgpa === 'number' ? raw.cgpa : 0,
        award: typeof raw.award === 'string' ? raw.award : null,
      },
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * Save shape:
 * { version: 1, playerName, worlds: { 1: { missionScores, completed, cgpa, award } }, updatedAt }
 */
export function loadSave() { return normaliseSave(safeRead(GAME.saveKey)); }
export function writeSave(save) { return safeWrite(GAME.saveKey, { ...save, updatedAt: new Date().toISOString() }); }
export function clearSave() { return safeRemove(GAME.saveKey); }

export function loadSettings() {
  const raw = safeRead(GAME.settingsKey);
  const sensitivity = raw && typeof raw.sensitivity === 'number' && Number.isFinite(raw.sensitivity)
    ? Math.max(0.4, Math.min(2.5, raw.sensitivity)) : 1;
  return { sensitivity };
}
export function writeSettings(settings) {
  return safeWrite(GAME.settingsKey, { sensitivity: Math.max(0.4, Math.min(2.5, Number(settings.sensitivity) || 1)) });
}
