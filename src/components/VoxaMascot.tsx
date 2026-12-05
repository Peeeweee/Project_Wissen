import React from 'react';
import type { TutorAttitudeId } from '../types';

export type MascotMood = 'happy' | 'speaking' | 'thinking' | 'celebrate' | 'oops';

interface VoxaMascotProps {
  mood?: MascotMood;
  attitude?: TutorAttitudeId;
  size?: 'sm' | 'md' | 'lg';
  audioLevel?: number;
  className?: string;
}

export const VoxaMascot: React.FC<VoxaMascotProps> = ({
  mood = 'happy',
  attitude = 'encouraging',
  size = 'md',
  audioLevel = 0,
  className = '',
}) => {
  const dims =
    size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-24 h-24' : 'w-16 h-16';

  // Color theme subtly shifts with Voxa's attitude!
  const palette: Record<
    TutorAttitudeId,
    { main: string; light: string; cheek: string; accent: string }
  > = {
    encouraging: {
      main: '#6366F1',
      light: '#818CF8',
      cheek: '#F9A8D4',
      accent: '#FBBF24',
    },
    buddy: {
      main: '#0EA5E9',
      light: '#38BDF8',
      cheek: '#FDA4AF',
      accent: '#34D399',
    },
    playful: {
      main: '#A855F7',
      light: '#C084FC',
      cheek: '#F472B6',
      accent: '#FACC15',
    },
    savage: {
      main: '#E11D48',
      light: '#FB7185',
      cheek: '#FDE047',
      accent: '#FACC15',
    },
    strict: {
      main: '#334155',
      light: '#475569',
      cheek: '#94A3B8',
      accent: '#F97316',
    },
    socratic: {
      main: '#0F766E',
      light: '#14B8A6',
      cheek: '#99F6E4',
      accent: '#F59E0B',
    },
    hype: {
      main: '#EA580C',
      light: '#FB923C',
      cheek: '#FDE047',
      accent: '#FEF08A',
    },
    custom: {
      main: '#7C3AED',
      light: '#A78BFA',
      cheek: '#F9A8D4',
      accent: '#38BDF8',
    },
  };

  const c = palette[attitude] || palette.encouraging;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims} ${
        mood === 'celebrate' || mood === 'happy' ? 'animate-float-gentle' : ''
      } ${className}`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm">
        {/* Soft audio-reactive aura behind Voxa */}
        <circle
          cx="50"
          cy="52"
          r={42 + Math.round(audioLevel * 7)}
          fill={c.light}
          opacity={0.16 + audioLevel * 0.25}
        />

        {/* Little antenna / spark tuft */}
        <path
          d="M50 12 L50 22"
          stroke={c.main}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="50" cy="10" r="6" fill={c.accent} />

        {/* Rounded cute body / head */}
        <rect
          x="16"
          y="22"
          width="68"
          height="64"
          rx="28"
          fill={c.main}
        />

        {/* Gloss highlight */}
        <ellipse cx="36" cy="34" rx="12" ry="6" fill="white" opacity="0.22" />

        {/* Faceplate */}
        <rect
          x="24"
          y="36"
          width="52"
          height="36"
          rx="18"
          fill="#FFFDF9"
        />

        {/* Cheeks */}
        <circle cx="32" cy="58" r="4.5" fill={c.cheek} opacity="0.65" />
        <circle cx="68" cy="58" r="4.5" fill={c.cheek} opacity="0.65" />

        {/* Eyes */}
        {mood === 'celebrate' ? (
          <>
            <path
              d="M34 51 Q39 45 44 51"
              fill="none"
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M56 51 Q61 45 66 51"
              fill="none"
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          </>
        ) : mood === 'oops' ? (
          <>
            <circle cx="39" cy="50" r="4.5" fill="#1E293B" />
            <circle cx="61" cy="50" r="4.5" fill="#1E293B" />
            <circle cx="40.5" cy="48.5" r="1.6" fill="white" />
            <circle cx="62.5" cy="48.5" r="1.6" fill="white" />
            {attitude === 'playful' ? (
              <path
                d="M54 42 L67 44"
                stroke="#1E293B"
                strokeWidth="3"
                strokeLinecap="round"
              />
            ) : (
              <>
                <path
                  d="M33 43 L44 45"
                  stroke="#1E293B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M67 43 L56 45"
                  stroke="#1E293B"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </>
            )}
          </>
        ) : (
          <>
            <circle cx="39" cy="50" r="4.8" fill="#1E293B" />
            <circle cx="61" cy="50" r="4.8" fill="#1E293B" />
            <circle cx="40.8" cy="48.2" r="1.8" fill="white" />
            <circle cx="62.8" cy="48.2" r="1.8" fill="white" />
            {attitude === 'strict' && (
              <>
                <path
                  d="M33 43 L44 45"
                  stroke="#1E293B"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M67 43 L56 45"
                  stroke="#1E293B"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            )}
          </>
        )}

        {/* Mouth (audio-reactive lip-sync when speaking!) */}
        {mood === 'speaking' ? (
          <ellipse
            cx="50"
            cy="61"
            rx={5.2 + audioLevel * 3.5}
            ry={2.8 + audioLevel * 5.2}
            fill="#1E293B"
          />
        ) : mood === 'thinking' ? (
          <circle cx="52" cy="61" r="3" fill="#1E293B" />
        ) : mood === 'oops' ? (
          <path
            d="M44 62 Q50 58 56 62"
            fill="none"
            stroke="#1E293B"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M43 59 Q50 66 57 59"
            fill="none"
            stroke="#1E293B"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Live soundwave badge when speaking */}
      {mood === 'speaking' && (
        <div className="absolute -right-1 -bottom-1 px-1.5 py-1 rounded-full bg-indigo-600 text-white shadow flex items-center gap-0.5">
          <span className="w-0.5 h-2.5 bg-white rounded-full animate-talk-1" />
          <span className="w-0.5 h-3.5 bg-white rounded-full animate-talk-2" />
          <span className="w-0.5 h-2.5 bg-white rounded-full animate-talk-3" />
        </div>
      )}
    </div>
  );
};
