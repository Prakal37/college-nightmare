/**
 * Scoring helpers. Every mission is scored out of 100.
 * World 1 CGPA = average mission score / 10  (average 92 => 9.20 / 10).
 */
import { WORLD_1_MISSIONS } from './world1-data.js';

export const MAX_SCORE = 100;
export const WORLD_1_AWARD = 'First-Year Survivor';

export function clampScore(score) {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(MAX_SCORE, Math.round(score)));
}

export function computeCgpa(missionScores = {}) {
  const values = Object.values(missionScores).filter((v) => Number.isFinite(v));
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length / 10;
}

export function formatCgpa(cgpa) {
  return `${(Number.isFinite(cgpa) ? cgpa : 0).toFixed(2)} / 10`;
}

export function formatScore(score) { return `${clampScore(score)} / 100`; }

export function buildWorld1Results(missionScores = {}) {
  return WORLD_1_MISSIONS.map((mission) => ({
    id: mission.id,
    number: mission.number,
    title: mission.title,
    score: Number.isFinite(missionScores[mission.id]) ? clampScore(missionScores[mission.id]) : 0,
  }));
}

export function scoreCollect(items, collectedIds, exit) {
  let score = 0;
  for (const item of items) if (collectedIds.has(item.id)) score += item.points ?? 0;
  if (exit && collectedIds.has(exit.id)) score += exit.points ?? 0;
  return clampScore(score);
}

export function scoreQuiz(questions, correctCount) {
  if (!questions.length) return 0;
  return clampScore((correctCount / questions.length) * MAX_SCORE);
}

export function scoreOrder(items, placedIds) {
  const total = items.length;
  if (!total) return 0;
  const answerKey = items.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((item) => item.id);
  let correct = 0;
  placedIds.forEach((id, index) => { if (answerKey[index] === id) correct += 1; });
  return clampScore((correct / total) * MAX_SCORE);
}
