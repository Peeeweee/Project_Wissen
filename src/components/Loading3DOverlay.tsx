import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { TutorAttitudeId } from '../types';
import { VoxaMascot, type MascotMood } from './VoxaMascot';

interface Loading3DOverlayProps {
  title: string;
  subtitle?: string;
  attitude?: TutorAttitudeId;
  darkMode?: boolean;
}

const LOADING_PHASES: Array<{ mood: MascotMood; caption: string }> = [
  { mood: 'thinking', caption: 'Reading & extracting key concepts...' },
  { mood: 'speaking', caption: 'Designing your custom units & lessons...' },
  { mood: 'happy', caption: 'Crafting targeted quiz questions...' },
  { mood: 'celebrate', caption: 'Polishing your 3D biome worlds!' },
  { mood: 'oops', caption: 'Double-checking tricky exam details...' },
];

export const Loading3DOverlay: React.FC<Loading3DOverlayProps> = ({
  title,
  subtitle,
  attitude = 'encouraging',
  darkMode = false,
}) => {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [progress, setProgress] = useState(8);

  // Cycle Voxa's emotion & live status caption every 1.9s
  useEffect(() => {
    const moodTimer = window.setInterval(() => {
      setPhaseIdx((prev) => (prev + 1) % LOADING_PHASES.length);
    }, 1900);
    return () => window.clearInterval(moodTimer);
  }, []);

  // Smoothly advance the progress bar (fast start, gentle ease up to 94%)
  useEffect(() => {
    const barTimer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 94) return 94;
        const step =
          prev < 35 ? 4.5 : prev < 65 ? 2.6 : prev < 84 ? 1.3 : 0.45;
        return Math.min(94, Number((prev + step).toFixed(1)));
      });
    }, 220);
    return () => window.clearInterval(barTimer);
  }, []);

  const currentPhase = LOADING_PHASES[phaseIdx];
  const displayPct = Math.round(progress);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 backdrop-blur-md transition-colors ${
        darkMode
          ? 'bg-[#0B0E17]/95 text-slate-100'
          : 'bg-[#FFFBF5]/95 text-slate-900'
      }`}
    >
      {/* 3D Orbiting Perspective Stage */}
      <div
        className="relative w-56 h-56 flex items-center justify-center mb-6"
        style={{ perspective: '900px' }}
      >
        {/* Glowing Core Backdrop */}
        <div className="absolute w-36 h-36 rounded-full bg-gradient-to-tr from-indigo-500/30 via-violet-500/25 to-fuchsia-500/30 blur-2xl animate-pulse" />

        {/* 3D Spinning Orbital Ring */}
        <div
          className="absolute inset-0 transform-style-3d animate-orbit-3d"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div
            className="absolute inset-4 rounded-full border-2 border-dashed border-indigo-400/50"
            style={{ transform: 'rotateX(72deg)' }}
          />
          <div
            className="absolute top-1/2 left-1/2 -ml-5 -mt-5 w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border-2 border-indigo-200 dark:border-indigo-500/40 shadow-lg flex items-center justify-center text-lg"
            style={{ transform: 'rotateY(0deg) translateZ(92px)' }}
          >
            📄
          </div>
          <div
            className="absolute top-1/2 left-1/2 -ml-5 -mt-5 w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border-2 border-emerald-200 dark:border-emerald-500/40 shadow-lg flex items-center justify-center text-lg"
            style={{ transform: 'rotateY(120deg) translateZ(92px)' }}
          >
            🧠
          </div>
          <div
            className="absolute top-1/2 left-1/2 -ml-5 -mt-5 w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border-2 border-amber-200 dark:border-amber-500/40 shadow-lg flex items-center justify-center text-lg"
            style={{ transform: 'rotateY(240deg) translateZ(92px)' }}
          >
            🏆
          </div>
        </div>

        {/* Center Voxa Mascot — Expressive Cycling Emotions! */}
        <div className="relative z-10 animate-float-gentle">
          <VoxaMascot
            mood={currentPhase.mood}
            attitude={attitude}
            size="lg"
          />
        </div>
      </div>

      {/* Crisp Status Copy + Animated Progress Bar */}
      <div className="max-w-md w-full text-center space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
          <Sparkles className="w-3.5 h-3.5 animate-spin" />
          Wissen AI Engine
        </div>
        <h2 className="font-display font-extrabold text-xl sm:text-2xl truncate px-2">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 transition-opacity duration-300">
          {subtitle || currentPhase.caption}
        </p>

        {/* Live Advancing Progress Bar with Shimmer Sweep */}
        <div className="w-72 mx-auto pt-2 space-y-1.5">
          <div className="w-full h-2.5 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden shadow-inner">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500 transition-all duration-300 ease-out overflow-hidden"
              style={{ width: `${progress}%` }}
            >
              <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-progress-shimmer" />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-0.5">
            <span className="truncate">{currentPhase.caption}</span>
            <span className="font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0 ml-2">
              {displayPct}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
