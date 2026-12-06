import React, { useId } from 'react';

interface WissenLogoProps {
  className?: string;
}

/**
 * Official Wissen "W-Wave" Monogram Brand Mark:
 * Combines the geometric W (Wissen / Knowledge), rhythmic voice-wave strokes (Voxa),
 * and a golden 4-point AI spark inside an indigo-violet squircle.
 */
export const WissenLogo: React.FC<WissenLogoProps> = ({
  className = 'w-9 h-9',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `wissen-bg-${uid}`;
  const shineId = `wissen-shine-${uid}`;
  const sparkId = `wissen-spark-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="36"
          y1="24"
          x2="476"
          y2="488"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="52%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient
          id={shineId}
          x1="256"
          y1="0"
          x2="256"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={sparkId}
          x1="376"
          y1="84"
          x2="424"
          y2="152"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      <rect width="512" height="512" rx="124" fill={`url(#${bgId})`} />
      <rect
        x="8"
        y="8"
        width="496"
        height="496"
        rx="116"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
        strokeWidth="6"
      />
      <rect
        x="16"
        y="16"
        width="480"
        height="232"
        rx="108"
        fill={`url(#${shineId})`}
      />

      {/* Acoustic Voice-Wave Accent Bars */}
      <path
        d="M84 228 L84 292"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeWidth="26"
        strokeLinecap="round"
      />
      <path
        d="M428 228 L428 292"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeWidth="26"
        strokeLinecap="round"
      />

      {/* Bold Geometric W-Wave Monogram */}
      <path
        d="M134 192 L182 344 C188 362 206 362 214 344 L256 238 L298 344 C306 362 324 362 330 344 L378 192"
        stroke="#FFFFFF"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Golden 4-Point AI Spark */}
      <path
        d="M398 84 L409 115 L440 126 L409 137 L398 168 L387 137 L356 126 L387 115 Z"
        fill={`url(#${sparkId})`}
      />
      <circle cx="256" cy="146" r="14" fill="#FDE047" fillOpacity="0.92" />
    </svg>
  );
};
