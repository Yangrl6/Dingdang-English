import { AppDataState, DailyLog, UserSettings } from '../types/vocab';

const STORAGE_KEY = 'tuciji_app_state_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  dailyGoal: 10,
  accent: 'en-US',
  speechRate: 1.0,
  autoPlayAudio: false,
  reminderEnabled: false,
  activeCategory: 'ALL',
};

export function createInitialState(): AppDataState {
  return {
    progress: {},
    dailyLogs: {},
    customWords: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

const LEGACY_CATEGORY_MAP: Record<string, AppDataState['settings']['activeCategory']> = {
  'CET-4': '大学',
  'CET-6': '大学',
  '考研': '托福',
  IELTS: '雅思',
};

export function loadAppState(): AppDataState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    const rawCat = parsed.settings?.activeCategory as string | undefined;
    const mappedCat =
      rawCat && LEGACY_CATEGORY_MAP[rawCat]
        ? LEGACY_CATEGORY_MAP[rawCat]
        : (rawCat as AppDataState['settings']['activeCategory']) || 'ALL';
    return {
      progress: parsed.progress ?? {},
      dailyLogs: parsed.dailyLogs ?? {},
      customWords: Array.isArray(parsed.customWords) ? parsed.customWords : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        activeCategory: mappedCat,
      },
      lastStudyAt: parsed.lastStudyAt,
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppDataState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('[Storage] Failed to persist state:', err);
  }
}

export function getOrCreateDailyLog(logs: Record<string, DailyLog>, dateKey: string): DailyLog {
  return (
    logs[dateKey] ?? {
      date: dateKey,
      newCount: 0,
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      checkedIn: false,
    }
  );
}

export function exportStateAsJSON(state: AppDataState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: '叮当英语',
      version: 1,
      data: state,
    },
    null,
    2,
  );
}

export function getStorageSizeKB(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? '';
    return Number((new Blob([raw]).size / 1024).toFixed(1));
  } catch {
    return 0;
  }
}
