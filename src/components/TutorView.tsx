import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GraduationCap,
  Headphones,
  Loader2,
  MessageSquare,
  Mic,
  PhoneCall,
  Radio,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  getAttitudeConfig,
  getRecommendedVoiceForLanguage,
  TUTOR_ATTITUDES,
  TUTOR_LANGUAGES,
  VOXA_VOICES,
} from '../data/tutorAttitudes';
import {
  askTutor,
  gradeFeynmanExplanation,
  type FeynmanGradeResult,
} from '../services/aiService';
import {
  speakAsVoxa,
  stopSpeaking,
  transcribeAudioBlob,
  unlockAudioPlayback,
} from '../services/speechService';
import { startVadRecording, type VadRecorderHandle } from '../services/vadRecorder';
import type {
  AppSettings,
  ChatMessage,
  FeynmanAttempt,
  StudyMaterial,
  TutorAttitudeId,
  TutorLanguageId,
  VoxaVoiceId,
  WeakArea,
} from '../types';
import { RichContent } from './RichContent';
import { VoxaMascot } from './VoxaMascot';

interface TutorViewProps {
  messages: ChatMessage[];
  settings: AppSettings;
  examName: string;
  courseId?: string;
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
  onRecordFeynmanAttempt?: (attempt: FeynmanAttempt) => void;
  onDrillTopic?: (topic: string, title?: string) => void;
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
  courseId,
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
  onRecordFeynmanAttempt,
  onDrillTopic,
}) => {
  const [viewMode, setViewMode] = useState<'voice' | 'feynman' | 'chat'>('voice');
  const [justTalkMode, setJustTalkMode] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [selectedMaterialId, setSelectedMaterialId] = useState(
    initialMaterialId || ''
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recording, setRecording] = useState(false);
  const [speechDetected, setSpeechDetected] = useState(false);
  const [liveCaption, setLiveCaption] = useState('');
  const [speedStats, setSpeedStats] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [handsFreeActive, setHandsFreeActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  // Feynman "Teach Voxa Back" state
  const [feynmanTopic, setFeynmanTopic] = useState(
    weakAreas[0]?.topic || examName
  );
  const [feynmanInput, setFeynmanInput] = useState('');
  const [feynmanGrading, setFeynmanGrading] = useState(false);
  const [feynmanResult, setFeynmanResult] = useState<FeynmanGradeResult | null>(
    null
  );

  const endRef = useRef<HTMLDivElement>(null);
  const vadHandleRef = useRef<VadRecorderHandle | null>(null);
  const handsFreeActiveRef = useRef(false);
  const viewModeRef = useRef(viewMode);

  useEffect(() => {
    handsFreeActiveRef.current = handsFreeActive;
  }, [handsFreeActive]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      handsFreeActiveRef.current = false;
      vadHandleRef.current?.cancel();
      stopSpeaking();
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
    settings.customAttitude,
    settings.allowSpicyBanter
  );

  const speakText = (
    id: string,
    text: string,
    onDoneCallback?: () => void
  ) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      setAudioLevel(0);
      return;
    }

    void speakAsVoxa(text, {
      voice: settings.voxaVoice || 'Zephyr',
      styleDirection: currentAttitude.option.voiceStyle,
      rate: currentAttitude.option.speechRate,
      pitch: currentAttitude.option.speechPitch,
      kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
      onStart: () => setSpeakingId(id),
      onAudioLevel: (lvl) => setAudioLevel(lvl),
      onEnd: () => {
        setSpeakingId(null);
        setAudioLevel(0);
        onDoneCallback?.();
      },
    });
  };

  const stopAllVoiceLoop = () => {
    setHandsFreeActive(false);
    handsFreeActiveRef.current = false;
    vadHandleRef.current?.cancel();
    vadHandleRef.current = null;
    setRecording(false);
    setSpeechDetected(false);
    setAudioLevel(0);
    stopSpeaking();
    setSpeakingId(null);
  };

  /** Start recording with optional automatic silence detection (Hands-Free VAD) */
  const startListening = async (mode: 'voice-call' | 'chat-dictate' | 'feynman') => {
    unlockAudioPlayback();
    setMicError(null);

    if (recording && vadHandleRef.current) {
      vadHandleRef.current.stopNow();
      setRecording(false);
      setSpeechDetected(false);
      return;
    }

    stopSpeaking();
    setSpeakingId(null);

    const useAutoStop = mode === 'voice-call' && handsFree;
    if (mode === 'voice-call' && handsFree) {
      setHandsFreeActive(true);
      handsFreeActiveRef.current = true;
    }

    try {
      setRecording(true);
      setSpeechDetected(false);
      setLiveCaption('');
      setSpeedStats(null);

      const handle = await startVadRecording({
        autoStopOnSilence: useAutoStop,
        silenceDurationMs: 1250,
        lang:
          settings.tutorLanguage === 'tagalog' ||
          settings.tutorLanguage === 'taglish'
            ? 'fil-PH'
            : 'en-US',
        onMicLevel: (lvl) => setAudioLevel(lvl),
        onLiveTranscript: (txt) => {
          setLiveCaption(txt);
          setSpeechDetected(true);
        },
        onSpeechDetected: () => setSpeechDetected(true),
        onEmpty: () => {
          setRecording(false);
          setSpeechDetected(false);
          setLiveCaption('');
          setAudioLevel(0);
          if (mode === 'voice-call' && handsFreeActiveRef.current) {
            setMicError('Mic captured silence — check your browser mic input or type below.');
            setHandsFreeActive(false);
            handsFreeActiveRef.current = false;
          } else {
            setMicError(
              'Mic captured silence (no voice detected). Check Brave mic permissions/input device, or type below!'
            );
          }
        },
        onComplete: async (blob, liveTranscript) => {
          setRecording(false);
          setSpeechDetected(false);
          setAudioLevel(0);
          vadHandleRef.current = null;

          const sttStart = performance.now();
          let transcript = (liveTranscript || '').trim();
          let sttMs = 0;

          if (!transcript) {
            setTranscribing(true);
            try {
              transcript = await transcribeAudioBlob(
                blob,
                settings.tutorLanguage
              );
              sttMs = Math.round(performance.now() - sttStart);
            } catch (err) {
              setMicError(
                err instanceof Error ? err.message : 'Voice transcription failed.'
              );
              setHandsFreeActive(false);
              handsFreeActiveRef.current = false;
              setTranscribing(false);
              return;
            } finally {
              setTranscribing(false);
            }
          }

          setLiveCaption('');
          if (!transcript) {
            setMicError("Couldn't catch any words — try speaking closer to your mic.");
            setHandsFreeActive(false);
            handsFreeActiveRef.current = false;
            return;
          }

          if (mode === 'voice-call') {
            void sendMessage(transcript, true, undefined, sttMs);
          } else if (mode === 'feynman') {
            setFeynmanInput(transcript);
            void handleFeynmanGrade(transcript);
          } else {
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        },
      });

      vadHandleRef.current = handle;
    } catch {
      setRecording(false);
      setHandsFreeActive(false);
      handsFreeActiveRef.current = false;
      setMicError(
        'Microphone permission denied. Please allow mic access in your browser bar.'
      );
    }
  };

  const sendMessage = async (
    textOverride?: string,
    autoSpeakReply = false,
    materialIdOverride?: string,
    sttMs?: number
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

    const aiStart = performance.now();
    try {
      const matId = materialIdOverride ?? selectedMaterialId;
      const mat = materials.find((m) => m.id === matId);

      const res = await askTutor({
        settings,
        history: [...messages, userMsg],
        userMessage: content,
        examName,
        weakTopics: weakAreas.filter((w) => w.accuracy < 75).map((w) => w.topic),
        materialContext: justTalkMode ? undefined : mat?.content,
        casualHangout: justTalkMode,
      });

      const aiMs = Math.round(performance.now() - aiStart);

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.data,
        timestamp: new Date().toISOString(),
      };

      if ((autoSpeakReply || viewModeRef.current === 'voice') && voiceEnabled) {
        const ttsStart = performance.now();
        let revealed = false;
        const revealMessage = () => {
          if (revealed) return;
          revealed = true;
          onAppendMessages([assistantMsg]);
          setSending(false);
        };

        void speakAsVoxa(assistantMsg.content, {
          voice: settings.voxaVoice || 'Zephyr',
          styleDirection: currentAttitude.option.voiceStyle,
          rate: currentAttitude.option.speechRate,
          pitch: currentAttitude.option.speechPitch,
          kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
          onStart: () => {
            const ttsMs = Math.round(performance.now() - ttsStart);
            revealMessage();
            setSpeakingId(assistantMsg.id);
            const sttLabel =
              sttMs !== undefined ? `STT ${(sttMs / 1000).toFixed(1)}s • ` : '';
            setSpeedStats(
              `⚡ ${sttLabel}AI ${(aiMs / 1000).toFixed(1)}s • Voice ${(ttsMs / 1000).toFixed(1)}s`
            );
          },
          onAudioLevel: (lvl) => setAudioLevel(lvl),
          onEnd: () => {
            revealMessage();
            setSpeakingId(null);
            setAudioLevel(0);
            if (handsFreeActiveRef.current && viewModeRef.current === 'voice') {
              setTimeout(() => {
                if (handsFreeActiveRef.current && viewModeRef.current === 'voice') {
                  void startListening('voice-call');
                }
              }, 350);
            }
          },
        });
        return;
      } else {
        onAppendMessages([assistantMsg]);
        setSpeedStats(`⚡ AI ${(aiMs / 1000).toFixed(1)}s`);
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
      setHandsFreeActive(false);
      handsFreeActiveRef.current = false;
    } finally {
      setSending(false);
    }
  };

  const handleFeynmanGrade = async (explanationOverride?: string) => {
    unlockAudioPlayback();
    const text = (explanationOverride ?? feynmanInput).trim();
    if (!text || feynmanGrading) return;

    setFeynmanGrading(true);
    setFeynmanResult(null);
    setMicError(null);

    try {
      const gradedTopic = feynmanTopic.trim() || examName;
      const res = await gradeFeynmanExplanation({
        settings,
        topic: gradedTopic,
        examName,
        studentExplanation: text,
      });
      setFeynmanResult(res.data);
      onRecordFeynmanAttempt?.({
        id: `feyn-${Date.now()}`,
        courseId,
        topic: gradedTopic,
        score: res.data.score,
        verdict: res.data.verdict,
        nailedPoints: res.data.nailedPoints,
        missedPoints: res.data.missedPoints,
        createdAt: new Date().toISOString(),
      });
      if (voiceEnabled && res.data.spokenFeedback) {
        speakText(`feyn-${Date.now()}`, res.data.spokenFeedback);
      }
    } catch {
      setMicError('Could not grade right now—please try again.');
    } finally {
      setFeynmanGrading(false);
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

  const renderFormattedContent = (text: string) => (
    <RichContent content={text} />
  );

  const cardClass = darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/20'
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
                : sending || transcribing || feynmanGrading
                ? 'thinking'
                : speakingId
                ? 'speaking'
                : 'happy'
            }
            attitude={settings.tutorAttitude}
            audioLevel={audioLevel}
            size="sm"
          />
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              Talk with Voxa
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hands-free voice call • Teach Voxa Back • Fast Groq + Whisper Large v3
            </p>
          </div>
        </div>

        {/* 3-Mode Toggle + Language + Voice + Attitude */}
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
              Live Call
            </button>
            <button
              onClick={() => {
                stopAllVoiceLoop();
                setViewMode('feynman');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'feynman'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Teach Voxa
            </button>
            <button
              onClick={() => {
                stopAllVoiceLoop();
                setViewMode('chat');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'chat'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
            </button>
          </div>

          <select
            aria-label="Language"
            value={settings.tutorLanguage || 'english'}
            onChange={(e) => {
              const lang = e.target.value as TutorLanguageId;
              onUpdateSettings({
                tutorLanguage: lang,
                voxaVoice: getRecommendedVoiceForLanguage(
                  lang,
                  settings.voxaVoice
                ),
              });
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
            value={settings.voxaVoice || 'Zephyr'}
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
                {v.emoji} {v.name}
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

      {/* ---------------- 1. HANDS-FREE LIVE VOICE CALL MODE ---------------- */}
      {viewMode === 'voice' && (
        <div
          className={`rounded-3xl border-2 p-6 sm:p-8 flex flex-col items-center text-center space-y-6 ${cardClass}`}
        >
          {/* Mode Pills: Just Talk (Hangout) + Hands-Free Auto-Listen */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setJustTalkMode((m) => !m)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all ${
                justTalkMode
                  ? 'bg-fuchsia-50 border-fuchsia-300 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:border-fuchsia-500/40 dark:text-fuchsia-300'
                  : darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-fuchsia-500'
                  : 'bg-stone-100 border-stone-200 text-slate-600 hover:border-fuchsia-300'
              }`}
            >
              <span>{justTalkMode ? '☕ Just Talk Mode: ON (No Exam Nagging!)' : '📚 Study Coach Mode • Switch to ☕ Just Talk'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !handsFree;
                setHandsFree(next);
                if (!next) {
                  setHandsFreeActive(false);
                  handsFreeActiveRef.current = false;
                }
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border flex items-center gap-1.5 transition-all ${
                handsFree
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                  : darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-400'
                  : 'bg-stone-100 border-stone-200 text-slate-500'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              Hands-Free: {handsFree ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Audio-Reactive Glowing Mascot Stage */}
          <div className="relative flex items-center justify-center py-2">
            <div
              style={{
                transform: `scale(${1 + audioLevel * 0.35})`,
                opacity: recording || speakingId ? 0.28 + audioLevel * 0.35 : 0,
              }}
              className={`absolute w-36 h-36 rounded-full transition-transform duration-75 pointer-events-none ${
                recording ? 'bg-rose-500' : 'bg-indigo-500'
              }`}
            />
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
                audioLevel={audioLevel}
                size="lg"
              />
            </div>
          </div>

          {/* Live Status Text */}
          <div className="space-y-1 max-w-lg">
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {recording
                ? handsFree
                  ? speechDetected
                    ? '🎙️ Hearing you! Pause when finished and I will reply...'
                    : '🎙️ Listening... start talking anytime!'
                  : '🎙️ Recording... tap Stop & Send when done!'
                : transcribing
                ? '✨ Whisper is detecting your words...'
                : sending
                ? `💭 Voxa (${currentAttitude.option.label}) is thinking...`
                : speakingId
                ? `🔊 Voxa is talking...`
                : `Ready to talk • ${currentAttitude.option.emoji} ${currentAttitude.option.label}`}
            </div>

            {latestUserMsg && (
              <p className="text-xs text-slate-400 italic">
                You said: &ldquo;{latestUserMsg.content}&rdquo;
              </p>
            )}
          </div>

          {/* Live Word-for-Word Transcription + Mic Signal Bar when recording */}
          {recording && (
            <div className="w-full max-w-md space-y-2">
              <div className="w-48 mx-auto h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-rose-500 transition-all duration-75"
                  style={{ width: `${Math.max(4, Math.round(audioLevel * 100))}%` }}
                />
              </div>
              <div
                className={`px-4 py-2.5 rounded-2xl border text-sm font-semibold min-h-[42px] flex items-center justify-center ${
                  darkMode
                    ? 'bg-slate-800/80 border-indigo-500/40 text-indigo-200'
                    : 'bg-indigo-50/70 border-indigo-200 text-indigo-900'
                }`}
              >
                {liveCaption ? (
                  <span>&ldquo;{liveCaption}&rdquo;</span>
                ) : (
                  <span className="text-xs text-slate-400">
                    {audioLevel > 0.05
                      ? '🎙️ Hearing your voice (Whisper will transcribe on Stop)...'
                      : 'Speak into your mic — words appear here live...'}
                  </span>
                )}
              </div>
            </div>
          )}

          {speedStats && !recording && (
            <div className="text-[11px] font-bold text-slate-400">
              {speedStats}
            </div>
          )}

          {/* Giant Tactile Call Button */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={transcribing || sending}
              onClick={() => void startListening('voice-call')}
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
                  {handsFree ? 'Send Now' : 'Stop & Send'}
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" />
                  {handsFree ? 'Start Hands-Free Call' : 'Tap to Talk'}
                </>
              )}
            </button>

            {(handsFreeActive || speakingId || recording) && (
              <button
                type="button"
                onClick={stopAllVoiceLoop}
                className="btn-3d px-5 py-4 rounded-2xl border-2 border-b-4 border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-sm flex items-center gap-2"
              >
                <Square className="w-4 h-4 fill-current text-rose-500" />
                End Call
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

          {/* Direct Type-or-Talk Conversation Bar right inside Live Call */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(undefined, true);
            }}
            className="w-full max-w-xl flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Or type to banter, joke, or ask Voxa right here..."
              className={`flex-1 px-4 py-2.5 rounded-2xl border-2 text-sm focus:outline-none focus:border-indigo-500 ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                  : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
              }`}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>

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
      )}

      {/* ---------------- 2. FEYNMAN "TEACH VOXA BACK" MODE ---------------- */}
      {viewMode === 'feynman' && (
        <div className={`rounded-3xl border-2 p-6 sm:p-8 space-y-6 ${cardClass}`}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <VoxaMascot
              mood={
                feynmanGrading
                  ? 'thinking'
                  : speakingId
                  ? 'speaking'
                  : feynmanResult
                  ? feynmanResult.score >= 80
                    ? 'celebrate'
                    : 'oops'
                  : 'happy'
              }
              attitude={settings.tutorAttitude}
              audioLevel={audioLevel}
              size="md"
            />
            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                🎓 Feynman Mastery Challenge
              </div>
              <h2 className="font-display font-extrabold text-xl">
                Teach Voxa Back Out Loud!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pretend Voxa is a total beginner—explain the concept in your own words (English or Taglish) and Voxa will grade your real understanding 0–100%.
              </p>
            </div>
          </div>

          {/* Topic Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Topic You&apos;re Explaining
            </label>
            <input
              type="text"
              value={feynmanTopic}
              onChange={(e) => setFeynmanTopic(e.target.value)}
              placeholder="e.g., Glycolysis, Action Potentials, Newton's 2nd Law..."
              className={`w-full px-4 py-3 rounded-2xl border-2 text-sm font-semibold focus:outline-none focus:border-indigo-500 ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-stone-50 border-stone-200 text-slate-900'
              }`}
            />
            {weakAreas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {weakAreas.slice(0, 4).map((w) => (
                  <button
                    key={w.topic}
                    type="button"
                    onClick={() => setFeynmanTopic(w.topic)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      feynmanTopic === w.topic
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300'
                        : 'bg-stone-50 border-stone-200 text-slate-600'
                    }`}
                  >
                    {w.topic} ({w.accuracy}%)
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Voice or Text Explanation */}
          <div className="space-y-3">
            <textarea
              rows={3}
              value={feynmanInput}
              onChange={(e) => setFeynmanInput(e.target.value)}
              placeholder="Tap 'Explain Out Loud' below or type your explanation here..."
              className={`w-full px-4 py-3 rounded-2xl border-2 text-sm focus:outline-none focus:border-indigo-500 ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                  : 'bg-stone-50 border-stone-200 text-slate-900 placeholder-slate-400'
              }`}
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={transcribing || feynmanGrading}
                onClick={() => void startListening('feynman')}
                className={`btn-3d px-6 py-3 rounded-2xl font-display font-extrabold text-sm border-b-4 flex items-center gap-2 text-white ${
                  recording
                    ? 'bg-rose-600 border-rose-800'
                    : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-800'
                }`}
              >
                {transcribing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Transcribing...
                  </>
                ) : recording ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    Stop &amp; Grade Me!
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    Explain Out Loud
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={feynmanGrading || !feynmanInput.trim()}
                onClick={() => void handleFeynmanGrade()}
                className="btn-3d px-5 py-3 rounded-2xl border-2 border-b-4 border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-extrabold text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {feynmanGrading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Grading...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    Grade Text Explanation
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Feynman Scorecard Result */}
          {feynmanResult && (
            <div
              className={`rounded-2xl border-2 p-5 space-y-4 ${
                darkMode
                  ? 'bg-slate-800/60 border-indigo-500/40'
                  : 'bg-indigo-50/40 border-indigo-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl font-display font-extrabold text-xl flex items-center justify-center text-white ${
                      feynmanResult.score >= 80
                        ? 'bg-emerald-500'
                        : feynmanResult.score >= 60
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                  >
                    {feynmanResult.score}%
                  </div>
                  <div>
                    <div className="font-display font-extrabold text-lg">
                      {feynmanResult.verdict}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Feynman Clarity &amp; Accuracy Score
                    </div>
                  </div>
                </div>

                <button
                  onClick={() =>
                    speakText('feyn-replay', feynmanResult.spokenFeedback)
                  }
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                  Replay Feedback
                </button>
              </div>

              <p className="text-sm leading-relaxed font-medium">
                {feynmanResult.spokenFeedback}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {feynmanResult.nailedPoints.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                    <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> What You Nailed
                    </div>
                    <ul className="text-xs space-y-1 text-emerald-900 dark:text-emerald-100 list-disc pl-4">
                      {feynmanResult.nailedPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {feynmanResult.missedPoints.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
                    <div className="text-xs font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Gaps to Fill
                    </div>
                    <ul className="text-xs space-y-1 text-amber-950 dark:text-amber-100 list-disc pl-4">
                      {feynmanResult.missedPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {onDrillTopic && (
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200/60 dark:border-indigo-500/20">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Mastery synced to your Weak Areas • Turn these gaps into a quick 5-question drill:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const baseTopic = feynmanTopic.trim() || examName;
                      const gapFocus =
                        feynmanResult.missedPoints.length > 0
                          ? `${baseTopic} (focus on: ${feynmanResult.missedPoints
                              .slice(0, 2)
                              .join('; ')})`
                          : baseTopic;
                      onDrillTopic(gapFocus, `Feynman Gap Drill: ${baseTopic}`);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Drill My Gaps (5 Qs)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ---------------- 3. TEXT + VOICE CHAT MODE ---------------- */}
      {viewMode === 'chat' && (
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
              onClick={() => void startListening('chat-dictate')}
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
