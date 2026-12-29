import React, { useMemo, useState } from 'react';
import { Download, Play, Plus, Search, Trash2, Volume2, X } from 'lucide-react';
import { ExamCategory, UserSettings, WordEntry, WordProgress } from '../types/vocab';
import { EXAM_CATEGORIES } from '../data/vocabData';
import { formatRelativeReviewTime, getStageInfo } from '../utils/ebbinghaus';
import { speakText } from '../utils/speech';
import { WordIllustration } from './WordIllustration';

interface NotebookViewProps {
  allWords: WordEntry[];
  progressMap: Record<string, WordProgress>;
  settings: UserSettings;
  onRemoveFromNotebook: (wordId: string) => void;
  onStartNotebookReview: () => void;
  onOpenWord: (wordId: string) => void;
  onAddCustomWord: (word: WordEntry) => void;
}

type SortKey = 'errors' | 'due' | 'alpha';

export const NotebookView: React.FC<NotebookViewProps> = ({
  allWords,
  progressMap,
  settings,
  onRemoveFromNotebook,
  onStartNotebookReview,
  onOpenWord,
  onAddCustomWord,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('errors');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExamCategory>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);

  // Add custom word form
  const [formWord, setFormWord] = useState('');
  const [formPhonetic, setFormPhonetic] = useState('');
  const [formPos, setFormPos] = useState('n.');
  const [formMeaning, setFormMeaning] = useState('');
  const [formCategory, setFormCategory] = useState<ExamCategory>('高中');
  const [formMnemonic, setFormMnemonic] = useState('');
  const [formExampleEn, setFormExampleEn] = useState('');
  const [formExampleZh, setFormExampleZh] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const notebookEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allWords
      .filter((w) => progressMap[w.id]?.inNotebook)
      .filter((w) => categoryFilter === 'ALL' || w.category === categoryFilter)
      .filter((w) => {
        if (!q) return true;
        return (
          w.word.toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q) ||
          (progressMap[w.id]?.note ?? '').toLowerCase().includes(q)
        );
      })
      .map((w) => ({ word: w, progress: progressMap[w.id] }));

    return list.sort((a, b) => {
      if (sortBy === 'errors') {
        return (b.progress?.wrongCount ?? 0) - (a.progress?.wrongCount ?? 0);
      }
      if (sortBy === 'due') {
        return (a.progress?.nextReviewAt || Infinity) - (b.progress?.nextReviewAt || Infinity);
      }
      return a.word.word.localeCompare(b.word.word);
    });
  }, [allWords, progressMap, search, sortBy, categoryFilter]);

  const handleExportCSV = () => {
    const header = ['单词', '美音音标', '词性', '中文释义', '分类', '错误次数', '记忆轮次', '个人笔记'];
    const rows = notebookEntries.map(({ word, progress }) => [
      word.word,
      word.phoneticUS,
      word.pos,
      `"${word.meaning.replace(/"/g, '""')}"`,
      word.category,
      progress?.wrongCount ?? 0,
      getStageInfo(progress?.stage ?? 0).label,
      `"${(progress?.note ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `叮当英语_生词本_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateCustomWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = formWord.trim();
    if (!cleaned || !formMeaning.trim()) {
      setFormError('请至少填写英文单词和中文释义。');
      return;
    }

    const newEntry: WordEntry = {
      id: `custom_${cleaned.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`,
      word: cleaned,
      phoneticUS: formPhonetic.trim() || `/${cleaned}/`,
      phoneticUK: formPhonetic.trim() || `/${cleaned}/`,
      pos: formPos,
      meaning: formMeaning.trim(),
      meaningEn: '',
      category: formCategory,
      sceneKey: 'default',
      visualHint: formMnemonic.trim() || '自定义生词卡片，可在详情页使用 AI 实时生成场景例句。',
      mnemonic: formMnemonic.trim() || '建议结合个人生活场景或 AI 例句强化联想记忆。',
      roots: '用户手动添加至生词本。',
      similarWords: [],
      examples: formExampleEn.trim()
        ? [{ en: formExampleEn.trim(), zh: formExampleZh.trim() || '自定义例句' }]
        : [],
      isCustom: true,
    };

    onAddCustomWord(newEntry);
    setFormWord('');
    setFormPhonetic('');
    setFormMeaning('');
    setFormMnemonic('');
    setFormExampleEn('');
    setFormExampleZh('');
    setFormError(null);
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-display font-bold text-slate-900">生词本</h2>
          <p className="text-sm text-slate-600">
            背词时标记「不认识」或答错的单词会自动收录于此，当前共{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{notebookEntries.length}</span> 个生词。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>添加生词</span>
          </button>

          {notebookEntries.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 CSV</span>
              </button>
              <button
                type="button"
                onClick={onStartNotebookReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>专项复习生词</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Search, Category Filter & Sort Toolbar */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索单词、释义或个人笔记"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/60 self-start sm:self-auto" role="group" aria-label="排序方式">
            {[
              { key: 'errors' as SortKey, label: '按错误次数' },
              { key: 'due' as SortKey, label: '按待复习' },
              { key: 'alpha' as SortKey, label: '按字母' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSortBy(item.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === item.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按学段筛选生词">
          {EXAM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat === 'ALL' ? '全部学段' : cat}
            </button>
          ))}
        </div>
      </section>

      {/* Notebook List */}
      {notebookEntries.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <h3 className="text-base font-semibold text-slate-900">生词本目前为空</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            背诵过程中点击「加入生词本」或标记「不认识」的单词会自动出现在这里；你也可以点击上方「添加生词」手动录入。
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden">
          {notebookEntries.map(({ word, progress }) => {
            const rel = progress?.nextReviewAt ? formatRelativeReviewTime(progress.nextReviewAt) : null;
            return (
              <div
                key={word.id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenWord(word.id)}
                    className="w-20 shrink-0 cursor-pointer"
                    aria-label={`查看 ${word.word} 详情`}
                  >
                    <WordIllustration word={word} compact />
                  </button>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenWord(word.id)}
                        className="text-base font-display font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
                      >
                        {word.word}
                      </button>
                      <span className="text-xs font-mono text-slate-400">
                        {settings.accent === 'en-US' ? word.phoneticUS : word.phoneticUK}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(word.word, settings.accent, settings.speechRate)}
                        className="p-1 text-slate-400 hover:text-teal-700 cursor-pointer"
                        aria-label={`朗读 ${word.word}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700">
                      <span className="font-mono text-xs text-teal-700 mr-1.5">{word.pos}</span>
                      {word.meaning}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{word.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">错误 {progress?.wrongCount ?? 0} 次</span>
                      <span aria-hidden="true">·</span>
                      <span>{getStageInfo(progress?.stage ?? 0).label}</span>
                      {rel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={rel.isDue ? 'text-amber-700 font-medium' : ''}>{rel.text}</span>
                        </>
                      )}
                    </div>
                    {progress?.note && (
                      <p className="text-xs text-amber-900/90 bg-amber-50/70 rounded px-2 py-1 inline-block mt-1">
                        笔记：{progress.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenWord(word.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    详情 / AI 造句
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromNotebook(word.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    aria-label={`移出 ${word.word}`}
                    title="移出生词本"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Word Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateCustomWord}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 animate-soft-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-slate-900">添加自定义生词</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-medium text-slate-700">英文单词 *</span>
                <input
                  type="text"
                  value={formWord}
                  onChange={(e) => setFormWord(e.target.value)}
                  placeholder="例如：ubiquitous"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">音标</span>
                <input
                  type="text"
                  value={formPhonetic}
                  onChange={(e) => setFormPhonetic(e.target.value)}
                  placeholder="/juːˈbɪkwɪtəs/"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">词性</span>
                  <select
                    value={formPos}
                    onChange={(e) => setFormPos(e.target.value)}
                    className="w-full px-2 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-600"
                  >
                    {['n.', 'v.', 'adj.', 'adv.', 'phr.'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700">分类</span>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ExamCategory)}
                    className="w-full px-2 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-teal-600"
                  >
                    {(['小学', '初中', '高中', '大学', '托福', '雅思'] as ExamCategory[]).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-medium text-slate-700">中文释义 *</span>
                <input
                  type="text"
                  value={formMeaning}
                  onChange={(e) => setFormMeaning(e.target.value)}
                  placeholder="无处不在的；普遍存在的"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-medium text-slate-700">记忆口诀 / 画面联想</span>
                <input
                  type="text"
                  value={formMnemonic}
                  onChange={(e) => setFormMnemonic(e.target.value)}
                  placeholder="可留空，稍后用 AI 辅助记忆"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-medium text-slate-700">英文例句（可选）</span>
                <input
                  type="text"
                  value={formExampleEn}
                  onChange={(e) => setFormExampleEn(e.target.value)}
                  placeholder="Smartphones have become ubiquitous in daily life."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="col-span-2 block space-y-1">
                <span className="text-xs font-medium text-slate-700">例句中文翻译（可选）</span>
                <input
                  type="text"
                  value={formExampleZh}
                  onChange={(e) => setFormExampleZh(e.target.value)}
                  placeholder="智能手机在日常生活中已变得无处不在。"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-600"
                />
              </label>
            </div>

            {formError && <p className="text-xs text-rose-700">{formError}</p>}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
              >
                保存并加入生词本
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
