import React, { useMemo, useState } from 'react';
import { Bell, Clock, Play, Volume2 } from 'lucide-react';
import { AccentType, UserSettings, WordEntry, WordProgress } from '../types/vocab';
import {
  EBBINGHAUS_STAGES,
  computeRetentionPercent,
  formatRelativeReviewTime,
  getStageInfo,
  isWordDue,
} from '../utils/ebbinghaus';
import { speakText } from '../utils/speech';

interface EbbinghausViewProps {
  allWords: WordEntry[];
  progressMap: Record<string, WordProgress>;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onStartDueReview: () => void;
  onOpenWord: (wordId: string) => void;
}

export const EbbinghausView: React.FC<EbbinghausViewProps> = ({
  allWords,
  progressMap,
  settings,
  onUpdateSettings,
  onStartDueReview,
  onOpenWord,
}) => {
  const [selectedStage, setSelectedStage] = useState<number>(3);
  const [notifyStatus, setNotifyStatus] = useState<string | null>(null);
  const now = Date.now();

  const learnedList = useMemo(() => {
    return allWords
      .filter((w) => (progressMap[w.id]?.stage ?? 0) > 0)
      .map((w) => ({ word: w, progress: progressMap[w.id] }))
      .sort((a, b) => a.progress.nextReviewAt - b.progress.nextReviewAt);
  }, [allWords, progressMap]);

  const dueList = useMemo(
    () => learnedList.filter((item) => isWordDue(item.progress, now)),
    [learnedList, now],
  );

  const upcomingList = useMemo(
    () => learnedList.filter((item) => !isWordDue(item.progress, now)).slice(0, 12),
    [learnedList, now],
  );

  const stageCounts = useMemo(() => {
    const counts = Array(10).fill(0);
    Object.values(progressMap).forEach((p) => {
      const s = Math.max(0, Math.min(9, p.stage));
      counts[s] += 1;
    });
    return counts;
  }, [progressMap]);

  // Build SVG path points for 0..168 hours (7 days) Ebbinghaus forgetting vs reinforced curve
  const chart = useMemo(() => {
    const width = 760;
    const height = 270;
    const padL = 44;
    const padR = 24;
    const padT = 22;
    const padB = 38;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const maxHours = 168; // 7 days view

    const xOf = (h: number) => padL + (h / maxHours) * innerW;
    const yOf = (pct: number) => padT + ((100 - pct) / 100) * innerH;

    // Curve without review (initial stability ~8h)
    const decayPts: string[] = [];
    for (let h = 0; h <= maxHours; h += 2) {
      const r = computeRetentionPercent(h, 11);
      decayPts.push(`${xOf(h).toFixed(1)},${yOf(r).toFixed(1)}`);
    }

    // Reinforced sawtooth curve resetting at Ebbinghaus checkpoints: 1h, 9h, 24h, 48h, 96h
    const checkpoints = [0, 1, 9, 24, 48, 96, maxHours];
    const stabilities = [4, 14, 34, 68, 130, 260];
    const reinforcedPts: string[] = [];
    for (let seg = 0; seg < checkpoints.length - 1; seg++) {
      const startH = checkpoints[seg];
      const endH = checkpoints[seg + 1];
      const s = stabilities[seg];
      for (let h = startH; h <= endH; h += 2) {
        const r = computeRetentionPercent(h - startH, s);
        reinforcedPts.push(`${xOf(h).toFixed(1)},${yOf(r).toFixed(1)}`);
      }
      if (seg < checkpoints.length - 2) {
        // Jump back to 100% upon review
        reinforcedPts.push(`${xOf(endH).toFixed(1)},${yOf(100).toFixed(1)}`);
      }
    }

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      xOf,
      yOf,
      decayPath: `M ${decayPts.join(' L ')}`,
      reinforcedPath: `M ${reinforcedPts.join(' L ')}`,
      checkpoints: checkpoints.slice(1, -1),
    };
  }, []);

  const handleToggleReminder = async () => {
    if (!settings.reminderEnabled) {
      if (typeof Notification === 'undefined') {
        onUpdateSettings({ reminderEnabled: true });
        setNotifyStatus('已开启应用内复习提醒（当前浏览器不支持系统桌面通知）');
        return;
      }
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          onUpdateSettings({ reminderEnabled: true });
          setNotifyStatus('系统复习提醒已开启，单词到达遗忘临界点时将提醒你复习');
        } else {
          onUpdateSettings({ reminderEnabled: true });
          setNotifyStatus('未授予桌面通知权限，已为你开启应用内红字到期提醒');
        }
      } catch {
        onUpdateSettings({ reminderEnabled: true });
        setNotifyStatus('已开启应用内复习提醒');
      }
    } else {
      onUpdateSettings({ reminderEnabled: false });
      setNotifyStatus('已关闭主动提醒通知');
    }
    setTimeout(() => setNotifyStatus(null), 4000);
  };

  const activeStageInfo = getStageInfo(selectedStage);
  const accent: AccentType = settings.accent;

  return (
    <div className="space-y-6">
      {/* Header & Reminder Control */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-display font-bold text-slate-900">艾宾浩斯遗忘曲线与自动复习</h2>
          <p className="text-sm text-slate-600">
            按 <span className="font-mono text-slate-800">20分钟 → 1小时 → 9小时 → 1天 → 2天 → 4天 → 7天 → 15天 → 30天</span> 自动排程，在遗忘前精准唤醒记忆。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleReminder}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              settings.reminderEnabled
                ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            <span>{settings.reminderEnabled ? '提醒已开启' : '开启复习提醒'}</span>
          </button>

          {dueList.length > 0 && (
            <button
              type="button"
              onClick={onStartDueReview}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>立即复习 ({dueList.length})</span>
            </button>
          )}
        </div>
      </section>

      {notifyStatus && (
        <div className="rounded-lg bg-teal-50 border border-teal-200 px-4 py-2.5 text-xs text-teal-900">
          {notifyStatus}
        </div>
      )}

      {/* Curve Visualization + Stage Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">7 日记忆留存率对比曲线</h3>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-teal-700 inline-block" />
                按计划复习
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
                不复习自然遗忘
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="w-full min-w-[540px] h-auto"
              role="img"
              aria-label="艾宾浩斯遗忘曲线与强化复习曲线"
            >
              {/* Horizontal grid lines */}
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = chart.yOf(pct);
                return (
                  <g key={pct}>
                    <line
                      x1={chart.padL}
                      y1={y}
                      x2={chart.width - chart.padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={pct === 0 ? undefined : '3 4'}
                    />
                    <text x={chart.padL - 8} y={y + 4} textAnchor="end" fill="#64748B" fontSize="11" className="font-mono">
                      {pct}%
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              {[
                { h: 0, label: '初学' },
                { h: 24, label: '1 天' },
                { h: 48, label: '2 天' },
                { h: 96, label: '4 天' },
                { h: 144, label: '6 天' },
                { h: 168, label: '7 天' },
              ].map((t) => (
                <text
                  key={t.h}
                  x={chart.xOf(t.h)}
                  y={chart.height - 12}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="11"
                >
                  {t.label}
                </text>
              ))}

              {/* Unreviewed decay curve */}
              <path
                d={chart.decayPath}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                strokeDasharray="6 5"
              />

              {/* Reinforced Ebbinghaus curve */}
              <path
                d={chart.reinforcedPath}
                fill="none"
                stroke="#0F766E"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Review nodes */}
              {chart.checkpoints.map((h, i) => (
                <g key={h}>
                  <circle
                    cx={chart.xOf(h)}
                    cy={chart.yOf(100)}
                    r="5"
                    fill="#D97706"
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text
                    x={chart.xOf(h)}
                    y={chart.yOf(100) - 9}
                    textAnchor="middle"
                    fill="#B45309"
                    fontSize="10"
                    fontWeight="600"
                  >
                    R{i + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <p className="text-xs text-slate-500">
            数学模型：R(t) = e<sup>−t/S</sup>，每次主动回忆成功后记忆稳定系数 S 会显著增大，遗忘速度明显放缓。
          </p>
        </div>

        {/* Right: Interactive Stage Inspector */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">复习轮次详情</h3>
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>选择轮次阶段</span>
                <span className="font-mono font-semibold text-teal-700 tabular-nums">
                  {activeStageInfo.label}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={9}
                value={selectedStage}
                onChange={(e) => setSelectedStage(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer"
              />
            </label>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 mt-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500">建议复习间隔</span>
                <span className="text-sm font-semibold text-slate-900 tabular-nums">{activeStageInfo.intervalLabel}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500">记忆稳定系数 S</span>
                <span className="text-sm font-mono font-semibold text-teal-700 tabular-nums">
                  {activeStageInfo.stabilityHours} 小时
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500">当前处于此阶段</span>
                <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                  {stageCounts[selectedStage]} 词
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700">9 轮分布速览</h4>
            <div className="grid grid-cols-3 gap-2">
              {EBBINGHAUS_STAGES.slice(1).map((st) => (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() => setSelectedStage(st.stage)}
                  className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                    selectedStage === st.stage
                      ? 'border-teal-600 bg-teal-50/70 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-medium truncate">{st.stage === 9 ? '已掌握' : `第${st.stage}轮`}</div>
                  <div className="text-xs font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {stageCounts[st.stage]}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Due & Upcoming Lists */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Due Now */}
        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              当前待复习队列
            </h3>
            <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
              {dueList.length} 词
            </span>
          </div>
          {dueList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              暂无逾期或到期单词，太棒了！可以前往「今日学习」继续解锁新词。
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {dueList.map(({ word, progress }) => {
                const rel = formatRelativeReviewTime(progress.nextReviewAt, now);
                return (
                  <div key={word.id} className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-teal-700 transition-colors cursor-pointer"
                      >
                        {word.word}
                      </button>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{word.meaning}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-amber-700 font-medium tabular-nums">{rel.text}</span>
                      <button
                        type="button"
                        onClick={() => speakText(word.word, accent, settings.speechRate)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-teal-700 hover:bg-slate-100 cursor-pointer"
                        aria-label={`朗读 ${word.word}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming */}
        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">即将进入复习</h3>
            <span className="text-xs text-slate-500 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              按时间排序
            </span>
          </div>
          {upcomingList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              学习第一个单词后，这里会实时显示它的下次艾宾浩斯复习倒计时。
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {upcomingList.map(({ word, progress }) => {
                const rel = formatRelativeReviewTime(progress.nextReviewAt, now);
                return (
                  <div key={word.id} className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-teal-700 transition-colors cursor-pointer"
                      >
                        {word.word}
                      </button>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {getStageInfo(progress.stage).label}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        {word.meaning}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-600 shrink-0 tabular-nums">{rel.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
