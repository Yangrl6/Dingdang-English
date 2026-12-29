import { DailyLog, ReviewRating, WordProgress } from '../types/vocab';

/**
 * Standard Ebbinghaus forgetting-curve review intervals across 9 stages.
 * Stage 0 = Unseen/New word.
 * Stage 9 = Long-term Mastered (30 days+).
 */
export interface EbbinghausStageInfo {
  stage: number;
  label: string;
  intervalLabel: string;
  intervalMs: number;
  /** Approximate stability constant S in hours for R(t) = exp(-t / S) */
  stabilityHours: number;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const EBBINGHAUS_STAGES: EbbinghausStageInfo[] = [
  { stage: 0, label: '未学习', intervalLabel: '待初学', intervalMs: 0, stabilityHours: 0.5 },
  { stage: 1, label: '第 1 轮', intervalLabel: '20 分钟后', intervalMs: 20 * MINUTE, stabilityHours: 1.5 },
  { stage: 2, label: '第 2 轮', intervalLabel: '1 小时后', intervalMs: 1 * HOUR, stabilityHours: 6 },
  { stage: 3, label: '第 3 轮', intervalLabel: '9 小时后', intervalMs: 9 * HOUR, stabilityHours: 22 },
  { stage: 4, label: '第 4 轮', intervalLabel: '1 天后', intervalMs: 1 * DAY, stabilityHours: 52 },
  { stage: 5, label: '第 5 轮', intervalLabel: '2 天后', intervalMs: 2 * DAY, stabilityHours: 110 },
  { stage: 6, label: '第 6 轮', intervalLabel: '4 天后', intervalMs: 4 * DAY, stabilityHours: 230 },
  { stage: 7, label: '第 7 轮', intervalLabel: '7 天后', intervalMs: 7 * DAY, stabilityHours: 420 },
  { stage: 8, label: '第 8 轮', intervalLabel: '15 天后', intervalMs: 15 * DAY, stabilityHours: 900 },
  { stage: 9, label: '已掌握', intervalLabel: '30 天后', intervalMs: 30 * DAY, stabilityHours: 1800 },
];

export function getStageInfo(stage: number): EbbinghausStageInfo {
  const clamped = Math.max(0, Math.min(9, stage));
  return EBBINGHAUS_STAGES[clamped];
}

/**
 * Exponential forgetting curve: R(t) = e^(-t / S)
 * Returns percentage 0..100
 */
export function computeRetentionPercent(hoursElapsed: number, stabilityHours: number): number {
  if (hoursElapsed <= 0) return 100;
  if (stabilityHours <= 0) return 0;
  const r = Math.exp(-hoursElapsed / stabilityHours) * 100;
  return Math.max(0, Math.min(100, Math.round(r)));
}

export function createEmptyProgress(wordId: string): WordProgress {
  return {
    wordId,
    stage: 0,
    lastReviewedAt: 0,
    nextReviewAt: 0,
    correctCount: 0,
    wrongCount: 0,
    fuzzyCount: 0,
    inNotebook: false,
    note: '',
    aiExamples: [],
  };
}

export function applyReviewRating(
  existing: WordProgress | undefined,
  wordId: string,
  rating: ReviewRating,
  now = Date.now(),
): WordProgress {
  const base = existing ? { ...existing } : createEmptyProgress(wordId);
  let nextStage = base.stage;

  if (rating === 'know') {
    nextStage = Math.min(9, base.stage + 1);
    base.correctCount += 1;
  } else if (rating === 'fuzzy') {
    // Hold steady or pull back one notch so it repeats sooner
    nextStage = base.stage === 0 ? 1 : Math.max(1, base.stage - 1);
    base.fuzzyCount += 1;
  } else {
    // Forgot -> reset to stage 1 (20 min) & auto-save into Vocabulary Notebook
    nextStage = 1;
    base.wrongCount += 1;
    base.inNotebook = true;
  }

  const stageInfo = getStageInfo(nextStage);
  // Fuzzy reviews return at 50% interval for quicker reinforcement
  const intervalMs = rating === 'fuzzy' ? Math.round(stageInfo.intervalMs * 0.5) : stageInfo.intervalMs;

  return {
    ...base,
    stage: nextStage,
    lastReviewedAt: now,
    nextReviewAt: now + intervalMs,
  };
}

export function isWordDue(progress: WordProgress | undefined, now = Date.now()): boolean {
  if (!progress || progress.stage === 0) return false;
  return progress.nextReviewAt > 0 && progress.nextReviewAt <= now;
}

export function formatRelativeReviewTime(nextReviewAt: number, now = Date.now()): { text: string; isDue: boolean } {
  if (!nextReviewAt) return { text: '未安排', isDue: false };
  const diff = nextReviewAt - now;
  const abs = Math.abs(diff);
  const overdue = diff <= 0;

  let duration = '';
  if (abs < MINUTE) {
    duration = '不足 1 分钟';
  } else if (abs < HOUR) {
    duration = `${Math.round(abs / MINUTE)} 分钟`;
  } else if (abs < DAY) {
    const hrs = Math.round(abs / HOUR);
    duration = `${hrs} 小时`;
  } else {
    const days = Math.round(abs / DAY);
    duration = `${days} 天`;
  }

  if (overdue) {
    return {
      text: abs < MINUTE ? '现在待复习' : `已逾期 ${duration}`,
      isDue: true,
    };
  }
  return {
    text: `${duration}后复习`,
    isDue: false,
  };
}

export function getDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPastDateKeys(days: number, end = new Date()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(end);
    dt.setDate(end.getDate() - i);
    keys.push(getDateKey(dt));
  }
  return keys;
}

export function computeStreak(dailyLogs: Record<string, DailyLog>, todayKey = getDateKey()): number {
  let streak = 0;
  const today = new Date(`${todayKey}T12:00:00`);
  const cursor = new Date(today);

  // If today hasn't checked in yet, start counting from yesterday so streak isn't prematurely zeroed mid-day
  const todayLog = dailyLogs[todayKey];
  if (!todayLog?.checkedIn) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = getDateKey(cursor);
    if (dailyLogs[key]?.checkedIn) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
