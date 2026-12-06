import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  Mic,
  Play,
  SkipForward,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { getAttitudeConfig } from '../data/tutorAttitudes';
import { gradeFeynmanExplanation } from '../services/aiService';
import {
  speakAsVoxa,
  stopSpeaking,
  transcribeAudioBlob,
  unlockAudioPlayback,
} from '../services/speechService';
import { startVadRecording, type VadRecorderHandle } from '../services/vadRecorder';
import type { AppSettings, Flashcard } from '../types';
import { VoxaMascot } from './VoxaMascot';

interface CommuteAudioModeProps {
  cards: Flashcard[];
  examName: string;
  settings: AppSettings;
  darkMode: boolean;
  onRateFlashcard: (
    cardId: string,
    rating: 'again' | 'hard' | 'good' | 'easy'
  ) => void;
}

type CommutePhase =
  | 'idle'
  | 'reading-front'
  | 'listening'
  | 'grading'
  | 'feedback';

export const CommuteAudioMode: React.FC<CommuteAudioModeProps> = ({
  cards,
  examName,
  settings,
  darkMode,
  onRateFlashcard,
}) => {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<CommutePhase>('idle');
  const [cardIdx, setCardIdx] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [lastResult, setLastResult] = useState<{
    passed: boolean;
    score: number;
    feedback: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runningRef = useRef(false);
  const vadRef = useRef<VadRecorderHandle | null>(null);

  const activeCard = cards.length > 0 ? cards[cardIdx % cards.length] : undefined;
  const attitudeCfg = getAttitudeConfig(
    settings.tutorAttitude,
    settings.customAttitude,
    settings.allowSpicyBanter
  );

  const stopAll = () => {
    runningRef.current = false;
    setRunning(false);
    setPhase('idle');
    setAudioLevel(0);
    stopSpeaking();
    vadRef.current?.cancel();
    vadRef.current = null;
  };

  useEffect(() => {
    return () => {
      runningRef.current = false;
      stopSpeaking();
      vadRef.current?.cancel();
    };
  }, []);

  const runCardCycle = async (idx: number) => {
    if (!runningRef.current || cards.length === 0) return;
    const card = cards[idx % cards.length];
    setCardIdx(idx % cards.length);
    setTranscript('');
    setLastResult(null);
    setError(null);
    setPhase('reading-front');

    await speakAsVoxa(card.front, {
      voice: settings.voxaVoice,
      rate: attitudeCfg.option.speechRate,
      pitch: attitudeCfg.option.speechPitch,
      kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
      onAudioLevel: setAudioLevel,
    });

    if (!runningRef.current) return;

    // Auto-open microphone for hands-free spoken answer
    setPhase('listening');
    try {
      const handle = await startVadRecording({
        autoStopOnSilence: true,
        silenceDurationMs: 1400,
        lang: settings.tutorLanguage === 'english' ? 'en-US' : 'fil-PH',
        onMicLevel: (lvl: number) => setAudioLevel(lvl),
        onComplete: async (blob: Blob, liveTranscript?: string) => {
          vadRef.current = null;
          if (!runningRef.current) return;
          setPhase('grading');
          setAudioLevel(0);
          try {
            const spoken =
              (liveTranscript && liveTranscript.trim()) ||
              (await transcribeAudioBlob(blob, settings.tutorLanguage));
            if (!runningRef.current) return;
            setTranscript(spoken || '(No speech detected)');

            if (!spoken.trim()) {
              // Reveal the real answer aloud and mark 'again'
              const reveal = `The answer is: ${card.back}`;
              setLastResult({ passed: false, score: 0, feedback: reveal });
              onRateFlashcard(card.id, 'again');
              setPhase('feedback');
              await speakAsVoxa(reveal, {
                voice: settings.voxaVoice,
                rate: attitudeCfg.option.speechRate,
                pitch: attitudeCfg.option.speechPitch,
                kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
                onAudioLevel: setAudioLevel,
              });
            } else {
              const graded = await gradeFeynmanExplanation({
                settings,
                topic: `${card.topic} — Question: ${card.front} | Expected Answer: ${card.back}`,
                examName,
                studentExplanation: spoken,
              });
              if (!runningRef.current) return;
              const passed = graded.data.score >= 70;
              setLastResult({
                passed,
                score: graded.data.score,
                feedback: graded.data.spokenFeedback,
              });
              onRateFlashcard(card.id, passed ? 'good' : 'again');
              setPhase('feedback');
              await speakAsVoxa(graded.data.spokenFeedback, {
                voice: settings.voxaVoice,
                rate: attitudeCfg.option.speechRate,
                pitch: attitudeCfg.option.speechPitch,
                kaggleTtsUrl: settings.kaggleTtsUrl || undefined,
                onAudioLevel: setAudioLevel,
              });
            }

            if (runningRef.current) {
              window.setTimeout(() => {
                if (runningRef.current) void runCardCycle(idx + 1);
              }, 700);
            }
          } catch (err) {
            if (!runningRef.current) return;
            setError(
              err instanceof Error
                ? err.message
                : 'Could not grade spoken answer.'
            );
            stopAll();
          }
        },
      });
      vadRef.current = handle;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Microphone access is required for Commute Mode.'
      );
      stopAll();
    }
  };

  const handleStart = () => {
    if (cards.length === 0) return;
    unlockAudioPlayback();
    runningRef.current = true;
    setRunning(true);
    void runCardCycle(cardIdx);
  };

  const cardBg = darkMode
    ? 'bg-[#131826] border-slate-800'
    : 'bg-white border-stone-200';

  if (cards.length === 0) {
    return (
      <div className={`rounded-3xl border p-8 text-center text-sm text-slate-400 ${cardBg}`}>
        Add or import flashcards first to launch Commute Hands-Free Audio Drill!
      </div>
    );
  }

  return (
    <div className={`rounded-3xl border-2 p-6 sm:p-8 max-w-xl mx-auto text-center space-y-5 ${cardBg}`}>
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-extrabold">
        <Headphones className="w-3.5 h-3.5" />
        Commute Hands-Free Audio Drill • Card {(cardIdx % cards.length) + 1} of {cards.length}
      </div>

      <div className="flex justify-center">
        <VoxaMascot
          mood={
            phase === 'grading'
              ? 'thinking'
              : phase === 'reading-front' || phase === 'feedback'
              ? 'speaking'
              : lastResult
              ? lastResult.passed
                ? 'celebrate'
                : 'oops'
              : 'happy'
          }
          attitude={settings.tutorAttitude}
          audioLevel={audioLevel}
          size="lg"
        />
      </div>

      {activeCard && (
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-500">
            {activeCard.topic}
          </div>
          <h2 className="font-display font-extrabold text-lg sm:text-xl leading-snug">
            {activeCard.front}
          </h2>
        </div>
      )}

      {/* Live Phase Status Pill */}
      <div className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
        {phase === 'idle' && 'Tap Start — Voxa reads the card, listens to your answer, grades it, and advances automatically.'}
        {phase === 'reading-front' && (
          <>
            <Volume2 className="w-4 h-4 text-indigo-500 animate-pulse" />
            Voxa is reading the question...
          </>
        )}
        {phase === 'listening' && (
          <>
            <Mic className="w-4 h-4 text-rose-500 animate-pulse" />
            Speak your answer out loud now...
          </>
        )}
        {phase === 'grading' && (
          <>
            <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
            Grading your spoken recall...
          </>
        )}
        {phase === 'feedback' && lastResult && (
          <span
            className={`inline-flex items-center gap-1.5 ${
              lastResult.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {lastResult.passed ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
            {lastResult.score}% • Auto-rated SM-2 ({lastResult.passed ? 'Good' : 'Again'})
          </span>
        )}
      </div>

      {transcript && (
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs text-slate-700 dark:text-slate-200">
          <strong>You said:</strong> &ldquo;{transcript}&rdquo;
        </div>
      )}

      {lastResult && (
        <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800 text-xs text-left leading-relaxed">
          {lastResult.feedback}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Big Lock-Screen-Friendly Controls */}
      <div className="flex items-center justify-center gap-3 pt-2">
        {!running ? (
          <button
            type="button"
            onClick={handleStart}
            className="btn-3d px-8 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-base flex items-center gap-2 shadow-lg shadow-indigo-600/25"
          >
            <Play className="w-5 h-5 fill-current" />
            Start Commute Drill
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={stopAll}
              className="btn-3d px-6 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 border-b-4 border-rose-800 text-white font-display font-extrabold text-sm flex items-center gap-2"
            >
              <Square className="w-4 h-4 fill-current" />
              Stop Drill
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                vadRef.current?.cancel();
                vadRef.current = null;
                void runCardCycle(cardIdx + 1);
              }}
              className={`px-5 py-3.5 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                  : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
              }`}
            >
              <SkipForward className="w-4 h-4" />
              Skip Card
            </button>
          </>
        )}
      </div>
    </div>
  );
};
