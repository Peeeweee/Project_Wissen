import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import {
  getServerProvidersStatus,
  runAiChat,
  type ChatPayload,
} from '../api/_lib/aiEngine';

async function readBody(req: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function aiProxyPlugin(): Plugin {
  return {
    name: 'wissavox-ai-proxy',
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
            const raw = await readBody(req);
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

        next();
      });
    },
  };
}
