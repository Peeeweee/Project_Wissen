import React from 'react';
import { Download, Layers, Sparkles, Trophy, X } from 'lucide-react';
import type { SharedDeckPayload } from '../services/shareService';

interface SharedDeckImportModalProps {
  deck: SharedDeckPayload | null;
  darkMode: boolean;
  onImport: (deck: SharedDeckPayload) => void;
  onDismiss: () => void;
}

export const SharedDeckImportModal: React.FC<SharedDeckImportModalProps> = ({
  deck,
  darkMode,
  onImport,
  onDismiss,
}) => {
  if (!deck) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import Shared Deck"
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="p-5 bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Shared by {deck.creatorName}
            </div>
            <h2 className="font-display font-extrabold text-xl leading-snug">
              {deck.title}
            </h2>
          </div>
          <button
            onClick={onDismiss}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {deck.challengeScore !== undefined && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white font-display font-extrabold text-lg flex items-center justify-center shrink-0">
                {deck.challengeRank || '★'}
              </div>
              <div>
                <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  Arena Challenge to Beat!
                </div>
                <div className="text-xs text-amber-800/90 dark:text-amber-300/90">
                  {deck.creatorName} scored{' '}
                  <strong>{deck.challengeScore.toLocaleString()} pts</strong>. Think you can top it?
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Layers className="w-4 h-4 text-indigo-500" />
            <span>
              {deck.cards.length} flashcard{deck.cards.length === 1 ? '' : 's'} ready for SM-2 Review, Multiple Choice &amp; Game Arena
            </span>
          </div>

          {deck.cards[0] && (
            <div
              className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                darkMode
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <div className="text-[10px] font-extrabold uppercase text-indigo-500">
                Preview Card #1 • {deck.cards[0].topic}
              </div>
              <div className="font-bold leading-snug">{deck.cards[0].front}</div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
            >
              Maybe Later
            </button>
            <button
              type="button"
              onClick={() => onImport(deck)}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Download className="w-4 h-4" />
              Import to My Wissen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
