import React, { useState } from 'react';
import { Loader2, Volume2, Wand2, AlertCircle, BookmarkCheck } from 'lucide-react';
import { AIExampleBundle, AccentType, WordEntry } from '../types/vocab';
import { playAmericanSpeech } from '../utils/speech';

interface AIExampleGeneratorProps {
  word: WordEntry;
  cachedBundles: AIExampleBundle[];
  accent: AccentType;
  speechRate: number;
  isOnline: boolean;
  onSaveBundle: (wordId: string, bundle: AIExampleBundle) => void;
}

const SCENARIOS = ['日常对话', '职场商务', '雅思托福', '幽默故事', '科技学术'];
const LEVELS = ['基础 A2', '进阶 B1-B2', '高级 C1'];

export const AIExampleGenerator: React.FC<AIExampleGeneratorProps> = ({
  word,
  cachedBundles,
  accent,
  speechRate,
  isOnline,
  onSaveBundle,
}) => {
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [level, setLevel] = useState(LEVELS[1]);
  const [customContext, setCustomContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioTip, setAudioTip] = useState<string | null>(null);

  const handleGenerate = async () => {
    setError(null);
    if (!isOnline) {
      setError('当前处于离线状态，已缓存的 AI 例句仍可浏览与朗读；联网后可生成新例句。');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/ai/examples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: word.word,
          meaning: word.meaning,
          pos: word.pos,
          scenario,
          level,
          customContext: customContext.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || '生成失败，请稍后重试。');
        return;
      }

      const bundle: AIExampleBundle = {
        word: word.word,
        scenario: data.scenario || scenario,
        level: data.level || level,
        generatedAt: data.generatedAt || Date.now(),
        sentences: Array.isArray(data.sentences)
          ? data.sentences.map((s: { en: string; zh: string; highlight?: string; note?: string }) => ({
              en: s.en,
              zh: s.zh,
              highlight: s.highlight,
              note: s.note,
              source: 'ai' as const,
              scenario: data.scenario || scenario,
              createdAt: Date.now(),
            }))
          : [],
        collocation: data.collocation || '',
        memoryTip: data.memoryTip || '',
      };

      onSaveBundle(word.id, bundle);
    } catch {
      setError('网络请求异常，请确认服务连接正常后重试。');
    } finally {
      setLoading(false);
    }
  };

  const handleSpeak = async (text: string) => {
    const res = await playAmericanSpeech(text, { rate: speechRate });
    if (!res.ok) {
      setAudioTip(res.reason || '朗读不可用');
      setTimeout(() => setAudioTip(null), 3200);
    } else {
      setAudioTip(`已播放：${res.gender === 'female' ? '美式女声' : '美式男声'}`);
      setTimeout(() => setAudioTip(null), 1800);
    }
  };

  return (
    <div className="pt-5 border-t border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">AI 场景例句生成器</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            按你的目标场景实时造句，生成后自动保存至本地离线可用
          </p>
        </div>
        {cachedBundles.length > 0 && (
          <span className="inline-flex items-center gap-1 text-xs text-teal-700 font-medium tabular-nums">
            <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
            已缓存 {cachedBundles.length} 组
          </span>
        )}
      </div>

      {/* Scenario selector */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="选择场景">
          {SCENARIOS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setScenario(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scenario === item
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            aria-label="选择难度"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-teal-600"
          >
            {LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={customContext}
            onChange={(e) => setCustomContext(e.target.value)}
            placeholder="可选关键词，如：咖啡馆、面试、旅行"
            className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
          />

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                生成中
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5 shrink-0" />
                生成例句
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {audioTip && (
        <p className="text-xs text-teal-700 font-medium">{audioTip}</p>
      )}

      {cachedBundles.length > 0 && (
        <div className="space-y-4">
          {cachedBundles.slice(0, 2).map((bundle) => (
            <div
              key={bundle.generatedAt}
              className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3 animate-soft-pop"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {bundle.scenario}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {bundle.level}
                </span>
                <span className="tabular-nums">
                  {new Date(bundle.generatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="space-y-3 divide-y divide-slate-200/70">
                {bundle.sentences.map((s, idx) => (
                  <div key={idx} className={idx > 0 ? 'pt-3' : ''}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-slate-900 leading-relaxed font-medium">{s.en}</p>
                      <button
                        type="button"
                        onClick={() => handleSpeak(s.en)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-white transition-colors shrink-0 cursor-pointer"
                        aria-label="朗读此句"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{s.zh}</p>
                    {s.note && (
                      <p className="text-xs text-teal-800 mt-1">用法：{s.note}</p>
                    )}
                  </div>
                ))}
              </div>

              {(bundle.collocation || bundle.memoryTip) && (
                <div className="pt-2.5 border-t border-slate-200/70 space-y-1 text-xs text-slate-600">
                  {bundle.collocation && (
                    <p>
                      <strong className="font-semibold text-slate-800">高频搭配：</strong>
                      {bundle.collocation}
                    </p>
                  )}
                  {bundle.memoryTip && (
                    <p>
                      <strong className="font-semibold text-slate-800">记忆锦囊：</strong>
                      {bundle.memoryTip}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
