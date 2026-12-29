import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// In-memory LRU-like cache for generated American English WAV audio clips
const MAX_TTS_CACHE_ITEMS = 300;
const ttsCache = new Map<string, Buffer>();

const app = express();
app.use(express.json({ limit: '1mb' }));

interface ExampleRequestBody {
  word?: string;
  meaning?: string;
  pos?: string;
  scenario?: string;
  level?: string;
  customContext?: string;
}

interface TtsRequestBody {
  text?: string;
  gender?: 'female' | 'male';
  lang?: 'en-US' | 'zh-CN';
}

interface DictionaryLookupBody {
  word?: string;
  preferredCategory?: string;
  dictionary?: 'auto' | 'oxford' | 'longman';
}

interface RawDictDefinition {
  pos: string;
  definition: string;
  example?: string;
}

interface ParsedDictionaryResult {
  source: 'oxford' | 'longman' | 'freedictionary';
  sourceLabel: string;
  word: string;
  phoneticUS: string;
  phoneticUK: string;
  pos: string;
  meaningEn: string;
  etymology: string;
  synonyms: string[];
  definitions: RawDictDefinition[];
}

const VALID_CATEGORIES = ['小学', '初中', '高中', '大学', '托福', '雅思'] as const;
const MAX_DICT_CACHE_ITEMS = 500;
const dictCache = new Map<string, { timestamp: number; payload: unknown }>();
const DICT_CACHE_TTL_MS = 1000 * 60 * 60 * 24;

function hasOxfordConfig(): boolean {
  return Boolean(process.env.OXFORD_APP_ID?.trim() && process.env.OXFORD_APP_KEY?.trim());
}

function getOxfordBaseUrl(): string {
  return (process.env.OXFORD_API_BASE?.trim() || 'https://od-api-sandbox.oxforddictionaries.com/api/v2').replace(/\/+$/, '');
}

function hasLongmanConfig(): boolean {
  return Boolean(process.env.LONGMAN_API_BASE?.trim() && process.env.LONGMAN_API_KEY?.trim());
}

function getLongmanBaseUrl(): string {
  return process.env.LONGMAN_API_BASE!.trim().replace(/\/+$/, '');
}

function normalizePos(raw: string): string {
  const s = raw.toLowerCase();
  if (s.includes('verb')) return 'v.';
  if (s.includes('noun')) return 'n.';
  if (s.includes('adj')) return 'adj.';
  if (s.includes('adv')) return 'adv.';
  if (s.includes('prep')) return 'prep.';
  if (s.includes('conj')) return 'conj.';
  if (s.includes('pron')) return 'pron.';
  if (s.includes('interj')) return 'int.';
  return raw ? `${raw.slice(0, 4).toLowerCase()}.` : 'n.';
}

function wrapPhonetic(p?: string): string {
  if (!p) return '';
  const clean = p.trim().replace(/^\/+|\/+$/g, '');
  return clean ? `/${clean}/` : '';
}

async function fetchFromOxfordAPI(word: string): Promise<ParsedDictionaryResult> {
  const appId = process.env.OXFORD_APP_ID!.trim();
  const appKey = process.env.OXFORD_APP_KEY!.trim();
  const url = `${getOxfordBaseUrl()}/entries/en-us/${encodeURIComponent(word.toLowerCase())}`;

  const resp = await fetch(url, {
    headers: {
      app_id: appId,
      app_key: appKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (resp.status === 404) {
    const err = new Error('NOT_FOUND');
    throw err;
  }
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Oxford API HTTP ${resp.status}: ${text.slice(0, 180)}`);
  }

  const data = (await resp.json()) as {
    results?: Array<{
      word?: string;
      lexicalEntries?: Array<{
        lexicalCategory?: { text?: string };
        entries?: Array<{
          etymologies?: string[];
          pronunciations?: Array<{ phoneticSpelling?: string; dialects?: string[] }>;
          senses?: Array<{
            definitions?: string[];
            shortDefinitions?: string[];
            examples?: Array<{ text?: string }>;
            synonyms?: Array<{ text?: string }>;
          }>;
        }>;
      }>;
    }>;
  };

  const result = data.results?.[0];
  if (!result?.lexicalEntries?.length) {
    throw new Error('NOT_FOUND');
  }

  let phoneticUS = '';
  let phoneticUK = '';
  let etymology = '';
  const posSet = new Set<string>();
  const definitions: RawDictDefinition[] = [];
  const synonymsSet = new Set<string>();

  for (const le of result.lexicalEntries) {
    const pos = normalizePos(le.lexicalCategory?.text ?? '');
    if (pos) posSet.add(pos);

    for (const entry of le.entries ?? []) {
      if (!etymology && entry.etymologies?.[0]) {
        etymology = entry.etymologies[0];
      }
      for (const p of entry.pronunciations ?? []) {
        if (!p.phoneticSpelling) continue;
        const wrapped = wrapPhonetic(p.phoneticSpelling);
        if (p.dialects?.some((d) => d.toLowerCase().includes('american'))) {
          if (!phoneticUS) phoneticUS = wrapped;
        } else if (!phoneticUK) {
          phoneticUK = wrapped;
        }
      }
      for (const sense of entry.senses ?? []) {
        const def = sense.definitions?.[0] ?? sense.shortDefinitions?.[0];
        if (def && definitions.length < 6) {
          definitions.push({
            pos,
            definition: def,
            example: sense.examples?.[0]?.text,
          });
        }
        for (const syn of sense.synonyms ?? []) {
          if (syn.text && synonymsSet.size < 6) synonymsSet.add(syn.text);
        }
      }
    }
  }

  if (!phoneticUK) phoneticUK = phoneticUS;
  if (!phoneticUS) phoneticUS = phoneticUK;

  return {
    source: 'oxford',
    sourceLabel: '牛津官方词典 API（Oxford Dictionaries v2）',
    word: result.word || word,
    phoneticUS,
    phoneticUK,
    pos: Array.from(posSet).slice(0, 2).join(' / ') || 'n.',
    meaningEn: definitions[0]?.definition ?? '',
    etymology,
    synonyms: Array.from(synonymsSet),
    definitions,
  };
}

async function fetchFromLongmanAPI(word: string): Promise<ParsedDictionaryResult> {
  const apiKey = process.env.LONGMAN_API_KEY!.trim();
  const baseUrl = getLongmanBaseUrl();
  const sep = baseUrl.includes('?') ? '&' : '?';
  const url = `${baseUrl}/entries?headword=${encodeURIComponent(word.toLowerCase())}${sep}apikey=${encodeURIComponent(apiKey)}`;

  const resp = await fetch(url, {
    headers: { Accept: 'application/json', 'x-api-key': apiKey },
    signal: AbortSignal.timeout(10000),
  });

  if (resp.status === 404) throw new Error('NOT_FOUND');
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Longman API HTTP ${resp.status}: ${text.slice(0, 180)}`);
  }

  const data = (await resp.json()) as {
    results?: Array<{
      headword?: string;
      part_of_speech?: string;
      pronunciations?: Array<{ ipa?: string }>;
      senses?: Array<{
        definition?: string[];
        examples?: Array<{ text?: string }>;
      }>;
    }>;
  };

  const first = data.results?.[0];
  if (!first) throw new Error('NOT_FOUND');

  const definitions: RawDictDefinition[] = [];
  const pos = normalizePos(first.part_of_speech ?? '');
  for (const s of first.senses ?? []) {
    if (s.definition?.[0] && definitions.length < 6) {
      definitions.push({
        pos,
        definition: s.definition[0],
        example: s.examples?.[0]?.text,
      });
    }
  }
  const ipa = wrapPhonetic(first.pronunciations?.[0]?.ipa);

  return {
    source: 'longman',
    sourceLabel: '朗文官方辞典 API（Longman LDOCE）',
    word: first.headword || word,
    phoneticUS: ipa,
    phoneticUK: ipa,
    pos,
    meaningEn: definitions[0]?.definition ?? '',
    etymology: '',
    synonyms: [],
    definitions,
  };
}

async function fetchFromFreeDictionaryAPI(word: string): Promise<ParsedDictionaryResult> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });

  if (resp.status === 404) {
    throw new Error('NOT_FOUND');
  }
  if (!resp.ok) {
    throw new Error(`Free Dictionary API HTTP ${resp.status}`);
  }

  const data = (await resp.json()) as Array<{
    word?: string;
    phonetic?: string;
    phonetics?: Array<{ text?: string; audio?: string }>;
    origin?: string;
    meanings?: Array<{
      partOfSpeech?: string;
      definitions?: Array<{
        definition?: string;
        example?: string;
        synonyms?: string[];
      }>;
      synonyms?: string[];
    }>;
  }>;

  const first = data?.[0];
  if (!first?.meanings?.length) {
    throw new Error('NOT_FOUND');
  }

  let phoneticUS = '';
  let phoneticUK = '';
  for (const ph of first.phonetics ?? []) {
    if (!ph.text) continue;
    const audioLower = (ph.audio ?? '').toLowerCase();
    if (audioLower.includes('-us')) {
      phoneticUS = wrapPhonetic(ph.text);
    } else if (audioLower.includes('-uk')) {
      phoneticUK = wrapPhonetic(ph.text);
    } else if (!phoneticUS) {
      phoneticUS = wrapPhonetic(ph.text);
    }
  }
  if (!phoneticUS && first.phonetic) phoneticUS = wrapPhonetic(first.phonetic);
  if (!phoneticUK) phoneticUK = phoneticUS;
  if (!phoneticUS) phoneticUS = phoneticUK;

  const posSet = new Set<string>();
  const definitions: RawDictDefinition[] = [];
  const synonymsSet = new Set<string>();

  for (const m of first.meanings) {
    const pos = normalizePos(m.partOfSpeech ?? '');
    if (pos) posSet.add(pos);
    for (const s of m.synonyms ?? []) {
      if (s && synonymsSet.size < 6) synonymsSet.add(s);
    }
    for (const d of m.definitions ?? []) {
      if (d.definition && definitions.length < 6) {
        definitions.push({ pos, definition: d.definition, example: d.example });
      }
      for (const s of d.synonyms ?? []) {
        if (s && synonymsSet.size < 6) synonymsSet.add(s);
      }
    }
  }

  return {
    source: 'freedictionary',
    sourceLabel: '在线英文字典（Free Dictionary API）',
    word: first.word || word,
    phoneticUS,
    phoneticUK,
    pos: Array.from(posSet).slice(0, 2).join(' / ') || 'n.',
    meaningEn: definitions[0]?.definition ?? '',
    etymology: first.origin ?? '',
    synonyms: Array.from(synonymsSet),
    definitions,
  };
}

const SCENE_KEYS = [
  'compass',
  'horizon',
  'desk',
  'lightbulb',
  'mountain',
  'sprout',
  'anchor',
  'puzzle',
  'hourglass',
  'magnifier',
  'wave',
  'feather',
  'grid',
  'shield',
  'spark',
  'origami',
  'journey',
  'protect',
  'patient',
  'honest',
  'bloom',
];

function pickSceneKey(word: string): string {
  const hash = word.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return SCENE_KEYS[hash % SCENE_KEYS.length];
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    oxfordConfigured: hasOxfordConfig(),
    longmanConfigured: hasLongmanConfig(),
  });
});

app.get('/api/dictionary/status', (_req: Request, res: Response) => {
  const oxfordConfigured = hasOxfordConfig();
  const longmanConfigured = hasLongmanConfig();
  res.json({
    oxfordConfigured,
    longmanConfigured,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    provider: oxfordConfigured ? 'oxford' : longmanConfigured ? 'longman' : 'freedictionary',
    label: oxfordConfigured && longmanConfigured
      ? '已直连牛津 + 朗文双官方辞典 API'
      : oxfordConfigured
        ? '已直连牛津官方词典 API（Oxford v2）；朗文支持口语精析'
        : longmanConfigured
          ? '已直连朗文官方辞典 API（LDOCE）；牛津支持双语精析'
          : '免密钥直连公开英文字典（Free Dictionary API）+ 牛津/朗文双风格口语精析',
  });
});

app.post('/api/dictionary/lookup', async (req: Request<unknown, unknown, DictionaryLookupBody>, res: Response) => {
  try {
    const rawWord = (req.body?.word ?? '').trim();
    const preferredCategory = (req.body?.preferredCategory ?? '').trim();
    const requestedDict: 'auto' | 'oxford' | 'longman' =
      req.body?.dictionary === 'oxford' || req.body?.dictionary === 'longman' ? req.body.dictionary : 'auto';

    if (!rawWord) {
      res.status(400).json({ error: '请输入需要查询的英文单词。' });
      return;
    }
    if (!/^[a-zA-Z][a-zA-Z\s'-]{0,46}$/.test(rawWord)) {
      res.status(400).json({ error: '请输入合法的英文单词或短语（仅支持字母、连字符和空格）。' });
      return;
    }

    const normalized = rawWord.toLowerCase();
    const oxfordActive = hasOxfordConfig();
    const longmanActive = hasLongmanConfig();
    const useLongmanAPI = (requestedDict === 'longman' || requestedDict === 'auto') && longmanActive && !(requestedDict === 'auto' && oxfordActive);
    const useOxfordAPI = (requestedDict === 'oxford' || requestedDict === 'auto') && oxfordActive && !useLongmanAPI;
    const modeTag = useLongmanAPI ? 'lm' : useOxfordAPI ? 'ox' : requestedDict === 'longman' ? 'fd-lm' : 'fd-ox';
    const cacheKey = `${modeTag}:${normalized}`;
    const cached = dictCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < DICT_CACHE_TTL_MS) {
      res.json(cached.payload);
      return;
    }

    let dictResult: ParsedDictionaryResult;
    try {
      dictResult = useLongmanAPI
        ? await fetchFromLongmanAPI(normalized)
        : useOxfordAPI
          ? await fetchFromOxfordAPI(normalized)
          : await fetchFromFreeDictionaryAPI(normalized);
      if (!useLongmanAPI && !useOxfordAPI && requestedDict === 'longman') {
        dictResult.sourceLabel = '在线英文字典（Free Dictionary API）· 朗文风格口语精析';
      }
    } catch (dictErr: unknown) {
      const msg = dictErr instanceof Error ? dictErr.message : '未知错误';
      if (msg === 'NOT_FOUND') {
        res.status(404).json({ error: `未在词典中查到单词 “${rawWord}”，请检查拼写后重试。` });
        return;
      }
      console.error('[Dictionary lookup upstream error]', dictErr);
      res.status(502).json({ error: `在线词典服务暂时不可达：${msg}` });
      return;
    }

    let meaning = dictResult.meaningEn;
    let category: (typeof VALID_CATEGORIES)[number] =
      VALID_CATEGORIES.includes(preferredCategory as (typeof VALID_CATEGORIES)[number])
        ? (preferredCategory as (typeof VALID_CATEGORIES)[number])
        : '大学';
    let visualHint = `结合「${dictResult.word}」的核心词义想象一个生动的日常画面。`;
    let mnemonic = dictResult.etymology ? `词源线索：${dictResult.etymology}` : '结合词根与例句语境记忆。';
    let roots = dictResult.etymology || '可在例句与词族对比中逐步巩固该词用法。';
    let similarWords: Array<{ word: string; phonetic: string; meaning: string; diff: string }> = dictResult.synonyms
      .slice(0, 2)
      .map((s) => ({
        word: s,
        phonetic: '',
        meaning: '近义参考',
        diff: `与 ${dictResult.word} 语义接近，建议结合例句体会语境差异。`,
      }));
    let examples: Array<{ en: string; zh: string; highlight?: string; source?: 'curated' | 'ai' }> = dictResult.definitions
      .filter((d) => d.example)
      .slice(0, 2)
      .map((d) => ({
        en: d.example!,
        zh: '（来自在线权威词典原句）',
        highlight: dictResult.word,
        source: 'curated',
      }));
    let spokenTip = `放慢到 0.75x 跟读 ${dictResult.word}，重点听清主重音音节位置与尾音收束。`;
    let collocations: string[] = [];

    if (process.env.GEMINI_API_KEY) {
      try {
        const defSummary = dictResult.definitions
          .slice(0, 4)
          .map((d, idx) => `${idx + 1}. [${d.pos}] ${d.definition}${d.example ? ` (e.g. ${d.example})` : ''}`)
          .join('\n');

        const isLongmanFocus = requestedDict === 'longman' || dictResult.source === 'longman';
        const enrichPrompt = [
          isLongmanFocus
            ? `你正在为「叮当英语」整理朗文辞典（LDOCE）风格的口语实用词条精析，请严格依据以下真实词典释义（不要篡改词义）：`
            : `你正在为「叮当英语」词典卡片整理牛津风格权威词条中文精析，请严格依据以下真实词典释义（不要篡改词义）：`,
          `单词：${dictResult.word}`,
          `美式音标参考：${dictResult.phoneticUS || '未提供'}`,
          `词性：${dictResult.pos}`,
          `词典原义：\n${defSummary}`,
          dictResult.etymology ? `词源：${dictResult.etymology}` : '',
          dictResult.synonyms.length ? `近义词：${dictResult.synonyms.join(', ')}` : '',
          `请输出：简明准确的中文释义、最适合的分级（小学/初中/高中/大学/托福/雅思之一）、一句有画面感的视觉提示、一条简短助记口诀、词根词源中文说明、2个近义/易混词对比、2条适合朗读跟读的地道口语/日常双语例句、1条美式口语发音技巧 spokenTip（指明重音音节划分如 e·PI·pha·ny 及易错音/弱读/连读提醒），以及3条最常见的口语高频搭配 collocations。`,
        ]
          .filter(Boolean)
          .join('\n');

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: '你是专业双语辞书与美式口语发音教练，请严格遵循 JSON schema 输出简洁准确的内容。',
          input: enrichPrompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                meaning: { type: 'string', description: 'Concise accurate Chinese meaning.' },
                category: { type: 'string', enum: ['小学', '初中', '高中', '大学', '托福', '雅思'] },
                visualHint: { type: 'string', description: 'Vivid 1-sentence mental image cue in Chinese.' },
                mnemonic: { type: 'string', description: 'Short helpful mnemonic in Chinese.' },
                roots: { type: 'string', description: 'Short etymology or root note in Chinese.' },
                spokenTip: { type: 'string', description: 'Concise American pronunciation coaching tip with syllable stress breakdown.' },
                collocations: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Up to 3 frequent spoken collocations like "reach a consensus".',
                },
                similarWords: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      word: { type: 'string' },
                      phonetic: { type: 'string' },
                      meaning: { type: 'string' },
                      diff: { type: 'string' },
                    },
                    required: ['word', 'phonetic', 'meaning', 'diff'],
                  },
                },
                examples: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      en: { type: 'string' },
                      zh: { type: 'string' },
                      highlight: { type: 'string' },
                    },
                    required: ['en', 'zh', 'highlight'],
                  },
                },
              },
              required: ['meaning', 'category', 'visualHint', 'mnemonic', 'roots', 'spokenTip', 'collocations', 'similarWords', 'examples'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson) as {
            meaning?: string;
            category?: string;
            visualHint?: string;
            mnemonic?: string;
            roots?: string;
            spokenTip?: string;
            collocations?: string[];
            similarWords?: Array<{ word: string; phonetic: string; meaning: string; diff: string }>;
            examples?: Array<{ en: string; zh: string; highlight?: string }>;
          };
          if (parsed.meaning) meaning = parsed.meaning;
          if (parsed.category && VALID_CATEGORIES.includes(parsed.category as (typeof VALID_CATEGORIES)[number])) {
            category = VALID_CATEGORIES.includes(preferredCategory as (typeof VALID_CATEGORIES)[number])
              ? (preferredCategory as (typeof VALID_CATEGORIES)[number])
              : (parsed.category as (typeof VALID_CATEGORIES)[number]);
          }
          if (parsed.visualHint) visualHint = parsed.visualHint;
          if (parsed.mnemonic) mnemonic = parsed.mnemonic;
          if (parsed.roots) roots = parsed.roots;
          if (parsed.spokenTip) spokenTip = parsed.spokenTip;
          if (Array.isArray(parsed.collocations)) {
            collocations = parsed.collocations.slice(0, 4);
          }
          if (Array.isArray(parsed.similarWords) && parsed.similarWords.length > 0) {
            similarWords = parsed.similarWords.slice(0, 3);
          }
          if (Array.isArray(parsed.examples) && parsed.examples.length > 0) {
            examples = parsed.examples.slice(0, 2).map((ex) => ({ ...ex, source: 'ai' as const }));
          }
        }
      } catch (enrichErr) {
        console.error('[Dictionary AI enrichment warning]', enrichErr);
        // Keep authentic English dictionary entry even if AI enrichment fails transiently
      }
    }

    const entryId = `dict-${normalized.replace(/[^a-z0-9]+/g, '-')}`;
    const entrySource =
      dictResult.source === 'oxford'
        ? 'oxford-api'
        : dictResult.source === 'longman'
          ? 'longman-api'
          : requestedDict === 'longman'
            ? 'longman-style'
            : 'freedictionary';

    const payload = {
      source: dictResult.source,
      sourceLabel: dictResult.sourceLabel,
      oxfordConfigured: oxfordActive,
      longmanConfigured: longmanActive,
      rawDefinitions: dictResult.definitions,
      entry: {
        id: entryId,
        word: dictResult.word,
        phoneticUS: dictResult.phoneticUS || `/${dictResult.word}/`,
        phoneticUK: dictResult.phoneticUK || dictResult.phoneticUS || `/${dictResult.word}/`,
        pos: dictResult.pos,
        meaning,
        meaningEn: dictResult.meaningEn,
        category,
        sceneKey: pickSceneKey(dictResult.word),
        visualHint,
        mnemonic,
        roots,
        spokenTip,
        collocations,
        similarWords,
        examples,
        isCustom: true,
        source: entrySource,
      },
    };

    if (dictCache.size >= MAX_DICT_CACHE_ITEMS) {
      const oldestKey = dictCache.keys().next().value;
      if (oldestKey) dictCache.delete(oldestKey);
    }
    dictCache.set(cacheKey, { timestamp: Date.now(), payload });

    res.json(payload);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误';
    console.error('[Dictionary lookup error]', err);
    res.status(500).json({ error: `查词失败：${message}` });
  }
});

interface DictionaryExpandBody {
  category?: string;
  excludeWords?: string[];
  count?: number;
  dictionary?: 'oxford' | 'longman';
}

app.post('/api/dictionary/expand', async (req: Request<unknown, unknown, DictionaryExpandBody>, res: Response) => {
  try {
    const rawCategory = (req.body?.category ?? '大学').trim();
    const category: (typeof VALID_CATEGORIES)[number] = VALID_CATEGORIES.includes(
      rawCategory as (typeof VALID_CATEGORIES)[number],
    )
      ? (rawCategory as (typeof VALID_CATEGORIES)[number])
      : '大学';
    const requestedDict = req.body?.dictionary === 'oxford' ? 'oxford' : 'longman';
    const count = Math.min(6, Math.max(1, Number(req.body?.count) || 5));
    const excludeList = Array.isArray(req.body?.excludeWords)
      ? req.body.excludeWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean)
      : [];
    const excludeSet = new Set(excludeList);

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: '当前未配置 GEMINI_API_KEY，暂时无法自动扩充新词。您仍可使用上方单字查词功能导入离线词库。' });
      return;
    }

    const pickPrompt = [
      `请为「叮当英语」的「${category}」分级词库精选 ${count + 3} 个高频、地道且拼写标准的英文核心词（不要重复以下已有单词）。`,
      requestedDict === 'longman'
        ? `优先参考朗文当代英语辞典（LDOCE）口语高频词汇风格，兼顾实用表达。`
        : `优先参考牛津核心词汇（Oxford 3000/5000）权威释义风格，兼顾学术与日常阅读。`,
      excludeList.length > 0 ? `请避开这些已有单词（部分展示）：${excludeList.slice(-180).join(', ')}` : '',
      `请返回每个单词的：准确英文原型 word、简明中文释义 meaning、一句画面提示 visualHint、助记口诀 mnemonic、词根词源 roots、美式口语发音技巧 spokenTip（标明重音音节划分如 e·PI·pha·ny）、2条口语高频搭配 collocations、1个易混/近义词对比、2条自然双语例句。`,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: '你是资深双语辞书编辑与美式口语教练，请严格按 JSON schema 输出高质量不重复词条。',
      input: pickPrompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            words: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  word: { type: 'string' },
                  pos: { type: 'string' },
                  meaning: { type: 'string' },
                  meaningEn: { type: 'string' },
                  visualHint: { type: 'string' },
                  mnemonic: { type: 'string' },
                  roots: { type: 'string' },
                  spokenTip: { type: 'string' },
                  collocations: { type: 'array', items: { type: 'string' } },
                  similarWord: {
                    type: 'object',
                    properties: {
                      word: { type: 'string' },
                      phonetic: { type: 'string' },
                      meaning: { type: 'string' },
                      diff: { type: 'string' },
                    },
                    required: ['word', 'phonetic', 'meaning', 'diff'],
                  },
                  examples: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        en: { type: 'string' },
                        zh: { type: 'string' },
                        highlight: { type: 'string' },
                      },
                      required: ['en', 'zh', 'highlight'],
                    },
                  },
                },
                required: [
                  'word',
                  'pos',
                  'meaning',
                  'meaningEn',
                  'visualHint',
                  'mnemonic',
                  'roots',
                  'spokenTip',
                  'collocations',
                  'similarWord',
                  'examples',
                ],
              },
            },
          },
          required: ['words'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: '扩词未返回有效内容，请稍后再试。' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      words?: Array<{
        word: string;
        pos: string;
        meaning: string;
        meaningEn: string;
        visualHint: string;
        mnemonic: string;
        roots: string;
        spokenTip: string;
        collocations: string[];
        similarWord: { word: string; phonetic: string; meaning: string; diff: string };
        examples: Array<{ en: string; zh: string; highlight?: string }>;
      }>;
    };

    const candidates = (parsed.words ?? [])
      .filter((item) => item?.word && /^[a-zA-Z-]+$/.test(item.word.trim()))
      .filter((item) => !excludeSet.has(item.word.trim().toLowerCase()))
      .slice(0, count);

    if (candidates.length === 0) {
      res.status(502).json({ error: '本次未生成可导入的新单词，请重试一次。' });
      return;
    }

    // Verify phonetics & English gloss against real Free Dictionary API in parallel
    const verified = await Promise.all(
      candidates.map(async (item) => {
        const cleanWord = item.word.trim().toLowerCase();
        let phoneticUS = `/${cleanWord}/`;
        let phoneticUK = `/${cleanWord}/`;
        let meaningEn = item.meaningEn;
        let dictVerified = false;
        try {
          const dict = await fetchFromFreeDictionaryAPI(cleanWord);
          if (dict.phoneticUS) phoneticUS = dict.phoneticUS;
          if (dict.phoneticUK) phoneticUK = dict.phoneticUK;
          if (dict.meaningEn) meaningEn = dict.meaningEn;
          dictVerified = true;
        } catch {
          // Keep candidate entry cleanly if Free Dictionary omits an infrequent variant
        }

        return {
          id: `dict-${cleanWord.replace(/[^a-z0-9]+/g, '-')}`,
          word: item.word.trim(),
          phoneticUS,
          phoneticUK,
          pos: item.pos || 'n.',
          meaning: item.meaning,
          meaningEn,
          category,
          sceneKey: pickSceneKey(cleanWord),
          visualHint: item.visualHint,
          mnemonic: item.mnemonic,
          roots: item.roots,
          spokenTip: item.spokenTip,
          collocations: (item.collocations ?? []).slice(0, 3),
          similarWords: item.similarWord ? [item.similarWord] : [],
          examples: (item.examples ?? []).slice(0, 2).map((ex) => ({ ...ex, source: 'ai' as const })),
          isCustom: true,
          source: dictVerified
            ? requestedDict === 'longman'
              ? ('longman-style' as const)
              : ('freedictionary' as const)
            : ('oxford-core' as const),
        };
      }),
    );

    res.json({
      category,
      count: verified.length,
      entries: verified,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误';
    console.error('[Dictionary expand error]', err);
    res.status(500).json({ error: `自动扩词失败：${message}` });
  }
});

app.post('/api/tts', async (req: Request<unknown, unknown, TtsRequestBody>, res: Response) => {
  try {
    const rawText = (req.body?.text ?? '').trim();
    const gender: 'female' | 'male' = req.body?.gender === 'male' ? 'male' : 'female';
    const lang: 'en-US' | 'zh-CN' = req.body?.lang === 'zh-CN' ? 'zh-CN' : 'en-US';

    if (!rawText) {
      res.status(400).json({ error: '请提供需要朗读的文本。' });
      return;
    }

    if (rawText.length > 420) {
      res.status(400).json({ error: '朗读文本过长，请控制在 420 个字符以内。' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: '当前未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再使用美式标准发音。' });
      return;
    }

    const cacheKey = `${lang}:${gender}:${rawText.toLowerCase()}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-TTS-Cache', 'HIT');
      res.send(cached);
      return;
    }

    // Standard voices: Kore (female), Charon (male)
    const voice = gender === 'female' ? 'Kore' : 'Charon';
    const isSingleWord = !rawText.includes(' ');
    const style =
      lang === 'zh-CN'
        ? 'Warm, cheerful, encouraging Mandarin Chinese teacher voice'
        : isSingleWord
          ? 'Clear, crisp, standard General American English dictionary pronunciation with neutral studio tone'
          : 'Natural, clear, standard General American English reading with warm studio pacing';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: lang,
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: '语音生成未返回有效音频数据，请稍后重试。' });
      return;
    }

    const wavBuffer = Buffer.from(audio.data, 'base64');
    if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, wavBuffer);

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-TTS-Cache', 'MISS');
    res.send(wavBuffer);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误';
    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
      res.status(403).json({ error: 'API Key 无效或无权限，请在 Settings > Secrets 面板检查配置。' });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({ error: '语音合成请求频率或配额已达上限，请稍后再试。' });
      return;
    }
    console.error('[TTS error]', err);
    res.status(500).json({ error: `语音生成失败：${message}` });
  }
});

app.post('/api/ai/examples', async (req: Request<unknown, unknown, ExampleRequestBody>, res: Response) => {
  try {
    const word = (req.body?.word ?? '').trim();
    const meaning = (req.body?.meaning ?? '').trim();
    const pos = (req.body?.pos ?? '').trim();
    const scenario = (req.body?.scenario ?? '日常对话').trim();
    const level = (req.body?.level ?? '进阶 B1-B2').trim();
    const customContext = (req.body?.customContext ?? '').trim();

    if (!word) {
      res.status(400).json({ error: '请提供需要生成例句的英文单词。' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: '当前未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再使用 AI 例句生成。' });
      return;
    }

    const prompt = [
      `请为英文单词 "${word}"${pos ? ` (${pos})` : ''}${meaning ? `，释义：「${meaning}」` : ''} 生成地道、自然、有画面感的英语学习例句。`,
      `场景风格：${scenario}。`,
      `语言难度：${level}。`,
      customContext ? `额外语境关键词/主题：${customContext}。` : '',
      `请返回恰好 3 条不同的高质量例句，并提供 1 条常见搭配说明和 1 条简短有趣的记忆技巧（尽量关联画面或易混词差异）。`,
      `注意：确保每条英文例句都准确包含该单词或其合理屈折变化形式，中文翻译自然流畅。`,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        '你是一位资深且风趣的双语英语词汇教练，擅长类似百词斩的画面感教学法。请严格按照 JSON schema 输出结果，所有中文说明简洁易懂。',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sentences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  en: { type: 'string', description: 'Natural English example sentence containing the target word.' },
                  zh: { type: 'string', description: 'Accurate, natural Chinese translation.' },
                  highlight: { type: 'string', description: 'Exact word form or key phrase used in the sentence.' },
                  note: { type: 'string', description: 'Short usage note in Chinese (under 28 chars).' },
                },
                required: ['en', 'zh', 'highlight', 'note'],
              },
            },
            collocation: { type: 'string', description: 'Key collocations or usage tip in Chinese.' },
            memoryTip: { type: 'string', description: 'Memorable visual or contextual mnemonic tip in Chinese.' },
          },
          required: ['sentences', 'collocation', 'memoryTip'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'AI 未返回有效内容，请稍后重试。' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      word,
      scenario,
      level,
      generatedAt: Date.now(),
      ...parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误';
    if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
      res.status(403).json({ error: 'API Key 无效或无权限，请在 Settings > Secrets 面板检查配置。' });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({ error: 'AI 请求频率或配额已达上限，请稍后再试或升级 API Key 配额。' });
      return;
    }
    console.error('[AI examples error]', err);
    res.status(500).json({ error: `生成例句失败：${message}` });
  }
});

// Serve generated assets and public files in production
if (isProduction) {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req: Request, res: Response) => {
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send('Build output not found. Run npm run build first.');
    }
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
