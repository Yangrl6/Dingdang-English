/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { VOCAB_DATA } from './data/vocabData';
import {
  AIExampleBundle,
  AppDataState,
  ExamCategory,
  ReviewRating,
  UserSettings,
  ViewTab,
  WordEntry,
} from './types/vocab';
import {
  applyReviewRating,
  computeStreak,
  createEmptyProgress,
  getDateKey,
  isWordDue,
} from './utils/ebbinghaus';
import {
  createInitialState,
  getOrCreateDailyLog,
  loadAppState,
  saveAppState,
} from './utils/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { StudyWorkspace } from './components/StudyWorkspace';
import { EbbinghausView } from './components/EbbinghausView';
import { NotebookView } from './components/NotebookView';
import { StatsView } from './components/StatsView';
import { LibraryView } from './components/LibraryView';
import { WordDetailModal } from './components/WordDetailModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const NAV_ITEMS: { key: ViewTab; label: string }[] = [
  { key: 'study', label: '今日学习' },
  { key: 'ebbinghaus', label: '艾宾浩斯' },
  { key: 'notebook', label: '生词本' },
  { key: 'stats', label: '学习统计' },
  { key: 'library', label: '词库管理' },
];

type QueueMode = 'daily' | 'due' | 'notebook';

export default function App() {
  const [state, setState] = useState<AppDataState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ViewTab>('study');
  const [queueMode, setQueueMode] = useState<QueueMode>('daily');
  const [queueVersion, setQueueVersion] = useState(0);
  const [modalWordId, setModalWordId] = useState<string | null>(null);
  const [reminderBannerDismissed, setReminderBannerDismissed] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const notifiedWordIdsRef = useRef<Set<string>>(new Set());
  const isOnline = useOnlineStatus();

  // Persist every state change to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // All words = curated + user custom words
  const allWords = useMemo<WordEntry[]>(() => {
    return [...VOCAB_DATA, ...state.customWords];
  }, [state.customWords]);

  const wordMap = useMemo(() => {
    const map = new Map<string, WordEntry>();
    allWords.forEach((w) => map.set(w.id, w));
    return map;
  }, [allWords]);

  // Periodic Ebbinghaus due checker (every 30s)
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dueWords = useMemo(() => {
    return allWords.filter((w) => isWordDue(state.progress[w.id], nowTick));
  }, [allWords, state.progress, nowTick]);

  // Fire optional browser Notification when reminderEnabled & a word newly enters due state
  useEffect(() => {
    if (!state.settings.reminderEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const freshDue = dueWords.filter((w) => !notifiedWordIdsRef.current.has(w.id));
    if (freshDue.length > 0) {
      freshDue.forEach((w) => notifiedWordIdsRef.current.add(w.id));
      try {
        new Notification('叮当英语 · 艾宾浩斯复习提醒', {
          body: `有 ${dueWords.length} 个单词到达复习临界点（含 ${freshDue[0].word}），点击回来巩固记忆。`,
          icon: '/pwa-192x192.png',
        });
      } catch {
        // Ignore browser notification restrictions
      }
    }
  }, [dueWords, state.settings.reminderEnabled]);

  const todayKey = getDateKey(new Date(nowTick));
  const todayLog = getOrCreateDailyLog(state.dailyLogs, todayKey);
  const streak = useMemo(() => computeStreak(state.dailyLogs, todayKey), [state.dailyLogs, todayKey]);

  // Build study queue snapshot when queueMode or queueVersion or activeCategory changes
  const { queueWords, sessionLabel } = useMemo(() => {
    const scoped =
      state.settings.activeCategory === 'ALL'
        ? allWords
        : allWords.filter((w) => w.category === state.settings.activeCategory);

    if (queueMode === 'due') {
      const list = allWords.filter((w) => isWordDue(state.progress[w.id], Date.now()));
      return { queueWords: list, sessionLabel: '艾宾浩斯到期复习' };
    }

    if (queueMode === 'notebook') {
      const list = allWords.filter((w) => state.progress[w.id]?.inNotebook);
      return { queueWords: list, sessionLabel: '生词本专项复习' };
    }

    // Daily mode: prioritize due words first, then unseen words up to daily goal, otherwise repeat lowest-stage words
    const dueFirst = scoped.filter((w) => isWordDue(state.progress[w.id], Date.now()));
    const unseen = scoped.filter((w) => (state.progress[w.id]?.stage ?? 0) === 0);
    const combined: WordEntry[] = [];
    const seenIds = new Set<string>();

    for (const w of dueFirst) {
      if (!seenIds.has(w.id)) {
        combined.push(w);
        seenIds.add(w.id);
      }
    }
    for (const w of unseen) {
      if (combined.length >= state.settings.dailyGoal) break;
      if (!seenIds.has(w.id)) {
        combined.push(w);
        seenIds.add(w.id);
      }
    }
    if (combined.length === 0) {
      // Fallback: review earliest-due learned words
      const fallback = [...scoped]
        .sort((a, b) => (state.progress[a.id]?.nextReviewAt ?? 0) - (state.progress[b.id]?.nextReviewAt ?? 0))
        .slice(0, Math.min(state.settings.dailyGoal, scoped.length));
      return { queueWords: fallback, sessionLabel: '自由巩固练习' };
    }

    return {
      queueWords: combined,
      sessionLabel: state.settings.activeCategory === 'ALL' ? '今日图解学习' : `${state.settings.activeCategory} 今日学习`,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queueMode, queueVersion, state.settings.activeCategory, state.settings.dailyGoal, allWords.length]);

  const handleRateWord = useCallback((wordId: string, rating: ReviewRating) => {
    const now = Date.now();
    const dateKey = getDateKey(new Date(now));
    setState((prev) => {
      const existing = prev.progress[wordId];
      const isNew = !existing || existing.stage === 0;
      const updatedProgress = applyReviewRating(existing, wordId, rating, now);
      const dayLog = getOrCreateDailyLog(prev.dailyLogs, dateKey);
      const updatedDayLog = {
        ...dayLog,
        newCount: dayLog.newCount + (isNew ? 1 : 0),
        reviewCount: dayLog.reviewCount + (isNew ? 0 : 1),
        correctCount: dayLog.correctCount + (rating === 'know' ? 1 : 0),
        wrongCount: dayLog.wrongCount + (rating === 'forget' ? 1 : 0),
      };

      // Reset notified marker so if it becomes due again later it can notify
      notifiedWordIdsRef.current.delete(wordId);

      return {
        ...prev,
        progress: {
          ...prev.progress,
          [wordId]: updatedProgress,
        },
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: updatedDayLog,
        },
        lastStudyAt: now,
      };
    });
  }, []);

  const handleToggleNotebook = useCallback((wordId: string) => {
    setState((prev) => {
      const existing = prev.progress[wordId] ?? createEmptyProgress(wordId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [wordId]: {
            ...existing,
            inNotebook: !existing.inNotebook,
          },
        },
      };
    });
  }, []);

  const handleUpdateNote = useCallback((wordId: string, note: string) => {
    setState((prev) => {
      const existing = prev.progress[wordId] ?? createEmptyProgress(wordId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [wordId]: {
            ...existing,
            note,
          },
        },
      };
    });
  }, []);

  const handleSaveAIBundle = useCallback((wordId: string, bundle: AIExampleBundle) => {
    setState((prev) => {
      const existing = prev.progress[wordId] ?? createEmptyProgress(wordId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [wordId]: {
            ...existing,
            aiExamples: [bundle, ...existing.aiExamples].slice(0, 6),
          },
        },
      };
    });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const handleCompleteCheckIn = useCallback(() => {
    const now = Date.now();
    const dateKey = getDateKey(new Date(now));
    setState((prev) => {
      const dayLog = getOrCreateDailyLog(prev.dailyLogs, dateKey);
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...dayLog,
            checkedIn: true,
            checkedInAt: now,
          },
        },
      };
    });
  }, []);

  const handleAddCustomWord = useCallback((newWord: WordEntry) => {
    setState((prev) => {
      const filteredCustom = prev.customWords.filter(
        (w) => w.id !== newWord.id && w.word.toLowerCase() !== newWord.word.toLowerCase(),
      );
      return {
        ...prev,
        customWords: [newWord, ...filteredCustom],
        progress: {
          ...prev.progress,
          [newWord.id]: {
            ...(prev.progress[newWord.id] ?? createEmptyProgress(newWord.id)),
            inNotebook: true,
          },
        },
      };
    });
  }, []);

  const handleAddCustomWords = useCallback((incoming: WordEntry[]) => {
    if (incoming.length === 0) return;
    setState((prev) => {
      const incomingKeys = new Set(incoming.map((w) => w.word.toLowerCase()));
      const incomingIds = new Set(incoming.map((w) => w.id));
      const kept = prev.customWords.filter(
        (w) => !incomingIds.has(w.id) && !incomingKeys.has(w.word.toLowerCase()),
      );
      const nextProgress = { ...prev.progress };
      for (const w of incoming) {
        nextProgress[w.id] = {
          ...(nextProgress[w.id] ?? createEmptyProgress(w.id)),
          inNotebook: true,
        };
      }
      return {
        ...prev,
        customWords: [...incoming, ...kept],
        progress: nextProgress,
      };
    });
  }, []);

  const handleStartStudyClick = () => {
    if (dueWords.length > 0 && activeTab !== 'study') {
      setQueueMode('due');
    } else {
      setQueueMode('daily');
    }
    setQueueVersion((v) => v + 1);
    setActiveTab('study');
  };

  const handleSwitchToDueQueue = () => {
    setQueueMode('due');
    setQueueVersion((v) => v + 1);
    setActiveTab('study');
  };

  const handleStartNotebookReview = () => {
    setQueueMode('notebook');
    setQueueVersion((v) => v + 1);
    setActiveTab('study');
  };

  const handleResetQueue = () => {
    setQueueMode('daily');
    setQueueVersion((v) => v + 1);
  };

  const handleSelectCategory = (cat: 'ALL' | ExamCategory, navigateToStudy = false) => {
    handleUpdateSettings({ activeCategory: cat });
    setQueueMode('daily');
    setQueueVersion((v) => v + 1);
    if (navigateToStudy) {
      setActiveTab('study');
    }
  };

  const modalWord = modalWordId ? wordMap.get(modalWordId) ?? null : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/85">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            叮当英语
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-teal-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-teal-700 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleStartStudyClick}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {dueWords.length > 0 ? `复习 ${dueWords.length} 词` : '开始背词'}
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip (compact, single-line scrollable) */}
        <nav
          className="md:hidden flex items-center gap-1 overflow-x-auto px-3 pb-2 border-t border-slate-100/80"
          aria-label="移动端导航"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-teal-50 text-teal-800 font-semibold' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* In-App Ebbinghaus Due Reminder Banner */}
        {dueWords.length > 0 && !reminderBannerDismissed && activeTab !== 'ebbinghaus' && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-soft-pop">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-950">
              <Bell className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                艾宾浩斯复习提醒：当前有{' '}
                <strong className="font-mono tabular-nums">{dueWords.length}</strong> 个单词已到达最佳复习节点。
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSwitchToDueQueue}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                立即复习
              </button>
              <button
                type="button"
                onClick={() => setReminderBannerDismissed(true)}
                className="p-1 text-amber-700 hover:bg-amber-100 rounded-md cursor-pointer"
                aria-label="暂时收起提醒"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'study' && (
          <StudyWorkspace
            allWords={allWords}
            queueWords={queueWords}
            sessionLabel={sessionLabel}
            progressMap={state.progress}
            todayLog={todayLog}
            streak={streak}
            dueCount={dueWords.length}
            settings={state.settings}
            isOnline={isOnline}
            onRateWord={handleRateWord}
            onToggleNotebook={handleToggleNotebook}
            onSaveAIBundle={handleSaveAIBundle}
            onUpdateSettings={handleUpdateSettings}
            onSelectCategory={(cat) => handleSelectCategory(cat, false)}
            onCompleteCheckIn={handleCompleteCheckIn}
            onSwitchToDueQueue={handleSwitchToDueQueue}
            onResetQueue={handleResetQueue}
            onJumpToWord={(id) => setModalWordId(id)}
          />
        )}

        {activeTab === 'ebbinghaus' && (
          <EbbinghausView
            allWords={allWords}
            progressMap={state.progress}
            settings={state.settings}
            onUpdateSettings={handleUpdateSettings}
            onStartDueReview={handleSwitchToDueQueue}
            onOpenWord={(id) => setModalWordId(id)}
          />
        )}

        {activeTab === 'notebook' && (
          <NotebookView
            allWords={allWords}
            progressMap={state.progress}
            settings={state.settings}
            onRemoveFromNotebook={handleToggleNotebook}
            onStartNotebookReview={handleStartNotebookReview}
            onOpenWord={(id) => setModalWordId(id)}
            onAddCustomWord={handleAddCustomWord}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            allWords={allWords}
            progressMap={state.progress}
            dailyLogs={state.dailyLogs}
            dailyGoal={state.settings.dailyGoal}
            onOpenWord={(id) => setModalWordId(id)}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            allWords={allWords}
            progressMap={state.progress}
            appState={state}
            isOnline={isOnline}
            onUpdateSettings={handleUpdateSettings}
            onPracticeCategory={(cat) => handleSelectCategory(cat, true)}
            onOpenWord={(id) => setModalWordId(id)}
            onAddCustomWord={handleAddCustomWord}
            onAddCustomWords={handleAddCustomWords}
            onImportState={(incoming) => setState(incoming)}
            onResetAllProgress={() => {
              setState(createInitialState());
              setQueueMode('daily');
              setQueueVersion((v) => v + 1);
            }}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200/80 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-semibold text-slate-700">叮当英语</span>
            <span aria-hidden="true">·</span>
            <span>趣味图解英语学习 · 艾宾浩斯科学复习 · 支持离线背诵</span>
          </div>
          <div className="flex items-center gap-4">
            <PWAInstallButton variant="inline" />
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className="hover:text-slate-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              备份与离线设置
            </button>
          </div>
        </div>
      </footer>

      {/* Global Word Detail Modal */}
      {modalWord && (
        <WordDetailModal
          word={modalWord}
          progress={state.progress[modalWord.id]}
          settings={state.settings}
          isOnline={isOnline}
          onClose={() => setModalWordId(null)}
          onToggleNotebook={handleToggleNotebook}
          onUpdateNote={handleUpdateNote}
          onSaveAIBundle={handleSaveAIBundle}
        />
      )}

      {/* Offline Toast Banner (renders only when offline) */}
      <OfflineIndicator />
    </div>
  );
}
