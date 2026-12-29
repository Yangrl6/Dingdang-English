import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Loader2, Plus, Search, Volume2, AlertCircle } from 'lucide-react';
import { ExamCategory, WordEntry } from '../types/vocab';
import { playAmericanSpeech } from '../utils/speech';
import { PronunciationCoach } from './PronunciationCoach';

interface DictionaryLookupPanelProps {
  existingWords: WordEntry[];
  isOnline: boolean;
  defaultCategory: 'ALL' | ExamCategory;
  speechRate: number;
  onAddWord: (word: WordEntry) => void;
  onAddWords: (words: WordEntry[]) => void;
  onOpenWord: (wordId: string) => void;
}

interface DictionaryStatus {
  oxfordConfigured: boolean;
  longmanConfigured: boolean;
  geminiConfigured: boolean;
  provider: 'oxford' | 'longman' | 'freedictionary';
  label: string;
}

interface LookupResponse {
  source: 'oxford' | 'longman' | 'freedictionary';
  sourceLabel: string;
  oxfordConfigured: boolean;
  longmanConfigured: boolean;
  rawDefinitions: Array<{ pos: string; definition: string; example?: string }>;
  entry: WordEntry;
}

const SAMPLE_WORDS = ['serene', 'epiphany', 'magnificent', 'consensus', 'resilience'];
const TIERS: ExamCategory[] = ['小学', '初中', '高中', '大学', '托福', '雅思'];

export const DictionaryLookupPanel: React.FC<DictionaryLookupPanelProps> = ({
  existingWords,
  isOnline,
  defaultCategory,
  speechRate,
  onAddWord,
  onAddWords,
  onOpenWord,
}) => {
  const [status, setStatus] = useState<DictionaryStatus | null>(null);
  const [dictMode, setDictMode] = useState<'auto' | 'oxford' | 'longman'>('longman');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [selectedTier, setSelectedTier] = useState<ExamCategory>(
    defaultCategory === 'ALL' ? '大学' : defaultCategory,
  );
  const [expandTier, setExpandTier] = useState<ExamCategory>(
    defaultCategory === 'ALL' ? '大学' : defaultCategory,
  );
  const [expanding, setExpanding] = useState(false);
  const [expandNotice, setExpandNotice] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOnline) return;
    let active = true;
    fetch('/api/dictionary/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DictionaryStatus | null) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {
        // Leave status null cleanly when unreachable
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleSearch = async (wordToSearch?: string) => {
    const clean = (wordToSearch ?? query).trim();
    if (!clean) {
      setError('请输入英文单词或短语。');
      return;
    }
    if (!isOnline) {
      setError('当前处于离线状态，联网后可实时查询词典并导入离线词库。');
      return;
    }

    setQuery(clean);
    setLoading(true);
    setError(null);
    setAddedId(null);

    try {
      const resp = await fetch('/api/dictionary/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: clean,
          preferredCategory: defaultCategory === 'ALL' ? undefined : defaultCategory,
          dictionary: dictMode,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || '查询失败，请稍后重试。');
        setResult(null);
        return;
      }
      setResult(data as LookupResponse);
      setSelectedTier((data as LookupResponse).entry.category);
    } catch {
      setError('网络请求失败，请检查连接后重试。');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const matchedExisting = result
    ? existingWords.find((w) => w.word.toLowerCase() === result.entry.word.toLowerCase())
    : undefined;

  const handleImport = () => {
    if (!result) return;
    const entryToSave: WordEntry = {
      ...result.entry,
      category: selectedTier,
      isCustom: true,
    };
    onAddWord(entryToSave);
    setAddedId(entryToSave.id);
  };

  const handleBatchExpand = async () => {
    if (!isOnline) {
      setError('当前处于离线状态，联网后可一键扩充新词到离线词库。');
      return;
    }
    setExpanding(true);
    setError(null);
    setExpandNotice(null);
    try {
      const resp = await fetch('/api/dictionary/expand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: expandTier,
          count: 5,
          dictionary: dictMode === 'oxford' ? 'oxford' : 'longman',
          excludeWords: existingWords.map((w) => w.word),
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || '扩词失败，请稍后重试。');
        return;
      }
      const entries: WordEntry[] = Array.isArray(data?.entries) ? data.entries : [];
      if (entries.length > 0) {
        onAddWords(entries);
        setExpandNotice(`已为「${expandTier}」扩充并离线保存 ${entries.length} 个新词：${entries.map((e) => e.word).join('、')}`);
      } else {
        setError('未获取到新的可导入词条，请稍后重试。');
      }
    } catch {
      setError('网络请求失败，请检查连接后重试。');
    } finally {
      setExpanding(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-teal-700 shrink-0" />
            <h2 className="text-lg font-display font-bold text-slate-900">免密钥在线查词与口语扩库</h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {status?.label ??
              '无需授权密钥，已直连公开英文字典（Free Dictionary API）并融合牛津/朗文双风格口语搭配、音节重音指导，查到或扩充的单词均可离线背诵。'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 shrink-0 self-start" role="group" aria-label="选择辞典视角">
          {([
            { key: 'longman', label: '朗文 · 口语' },
            { key: 'oxford', label: '牛津 · 精析' },
            { key: 'auto', label: '自动优选' },
          ] as const).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setDictMode(item.key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                dictMode === item.key ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSearch();
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入任意英文单词查词并导入（如 epiphany、consensus）"
            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-teal-700"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          <span>{loading ? '查词精析中' : '在线查词'}</span>
        </button>
      </form>

      {/* Quick sample words + Keyless batch expander */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>试查：</span>
          {SAMPLE_WORDS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => void handleSearch(w)}
              className="text-slate-700 hover:text-teal-700 underline underline-offset-4 cursor-pointer"
            >
              {w}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={expandTier}
            onChange={(e) => setExpandTier(e.target.value as ExamCategory)}
            aria-label="选择要扩充的学段"
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            {TIERS.map((t) => (
              <option key={t} value={t}>
                扩充：{t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void handleBatchExpand()}
            disabled={expanding}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-teal-700 text-teal-800 bg-teal-50/50 hover:bg-teal-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {expanding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{expanding ? '扩充验证中' : '一键扩充 5 词'}</span>
          </button>
        </div>
      </div>

      {expandNotice && (
        <div className="rounded-lg bg-teal-50 border border-teal-200 px-3.5 py-2.5 text-xs text-teal-900 flex items-center gap-2 animate-soft-pop">
          <Check className="w-4 h-4 text-teal-700 shrink-0" />
          <span>{expandNotice}</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Lookup Preview */}
      {result && (
        <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-5 space-y-4 animate-soft-pop">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-200/80">
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h3 className="text-2xl font-display font-bold text-slate-900">{result.entry.word}</h3>
                <span className="text-xs font-mono text-teal-700 font-semibold">{result.entry.pos}</span>
                <button
                  type="button"
                  onClick={() => void playAmericanSpeech(result.entry.word, { rate: speechRate })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:text-teal-700 hover:border-teal-600 cursor-pointer"
                  aria-label={`朗读 ${result.entry.word}`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>美式发音</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500">
                <span>US {result.entry.phoneticUS}</span>
                <span>UK {result.entry.phoneticUK}</span>
                <span className="text-slate-400">·</span>
                <span className="font-sans">{result.sourceLabel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value as ExamCategory)}
                aria-label="选择归入分级"
                className="px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    归入：{t}
                  </option>
                ))}
              </select>

              {matchedExisting && addedId !== result.entry.id ? (
                <button
                  type="button"
                  onClick={() => onOpenWord(matchedExisting.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-teal-700 text-teal-800 bg-white hover:bg-teal-50 cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>已在词库 · 查看卡片</span>
                </button>
              ) : addedId === result.entry.id ? (
                <button
                  type="button"
                  onClick={() => onOpenWord(result.entry.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>已加入离线词库</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加入我的词库</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-sm font-semibold text-slate-900">{result.entry.meaning}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{result.entry.meaningEn}</p>
              {result.rawDefinitions.length > 1 && (
                <ul className="space-y-1 pt-1 text-xs text-slate-600">
                  {result.rawDefinitions.slice(1, 4).map((d, i) => (
                    <li key={i} className="leading-relaxed">
                      <span className="font-mono text-teal-700 mr-1.5">{d.pos}</span>
                      <span>{d.definition}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <p className="leading-relaxed">
                <strong className="text-slate-900">助记：</strong>
                {result.entry.mnemonic}
              </p>
              <p className="leading-relaxed">
                <strong className="text-slate-900">词源：</strong>
                {result.entry.roots}
              </p>
              {result.entry.examples[0] && (
                <div className="pt-1 border-t border-slate-200/80 space-y-0.5">
                  <p className="text-slate-800 leading-relaxed">{result.entry.examples[0].en}</p>
                  <p className="text-slate-500">{result.entry.examples[0].zh}</p>
                </div>
              )}
            </div>
          </div>

          <PronunciationCoach word={result.entry} speechRate={speechRate} />
        </div>
      )}
    </section>
  );
};
