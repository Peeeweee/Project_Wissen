import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import {
  getServerProvidersStatus,
  runAiChat,
  type ChatPayload,
} from '../api/_lib/aiEngine';
import { transcribeWithWhisper } from '../api/_lib/voiceEngine';
import { synthesizeBestNeuralSpeech } from '../api/_lib/ttsNodeEngine';
import { runVisionExtract } from '../api/ai/vision';
import { fetchYoutubeTranscript } from '../api/ai/youtube';

async function readBuffer(req: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export function aiProxyPlugin(): Plugin {
  return {
    name: 'wissen-ai-proxy',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');

      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';

        if (url === '/api/ai/status' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ready: true,
              serverProviders: getServerProvidersStatus(env),
            })
          );
          return;
        }

        if (url === '/api/ai/chat' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const raw = (await readBuffer(req)).toString('utf8');
            const payload = JSON.parse(raw) as ChatPayload;
            const result = await runAiChat(payload, env, 'http://localhost:5173');
            res.statusCode = 200;
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'AI proxy error',
              })
            );
          }
          return;
        }

        if (url === '/api/ai/tts' && req.method === 'POST') {
          try {
            const raw = (await readBuffer(req)).toString('utf8');
            const body = JSON.parse(raw) as {
              text?: string;
              voice?: string;
              styleDirection?: string;
              rate?: number;
              pitch?: number;
              kaggleTtsUrl?: string;
            };
            const result = await synthesizeBestNeuralSpeech({
              text: body.text || '',
              voice: body.voice,
              styleDirection: body.styleDirection,
              rate: body.rate,
              pitch: body.pitch,
              kaggleTtsUrl: body.kaggleTtsUrl,
              env,
            });
            res.statusCode = 200;
            res.setHeader('Content-Type', result.contentType);
            res.setHeader('X-Voice-Engine', result.engine);
            res.end(result.buffer);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'TTS failed',
              })
            );
          }
          return;
        }

        if (url === '/api/ai/stt' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const buf = await readBuffer(req);
            const contentType = req.headers['content-type'] || '';
            const webReq = new Request('http://localhost/api/ai/stt', {
              method: 'POST',
              headers: { 'content-type': contentType },
              body: new Uint8Array(buf),
            });
            const formData = await webReq.formData();
            const audio = formData.get('audio');
            if (!(audio instanceof Blob)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'Audio file is required' }));
              return;
            }
            const langField = formData.get('language');
            const languageHint =
              typeof langField === 'string' && langField.trim()
                ? langField.trim()
                : undefined;
            const text = await transcribeWithWhisper({
              audioBlob: audio,
              fileName: 'recording.webm',
              languageHint,
              env,
            });
            res.statusCode = 200;
            res.end(JSON.stringify({ text }));
          } catch (err) {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'STT failed',
              })
            );
          }
          return;
        }

        if (url === '/api/ai/vision' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const raw = (await readBuffer(req)).toString('utf8');
            const body = JSON.parse(raw) as {
              imageBase64?: string;
              mimeType?: string;
            };
            const result = await runVisionExtract({
              imageBase64: body.imageBase64 || '',
              mimeType: body.mimeType || 'image/jpeg',
              env,
            });
            res.statusCode = 200;
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Vision scan failed',
              })
            );
          }
          return;
        }

        if (url === '/api/ai/youtube' && req.method === 'POST') {
          res.setHeader('Content-Type', 'application/json');
          try {
            const raw = (await readBuffer(req)).toString('utf8');
            const body = JSON.parse(raw) as { url?: string };
            const result = await fetchYoutubeTranscript(body.url || '');
            res.statusCode = 200;
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                error:
                  err instanceof Error
                    ? err.message
                    : 'Could not fetch YouTube transcript',
              })
            );
          }
          return;
        }

        next();
      });
    },
  };
}
