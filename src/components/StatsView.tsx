import React, { useMemo, useState } from 'react';
import { DailyLog, WordEntry, WordProgress } from '../types/vocab';
import { EBBINGHAUS_STAGES, computeStreak, getDateKey, getPastDateKeys } from '../utils/ebbinghaus';

interface StatsViewProps {
  allWords: WordEntry[];
  progressMap: Record<string, WordProgress>;
  dailyLogs: Record<string, DailyLog>;
  dailyGoal: number;
  onOpenWord: (wordId: string) => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  allWords,
  progressMap,
  dailyLogs,
  dailyGoal,
  onOpenWord,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const summary = useMemo(() => {
    const entries = Object.values(progressMap);
    const mastered = entries.filter((p) => p.stage >= 9).length;
    const learning = entries.filter((p) => p.stage >= 1 && p.stage < 9).length;
    const totalCorrect = entries.reduce((sum, p) => sum + p.correctCount, 0);
    const totalWrong = entries.reduce((sum, p) => sum + p.wrongCount, 0);
    const accuracy = totalCorrect + totalWrong > 0 ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100) : 0;
    const totalCheckIns = Object.values(dailyLogs).filter((d) => d.checkedIn).length;
    const streak = computeStreak(dailyLogs, getDateKey());
    const aiCachedCount = entries.reduce((sum, p) => sum + p.aiExamples.length, 0);

    return {
      mastered,
      learning,
      accuracy,
      hasAnswers: totalCorrect + totalWrong > 0,
      totalCheckIns,
      streak,
      aiCachedCount,
    };
  }, [progressMap, dailyLogs]);

  const last30Keys = useMemo(() => getPastDateKeys(30), []);
  const last14Keys = useMemo(() => getPastDateKeys(14), []);

  const maxDailyTotal = useMemo(() => {
    const max = last14Keys.reduce((acc, k) => {
      const log = dailyLogs[k];
      return Math.max(acc, (log?.newCount ?? 0) + (log?.reviewCount ?? 0));
    }, 0);
    return Math.max(max, dailyGoal, 5);
  }, [last14Keys, dailyLogs, dailyGoal]);

  const stageDistribution = useMemo(() => {
    const counts = Array(10).fill(0);
    Object.values(progressMap).forEach((p) => {
      const s = Math.max(0, Math.min(9, p.stage));
      counts[s] += 1;
    });
    return counts;
  }, [progressMap]);

  const maxStageCount = Math.max(1, ...stageDistribution.slice(1));

  const hardestWords = useMemo(() => {
    return allWords
      .map((w) => ({ word: w, progress: progressMap[w.id] }))
      .filter((item) => (item.progress?.wrongCount ?? 0) > 0)
      .sort((a, b) => (b.progress?.wrongCount ?? 0) - (a.progress?.wrongCount ?? 0))
      .slice(0, 8);
  }, [allWords, progressMap]);

  const activeHoverLog = hoveredDay ? dailyLogs[hoveredDay] : null;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-1">
          <div className="text-xs text-slate-500">累计掌握单词</div>
          <div className="text-3xl font-mono font-bold text-teal-700 tabular-nums">{summary.mastered}</div>
          <div className="text-xs text-slate-400 tabular-nums">共 {allWords.length} 词库总量</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-1">
          <div className="text-xs text-slate-500">艾宾浩斯复习中</div>
          <div className="text-3xl font-mono font-bold text-slate-900 tabular-nums">{summary.learning}</div>
          <div className="text-xs text-slate-400 tabular-nums">已缓存 {summary.aiCachedCount} 组 AI 例句</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-1">
          <div className="text-xs text-slate-500">连续打卡天数</div>
          <div className="text-3xl font-mono font-bold text-amber-600 tabular-nums">{summary.streak}</div>
          <div className="text-xs text-slate-400 tabular-nums">累计打卡 {summary.totalCheckIns} 天</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-1">
          <div className="text-xs text-slate-500">回忆综合正确率</div>
          <div className="text-3xl font-mono font-bold text-slate-900 tabular-nums">
            {summary.hasAnswers ? `${summary.accuracy}%` : '—'}
          </div>
          <div className="text-xs text-slate-400">
            {summary.hasAnswers ? '基于实时答题与自评' : '开始学习后自动统计'}
          </div>
        </div>
      </section>

      {/* 14-day Volume Bar Chart */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">近 14 天学习量统计</h3>
            <p className="text-xs text-slate-500 mt-0.5">虚线标记为当前每日目标（{dailyGoal} 词）</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
              新学单词
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
              巩固复习
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <div className="min-w-[540px] relative pt-6 pb-2">
            {/* Goal dashed line */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-slate-300 pointer-events-none"
              style={{
                bottom: `${28 + (dailyGoal / maxDailyTotal) * 160}px`,
              }}
            >
              <span className="text-[10px] font-mono text-slate-400 bg-white px-1 -translate-y-2.5 inline-block tabular-nums">
                目标 {dailyGoal}
              </span>
            </div>

            <div className="grid grid-cols-14 gap-2 items-end h-[188px]">
              {last14Keys.map((key) => {
                const log = dailyLogs[key];
                const newC = log?.newCount ?? 0;
                const revC = log?.reviewCount ?? 0;
                const total = newC + revC;
                const newH = (newC / maxDailyTotal) * 160;
                const revH = (revC / maxDailyTotal) * 160;
                const isToday = key === getDateKey();
                const shortLabel = key.slice(5);

                return (
                  <div
                    key={key}
                    className="flex flex-col items-center gap-2 group relative"
                    onMouseEnter={() => setHoveredDay(key)}
                    onMouseLeave={() => setHoveredDay(null)}
                  >
                    <div className="h-[160px] w-full flex flex-col justify-end items-center">
                      {total > 0 && (
                        <span className="text-[10px] font-mono text-slate-500 mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                          {total}
                        </span>
                      )}
                      <div className="w-full max-w-[26px] flex flex-col justify-end rounded-t-md overflow-hidden bg-slate-100/80" style={{ height: `${Math.max(4, newH + revH)}px` }}>
                        {revC > 0 && (
                          <div className="w-full bg-amber-500" style={{ height: `${revH}px` }} />
                        )}
                        {newC > 0 && (
                          <div className="w-full bg-teal-700" style={{ height: `${newH}px` }} />
                        )}
                      </div>
                    </div>
                    <span className={`text-[10px] font-mono tabular-nums ${isToday ? 'text-teal-700 font-semibold' : 'text-slate-400'}`}>
                      {shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 30-day Check-in Heatmap */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">近 30 天打卡热力日历</h3>
            <p className="text-xs text-slate-500 mt-0.5 h-4">
              {hoveredDay
                ? `${hoveredDay}：新学 ${activeHoverLog?.newCount ?? 0} · 复习 ${activeHoverLog?.reviewCount ?? 0} · ${activeHoverLog?.checkedIn ? '已打卡' : '未打卡'}`
                : '悬停任意日期查看当日学习与打卡详情'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span>少</span>
            <span className="w-3.5 h-3.5 rounded-xs bg-slate-100 border border-slate-200/70" />
            <span className="w-3.5 h-3.5 rounded-xs bg-teal-200" />
            <span className="w-3.5 h-3.5 rounded-xs bg-teal-500" />
            <span className="w-3.5 h-3.5 rounded-xs bg-teal-700" />
            <span>多</span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-15 gap-2">
          {last30Keys.map((key) => {
            const log = dailyLogs[key];
            const total = (log?.newCount ?? 0) + (log?.reviewCount ?? 0);
            const checked = Boolean(log?.checkedIn);
            let bg = 'bg-slate-100 text-slate-400';
            if (total > 0 && total < Math.ceil(dailyGoal * 0.5)) bg = 'bg-teal-100 text-teal-900';
            else if (total >= Math.ceil(dailyGoal * 0.5) && total < dailyGoal) bg = 'bg-teal-300 text-teal-950';
            else if (total >= dailyGoal) bg = 'bg-teal-700 text-white';

            return (
              <div
                key={key}
                onMouseEnter={() => setHoveredDay(key)}
                onMouseLeave={() => setHoveredDay(null)}
                className={`rounded-lg aspect-square flex flex-col items-center justify-center text-xs font-mono transition-transform hover:scale-105 cursor-default tabular-nums ${bg} ${
                  checked ? 'ring-2 ring-amber-500 ring-offset-1' : ''
                }`}
                title={`${key} · ${total} 词`}
              >
                <span className="text-[11px] font-medium">{Number(key.slice(8))}</span>
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400">
          琥珀色边框表示当日已完成正式打卡。
        </p>
      </section>

      {/* Stage Distribution & Hardest Words */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">艾宾浩斯阶段分布</h3>
          <div className="space-y-3">
            {EBBINGHAUS_STAGES.slice(1).map((st) => {
              const count = stageDistribution[st.stage];
              const pct = Math.round((count / maxStageCount) * 100);
              return (
                <div key={st.stage} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-3 text-slate-600 font-medium truncate">
                    {st.stage === 9 ? '已掌握' : `${st.label}`}
                  </div>
                  <div className="col-span-7 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${st.stage === 9 ? 'bg-amber-500' : 'bg-teal-700'}`}
                      style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono font-semibold text-slate-800 tabular-nums">
                    {count}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">高频易错词排行</h3>
          {hardestWords.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              暂未记录错词，继续在学习过程中巩固测试吧。
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {hardestWords.map(({ word, progress }) => {
                const wrong = progress?.wrongCount ?? 0;
                const total = wrong + (progress?.correctCount ?? 0);
                const errRate = total > 0 ? Math.round((wrong / total) * 100) : 0;
                return (
                  <div key={word.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-teal-700 cursor-pointer"
                      >
                        {word.word}
                      </button>
                      <p className="text-xs text-slate-500 truncate">{word.meaning}</p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-mono font-semibold text-rose-700">错 {wrong} 次</div>
                      <div className="text-[11px] text-slate-400">错误率 {errRate}%</div>
                    </div>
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
