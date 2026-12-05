import React, { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  Loader2,
  MessageSquare,
  Mic,
  PhoneCall,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  getAttitudeConfig,
  TUTOR_ATTITUDES,
  TUTOR_LANGUAGES,
  VOXA_VOICES,
} from '../data/tutorAttitudes';
import { askTutor } from '../services/aiService';
import {
  speakAsVoxa,
  stopSpeaking,
  transcribeAudioBlob,
  unlockAudioPlayback,
} from '../services/speechService';
import type {
  AppSettings,
  ChatMessage,
  StudyMaterial,
  TutorAttitudeId,
  TutorLanguageId,
  VoxaVoiceId,
  WeakArea,
} from '../types';
import { VoxaMascot } from './VoxaMascot';

interface TutorViewProps {
  messages: ChatMessage[];
  settings: AppSettings;
  examName: string;
  weakAreas: WeakArea[];
  materials: StudyMaterial[];
  voiceEnabled: boolean;
  initialPrompt?: string;
  initialMaterialId?: string;
  darkMode: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAppendMessages: (msgs: ChatMessage[]) => void;
  onClearChat: () => void;
  onClearInitialIntent: () => void;
}

const QUICK_PROMPTS = [
  'Tell me a funny science joke to wake me up!',
  "Let's chat — I'm feeling stressed about exams",
  'Quiz me out loud with 1 fun question',
  'Give me a 60-second weak-topic recap',
];

export const TutorView: React.FC<TutorViewProps> = ({
  messages,
  settings,
  examName,
  weakAreas,
  materials,
  voiceEnabled,
  initialPrompt,
  initialMaterialId,
  darkMode,
  onUpdateSettings,
  onAppendMessages,
  onClearChat,
  onClearInitialIntent,
}) => {
  const [viewMode, setViewMode] = useState<'voice' | 'chat'>('voice');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [selectedMaterialId, setSelectedMaterialId] = useState(
    initialMaterialId || ''
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (initialMaterialId) {
      setSelectedMaterialId(initialMaterialId);
    }
    if (initialPrompt) {
      const promptToSend = initialPrompt;
      onClearInitialIntent();
      setViewMode('chat');
      void sendMessage(promptToSend, true, initialMaterialId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, initialMaterialId]);

  const currentAttitude = getAttitudeConfig(
    settings.tutorAttitude,
    settings.customAttitude
  );

  const speakText = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }

    void speakAsVoxa(text, {
      voice: settings.voxaVoice || 'Puck',
      styleDirection: currentAttitude.option.voiceStyle,
      rate: currentAttitude.option.speechRate,
      pitch: currentAttitude.option.speechPitch,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
    });
  };

  /** High-accuracy Whisper Large v3 Turbo recording via MediaRecorder */
  const toggleWhisperRecording = async (autoSendAfterTranscribe: boolean) => {
    unlockAudioPlayback();
    setMicError(null);

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    stopSpeaking();
    setSpeakingId(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (blob.size < 400) {
          setMicError('Recording was too short — try holding or speaking a bit longer.');
          return;
        }

        setTranscribing(true);
        try {
          const transcript = await transcribeAudioBlob(blob);
          if (!transcript) {
            setMicError("Couldn't catch any words — try speaking closer to your mic.");
            return;
          }

          if (autoSendAfterTranscribe) {
            void sendMessage(transcript, true);
          } else {
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        } catch (err) {
          setMicError(
            err instanceof Error ? err.message : 'Voice transcription failed.'
          );
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicError(
        'Microphone permission denied. Please allow mic access in your browser bar.'
      );
    }
  };

  const sendMessage = async (
    textOverride?: string,
    autoSpeakReply = false,
    materialIdOverride?: string
  ) => {
    unlockAudioPlayback();
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    if (!textOverride) setInput('');
    setSending(true);
    setMicError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    onAppendMessages([userMsg]);

    try {
      const matId = materialIdOverride ?? selectedMaterialId;
      const mat = materials.find((m) => m.id === matId);

      const res = await askTutor({
        settings,
        history: [...messages, userMsg],
        userMessage: content,
        examName,
        weakTopics: weakAreas.filter((w) => w.accuracy < 75).map((w) => w.topic),
        materialContext: mat?.content,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.data,
        timestamp: new Date().toISOString(),
      };
      onAppendMessages([assistantMsg]);

      if ((autoSpeakReply || viewMode === 'voice') && voiceEnabled) {
        speakText(assistantMsg.id, assistantMsg.content);
      }
    } catch {
      onAppendMessages([
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Voxa is briefly busy right now — please wait a few seconds and try again!',
          timestamp: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleAudioRecap = () => {
    const weakList = weakAreas
      .filter((w) => w.accuracy < 80)
      .map((w) => `${w.topic} (${w.accuracy}%)`)
      .join(', ');
    const prompt = weakList
      ? `Give me a lively, clear 45-second spoken weak-topic recap covering: ${weakList}. Focus on the key rules I must remember for ${examName}.`
      : `Give me a lively 45-second spoken high-yield recap of the most tested concepts in ${examName}.`;
    void sendMessage(prompt, true);
  };

  const renderFormattedContent = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} className="h-2" />;

      const isCallout = trimmed.startsWith('>');
      const cleanLine = isCallout ? trimmed.replace(/^>\s*/, '') : line;

      const parts = cleanLine
        .split(/(\*\*.*?\*\*|\*[^*]+?\*)/g)
        .map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={pIdx} className="italic">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <span key={pIdx}>{part}</span>;
        });

      if (isCallout) {
        return (
          <div
            key={i}
            className="mt-2 pl-3 py-1.5 border-l-2 border-indigo-400 text-xs opacity-90"
          >
            {parts}
          </div>
        );
      }

      return (
        <p key={i} className="leading-relaxed">
          {parts}
        </p>
      );
    });
  };

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-stone-200/90 shadow-xs';

  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');
  const latestUserMsg = [...messages].reverse().find((m) => m.role === 'user');

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <VoxaMascot
            mood={
              recording
                ? 'happy'
                : sending || transcribing
                ? 'thinking'
                : speakingId
                ? 'speaking'
                : 'happy'
            }
            attitude={settings.tutorAttitude}
            size="sm"
          />
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              Talk with Voxa
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lively neural voice • Whisper Large v3 speech detection • Joke, chat, or study
            </p>
          </div>
        </div>

        {/* Mode Toggle + Attitude + Voice Pickers */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex p-1 rounded-xl border ${
              darkMode
                ? 'bg-slate-900 border-slate-800'
                : 'bg-white border-stone-200'
            }`}
          >
            <button
              onClick={() => setViewMode('voice')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'voice'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Live Voice
            </button>
            <button
              onClick={() => setViewMode('chat')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'chat'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Text Chat
            </button>
          </div>

          <select
            aria-label="Language"
            value={settings.tutorLanguage || 'english'}
            onChange={(e) => {
              const lang = e.target.value as TutorLanguageId;
              const patch: Partial<AppSettings> = { tutorLanguage: lang };
              if (
                (lang === 'taglish' || lang === 'tagalog' || lang === 'conyo') &&
                settings.voxaVoice !== 'Blessica' &&
                settings.voxaVoice !== 'Angelo'
              ) {
                patch.voxaVoice = 'Blessica';
              }
              onUpdateSettings(patch);
            }}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-200'
                : 'bg-white border-stone-200 text-slate-700'
            }`}
          >
            {TUTOR_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.emoji} {l.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Voxa Voice"
            value={settings.voxaVoice || 'Puck'}
            onChange={(e) =>
              onUpdateSettings({ voxaVoice: e.target.value as VoxaVoiceId })
            }
            className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-200'
                : 'bg-white border-stone-200 text-slate-700'
            }`}
          >
            {VOXA_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.emoji} Voice: {v.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Voxa Tutor Attitude"
            value={settings.tutorAttitude || 'encouraging'}
            onChange={(e) =>
              onUpdateSettings({
                tutorAttitude: e.target.value as TutorAttitudeId,
              })
            }
            className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-200'
                : 'bg-white border-stone-200 text-slate-700'
            }`}
          >
            {TUTOR_ATTITUDES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Attitude Inline Bar */}
      {settings.tutorAttitude === 'custom' && (
        <div
          className={`rounded-2xl border-2 px-4 py-2.5 flex items-center gap-2.5 ${cardClass}`}
        >
          <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 shrink-0">
            ✨ Custom Vibe:
          </span>
          <input
            type="text"
            value={settings.customAttitude || ''}
            onChange={(e) => onUpdateSettings({ customAttitude: e.target.value })}
            placeholder="e.g., Speak in funny Taglish like a supportive kuya/ate reviewing for boards..."
            className="flex-1 bg-transparent text-xs focus:outline-none"
          />
        </div>
      )}

      {micError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {micError}
        </div>
      )}

      {/* ---------------- LIVE VOICE HANGOUT MODE ---------------- */}
      {viewMode === 'voice' ? (
        <div
          className={`rounded-3xl border-2 p-6 sm:p-8 flex flex-col items-center text-center space-y-6 ${cardClass}`}
        >
          {/* Glowing Mascot Stage */}
          <div className="relative flex items-center justify-center py-2">
            {(recording || speakingId) && (
              <span
                className={`absolute w-36 h-36 rounded-full animate-ping opacity-20 ${
                  recording ? 'bg-rose-500' : 'bg-indigo-500'
                }`}
              />
            )}
            <div
              className={`relative p-4 rounded-full border-4 transition-all ${
                recording
                  ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 scale-105'
                  : speakingId
                  ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 scale-105'
                  : darkMode
                  ? 'border-slate-800 bg-slate-800/50'
                  : 'border-stone-200 bg-stone-50'
              }`}
            >
              <VoxaMascot
                mood={
                  recording
                    ? 'happy'
                    : sending || transcribing
                    ? 'thinking'
                    : speakingId
                    ? 'speaking'
                    : 'happy'
                }
                attitude={settings.tutorAttitude}
                size="lg"
              />
            </div>
          </div>

          {/* Live Status Text */}
          <div className="space-y-1 max-w-lg">
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {recording
                ? '🎙️ Listening to you... tap again when done!'
                : transcribing
                ? '✨ Whisper is reading your words...'
                : sending
                ? `💭 Voxa (${currentAttitude.option.label}) is thinking...`
                : speakingId
                ? `🔊 Voxa (${settings.voxaVoice || 'Puck'}) is talking...`
                : `Ready to chat • ${currentAttitude.option.emoji} ${currentAttitude.option.label}`}
            </div>

            {latestUserMsg && (
              <p className="text-xs text-slate-400 italic">
                You said: &ldquo;{latestUserMsg.content}&rdquo;
              </p>
            )}
          </div>

          {/* Giant Tactile Push-to-Talk Button */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={transcribing || sending}
              onClick={() => void toggleWhisperRecording(true)}
              className={`btn-3d px-8 py-4 rounded-2xl font-display font-extrabold text-base border-b-4 flex items-center gap-3 shadow-lg transition-all disabled:opacity-60 ${
                recording
                  ? 'bg-rose-600 hover:bg-rose-500 border-rose-800 text-white shadow-rose-500/25'
                  : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-800 text-white shadow-indigo-600/25'
              }`}
            >
              {transcribing || sending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {transcribing ? 'Detecting Words...' : 'Thinking...'}
                </>
              ) : recording ? (
                <>
                  <Square className="w-5 h-5 fill-current" />
                  Stop &amp; Send
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" />
                  Tap to Talk
                </>
              )}
            </button>

            {speakingId && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeakingId(null);
                }}
                className="btn-3d px-5 py-4 rounded-2xl border-2 border-b-4 border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-sm flex items-center gap-2"
              >
                <Square className="w-4 h-4 fill-current text-rose-500" />
                Stop Voice
              </button>
            )}
          </div>

          {/* Latest Voxa Spoken Bubble */}
          {latestAssistantMsg && (
            <div
              className={`w-full max-w-xl rounded-2xl border p-4 text-left text-sm space-y-2 ${
                darkMode
                  ? 'bg-slate-800/70 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Voxa
                </span>
                <button
                  onClick={() =>
                    speakText(latestAssistantMsg.id, latestAssistantMsg.content)
                  }
                  className="flex items-center gap-1 text-slate-500 hover:text-indigo-600"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Replay
                </button>
              </div>
              <div className="leading-relaxed">
                {renderFormattedContent(latestAssistantMsg.content)}
              </div>
            </div>
          )}

          {/* Fun Conversation Starters */}
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                disabled={sending || recording}
                onClick={() => void sendMessage(q, true)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                    : 'bg-stone-50 border-stone-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* ---------------- TEXT + VOICE CHAT MODE ---------------- */
        <div className="flex flex-col h-[calc(100vh-14rem)] max-h-[680px] space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {materials.length > 0 && (
                <select
                  value={selectedMaterialId}
                  onChange={(e) => setSelectedMaterialId(e.target.value)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-slate-200'
                      : 'bg-white border-stone-200 text-slate-700'
                  }`}
                >
                  <option value="">General syllabus</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      Context: {m.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={handleAudioRecap}
                disabled={sending}
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Headphones className="w-3.5 h-3.5" />
                Audio Weak-Topic Recap
              </button>
            </div>
            <button
              onClick={onClearChat}
              title="Clear conversation"
              className={`p-2 rounded-xl border text-slate-400 hover:text-rose-500 ${
                darkMode
                  ? 'border-slate-800 bg-slate-900'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Transcript */}
          <div
            className={`flex-1 rounded-2xl border-2 p-4 sm:p-5 overflow-y-auto space-y-4 ${cardClass}`}
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSpeaking = speakingId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-bl-sm'
                        : darkMode
                        ? 'bg-slate-800/90 text-slate-100 rounded-bl-sm'
                        : 'bg-stone-100 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {!isUser && (
                      <div className="flex items-center justify-between gap-4 pb-0.5">
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Voxa
                        </span>
                        {voiceEnabled && (
                          <button
                            onClick={() => speakText(msg.id, msg.content)}
                            className="text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 flex items-center gap-1"
                          >
                            {isSpeaking ? (
                              <>
                                <Square className="w-3 h-3 fill-current" /> Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" /> Listen
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                    <div>{renderFormattedContent(msg.content)}</div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div
                  className={`rounded-2xl rounded-bl-sm px-4 py-3 text-xs font-medium flex items-center gap-2 ${
                    darkMode
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-stone-100 text-slate-600'
                  }`}
                >
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                  Voxa is thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer with Whisper Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className={`rounded-2xl border-2 p-2 flex items-center gap-2 ${cardClass}`}
          >
            <button
              type="button"
              disabled={transcribing}
              onClick={() => void toggleWhisperRecording(false)}
              title={
                recording
                  ? 'Stop recording & transcribe with Whisper'
                  : 'Speak with Whisper Large v3'
              }
              className={`p-2.5 rounded-xl transition-colors ${
                recording
                  ? 'bg-rose-500 text-white animate-pulse'
                  : darkMode
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-500 hover:bg-stone-100 hover:text-slate-800'
              }`}
            >
              {transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : recording ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Chat, joke around, or ask Voxa anything about your exam..."
              className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
            />

            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
