import { AccentType } from '../types/vocab';

export type VoiceGender = 'female' | 'male';

export interface SpeakResult {
  ok: boolean;
  gender: VoiceGender;
  cached?: boolean;
  fallback?: boolean;
  reason?: string;
}

const DB_NAME = 'tuciji_tts_cache_v1';
const STORE_NAME = 'audio_clips';
const DB_VERSION = 1;

// Tracks next alternating voice per normalized text: 1st click = female, 2nd click = male
const nextGenderByText = new Map<string, VoiceGender>();
const inMemoryAudioUrls = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activeRequestId = 0;

function normalizeKey(text: string): string {
  return text.trim().toLowerCase();
}

function openCacheDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedBlob(key: string): Promise<Blob | null> {
  const db = await openCacheDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putCachedBlob(key: string, blob: Blob): Promise<void> {
  const db = await openCacheDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getTTSCacheCount(): Promise<number> {
  const db = await openCacheDB();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.count();
      req.onsuccess = () => resolve(Number(req.result) || 0);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export function getNextVoiceGender(text: string): VoiceGender {
  const key = normalizeKey(text);
  return nextGenderByText.get(key) ?? 'female';
}

export function stopSpeaking(): void {
  activeRequestId += 1;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }
}

export function isSpeechSupported(): boolean {
  return typeof Audio !== 'undefined';
}

function playBlobUrl(url: string, rate: number, requestId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (requestId !== activeRequestId) {
      resolve();
      return;
    }
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.6, Math.min(1.5, rate));
    activeAudio = audio;

    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      reject(new Error('音频播放失败'));
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        if (activeAudio === audio) activeAudio = null;
        reject(err);
      });
    }
  });
}

function fallbackLocalSpeech(text: string, gender: VoiceGender, rate: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = Math.max(0.6, Math.min(1.5, rate));
    utterance.pitch = gender === 'female' ? 1.06 : 0.88;

    const voices = window.speechSynthesis.getVoices();
    const usVoices = voices.filter((v) => v.lang.toLowerCase() === 'en-us');
    if (usVoices.length > 0) {
      const targetRegex =
        gender === 'female'
          ? /(samantha|ava|allison|zira|aria|jenny|female|natural|google us english)/i
          : /(alex|daniel|david|guy|christopher|matthew|male|fred|aaron)/i;
      utterance.voice = usVoices.find((v) => targetRegex.test(v.name)) ?? usVoices[0];
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export interface PlaySpeechOptions {
  rate?: number;
  /** If omitted, automatically alternates: 1st click = female, 2nd click = male */
  gender?: VoiceGender;
  onStart?: (gender: VoiceGender) => void;
  onLoading?: (loading: boolean, gender: VoiceGender) => void;
}

/**
 * Plays studio-quality General American English pronunciation (female: Kore, male: Charon).
 * By default alternates per text: 1st click plays American female, 2nd click plays American male.
 * Audio clips are cached in IndexedDB for instant replay and offline recitation.
 */
export async function playAmericanSpeech(
  text: string,
  options: PlaySpeechOptions = {},
): Promise<SpeakResult> {
  const cleaned = text.trim();
  if (!cleaned) return { ok: false, gender: 'female', reason: '朗读内容为空' };

  const norm = normalizeKey(cleaned);
  const chosenGender: VoiceGender = options.gender ?? nextGenderByText.get(norm) ?? 'female';

  // Flip next gender immediately so rapid clicks alternate deterministically: female -> male -> female
  if (!options.gender) {
    nextGenderByText.set(norm, chosenGender === 'female' ? 'male' : 'female');
  } else {
    nextGenderByText.set(norm, chosenGender === 'female' ? 'male' : 'female');
  }

  stopSpeaking();
  const requestId = activeRequestId;
  const cacheKey = `${chosenGender}:${norm}`;
  const rate = options.rate ?? 1.0;

  try {
    // 1. Check in-memory Object URL cache
    const memUrl = inMemoryAudioUrls.get(cacheKey);
    if (memUrl) {
      options.onStart?.(chosenGender);
      await playBlobUrl(memUrl, rate, requestId);
      return { ok: true, gender: chosenGender, cached: true };
    }

    // 2. Check IndexedDB offline cache
    const cachedBlob = await getCachedBlob(cacheKey);
    if (cachedBlob && requestId === activeRequestId) {
      const objUrl = URL.createObjectURL(cachedBlob);
      inMemoryAudioUrls.set(cacheKey, objUrl);
      options.onStart?.(chosenGender);
      await playBlobUrl(objUrl, rate, requestId);
      return { ok: true, gender: chosenGender, cached: true };
    }

    // 3. Offline without cached clip -> honest local fallback
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const fellBack = fallbackLocalSpeech(cleaned, chosenGender, rate);
      return {
        ok: fellBack,
        gender: chosenGender,
        fallback: true,
        reason: fellBack
          ? '离线未缓存该词录音，已临时使用本地语音'
          : '当前离线且未缓存该词发音',
      };
    }

    // 4. Fetch studio American English WAV from server-side Gemini TTS endpoint
    options.onLoading?.(true, chosenGender);
    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleaned, gender: chosenGender }),
    });

    if (requestId !== activeRequestId) {
      options.onLoading?.(false, chosenGender);
      return { ok: true, gender: chosenGender };
    }

    if (!resp.ok) {
      options.onLoading?.(false, chosenGender);
      let errMsg = '美式标准发音加载失败';
      try {
        const data = await resp.json();
        if (data?.error) errMsg = data.error;
      } catch {
        // Keep generic message
      }
      return { ok: false, gender: chosenGender, reason: errMsg };
    }

    const wavBlob = await resp.blob();
    if (wavBlob.size === 0) {
      options.onLoading?.(false, chosenGender);
      return { ok: false, gender: chosenGender, reason: '返回音频为空' };
    }

    // Save into IndexedDB & in-memory cache for offline replay
    void putCachedBlob(cacheKey, wavBlob);
    const objUrl = URL.createObjectURL(wavBlob);
    inMemoryAudioUrls.set(cacheKey, objUrl);

    options.onLoading?.(false, chosenGender);
    options.onStart?.(chosenGender);
    await playBlobUrl(objUrl, rate, requestId);
    return { ok: true, gender: chosenGender, cached: false };
  } catch (err) {
    options.onLoading?.(false, chosenGender);
    const msg = err instanceof Error ? err.message : '音频播放失败';
    return { ok: false, gender: chosenGender, reason: msg };
  }
}

/**
 * Compatibility helper used across views so every speaker button uses
 * standard American English alternating female -> male voices.
 */
export function speakText(
  text: string,
  _accent: AccentType = 'en-US',
  rate = 1.0,
  onResult?: (res: SpeakResult) => void,
): void {
  void playAmericanSpeech(text, { rate }).then((res) => {
    onResult?.(res);
  });
}
