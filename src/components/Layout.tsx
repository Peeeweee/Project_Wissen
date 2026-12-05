import React from 'react';
import {
  BookOpen,
  BrainCircuit,
  CalendarRange,
  FileUp,
  Flame,
  Layers,
  LayoutDashboard,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { NavTab } from '../types';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSettings: () => void;
  activeExam: string;
  aiBrainLabel: string;
  streakDays: number;
  xp: number;
  dueFlashcardsCount: number;
  hasLiveAi: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'plan', label: 'Study Plan', shortLabel: 'Plan', icon: CalendarRange },
  { id: 'practice', label: 'Practice & Exams', shortLabel: 'Practice', icon: BookOpen },
  { id: 'flashcards', label: 'Flashcards', shortLabel: 'Cards', icon: Layers },
  { id: 'tutor', label: 'Voxa AI Tutor', shortLabel: 'Tutor', icon: BrainCircuit },
  { id: 'materials', label: 'Notes & PDFs', shortLabel: 'Notes', icon: FileUp },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  activeExam,
  aiBrainLabel,
  streakDays,
  xp,
  dueFlashcardsCount,
  darkMode,
  onToggleDarkMode,
  children,
}) => {
  return (
    <div
      className={`min-h-screen flex transition-colors duration-200 ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#F7F8FC] text-slate-900'
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 border-r z-30 ${
          darkMode
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white border-slate-200/80'
        }`}
      >
        {/* Brand */}
        <div className="px-5 pt-6 pb-4 flex items-center justify-between">
          <button
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-3 text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-extrabold text-lg tracking-tight leading-none">
                Wissavox
              </div>
              <div
                className={`text-[11px] font-medium mt-0.5 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                AI Exam Prep Studio
              </div>
            </div>
          </button>
        </div>

        {/* Active Exam Pill */}
        <div className="px-4 pb-3">
          <button
            onClick={() => onSelectTab('plan')}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
              darkMode
                ? 'bg-slate-800/70 border-slate-700/80 hover:border-indigo-500/60'
                : 'bg-indigo-50/70 border-indigo-100 hover:border-indigo-300'
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Active Goal
            </div>
            <div className="text-xs font-semibold truncate mt-0.5">{activeExam}</div>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? darkMode
                      ? 'bg-indigo-500/20 text-indigo-300 shadow-xs'
                      : 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : darkMode
                    ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-[18px] h-[18px]" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'flashcards' && dueFlashcardsCount > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    }`}
                  >
                    {dueFlashcardsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Status & Settings */}
        <div className="p-4 space-y-3 border-t border-slate-200/70 dark:border-slate-800">
          {/* AI Engine Status Card (Seamless for Students) */}
          <button
            onClick={onOpenSettings}
            className={`w-full p-3 rounded-xl border text-left transition-all ${
              darkMode
                ? 'bg-emerald-950/40 border-emerald-800/60 hover:border-emerald-600'
                : 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-700 dark:text-emerald-300">
                  Voxa AI • Ready
                </span>
              </span>
              <Settings className="w-3.5 h-3.5 opacity-60" />
            </div>
            <p
              className={`text-[11px] mt-1 leading-snug truncate ${
                darkMode ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              {aiBrainLabel} • Switch AI
            </p>
          </button>

          {/* Mini Stats & Theme */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1 text-orange-500">
                <Flame className="w-4 h-4 fill-orange-500" />
                {streakDays}d
              </span>
              <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                {xp} XP
              </span>
            </div>
            <button
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`p-2 rounded-lg transition-colors ${
                darkMode
                  ? 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-68 min-w-0">
        {/* Mobile Top Bar */}
        <header
          className={`lg:hidden sticky top-0 z-20 px-4 py-3 flex items-center justify-between border-b backdrop-blur-md ${
            darkMode
              ? 'bg-slate-900/90 border-slate-800'
              : 'bg-white/90 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-fuchsia-500 flex items-center justify-center text-white">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-display font-extrabold text-base">Wissavox</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenSettings}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
            >
              <Wifi className="w-3.5 h-3.5" />
              AI Ready
            </button>
            <button
              onClick={onToggleDarkMode}
              className={`p-2 rounded-lg ${
                darkMode ? 'bg-slate-800 text-amber-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 border-t px-1 py-1.5 flex items-center justify-around backdrop-blur-md ${
          darkMode
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-white/95 border-slate-200'
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center px-2 py-1 rounded-lg min-w-[54px] transition-colors ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : darkMode
                  ? 'text-slate-400'
                  : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold mt-0.5">
                {item.shortLabel}
              </span>
              {item.id === 'flashcards' && dueFlashcardsCount > 0 && (
                <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
