import React, { useCallback, useState } from 'react';
import { FlashcardsView } from './components/FlashcardsView';
import { JourneyView } from './components/JourneyView';
import { LandingView } from './components/LandingView';
import { Layout } from './components/Layout';
import { OnboardingView } from './components/OnboardingView';
import {
  PracticeView,
  type ActiveLessonLaunch,
} from './components/PracticeView';
import { SettingsModal } from './components/SettingsModal';
import { TutorView } from './components/TutorView';
import { useFocusTimer } from './hooks/useFocusTimer';
import { useWissenStore } from './store/useWissenStore';
import type { NavTab, StudyMaterial, StudyTask } from './types';

export function App() {
  const {
    state,
    derived,
    updateSettings,
    setStudyPlan,
    switchCourse,
    deleteCourse,
    updateCourseDetails,
    toggleStudyTask,
    addQuestions,
    recordQuizAttempt,
    addFlashcards,
    rateFlashcard,
    deleteFlashcard,
    updateFlashcard,
    addMaterial,
    deleteMaterial,
    appendChatMessages,
    clearChat,
    resetAllData,
  } = useWissenStore();

  const [showLanding, setShowLanding] = useState(!state.settings.hasOnboarded);
  const [activeTab, setActiveTab] = useState<NavTab>('journey');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showNewTopicModal, setShowNewTopicModal] = useState(false);
  const [focusStudioOpen, setFocusStudioOpen] = useState(false);
  const focusTimer = useFocusTimer();

  const [activeLesson, setActiveLesson] = useState<ActiveLessonLaunch | null>(
    null
  );
  const [tutorPromptIntent, setTutorPromptIntent] = useState<
    string | undefined
  >();

  const handleStartLesson = useCallback(
    (dayId: string, task: StudyTask) => {
      if (task.type === 'flashcards') {
        if (!task.completed) toggleStudyTask(dayId, task.id);
        setActiveTab('review');
        return;
      }
      setActiveLesson({
        courseId: state.studyPlan.id,
        materialId: state.studyPlan.materialId,
        dayId,
        taskId: task.id,
        topic: task.topic || state.studyPlan.examName,
        title: task.title,
        mode: 'practice',
        questionCount: state.studyPlan.questionsPerQuiz || 5,
      });
    },
    [
      state.studyPlan.id,
      state.studyPlan.examName,
      state.studyPlan.materialId,
      state.studyPlan.questionsPerQuiz,
      toggleStudyTask,
    ]
  );

  const handleStartBossExam = useCallback(() => {
    setActiveLesson({
      courseId: state.studyPlan.id,
      materialId: state.studyPlan.materialId,
      topic: state.studyPlan.examName,
      title: `${state.studyPlan.examName} — Boss Mock Exam`,
      mode: 'mock',
      questionCount: Math.max(8, state.studyPlan.questionsPerQuiz || 8),
    });
  }, [
    state.studyPlan.id,
    state.studyPlan.examName,
    state.studyPlan.materialId,
    state.studyPlan.questionsPerQuiz,
  ]);

  const handleQuizFromMaterial = useCallback(
    (mat: StudyMaterial) => {
      setActiveLesson({
        courseId: state.studyPlan.id,
        materialId: mat.id,
        topic: mat.title,
        title: `Quiz: ${mat.title}`,
        mode: 'practice',
        questionCount: state.studyPlan.questionsPerQuiz || 5,
      });
    },
    [state.studyPlan.id, state.studyPlan.questionsPerQuiz]
  );

  const handleCompleteLessonNode = useCallback(
    (dayId: string, taskId: string) => {
      const day = state.studyPlan.days.find((d) => d.id === dayId);
      const task = day?.tasks.find((t) => t.id === taskId);
      if (task && !task.completed) {
        toggleStudyTask(dayId, taskId);
      }
    },
    [state.studyPlan.days, toggleStudyTask]
  );

  const handleAskTutor = useCallback((prompt: string) => {
    setActiveLesson(null);
    setTutorPromptIntent(prompt);
    setActiveTab('tutor');
  }, []);

  const clearTutorIntent = useCallback(() => {
    setTutorPromptIntent(undefined);
  }, []);

  // 1. Dedicated 3D Animated Landing / Title Page
  if (showLanding) {
    return (
      <LandingView
        darkMode={state.settings.darkMode}
        attitude={state.settings.tutorAttitude}
        hasExistingCourse={state.settings.hasOnboarded || state.savedCourses.length > 0}
        activeExamName={state.studyPlan.examName}
        onToggleDarkMode={() =>
          updateSettings({ darkMode: !state.settings.darkMode })
        }
        onStartNew={() => {
          setShowLanding(false);
          setShowNewTopicModal(true);
        }}
        onContinueCourse={() => {
          updateSettings({ hasOnboarded: true });
          setShowLanding(false);
          setActiveTab('journey');
        }}
      />
    );
  }

  // 2. Onboarding / New Topic / Upload PDF & Photo Modal
  if (!state.settings.hasOnboarded || showNewTopicModal) {
    return (
      <OnboardingView
        settings={state.settings}
        savedCourses={state.savedCourses}
        canCancel={state.settings.hasOnboarded}
        onCancel={() => setShowNewTopicModal(false)}
        onSwitchCourse={switchCourse}
        onUpdateSettings={updateSettings}
        onComplete={({ plan, questions, flashcards, material }) => {
          if (material) addMaterial(material);
          if (plan) setStudyPlan(plan);
          if (questions && questions.length > 0) addQuestions(questions);
          if (flashcards && flashcards.length > 0) addFlashcards(flashcards);
          setShowNewTopicModal(false);
          setActiveLesson(null);
          setActiveTab('journey');
        }}
      />
    );
  }

  // 3. Main 3-Tab Workspace
  return (
    <>
      <Layout
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveLesson(null);
          setActiveTab(tab);
        }}
        onOpenLanding={() => setShowLanding(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        streakDays={state.streakDays}
        xp={state.xp}
        dueFlashcardsCount={derived.dueFlashcards.length}
        darkMode={state.settings.darkMode}
        onToggleDarkMode={() =>
          updateSettings({ darkMode: !state.settings.darkMode })
        }
        focusTimer={focusTimer}
        focusStudioOpen={focusStudioOpen}
        onToggleFocusStudio={() => setFocusStudioOpen((o) => !o)}
        onCloseFocusStudio={() => setFocusStudioOpen(false)}
        dailyGoalMinutes={state.studyPlan.dailyMinutes || 30}
        activeExamName={state.studyPlan.examName}
        onTeachVoxa={handleAskTutor}
      >
        {activeLesson ? (
          <PracticeView
            key={`${activeLesson.courseId}-${activeLesson.taskId || activeLesson.materialId || activeLesson.topic}-${activeLesson.mode}`}
            courseId={state.studyPlan.id}
            courseMaterialId={state.studyPlan.materialId}
            examName={state.studyPlan.examName}
            settings={state.settings}
            questionBank={state.questions}
            attempts={state.attempts}
            materials={state.materials}
            launchLesson={activeLesson}
            darkMode={state.settings.darkMode}
            onUpdateSettings={updateSettings}
            onAddQuestions={addQuestions}
            onRecordAttempt={recordQuizAttempt}
            onCompleteLessonNode={handleCompleteLessonNode}
            onExitToJourney={() => setActiveLesson(null)}
            onAddFlashcards={addFlashcards}
            onAskTutor={handleAskTutor}
            onClearInitialIntent={() => {}}
          />
        ) : activeTab === 'journey' ? (
          <JourneyView
            studyPlan={state.studyPlan}
            savedCourses={state.savedCourses}
            settings={state.settings}
            planProgress={derived.planProgress}
            readinessScore={derived.readinessScore}
            avgScore={derived.avgScore}
            dueFlashcardsCount={derived.dueFlashcards.length}
            attempts={state.attempts}
            focusedSecondsToday={focusTimer.focusedSecondsToday}
            focusRunning={focusTimer.running}
            activeTechniqueLabel={`${focusTimer.technique.emoji} ${focusTimer.technique.name}`}
            onOpenFocusStudio={() => setFocusStudioOpen(true)}
            weakAreas={derived.sortedWeakAreas}
            materials={state.materials}
            darkMode={state.settings.darkMode}
            onStartLesson={handleStartLesson}
            onStartBossExam={handleStartBossExam}
            onOpenNewTopic={() => setShowNewTopicModal(true)}
            onSwitchCourse={switchCourse}
            onDeleteCourse={deleteCourse}
            onUpdateCourse={updateCourseDetails}
            onDeleteMaterial={deleteMaterial}
            onQuizFromMaterial={handleQuizFromMaterial}
            onUpdateSettings={updateSettings}
            onAskVoxa={handleAskTutor}
            onGoToReview={() => setActiveTab('review')}
          />
        ) : activeTab === 'review' ? (
          <FlashcardsView
            flashcards={state.flashcards}
            dueFlashcards={derived.dueFlashcards}
            settings={state.settings}
            examName={state.studyPlan.examName}
            activeCourseId={state.studyPlan.id}
            savedCourses={state.savedCourses}
            onSwitchCourse={switchCourse}
            materials={state.materials}
            darkMode={state.settings.darkMode}
            onAddFlashcards={addFlashcards}
            onRateFlashcard={rateFlashcard}
            onDeleteFlashcard={deleteFlashcard}
            onUpdateFlashcard={updateFlashcard}
            onAskVoxaCard={handleAskTutor}
            onClearInitialIntent={() => {}}
          />
        ) : (
          <TutorView
            messages={state.chat}
            settings={state.settings}
            examName={state.studyPlan.examName}
            weakAreas={derived.sortedWeakAreas}
            materials={state.materials}
            voiceEnabled={state.settings.voiceEnabled}
            initialPrompt={tutorPromptIntent}
            darkMode={state.settings.darkMode}
            onUpdateSettings={updateSettings}
            onAppendMessages={appendChatMessages}
            onClearChat={clearChat}
            onClearInitialIntent={clearTutorIntent}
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
