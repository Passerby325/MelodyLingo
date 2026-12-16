import type { UserStats, Word } from '../types';

// Calendar ordinals use local dates, so a 23- or 25-hour day still counts once.
export function dayKey(time = Date.now()) {
  const date = new Date(time);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function currentStreak(stats: UserStats, now = Date.now()) {
  return stats.lastPracticeDate != null && dayKey(now) - dayKey(stats.lastPracticeDate) <= 1
    ? stats.streakDays
    : 0;
}

export function addAttempt(stats: UserStats, time: number): UserStats {
  const day = dayKey(time);
  const previous = stats.lastPracticeDate == null ? null : dayKey(stats.lastPracticeDate);
  const daily = { ...stats.daily, [day]: (stats.daily?.[day] ?? 0) + 1 };
  return {
    ...stats,
    daily,
    lastPracticeDate: time,
    streakDays: previous === day ? Math.max(1, stats.streakDays) : currentStreak(stats, time) + 1,
  };
}

export function recount(stats: UserStats, words: Word[]): UserStats {
  return { ...stats, totalWords: words.length, masteredWords: words.filter((w) => w.isMastered).length };
}
