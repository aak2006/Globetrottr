import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, AlertBanner } from '../../components/ui'
import { QUIZ_STEPS } from '../../data/quizQuestions'
import type {
  TravellerPreferences,
  TravellerPreferenceSubmission,
} from '../../types/preferenceQuiz'
import {
  preferenceQuizService,
  defaultPreferences,
} from '../../services/preferenceQuizService'
import QuizProgressBar from './quiz/QuizProgressBar'
import QuizStepView from './quiz/QuizStepView'
import QuizReviewView from './quiz/QuizReviewView'
import QuizSuccessView from './quiz/QuizSuccessView'

type ViewMode = 'intro' | 'quiz' | 'review' | 'success'

export default function PreferenceQuiz() {
  const [viewMode, setViewMode] = useState<ViewMode>('intro')
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [maxReachedStep, setMaxReachedStep] = useState<number>(1)
  const [preferences, setPreferences] = useState<TravellerPreferences>(defaultPreferences)
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [submissionResult, setSubmissionResult] = useState<TravellerPreferenceSubmission | null>(null)
  const [hasPreviousSubmission, setHasPreviousSubmission] = useState<boolean>(false)

  // Load previously saved preferences if available
  useEffect(() => {
    let isMounted = true
    preferenceQuizService.getSavedPreferences().then((saved) => {
      if (!isMounted || !saved) return
      setPreferences(saved.preferences)
      setSubmissionResult(saved)
      setHasPreviousSubmission(true)
    })
    return () => {
      isMounted = false
    }
  }, [])

  // Scroll to top when changing steps
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // --- ANSWER UPDATERS ---

  const handleSingleSelect = (questionId: keyof TravellerPreferences, value: string) => {
    setPreferences((prev) => ({
      ...prev,
      [questionId]: value,
    }))
    // Clear validation error if present
    if (validationErrors[questionId]) {
      setValidationErrors((prev) => {
        const next = { ...prev }
        delete next[questionId]
        return next
      })
    }
  }

  const handleMultiSelectToggle = (
    questionId: 'interests' | 'activities_to_avoid',
    value: string
  ) => {
    setPreferences((prev) => {
      const currentList = prev[questionId] || []
      const exists = currentList.includes(value)
      const updatedList = exists
        ? currentList.filter((item) => item !== value)
        : [...currentList, value]

      return {
        ...prev,
        [questionId]: updatedList,
      }
    })

    if (validationErrors[questionId]) {
      setValidationErrors((prev) => {
        const next = { ...prev }
        delete next[questionId]
        return next
      })
    }
  }

  const handleTextChange = (
    questionId: 'additional_notes' | 'avoid_custom_text',
    value: string
  ) => {
    setPreferences((prev) => ({
      ...prev,
      [questionId]: value,
    }))
  }

  // --- STEP VALIDATION ---

  const validateCurrentStep = (stepNumber: number): boolean => {
    const stepConfig = QUIZ_STEPS.find((s) => s.stepNumber === stepNumber)
    if (!stepConfig) return true

    const errors: Record<string, string> = {}

    for (const q of stepConfig.questions) {
      if (!q.required) continue

      if (q.type === 'multiple') {
        const selected = preferences[q.id as 'interests' | 'activities_to_avoid'] || []
        if (selected.length === 0) {
          errors[q.id] = 'Please select at least one option to continue.'
        }
      } else {
        const val = preferences[q.id as keyof TravellerPreferences]
        if (!val || typeof val !== 'string' || !val.trim()) {
          errors[q.id] = 'Please select an answer to continue.'
        }
      }
    }

    setValidationErrors(errors)

    // Take the traveller straight to the first question they skipped
    const firstMissing = stepConfig.questions.find((q) => errors[q.id])
    if (firstMissing) {
      requestAnimationFrame(() => {
        const el = document.getElementById(`quiz-q-${firstMissing.id}`)
        if (!el) return
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
        el.focus({ preventScroll: true })
      })
    }

    return Object.keys(errors).length === 0
  }

  // --- NAVIGATION ---

  const handleStartQuiz = () => {
    setViewMode('quiz')
    setCurrentStep(1)
    scrollToTop()
  }

  const handleNextStep = () => {
    if (!validateCurrentStep(currentStep)) return

    if (currentStep < QUIZ_STEPS.length) {
      const nextStep = currentStep + 1
      setCurrentStep(nextStep)
      setMaxReachedStep((prev) => Math.max(prev, nextStep))
      setValidationErrors({})
      scrollToTop()
    } else {
      // Completed all 6 steps, proceed to review
      setViewMode('review')
      scrollToTop()
    }
  }

  const handlePrevStep = () => {
    setValidationErrors({})
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
      scrollToTop()
    } else {
      // Back to intro
      setViewMode('intro')
      scrollToTop()
    }
  }

  const handleJumpToStep = (stepNumber: number) => {
    setValidationErrors({})
    setCurrentStep(stepNumber)
    setViewMode('quiz')
    scrollToTop()
  }

  // --- SUBMISSION ---

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true)
    try {
      const result = await preferenceQuizService.submitPreferences(preferences)
      setSubmissionResult(result)
      setHasPreviousSubmission(true)
      setViewMode('success')
      scrollToTop()
    } catch (e) {
      console.error('Submission failed:', e)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRetakeQuiz = async () => {
    await preferenceQuizService.clearSavedPreferences()
    setPreferences(defaultPreferences)
    setSubmissionResult(null)
    setHasPreviousSubmission(false)
    setCurrentStep(1)
    setMaxReachedStep(1)
    setViewMode('quiz')
    scrollToTop()
  }

  const currentStepConfig = QUIZ_STEPS.find((s) => s.stepNumber === currentStep) || QUIZ_STEPS[0]

  return (
    <div className="space-y-6 pb-16">
      {/* Top Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="hover:text-sage transition-colors">
          Home
        </Link>
        <span>/</span>
        <Link to="/traveller/dashboard" className="hover:text-sage transition-colors">Traveller</Link>
        <span>/</span>
        <span className="text-sage font-semibold">Preference Quiz</span>
      </nav>

      {/* VIEW: INTRO LANDING */}
      {viewMode === 'intro' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Hero Banner */}
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-navy via-navy to-navy-dark p-8 sm:p-12 text-cream shadow-sm">
            <div className="relative z-10 max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide uppercase text-sun backdrop-blur-sm border border-white/20">
                <span>✨</span> Personalised Group Travel
              </span>

              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl text-cream">
                Find Your Travel Style
              </h1>

              <p className="text-base text-cream/80 sm:text-lg leading-relaxed">
                A few quick questions will help us personalise your group travel experience.
                Discover whether you thrive on a relaxed, balanced, or active adventure itinerary.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-cream/70">
                <span className="flex items-center gap-1.5">
                  <span>⏱️</span> Takes ~2–3 minutes
                </span>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <span>🎯</span> 6 easy steps
                </span>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <span>🔒</span> Tailored just for you
                </span>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={handleStartQuiz}
                  className="font-bold shadow-sm text-base px-8 py-3"
                >
                  Start Quiz →
                </Button>

                {hasPreviousSubmission && submissionResult && (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setViewMode('review')}
                    className="border-white/40 text-cream hover:bg-white/10 text-sm"
                  >
                    View Saved Preferences
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Feature Highlight Cards */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <Card className="p-6 bg-white border-navy/10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cream text-2xl border border-navy/10">
                ☕
              </div>
              <h3 className="mt-4 text-base font-bold text-navy">
                Comfort-Aware Pacing
              </h3>
              <p className="mt-1 text-xs text-ink/70 leading-relaxed">
                We calibrate morning start times, breaks, and daily activity density so your holiday never feels like a rush.
              </p>
            </Card>

            <Card className="p-6 bg-white border-navy/10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cream text-2xl border border-navy/10">
                🔀
              </div>
              <h3 className="mt-4 text-base font-bold text-navy">
                Controlled Divergence
              </h3>
              <p className="mt-1 text-xs text-ink/70 leading-relaxed">
                Branch into sub-group activities (trekking vs tea lounge) while always reuniting at planned meeting points.
              </p>
            </Card>

            <Card className="p-6 bg-white border-navy/10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cream text-2xl border border-navy/10">
                🧗
              </div>
              <h3 className="mt-4 text-base font-bold text-navy">
                Matched Itinerary Styles
              </h3>
              <p className="mt-1 text-xs text-ink/70 leading-relaxed">
                Empowers Globetrottr to generate and suggest the perfect itinerary: Relaxed, Balanced, or Adventure.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* VIEW: QUIZ STEPS */}
      {viewMode === 'quiz' && (
        <div className="space-y-6">
          {/* Progress Bar */}
          <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-xs">
            <QuizProgressBar
              currentStep={currentStep}
              totalSteps={QUIZ_STEPS.length}
              stepTitles={QUIZ_STEPS.map((s) => ({
                stepNumber: s.stepNumber,
                title: s.title,
                icon: s.icon,
              }))}
              maxReachedStep={maxReachedStep}
              onStepClick={handleJumpToStep}
            />
          </div>

          {/* Validation Notice Banner if errors present */}
          {Object.keys(validationErrors).length > 0 && (
            <AlertBanner variant="error" title="Required Fields Missing">
              Please answer the required questions highlighted below before proceeding to the next step.
            </AlertBanner>
          )}

          {/* Question View */}
          <QuizStepView
            step={currentStepConfig}
            preferences={preferences}
            onSingleSelect={handleSingleSelect}
            onMultiSelectToggle={handleMultiSelectToggle}
            onTextChange={handleTextChange}
            errors={validationErrors}
          />

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-6 border-t border-navy/10">
            <Button variant="ghost" onClick={handlePrevStep} className="text-ink/60 hover:text-navy">
              ← {currentStep === 1 ? 'Back to Intro' : 'Previous Step'}
            </Button>

            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                size="md"
                onClick={handleNextStep}
                className="font-bold px-6 shadow-xs"
              >
                {currentStep === QUIZ_STEPS.length ? 'Review Answers →' : 'Continue →'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: REVIEW */}
      {viewMode === 'review' && (
        <QuizReviewView
          preferences={preferences}
          onEditStep={handleJumpToStep}
          onConfirmSubmit={handleConfirmSubmit}
          onBack={() => {
            setCurrentStep(6)
            setViewMode('quiz')
            scrollToTop()
          }}
          isSubmitting={isSubmitting}
        />
      )}

      {/* VIEW: SUCCESS */}
      {viewMode === 'success' && submissionResult && (
        <QuizSuccessView
          submission={submissionResult}
          onRetakeQuiz={handleRetakeQuiz}
          onReviewAnswers={() => {
            setViewMode('review')
            scrollToTop()
          }}
        />
      )}
    </div>
  )
}
