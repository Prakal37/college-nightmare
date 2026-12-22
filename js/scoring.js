/**
 * Shared scoring rules.
 * - Each step scores 0..100.
 * - A mission score is the average of its step scores.
 * - A world score is the average of its mission scores.
 * - CGPA = world score / 10. Overall CGPA = average of the four worlds' scores / 10.
 */

export const ORDER_SCORE_LADDER = [100, 75, 50, 25];

export function clampScore(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function average(values) {
  const list = (values || []).filter((v) => Number.isFinite(v));
  if (!list.length) return 0;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

/** Percentage of correct answers, rounded to a whole score. */
export function quizScore(correct, total) {
  if (!total) return 0;
  return clampScore((correct / total) * 100);
}

/** Fewer attempts mean a higher score. 1st try = 100, 2nd = 75, 3rd = 50, 4th+ = 25. */
export function orderScore(attempts) {
  const index = Math.min(Math.max(Math.floor(attempts || 1), 1), ORDER_SCORE_LADDER.length) - 1;
  return ORDER_SCORE_LADDER[index];
}

/** Collecting every required item earns the full step score. */
export function collectScore() {
  return 100;
}

export function missionScore(stepScores) {
  return clampScore(average(stepScores));
}

export function worldScore(missionScores) {
  return clampScore(average(missionScores));
}

/** CGPA for one year: score / 10, on a 10-point scale, two decimals. */
export function scoreToCgpa(score) {
  return Math.round((clampScore(score) / 10) * 100) / 100;
}

/**
 * Overall CGPA from up to four world scores (null/undefined = not completed yet).
 * It is always the average score of the supplied worlds divided by 10.
 */
export function overallCgpa(scores) {
  const list = (scores || []).filter((s) => Number.isFinite(s));
  if (!list.length) return null;
  return Math.round((average(list) / 10) * 100) / 100;
}

export function formatCgpa(cgpa) {
  if (!Number.isFinite(cgpa)) return '—';
  return cgpa.toFixed(2);
}

export function gradeFor(cgpa) {
  if (!Number.isFinite(cgpa)) return '—';
  if (cgpa >= 9) return 'O';
  if (cgpa >= 8) return 'A+';
  if (cgpa >= 7) return 'A';
  if (cgpa >= 6) return 'B+';
  if (cgpa >= 5) return 'B';
  if (cgpa >= 4) return 'C';
  return 'F';
}

/** Deterministic Fisher-Yates shuffle using a supplied rng (defaults to Math.random). */
export function shuffle(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
