import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, Loader2, Volume2, X } from 'lucide-react';
import { AIExampleBundle, UserSettings, WordEntry, WordProgress } from '../types/vocab';
import { formatRelativeReviewTime, getStageInfo } from '../utils/ebbinghaus';
import { VoiceGender, playAmericanSpeech } from '../utils/speech';
import { WordIllustration } from './WordIllustration';
import { AIExampleGenerator } from './AIExampleGenerator';
import { PronunciationCoach } from './PronunciationCoach';

interface WordDetailModalProps {
  word: WordEntry;
  progress: WordProgress | undefined;
  settings: UserSettings;
  isOnline: boolean;
  onClose: () => void;
  onToggleNotebook: (wordId: string) => void;
  onUpdateNote: (wordId: string, note: string) => void;
  onSaveAIBundle: (wordId: string, bundle: AIExampleBundle) => void;
}

export const WordDetailModal: React.FC<WordDetailModalProps> = ({
  word,
  progress,
  settings,
  isOnline,
  onClose,
  onToggleNotebook,
  onUpdateNote,
  onSaveAIBundle,
}) => {
  const [noteDraft, setNoteDraft] = useState(progress?.note ?? '');
  const [audioLoading, setAudioLoading] = useState(false);
  const [lastGender, setLastGender] = useState<VoiceGender | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const rel = progress?.nextReviewAt ? formatRelativeReviewTime(progress.nextReviewAt) : null;

  const handlePlay = (text: string, gender?: VoiceGender) => {
    setAudioError(null);
    void playAmericanSpeech(text, {
      rate: settings.speechRate,
      gender,
      onLoading: (loading) => setAudioLoading(loading),
      onStart: (g) => setLastGender(g),
    }).then((res) => {
      if (!res.ok) {
        setAudioError(res.reason || '发音加载失败');
        setTimeout(() => setAudioError(null), 3200);
      } else {
        setLastGender(res.gender);
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl animate-soft-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-white/95 backdrop-blur border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{word.category}</span>
            <span aria-hidden="true">·</span>
            <span>{getStageInfo(progress?.stage ?? 0).label}</span>
            {rel && (
              <>
                <span aria-hidden="true">·</span>
                <span className={rel.isDue ? 'text-amber-700 font-medium' : ''}>{rel.text}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleNotebook(word.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                progress?.inNotebook
                  ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {progress?.inNotebook ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
              <span>{progress?.inNotebook ? '已在生词本' : '加入生词本'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              aria-label="关闭弹窗"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-7">
          {/* Left: Illustration & Personal Note */}
          <div className="md:col-span-5 space-y-4">
            <WordIllustration word={word} />
            <p className="text-xs text-slate-600 leading-relaxed">{word.visualHint}</p>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePlay(word.word)}
                  disabled={audioLoading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-teal-800 transition-colors cursor-pointer disabled:opacity-70"
                >
                  {audioLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>
                    {lastGender === 'female'
                      ? '美式男声'
                      : lastGender === 'male'
                        ? '美式女声'
                        : '美式标准发音'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlay(word.word, 'female')}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    lastGender === 'female' ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  女声
                </button>
                <button
                  type="button"
                  onClick={() => handlePlay(word.word, 'male')}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    lastGender === 'male' ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  男声
                </button>
              </div>
              {audioError && <p className="text-xs text-rose-700">{audioError}</p>}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <label className="text-xs font-semibold text-slate-800 block">我的记忆笔记</label>
              <textarea
                rows={3}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  onUpdateNote(word.id, e.target.value);
                }}
                placeholder="写下你的个人联想、考点提醒或常错例句……（自动保存在本地）"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 resize-none"
              />
            </div>
          </div>

          {/* Right: Definition, Examples, Mnemonics, Similar, AI */}
          <div className="md:col-span-7 space-y-5 min-w-0">
            <div>
              <h2 className="text-3xl font-display font-bold text-slate-900 tracking-tight">{word.word}</h2>
              <p className="text-xs font-mono text-slate-500 mt-1">
                US {word.phoneticUS} · UK {word.phoneticUK}
              </p>
              <div className="flex items-baseline gap-2 mt-3">
                <span className="font-mono text-sm font-semibold text-teal-700">{word.pos}</span>
                <span className="text-base font-semibold text-slate-900">{word.meaning}</span>
              </div>
              {word.meaningEn && <p className="text-xs text-slate-500 italic mt-1">{word.meaningEn}</p>}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <h4 className="text-sm font-semibold text-slate-900">例句</h4>
              {word.examples.map((ex, i) => (
                <div key={i} className="space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-slate-900 leading-relaxed">{ex.en}</p>
                    <button
                      type="button"
                      onClick={() => handlePlay(ex.en)}
                      className="p-1 text-slate-400 hover:text-teal-700 cursor-pointer shrink-0"
                      aria-label="朗读例句（美式女/男声交替）"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600">{ex.zh}</p>
                </div>
              ))}
            </div>

            <PronunciationCoach word={word} speechRate={settings.speechRate} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100">
              <div className="rounded-xl bg-amber-50/55 border border-amber-200/70 p-3 space-y-1">
                <div className="text-xs font-semibold text-amber-900">记忆口诀</div>
                <p className="text-xs text-amber-950/90 leading-relaxed">{word.mnemonic}</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-1">
                <div className="text-xs font-semibold text-slate-900">词根词源</div>
                <p className="text-xs text-slate-700 leading-relaxed">{word.roots}</p>
              </div>
            </div>

            {word.similarWords.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <h4 className="text-sm font-semibold text-slate-900">相似 / 易混词对比</h4>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                  {word.similarWords.map((sw) => (
                    <div key={sw.word} className="px-3.5 py-2.5 flex items-start justify-between gap-2 bg-white">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{sw.word}</span>
                          <span className="font-mono text-slate-400">{sw.phonetic}</span>
                          <span className="text-teal-800">{sw.meaning}</span>
                        </div>
                        <p className="text-xs text-slate-600">{sw.diff}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlay(sw.word)}
                        className="p-1 text-slate-400 hover:text-teal-700 cursor-pointer shrink-0"
                        aria-label={`朗读 ${sw.word}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <AIExampleGenerator
              word={word}
              cachedBundles={progress?.aiExamples ?? []}
              accent={settings.accent}
              speechRate={settings.speechRate}
              isOnline={isOnline}
              onSaveBundle={onSaveAIBundle}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
