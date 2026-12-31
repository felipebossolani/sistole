// Saved data. Private windows and full disks can throw, so the game always works without it.

const KEY = 'sistole';
const EMPTY = { lang: null, muted: false, unlocked: 1, stageBest: {}, dailyBest: {} };
const DAILY_KEPT = 30;

let data = { ...EMPTY };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  if (saved && typeof saved === 'object') data = { ...EMPTY, ...saved };
} catch {
  // Corrupt or blocked storage: start fresh.
}

export const saved = () => data;

export function save(changes) {
  data = { ...data, ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Kept in memory for this visit.
  }
}

// Both return true when the score is a new record.
export function recordDaily(seed, score) {
  const before = data.dailyBest[seed] ?? 0;
  if (score <= before) return false;
  const { [seed]: _, ...others } = data.dailyBest;
  const kept = Object.entries(others).slice(-(DAILY_KEPT - 1));
  save({ dailyBest: { ...Object.fromEntries(kept), [seed]: score } });
  return true;
}

export function recordStage(stage, score) {
  const before = data.stageBest[stage] ?? 0;
  if (score <= before) return false;
  save({ stageBest: { ...data.stageBest, [stage]: score } });
  return true;
}
