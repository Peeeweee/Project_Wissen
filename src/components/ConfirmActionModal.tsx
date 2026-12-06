import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import type { TutorAttitudeId } from '../types';
import { VoxaMascot } from './VoxaMascot';

export interface ConfirmDetailRow {
  label: string;
  value: string;
}

interface ConfirmActionModalProps {
  open: boolean;
  variant: 'delete' | 'save';
  title: string;
  subtitle: string;
  itemName: string;
  itemIconUrl?: string;
  itemMeta?: string;
  details?: ConfirmDetailRow[];
  warningText?: string;
  confirmLabel: string;
  cancelLabel?: string;
  attitude?: TutorAttitudeId;
  darkMode: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  variant,
  title,
  subtitle,
  itemName,
  itemIconUrl,
  itemMeta,
  details,
  warningText,
  confirmLabel,
  cancelLabel = 'Cancel',
  attitude = 'encouraging',
  darkMode,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const isDelete = variant === 'delete';
  const topBanner = isDelete
    ? 'from-rose-500 via-pink-500 to-amber-500'
    : 'from-indigo-600 via-violet-600 to-purple-600';

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-pop w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border-2 shadow-2xl transition-all ${
          darkMode
            ? 'bg-[#131826] border-slate-700/90 text-slate-100 shadow-black/50'
            : 'bg-white border-stone-200 text-slate-900'
        }`}
      >
        {/* Branded Wissen Top Gradient Strip */}
        <div className={`h-2.5 w-full bg-gradient-to-r ${topBanner}`} />

        <div className="p-5 sm:p-6 space-y-4">
          {/* Header with Voxa Mascot */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <VoxaMascot
                mood={isDelete ? 'oops' : 'thinking'}
                attitude={attitude}
                size="sm"
              />
              <div>
                <div
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-1 ${
                    isDelete
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  }`}
                >
                  {isDelete ? (
                    <>
                      <ShieldAlert className="w-3 h-3" />
                      Double-Check Delete
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      Double-Check Changes
                    </>
                  )}
                </div>
                <h3
                  id="confirm-action-title"
                  className="font-display font-extrabold text-lg leading-snug"
                >
                  {title}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Close confirmation"
              className="p-1.5 rounded-xl text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {subtitle}
          </p>

          {/* Target Item Preview Card */}
          <div
            className={`rounded-2xl border p-3.5 flex items-center gap-3 ${
              isDelete
                ? darkMode
                  ? 'bg-rose-950/30 border-rose-800/60'
                  : 'bg-rose-50/70 border-rose-200'
                : darkMode
                ? 'bg-indigo-950/30 border-indigo-800/60'
                : 'bg-indigo-50/60 border-indigo-200'
            }`}
          >
            {itemIconUrl && (
              <div
                className={`w-11 h-11 rounded-xl bg-gradient-to-br ${topBanner} p-1.5 flex items-center justify-center shrink-0 shadow-xs`}
              >
                <img
                  src={itemIconUrl}
                  alt={itemName}
                  className="w-8 h-8 object-contain drop-shadow-sm"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-display font-extrabold text-sm truncate">
                {itemName}
              </div>
              {itemMeta && (
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {itemMeta}
                </div>
              )}
            </div>
          </div>

          {/* Optional Change Summary Rows */}
          {details && details.length > 0 && (
            <div
              className={`rounded-2xl border p-3.5 space-y-2 text-xs max-h-48 overflow-y-auto ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              {details.map((row) => (
                <div
                  key={row.label}
                  className="flex items-start justify-between gap-3"
                >
                  <span className="font-bold text-slate-400 shrink-0">
                    {row.label}
                  </span>
                  <span className="font-semibold text-right break-words">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Reminder / Warning Strip */}
          {warningText && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 ${
                isDelete
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                  : 'bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{warningText}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition-colors ${
                darkMode
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-stone-200 text-slate-600 hover:bg-stone-100'
              }`}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`btn-3d px-5 py-2.5 rounded-2xl border-b-4 text-white font-display font-extrabold text-xs shadow-sm transition-colors ${
                isDelete
                  ? 'bg-rose-600 hover:bg-rose-500 border-rose-800'
                  : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-800'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
