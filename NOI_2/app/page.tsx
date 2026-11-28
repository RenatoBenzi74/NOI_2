'use client'

import { useCallback, useEffect, useState } from 'react'
import AppShell from '@/components/AppShell'
import HomeScreen from '@/components/HomeScreen'
import ContextSelector from '@/components/ContextSelector'
import DifficultySelector from '@/components/DifficultySelector'
import ScenarioCard from '@/components/ScenarioCard'
import ConversationScreen from '@/components/ConversationScreen'
import ReflectionForm from '@/components/ReflectionForm'
import CelebrationScreen from '@/components/CelebrationScreen'
import SummaryScreen from '@/components/SummaryScreen'
import HistoryView from '@/components/HistoryView'
import DialogueView from '@/components/DialogueView'

import { generateScenario } from '@/lib/generateScenario'
import { getBestAnalysis } from '@/lib/dialogueEngine'
import {
  saveExperience,
  getExperiences,
  clearExperiences,
  generateExperienceId,
} from '@/lib/storage'

import {
  AppScreen,
  AnalysisResult,
  Context,
  ConversationTurn,
  Difficulty,
  DialogueTurn,
  DialogueEndReason,
  SavedExperience,
  Scenario,
} from '@/lib/types'

export default function Home() {
  // ============================================================
  // State
  // ============================================================
  const [screen, setScreen] = useState<AppScreen>('home')
  const [selectedContext, setSelectedContext] = useState<Context | null>(null)
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>(null)
  const [currentScenario, setCurrentScenario] = useState<Scenario | null>(null)
  const [conversationTurns, setConversationTurns] = useState<ConversationTurn[]>([])
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [reflection, setReflection] = useState('')
  const [savedExperiences, setSavedExperiences] = useState<SavedExperience[]>([])
  const [usedScenarioIds, setUsedScenarioIds] = useState<string[]>([])
  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>([])
  const [dialogueEndReason, setDialogueEndReason] = useState<DialogueEndReason | null>(null)

  // Load experiences on mount
  useEffect(() => {
    setSavedExperiences(getExperiences())
  }, [])

  // ============================================================
  // Navigation helpers
  // ============================================================

  const goTo = useCallback((s: AppScreen) => {
    setScreen(s)
    // Scroll to top on screen change
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  // ============================================================
  // Flow handlers
  // ============================================================

  const handleStartTraining = () => {
    goTo('context')
  }

  const handleContextConfirm = () => {
    if (!selectedContext) return
    goTo('difficulty')
  }

  const handleDifficultyConfirm = () => {
    if (!selectedContext || !selectedDifficulty) return
    const scenario = generateScenario(selectedContext, selectedDifficulty, usedScenarioIds)
    setCurrentScenario(scenario)
    setConversationTurns([])
    setAnalysisResult(null)
    setReflection('')
    setDialogueTurns([])
    setDialogueEndReason(null)
    goTo('scenario')
  }

  const handleRegenerate = () => {
    if (!selectedContext || !selectedDifficulty) return
    const scenario = generateScenario(selectedContext, selectedDifficulty, usedScenarioIds)
    setCurrentScenario(scenario)
    setConversationTurns([])
    setAnalysisResult(null)
    setDialogueTurns([])
    setDialogueEndReason(null)
  }

  const handleConversationComplete = (turns: ConversationTurn[]) => {
    if (!currentScenario) return
    const lastAnalysis = turns[turns.length - 1].analysis
    setConversationTurns(turns)
    setAnalysisResult(lastAnalysis)
    setUsedScenarioIds((prev) => [...prev, currentScenario.id])
    goTo('reflection')
  }

  const handleDialogueComplete = (turns: DialogueTurn[], endReason: DialogueEndReason) => {
    if (!currentScenario) return

    setDialogueTurns(turns)
    setDialogueEndReason(endReason)

    // Track used scenario
    setUsedScenarioIds((prev) => [...prev, currentScenario.id])

    // Use the best analysis from all turns
    const bestAnalysis = getBestAnalysis(turns)
    if (bestAnalysis) {
      setAnalysisResult(bestAnalysis)
      // Also set userResponse to the last turn's response for display purposes
      if (turns.length > 0) {
        setUserResponse(turns[turns.length - 1].userResponse)
      }
    }

    if (endReason === 'resolved') {
      goTo('celebration')
    } else if (endReason === 'closed') {
      goTo('dialogue_end')
    } else {
      // timeout
      goTo('feedback')
    }
  }

  const handleReflectionSave = (ref: string) => {
    setReflection(ref)

    if (currentScenario && selectedContext && analysisResult) {
      const lastUserResponse = conversationTurns[conversationTurns.length - 1]?.userResponse ?? ''
      const experience: SavedExperience = {
        id: generateExperienceId(),
        timestamp: Date.now(),
        context: selectedContext,
        scenario: currentScenario,
        userResponse: lastUserResponse,
        analysis: analysisResult,
        reflection: ref,
        turns: conversationTurns,
        dialogueTurns: dialogueTurns.length > 0 ? dialogueTurns : undefined,
        dialogueEndReason: dialogueEndReason ?? undefined,
      }
      saveExperience(experience)
      setSavedExperiences(getExperiences())
    }

    goTo('summary')
  }

  const handleRestartSameContext = () => {
    if (!selectedContext || !selectedDifficulty) {
      goTo('context')
      return
    }
    const scenario = generateScenario(selectedContext, selectedDifficulty, usedScenarioIds)
    setCurrentScenario(scenario)
    setConversationTurns([])
    setAnalysisResult(null)
    setReflection('')
    setDialogueTurns([])
    setDialogueEndReason(null)
    goTo('scenario')
  }

  const handleChangeContext = () => {
    setSelectedContext(null)
    setSelectedDifficulty(null)
    setCurrentScenario(null)
    setConversationTurns([])
    setAnalysisResult(null)
    setReflection('')
    setDialogueTurns([])
    setDialogueEndReason(null)
    goTo('context')
  }

  const handleClearHistory = () => {
    if (window.confirm('Vuoi eliminare tutto lo storico? Questa azione non è reversibile.')) {
      clearExperiences()
      setSavedExperiences([])
    }
  }

  // ============================================================
  // Render
  // ============================================================

  const renderScreen = () => {
    switch (screen) {

      case 'home':
        return (
          <HomeScreen
            onStart={handleStartTraining}
            onHistory={() => goTo('history')}
          />
        )

      case 'context':
        return (
          <ContextSelector
            selected={selectedContext}
            onSelect={setSelectedContext}
            onConfirm={handleContextConfirm}
            onBack={() => goTo('home')}
          />
        )

      case 'difficulty':
        return (
          <DifficultySelector
            selected={selectedDifficulty}
            onSelect={setSelectedDifficulty}
            onConfirm={handleDifficultyConfirm}
            onBack={() => goTo('context')}
          />
        )

      case 'scenario':
        if (!currentScenario) return null
        return (
          <ScenarioCard
            scenario={currentScenario}
            onProceed={() => goTo('conversation')}
            onRegenerate={handleRegenerate}
            onBack={() => goTo('context')}
          />
        )

      case 'conversation':
        if (!currentScenario || !selectedContext) return null
        return (
          <ConversationScreen
            scenario={currentScenario}
            context={selectedContext}
            onComplete={handleConversationComplete}
            onBack={() => goTo('scenario')}
          />
        )
      case 'reflection':
        return (
          <ReflectionForm
            onSave={handleReflectionSave}
            onBack={() => goTo('conversation')}
          />
        )

      case 'celebration':
        if (!analysisResult || !selectedContext) return null
        return (
          <CelebrationScreen
            globalState={analysisResult.globalState}
            globalStateNuance={analysisResult.globalStateNuance}
            context={selectedContext}
            onNewScenario={handleRestartSameContext}
            onChangeContext={handleChangeContext}
            onViewSummary={() => goTo('feedback')}
          />
        )

      case 'summary':
        if (!currentScenario || !selectedContext || !analysisResult) return null
        return (
          <SummaryScreen
            context={selectedContext}
            scenario={currentScenario}
            turns={conversationTurns}
            analysis={analysisResult}
            reflection={reflection}
            onRestart={handleRestartSameContext}
            onChangeContext={handleChangeContext}
            onHistory={() => goTo('history')}
          />
        )

      case 'history':
        return (
          <HistoryView
            experiences={savedExperiences}
            onClose={() => goTo(analysisResult ? 'summary' : 'home')}
            onClear={handleClearHistory}
          />
        )

      default:
        return null
    }
  }

  return (
    <AppShell>
      {renderScreen()}
    </AppShell>
  )
}
