import React, { useCallback, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { Layout } from './components/Layout';
import { MaterialsView } from './components/MaterialsView';
import { PracticeView } from './components/PracticeView';
import { SettingsModal } from './components/SettingsModal';
import { StudyPlanView } from './components/StudyPlanView';
import { TutorView } from './components/TutorView';
import { getModelDisplayLabel } from './data/aiModels';
import { useWissavoxStore } from './store/useWissavoxStore';
import type { NavTab, StudyMaterial } from './types';

export function App() {
  const {
    state,
    derived,
    updateSettings,
    setStudyPlan,
    toggleStudyTask,
    addQuestions,
    recordQuizAttempt,
    addFlashcards,
    rateFlashcard,
    deleteFlashcard,
    addMaterial,
    deleteMaterial,
    appendChatMessages,
    clearChat,
    resetAllData,
  } = useWissavoxStore();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Cross-view quick intents
  const [practiceTopicIntent, setPracticeTopicIntent] = useState<string | undefined>();
  const [practiceMaterialIntent, setPracticeMaterialIntent] = useState<
    string | undefined
  >();
  const [flashcardMaterialIntent, setFlashcardMaterialIntent] = useState<
    string | undefined
  >();
  const [tutorPromptIntent, setTutorPromptIntent] = useState<string | undefined>();
  const [tutorMaterialIntent, setTutorMaterialIntent] = useState<string | undefined>();

  const handleQuickDrillTopic = useCallback((topic: string) => {
    setPracticeTopicIntent(topic);
    setActiveTab('practice');
  }, []);

  const handleAskTutor = useCallback((prompt: string, materialId?: string) => {
    setTutorPromptIntent(prompt);
    setTutorMaterialIntent(materialId);
    setActiveTab('tutor');
  }, []);

  const handleGenerateQuizFromMaterial = useCallback((mat: StudyMaterial) => {
    setPracticeMaterialIntent(mat.id);
    setActiveTab('practice');
  }, []);

  const handleGenerateCardsFromMaterial = useCallback((mat: StudyMaterial) => {
    setFlashcardMaterialIntent(mat.id);
    setActiveTab('flashcards');
  }, []);

  const handleAskTutorFromMaterial = useCallback(
    (mat: StudyMaterial) => {
      handleAskTutor(
        `Let's review my uploaded notes "${mat.title}". Give me the 3 highest-yield takeaways and test me with 1 question.`,
        mat.id
      );
    },
    [handleAskTutor]
  );

  const clearPracticeIntent = useCallback(() => {
    setPracticeTopicIntent(undefined);
    setPracticeMaterialIntent(undefined);
  }, []);

  const clearFlashcardIntent = useCallback(() => {
    setFlashcardMaterialIntent(undefined);
  }, []);

  const clearTutorIntent = useCallback(() => {
    setTutorPromptIntent(undefined);
    setTutorMaterialIntent(undefined);
  }, []);

  return (
    <>
      <Layout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        activeExam={state.studyPlan.examName}
        aiBrainLabel={getModelDisplayLabel(
          state.settings.aiProvider || 'auto',
          state.settings.aiModel || 'auto'
        )}
        streakDays={state.streakDays}
        xp={state.xp}
        dueFlashcardsCount={derived.dueFlashcards.length}
        hasLiveAi={derived.hasLiveAi}
        darkMode={state.settings.darkMode}
        onToggleDarkMode={() =>
          updateSettings({ darkMode: !state.settings.darkMode })
        }
      >
        {activeTab === 'dashboard' && (
          <DashboardView
            studentName={state.settings.studentName}
            studyPlan={state.studyPlan}
            readinessScore={derived.readinessScore}
            planProgress={derived.planProgress}
            completedTasks={derived.completedTasks}
            totalTasks={derived.totalTasks}
            streakDays={state.streakDays}
            dueFlashcardsCount={derived.dueFlashcards.length}
            avgScore={derived.avgScore}
            weakAreas={derived.sortedWeakAreas}
            hasLiveAi={derived.hasLiveAi}
            darkMode={state.settings.darkMode}
            onToggleTask={toggleStudyTask}
            onNavigate={setActiveTab}
            onQuickDrillTopic={handleQuickDrillTopic}
            onAskTutorTopic={(p) => handleAskTutor(p)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'plan' && (
          <StudyPlanView
            studyPlan={state.studyPlan}
            settings={state.settings}
            weakAreas={derived.sortedWeakAreas}
            materials={state.materials}
            darkMode={state.settings.darkMode}
            onSavePlan={setStudyPlan}
            onToggleTask={toggleStudyTask}
            onNavigate={setActiveTab}
            onQuickDrillTopic={handleQuickDrillTopic}
            onAskTutorTopic={(p) => handleAskTutor(p)}
          />
        )}

        {activeTab === 'practice' && (
          <PracticeView
            examName={state.studyPlan.examName}
            settings={state.settings}
            questionBank={state.questions}
            attempts={state.attempts}
            materials={state.materials}
            initialTopic={practiceTopicIntent}
            initialMaterialId={practiceMaterialIntent}
            darkMode={state.settings.darkMode}
            onUpdateSettings={updateSettings}
            onAddQuestions={addQuestions}
            onRecordAttempt={recordQuizAttempt}
            onAddFlashcards={addFlashcards}
            onAskTutor={(p) => handleAskTutor(p)}
            onClearInitialIntent={clearPracticeIntent}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsView
            flashcards={state.flashcards}
            dueFlashcards={derived.dueFlashcards}
            settings={state.settings}
            examName={state.studyPlan.examName}
            materials={state.materials}
            initialMaterialId={flashcardMaterialIntent}
            darkMode={state.settings.darkMode}
            onAddFlashcards={addFlashcards}
            onRateFlashcard={rateFlashcard}
            onDeleteFlashcard={deleteFlashcard}
            onClearInitialIntent={clearFlashcardIntent}
          />
        )}

        {activeTab === 'tutor' && (
          <TutorView
            messages={state.chat}
            settings={state.settings}
            examName={state.studyPlan.examName}
            weakAreas={derived.sortedWeakAreas}
            materials={state.materials}
            voiceEnabled={state.settings.voiceEnabled}
            initialPrompt={tutorPromptIntent}
            initialMaterialId={tutorMaterialIntent}
            darkMode={state.settings.darkMode}
            onUpdateSettings={updateSettings}
            onAppendMessages={appendChatMessages}
            onClearChat={clearChat}
            onClearInitialIntent={clearTutorIntent}
          />
        )}

        {activeTab === 'materials' && (
          <MaterialsView
            materials={state.materials}
            settings={state.settings}
            darkMode={state.settings.darkMode}
            onAddMaterial={addMaterial}
            onDeleteMaterial={deleteMaterial}
            onGenerateQuizFromMaterial={handleGenerateQuizFromMaterial}
            onGenerateCardsFromMaterial={handleGenerateCardsFromMaterial}
            onAskTutorFromMaterial={handleAskTutorFromMaterial}
          />
        )}
      </Layout>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        onUpdateSettings={updateSettings}
        onResetData={resetAllData}
      />
    </>
  );
}

export default App;
