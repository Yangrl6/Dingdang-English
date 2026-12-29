import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronRight,
  Lightbulb,
  Loader2,
  RotateCcw,
  Volume2,
  X,
  ArrowRight,
  Award,
} from 'lucide-react';
import {
  AIExampleBundle,
  DailyLog,
  ExamCategory,
  ReviewRating,
  StudyMode,
  UserSettings,
  WordEntry,
  WordProgress,
} from '../types/vocab';
import { EXAM_CATEGORIES } from '../data/vocabData';
import { getStageInfo } from '../utils/ebbinghaus';
import { VoiceGender, playAmericanSpeech } from '../utils/speech';
import { WordIllustration } from './WordIllustration';
import { AIExampleGenerator } from './AIExampleGenerator';
import { WordFillBlank } from './WordFillBlank';

interface StudyWorkspaceProps {
  allWords: WordEntry[];
  queueWords: WordEntry[];
  sessionLabel: string;
  progressMap: Record<string, WordProgress>;
  todayLog: DailyLog;
  streak: number;
  dueCount: number;
  settings: UserSettings;
  isOnline: boolean;
  onRateWord: (wordId: string, rating: ReviewRating) => void;
  onToggleNotebook: (wordId: string) => void;
  onSaveAIBundle: (wordId: string, bundle: AIExampleBundle) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onSelectCategory: (cat: 'ALL' | ExamCategory) => void;
  onCompleteCheckIn: () => void;
  onSwitchToDueQueue: () => void;
  onResetQueue: () => void;
  onJumpToWord: (wordId: string) => void;
}

const GOAL_OPTIONS = [5, 10, 15, 20, 30, 50];

export const StudyWorkspace: React.FC<StudyWorkspaceProps> = ({
  allWords,
  queueWords,
  sessionLabel,
  progressMap,
  todayLog,
  streak,
  dueCount,
  settings,
  isOnline,
  onRateWord,
  onToggleNotebook,
  onSaveAIBundle,
  onUpdateSettings,
  onSelectCategory,
  onCompleteCheckIn,
  onSwitchToDueQueue,
  onResetQueue,
}) => {
  const [studyMode, setStudyMode] = useState<StudyMode>('quiz');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [audioTip, setAudioTip] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [lastVoiceGender, setLastVoiceGender] = useState<VoiceGender | null>(null);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [justRatedInfo, setJustRatedInfo] = useState<{ rating: ReviewRating; nextLabel: string } | null>(null);

  // Reset index when queue changes significantly
  useEffect(() => {
    setCurrentIndex(0);
    setRevealed(false);
    setSelectedOptionId(null);
    setShowHint(false);
    setJustRatedInfo(null);
    setLastVoiceGender(null);
  }, [sessionLabel, queueWords.length === 0]);

  const currentWord = queueWords[currentIndex] ?? null;
  const currentProgress = currentWord ? progressMap[currentWord.id] : undefined;
  const totalToday = todayLog.newCount + todayLog.reviewCount;
  const goalPct = Math.min(100, Math.round((totalToday / Math.max(1, settings.dailyGoal)) * 100));
  const goalMet = totalToday >= settings.dailyGoal;

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: allWords.length };
    allWords.forEach((w) => {
      map[w.category] = (map[w.category] ?? 0) + 1;
    });
    return map;
  }, [allWords]);

  // Build deterministic 4 quiz options containing the current word + 3 distractors
  const quizOptions = useMemo(() => {
    if (!currentWord) return [];
    const sameTier = allWords.filter((w) => w.id !== currentWord.id && w.category === currentWord.category);
    const others = sameTier.length >= 3 ? sameTier : allWords.filter((w) => w.id !== currentWord.id);
    // Deterministic pseudo-random pick based on currentWord.id so options don't jitter on re-renders
    const seed = currentWord.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const ranked = [...others].sort((a, b) => {
      const sa = (a.id.charCodeAt(0) * 31 + seed) % 97;
      const sb = (b.id.charCodeAt(0) * 31 + seed) % 97;
      return sa - sb;
    });
    const picks = [currentWord, ...ranked.slice(0, 3)];
    return picks.sort((a, b) => {
      const ha = (a.id.length * 17 + a.word.charCodeAt(0) + seed) % 53;
      const hb = (b.id.length * 17 + b.word.charCodeAt(0) + seed) % 53;
      return ha - hb;
    });
  }, [currentWord, allWords]);

  const handlePlayAudio = useCallback(
    (text: string, overrideGender?: VoiceGender) => {
      setAudioTip(null);
      void playAmericanSpeech(text, {
        rate: settings.speechRate,
        gender: overrideGender,
        onLoading: (loading) => setAudioLoading(loading),
        onStart: (g) => {
          setLastVoiceGender(g);
        },
      }).then((res) => {
        if (!res.ok) {
          setAudioTip(res.reason || '美式发音加载失败');
          setTimeout(() => setAudioTip(null), 3500);
        } else if (res.fallback && res.reason) {
          setAudioTip(res.reason);
          setTimeout(() => setAudioTip(null), 3200);
        } else {
          setLastVoiceGender(res.gender);
        }
      });
    },
    [settings.speechRate],
  );

  // Auto-play pronunciation on new card when enabled
  useEffect(() => {
    if (currentWord && settings.autoPlayAudio && !revealed) {
      const timer = setTimeout(() => {
        handlePlayAudio(currentWord.word);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [currentWord?.id, settings.autoPlayAudio, revealed, handlePlayAudio]);

  const handleSelectQuizOption = (optionId: string) => {
    if (!currentWord || selectedOptionId) return;
    setSelectedOptionId(optionId);
    setRevealed(true);
    const isCorrect = optionId === currentWord.id;
    const nextStage = isCorrect
      ? Math.min(9, (currentProgress?.stage ?? 0) + 1)
      : 1;
    setJustRatedInfo({
      rating: isCorrect ? 'know' : 'forget',
      nextLabel: getStageInfo(nextStage).intervalLabel,
    });
    onRateWord(currentWord.id, isCorrect ? 'know' : 'forget');
  };

  const handleRate = (rating: ReviewRating) => {
    if (!currentWord) return;
    const baseStage = currentProgress?.stage ?? 0;
    const nextStage =
      rating === 'know'
        ? Math.min(9, baseStage + 1)
        : rating === 'fuzzy'
          ? baseStage === 0
            ? 1
            : Math.max(1, baseStage - 1)
          : 1;
    const nextLabel =
      rating === 'fuzzy'
        ? `${getStageInfo(nextStage).intervalLabel}（提前巩固）`
        : getStageInfo(nextStage).intervalLabel;
    setJustRatedInfo({ rating, nextLabel });
    onRateWord(currentWord.id, rating);
    setRevealed(true);
  };

  const handleNext = () => {
    if (currentIndex + 1 < queueWords.length) {
      setCurrentIndex((i) => i + 1);
      setRevealed(false);
      setSelectedOptionId(null);
      setShowHint(false);
      setJustRatedInfo(null);
      setLastVoiceGender(null);
    } else {
      // End of current batch
      setCurrentIndex(queueWords.length);
      setRevealed(false);
      setSelectedOptionId(null);
      setJustRatedInfo(null);
      setLastVoiceGender(null);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (!currentWord) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (studyMode === 'card' && !revealed) {
          setRevealed(true);
        } else {
          handlePlayAudio(currentWord.word);
        }
      } else if (e.key === 'Enter' && revealed) {
        e.preventDefault();
        handleNext();
      } else if (studyMode === 'quiz' && !selectedOptionId && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (quizOptions[idx]) {
          handleSelectQuizOption(quizOptions[idx].id);
        }
      } else if (revealed && e.key.toLowerCase() === 'j') {
        handleNext();
      } else if (studyMode === 'card' && !justRatedInfo) {
        if (e.key.toLowerCase() === 'j') handleRate('know');
        if (e.key.toLowerCase() === 'k') handleRate('fuzzy');
        if (e.key.toLowerCase() === 'l') handleRate('forget');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleOpenCheckIn = () => {
    if (!todayLog.checkedIn) {
      onCompleteCheckIn();
    }
    setShowCheckInModal(true);
  };

  const sessionFinished = queueWords.length === 0 || currentIndex >= queueWords.length;

  return (
    <div className="space-y-6">
      {/* Compact Workspace Toolbar / Daily Goal & Check-in Strip */}
      <section className="rounded-2xl bg-white border border-slate-200/90 px-5 py-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Progress */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-sm font-semibold text-slate-900">
                今日打卡进度
              </span>
              <span className="text-sm font-mono font-semibold text-teal-700 tabular-nums">
                {totalToday} / {settings.dailyGoal} 词
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-xs text-slate-500 tabular-nums">
                连续 {streak} 天
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => setShowGoalEditor((v) => !v)}
                className="text-xs text-teal-700 hover:text-teal-800 underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                调整目标
              </button>
            </div>

            <div className="h-2 w-full max-w-md rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-transform duration-300 origin-left ${
                  goalMet ? 'bg-teal-600' : 'bg-teal-700'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>

            {showGoalEditor && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 animate-soft-pop">
                <span className="text-xs text-slate-500 mr-1">每日词数：</span>
                {GOAL_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ dailyGoal: g });
                      setShowGoalEditor(false);
                    }}
                    className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
                      settings.dailyGoal === g
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Controls: Due reminder + Mode toggle + Accent + Check-in */}
          <div className="flex flex-wrap items-center gap-2.5">
            {dueCount > 0 && (
              <button
                type="button"
                onClick={onSwitchToDueQueue}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                待复习 {dueCount} 词
              </button>
            )}

            <div className="flex items-center p-1 rounded-lg bg-slate-100" role="group" aria-label="背词模式">
              <button
                type="button"
                onClick={() => {
                  setStudyMode('quiz');
                  setRevealed(false);
                  setSelectedOptionId(null);
                  setJustRatedInfo(null);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studyMode === 'quiz' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                看词选图
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudyMode('card');
                  setRevealed(false);
                  setSelectedOptionId(null);
                  setJustRatedInfo(null);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studyMode === 'card' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                图解词卡
              </button>
            </div>

            <span className="px-2.5 py-1.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
              美式发音 · 女/男声交替
            </span>

            <button
              type="button"
              onClick={handleOpenCheckIn}
              disabled={!goalMet && !todayLog.checkedIn}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                todayLog.checkedIn
                  ? 'bg-teal-50 text-teal-800 border border-teal-200 cursor-pointer hover:bg-teal-100'
                  : goalMet
                    ? 'bg-amber-600 text-white hover:bg-amber-700 cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
              title={!goalMet && !todayLog.checkedIn ? `再学习 ${settings.dailyGoal - totalToday} 词即可打卡` : '查看今日打卡海报'}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>{todayLog.checkedIn ? '已打卡' : goalMet ? '完成今日打卡' : `差 ${settings.dailyGoal - totalToday} 词打卡`}</span>
            </button>
          </div>
        </div>

        {/* Selective Category Practice Bar */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5" role="group" aria-label="选择词库分类练习">
          <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">选择分类练习：</span>
          {EXAM_CATEGORIES.map((cat) => {
            const active = settings.activeCategory === cat;
            const count = categoryCounts[cat] ?? 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? '全部词库' : cat}
                <span className={`ml-1 font-mono text-[11px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {audioTip && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-2 text-xs text-amber-800">
          {audioTip}
        </div>
      )}

      {/* Session queue complete state */}
      {sessionFinished ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-12 text-center space-y-5 animate-card-enter">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Check className="w-7 h-7" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-2xl font-display font-bold text-slate-900">
              {queueWords.length === 0 ? '当前队列已全部完成' : '本组单词学习完成'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              今日已累计学习 <span className="font-mono font-semibold text-slate-900 tabular-nums">{totalToday}</span> 词（新学{' '}
              <span className="font-mono tabular-nums">{todayLog.newCount}</span> · 复习{' '}
              <span className="font-mono tabular-nums">{todayLog.reviewCount}</span>）。艾宾浩斯计划已为你排好下一轮复习时间。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {goalMet && !todayLog.checkedIn && (
              <button
                type="button"
                onClick={handleOpenCheckIn}
                className="px-5 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors cursor-pointer"
              >
                立即完成今日打卡
              </button>
            )}
            <button
              type="button"
              onClick={onResetQueue}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>继续学习新一组</span>
            </button>
            {dueCount > 0 && (
              <button
                type="button"
                onClick={onSwitchToDueQueue}
                className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer tabular-nums"
              >
                复习到期词 ({dueCount})
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Active Word Learning Stage */
        <article
          key={currentWord.id + studyMode}
          className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden animate-card-enter"
        >
          {/* Card top meta strip (zero-pill inline typography) */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-100 bg-slate-50/60">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">{sessionLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {currentIndex + 1} / {queueWords.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentWord.category}</span>
              <span aria-hidden="true">·</span>
              <span>{getStageInfo(currentProgress?.stage ?? 0).label}</span>
            </div>
            <button
              type="button"
              onClick={() => onToggleNotebook(currentWord.id)}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                currentProgress?.inNotebook ? 'text-amber-700 hover:text-amber-800' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {currentProgress?.inNotebook ? (
                <>
                  <BookmarkCheck className="w-4 h-4 shrink-0" />
                  <span>已在生词本</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 shrink-0" />
                  <span>加入生词本</span>
                </>
              )}
            </button>
          </div>

          {/* QUIZ MODE: Classic Baicizhan word -> pick the matching illustration */}
          {studyMode === 'quiz' && !revealed && (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="font-display font-bold text-slate-900 tracking-tight" style={{ fontSize: 'clamp(2.25rem, 4vw, 3.25rem)', lineHeight: 1.08 }}>
                    {currentWord.word}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                    <span className="font-mono">
                      US {currentWord.phoneticUS}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(currentWord.word)}
                      disabled={audioLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-medium transition-colors cursor-pointer disabled:opacity-70"
                      title="点第一次播放美式女声，第二次播放美式男声"
                    >
                      {audioLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {audioLoading
                          ? '加载音频中'
                          : lastVoiceGender === 'female'
                            ? '再点播美式男声'
                            : lastVoiceGender === 'male'
                              ? '再点播美式女声'
                              : '美式发音'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHint((h) => !h)}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>{showHint ? '隐藏提示' : '查看提示'}</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  看词选图 · 点击匹配的图片（或按数字键 1–4）
                </p>
              </div>

              {showHint && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-4 py-3 text-sm text-amber-950 animate-soft-pop">
                  <span className="font-semibold">词根/画面线索：</span>
                  {currentWord.visualHint}
                </div>
              )}

              {/* 2x2 / 4-column illustration options */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {quizOptions.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectQuizOption(opt.id)}
                    className="group text-left rounded-2xl border border-slate-200 bg-slate-50/40 p-2.5 hover:border-teal-600 hover:bg-teal-50/30 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700"
                  >
                    <WordIllustration word={opt} compact className="transition-transform duration-200 group-hover:scale-[1.015]" />
                    <div className="flex items-start justify-between gap-2 pt-2.5 px-1">
                      <span className="text-xs text-slate-700 leading-snug line-clamp-2">
                        {opt.visualHint}
                      </span>
                      <span className="text-xs font-mono text-slate-400 shrink-0 tabular-nums">{idx + 1}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    handleRate('forget');
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
                >
                  想不起来，直接看答案并加入生词本
                </button>
                <span className="text-xs text-slate-400">
                  按空格键朗读单词发音
                </span>
              </div>
            </div>
          )}

          {/* FULL ILLUSTRATED DETAIL VIEW (Card mode OR after quiz selection) */}
          {(studyMode === 'card' || revealed) && (
            <div className="p-6 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Left Column: Fun Illustration & Audio */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <WordIllustration word={currentWord} className="w-full" />
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-800">图解记忆：</span>
                    {currentWord.visualHint}
                  </p>

                  {/* Pronunciation Panel */}
                  <div className="mt-auto pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(currentWord.word)}
                      disabled={audioLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-teal-800 transition-colors cursor-pointer disabled:opacity-70"
                      title="点第一次播美式女声，第二次播美式男声"
                    >
                      {audioLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {lastVoiceGender === 'female'
                          ? '切换美式男声'
                          : lastVoiceGender === 'male'
                            ? '切换美式女声'
                            : '美式标准发音'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(currentWord.word, 'female')}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        lastVoiceGender === 'female'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      女声
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(currentWord.word, 'male')}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        lastVoiceGender === 'male'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      男声
                    </button>
                    <span aria-hidden="true" className="text-slate-300 mx-0.5">|</span>
                    <div className="flex items-center gap-1 text-xs">
                      {[0.75, 1.0, 1.2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => onUpdateSettings({ speechRate: rate })}
                          className={`px-2 py-1 rounded-md font-mono transition-colors cursor-pointer tabular-nums ${
                            settings.speechRate === rate
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Word Meaning, Mnemonics, Similar Words, Examples, AI */}
                <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
                  {/* Feedback banner if just rated */}
                  {justRatedInfo && (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-medium border animate-soft-pop ${
                        justRatedInfo.rating === 'know'
                          ? 'bg-teal-50 border-teal-200 text-teal-900'
                          : justRatedInfo.rating === 'fuzzy'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {justRatedInfo.rating === 'know' ? (
                          <Check className="w-4 h-4 shrink-0" />
                        ) : (
                          <X className="w-4 h-4 shrink-0" />
                        )}
                        {justRatedInfo.rating === 'know'
                          ? '已牢记！记忆曲线等级已提升'
                          : justRatedInfo.rating === 'fuzzy'
                            ? '已标记为模糊，将缩短间隔提前巩固'
                            : '已自动加入生词本，将在短期内优先安排复习'}
                      </span>
                      <span className="font-mono shrink-0 tabular-nums">
                        下次：{justRatedInfo.nextLabel}
                      </span>
                    </div>
                  )}

                  {/* Word Title OR Interactive Fill-in-the-Blank in Card Mode */}
                  {studyMode === 'card' ? (
                    <WordFillBlank
                      key={currentWord.id}
                      word={currentWord.word}
                      phonetic={currentWord.phoneticUS}
                      meaning={currentWord.meaning}
                      pos={currentWord.pos}
                      audioLoading={audioLoading}
                      onPlayAudio={() => handlePlayAudio(currentWord.word)}
                      onResult={(isCorrect) => {
                        handleRate(isCorrect ? 'know' : 'forget');
                      }}
                      onSkipToAnswer={() => {
                        handleRate('forget');
                      }}
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <h1
                        className="font-display font-bold text-slate-900 tracking-tight"
                        style={{ fontSize: 'clamp(2rem, 3.5vw, 3rem)', lineHeight: 1.08 }}
                      >
                        {currentWord.word}
                      </h1>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono">
                        <span>US {currentWord.phoneticUS}</span>
                        <span aria-hidden="true">·</span>
                        <span>UK {currentWord.phoneticUK}</span>
                      </div>
                    </div>
                  )}

                  {/* Details Section (revealed automatically after quiz pick or fill-in-the-blank submit) */}
                  {revealed && (
                    <div className="space-y-5">
                      {/* Definition */}
                      <div className="space-y-1 pt-2 border-t border-slate-100">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-sm font-semibold text-teal-700">{currentWord.pos}</span>
                          <span className="text-lg font-semibold text-slate-900">{currentWord.meaning}</span>
                        </div>
                        <p className="text-xs text-slate-500 italic">{currentWord.meaningEn}</p>
                      </div>

                      {/* Examples */}
                      <div className="space-y-3 pt-4 border-t border-slate-100">
                        <h4 className="text-sm font-semibold text-slate-900">精选双语例句</h4>
                        {currentWord.examples.map((ex, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm text-slate-900 leading-relaxed">{ex.en}</p>
                              <button
                                type="button"
                                onClick={() => handlePlayAudio(ex.en)}
                                className="p-1.5 rounded-md text-slate-400 hover:text-teal-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                                aria-label="朗读例句"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-slate-600">{ex.zh}</p>
                          </div>
                        ))}
                      </div>

                      {/* Mnemonic & Roots */}
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-xl bg-amber-50/55 border border-amber-200/70 p-3.5 space-y-1">
                          <h4 className="text-xs font-semibold text-amber-900">趣味记忆口诀</h4>
                          <p className="text-xs text-amber-950/90 leading-relaxed">{currentWord.mnemonic}</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                          <h4 className="text-xs font-semibold text-slate-900">词根词源</h4>
                          <p className="text-xs text-slate-700 leading-relaxed">{currentWord.roots}</p>
                        </div>
                      </div>

                      {/* Similar / Confusable Words */}
                      {currentWord.similarWords.length > 0 && (
                        <div className="pt-4 border-t border-slate-100 space-y-2.5">
                          <h4 className="text-sm font-semibold text-slate-900">相似 / 易混词助记对比</h4>
                          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                            {currentWord.similarWords.map((sw) => (
                              <div key={sw.word} className="px-4 py-3 bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold text-slate-900">{sw.word}</span>
                                    <span className="text-xs font-mono text-slate-400">{sw.phonetic}</span>
                                    <span className="text-xs font-medium text-teal-800">{sw.meaning}</span>
                                  </div>
                                  <p className="text-xs text-slate-600 leading-relaxed">{sw.diff}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handlePlayAudio(sw.word)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-500 hover:text-teal-700 hover:bg-slate-50 rounded-md shrink-0 cursor-pointer self-start"
                                  aria-label={`朗读 ${sw.word}`}
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>读</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Integrated AI Example Sentence Generator */}
                      <AIExampleGenerator
                        word={currentWord}
                        cachedBundles={currentProgress?.aiExamples ?? []}
                        accent={settings.accent}
                        speechRate={settings.speechRate}
                        isOnline={isOnline}
                        onSaveBundle={onSaveAIBundle}
                      />
                    </div>
                  )}

                  {/* Bottom Rating / Next Controls */}
                  <div className="pt-5 border-t border-slate-200 mt-auto">
                    {!justRatedInfo ? (
                      <div className="grid grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => handleRate('forget')}
                          className="py-3 px-4 rounded-xl border border-rose-200 bg-rose-50/60 text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer text-center"
                        >
                          <div className="text-sm font-semibold">不认识</div>
                          <div className="text-[11px] text-rose-700/80 mt-0.5 tabular-nums">20 分钟后 · 记生词</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate('fuzzy')}
                          className="py-3 px-4 rounded-xl border border-amber-200 bg-amber-50/60 text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer text-center"
                        >
                          <div className="text-sm font-semibold">模糊</div>
                          <div className="text-[11px] text-amber-800/80 mt-0.5 tabular-nums">缩短间隔巩固</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRate('know')}
                          className="py-3 px-4 rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition-colors cursor-pointer text-center"
                        >
                          <div className="text-sm font-semibold">斩 / 认识</div>
                          <div className="text-[11px] text-teal-100 mt-0.5 tabular-nums">
                            {getStageInfo(Math.min(9, (currentProgress?.stage ?? 0) + 1)).intervalLabel}
                          </div>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-xs text-slate-500">
                          按 Enter 键快速进入下一词
                        </span>
                        <button
                          type="button"
                          onClick={handleNext}
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span>{currentIndex + 1 < queueWords.length ? '下一个单词' : '完成本组学习'}</span>
                          {currentIndex + 1 < queueWords.length ? (
                            <ArrowRight className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </article>
      )}

      {/* Check-in Success Modal */}
      {showCheckInModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowCheckInModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl border border-slate-200 animate-soft-pop space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-teal-700">每日打卡纪念</p>
                <h3 className="text-2xl font-display font-bold text-slate-900">
                  今日目标已达成
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckInModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100 text-center">
              <div>
                <div className="text-2xl font-mono font-bold text-teal-700 tabular-nums">{totalToday}</div>
                <div className="text-xs text-slate-500 mt-1">今日学习词</div>
              </div>
              <div>
                <div className="text-2xl font-mono font-bold text-amber-600 tabular-nums">{streak}</div>
                <div className="text-xs text-slate-500 mt-1">连续打卡天</div>
              </div>
              <div>
                <div className="text-2xl font-mono font-bold text-slate-900 tabular-nums">
                  {todayLog.correctCount + todayLog.wrongCount > 0
                    ? `${Math.round((todayLog.correctCount / (todayLog.correctCount + todayLog.wrongCount)) * 100)}%`
                    : '100%'}
                </div>
                <div className="text-xs text-slate-500 mt-1">今日正确率</div>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              保持稳定的小步节奏胜过临时突击。系统已为你规划好艾宾浩斯复习节点，记得明天准时回来巩固。
            </p>

            <button
              type="button"
              onClick={() => setShowCheckInModal(false)}
              className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              继续保持
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
