import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play, Square, Volume2, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';
import { WordEntry } from '../types/vocab';
import { playAmericanSpeech } from '../utils/speech';
import { playRetryFeedback, playSuccessFeedback } from '../utils/feedbackSound';

interface PronunciationCoachProps {
  word: WordEntry;
  speechRate?: number;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function normalizeForCompare(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const PronunciationCoach: React.FC<PronunciationCoachProps> = ({ word, speechRate = 1.0 }) => {
  const [practiceTarget, setPracticeTarget] = useState<'word' | 'sentence'>('word');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [matchResult, setMatchResult] = useState<'pass' | 'retry' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recordedAudioRef = useRef<HTMLAudioElement | null>(null);

  const targetSentence = word.examples[0]?.en ?? word.word;
  const activeText = practiceTarget === 'word' ? word.word : targetSentence;
  const speechSupported = Boolean(getSpeechRecognitionCtor());

  // Clean up object URLs and active microphones on unmount or word change
  useEffect(() => {
    setTranscript('');
    setMatchResult(null);
    setErrorMsg(null);
    setPracticeTarget('word');
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleSpeechCheck = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('当前浏览器不支持语音识别打分，可使用右侧「录音对比跟读」回听自己的发音。');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setErrorMsg(null);
    setTranscript('');
    setMatchResult(null);

    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    recognitionRef.current = rec;

    rec.onresult = (ev) => {
      const results = ev.results?.[0];
      const candidates: string[] = [];
      if (results) {
        for (let i = 0; i < results.length; i += 1) {
          if (results[i]?.transcript) candidates.push(results[i].transcript);
        }
      }
      const bestRaw = candidates[0] ?? '';
      setTranscript(bestRaw);

      const expectedTokens = normalizeForCompare(activeText).split(' ').filter(Boolean);
      const passed = candidates.some((cand) => {
        const spokenTokens = normalizeForCompare(cand).split(' ').filter(Boolean);
        if (practiceTarget === 'word') {
          return spokenTokens.includes(normalizeForCompare(word.word));
        }
        const hitCount = expectedTokens.filter((tok) => spokenTokens.includes(tok)).length;
        return expectedTokens.length > 0 && hitCount / expectedTokens.length >= 0.7;
      });

      if (passed) {
        setMatchResult('pass');
        void playSuccessFeedback();
      } else {
        setMatchResult('retry');
        void playRetryFeedback();
      }
    };

    rec.onerror = (ev) => {
      setListening(false);
      if (ev.error === 'not-allowed') {
        setErrorMsg('未获得麦克风权限，请在浏览器地址栏允许麦克风访问后再试。');
      } else if (ev.error === 'no-speech') {
        setErrorMsg('没有检测到声音，请靠近麦克风清晰朗读一次。');
      } else {
        setErrorMsg(`语音识别中断（${ev.error}），可改用「录音对比跟读」。`);
      }
    };

    rec.onend = () => {
      setListening(false);
    };

    try {
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setErrorMsg('无法启动语音识别，请刷新或改用录音对比。');
    }
  };

  const handleToggleRecord = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('当前浏览器不支持本地录音功能。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
      };

      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg('无法访问麦克风，请允许麦克风权限后再试录音对比。');
      setRecording(false);
    }
  };

  const handlePlayRecording = () => {
    if (!recordedUrl) return;
    if (recordedAudioRef.current) {
      recordedAudioRef.current.pause();
    }
    const audio = new Audio(recordedUrl);
    recordedAudioRef.current = audio;
    void audio.play();
  };

  return (
    <div className="rounded-xl bg-teal-50/45 border border-teal-200/80 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-teal-700 shrink-0" />
          <h4 className="text-xs font-bold text-slate-900">口语跟读与发音对比</h4>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-md bg-white border border-slate-200/80 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setPracticeTarget('word');
              setTranscript('');
              setMatchResult(null);
            }}
            className={`px-2.5 py-1 rounded cursor-pointer ${
              practiceTarget === 'word' ? 'bg-teal-700 text-white font-semibold' : 'text-slate-600'
            }`}
          >
            跟读单词
          </button>
          <button
            type="button"
            onClick={() => {
              setPracticeTarget('sentence');
              setTranscript('');
              setMatchResult(null);
            }}
            className={`px-2.5 py-1 rounded cursor-pointer ${
              practiceTarget === 'sentence' ? 'bg-teal-700 text-white font-semibold' : 'text-slate-600'
            }`}
          >
            跟读例句
          </button>
        </div>
      </div>

      {/* Target text & spoken tip */}
      <div className="rounded-lg bg-white border border-slate-200/75 px-3.5 py-2.5 space-y-1">
        <div className="text-sm font-semibold text-slate-900 leading-relaxed">{activeText}</div>
        <div className="text-[11px] font-mono text-slate-500">
          US {word.phoneticUS} · UK {word.phoneticUK}
        </div>
        {word.spokenTip && <p className="text-xs text-teal-900 pt-1 leading-relaxed">{word.spokenTip}</p>}
      </div>

      {/* Spoken collocations (Longman-style) */}
      {word.collocations && word.collocations.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          <span className="font-medium text-slate-700">高频口语搭配：</span>
          {word.collocations.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => void playAmericanSpeech(col, { rate: speechRate })}
              className="text-teal-800 hover:underline underline-offset-4 cursor-pointer"
            >
              {col}
            </button>
          ))}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void playAmericanSpeech(activeText, { rate: 0.75, gender: 'female' })}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-700 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>慢速女声</span>
        </button>

        <button
          type="button"
          onClick={() => void playAmericanSpeech(activeText, { rate: speechRate, gender: 'male' })}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-700 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>标准男声</span>
        </button>

        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleSpeechCheck}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              listening
                ? 'bg-rose-700 text-white hover:bg-rose-800'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{listening ? '停止检测' : '开口跟读检测'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleToggleRecord()}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
            recording
              ? 'border-rose-700 bg-rose-50 text-rose-800'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          {recording ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
          <span>{recording ? '结束录音' : '录音对比'}</span>
        </button>

        {recordedUrl && !recording && (
          <button
            type="button"
            onClick={handlePlayRecording}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>听我的发音</span>
          </button>
        )}
      </div>

      {/* Recognition Result */}
      {matchResult && (
        <div
          className={`rounded-lg px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border ${
            matchResult === 'pass'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-1.5">
            {matchResult === 'pass' ? (
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <span>
              {matchResult === 'pass' ? '真棒！发音清晰准确。' : '再接再厉！再听一遍慢速女声跟读试试。'}
              {transcript && <span className="ml-2 font-mono text-slate-600">识别结果：“{transcript}”</span>}
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleSpeechCheck}
            className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>再读一次</span>
          </button>
        </div>
      )}

      {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}
    </div>
  );
};
