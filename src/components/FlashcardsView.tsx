import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Layers,
  Lightbulb,
  Loader2,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { generateFlashcards } from '../services/aiService';
import type { AppSettings, Flashcard, StudyMaterial } from '../types';

interface FlashcardsViewProps {
  flashcards: Flashcard[];
  dueFlashcards: Flashcard[];
  settings: AppSettings;
  examName: string;
  materials: StudyMaterial[];
  initialMaterialId?: string;
  darkMode: boolean;
  onAddFlashcards: (cards: Flashcard[]) => void;
  onRateFlashcard: (id: string, rating: 'again' | 'hard' | 'good' | 'easy') => void;
  onDeleteFlashcard: (id: string) => void;
  onAskVoxaCard?: (prompt: string) => void;
  onClearInitialIntent: () => void;
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  flashcards,
  dueFlashcards,
  settings,
  examName,
  materials,
  initialMaterialId,
  darkMode,
  onAddFlashcards,
  onRateFlashcard,
  onDeleteFlashcard,
  onAskVoxaCard,
  onClearInitialIntent,
}) => {
  const [subTab, setSubTab] = useState<'review' | 'mc' | 'browse'>('review');
  const [flipped, setFlipped] = useState(false);

  // Multiple-Choice Flashcard Quiz state
  const [mcIdx, setMcIdx] = useState(0);
  const [mcSelected, setMcSelected] = useState<number | null>(null);
  const [mcStreak, setMcStreak] = useState(0);
  const [mcCorrectTotal, setMcCorrectTotal] = useState(0);
  const [showGenerator, setShowGenerator] = useState(false);
  const [showManualAdd, setShowManualAdd] = useState(false);

  // Generator state
  const [genTopic, setGenTopic] = useState('');
  const [genCount, setGenCount] = useState(5);
  const [genMaterialId, setGenMaterialId] = useState(initialMaterialId || '');
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Manual card state
  const [manualTopic, setManualTopic] = useState(examName);
  const [manualFront, setManualFront] = useState('');
  const [manualBack, setManualBack] = useState('');
  const [manualMnemonic, setManualMnemonic] = useState('');

  useEffect(() => {
    if (initialMaterialId) {
      setGenMaterialId(initialMaterialId);
      const mat = materials.find((m) => m.id === initialMaterialId);
      if (mat) setGenTopic(mat.title);
      setShowGenerator(true);
      onClearInitialIntent();
    }
  }, [initialMaterialId, materials, onClearInitialIntent]);

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';

  const inputClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  const activeCard = dueFlashcards[0];

  // Build deterministic 4-option multiple choice choices for the current MC card
  const mcCard = flashcards.length > 0 ? flashcards[mcIdx % flashcards.length] : undefined;
  const mcOptions = React.useMemo(() => {
    if (!mcCard) return [];
    const fallbackDistractors = [
      'Occurs exclusively in the extracellular matrix without enzymes.',
      'Requires direct ATP hydrolysis before any substrate binding.',
      'Applies only to prokaryotic organisms under anaerobic pressure.',
    ];
    const otherBacks = flashcards
      .filter((c) => c.id !== mcCard.id && c.back !== mcCard.back)
      .map((c) => c.back);
    const distractors = [...otherBacks, ...fallbackDistractors].slice(0, 3);
    const combined = [
      { text: mcCard.back, isCorrect: true },
      ...distractors.map((t) => ({ text: t, isCorrect: false })),
    ];
    // Deterministic shuffle per card index so options don't jump on re-render
    return combined.sort(
      (a, b) =>
        ((a.text.length * 7 + mcIdx * 13) % 19) -
        ((b.text.length * 7 + mcIdx * 13) % 19)
    );
  }, [mcCard, flashcards, mcIdx]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const mat = materials.find((m) => m.id === genMaterialId);
      const res = await generateFlashcards({
        settings,
        topic: genTopic.trim() || mat?.title || examName,
        count: genCount,
        materialContext: mat?.content,
      });
      onAddFlashcards(res.data);
      if (res.notice) setNotice(res.notice);
      setShowGenerator(false);
      setSubTab('review');
      setFlipped(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate flashcards.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFront.trim() || !manualBack.trim()) return;
    onAddFlashcards([
      {
        id: `fc-m-${Date.now()}`,
        topic: manualTopic.trim() || examName,
        front: manualFront.trim(),
        back: manualBack.trim(),
        mnemonic: manualMnemonic.trim() || undefined,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: new Date().toISOString(),
      },
    ]);
    setManualFront('');
    setManualBack('');
    setManualMnemonic('');
    setShowManualAdd(false);
    setSubTab('review');
  };

  const handleRate = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!activeCard) return;
    setFlipped(false);
    onRateFlashcard(activeCard.id, rating);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Spaced-Repetition Flashcards
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            SM-2 adaptive memory scheduling surfaces tough cards right before you forget them.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setShowManualAdd((s) => !s);
              setShowGenerator(false);
            }}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
              darkMode
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <Plus className="w-4 h-4" />
            Add Card
          </button>
          <button
            onClick={() => {
              setShowGenerator((s) => !s);
              setShowManualAdd(false);
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            AI Generate Deck
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* AI Generator Panel */}
      {showGenerator && (
        <form
          onSubmit={handleGenerate}
          className={`rounded-2xl border p-5 space-y-4 ${cardClass}`}
        >
          <h2 className="font-display font-bold text-base">
            Generate AI Flashcards with Mnemonics
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder={`Topic (default: ${examName})`}
              className={`px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            />
            <select
              value={genMaterialId}
              onChange={(e) => setGenMaterialId(e.target.value)}
              className={`px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            >
              <option value="">General topic knowledge</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  From Notes: {m.title}
                </option>
              ))}
            </select>
            <select
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value))}
              className={`px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
            >
              <option value={4}>4 Flashcards</option>
              <option value={6}>6 Flashcards</option>
              <option value={10}>10 Flashcards</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Deck...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Cards
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Manual Add Panel */}
      {showManualAdd && (
        <form
          onSubmit={handleManualAdd}
          className={`rounded-2xl border p-5 space-y-3.5 ${cardClass}`}
        >
          <h2 className="font-display font-bold text-base">Create Custom Flashcard</h2>
          <input
            type="text"
            value={manualTopic}
            onChange={(e) => setManualTopic(e.target.value)}
            placeholder="Topic / Tag"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <textarea
            rows={2}
            required
            value={manualFront}
            onChange={(e) => setManualFront(e.target.value)}
            placeholder="Front — Question or term to recall"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <textarea
            rows={2}
            required
            value={manualBack}
            onChange={(e) => setManualBack(e.target.value)}
            placeholder="Back — Concise answer"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <input
            type="text"
            value={manualMnemonic}
            onChange={(e) => setManualMnemonic(e.target.value)}
            placeholder="Optional memory hook / mnemonic"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm ${inputClass}`}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualAdd(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              Save Card
            </button>
          </div>
        </form>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSubTab('review')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'review'
              ? 'bg-indigo-600 text-white'
              : darkMode
              ? 'bg-slate-900 text-slate-300 border border-slate-800'
              : 'bg-white text-slate-600 border border-stone-200'
          }`}
        >
          Due for Review ({dueFlashcards.length})
        </button>
        <button
          onClick={() => {
            setSubTab('mc');
            setMcSelected(null);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'mc'
              ? 'bg-indigo-600 text-white'
              : darkMode
              ? 'bg-slate-900 text-slate-300 border border-slate-800'
              : 'bg-white text-slate-600 border border-stone-200'
          }`}
        >
          🎯 Multiple Choice ({flashcards.length})
        </button>
        <button
          onClick={() => setSubTab('browse')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            subTab === 'browse'
              ? 'bg-indigo-600 text-white'
              : darkMode
              ? 'bg-slate-900 text-slate-300 border border-slate-800'
              : 'bg-white text-slate-600 border border-stone-200'
          }`}
        >
          All Cards ({flashcards.length})
        </button>
      </div>

      {/* Multiple Choice Flashcards Mode */}
      {subTab === 'mc' && (
        <div className="max-w-2xl mx-auto">
          {!mcCard ? (
            <div className={`rounded-3xl border p-8 text-center ${cardClass}`}>
              <p className="text-sm text-slate-500">
                Add or generate flashcards first to play Multiple Choice mode!
              </p>
            </div>
          ) : (
            <div className={`rounded-3xl border-2 p-6 sm:p-7 space-y-5 ${cardClass}`}>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  {mcCard.topic} • Card {(mcIdx % flashcards.length) + 1}/{flashcards.length}
                </span>
                <span className="text-orange-500">
                  🔥 Streak: {mcStreak} • ✓ {mcCorrectTotal}
                </span>
              </div>

              <h2 className="font-display font-bold text-lg sm:text-xl leading-snug">
                {mcCard.front}
              </h2>

              <div className="space-y-2.5">
                {mcOptions.map((opt, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const answered = mcSelected !== null;
                  const isPicked = mcSelected === idx;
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
                      disabled={answered}
                      onClick={() => {
                        setMcSelected(idx);
                        if (opt.isCorrect) {
                          setMcStreak((s) => s + 1);
                          setMcCorrectTotal((c) => c + 1);
                          onRateFlashcard(mcCard.id, 'good');
                        } else {
                          setMcStreak(0);
                          onRateFlashcard(mcCard.id, 'again');
                        }
                      }}
                      className={`w-full p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${style}`}
                    >
                      <span className="w-7 h-7 rounded-lg bg-stone-100 dark:bg-slate-800 shrink-0 flex items-center justify-center text-xs font-extrabold">
                        {letter}
                      </span>
                      <span className="text-sm font-medium leading-snug pt-0.5">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              {mcSelected !== null && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 dark:border-slate-800">
                  {mcCard.mnemonic ? (
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                      {mcCard.mnemonic}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    {onAskVoxaCard && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskVoxaCard(
                            `Explain this flashcard simply: "${mcCard.front}" → "${mcCard.back}"`
                          )
                        }
                        className="px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1"
                      >
                        <BrainCircuit className="w-3.5 h-3.5 text-indigo-500" />
                        Ask Voxa
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMcIdx((i) => i + 1);
                        setMcSelected(null);
                      }}
                      className="btn-3d px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
                    >
                      Next Card →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Review Mode */}
      {subTab === 'review' && (
        <div className="max-w-2xl mx-auto">
          {!activeCard ? (
            <div className={`rounded-3xl border p-10 text-center space-y-3 ${cardClass}`}>
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="font-display font-bold text-xl">
                You cleared all due flashcards!
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Great retention work. Generate a fresh AI deck on a new topic or browse your full deck below.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  onClick={() => setShowGenerator(true)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate New Cards
                </button>
                <button
                  onClick={() => setSubTab('browse')}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-semibold ${
                    darkMode ? 'border-slate-700' : 'border-slate-200'
                  }`}
                >
                  Browse All Cards
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* 3D Flip Card */}
              <div
                onClick={() => setFlipped((f) => !f)}
                className="perspective-1000 cursor-pointer select-none"
              >
                <div
                  className={`relative w-full min-h-[300px] transition-transform duration-500 transform-style-3d ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div
                    className={`absolute inset-0 backface-hidden rounded-3xl border p-7 sm:p-9 flex flex-col justify-between ${cardClass}`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        {activeCard.topic}
                      </span>
                      <span className="text-slate-400">
                        {dueFlashcards.length} remaining
                      </span>
                    </div>

                    <div className="my-auto py-6 text-center">
                      <p className="font-display font-bold text-xl sm:text-2xl leading-snug">
                        {activeCard.front}
                      </p>
                    </div>

                    <div className="text-center text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5">
                      <RotateCw className="w-3.5 h-3.5" />
                      Click card to reveal answer
                    </div>
                  </div>

                  {/* Back */}
                  <div
                    className={`absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border p-7 sm:p-9 flex flex-col justify-between ${
                      darkMode
                        ? 'bg-slate-900 border-indigo-500/50'
                        : 'bg-indigo-50/40 border-indigo-200 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-indigo-600 dark:text-indigo-400">
                        Answer
                      </span>
                      <span className="text-slate-400">{activeCard.topic}</span>
                    </div>

                    <div className="my-auto py-4 space-y-4 text-center">
                      <p className="text-base sm:text-lg font-semibold leading-relaxed">
                        {activeCard.back}
                      </p>
                      {activeCard.mnemonic && (
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-100/80 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 text-xs font-medium">
                          <Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />
                          <span>{activeCard.mnemonic}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>How well did you recall this?</span>
                      {onAskVoxaCard && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAskVoxaCard(
                              `Let's talk about this flashcard! Question: "${activeCard.front}" — Answer: "${activeCard.back}". Explain this to me simply with a memorable analogy and quiz me on it!`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-indigo-700"
                        >
                          <BrainCircuit className="w-3.5 h-3.5" />
                          Discuss with Voxa
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* SM-2 Rating Buttons */}
              {flipped ? (
                <div className="grid grid-cols-4 gap-2.5">
                  <button
                    onClick={() => handleRate('again')}
                    className="p-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 font-bold text-xs flex flex-col items-center gap-0.5 transition-colors"
                  >
                    <span>Again</span>
                    <span className="text-[10px] opacity-75 font-medium">10 min</span>
                  </button>
                  <button
                    onClick={() => handleRate('hard')}
                    className="p-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 font-bold text-xs flex flex-col items-center gap-0.5 transition-colors"
                  >
                    <span>Hard</span>
                    <span className="text-[10px] opacity-75 font-medium">1-3 days</span>
                  </button>
                  <button
                    onClick={() => handleRate('good')}
                    className="p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex flex-col items-center gap-0.5 transition-colors"
                  >
                    <span>Good</span>
                    <span className="text-[10px] opacity-75 font-medium">1-6 days</span>
                  </button>
                  <button
                    onClick={() => handleRate('easy')}
                    className="p-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex flex-col items-center gap-0.5 transition-colors"
                  >
                    <span>Easy</span>
                    <span className="text-[10px] opacity-75 font-medium">3-9 days</span>
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setFlipped(true)}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition-colors"
                >
                  Show Answer
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Browse All Cards */}
      {subTab === 'browse' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {flashcards.map((card) => (
            <div
              key={card.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${cardClass}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    {card.topic}
                  </span>
                  <button
                    onClick={() => onDeleteFlashcard(card.id)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                    title="Delete card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="font-semibold text-sm">{card.front}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-2">
                  {card.back}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <Layers className="w-3 h-3" />
                  Reps: {card.repetitions}
                </span>
                <span>
                  Next review:{' '}
                  {new Date(card.nextReviewAt).getTime() <= Date.now()
                    ? 'Due now'
                    : new Date(card.nextReviewAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
