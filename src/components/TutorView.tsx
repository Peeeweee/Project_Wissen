import React, { useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { getAttitudeConfig, TUTOR_ATTITUDES } from '../data/tutorAttitudes';
import { askTutor } from '../services/aiService';
import { speakAsVoxa, stopSpeaking } from '../services/speechService';
import type {
  AppSettings,
  ChatMessage,
  StudyMaterial,
  TutorAttitudeId,
  WeakArea,
} from '../types';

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
  'Give me a 60-second weak-topic recap',
  'Quiz me interactively with 1 question at a time',
  'Explain the hardest concept in my syllabus with an analogy',
  'Share the top 5 exam-day traps to avoid',
];

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[-•]\s*/g, '')
    .trim();
}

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
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [selectedMaterialId, setSelectedMaterialId] = useState(
    initialMaterialId || ''
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<unknown>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (initialMaterialId) {
      setSelectedMaterialId(initialMaterialId);
    }
    if (initialPrompt) {
      const promptToSend = initialPrompt;
      onClearInitialIntent();
      void sendMessage(promptToSend, false, initialMaterialId);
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

    speakAsVoxa(text, {
      rate: currentAttitude.option.speechRate,
      pitch: currentAttitude.option.speechPitch,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
    });
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      alert('Voice input is supported in Chrome, Edge, and Safari browsers.');
      return;
    }

    if (listening && recognitionRef.current) {
      (recognitionRef.current as { stop: () => void }).stop();
      setListening(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const sendMessage = async (
    textOverride?: string,
    autoSpeakReply = false,
    materialIdOverride?: string
  ) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    if (!textOverride) setInput('');
    setSending(true);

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

      if (autoSpeakReply && voiceEnabled) {
        speakText(assistantMsg.id, assistantMsg.content);
      }
    } catch {
      onAppendMessages([
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Voxa is briefly busy right now — please wait a few seconds and send your question again, or switch to another AI Brain in Settings.',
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
      ? `Give me an energetic, clear 45-second spoken weak-topic recap covering: ${weakList}. Focus on the key rules I must remember for ${examName}.`
      : `Give me an energetic 45-second spoken high-yield recap of the most tested concepts in ${examName}.`;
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
    : 'bg-white border-slate-200/80 shadow-xs';

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] lg:h-[calc(100vh-4rem)] max-h-[860px] space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              Voxa AI Tutor
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              1-on-1 explanations, voice recaps & exam coaching for {examName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {TUTOR_ATTITUDES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.label}
              </option>
            ))}
          </select>

          {materials.length > 0 && (
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className={`px-3 py-2 rounded-xl border text-xs font-medium ${
                darkMode
                  ? 'bg-slate-900 border-slate-700 text-slate-200'
                  : 'bg-white border-slate-200 text-slate-700'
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
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <Headphones className="w-3.5 h-3.5" />
            Audio Weak-Topic Recap
          </button>

          <button
            onClick={onClearChat}
            title="Clear conversation"
            className={`p-2 rounded-xl border text-slate-400 hover:text-rose-500 ${
              darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
            }`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional Custom Attitude Inline Bar */}
      {settings.tutorAttitude === 'custom' && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 shrink-0 ${cardClass}`}
        >
          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
            ✨ Custom Vibe:
          </span>
          <input
            type="text"
            value={settings.customAttitude || ''}
            onChange={(e) => onUpdateSettings({ customAttitude: e.target.value })}
            placeholder="e.g., Speak in friendly Taglish like a supportive kuya/ate reviewing for boards..."
            className="flex-1 bg-transparent text-xs focus:outline-none"
          />
        </div>
      )}

      {/* Chat Transcript */}
      <div
        className={`flex-1 rounded-2xl border p-4 sm:p-5 overflow-y-auto space-y-4 ${cardClass}`}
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
                    : 'bg-slate-100/90 text-slate-800 rounded-bl-sm'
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
                        title={isSpeaking ? 'Stop audio' : 'Listen aloud'}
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
                darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              Voxa is thinking...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            disabled={sending}
            onClick={() => void sendMessage(q)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-indigo-500'
                : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
            }`}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className={`rounded-2xl border p-2 flex items-center gap-2 shrink-0 ${cardClass}`}
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          title={listening ? 'Stop listening' : 'Speak your question'}
          className={`p-2.5 rounded-xl transition-colors ${
            listening
              ? 'bg-rose-500 text-white animate-pulse'
              : darkMode
              ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Voxa anything about your exam, a formula, or a missed question..."
          className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
        />

        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
};
