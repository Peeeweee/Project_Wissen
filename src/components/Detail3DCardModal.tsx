import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Detail3DCardModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  badge?: string;
  subtitle?: string;
  accentGradient?: string;
  iconUrl?: string;
  iconNode?: React.ReactNode;
  darkMode: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Detail3DCardModal: React.FC<Detail3DCardModalProps> = ({
  open,
  onClose,
  title,
  badge,
  subtitle,
  accentGradient = 'from-indigo-600 via-violet-600 to-purple-600',
  iconUrl,
  iconNode,
  darkMode,
  children,
  footer,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    if (!open) return;
    setTilt({ rx: 0, ry: 0 });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    // Gentle, tasteful 3D tilt (max ±2.4 degrees)
    setTilt({ rx: -y * 2.4, ry: x * 2.4 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  const content = (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-3d-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        style={{
          transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 160ms ease-out',
        }}
        className="w-full max-w-lg"
      >
        <div
          className={`animate-card-3d-enter w-full max-h-[86vh] flex flex-col rounded-3xl border-2 overflow-hidden shadow-2xl ${
            darkMode
              ? 'bg-[#131826] border-slate-700/90 text-slate-100 shadow-black/50'
              : 'bg-white border-stone-200 text-slate-900'
          }`}
        >
          {/* Branded Top Gradient Strip */}
          <div className={`h-2.5 w-full shrink-0 bg-gradient-to-r ${accentGradient}`} />

          {/* Header */}
          <div className="px-5 sm:px-6 pt-5 pb-3 flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              {iconUrl ? (
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accentGradient} p-2 flex items-center justify-center shrink-0 shadow-md`}
                >
                  <img
                    src={iconUrl}
                    alt={title}
                    className="w-8 h-8 object-contain drop-shadow-sm"
                  />
                </div>
              ) : iconNode ? (
                <div
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${accentGradient} text-white flex items-center justify-center shrink-0 shadow-md`}
                >
                  {iconNode}
                </div>
              ) : null}
              <div className="min-w-0">
                {badge && (
                  <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 text-[10px] font-extrabold uppercase tracking-wider mb-1">
                    {badge}
                  </div>
                )}
                <h3
                  id="detail-3d-modal-title"
                  className="font-display font-extrabold text-lg leading-snug truncate"
                >
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-1.5 rounded-xl text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="px-5 sm:px-6 pb-5 overflow-y-auto space-y-4">
            {children}
          </div>

          {/* Optional Sticky Footer */}
          {footer && (
            <div
              className={`px-5 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-end gap-2 shrink-0 ${
                darkMode
                  ? 'border-slate-800 bg-slate-900/90'
                  : 'border-stone-200/80 bg-stone-50/70'
              }`}
            >
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(content, document.body)
    : content;
};
