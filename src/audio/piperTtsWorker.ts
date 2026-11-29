import * as ort from 'onnxruntime-web/wasm';
import {phonemize} from 'phonemizer';

const VOICE_ID = 'en_US-lessac-medium';
const HF_VOICE_BASE =
  'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/en/en_US/lessac/medium';
const MODEL_URL = `${HF_VOICE_BASE}/${VOICE_ID}.onnx`;
const CONFIG_URL = `${HF_VOICE_BASE}/${VOICE_ID}.onnx.json`;
const CACHE_NAME = 'lineage-grove-voice-v1';
const ORT_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
const MAX_CHUNK_CHARS = 280;

interface PiperModelConfig {
  audio: {sample_rate: number};
  espeak?: {voice?: string};
  inference: {
    noise_scale: number;
    length_scale: number;
    noise_w: number;
  };
  phoneme_id_map: Record<string, number[]>;
  speaker_id_map?: Record<string, number>;
}

type WorkerInMessage =
  | {type: 'preload'}
  | {type: 'synthesize'; id: number; text: string};

type WorkerOutMessage =
  | {type: 'progress'; percent: number}
  | {type: 'ready'; voiceId: string}
  | {type: 'audio'; id: number; buffer: ArrayBuffer}
  | {type: 'error'; id?: number; message: string};

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<WorkerInMessage>) => void) | null;
  postMessage(message: WorkerOutMessage, transfer?: Transferable[]): void;
}

const workerScope = self as unknown as WorkerScopeLike;

let session: ort.InferenceSession | null = null;
let modelConfig: PiperModelConfig | null = null;
let initPromise: Promise<void> | null = null;
let lastPercentSent = -1;

let isSynthesizing = false;
let pendingJob: {id: number; text: string} | null = null;

function postProgress(percent: number) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  if (clamped >= lastPercentSent + 5 || clamped === 100) {
    lastPercentSent = clamped;
    workerScope.postMessage({type: 'progress', percent: clamped});
  }
}

async function fetchWithCache(
  url: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
  let cache: Cache | null = null;
  try {
    if (typeof caches !== 'undefined') {
      cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        onProgress?.(1, 1);
        return await cached.arrayBuffer();
      }
    }
  } catch {
    // Sandboxed iframes or private mode may disable CacheStorage — fall back to direct fetch
    cache = null;
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }

  const total = Number(response.headers.get('content-length') ?? 0);
  const reader = response.body?.getReader();

  let buffer: ArrayBuffer;
  if (reader) {
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        if (total > 0) onProgress?.(loaded, total);
      }
    }
    buffer = new ArrayBuffer(loaded);
    const out = new Uint8Array(buffer);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    buffer = await response.arrayBuffer();
    onProgress?.(buffer.byteLength, buffer.byteLength);
  }

  if (cache) {
    try {
      const headers = new Headers();
      const ct = response.headers.get('content-type');
      if (ct) headers.set('content-type', ct);
      await cache.put(url, new Response(buffer.slice(0), {status: 200, headers}));
    } catch {
      // Ignore quota/storage errors — model is still ready in memory
    }
  }

  return buffer;
}

async function ensureReady(): Promise<void> {
  if (session && modelConfig) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Force single-threaded SIMD WASM: zero SharedArrayBuffer/COOP/COEP issues,
    // zero nested worker spawns, identical reliability on GitHub Pages, iframes, and Quest VR.
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = {
      'ort-wasm-simd.wasm': `${ORT_WASM_CDN}ort-wasm-simd.wasm`,
      'ort-wasm.wasm': `${ORT_WASM_CDN}ort-wasm.wasm`,
    };

    postProgress(2);
    const [configBuffer, modelBuffer] = await Promise.all([
      fetchWithCache(CONFIG_URL),
      fetchWithCache(MODEL_URL, (loaded, total) => {
        if (total > 0) {
          postProgress(4 + (loaded / total) * 86);
        }
      }),
    ]);

    const configText = new TextDecoder().decode(configBuffer);
    modelConfig = JSON.parse(configText) as PiperModelConfig;

    postProgress(92);
    session = await ort.InferenceSession.create(new Uint8Array(modelBuffer), {
      executionProviders: ['wasm'],
    });

    // Warm up phonemizer WASM once during preload so the first click is instant
    await phonemize('Ready.', modelConfig.espeak?.voice || 'en-us');

    postProgress(100);
    workerScope.postMessage({type: 'ready', voiceId: VOICE_ID});
  })().catch((error: unknown) => {
    initPromise = null;
    session = null;
    modelConfig = null;
    const message =
      error instanceof Error
        ? error.message
        : 'Failed to initialize local voice model.';
    workerScope.postMessage({type: 'error', message});
    throw error;
  });

  return initPromise;
}

function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= MAX_CHUNK_CHARS) return [clean];

  const rawSentences = clean.match(/[^.!?]+[.!?]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
    current = '';
  };

  for (const sentence of rawSentences) {
    if ((current + sentence).length > MAX_CHUNK_CHARS) {
      flush();
    }
    if (sentence.length > MAX_CHUNK_CHARS) {
      let piece = '';
      for (const word of sentence.split(/\s+/)) {
        if ((piece + ' ' + word).trim().length > MAX_CHUNK_CHARS) {
          if (piece.trim()) chunks.push(piece.trim());
          piece = word;
        } else {
          piece = piece ? `${piece} ${word}` : word;
        }
      }
      current = piece;
    } else {
      current += sentence;
    }
  }
  flush();
  return chunks;
}

async function textToPhonemeIds(
  text: string,
  cfg: PiperModelConfig
): Promise<number[]> {
  const voice = cfg.espeak?.voice || 'en-us';
  const ipaLines = await phonemize(text, voice);
  const map = cfg.phoneme_id_map;
  const bos = map['^']?.[0] ?? 1;
  const eos = map['$']?.[0] ?? 2;
  const pad = map['_']?.[0] ?? 0;
  const clauseBreak = map[',']?.[0] ?? map[' ']?.[0] ?? 3;

  const ids: number[] = [bos];
  for (let i = 0; i < ipaLines.length; i++) {
    const line = ipaLines[i];
    if (i > 0) {
      ids.push(clauseBreak, pad);
    }
    for (const ch of line) {
      const direct = map[ch];
      if (direct) {
        for (const id of direct) {
          ids.push(id, pad);
        }
        continue;
      }
      for (const sub of ch.normalize('NFD')) {
        const mapped = map[sub];
        if (mapped) {
          for (const id of mapped) {
            ids.push(id, pad);
          }
        }
      }
    }
  }
  ids.push(eos);
  return ids;
}

function encodeWav16(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767),
      true
    );
    offset += 2;
  }
  return buffer;
}

async function synthesizeText(text: string): Promise<ArrayBuffer> {
  await ensureReady();
  if (!session || !modelConfig) {
    throw new Error('Local voice session is unavailable.');
  }

  const cfg = modelConfig;
  const sampleRate = cfg.audio.sample_rate || 22050;
  const chunks = splitSentences(text);
  if (chunks.length === 0) {
    throw new Error('No narration text provided.');
  }

  const scales = new ort.Tensor(
    'float32',
    Float32Array.from([
      cfg.inference.noise_scale,
      cfg.inference.length_scale,
      cfg.inference.noise_w,
    ]),
    [3]
  );

  const hasSpeakers =
    cfg.speaker_id_map && Object.keys(cfg.speaker_id_map).length > 0;
  const pauseSamples = Math.round(sampleRate * 0.14);
  const pcmSegments: Float32Array[] = [];

  for (let i = 0; i < chunks.length; i++) {
    // Abort early if superseded by a newer click
    if (pendingJob !== null) {
      throw new Error('SUPERSEDED');
    }

    const ids = await textToPhonemeIds(chunks[i], cfg);
    if (ids.length <= 2) continue;

    const feeds: Record<string, ort.Tensor> = {
      input: new ort.Tensor(
        'int64',
        BigInt64Array.from(ids.map((n) => BigInt(n))),
        [1, ids.length]
      ),
      input_lengths: new ort.Tensor(
        'int64',
        BigInt64Array.from([BigInt(ids.length)]),
        [1]
      ),
      scales,
    };
    if (hasSpeakers) {
      feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
    }

    const outputs = await session.run(feeds);
    const raw = outputs.output?.data;
    if (raw instanceof Float32Array && raw.length > 0) {
      pcmSegments.push(raw);
      if (i < chunks.length - 1) {
        pcmSegments.push(new Float32Array(pauseSamples));
      }
    }
  }

  const totalSamples = pcmSegments.reduce((sum, seg) => sum + seg.length, 0);
  if (totalSamples === 0) {
    throw new Error('Local speech synthesis produced empty audio.');
  }

  const merged = new Float32Array(totalSamples);
  let cursor = 0;
  for (const seg of pcmSegments) {
    merged.set(seg, cursor);
    cursor += seg.length;
  }

  return encodeWav16(merged, sampleRate);
}

async function drainQueue() {
  if (isSynthesizing) return;
  isSynthesizing = true;

  try {
    while (pendingJob !== null) {
      const job = pendingJob;
      pendingJob = null;

      try {
        const buffer = await synthesizeText(job.text);
        if (pendingJob !== null) continue;
        workerScope.postMessage({type: 'audio', id: job.id, buffer}, [buffer]);
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Local speech synthesis failed.';
        if (message !== 'SUPERSEDED') {
          workerScope.postMessage({type: 'error', id: job.id, message});
        }
      }
    }
  } finally {
    isSynthesizing = false;
  }
}

workerScope.onmessage = (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'preload') {
    void ensureReady().catch(() => {
      // Error already posted to main thread
    });
    return;
  }

  if (msg.type === 'synthesize') {
    pendingJob = {id: msg.id, text: msg.text};
    void drainQueue();
  }
};
