import React from 'react';
import { Sparkles } from 'lucide-react';
import type { TutorAttitudeId } from '../types';
import { VoxaMascot } from './VoxaMascot';

interface Loading3DOverlayProps {
  title: string;
  subtitle?: string;
  attitude?: TutorAttitudeId;
  darkMode?: boolean;
}

export const Loading3DOverlay: React.FC<Loading3DOverlayProps> = ({
  title,
  subtitle = 'Building your biome map, custom quizzes & flashcards...',
  attitude = 'encouraging',
  darkMode = false,
}) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 backdrop-blur-md transition-colors ${
        darkMode
          ? 'bg-[#0F111A]/95 text-slate-100'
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

        {/* Center Voxa Mascot */}
        <div className="relative z-10">
          <VoxaMascot mood="thinking" attitude={attitude} size="lg" />
        </div>
      </div>

      {/* Crisp Non-Stretching Status Copy */}
      <div className="max-w-md w-full text-center space-y-2.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
          <Sparkles className="w-3.5 h-3.5 animate-spin" />
          Wissavox AI Engine
        </div>
        <h2 className="font-display font-extrabold text-xl sm:text-2xl truncate px-2">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>

        {/* Smooth Indeterminate Progress Bar */}
        <div className="w-64 h-2 rounded-full bg-stone-200 dark:bg-slate-800 mx-auto overflow-hidden mt-3">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-fuchsia-500 animate-pulse" />
        </div>
      </div>
    </div>
  );
};
