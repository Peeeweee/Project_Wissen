import { transcribeWithWhisper } from '../_lib/voiceEngine.js';

export const config = {
  runtime: 'edge',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const formData = await req.formData();
    const audio = formData.get('audio');

    if (!(audio instanceof Blob)) {
      return new Response(JSON.stringify({ error: 'Audio file is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const env =
      (globalThis as { process?: { env?: Record<string, string | undefined> } })
        .process?.env || {};

    const fileName =
      'name' in audio && typeof audio.name === 'string' && audio.name
        ? audio.name
        : 'recording.webm';

    const langField = formData.get('language');
    const languageHint =
      typeof langField === 'string' && langField.trim() ? langField.trim() : undefined;

    const text = await transcribeWithWhisper({
      audioBlob: audio,
      fileName,
      languageHint,
      env,
    });

    return new Response(JSON.stringify({ text }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Transcription failed',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
