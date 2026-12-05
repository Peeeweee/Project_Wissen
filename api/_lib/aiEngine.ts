export interface ChatPayload {
  provider: string;
  model: string;
  systemInstruction?: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  jsonMode?: boolean;
  temperature?: number;
  clientApiKey?: string;
  ollamaUrl?: string;
}

export interface AiEngineResult {
  text: string;
  providerUsed: string;
  modelUsed: string;
  fellBack?: boolean;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_FALLBACKS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
];
const GROQ_FALLBACKS = [
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
];

export function getServerKey(
  provider: string,
  env: Record<string, string | undefined>
): string {
  switch (provider) {
    case 'gemini':
      return (env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '').trim();
    case 'openai':
      return (env.OPENAI_API_KEY || '').trim();
    case 'anthropic':
      return (env.ANTHROPIC_API_KEY || '').trim();
    case 'groq':
      return (env.GROQ_API_KEY || '').trim();
    case 'openrouter':
      return (env.OPENROUTER_API_KEY || '').trim();
    default:
      return '';
  }
}

export function getServerProvidersStatus(
  env: Record<string, string | undefined>
): Record<string, boolean> {
  return {
    'free-cloud': true,
    gemini: Boolean(getServerKey('gemini', env)),
    openai: Boolean(getServerKey('openai', env)),
    anthropic: Boolean(getServerKey('anthropic', env)),
    groq: Boolean(getServerKey('groq', env)),
    openrouter: Boolean(getServerKey('openrouter', env)),
    ollama: Boolean(env.OLLAMA_BASE_URL),
  };
}

async function callGemini(
  apiKey: string,
  preferredModel: string,
  payload: ChatPayload
): Promise<AiEngineResult> {
  const models = Array.from(
    new Set([preferredModel || GEMINI_FALLBACKS[0], ...GEMINI_FALLBACKS])
  );

  let lastErr = 'Gemini request failed.';
  const contents = payload.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  for (const model of models) {
    const url = `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: payload.temperature ?? 0.5,
        ...(payload.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };
    if (payload.systemInstruction) {
      body.systemInstruction = { parts: [{ text: payload.systemInstruction }] };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = (await res.json().catch(() => null)) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    } | null;

    if (!res.ok) {
      const msg = data?.error?.message || `HTTP ${res.status} (${model})`;
      lastErr = msg;
      if (
        res.status === 401 ||
        res.status === 403 ||
        (res.status === 400 && /API key/i.test(msg))
      ) {
        throw new Error(msg);
      }
      continue;
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';
    if (text) {
      return { text, providerUsed: 'gemini', modelUsed: model };
    }
    lastErr = `Empty response from ${model}`;
  }

  throw new Error(lastErr);
}

async function callOpenAiCompatible(params: {
  url: string;
  apiKey?: string;
  providerName: string;
  model: string;
  payload: ChatPayload;
  extraHeaders?: Record<string, string>;
}): Promise<AiEngineResult> {
  const messages: Array<{ role: string; content: string }> = [];
  if (params.payload.systemInstruction) {
    messages.push({ role: 'system', content: params.payload.systemInstruction });
  }
  for (const m of params.payload.messages) {
    messages.push({ role: m.role, content: m.content });
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(params.extraHeaders || {}),
  };
  if (params.apiKey) {
    headers.Authorization = `Bearer ${params.apiKey}`;
  }

  const body: Record<string, unknown> = {
    model: params.model,
    messages,
    temperature: params.payload.temperature ?? 0.5,
  };

  if (params.payload.jsonMode && params.providerName !== 'free-cloud') {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(params.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => null)) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  } | null;

  if (!res.ok) {
    throw new Error(
      data?.error?.message || `${params.providerName} returned HTTP ${res.status}`
    );
  }

  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) {
    throw new Error(`Empty response from ${params.providerName}`);
  }

  return { text, providerUsed: params.providerName, modelUsed: params.model };
}

async function callAnthropic(
  apiKey: string,
  model: string,
  payload: ChatPayload
): Promise<AiEngineResult> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: model || 'claude-3-5-haiku-latest',
      max_tokens: 2048,
      temperature: payload.temperature ?? 0.5,
      system: payload.systemInstruction || undefined,
      messages: payload.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    error?: { message?: string };
    content?: Array<{ type?: string; text?: string }>;
  } | null;

  if (!res.ok) {
    throw new Error(data?.error?.message || `Anthropic HTTP ${res.status}`);
  }

  const text =
    data?.content
      ?.filter((b) => b.type === 'text')
      .map((b) => b.text || '')
      .join('')
      .trim() || '';
  if (!text) throw new Error('Empty response from Claude');

  return { text, providerUsed: 'anthropic', modelUsed: model };
}

async function callOllama(
  baseUrl: string,
  model: string,
  payload: ChatPayload
): Promise<AiEngineResult> {
  const cleanBase = (baseUrl || 'http://localhost:11434').replace(/\/+$/, '');
  const messages: Array<{ role: string; content: string }> = [];
  if (payload.systemInstruction) {
    messages.push({ role: 'system', content: payload.systemInstruction });
  }
  for (const m of payload.messages) {
    messages.push({ role: m.role, content: m.content });
  }

  const res = await fetch(`${cleanBase}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || 'llama3.2',
      messages,
      stream: false,
      ...(payload.jsonMode ? { format: 'json' } : {}),
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    error?: string;
    message?: { content?: string };
  } | null;

  if (!res.ok) {
    throw new Error(data?.error || `Ollama HTTP ${res.status}`);
  }

  const text = data?.message?.content?.trim() || '';
  if (!text) throw new Error('Empty response from Ollama');

  return { text, providerUsed: 'ollama', modelUsed: model || 'llama3.2' };
}

async function callFreeCloud(payload: ChatPayload): Promise<AiEngineResult> {
  return callOpenAiCompatible({
    url: 'https://text.pollinations.ai/openai',
    providerName: 'free-cloud',
    model: 'openai-fast',
    payload,
  });
}

export async function runAiChat(
  payload: ChatPayload,
  env: Record<string, string | undefined>,
  origin = 'https://wissavox.vercel.app'
): Promise<AiEngineResult> {
  const requestedProvider = payload.provider || 'auto';
  const resolveKey = (p: string) =>
    (payload.clientApiKey || '').trim() || getServerKey(p, env);

  const executeProvider = async (p: string, m: string) => {
    if (p === 'gemini') {
      const k = resolveKey('gemini');
      if (!k) throw new Error('NEEDS_FALLBACK');
      return callGemini(k, m || 'gemini-3-flash-preview', payload);
    }
    if (p === 'openai') {
      const k = resolveKey('openai');
      if (!k) throw new Error('NEEDS_FALLBACK');
      return callOpenAiCompatible({
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: k,
        providerName: 'openai',
        model: m || 'gpt-4o-mini',
        payload,
      });
    }
    if (p === 'anthropic') {
      const k = resolveKey('anthropic');
      if (!k) throw new Error('NEEDS_FALLBACK');
      return callAnthropic(k, m || 'claude-sonnet-4-20250514', payload);
    }
    if (p === 'groq') {
      const k = resolveKey('groq');
      if (!k) throw new Error('NEEDS_FALLBACK');
      const groqModels = Array.from(
        new Set([m || GROQ_FALLBACKS[0], ...GROQ_FALLBACKS])
      );
      let lastErr: unknown = new Error('Groq failed');
      for (const gm of groqModels) {
        try {
          return await callOpenAiCompatible({
            url: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: k,
            providerName: 'groq',
            model: gm,
            payload,
          });
        } catch (e) {
          lastErr = e;
        }
      }
      throw lastErr;
    }
    if (p === 'openrouter') {
      const k = resolveKey('openrouter');
      if (!k) throw new Error('NEEDS_FALLBACK');
      return callOpenAiCompatible({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey: k,
        providerName: 'openrouter',
        model: m || 'google/gemini-3-flash-preview',
        payload,
        extraHeaders: {
          'HTTP-Referer': origin,
          'X-Title': 'Wissavox',
        },
      });
    }
    if (p === 'ollama') {
      return callOllama(
        payload.ollamaUrl || env.OLLAMA_BASE_URL || 'http://localhost:11434',
        m || 'llama3.2',
        payload
      );
    }
    return callFreeCloud(payload);
  };

  if (requestedProvider === 'auto') {
    if (getServerKey('gemini', env)) {
      try {
        return await executeProvider('gemini', 'gemini-3-flash-preview');
      } catch {
        // Fall through to Groq if Gemini hits free-tier rate limits
      }
    }
    if (getServerKey('groq', env)) {
      try {
        return await executeProvider('groq', 'openai/gpt-oss-120b');
      } catch {
        // Fall through to free-cloud backup
      }
    }
    if (getServerKey('openrouter', env)) {
      try {
        return await executeProvider('openrouter', 'google/gemini-3-flash-preview');
      } catch {
        // Fall through
      }
    }
    return callFreeCloud(payload);
  }

  if (requestedProvider === 'free-cloud') {
    return callFreeCloud(payload);
  }

  try {
    return await executeProvider(requestedProvider, payload.model);
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === 'NEEDS_FALLBACK' || requestedProvider !== 'ollama')
    ) {
      // Seamless free fallback chain: try Groq -> Gemini -> Free Cloud
      if (requestedProvider !== 'groq' && getServerKey('groq', env)) {
        try {
          return {
            ...(await executeProvider('groq', 'openai/gpt-oss-120b')),
            fellBack: true,
          };
        } catch {
          // continue
        }
      }
      if (requestedProvider !== 'gemini' && getServerKey('gemini', env)) {
        try {
          return {
            ...(await executeProvider('gemini', 'gemini-3-flash-preview')),
            fellBack: true,
          };
        } catch {
          // continue
        }
      }
      return { ...(await callFreeCloud(payload)), fellBack: true };
    }
    throw err;
  }
}
