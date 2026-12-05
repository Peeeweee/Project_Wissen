import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Mic,
  Moon,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import type { TutorAttitudeId } from '../types';
import { VoxaMascot } from './VoxaMascot';

interface LandingViewProps {
  darkMode: boolean;
  attitude: TutorAttitudeId;
  hasExistingCourse: boolean;
  activeExamName: string;
  onToggleDarkMode: () => void;
  onStartNew: () => void;
  onContinueCourse: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  darkMode,
  attitude,
  hasExistingCourse,
  activeExamName,
  onToggleDarkMode,
  onStartNew,
  onContinueCourse,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 16, ry: x * 18 });
  };

  return (
    <div
      className={`min-h-screen flex flex-col overflow-hidden transition-colors ${
        darkMode
          ? 'bg-[#0E1019] text-slate-100'
          : 'bg-[#FFFBF5] text-slate-900'
      }`}
    >
      {/* Top Bar */}
      <header className="max-w-6xl w-full mx-auto px-5 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 border-b-2 border-indigo-800 flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display font-extrabold text-xl leading-none">
              Wissavox
            </div>
            <div className="text-[11px] font-semibold text-slate-400">
              AI Study &amp; Voice Companion
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onToggleDarkMode}
            className={`p-2.5 rounded-xl border transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-amber-300'
                : 'bg-white border-stone-200 text-slate-600'
            }`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {hasExistingCourse && (
            <button
              onClick={onContinueCourse}
              className="btn-3d px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border-b-3 border-indigo-800 text-white text-xs font-extrabold"
            >
              Open My Journey →
            </button>
          )}
        </div>
      </header>

      {/* Main 3D Hero */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-5 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Copy */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
            <Zap className="w-3.5 h-3.5 fill-current" />
            100% Free • Zero API Keys • Gemini 3 + Groq + Taglish Voice
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            Study smarter.{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent">
              Get roasted louder.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto lg:mx-0">
            Drop any PDF, snap a photo of your notes, or pick an instant board-exam pack.{' '}
            <strong className="font-bold text-slate-900 dark:text-white">Voxa</strong> turns it into an interactive biome map and talks you through every right &amp; wrong answer in English or Taglish.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
            <button
              onClick={onStartNew}
              className="btn-3d px-7 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 border-b-4 border-indigo-800 text-white font-display font-extrabold text-base flex items-center gap-2.5 shadow-xl shadow-indigo-600/25"
            >
              Start Studying Free
              <ArrowRight className="w-5 h-5" />
            </button>

            {hasExistingCourse && (
              <button
                onClick={onContinueCourse}
                className={`btn-3d px-6 py-4 rounded-2xl border-2 border-b-4 font-display font-extrabold text-sm truncate max-w-[260px] ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800'
                    : 'bg-white border-stone-200 text-slate-800 hover:bg-stone-50'
                }`}
              >
                Resume: {activeExamName}
              </button>
            )}
          </div>

          {/* 3 Feature Highlights */}
          <div className="grid grid-cols-3 gap-3 pt-3 max-w-md mx-auto lg:mx-0">
            <div
              className={`p-3 rounded-2xl border text-center ${
                darkMode
                  ? 'bg-slate-900/80 border-slate-800'
                  : 'bg-white border-stone-200'
              }`}
            >
              <Mic className="w-5 h-5 text-indigo-500 mx-auto mb-1" />
              <div className="text-xs font-extrabold">Live Voice</div>
              <div className="text-[10px] text-slate-400">Taglish &amp; Roast</div>
            </div>
            <div
              className={`p-3 rounded-2xl border text-center ${
                darkMode
                  ? 'bg-slate-900/80 border-slate-800'
                  : 'bg-white border-stone-200'
              }`}
            >
              <BookOpen className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
              <div className="text-xs font-extrabold">Biome Maps</div>
              <div className="text-[10px] text-slate-400">PDF &amp; Photo OCR</div>
            </div>
            <div
              className={`p-3 rounded-2xl border text-center ${
                darkMode
                  ? 'bg-slate-900/80 border-slate-800'
                  : 'bg-white border-stone-200'
              }`}
            >
              <Sparkles className="w-5 h-5 text-amber-500 mx-auto mb-1" />
              <div className="text-xs font-extrabold">MC Cards</div>
              <div className="text-[10px] text-slate-400">SM-2 + Quizzes</div>
            </div>
          </div>
        </div>

        {/* Right Interactive 3D Stage */}
        <div
          className="lg:col-span-6 flex items-center justify-center"
          style={{ perspective: '1100px' }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        >
          <div
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transformStyle: 'preserve-3d',
            }}
            className="relative w-full max-w-md aspect-square flex items-center justify-center transition-transform duration-150 ease-out"
          >
            {/* Glowing 3D Aura Sphere */}
            <div className="absolute inset-8 rounded-full bg-gradient-to-tr from-indigo-500/30 via-violet-500/20 to-fuchsia-500/30 blur-3xl pointer-events-none" />

            {/* Main 3D Glass Card */}
            <div
              className={`relative w-72 sm:w-80 rounded-[32px] border-2 p-6 shadow-2xl flex flex-col items-center text-center space-y-4 ${
                darkMode
                  ? 'bg-slate-900/90 border-indigo-500/40'
                  : 'bg-white/95 border-stone-200'
              }`}
              style={{ transform: 'translateZ(20px)', transformStyle: 'preserve-3d' }}
            >
              <div style={{ transform: 'translateZ(40px)' }}>
                <VoxaMascot mood="happy" attitude={attitude} size="lg" />
              </div>
              <div style={{ transform: 'translateZ(30px)' }} className="space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  🌶️ Savage Roast • 🇵🇭 Taglish Ready
                </div>
                <p className="text-sm font-bold leading-snug">
                  &ldquo;Uy bes, bakit B pinili mo?! Cytosol ang glycolysis, lock it in!&rdquo;
                </p>
              </div>
              <div
                style={{ transform: 'translateZ(25px)' }}
                className="w-full grid grid-cols-2 gap-2 pt-1"
              >
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                  ✓ A. Cytosol
                </div>
                <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-extrabold line-through opacity-75">
                  ✗ B. Matrix
                </div>
              </div>
            </div>

            {/* Floating 3D Badge Top-Right */}
            <div
              className="animate-float-3d-a absolute -top-2 right-2 sm:right-4 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-white font-display font-extrabold text-xs shadow-xl border-b-4 border-orange-700"
            >
              🔥 12-Day Streak
            </div>

            {/* Floating 3D Badge Bottom-Left */}
            <div
              className="animate-float-3d-b absolute bottom-2 left-0 sm:left-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-display font-extrabold text-xs shadow-xl border-b-4 border-teal-700"
            >
              🎙️ Whisper + Neural Voice
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
