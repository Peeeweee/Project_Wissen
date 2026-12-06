import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { ADMIN_PROVIDERS, AI_MODEL_CATALOG } from '../data/aiModels';
import {
  getRecommendedVoiceForLanguage,
  isFilipinoVoice,
  TUTOR_ATTITUDES,
  TUTOR_LANGUAGES,
  VOXA_VOICES,
} from '../data/tutorAttitudes';
import { fetchServerAiStatus, testAiConnection } from '../services/aiService';
import { speakAsVoxa, unlockAudioPlayback } from '../services/speechService';
import { ConfirmActionModal } from './ConfirmActionModal';
import type {
  AiProviderId,
  AppSettings,
  TutorAttitudeId,
  TutorLanguageId,
  VoxaVoiceId,
} from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onResetData,
}) => {
  const [selectedProvider, setSelectedProvider] = useState<AiProviderId>(
    settings.aiProvider || 'auto'
  );
  const [selectedModel, setSelectedModel] = useState<string>(
    settings.aiModel || 'auto'
  );
  const [studentName, setStudentName] = useState(settings.studentName);
  const [tutorAttitude, setTutorAttitude] = useState<TutorAttitudeId>(
    settings.tutorAttitude || 'encouraging'
  );
  const [customAttitude, setCustomAttitude] = useState(
    settings.customAttitude || ''
  );
  const [voxaVoice, setVoxaVoice] = useState<VoxaVoiceId>(
    settings.voxaVoice || 'Zephyr'
  );
  const [tutorLanguage, setTutorLanguage] = useState<TutorLanguageId>(
    settings.tutorLanguage || 'english'
  );
  const [ollamaUrl, setOllamaUrl] = useState(
    settings.ollamaUrl || 'http://localhost:11434'
  );
  const [kaggleTtsUrl, setKaggleTtsUrl] = useState(
    settings.kaggleTtsUrl || ''
  );
  const [adminKeys, setAdminKeys] = useState<Record<string, string>>({
    ...(settings.adminKeys || {}),
    ...(settings.geminiApiKey && !settings.adminKeys?.gemini
      ? { gemini: settings.geminiApiKey }
      : {}),
  });
  const [autoSpeakOnMiss, setAutoSpeakOnMiss] = useState<boolean>(
    settings.autoSpeakOnMiss ?? true
  );
  const [allowSpicyBanter, setAllowSpicyBanter] = useState<boolean>(
    Boolean(settings.allowSpicyBanter)
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [serverProviders, setServerProviders] = useState<Record<string, boolean>>({
    'free-cloud': true,
  });

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedProvider(settings.aiProvider || 'auto');
    setSelectedModel(settings.aiModel || 'auto');
    setStudentName(settings.studentName);
    setTutorAttitude(settings.tutorAttitude || 'encouraging');
    setCustomAttitude(settings.customAttitude || '');
    setVoxaVoice(settings.voxaVoice || 'Zephyr');
    setTutorLanguage(settings.tutorLanguage || 'english');
    setOllamaUrl(settings.ollamaUrl || 'http://localhost:11434');
    setKaggleTtsUrl(settings.kaggleTtsUrl || '');
    setAdminKeys({
      ...(settings.adminKeys || {}),
      ...(settings.geminiApiKey && !settings.adminKeys?.gemini
        ? { gemini: settings.geminiApiKey }
        : {}),
    });
    setAutoSpeakOnMiss(settings.autoSpeakOnMiss ?? true);
    setAllowSpicyBanter(Boolean(settings.allowSpicyBanter));
    setConfirmResetOpen(false);
    setTestResult(null);
    void fetchServerAiStatus().then((st) => {
      if (st.serverProviders) setServerProviders(st.serverProviders);
    });
    // Only reset modal draft when opened, not when saving/testing updates settings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmResetOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmResetOpen, onClose]);

  if (!open) return null;

  const buildDraftSettings = (): AppSettings => ({
    ...settings,
    aiProvider: selectedProvider,
    aiModel: selectedModel,
    studentName: studentName.trim() || 'Scholar',
    tutorAttitude,
    customAttitude: customAttitude.trim(),
    voxaVoice,
    tutorLanguage,
    autoSpeakOnMiss,
    allowSpicyBanter,
    ollamaUrl: ollamaUrl.trim() || 'http://localhost:11434',
    kaggleTtsUrl: kaggleTtsUrl.trim(),
    adminKeys,
    geminiApiKey: adminKeys.gemini || '',
  });

  const handleSave = () => {
    onUpdateSettings(buildDraftSettings());
    onClose();
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const draft = buildDraftSettings();
    const res = await testAiConnection(draft);
    setTestResult(res);
    if (res.ok) {
      onUpdateSettings(draft);
    }
    setTesting(false);
  };

  const inputClass = settings.darkMode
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
        aria-label="AI Brain & Preferences"
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${
          settings.darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">
                Choose Your AI Brain & Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Wissen AI works out of the box — no API keys needed to start studying.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[74vh] overflow-y-auto">
          {/* Friendly AI Model Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-indigo-500" />
                AI Study Engine
              </label>
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 transition-colors"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Test AI Now
              </button>
            </div>

            {testResult && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AI_MODEL_CATALOG.map((item) => {
                const isSelected =
                  selectedProvider === item.provider && selectedModel === item.id;
                const isDirectReady =
                  item.provider === 'auto' ||
                  item.provider === 'free-cloud' ||
                  item.provider === 'ollama' ||
                  Boolean(serverProviders[item.provider]) ||
                  Boolean(adminKeys[item.provider]?.trim());

                return (
                  <button
                    key={`${item.provider}-${item.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedProvider(item.provider);
                      setSelectedModel(item.id);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600'
                        : settings.darkMode
                        ? 'border-slate-800 bg-slate-800/40 hover:border-slate-700'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold leading-snug">
                        {item.name}
                      </span>
                      {item.badge && (
                        <span
                          className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.badge === 'Gemini 3'
                              ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                              : item.provider === 'auto' || item.provider === 'free-cloud'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      {item.tagline}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px] font-semibold">
                      <span
                        className={
                          isDirectReady
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }
                      >
                        {isDirectReady ? '● Ready' : '○ Auto-routed via Instant AI'}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Voxa Neural Voice Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold">
                Voxa Neural Voice (Lively Studio Quality)
              </label>
              <button
                type="button"
                onClick={() => {
                  unlockAudioPlayback();
                  const sample = isFilipinoVoice(voxaVoice)
                    ? `Uy ${studentName || 'bes'}! Ready ka na ba? Let's crush your exams today!`
                    : `Hey ${studentName || 'there'}! Ready to crush your exams today?`;
                  void speakAsVoxa(sample, {
                    voice: voxaVoice,
                    styleDirection: 'cheerfully and energetically',
                    kaggleTtsUrl: kaggleTtsUrl.trim() || undefined,
                  });
                }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Preview Voice
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VOXA_VOICES.map((v) => {
                const active = voxaVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoxaVoice(v.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600'
                        : settings.darkMode
                        ? 'border-slate-800 bg-slate-800/40 hover:border-slate-700'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span>{v.emoji}</span>
                      <span>{v.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {v.vibe}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Language & Slang Mode */}
          <div className="space-y-2">
            <label className="text-sm font-semibold block">
              Language &amp; Accent Style
            </label>
            <div className="flex flex-wrap gap-2">
              {TUTOR_LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setTutorLanguage(l.id);
                    setVoxaVoice((prev) => getRecommendedVoiceForLanguage(l.id, prev));
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    tutorLanguage === l.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'
                      : settings.darkMode
                      ? 'border-slate-800 bg-slate-800/40 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {l.emoji} {l.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Voxa Tutor Attitude Picker */}
          <div className="space-y-2.5">
            <label className="text-sm font-semibold block">
              Voxa Tutor Attitude & Personality
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TUTOR_ATTITUDES.map((att) => {
                const active = tutorAttitude === att.id;
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setTutorAttitude(att.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-600'
                        : settings.darkMode
                        ? 'border-slate-800 bg-slate-800/40 hover:border-slate-700'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span>{att.emoji}</span>
                      <span>{att.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {att.shortDesc}
                    </p>
                  </button>
                );
              })}
            </div>
            {tutorAttitude === 'custom' && (
              <input
                type="text"
                value={customAttitude}
                onChange={(e) => setCustomAttitude(e.target.value)}
                placeholder="Describe Voxa's vibe (e.g., Speak in Taglish like a chill senior med student, or talk like an anime sensei)"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            )}
          </div>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Student Profile & Voice */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Your Name</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g., Paulo"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
              />
            </div>

            <div className="space-y-3 pt-2 sm:pt-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="w-4 h-4 text-indigo-500" />
                  <div>
                    <div className="text-xs font-semibold">Auto-Speak on Missed Answer</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Voxa talks & teaches automatically when you miss a quiz question
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoSpeakOnMiss}
                  aria-label="Auto-Speak on Missed Answer"
                  onClick={() => setAutoSpeakOnMiss((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                    autoSpeakOnMiss
                      ? 'bg-indigo-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      autoSpeakOnMiss ? 'left-5.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">🌶️</span>
                  <div>
                    <div className="text-xs font-semibold">Spicy / Unfiltered Roast Banter</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Allow sarcastic jokes, playful disrespect &amp; casual swearing
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowSpicyBanter}
                  aria-label="Spicy / Unfiltered Roast Banter"
                  onClick={() => setAllowSpicyBanter((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                    allowSpicyBanter
                      ? 'bg-rose-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      allowSpicyBanter ? 'left-5.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Admin / App Owner Section (Hidden from regular students by default) */}
          <div
            className={`rounded-xl border overflow-hidden ${
              settings.darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowAdmin((s) => !s)}
              className={`w-full px-4 py-3 flex items-center justify-between text-left text-xs font-semibold transition-colors ${
                settings.darkMode
                  ? 'bg-slate-800/60 hover:bg-slate-800 text-slate-300'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-500" />
                App Owner / Advanced Provider Keys (Optional — Students don&apos;t need this)
              </span>
              {showAdmin ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showAdmin && (
              <div className="p-4 space-y-3.5 text-xs">
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  For seamless deployment, put your provider keys once inside the server{' '}
                  <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    .env
                  </code>{' '}
                  file so every student gets Gemini 3, GPT-4o, Claude, or Groq automatically. Any keys entered below are kept in <strong>temporary tab session memory only</strong> and are never persisted to localStorage.
                </p>

                {ADMIN_PROVIDERS.map((prov) => {
                  const hasServer = Boolean(serverProviders[prov.id]);
                  return (
                    <div key={prov.id} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="font-semibold flex items-center gap-2">
                          <span>{prov.label}</span>
                          {hasServer && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                              Configured in .env
                            </span>
                          )}
                        </label>
                        <a
                          href={prov.keyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          Get key <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="relative">
                        <input
                          type={visibleKeys[prov.id] ? 'text' : 'password'}
                          value={adminKeys[prov.id] || ''}
                          onChange={(e) =>
                            setAdminKeys((prev) => ({
                              ...prev,
                              [prov.id]: e.target.value,
                            }))
                          }
                          placeholder={
                            hasServer
                              ? 'Using server .env key (leave blank)'
                              : prov.placeholder
                          }
                          className={`w-full pr-9 pl-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
                        />
                        <button
                          type="button"
                          aria-label={visibleKeys[prov.id] ? `Hide ${prov.label} key` : `Show ${prov.label} key`}
                          onClick={() =>
                            setVisibleKeys((prev) => ({
                              ...prev,
                              [prov.id]: !prev[prov.id],
                            }))
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {visibleKeys[prov.id] ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="space-y-1 pt-1">
                  <label className="font-semibold block">Local Ollama URL</label>
                  <input
                    type="text"
                    value={ollamaUrl}
                    onChange={(e) => setOllamaUrl(e.target.value)}
                    placeholder="http://localhost:11434"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
                  />
                </div>

                <div className="space-y-1 pt-1">
                  <label className="font-semibold block">
                    Kaggle Studio Voice URL (Optional Kokoro-82M GPU Worker)
                  </label>
                  <input
                    type="text"
                    value={kaggleTtsUrl}
                    onChange={(e) => setKaggleTtsUrl(e.target.value)}
                    placeholder="https://xxxx.trycloudflare.com"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputClass}`}
                  />
                  <p className="text-[10px] text-slate-400">
                    Run kaggle/wissen_kokoro_tts.ipynb on free Kaggle T4 GPU and paste the tunnel URL here (or set KAGGLE_TTS_URL in Vercel). Falls back to Edge Neural Voices automatically when offline.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="text-xs font-medium text-slate-500 hover:text-rose-600 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Progress
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        open={confirmResetOpen}
        variant="delete"
        title="Reset All Local Progress?"
        subtitle="Restore Wissen to fresh starter data"
        itemName="All Courses, Flashcards, Quiz History & XP"
        warningText="This permanently clears your local browser data and cannot be undone."
        confirmLabel="Reset Everything"
        attitude={tutorAttitude}
        darkMode={settings.darkMode}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetData();
          onClose();
        }}
      />
    </div>
  );
};
