import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Search,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
  RotateCcw,
} from 'lucide-react';
import { AppDataState, ExamCategory, UserSettings, WordEntry, WordProgress } from '../types/vocab';
import { CATEGORY_LEVEL_META, EXAM_CATEGORIES } from '../data/vocabData';
import { getStageInfo } from '../utils/ebbinghaus';
import { getTTSCacheCount, speakText } from '../utils/speech';
import { exportStateAsJSON, getStorageSizeKB } from '../utils/storage';
import { WordIllustration } from './WordIllustration';
import { PWAInstallButton } from './PWAInstallButton';
import { DictionaryLookupPanel } from './DictionaryLookupPanel';

interface LibraryViewProps {
  allWords: WordEntry[];
  progressMap: Record<string, WordProgress>;
  appState: AppDataState;
  isOnline: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onPracticeCategory: (cat: 'ALL' | ExamCategory) => void;
  onOpenWord: (wordId: string) => void;
  onAddCustomWord: (word: WordEntry) => void;
  onAddCustomWords: (words: WordEntry[]) => void;
  onImportState: (incoming: AppDataState) => void;
  onResetAllProgress: () => void;
}

const GOAL_CHOICES = [5, 10, 15, 20, 30, 50];

export const LibraryView: React.FC<LibraryViewProps> = ({
  allWords,
  progressMap,
  appState,
  isOnline,
  onUpdateSettings,
  onPracticeCategory,
  onOpenWord,
  onAddCustomWord,
  onAddCustomWords,
  onImportState,
  onResetAllProgress,
}) => {
  const [filterCat, setFilterCat] = useState<'ALL' | ExamCategory>(appState.settings.activeCategory);
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [audioCacheCount, setAudioCacheCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setVisibleLimit(24);
  }, [filterCat, search]);

  useEffect(() => {
    void getTTSCacheCount().then(setAudioCacheCount);
  }, []);

  const storageKB = getStorageSizeKB();
  const { settings } = appState;

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allWords.filter((w) => {
      if (filterCat !== 'ALL' && w.category !== filterCat) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.mnemonic.toLowerCase().includes(q)
      );
    });
  }, [allWords, filterCat, search]);

  const handleExportBackup = () => {
    const json = exportStateAsJSON(appState);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `叮当英语_离线备份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ type: 'ok', text: '已导出完整学习进度与缓存 AI 例句备份文件。' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed?.data ?? parsed;
      if (typeof data !== 'object' || !data) {
        throw new Error('备份格式不正确');
      }
      onImportState({
        progress: data.progress ?? {},
        dailyLogs: data.dailyLogs ?? {},
        customWords: Array.isArray(data.customWords) ? data.customWords : [],
        settings: { ...settings, ...(data.settings ?? {}) },
        lastStudyAt: data.lastStudyAt,
      });
      setNotice({ type: 'ok', text: '已成功恢复学习进度与生词本数据！' });
    } catch {
      setNotice({ type: 'err', text: '无法解析备份文件，请确认选择的是叮当英语导出的 JSON 文件。' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 2-column: Offline Recitation Center + Study Preferences */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Offline Center */}
        <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-display font-bold text-slate-900">离线背诵与数据备份</h2>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  isOnline ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{isOnline ? '当前在线' : '当前离线'}</span>
              </span>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              叮当英语已集成 PWA 离线缓存机制。全部 {allWords.length} 个词卡图解、释义、助记及已生成的 AI 例句均保存在本地，断网或飞行模式下也能顺畅背词与朗读发音。
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-0.5">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>离线词库</span>
                </div>
                <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">{allWords.length} 词已就绪</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-0.5">
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                  <span>本地与语音缓存</span>
                </div>
                <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                  {storageKB} KB · {audioCacheCount} 条音频
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <PWAInstallButton variant="card" />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 JSON 备份</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>恢复备份</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重置进度</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllProgress();
                      setConfirmReset(false);
                      setNotice({ type: 'ok', text: '已重置全部学习进度。' });
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-700 text-white hover:bg-rose-800 cursor-pointer"
                  >
                    确认清空
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Daily Goal & Pronunciation Preferences */}
        <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <h2 className="text-lg font-display font-bold text-slate-900">学习目标与发音设置</h2>

            {/* Daily goal */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">每日打卡目标词数</span>
                <span className="font-mono font-semibold text-teal-700 tabular-nums">{settings.dailyGoal} 词/天</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {GOAL_CHOICES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onUpdateSettings({ dailyGoal: g })}
                    className={`py-2 text-xs font-mono font-semibold rounded-lg transition-colors cursor-pointer tabular-nums ${
                      settings.dailyGoal === g
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Study Category */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-700 block">默认背词词库范围</span>
              <div className="flex flex-wrap gap-1.5">
                {EXAM_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ activeCategory: cat });
                      setFilterCat(cat);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      settings.activeCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'ALL' ? '全部词库' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Voice mode & Speed */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-700 block">标准发音模式</span>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-700">
                  美式标准发音（第 1 次女声 · 第 2 次男声）
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-700 block">朗读语速</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100">
                  {[0.75, 1.0, 1.2].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => onUpdateSettings({ speechRate: rate })}
                      className={`py-1.5 text-xs font-mono rounded-md cursor-pointer tabular-nums ${
                        settings.speechRate === rate ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between pt-3 border-t border-slate-100 cursor-pointer">
            <span className="text-xs text-slate-700 font-medium">切换新单词时自动播放发音朗读</span>
            <input
              type="checkbox"
              checked={settings.autoPlayAudio}
              onChange={(e) => onUpdateSettings({ autoPlayAudio: e.target.checked })}
              className="w-4 h-4 accent-teal-700 cursor-pointer"
            />
          </label>
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-lg px-4 py-2.5 text-xs border ${
            notice.type === 'ok'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Live Oxford / Online Dictionary Lookup & Import */}
      <DictionaryLookupPanel
        existingWords={allWords}
        isOnline={isOnline}
        defaultCategory={filterCat}
        speechRate={settings.speechRate}
        onAddWord={onAddCustomWord}
        onAddWords={onAddCustomWords}
        onOpenWord={onOpenWord}
      />

      {/* Six-Tier Vocabulary Categories Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-display font-bold text-slate-900">分级词库选择（牛津核心 + 精编图解）</h2>
          <span className="text-xs text-slate-500">点击任意学段可筛选预览或直接开始专项练习</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(['小学', '初中', '高中', '大学', '托福', '雅思'] as ExamCategory[]).map((cat) => {
            const catWords = allWords.filter((w) => w.category === cat);
            const learned = catWords.filter((w) => (progressMap[w.id]?.stage ?? 0) > 0).length;
            const pct = catWords.length > 0 ? Math.round((learned / catWords.length) * 100) : 0;
            const isActive = settings.activeCategory === cat;
            return (
              <div
                key={cat}
                className={`rounded-2xl bg-white border p-5 flex flex-col gap-3 transition-colors ${
                  isActive ? 'border-teal-600 bg-teal-50/20' : 'border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900">{cat}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{CATEGORY_LEVEL_META[cat].desc}</p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                    {learned}/{catWords.length} 词
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
                  >
                    查看词表
                  </button>
                  <button
                    type="button"
                    onClick={() => onPracticeCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-700 text-white hover:bg-teal-800'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isActive ? '继续练习' : '练习此分类'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full Word Bank Browser */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/60" role="group" aria-label="按词库筛选">
            {EXAM_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterCat === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? '全部' : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="检索单词或释义"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWords.slice(0, visibleLimit).map((word) => {
            const p = progressMap[word.id];
            const stage = getStageInfo(p?.stage ?? 0);
            return (
              <article
                key={word.id}
                onClick={() => onOpenWord(word.id)}
                className="group rounded-2xl bg-white border border-slate-200/90 p-3.5 hover:border-teal-600 transition-colors cursor-pointer flex flex-col gap-3"
              >
                <WordIllustration word={word} compact className="transition-transform duration-200 group-hover:scale-[1.01]" />
                <div className="space-y-1 px-0.5 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-display font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                        {word.word}
                      </h3>
                      <p className="text-[11px] font-mono text-slate-400">
                        {settings.accent === 'en-US' ? word.phoneticUS : word.phoneticUK}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(word.word, settings.accent, settings.speechRate);
                      }}
                      className="p-1.5 rounded-md text-slate-400 hover:text-teal-700 hover:bg-slate-100 cursor-pointer shrink-0"
                      aria-label={`朗读 ${word.word}`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 line-clamp-1 pt-0.5">
                    <span className="font-mono text-teal-700 mr-1">{word.pos}</span>
                    {word.meaning}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5 pt-2 border-t border-slate-100">
                  <span>
                    {word.category}
                    {word.source === 'oxford-api'
                      ? ' · 牛津 API'
                      : word.source === 'longman-api'
                        ? ' · 朗文 API'
                        : word.source === 'longman-style'
                          ? ' · 朗文精析'
                          : word.source === 'oxford-core'
                            ? ' · 牛津核心'
                            : word.source === 'freedictionary'
                              ? ' · 在线导入'
                              : ''}
                  </span>
                  <span className={p && p.stage >= 9 ? 'text-amber-700 font-medium' : p && p.stage > 0 ? 'text-teal-700 font-medium' : ''}>
                    {stage.label}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {filteredWords.length > visibleLimit && (
          <div className="flex items-center justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 24)}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-teal-600 hover:text-teal-700 transition-colors cursor-pointer tabular-nums"
            >
              加载更多词卡（当前 {visibleLimit} / {filteredWords.length}）
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
