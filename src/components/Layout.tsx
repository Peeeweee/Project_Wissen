import React from 'react';
import {
  Cloud,
  Flame,
  Layers,
  Map,
  Mic,
  Moon,
  Settings,
  Sun,
  Zap,
} from 'lucide-react';
import type { NavTab } from '../types';
import type { FocusTimerController } from '../hooks/useFocusTimer';
import { FocusStudioMenu } from './FocusStudioMenu';
import { WissenLogo } from './WissenLogo';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenLanding?: () => void;
  onOpenSettings: () => void;
  onOpenCloudSync?: () => void;
  cloudSynced?: boolean;
  streakDays: number;
  xp: number;
  dueFlashcardsCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  focusTimer: FocusTimerController;
  focusStudioOpen: boolean;
  onToggleFocusStudio: () => void;
  onCloseFocusStudio: () => void;
  dailyGoalMinutes: number;
  activeExamName: string;
  onTeachVoxa?: (prompt: string) => void;
  children: React.ReactNode;
}

const TABS: Array<{
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'journey', label: 'Journey', icon: Map },
  { id: 'review', label: 'Review', icon: Layers },
  { id: 'tutor', label: 'Voxa', icon: Mic },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  onOpenLanding,
  onOpenSettings,
  onOpenCloudSync,
  cloudSynced,
  streakDays,
  xp,
  dueFlashcardsCount,
  darkMode,
  onToggleDarkMode,
  focusTimer,
  focusStudioOpen,
  onToggleFocusStudio,
  onCloseFocusStudio,
  dailyGoalMinutes,
  activeExamName,
  onTeachVoxa,
  children,
}) => {
  const showAmbient =
    focusTimer.ambientThemeEnabled &&
    (focusTimer.isAmbientActive || focusStudioOpen);
  const ambientTheme = focusTimer.activeTheme;
  const focusProgressPct =
    focusTimer.totalPhaseSeconds > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              (1 - focusTimer.secondsLeft / focusTimer.totalPhaseSeconds) * 100
            )
          )
        )
      : 0;

  return (
    <div
      style={
        showAmbient
          ? {
              backgroundColor: darkMode
                ? ambientTheme.darkBg
                : ambientTheme.lightBg,
              backgroundImage: darkMode
                ? ambientTheme.darkGlow
                : ambientTheme.lightGlow,
            }
          : undefined
      }
      className={`min-h-screen flex flex-col transition-all duration-700 ${
        darkMode ? 'bg-[#0B0E17] text-slate-100' : 'bg-[#FFFBF5] text-slate-900'
      }`}
    >
      {/* Clean Sticky Top Header */}
      <header
        style={
          showAmbient
            ? {
                backgroundColor: darkMode
                  ? ambientTheme.darkHeaderBg
                  : ambientTheme.lightHeaderBg,
              }
            : undefined
        }
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-700 ${
          darkMode
            ? 'bg-[#0B0E17]/90 border-slate-800/80'
            : 'bg-[#FFFBF5]/90 border-stone-200/80'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand (Click to view 3D Home Landing Page) */}
          <button
            onClick={() => (onOpenLanding ? onOpenLanding() : onSelectTab('journey'))}
            title="View Wissen 3D Home"
            className="flex items-center gap-2.5 group"
          >
            <WissenLogo className="w-9 h-9 rounded-xl shadow-sm group-hover:scale-105 transition-transform" />
            <span className="font-display font-extrabold text-lg tracking-tight">
              Wissen
            </span>
          </button>

          {/* Center 3-Tab Pill Navigation (Desktop) */}
          <nav
            className={`hidden sm:flex items-center gap-1 p-1 rounded-2xl border ${
              darkMode
                ? 'bg-[#131826] border-slate-800/90 shadow-md shadow-black/20'
                : 'bg-white border-stone-200/90 shadow-2xs'
            }`}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onSelectTab(tab.id)}
                  className={`relative px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : darkMode
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'review' && dueFlashcardsCount > 0 && (
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
                        isActive
                          ? 'bg-white/25 text-white'
                          : 'bg-amber-400 text-amber-950'
                      }`}
                    >
                      {dueFlashcardsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Compact Stats & Controls */}
          <div className="flex items-center gap-2">
            {/* Global App-Wide Focus Timer Pill & Studio Popover */}
            <FocusStudioMenu
              timer={focusTimer}
              open={focusStudioOpen}
              onToggleOpen={onToggleFocusStudio}
              onClose={onCloseFocusStudio}
              dailyGoalMinutes={dailyGoalMinutes}
              activeExamName={activeExamName}
              darkMode={darkMode}
              onTeachVoxa={onTeachVoxa}
            />

            <div
              className={`hidden md:flex items-center gap-3 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${
                darkMode
                  ? 'bg-[#131826] border-slate-800/90'
                  : 'bg-white border-stone-200'
              }`}
            >
              <span className="flex items-center gap-1 text-orange-500">
                <Flame className="w-4 h-4 fill-orange-500" />
                {streakDays}
              </span>
              <span className="flex items-center gap-1 text-amber-500">
                <Zap className="w-4 h-4 fill-amber-400" />
                {xp}
              </span>
            </div>

            {onOpenCloudSync && (
              <button
                onClick={onOpenCloudSync}
                title={cloudSynced ? 'Cloud Sync Connected' : 'Cloud Sync & Backup'}
                aria-label="Cloud Sync and Backup"
                className={`p-2 rounded-xl border transition-colors relative ${
                  cloudSynced
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                    : darkMode
                    ? 'bg-[#131826] border-slate-800/90 text-slate-300 hover:border-indigo-500'
                    : 'bg-white border-stone-200 text-slate-600 hover:border-indigo-400'
                }`}
              >
                <Cloud className="w-4 h-4" />
                {cloudSynced && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500" />
                )}
              </button>
            )}

            <button
              onClick={onToggleDarkMode}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`p-2 rounded-xl border transition-colors ${
                darkMode
                  ? 'bg-[#131826] border-slate-800/90 text-amber-300 hover:bg-slate-800'
                  : 'bg-white border-stone-200 text-slate-600 hover:bg-stone-100'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={onOpenSettings}
              title="AI Brain & Settings"
              aria-label="Open Settings"
              className={`p-2 rounded-xl border transition-colors ${
                darkMode
                  ? 'bg-[#131826] border-slate-800/90 text-slate-300 hover:border-indigo-500'
                  : 'bg-white border-stone-200 text-slate-600 hover:border-indigo-400'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Seamless Live Focus Progress Rail under Header */}
        {(focusTimer.running ||
          focusTimer.secondsLeft !== focusTimer.totalPhaseSeconds) && (
          <div className="w-full h-[3px] bg-black/5 dark:bg-white/5 overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${ambientTheme.barGradient} transition-all duration-700`}
              style={{ width: `${Math.max(2, focusProgressPct)}%` }}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 sm:pb-12">
        {children}
      </main>

      {/* Mobile Bottom 3-Tab Dock */}
      <nav
        className={`sm:hidden fixed bottom-0 inset-x-0 z-30 border-t px-4 py-2 flex items-center justify-around backdrop-blur-md ${
          darkMode
            ? 'bg-[#0B0E17]/95 border-slate-800/90'
            : 'bg-[#FFFBF5]/95 border-stone-200'
        }`}
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center px-5 py-1.5 rounded-2xl transition-colors ${
                isActive
                  ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400'
                  : darkMode
                  ? 'text-slate-400'
                  : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-bold mt-0.5">{tab.label}</span>
              {tab.id === 'review' && dueFlashcardsCount > 0 && (
                <span className="absolute top-1 right-3 w-2.5 h-2.5 rounded-full bg-amber-400 border-2 border-[#FFFBF5] dark:border-[#11131C]" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
