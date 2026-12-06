import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Gamepad2,
  Heart,
  Lightbulb,
  Loader2,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Shield,
  Shuffle,
  Snowflake,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  askTutor,
  generateTopicSummary,
  type TopicCramPoint,
  type TopicCramSummary,
} from '../services/aiService';
import { createShareableDeckLink } from '../services/shareService';
import {
  speakAsVoxa,
  stopSpeaking,
  unlockAudioPlayback,
} from '../services/speechService';
import type { AppSettings, Flashcard } from '../types';
import { ConfirmActionModal } from './ConfirmActionModal';
import { Detail3DCardModal } from './Detail3DCardModal';
import { VoxaMascot, type MascotMood } from './VoxaMascot';

interface GamifiedArenaProps {
  cards: Flashcard[];
  courseName: string;
  settings: AppSettings;
  darkMode: boolean;
  onRateFlashcard: (id: string, rating: 'again' | 'hard' | 'good' | 'easy') => void;
  onAskVoxa?: (prompt: string) => void;
}

type ArenaStage = 'setup' | 'playing' | 'results';
type DifficultyId = 'chill' | 'standard' | 'hardcore';
type PresetId = 'blitz' | 'classic' | 'chill' | 'survival' | 'custom';

interface ArenaOption {
  text: string;
  isCorrect: boolean;
}

const DIFFICULTY_CONFIG: Record<
  DifficultyId,
  { label: string; emoji: string; lives: number; mult: number; desc: string }
> = {
  chill: { label: 'Chill', emoji: '🧘', lives: 5, mult: 1, desc: '5 ❤️ • 1x pts' },
  standard: { label: 'Standard', emoji: '🎯', lives: 3, mult: 1.5, desc: '3 ❤️ • 1.5x pts' },
  hardcore: { label: 'Hardcore', emoji: '🔥', lives: 1, mult: 2.5, desc: '1 ❤️ • 2.5x pts' },
};

const TIMER_PRESETS = [
  { label: '10s', sec: 10 },
  { label: '20s', sec: 20 },
  { label: '30s', sec: 30 },
  { label: '45s', sec: 45 },
  { label: 'Off', sec: 0 },
];

const MODE_PRESETS: Array<{
  id: Exclude<PresetId, 'custom'>;
  emoji: string;
  title: string;
  subtitle: string;
  sec: number;
  difficulty: DifficultyId;
  count: number;
}> = [
  {
    id: 'blitz',
    emoji: '⚡',
    title: 'Quick Blitz',
    subtitle: '10s • 3 ❤️ • 10 Qs',
    sec: 10,
    difficulty: 'standard',
    count: 10,
  },
  {
    id: 'classic',
    emoji: '🎯',
    title: 'Classic Run',
    subtitle: '20s • 3 ❤️ • 15 Qs',
    sec: 20,
    difficulty: 'standard',
    count: 15,
  },
  {
    id: 'chill',
    emoji: '🧘',
    title: 'Chill Practice',
    subtitle: 'No Timer • 5 ❤️ • 10 Qs',
    sec: 0,
    difficulty: 'chill',
    count: 10,
  },
  {
    id: 'survival',
    emoji: '🔥',
    title: 'Survival',
    subtitle: '15s • 1 ❤️ • 20 Qs',
    sec: 15,
    difficulty: 'hardcore',
    count: 20,
  },
];

function buildOptionsForCard(card: Flashcard, allCards: Flashcard[]): ArenaOption[] {
  if (
    Array.isArray(card.choices) &&
    card.choices.length >= 2 &&
    typeof card.correctChoiceIndex === 'number' &&
    card.correctChoiceIndex >= 0 &&
    card.correctChoiceIndex < card.choices.length
  ) {
    return card.choices
      .map((text, idx) => ({
        text,
        isCorrect: idx === card.correctChoiceIndex,
      }))
      .sort(() => Math.random() - 0.5);
  }

  // Use unique answers from the active deck only (no hardcoded biology distractors leaking into other subjects)
  const otherBacks = Array.from(
    new Set(
      allCards
        .filter(
          (c) =>
            c.id !== card.id &&
            c.back.trim().toLowerCase() !== card.back.trim().toLowerCase()
        )
        .map((c) => c.back.trim())
    )
  ).sort(() => Math.random() - 0.5);
  const distractors = otherBacks.slice(0, 3);
  return [
    { text: card.back, isCorrect: true },
    ...distractors.map((t) => ({ text: t, isCorrect: false })),
  ].sort(() => Math.random() - 0.5);
}

export const GamifiedArena: React.FC<GamifiedArenaProps> = ({
  cards,
  courseName,
  settings,
  darkMode,
  onRateFlashcard,
  onAskVoxa,
}) => {
  const [stage, setStage] = useState<ArenaStage>('setup');
  const [challengeCopied, setChallengeCopied] = useState(false);

  // Pre-game AI Topic Summary state
  const [summary, setSummary] = useState<TopicCramSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [enlargedTopic, setEnlargedTopic] = useState<TopicCramPoint | null>(null);

  // Game Setup options
  const [activePreset, setActivePreset] = useState<PresetId>('classic');
  const [secondsPerQ, setSecondsPerQ] = useState<number>(20);
  const [difficulty, setDifficulty] = useState<DifficultyId>('standard');
  const [questionLimit, setQuestionLimit] = useState<number>(
    Math.min(15, Math.max(1, cards.length))
  );
  const [voxaEnabled, setVoxaEnabled] = useState<boolean>(true);
  const [shuffleCards, setShuffleCards] = useState<boolean>(true);

  // Active Game state
  const [queue, setQueue] = useState<Array<{ card: Flashcard; options: ArenaOption[] }>>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(20);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedCards, setMissedCards] = useState<Flashcard[]>([]);

  // Power-Ups
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [hiddenOptions, setHiddenOptions] = useState<number[]>([]);
  const [usedFreeze, setUsedFreeze] = useState(false);
  const [frozenThisQ, setFrozenThisQ] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [showHintThisQ, setShowHintThisQ] = useState(false);

  // Live Voxa Reaction + In-Game Pause/Talk Panel
  const [voxaMood, setVoxaMood] = useState<MascotMood>('happy');
  const [voxaLine, setVoxaLine] = useState(
    'Ready to lock in? Let’s crush this deck together!'
  );
  const [voxaOpen, setVoxaOpen] = useState(false);
  const [voxaLoading, setVoxaLoading] = useState(false);
  const [voxaSpeaking, setVoxaSpeaking] = useState(false);
  const [voxaAudioLevel, setVoxaAudioLevel] = useState(0);
  const [voxaExplanation, setVoxaExplanation] = useState<string>('');
  const [voxaFollowUp, setVoxaFollowUp] = useState('');

  // Exit & Restart Warning Modals
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);

  // Keep questionLimit in bounds if deck changes
  useEffect(() => {
    if (cards.length > 0 && questionLimit > cards.length) {
      setQuestionLimit(cards.length);
    }
  }, [cards.length, questionLimit]);

  // Stop voice on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const cardClass = darkMode
    ? 'bg-[#131826] border-slate-800/90 shadow-lg shadow-black/20'
    : 'bg-white border-stone-200/90 shadow-xs';

  const currentItem = queue[currentIdx];
  const diffConfig = DIFFICULTY_CONFIG[difficulty];
  const isTimerPaused =
    voxaOpen || showExitConfirm || showRestartConfirm || frozenThisQ;

  const applyPreset = (preset: (typeof MODE_PRESETS)[number]) => {
    setActivePreset(preset.id);
    setSecondsPerQ(preset.sec);
    setDifficulty(preset.difficulty);
    setQuestionLimit(Math.min(preset.count, Math.max(1, cards.length)));
  };

  const handleGenerateSummary = async () => {
    if (cards.length === 0) return;
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await generateTopicSummary({
        settings,
        courseName,
        cards,
      });
      setSummary(res.data);
      setSummaryExpanded(true);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Could not summarize topics right now.'
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const closeInGameVoxa = () => {
    stopSpeaking();
    setVoxaSpeaking(false);
    setVoxaAudioLevel(0);
    setVoxaOpen(false);
    setVoxaLoading(false);
    setVoxaFollowUp('');
  };

  const speakVoxaText = (text: string) => {
    if (!settings.voiceEnabled || !text.trim()) return;
    stopSpeaking();
    void speakAsVoxa(text, {
      voice: settings.voxaVoice,
      kaggleTtsUrl: settings.kaggleTtsUrl,
      onStart: () => setVoxaSpeaking(true),
      onAudioLevel: (lvl) => setVoxaAudioLevel(lvl),
      onEnd: () => {
        setVoxaSpeaking(false);
        setVoxaAudioLevel(0);
      },
    });
  };

  const handleAskVoxaInGame = async (customFollowUp?: string) => {
    if (!currentItem) return;
    unlockAudioPlayback();
    stopSpeaking();
    setVoxaOpen(true);
    setVoxaLoading(true);
    setVoxaMood('thinking');

    const answered = selectedIdx !== null;
    const pickedOpt =
      selectedIdx !== null && selectedIdx >= 0
        ? currentItem.options[selectedIdx]
        : null;

    const prompt = customFollowUp
      ? `We are paused in the middle of a quiz game on this question: "${currentItem.card.front}". ${
          answered
            ? `The correct answer is "${currentItem.card.back}".`
            : `The student hasn't answered yet, so DO NOT reveal the exact answer directly — guide them with a clear clue!`
        } Previous explanation: "${voxaExplanation}". Student asks: "${customFollowUp}". Reply in 2 to 3 crisp, natural spoken sentences (no markdown).`
      : answered
      ? `We are in a quiz game. Question: "${currentItem.card.front}". Correct answer: "${currentItem.card.back}". ${
          pickedOpt
            ? pickedOpt.isCorrect
              ? 'The student got it RIGHT!'
              : `The student picked "${pickedOpt.text}" (wrong).`
            : 'Time ran out.'
        } ${
          currentItem.card.mnemonic ? `Hint/Note: ${currentItem.card.mnemonic}.` : ''
        } Explain clearly why "${currentItem.card.back}" is right and give a quick memory trick in 2 to 3 lively spoken sentences (no markdown).`
      : `We are paused in a quiz game and the student hasn't picked an answer yet. Question: "${currentItem.card.front}". Topic: ${currentItem.card.topic}. Give a super helpful conceptual nudge or clue WITHOUT spoiling the exact answer "${currentItem.card.back}", in 2 to 3 friendly spoken sentences (no markdown).`;

    try {
      const res = await askTutor({
        settings,
        history: [],
        userMessage: prompt,
        examName: courseName,
        weakTopics: [currentItem.card.topic],
      });
      setVoxaExplanation(res.data);
      setVoxaMood('speaking');
      setVoxaLine(res.data);
      if (settings.voiceEnabled) {
        speakVoxaText(res.data);
      }
    } catch {
      const fallback = answered
        ? `The answer is "${currentItem.card.back}". ${
            currentItem.card.mnemonic || `Focus on how this connects to ${currentItem.card.topic}.`
          }`
        : `Think closely about the core principle of ${currentItem.card.topic} — eliminate the options that contradict it!`;
      setVoxaExplanation(fallback);
      setVoxaMood('happy');
    } finally {
      setVoxaLoading(false);
    }
  };

  const startGame = () => {
    if (cards.length === 0) return;
    closeInGameVoxa();
    setShowExitConfirm(false);
    setShowRestartConfirm(false);

    const pool = shuffleCards
      ? [...cards].sort(() => Math.random() - 0.5)
      : [...cards];
    const take = Math.min(questionLimit, pool.length);
    const built = pool.slice(0, take).map((card) => ({
      card,
      options: buildOptionsForCard(card, cards),
    }));

    setQueue(built);
    setCurrentIdx(0);
    setSelectedIdx(null);
    setTimeLeft(secondsPerQ);
    setLives(diffConfig.lives);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setMissedCards([]);
    setUsedFiftyFifty(false);
    setHiddenOptions([]);
    setUsedFreeze(false);
    setFrozenThisQ(false);
    setUsedHint(false);
    setShowHintThisQ(false);
    setVoxaMood('happy');
    setVoxaLine(`Game on, ${settings.studentName || 'Scholar'}! Show me what you’ve got!`);
    setStage('playing');
  };

  const handleShuffleRemaining = () => {
    if (stage !== 'playing' || queue.length <= 1) return;
    setQueue((prev) => {
      const completed = prev.slice(0, currentIdx + 1);
      const remaining = [...prev.slice(currentIdx + 1)].sort(
        () => Math.random() - 0.5
      );
      // Also reshuffle current question's options if not yet answered
      if (selectedIdx === null && completed[currentIdx]) {
        completed[currentIdx] = {
          ...completed[currentIdx],
          options: [...completed[currentIdx].options].sort(() => Math.random() - 0.5),
        };
      }
      return [...completed, ...remaining];
    });
    setHiddenOptions([]);
    setVoxaMood('happy');
    setVoxaLine('🔀 Shuffled! Fresh order locked and loaded.');
  };

  // Live per-question countdown timer (automatically pauses when Voxa or a modal is open!)
  useEffect(() => {
    if (
      stage !== 'playing' ||
      secondsPerQ === 0 ||
      selectedIdx !== null ||
      isTimerPaused
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleAnswer(-1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, secondsPerQ, selectedIdx, isTimerPaused, currentIdx]);

  const handleAnswer = (optIdx: number) => {
    if (!currentItem || selectedIdx !== null) return;
    setSelectedIdx(optIdx);

    const picked = optIdx >= 0 ? currentItem.options[optIdx] : null;
    const isCorrect = Boolean(picked?.isCorrect);

    if (isCorrect) {
      const nextStreak = streak + 1;
      const comboMult = Math.min(4, 1 + Math.floor(nextStreak / 3));
      const speedBonus = secondsPerQ > 0 ? Math.round((timeLeft / secondsPerQ) * 50) : 25;
      const gained = Math.round((100 + speedBonus) * comboMult * diffConfig.mult);

      setScore((s) => s + gained);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectCount((c) => c + 1);
      onRateFlashcard(currentItem.card.id, 'good');

      setVoxaMood('celebrate');
      if (nextStreak >= 5) {
        setVoxaLine(`🔥 UNSTOPPABLE ${nextStreak}x COMBO! +${gained} pts — you’re in full flow!`);
      } else if (nextStreak >= 3) {
        setVoxaLine(`⚡ ${nextStreak} in a row! +${gained} pts — keep that streak alive!`);
      } else {
        setVoxaLine(`Spot on! +${gained} pts. ${currentItem.card.mnemonic || 'Locked in!'}`);
      }
    } else {
      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      setStreak(0);
      setMissedCards((prev) => [...prev, currentItem.card]);
      onRateFlashcard(currentItem.card.id, 'again');

      setVoxaMood('oops');
      setVoxaLine(
        optIdx === -1
          ? `⏰ Time’s up! The answer was "${currentItem.card.back}". Shake it off!`
          : `Ooh close! Right answer: "${currentItem.card.back}". ${
              currentItem.card.mnemonic || 'Lock this one in for next time!'
            }`
      );
    }
  };

  const handleNext = () => {
    closeInGameVoxa();
    if (lives <= 0 || currentIdx + 1 >= queue.length) {
      setStage('results');
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedIdx(null);
    setTimeLeft(secondsPerQ);
    setHiddenOptions([]);
    setFrozenThisQ(false);
    setShowHintThisQ(false);
    setVoxaMood('happy');
    setVoxaLine('Next question — trust your instincts!');
  };

  const handleFiftyFifty = () => {
    if (!currentItem || usedFiftyFifty || selectedIdx !== null) return;
    const wrongIndices = currentItem.options
      .map((o, idx) => (!o.isCorrect ? idx : -1))
      .filter((idx) => idx !== -1)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    setHiddenOptions(wrongIndices);
    setUsedFiftyFifty(true);
    setVoxaMood('speaking');
    setVoxaLine('⚡ 50/50 activated! Eliminated 2 wrong choices for you.');
  };

  const handleFreeze = () => {
    if (usedFreeze || secondsPerQ === 0 || selectedIdx !== null) return;
    setFrozenThisQ(true);
    setUsedFreeze(true);
    setVoxaMood('speaking');
    setVoxaLine('❄️ Timer frozen! Take your time and read carefully.');
  };

  const handleHint = () => {
    if (!currentItem || usedHint || selectedIdx !== null) return;
    setShowHintThisQ(true);
    setUsedHint(true);
    setVoxaMood('thinking');
    setVoxaLine(
      currentItem.card.mnemonic
        ? `💡 Hint: ${currentItem.card.mnemonic}`
        : `💡 Focus on the key concept in "${currentItem.card.topic}".`
    );
  };

  const uniqueTopics = useMemo(
    () => Array.from(new Set(cards.map((c) => c.topic))).slice(0, 8),
    [cards]
  );

  if (cards.length === 0) {
    return (
      <div className={`max-w-3xl mx-auto rounded-3xl border-2 p-10 text-center space-y-3 ${cardClass}`}>
        <Gamepad2 className="w-10 h-10 text-indigo-500 mx-auto" />
        <h2 className="font-display font-extrabold text-xl">
          No cards in this deck yet!
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Import a Quiz PDF, add cards, or generate an AI deck first to enter the Game Arena.
        </p>
      </div>
    );
  }

  /* ---------------- STAGE 1: PRE-GAME SUMMARY & SETUP ---------------- */
  if (stage === 'setup') {
    const safeLimit = Math.min(questionLimit, cards.length);
    const quickCounts = [5, 10, 20, cards.length].filter(
      (v, i, arr) => v <= cards.length && arr.indexOf(v) === i
    );

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Part 1: Pre-Game AI Topic Cram Summary (Expandable + Bullets + Click-to-Enlarge 3D Cards!) */}
        <div className={`rounded-3xl border-2 overflow-hidden ${cardClass}`}>
          <div className="h-2 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <VoxaMascot
                  mood={summaryLoading ? 'thinking' : summary ? 'celebrate' : 'happy'}
                  attitude={settings.tutorAttitude}
                  size="sm"
                />
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Step 1 • Pre-Game Warm-Up
                  </div>
                  <h2 className="font-display font-extrabold text-lg">
                    AI Topic Cram Summary
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {summary && (
                  <button
                    type="button"
                    onClick={() => setSummaryExpanded((e) => !e)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      darkMode
                        ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-indigo-500'
                        : 'border-stone-200 bg-stone-50 text-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    {summaryExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        Collapse
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        Expand ({summary.keyPoints.length})
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={summaryLoading}
                  onClick={handleGenerateSummary}
                  className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 border-b-3 border-indigo-800 text-white text-xs font-extrabold flex items-center gap-1.5"
                >
                  {summaryLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Summarizing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      {summary ? 'Refresh AI Summary' : 'Summarize Topics with AI'}
                    </>
                  )}
                </button>
              </div>
            </div>

            {summaryError && (
              <p className="text-xs font-semibold text-rose-500">{summaryError}</p>
            )}

            {summary ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                    {summary.headline}
                  </p>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Tap any card to enlarge
                  </span>
                </div>

                {summaryExpanded && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {summary.keyPoints.map((pt, i) => {
                      const bullets =
                        pt.bullets && pt.bullets.length > 0
                          ? pt.bullets
                          : [pt.summary];
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setEnlargedTopic(pt)}
                          className={`card-3d-interactive group text-left rounded-2xl border-2 p-4 space-y-2.5 transition-all ${
                            darkMode
                              ? 'bg-slate-800/45 border-slate-800 hover:border-indigo-500/70'
                              : 'bg-stone-50/90 border-stone-200/80 hover:border-indigo-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 min-w-0">
                              <BookOpen className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{pt.topic}</span>
                            </div>
                            <span className="p-1 rounded-lg text-slate-400 group-hover:text-indigo-500 group-hover:bg-indigo-500/10 transition-colors shrink-0">
                              <Maximize2 className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          <ul className="space-y-1.5">
                            {bullets.slice(0, 4).map((b, bi) => (
                              <li
                                key={bi}
                                className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0 mt-1.5" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>

                          {pt.memoryHook && (
                            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-start gap-1.5 pt-1 border-t border-stone-200/70 dark:border-slate-700/60">
                              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span>{pt.memoryHook}</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Want a quick bullet-point refresher before entering the arena? Click{' '}
                  <strong>Summarize Topics with AI</strong> to generate clickable cheat-sheet cards for:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueTopics.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Part 2: Beginner-Friendly Game Arena Settings */}
        <div className={`rounded-3xl border-2 p-5 sm:p-6 space-y-5 ${cardClass}`}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Step 2 • Configure Your Run
              </div>
              <h2 className="font-display font-extrabold text-lg">
                Pick a Mode or Customize
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-400">
              {cards.length} cards ready in deck
            </span>
          </div>

          {/* 1-Click Beginner-Friendly Mode Presets */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {MODE_PRESETS.map((p) => {
              const selected = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`card-3d-interactive p-3.5 rounded-2xl border-2 text-left transition-all ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-500/20 shadow-xs'
                      : darkMode
                      ? 'border-slate-800 bg-slate-800/40 hover:border-slate-600'
                      : 'border-stone-200 bg-stone-50/80 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{p.emoji}</span>
                    {selected && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="font-display font-extrabold text-sm mt-2">
                    {p.title}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    {p.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 3 Clean Fine-Tune Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Card A: Timer */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                darkMode
                  ? 'bg-slate-900/50 border-slate-800'
                  : 'bg-stone-50/70 border-stone-200/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-500" />
                  Timer
                </span>
                <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                  {secondsPerQ === 0 ? 'No Limit' : `${secondsPerQ}s / Q`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {TIMER_PRESETS.map((t) => (
                  <button
                    key={t.sec}
                    type="button"
                    onClick={() => {
                      setSecondsPerQ(t.sec);
                      setActivePreset('custom');
                    }}
                    className={`py-2 rounded-xl border text-[11px] font-extrabold transition-all ${
                      secondsPerQ === t.sec
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                        : 'bg-white border-stone-200 text-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Faster answers earn speed bonus points.
              </p>
            </div>

            {/* Card B: Difficulty & Hearts */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                darkMode
                  ? 'bg-slate-900/50 border-slate-800'
                  : 'bg-stone-50/70 border-stone-200/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-rose-500" />
                  Difficulty
                </span>
                <span className="text-xs font-extrabold text-rose-500">
                  {diffConfig.lives} ❤️ • {diffConfig.mult}x
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(DIFFICULTY_CONFIG) as DifficultyId[]).map((id) => {
                  const cfg = DIFFICULTY_CONFIG[id];
                  const active = difficulty === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setDifficulty(id);
                        setActivePreset('custom');
                      }}
                      className={`py-2 px-1.5 rounded-xl border text-center transition-all ${
                        active
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-indigo-500'
                          : 'bg-white border-stone-200 text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <div className="text-xs font-extrabold leading-tight">
                        {cfg.emoji} {cfg.label}
                      </div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-indigo-100' : 'text-slate-400'
                        }`}
                      >
                        {cfg.lives} ❤️
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Higher difficulty boosts your score multiplier.
              </p>
            </div>

            {/* Card C: Questions Count Stepper */}
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                darkMode
                  ? 'bg-slate-900/50 border-slate-800'
                  : 'bg-stone-50/70 border-stone-200/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold">Questions</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionLimit((q) => Math.max(1, q - 5));
                      setActivePreset('custom');
                    }}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                      darkMode
                        ? 'border-slate-700 bg-slate-800 hover:border-indigo-500'
                        : 'border-stone-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-display font-extrabold text-sm tabular-nums">
                    {safeLimit}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestionLimit((q) => Math.min(cards.length, q + 5));
                      setActivePreset('custom');
                    }}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                      darkMode
                        ? 'border-slate-700 bg-slate-800 hover:border-indigo-500'
                        : 'border-stone-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickCounts.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setQuestionLimit(n);
                      setActivePreset('custom');
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-xl border text-[11px] font-extrabold transition-all ${
                      safeLimit === n
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-300'
                        : 'bg-white border-stone-200 text-slate-700'
                    }`}
                  >
                    {n === cards.length ? `All (${n})` : n}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Use +/- or tap a quick deck length.
              </p>
            </div>
          </div>

          {/* Clean Toggle Pills + Launch CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setVoxaEnabled((v) => !v)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 transition-all ${
                  voxaEnabled
                    ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                    : darkMode
                    ? 'border-slate-700 bg-slate-800/50 text-slate-400'
                    : 'border-stone-200 bg-stone-50 text-slate-500'
                }`}
              >
                <span>🤖 Live Voxa</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    voxaEnabled
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {voxaEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShuffleCards((s) => !s)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 transition-all ${
                  shuffleCards
                    ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                    : darkMode
                    ? 'border-slate-700 bg-slate-800/50 text-slate-400'
                    : 'border-stone-200 bg-stone-50 text-slate-500'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle Deck</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    shuffleCards
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {shuffleCards ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="btn-3d px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:brightness-110 border-b-[5px] border-indigo-900 text-white font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/25"
            >
              <Gamepad2 className="w-5 h-5" />
              <span>Enter Arena ({safeLimit} Qs)</span>
            </button>
          </div>
        </div>

        {/* Enlarged 3D Topic Summary Card Modal */}
        <Detail3DCardModal
          open={enlargedTopic !== null}
          onClose={() => setEnlargedTopic(null)}
          title={enlargedTopic?.topic || ''}
          badge="Pre-Game Cram Sheet"
          subtitle={courseName}
          iconNode={<BookOpen className="w-5 h-5" />}
          darkMode={darkMode}
          footer={
            <button
              type="button"
              onClick={() => setEnlargedTopic(null)}
              className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
            >
              Got It!
            </button>
          }
        >
          {enlargedTopic && (
            <div className="space-y-4">
              {enlargedTopic.summary && (
                <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 leading-relaxed">
                  {enlargedTopic.summary}
                </p>
              )}

              <div className="space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Key Takeaways
                </div>
                <ul className="space-y-2.5">
                  {(enlargedTopic.bullets && enlargedTopic.bullets.length > 0
                    ? enlargedTopic.bullets
                    : [enlargedTopic.summary]
                  ).map((b, idx) => (
                    <li
                      key={idx}
                      className={`p-3 rounded-2xl border flex items-start gap-2.5 text-sm leading-relaxed ${
                        darkMode
                          ? 'bg-slate-800/60 border-slate-700/80 text-slate-200'
                          : 'bg-stone-50 border-stone-200/80 text-slate-700'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {enlargedTopic.memoryHook && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>{enlargedTopic.memoryHook}</span>
                </div>
              )}
            </div>
          )}
        </Detail3DCardModal>
      </div>
    );
  }

  /* ---------------- STAGE 2: INTERACTIVE PLAYING ARENA ---------------- */
  if (stage === 'playing' && currentItem) {
    const timerPct =
      secondsPerQ > 0 ? Math.round((timeLeft / secondsPerQ) * 100) : 100;
    const comboMult = Math.min(4, 1 + Math.floor(streak / 3));

    return (
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Live Game HUD */}
        <div
          className={`rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${cardClass}`}
        >
          {/* Hearts */}
          <div className="flex items-center gap-1">
            {Array.from({ length: diffConfig.lives }, (_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 transition-all ${
                  i < lives
                    ? 'text-rose-500 fill-rose-500 scale-100'
                    : 'text-slate-300 dark:text-slate-700 scale-90'
                }`}
              />
            ))}
          </div>

          {/* Question Counter & Combo */}
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white">
              Q {currentIdx + 1} / {queue.length}
            </span>
            {streak > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 fill-current" />
                {streak}x ({comboMult}x pts)
              </span>
            )}
          </div>

          {/* Score + Shuffle + Restart + Exit */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 fill-current" />
              {score.toLocaleString()}
            </span>

            <button
              type="button"
              onClick={handleShuffleRemaining}
              title="Shuffle remaining questions"
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                darkMode
                  ? 'border-slate-700 text-slate-300 hover:border-indigo-500 hover:text-indigo-300'
                  : 'border-stone-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
              }`}
            >
              <Shuffle className="w-3 h-3" />
              <span className="hidden sm:inline">Shuffle</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRestartConfirm(true)}
              title="Restart whole game"
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                darkMode
                  ? 'border-slate-700 text-slate-300 hover:border-amber-500 hover:text-amber-300'
                  : 'border-stone-200 text-slate-600 hover:border-amber-400 hover:text-amber-600'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="px-2.5 py-1 rounded-lg border border-transparent text-[11px] font-bold text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Countdown Timer Bar */}
        {secondsPerQ > 0 && (
          <div className="space-y-1 px-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span
                className={
                  voxaOpen
                    ? 'text-violet-500 flex items-center gap-1'
                    : frozenThisQ
                    ? 'text-cyan-500'
                    : showExitConfirm || showRestartConfirm
                    ? 'text-amber-500 flex items-center gap-1'
                    : 'text-slate-400'
                }
              >
                {voxaOpen ? (
                  <>
                    <Pause className="w-3 h-3" />
                    Paused — Voxa is helping you
                  </>
                ) : frozenThisQ ? (
                  '❄️ Timer Frozen'
                ) : showExitConfirm || showRestartConfirm ? (
                  <>
                    <Pause className="w-3 h-3" />
                    Timer Paused
                  </>
                ) : (
                  'Time Remaining'
                )}
              </span>
              <span
                className={`tabular-nums ${
                  isTimerPaused
                    ? 'text-violet-500'
                    : timeLeft <= 5
                    ? 'text-rose-500 animate-pulse'
                    : 'text-indigo-500'
                }`}
              >
                {timeLeft}s
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${
                  voxaOpen
                    ? 'bg-violet-500'
                    : frozenThisQ
                    ? 'bg-cyan-400'
                    : timeLeft <= 5
                    ? 'bg-rose-500'
                    : timeLeft <= Math.ceil(secondsPerQ * 0.4)
                    ? 'bg-amber-500'
                    : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Live Voxa Companion Strip + In-Game Talk Drawer (No Leaving the Game!) */}
        {voxaEnabled && (
          <div
            className={`rounded-2xl border-2 transition-all overflow-hidden ${
              voxaOpen
                ? darkMode
                  ? 'bg-indigo-950/60 border-indigo-500/70 shadow-lg shadow-indigo-950/40'
                  : 'bg-indigo-50/90 border-indigo-400 shadow-md shadow-indigo-500/10'
                : darkMode
                ? 'bg-indigo-950/30 border-indigo-900/60'
                : 'bg-indigo-50/70 border-indigo-200/80'
            }`}
          >
            <div className="p-3.5 flex items-center gap-3">
              <VoxaMascot
                mood={voxaSpeaking ? 'speaking' : voxaMood}
                attitude={settings.tutorAttitude}
                audioLevel={voxaAudioLevel}
                size="sm"
              />
              <p className="text-xs font-semibold leading-snug flex-1">
                {voxaOpen
                  ? voxaLoading
                    ? 'Hold on — timer is paused while I think...'
                    : 'Timer paused! Listen up or ask a follow-up, then tap Continue.'
                  : voxaLine}
              </p>

              {!voxaOpen ? (
                <button
                  type="button"
                  onClick={() => void handleAskVoxaInGame()}
                  className="shrink-0 btn-3d px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-2 border-indigo-800 text-white text-[11px] font-extrabold flex items-center gap-1.5"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  Ask Voxa
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  {voxaExplanation && (
                    <button
                      type="button"
                      onClick={() => {
                        if (voxaSpeaking) {
                          stopSpeaking();
                          setVoxaSpeaking(false);
                        } else {
                          unlockAudioPlayback();
                          speakVoxaText(voxaExplanation);
                        }
                      }}
                      title={voxaSpeaking ? 'Stop voice' : 'Replay Voxa voice'}
                      className={`p-1.5 rounded-xl border text-xs ${
                        darkMode
                          ? 'border-indigo-700 bg-indigo-900/50 text-indigo-200'
                          : 'border-indigo-200 bg-white text-indigo-700'
                      }`}
                    >
                      {voxaSpeaking ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeInGameVoxa}
                    className="btn-3d px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-2 border-emerald-800 text-white text-[11px] font-extrabold flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Continue
                  </button>
                </div>
              )}
            </div>

            {/* Expanded In-Game Voxa Coaching Drawer */}
            {voxaOpen && (
              <div
                className={`px-4 pb-4 pt-3 border-t space-y-3 ${
                  darkMode
                    ? 'border-indigo-800/70 bg-slate-900/60'
                    : 'border-indigo-200/80 bg-white/80'
                }`}
              >
                {voxaLoading ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 py-1">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Voxa is explaining this question...
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm font-medium leading-relaxed">
                    {voxaExplanation}
                  </p>
                )}

                {/* Quick Follow-Up Input + Continue Button */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const q = voxaFollowUp.trim();
                      if (!q || voxaLoading) return;
                      setVoxaFollowUp('');
                      void handleAskVoxaInGame(q);
                    }}
                    className="flex-1 flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={voxaFollowUp}
                      onChange={(e) => setVoxaFollowUp(e.target.value)}
                      placeholder="Ask Voxa a quick follow-up while paused..."
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-400'
                          : 'bg-stone-50 border-stone-200 text-slate-800 placeholder-slate-400'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={voxaLoading || !voxaFollowUp.trim()}
                      className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white"
                      aria-label="Send follow-up to Voxa"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={closeInGameVoxa}
                    className="btn-3d px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-3 border-emerald-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Continue Game
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Question Card + Power-Ups */}
        <div className={`rounded-3xl border-2 overflow-hidden ${cardClass}`}>
          <div className="h-2 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                {currentItem.card.topic}
              </span>

              {/* Power-Up Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={usedFiftyFifty || selectedIdx !== null}
                  onClick={handleFiftyFifty}
                  className="px-2.5 py-1 rounded-xl border border-amber-300 dark:border-amber-600/50 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold disabled:opacity-35"
                >
                  ⚡ 50/50
                </button>
                {secondsPerQ > 0 && (
                  <button
                    type="button"
                    disabled={usedFreeze || selectedIdx !== null}
                    onClick={handleFreeze}
                    className="px-2.5 py-1 rounded-xl border border-cyan-300 dark:border-cyan-600/50 bg-cyan-50 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 text-[11px] font-extrabold flex items-center gap-1 disabled:opacity-35"
                  >
                    <Snowflake className="w-3 h-3" />
                    Freeze
                  </button>
                )}
                <button
                  type="button"
                  disabled={usedHint || selectedIdx !== null}
                  onClick={handleHint}
                  className="px-2.5 py-1 rounded-xl border border-violet-300 dark:border-violet-600/50 bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 text-[11px] font-extrabold flex items-center gap-1 disabled:opacity-35"
                >
                  <Lightbulb className="w-3 h-3" />
                  Hint
                </button>
              </div>
            </div>

            <h2 className="font-display font-extrabold text-lg sm:text-xl leading-snug">
              {currentItem.card.front}
            </h2>

            {showHintThisQ && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
                💡 {currentItem.card.mnemonic || `Think carefully about ${currentItem.card.topic}.`}
              </div>
            )}

            <div className="space-y-2.5">
              {currentItem.options.map((opt, idx) => {
                if (hiddenOptions.includes(idx)) return null;
                const letter = String.fromCharCode(65 + idx);
                const answered = selectedIdx !== null;
                const isPicked = selectedIdx === idx;
                let style = darkMode
                  ? 'border-slate-800 bg-slate-800/50 hover:border-indigo-500'
                  : 'border-stone-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30';

                if (answered) {
                  if (opt.isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
                  } else if (isPicked) {
                    style =
                      'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => handleAnswer(idx)}
                    className={`card-3d-interactive w-full p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${style}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-stone-100 dark:bg-slate-800 shrink-0 flex items-center justify-center text-xs font-extrabold">
                      {letter}
                    </span>
                    <span className="text-sm font-medium leading-snug pt-0.5 flex-1">
                      {opt.text}
                    </span>
                    {answered && opt.isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    )}
                    {answered && isPicked && !opt.isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedIdx !== null && (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                {!voxaEnabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setVoxaEnabled(true);
                      void handleAskVoxaInGame();
                    }}
                    className="px-3.5 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-300 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    Ask Voxa
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-3d px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-sm flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {lives <= 0
                    ? 'See Final Results'
                    : currentIdx + 1 >= queue.length
                    ? 'Finish Arena'
                    : 'Next Question →'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Exit Game Warning Card */}
        <ConfirmActionModal
          open={showExitConfirm}
          variant="delete"
          title="Leave Game Arena?"
          subtitle="Your timer is paused. If you leave now, your current run progress and streak will be lost."
          itemName={courseName}
          itemMeta={`Question ${currentIdx + 1} of ${queue.length}`}
          details={[
            { label: 'Current Score', value: `${score.toLocaleString()} pts` },
            { label: 'Streak', value: `🔥 ${streak}x (Best: ${bestStreak}x)` },
            { label: 'Hearts Left', value: `${lives} / ${diffConfig.lives} ❤️` },
          ]}
          warningText="You will return to the Arena setup screen and this run will end."
          confirmLabel="Yes, Leave Game"
          cancelLabel="Keep Playing"
          attitude={settings.tutorAttitude}
          darkMode={darkMode}
          onConfirm={() => {
            closeInGameVoxa();
            setShowExitConfirm(false);
            setStage('setup');
          }}
          onCancel={() => setShowExitConfirm(false)}
        />

        {/* Restart Game Warning Card */}
        <ConfirmActionModal
          open={showRestartConfirm}
          variant="save"
          title="Restart Game Arena?"
          subtitle="Start a brand-new run from Question 1 with full hearts, zeroed score, and fresh power-ups."
          itemName={courseName}
          itemMeta={`${queue.length} Questions • ${diffConfig.label} Mode`}
          details={[
            { label: 'Progress to Reset', value: `Q ${currentIdx + 1} / ${queue.length} • ${score.toLocaleString()} pts` },
            { label: 'Shuffle Deck', value: shuffleCards ? 'Yes (Fresh order)' : 'Original order' },
          ]}
          warningText="Your current streak and score will reset to 0."
          confirmLabel="Restart Whole Game"
          cancelLabel="Keep Playing"
          attitude={settings.tutorAttitude}
          darkMode={darkMode}
          onConfirm={startGame}
          onCancel={() => setShowRestartConfirm(false)}
        />
      </div>
    );
  }

  /* ---------------- STAGE 3: VICTORY / RESULTS ---------------- */
  const totalAnswered = Math.max(1, correctCount + missedCards.length);
  const accuracy = Math.round((correctCount / totalAnswered) * 100);
  const rank =
    accuracy >= 92 ? 'S' : accuracy >= 80 ? 'A' : accuracy >= 65 ? 'B' : 'C';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className={`rounded-3xl border-2 overflow-hidden text-center ${cardClass}`}>
        <div className="h-2.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-fuchsia-500" />
        <div className="p-7 sm:p-9 space-y-5">
          <div className="flex items-center justify-center gap-4">
            <VoxaMascot
              mood={lives > 0 && accuracy >= 70 ? 'celebrate' : 'oops'}
              attitude={settings.tutorAttitude}
              size="md"
            />
            <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white font-display font-extrabold text-4xl flex items-center justify-center shadow-lg">
              {rank}
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {lives <= 0 ? 'Out of Hearts — Run Complete!' : 'Arena Cleared!'}
            </div>
            <h2 className="font-display font-extrabold text-3xl mt-1">
              {score.toLocaleString()} pts
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {correctCount}/{totalAnswered} correct ({accuracy}%) • Best Streak: 🔥 {bestStreak}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startGame}
              className="btn-3d px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-sm flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await createShareableDeckLink({
                  creatorName: settings.studentName || 'Wissen Scholar',
                  title: `${courseName} — Arena Challenge`,
                  examName: courseName,
                  cards,
                  challengeScore: score,
                  challengeRank: rank,
                });
                try {
                  await navigator.clipboard.writeText(res.url);
                  setChallengeCopied(true);
                  window.setTimeout(() => setChallengeCopied(false), 2500);
                } catch {
                  window.prompt('Share this Arena Challenge link:', res.url);
                }
              }}
              className="px-5 py-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              {challengeCopied ? 'Challenge Link Copied!' : 'Challenge Friends'}
            </button>
            <button
              type="button"
              onClick={() => setStage('setup')}
              className={`px-5 py-3 rounded-2xl border text-xs font-extrabold ${
                darkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              Change Settings
            </button>
            {missedCards.length > 0 && onAskVoxa && (
              <button
                type="button"
                onClick={() =>
                  onAskVoxa(
                    `I missed these questions in the Game Arena for ${courseName}: ${missedCards
                      .slice(0, 4)
                      .map((m) => `"${m.front}" (Answer: ${m.back})`)
                      .join('; ')}. Coach me on them simply!`
                  )
                }
                className="px-5 py-3 rounded-2xl bg-violet-500/15 text-violet-700 dark:text-violet-300 text-xs font-extrabold flex items-center gap-1.5"
              >
                <Trophy className="w-4 h-4" />
                Coach Missed with Voxa
              </button>
            )}
          </div>
        </div>
      </div>

      {missedCards.length > 0 && (
        <div className={`rounded-3xl border-2 p-5 space-y-3 ${cardClass}`}>
          <h3 className="font-display font-extrabold text-sm text-rose-500">
            Missed Questions to Review ({missedCards.length})
          </h3>
          <div className="space-y-2.5">
            {missedCards.map((c) => (
              <div
                key={c.id}
                className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                  darkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-stone-50 border-stone-200'
                }`}
              >
                <div className="font-bold">{c.front}</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  ✓ {c.back}
                </div>
                {c.mnemonic && (
                  <div className="text-slate-500 dark:text-slate-400">
                    💡 {c.mnemonic}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
