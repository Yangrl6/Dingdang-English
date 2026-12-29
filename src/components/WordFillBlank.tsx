import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lightbulb, RefreshCw, Volume2, X } from 'lucide-react';
import { playRetryFeedback, playSuccessFeedback } from '../utils/feedbackSound';

interface WordFillBlankProps {
  word: string;
  phonetic: string;
  meaning: string;
  pos: string;
  audioLoading?: boolean;
  onPlayAudio: () => void;
  onResult: (isCorrect: boolean) => void;
  onSkipToAnswer: () => void;
}

/**
 * Randomly picks ~40% of alphabetic letter indices to hide while keeping
 * short words approachable (always leaving the first letter visible when length <= 5).
 */
function pickBlankIndices(word: string): number[] {
  const letterIndices: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (/[a-zA-Z]/.test(word[i])) {
      letterIndices.push(i);
    }
  }
  const len = letterIndices.length;
  if (len <= 1) return letterIndices;

  const targetCount =
    len <= 3
      ? 1
      : len <= 5
        ? 2
        : len <= 8
          ? 3
          : Math.min(5, Math.ceil(len * 0.42));

  const pool = len <= 5 ? letterIndices.slice(1) : [...letterIndices];
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, Math.min(targetCount, pool.length)).sort((a, b) => a - b);
}

export const WordFillBlank: React.FC<WordFillBlankProps> = ({
  word,
  phonetic,
  meaning,
  pos,
  audioLoading = false,
  onPlayAudio,
  onResult,
  onSkipToAnswer,
}) => {
  const [shuffleKey, setShuffleKey] = useState(0);
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const blankIndices = useMemo(
    () => pickBlankIndices(word),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [word, shuffleKey],
  );

  const blankSet = useMemo(() => new Set(blankIndices), [blankIndices]);

  // Reset state whenever the target word or shuffle changes
  useEffect(() => {
    setInputs({});
    setStatus('playing');
    const timer = window.setTimeout(() => {
      const first = blankIndices[0];
      if (first !== undefined) {
        inputRefs.current[first]?.focus();
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [word, shuffleKey, blankIndices]);

  const handleCharChange = (charIdx: number, raw: string) => {
    if (status !== 'playing') return;
    const ch = raw.replace(/[^a-zA-Z]/g, '').slice(-1);
    setInputs((prev) => ({ ...prev, [charIdx]: ch }));

    if (ch) {
      const posInBlanks = blankIndices.indexOf(charIdx);
      const nextIdx = blankIndices[posInBlanks + 1];
      if (nextIdx !== undefined) {
        inputRefs.current[nextIdx]?.focus();
      }
    }
  };

  const handleKeyDown = (charIdx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Prevent global study keyboard shortcuts (Space, J/K/L, 1-4) from firing while typing
    e.stopPropagation();

    const posInBlanks = blankIndices.indexOf(charIdx);
    if (e.key === 'Backspace' && !inputs[charIdx] && posInBlanks > 0) {
      const prevIdx = blankIndices[posInBlanks - 1];
      inputRefs.current[prevIdx]?.focus();
    } else if (e.key === 'ArrowLeft' && posInBlanks > 0) {
      e.preventDefault();
      inputRefs.current[blankIndices[posInBlanks - 1]]?.focus();
    } else if (e.key === 'ArrowRight' && posInBlanks < blankIndices.length - 1) {
      e.preventDefault();
      inputRefs.current[blankIndices[posInBlanks + 1]]?.focus();
    } else if (e.key === 'Enter' && status === 'playing') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = useCallback(() => {
    if (status !== 'playing') return;
    const allMatch = blankIndices.every(
      (idx) => (inputs[idx] ?? '').toLowerCase() === word[idx].toLowerCase(),
    );

    if (allMatch) {
      setStatus('correct');
      playSuccessFeedback();
      onResult(true);
    } else {
      setStatus('wrong');
      playRetryFeedback();
      onResult(false);
    }
  }, [status, blankIndices, inputs, word, onResult]);

  const handleHintOne = () => {
    if (status !== 'playing') return;
    const firstEmptyOrWrong = blankIndices.find(
      (idx) => (inputs[idx] ?? '').toLowerCase() !== word[idx].toLowerCase(),
    );
    if (firstEmptyOrWrong === undefined) return;
    setInputs((prev) => ({ ...prev, [firstEmptyOrWrong]: word[firstEmptyOrWrong] }));
    const nextPos = blankIndices.indexOf(firstEmptyOrWrong) + 1;
    const nextIdx = blankIndices[nextPos];
    if (nextIdx !== undefined) {
      inputRefs.current[nextIdx]?.focus();
    }
  };

  const handleReshuffle = () => {
    setShuffleKey((k) => k + 1);
  };

  const filledCount = blankIndices.filter((idx) => Boolean(inputs[idx])).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
          <span className="font-mono">US {phonetic}</span>
          <button
            type="button"
            onClick={onPlayAudio}
            disabled={audioLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 hover:bg-teal-100 font-medium transition-colors cursor-pointer disabled:opacity-60"
            title="点第一次美式女声，第二次美式男声"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{audioLoading ? '加载中' : '听音提示'}</span>
          </button>
        </div>

        {status === 'playing' && (
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={handleHintOne}
              className="inline-flex items-center gap-1 text-amber-700 hover:text-amber-800 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>提示一字母</span>
            </button>
            <button
              type="button"
              onClick={handleReshuffle}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>换一组挖空</span>
            </button>
          </div>
        )}
      </div>

      {/* Meaning clue so user knows what word to spell */}
      <div className="text-sm text-slate-700">
        <span className="font-mono text-xs font-semibold text-teal-700 mr-1.5">{pos}</span>
        <span>{meaning}</span>
      </div>

      {/* Interactive letter slots */}
      <div className="flex flex-wrap items-end gap-y-3 gap-x-1.5 pt-1" role="group" aria-label="补全缺失的字母">
        {word.split('').map((ch, idx) => {
          const isBlank = blankSet.has(idx);
          if (!isBlank) {
            return (
              <span
                key={`${word}-${idx}`}
                className="font-display font-bold text-slate-900 select-none pb-1.5 leading-none"
                style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)' }}
              >
                {ch}
              </span>
            );
          }

          const userVal = inputs[idx] ?? '';
          const isRightLetter = userVal.toLowerCase() === ch.toLowerCase();

          let slotStyle =
            'border-slate-300 bg-slate-50 text-slate-900 focus:border-teal-700 focus:bg-white';
          if (status === 'correct') {
            slotStyle = 'border-teal-600 bg-teal-50 text-teal-800';
          } else if (status === 'wrong') {
            slotStyle = isRightLetter
              ? 'border-teal-500 bg-teal-50/70 text-teal-800'
              : 'border-rose-500 bg-rose-50 text-rose-700';
          }

          return (
            <input
              key={`${word}-${shuffleKey}-${idx}`}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="text"
              maxLength={1}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={status !== 'playing'}
              value={userVal}
              onChange={(e) => handleCharChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              aria-label={`第 ${idx + 1} 个字母`}
              className={`w-9 h-12 sm:w-10 sm:h-14 text-center font-display font-bold text-2xl sm:text-3xl rounded-lg border-b-2 border-x border-t outline-none transition-colors ${slotStyle}`}
            />
          );
        })}
      </div>

      {/* Action Row while playing */}
      {status === 'playing' && (
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={filledCount === 0}
            className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            提交答案（{filledCount}/{blankIndices.length}）
          </button>
          <button
            type="button"
            onClick={() => {
              setStatus('wrong');
              playRetryFeedback();
              onSkipToAnswer();
            }}
            className="text-xs text-slate-500 hover:text-slate-800 underline underline-offset-4 cursor-pointer"
          >
            直接看正确答案
          </button>
        </div>
      )}

      {/* Result Banner */}
      {status === 'correct' && (
        <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 flex items-center gap-2.5 text-sm text-teal-900 animate-soft-pop">
          <Check className="w-5 h-5 text-teal-700 shrink-0" />
          <span>
            <strong className="font-semibold">真棒！</strong>
            拼写完全正确：<span className="font-display font-bold ml-1">{word}</span>
          </span>
        </div>
      )}

      {status === 'wrong' && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 space-y-1.5 text-sm text-rose-900 animate-soft-pop">
          <div className="flex items-center gap-2 font-semibold">
            <X className="w-4 h-4 text-rose-600 shrink-0" />
            <span>再接再厉！对照下面正确答案记牢拼写</span>
          </div>
          <div className="flex flex-wrap items-center gap-1 pl-6 text-base font-display font-bold">
            <span className="text-xs font-sans font-normal text-rose-800 mr-1">正确答案：</span>
            {word.split('').map((ch, idx) => (
              <span
                key={idx}
                className={blankSet.has(idx) ? 'text-teal-800 underline decoration-teal-500 decoration-2 underline-offset-4' : 'text-slate-900'}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
