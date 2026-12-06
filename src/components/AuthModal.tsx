import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  exportWorkspaceBackupJson,
  parseWorkspaceBackupFile,
} from '../services/exportService';
import {
  pullCloudSnapshot,
  pushCloudSnapshot,
  signInWithGoogle,
  signInWithMagicLink,
  signOutCloud,
} from '../services/syncService';
import type { PersistedState } from '../store/useWissenStore';

interface AuthModalProps {
  open: boolean;
  darkMode: boolean;
  cloudUser: User | null;
  lastSyncedAt: string | null;
  onClose: () => void;
  onGetSnapshot: () => PersistedState;
  onRestoreSnapshot: (snapshot: Partial<PersistedState>) => void;
  onSyncTimestamp: (iso: string) => void;
  onUserChange: (user: User | null) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  darkMode,
  cloudUser,
  lastSyncedAt,
  onClose,
  onGetSnapshot,
  onRestoreSnapshot,
  onSyncTimestamp,
  onUserChange,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      await signInWithMagicLink(email);
      setStatus({
        ok: true,
        message: `Magic sign-in link sent to ${email.trim()}! Check your inbox.`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Could not send sign-in link.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
      setBusy(false);
    }
  };

  const handlePushSync = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const { updatedAt } = await pushCloudSnapshot(onGetSnapshot());
      onSyncTimestamp(updatedAt);
      setStatus({ ok: true, message: 'Synced your local progress to the cloud!' });
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Cloud upload failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePullSync = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await pullCloudSnapshot();
      if (!res.snapshot) {
        setStatus({
          ok: false,
          message: 'No cloud backup found yet for this account. Upload your progress first!',
        });
      } else {
        onRestoreSnapshot(res.snapshot);
        if (res.updatedAt) onSyncTimestamp(res.updatedAt);
        setStatus({ ok: true, message: 'Restored your synced cloud progress!' });
      }
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Cloud restore failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBackupDownload = () => {
    exportWorkspaceBackupJson(onGetSnapshot());
    setStatus({
      ok: true,
      message: 'Downloaded sanitized JSON backup (zero API keys included).',
    });
  };

  const handleBackupRestore = async (file: File) => {
    setBusy(true);
    setStatus(null);
    try {
      const parsed = await parseWorkspaceBackupFile(file);
      onRestoreSnapshot(parsed as Partial<PersistedState>);
      setStatus({
        ok: true,
        message: `Restored backup from ${file.name}!`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Invalid backup file.',
      });
    } finally {
      setBusy(false);
    }
  };

  const inputClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cloud Sync & Backup"
        className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">
                Cloud Sync &amp; Portable Backup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Never lose your board review progress across laptop &amp; phone.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close cloud sync modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {status && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                status.ok
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.message}</span>
            </div>
          )}

          {/* Cloud Sync Section */}
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Cross-Device Cloud Sync (Optional)
            </div>

            {!isSupabaseConfigured ? (
              <div
                className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                  darkMode
                    ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                    : 'bg-stone-50 border-stone-200 text-slate-600'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Guest Mode Active (IndexedDB + Local Backup Ready)
                </div>
                <p className="leading-relaxed">
                  Your PDFs &amp; decks are stored locally with IndexedDB. To enable live multi-device Cloud Sync, add{' '}
                  <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  and{' '}
                  <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700">
                    VITE_SUPABASE_ANON_KEY
                  </code>{' '}
                  in your environment and run{' '}
                  <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700">
                    supabase/schema.sql
                  </code>
                  .
                </p>
              </div>
            ) : cloudUser ? (
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                      Signed in as {cloudUser.email}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lastSyncedAt
                        ? `Last synced: ${new Date(lastSyncedAt).toLocaleString()}`
                        : 'Ready to sync your workspace'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOutCloud();
                      onUserChange(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePushSync}
                    className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-3.5 h-3.5" />
                    )}
                    Push to Cloud
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePullSync}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                      darkMode
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <CloudDownload className="w-3.5 h-3.5" />
                    Pull from Cloud
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Continue with Google
                </button>
                <form onSubmit={handleMagicLink} className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Or enter email for instant Magic Link..."
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Send
                  </button>
                </form>
              </div>
            )}
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Portable JSON Backup & Restore (Works 100% Offline for All Users) */}
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1-Click Portable JSON Backup (Works Offline)
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download your entire Wissen workspace (courses, flashcards, SM-2 progress, quiz history) or restore a backup anytime.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleBackupDownload}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 hover:border-indigo-500'
                    : 'border-slate-200 bg-stone-50 hover:border-indigo-400'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-indigo-500" />
                Export JSON Backup
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 hover:border-emerald-500'
                    : 'border-slate-200 bg-stone-50 hover:border-emerald-400'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-emerald-500" />
                Restore JSON Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleBackupRestore(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
