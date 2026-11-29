import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {GoogleGenAI} from '@google/genai';
import express from 'express';
import type {Request, Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start';

const ALLOWED_VOICES = new Set(['Kore', 'Charon', 'Puck', 'Fenrir', 'Zephyr']);
const DEFAULT_VOICE = 'Kore';
const MAX_TTS_CHARS = 1800;
const MAX_SERVER_CACHE_ENTRIES = 80;
const QUOTA_BACKOFF_MS = 10 * 60_000;

const wavCache = new Map<string, Buffer>();
let ttsBackoffUntil = 0;
let ttsBackoffReason = '';

function getCachedWav(key: string): Buffer | null {
  const existing = wavCache.get(key);
  if (!existing) return null;
  // Refresh LRU recency
  wavCache.delete(key);
  wavCache.set(key, existing);
  return existing;
}

function setCachedWav(key: string, data: Buffer) {
  if (wavCache.has(key)) {
    wavCache.delete(key);
  }
  wavCache.set(key, data);
  while (wavCache.size > MAX_SERVER_CACHE_ENTRIES) {
    const oldestKey = wavCache.keys().next().value;
    if (oldestKey === undefined) break;
    wavCache.delete(oldestKey);
  }
}

function wrapPcm16AsWav(
  pcmData: Buffer,
  sampleRate: number,
  channels: number
): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);
  return Buffer.concat([header, pcmData]);
}

let cachedClient: GoogleGenAI | null = null;
function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {'User-Agent': 'aistudio-build'},
      },
    });
  }
  return cachedClient;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '16kb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      ttsConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const text = rawText.replace(/\s+/g, ' ').trim();
    if (!text) {
      res.status(400).json({error: 'Missing narration text.'});
      return;
    }
    if (text.length > MAX_TTS_CHARS) {
      res
        .status(400)
        .json({error: `Narration text exceeds ${MAX_TTS_CHARS} characters.`});
      return;
    }

    const requestedVoice =
      typeof req.body?.voice === 'string' ? req.body.voice.trim() : '';
    const voice = ALLOWED_VOICES.has(requestedVoice)
      ? requestedVoice
      : DEFAULT_VOICE;

    const cacheKey = `${voice}:${text}`;
    const cached = getCachedWav(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-TTS-Cache', 'hit');
      res.send(cached);
      return;
    }

    if (Date.now() < ttsBackoffUntil) {
      res.status(503).json({
        error: ttsBackoffReason || 'Neural voice paused; using browser speech fallback.',
        fallback: true,
      });
      return;
    }

    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        error: 'Neural voice service not configured.',
        fallback: true,
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style:
                    'Warm, dignified archival historian narrating a family lineage chronicle with clear, calm pacing.',
                },
              } as Record<string, unknown>,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {voiceName: voice},
            },
          },
        },
      });

      const inlineData =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({error: 'Speech synthesis returned empty audio.'});
        return;
      }

      const rawBytes = Buffer.from(base64Audio, 'base64');
      const mimeType = (inlineData?.mimeType || 'audio/wav').toLowerCase();
      // Unary gemini-3.8-flash-lite-tts returns RIFF WAV, but wrap raw L16 PCM if ever returned
      const isRiff =
        rawBytes.length >= 4 &&
        rawBytes[0] === 0x52 &&
        rawBytes[1] === 0x49 &&
        rawBytes[2] === 0x46 &&
        rawBytes[3] === 0x46;
      const wavBuffer =
        isRiff || !mimeType.includes('l16')
          ? rawBytes
          : wrapPcm16AsWav(rawBytes, 24000, 1);

      setCachedWav(cacheKey, wavBuffer);

      res.setHeader(
        'Content-Type',
        isRiff || mimeType.includes('l16') ? 'audio/wav' : mimeType
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-TTS-Cache', 'miss');
      res.send(wavBuffer);
    } catch (error: unknown) {
      const errObj = error as {status?: number; message?: string};
      const status = errObj?.status;
      const msg = String(errObj?.message ?? '');
      const isQuotaOrBilling =
        status === 402 ||
        status === 429 ||
        /RESOURCE_EXHAUSTED|prepayment|credits|billing|quota/i.test(msg);

      if (isQuotaOrBilling) {
        ttsBackoffUntil = Date.now() + QUOTA_BACKOFF_MS;
        ttsBackoffReason =
          'Neural voice credits exhausted; using browser speech fallback.';
        console.warn(
          `[TTS] Neural voice paused for 10m (HTTP ${status ?? 'quota'}) — clients will use browser speech fallback.`
        );
        res.status(503).json({
          error: ttsBackoffReason,
          fallback: true,
        });
        return;
      }

      console.warn('TTS synthesis fallback triggered:', status, msg);
      res.status(502).json({
        error: 'Speech synthesis temporarily unavailable.',
        fallback: true,
      });
    }
  });

  app.get('/favicon.ico', (_req: Request, res: Response) => {
    res.status(204).end();
  });

  const serveBuiltDist = () => {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexPath)) {
      console.warn(
        'Production dist/index.html not found. Run `npm run build` first.'
      );
    }
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(indexPath);
    });
  };

  if (IS_PROD) {
    serveBuiltDist();
  } else {
    try {
      const {createServer: createViteServer} = await import('vite');
      const vite = await createViteServer({
        server: {middlewareMode: true},
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      serveBuiltDist();
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Lineage Grove server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
