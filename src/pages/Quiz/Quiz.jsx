import React, { useState, useEffect, useMemo, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { fetchSubjectsFromSupabase } from '../../services/papersService';
import { generateQuizWithGemini, getCuratedPracticeQuestions, AiQuizRequestError } from '../../services/aiQuizService';
import { authHelper } from '../../services/supabase';
import { recordQuizAttempt, getStudentPrefs, getRevisionDeckIds, toggleRevisionCard, quizQuestionToFlashcard } from '../../utils/studyTracker';
import { canSubmitAnswer, scoreAnswers, getAnswerState } from '../../utils/quizSession';
import { resolveQuizSource, buildQuizAnalytics, getMissedQuizTopics } from '../../utils/quizProvenance';
import { getDepartmentIcon } from '../../utils/paperExplorer';
import { fireConfetti } from '../../utils/confetti';
import { useToast } from '../../utils/toast';
import { SubjectCardSkeleton } from '../../components/ui/Skeleton';
import PageHeader from '../../components/PageHeader/PageHeader';
import Modal from '../../components/ui/Modal';
import AppIcon from '../../components/ui/AppIcon';
import './Quiz.css';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const QUESTION_COUNTS = [5, 10, 15, 20];
const LETTERS = ['A', 'B', 'C', 'D'];

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/* Bilingual helper for step-by-step explanations */
function buildStepByStepExplanation(q, lang = 'en') {
  const correctOpt = q.options?.[q.correct] ?? '';
  if (lang === 'ur') {
    return `درست جواب "${LETTERS[q.correct]}: ${correctOpt}" ہے۔ وضاحت: ${
      q.hint || 'یہ تصور کامسیٹس کے امتحانات میں بنیادی اہمیت رکھتا ہے۔'
    } (Step 1: سوال کے کلیدی تصور کو پہچانیں → Step 2: غلط آپشنز کو خارج کریں → Step 3: درست اصول لاگو کریں)۔`;
  }
  return `Step 1: Identify the core concept tested in "${q.question}". Step 2: Option ${LETTERS[q.correct]} ("${correctOpt}") directly satisfies the condition. Step 3: ${
    q.hint || 'Review lecture notes on this topic for similar exam variations.'
  }`;
}

/* ── Animated Option Button ── */
function AnimatedOption({ letter, opt, index, selectedOption, revealed, showFeedback, correct, onClick, disabled }) {
  const isSelected = selectedOption === index;
  const isLockedSelected = revealed && !showFeedback && isSelected;
  let optionClass = 'quiz-option-btn';
  if (isSelected) optionClass += ' selected';
  if (isLockedSelected) optionClass += ' locked';
  if (showFeedback) {
    if (index === correct) optionClass += ' correct';
    else if (isSelected) optionClass += ' incorrect';
  }

  let stateTag = null;
  if (showFeedback && index === correct) {
    stateTag = 'Correct';
  } else if (showFeedback && isSelected && index !== correct) {
    stateTag = 'Incorrect';
  } else if (isLockedSelected) {
    stateTag = 'Recorded';
  } else if (isSelected && !revealed) {
    stateTag = 'Selected';
  }

  return (
    <m.button
      key={index}
      type="button"
      className={optionClass}
      onClick={() => !revealed && onClick(index)}
      disabled={disabled}
      aria-pressed={isSelected}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.04 }}
    >
      <span className="quiz-option-letter mono-code">{letter}</span>
      <span className="quiz-option-text">{opt}</span>
      {stateTag && (
        <span className="quiz-option-state-tag">{stateTag}</span>
      )}
      {isLockedSelected && (
        <AppIcon name="lock" size={18} className="quiz-opt-icon quiz-opt-icon--locked" />
      )}
      {showFeedback && index === correct && (
        <AppIcon name="check_circle" size={20} className="quiz-opt-icon quiz-opt-icon--correct" />
      )}
      {showFeedback && isSelected && index !== correct && (
        <AppIcon name="cancel" size={20} className="quiz-opt-icon quiz-opt-icon--incorrect" />
      )}
    </m.button>
  );
}

export default function Quiz({ onExamActiveChange, courseCode, onClearCourse, preferredLang, user = null, onOpenAuth = () => {} }) {
  const [step, setStep] = useState('select');
  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [numQuestions, setNumQuestions] = useState(10);
  const [quizMode, setQuizMode] = useState('practice'); // 'practice' | 'timed'
  const [timeLeftSec, setTimeLeftSec] = useState(0);

  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showStepByStep, setShowStepByStep] = useState(false);
  const [explainLang, setExplainLang] = useState(() => preferredLang || getStudentPrefs().lang || 'en');
  const [markedForReview, setMarkedForReview] = useState({});
  const [userAnswers, setUserAnswers] = useState({});
  const [error, setError] = useState('');
  const [showCuratedFallbackBtn, setShowCuratedFallbackBtn] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [revisionIds, setRevisionIds] = useState(() => getRevisionDeckIds());

  const toast = useToast();
  const prevStreakRef = useRef(0);
  const finishedRef = useRef(false);
  const finishQuizRef = useRef(() => {});
  const startedAtRef = useRef(null);
  const navigatorRef = useRef(null);
  const generateAbortRef = useRef(null);
  const score = scoreAnswers(userAnswers);
  const isExamMode = quizMode === 'timed';

  useEffect(() => {
    if (preferredLang) {
      setExplainLang(preferredLang);
    }
  }, [preferredLang]);

  useEffect(() => () => generateAbortRef.current?.abort(), []);

  // Distraction-free exam mode: hide the site chrome only while a timed exam runs
  useEffect(() => {
    const active = step === 'playing' && quizMode === 'timed';
    onExamActiveChange?.(active);
    return () => onExamActiveChange?.(false);
  }, [step, quizMode, onExamActiveChange]);

  const loadSubjects = async () => {
    setSubjectsLoading(true);
    setSubjectsError(null);
    try {
      const data = await fetchSubjectsFromSupabase();
      setSubjects(data || []);
      const requested = data?.find(subject => subject.code.toUpperCase() === courseCode?.toUpperCase());
      if (requested) handleSelectSubject(requested);
    } catch {
      setSubjectsError('Couldn’t load subjects. Try again.');
    } finally {
      setSubjectsLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const departments = useMemo(() => {
    const unique = Array.from(new Set(subjects.map((s) => s.department).filter(Boolean)));
    return ['All', ...unique];
  }, [subjects]);

  const filteredSubjects = subjects.filter((s) => {
    if (selectedDepartment !== 'All' && s.department !== selectedDepartment) {
      return false;
    }
    const q = searchQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
  });

  const handleSelectSubject = (subject) => {
    setSelectedSubject(subject);
    setStep('configure');
  };

  const startQuizWithQuestions = (questionList) => {
    setQuestions(questionList);
    setCurrentIdx(0);
    setSelectedOption(null);
    setRevealed(false);
    setStreak(0);
    setShowHint(false);
    setShowStepByStep(false);
    setMarkedForReview({});
    setUserAnswers({});
    setReviewFilter('all');
    setConfirmExit(false);
    setConfirmFinish(false);
    setElapsedSec(null);
    startedAtRef.current = Date.now();
    finishedRef.current = false;
    if (quizMode === 'timed') {
      setTimeLeftSec(questionList.length * 45);
    }
    setStep('playing');
  };

  const startCuratedQuiz = () => {
    if (!selectedSubject) return;
    setError('');
    setShowCuratedFallbackBtn(false);
    const curatedQuestions = getCuratedPracticeQuestions({
      subject: selectedSubject.name,
      subjectCode: selectedSubject.code,
      numQuestions,
      difficulty
    });
    startQuizWithQuestions(curatedQuestions);
  };

  const handleGenerateQuiz = async () => {
    if (!selectedSubject) return;
    generateAbortRef.current?.abort();
    const controller = new AbortController();
    generateAbortRef.current = controller;
    setStep('loading');
    setError('');
    setShowCuratedFallbackBtn(false);
    try {
      const token = await authHelper.getAccessToken();
      if (!token) {
        if (!controller.signal.aborted) {
          startCuratedQuiz();
        }
        return;
      }
      const generatedQuestions = await generateQuizWithGemini({
        subject: selectedSubject.name,
        subjectCode: selectedSubject.code,
        numQuestions,
        difficulty,
        signal: controller.signal
      });
      if (!controller.signal.aborted) {
        startQuizWithQuestions(generatedQuestions);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err?.name === 'AbortError') {
        setStep('configure');
        return;
      }
      setShowCuratedFallbackBtn(err instanceof AiQuizRequestError);
      setError(err.message || 'Failed to generate quiz. Please try again.');
      setStep('configure');
    }
  };

  const handleCancelGeneration = () => {
    generateAbortRef.current?.abort();
    setError('');
    setStep('configure');
  };

  const handleSubmitAnswer = () => {
    if (!canSubmitAnswer(userAnswers, currentIdx, selectedOption)) return;
    setRevealed(true);
    const isCorrect = selectedOption === questions[currentIdx].correct;
    setUserAnswers((prev) => ({
      ...prev,
      [currentIdx]: { selected: selectedOption, isCorrect }
    }));
    if (isCorrect) {
      const newStreak = streak + 1;
      setStreak(newStreak);
      prevStreakRef.current = newStreak;
    } else {
      setStreak(0);
      prevStreakRef.current = 0;
    }
  };

  const finishQuiz = () => {
    if (finishedRef.current || questions.length === 0) return;
    finishedRef.current = true;
    setElapsedSec(Math.max(0, Math.round((Date.now() - (startedAtRef.current || Date.now())) / 1000)));

    const pct = Math.round((score / questions.length) * 100);
    recordQuizAttempt({
      subject: selectedSubject?.name || 'Practice Quiz',
      subjectCode: selectedSubject?.code || '',
      score,
      totalQuestions: questions.length,
      difficulty,
      wrongTopics: getMissedQuizTopics(questions, userAnswers)
    });
    if (pct >= 70) {
      fireConfetti({ count: 100, spread: 80, originY: 0.5 });
    }
    setStep('finished');
  };

  useEffect(() => {
    finishQuizRef.current = finishQuiz;
  });

  useEffect(() => {
    if (step !== 'playing' || quizMode !== 'timed') return undefined;
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, quizMode]);

  useEffect(() => {
    if (step === 'playing' && quizMode === 'timed' && timeLeftSec === 0) {
      finishQuizRef.current();
    }
  }, [step, quizMode, timeLeftSec]);

  const unansweredCount = questions.length - Object.keys(userAnswers).length;
  const flaggedCount = Object.values(markedForReview).filter(Boolean).length;

  const requestFinish = () => {
    if (unansweredCount > 0 || flaggedCount > 0) {
      setConfirmFinish(true);
    } else {
      finishQuiz();
    }
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 >= questions.length) {
      requestFinish();
      return;
    }

    const nextIdx = currentIdx + 1;
    setCurrentIdx(nextIdx);
    const nextState = getAnswerState(userAnswers, nextIdx);
    setSelectedOption(nextState.selectedOption);
    setRevealed(nextState.revealed);
    setShowHint(false);
    setShowStepByStep(false);
  };

  const handlePrevQuestion = () => {
    if (currentIdx === 0) return;
    const prevIdx = currentIdx - 1;
    setCurrentIdx(prevIdx);
    const prevState = getAnswerState(userAnswers, prevIdx);
    setSelectedOption(prevState.selectedOption);
    setRevealed(prevState.revealed);
    setShowHint(false);
    setShowStepByStep(false);
  };

  const handleJumpToQuestion = (idx) => {
    setCurrentIdx(idx);
    const answerState = getAnswerState(userAnswers, idx);
    setSelectedOption(answerState.selectedOption);
    setRevealed(answerState.revealed);
    setShowHint(false);
    setShowStepByStep(false);
  };

  const toggleMarkReview = () => {
    setMarkedForReview((prev) => ({
      ...prev,
      [currentIdx]: !prev[currentIdx]
    }));
  };

  const handleRetryWrongQuestions = () => {
    const wrongOnly = questions.filter((_, idx) => !userAnswers[idx]?.isCorrect);
    if (wrongOnly.length === 0) return;
    startQuizWithQuestions(wrongOnly);
    toast.info(`Retrying ${wrongOnly.length} missed question(s)!`);
  };

  const sourceMeta = useMemo(() => resolveQuizSource(questions), [questions]);

  const handleShareResult = async () => {
    const pct = Math.round((score / questions.length) * 100);
    const shareText = `I scored ${score}/${questions.length} (${pct}%) on a ${sourceMeta.shareLabel} quiz for ${selectedSubject?.code || ''} ${selectedSubject?.name || 'COMSATS'} on COMSATSPrepHub! Try it: ${window.location.origin}/#quiz`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        toast.success('Result summary copied to clipboard!');
      }
    } catch {
      // fallback to WhatsApp
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const showSubjects = () => {
    if (courseCode) onClearCourse();
    setStep('select');
    setSelectedSubject(null);
  };

  const handleRestart = () => {
    showSubjects();
    setQuestions([]);
    setCurrentIdx(0);
    setSelectedOption(null);
    setRevealed(false);
    setStreak(0);
    setShowHint(false);
    setError('');
    finishedRef.current = false;
  };

  useEffect(() => {
    if (step !== 'playing' || questions.length === 0) return;

    const handleKeyDown = (e) => {
      if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      const activeElement = document.activeElement;
      if (activeElement?.isContentEditable || activeElement?.closest('button, a[href], input, textarea, select, [role="button"], [role="dialog"]')) return;

      const key = e.key;
      const lowerKey = String(key).toLowerCase();
      const letterIdx = ['a', 'b', 'c', 'd'].indexOf(lowerKey);
      if (['1', '2', '3', '4'].includes(key) || letterIdx !== -1) {
        const optionIdx = letterIdx !== -1 ? letterIdx : parseInt(key, 10) - 1;
        const currentQ = questions[currentIdx];
        if (currentQ && currentQ.options && currentQ.options[optionIdx] !== undefined && !revealed) {
          setSelectedOption(optionIdx);
        }
      } else if (key === 'Enter') {
        e.preventDefault();
        if (!revealed) {
          if (selectedOption !== null) {
            handleSubmitAnswer();
          }
        } else {
          handleNextQuestion();
        }
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        handleNextQuestion();
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevQuestion();
      } else if (lowerKey === 'f') {
        e.preventDefault();
        toggleMarkReview();
      } else if (lowerKey === 'h') {
        if (quizMode !== 'timed' && questions[currentIdx]?.hint && !revealed) {
          e.preventDefault();
          setShowHint((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Keep the current question pill in view inside the compact mobile navigator
  useEffect(() => {
    const nav = navigatorRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const active = nav.querySelector('[aria-current="step"]');
    if (!active) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = active.offsetLeft - nav.clientWidth / 2 + active.clientWidth / 2;
    nav.scrollTo({ left: Math.max(0, target), behavior: reduce ? 'auto' : 'smooth' });
  }, [currentIdx, step]);

  // SELECT SUBJECT
  if (step === 'select') {
    return (
      <m.div
        className="quiz-container"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <PageHeader
          title="Practice Quiz"
          subtitle="Choose a COMSATS course to start a timed exam or untimed practice MCQ session."
        />

        <div className="quiz-search-wrapper">
          <label htmlFor="quiz-subject-search" className="quiz-search-label">
            Search subjects
          </label>
          <input
            id="quiz-subject-search"
            type="text"
            spellCheck={false}
            autoComplete="off"
            className="quiz-search-input"
            placeholder="Search course name or code…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search subjects"
          />

          {departments.length > 1 && (
            <div className="quiz-dept-chips" role="group" aria-label="Filter quiz courses by department">
              {departments.map((dept) => {
                const active = selectedDepartment === dept;
                return (
                  <button
                    key={dept}
                    type="button"
                    aria-pressed={active}
                    className={`quiz-dept-chip${active ? ' is-active' : ''}`}
                    onClick={() => setSelectedDepartment(dept)}
                  >
                    <AppIcon name={getDepartmentIcon(dept)} size={16} />
                    <span>{dept}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {subjectsLoading ? (
          <div className="quiz-subjects-grid" aria-busy="true" aria-label="Loading subjects">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SubjectCardSkeleton key={idx} />
            ))}
          </div>
        ) : subjectsError ? (
          <div className="quiz-loading-state" role="alert">
            <p className="quiz-empty-copy quiz-empty-copy--spaced">{subjectsError}</p>
            <button
              type="button"
              className="quiz-back-btn quiz-back-btn--flush"
              onClick={loadSubjects}
            >
              <AppIcon name="refresh" size={18} />
              Try again
            </button>
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="quiz-loading-state">
            <p className="quiz-empty-copy">No subjects match your search or department filter.</p>
          </div>
        ) : (
          <div className="quiz-subjects-grid">
            {filteredSubjects.map((subj, idx) => (
              <m.button
                key={subj.code}
                type="button"
                className="quiz-subject-card"
                onClick={() => handleSelectSubject(subj)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
              >
                <div className="quiz-subject-code mono-code" translate="no">{subj.code}</div>
                <div className="quiz-subject-name">{subj.name}</div>
                <div className="quiz-subject-meta">
                  <span>{subj.department}</span>
                  <span className="quiz-subject-papers tabular-nums">
                    <AppIcon name="description" size={14} />
                    {subj.papers} {subj.papers === 1 ? 'paper' : 'papers'}
                  </span>
                </div>
              </m.button>
            ))}
          </div>
        )}
      </m.div>
    );
  }

  // CONFIGURE QUIZ
  if (step === 'configure') {
    return (
      <m.div
        className="quiz-container"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="quiz-config-card">
          <button type="button" className="quiz-back-btn" onClick={showSubjects}>
            <AppIcon name="arrow_back" size={18} />
            Change Subject
          </button>

          <div className="quiz-selected-subject">
            <div className="quiz-selected-badge">
              <AppIcon name="menu_book" size={16} />
              <span className="mono-code" translate="no">{selectedSubject?.code}</span>
            </div>
            <h1>{selectedSubject?.name}</h1>
          </div>

          {/* Quiz Mode: Practice vs Timed */}
          <div className="quiz-config-field">
            <label className="quiz-config-label">Study Mode</label>
            <div className="quiz-difficulty-grid quiz-mode-grid" role="group" aria-label="Select quiz mode">
              <button
                type="button"
                aria-pressed={quizMode === 'practice'}
                className={`quiz-chip ${quizMode === 'practice' ? 'selected' : ''}`}
                onClick={() => setQuizMode('practice')}
              >
                <AppIcon name="menu_book" size={16} />
                Practice Mode (Untimed)
              </button>
              <button
                type="button"
                aria-pressed={quizMode === 'timed'}
                className={`quiz-chip ${quizMode === 'timed' ? 'selected' : ''}`}
                onClick={() => setQuizMode('timed')}
              >
                <AppIcon name="timer" size={16} />
                Exam Timer (45s / Q)
              </button>
            </div>
            <p className="quiz-mode-note">
              {quizMode === 'timed'
                ? 'Exam rules: answers lock when submitted and correctness + explanations stay hidden until you submit.'
                : 'Practice rules: instant feedback, optional hints, and bilingual step-by-step explanations after each answer.'}
            </p>
          </div>

          <div className="quiz-config-field">
            <label className="quiz-config-label">Difficulty Level</label>
            <div className="quiz-difficulty-grid" role="group" aria-label="Select difficulty level">
              {DIFFICULTIES.map((d) => (
                <m.button
                  key={d}
                  type="button"
                  aria-pressed={difficulty === d}
                  className={`quiz-chip ${difficulty === d ? 'selected' : ''}`}
                  onClick={() => setDifficulty(d)}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <span className={`quiz-diff-dot quiz-diff-dot--${d.toLowerCase()}`} aria-hidden="true" />
                  {d}
                </m.button>
              ))}
            </div>
          </div>

          <div className="quiz-config-field">
            <label className="quiz-config-label">Number of Questions</label>
            <div className="quiz-count-grid" role="group" aria-label="Select number of questions">
              {QUESTION_COUNTS.map((n) => (
                <m.button
                  key={n}
                  type="button"
                  aria-pressed={numQuestions === n}
                  className={`quiz-count-chip ${numQuestions === n ? 'selected' : ''}`}
                  onClick={() => setNumQuestions(n)}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  {n} Qs
                </m.button>
              ))}
            </div>
          </div>

          {!user && (
            <p className="quiz-mode-note quiz-guest-note">
              Guest mode uses the built-in COMSATS curated question bank.{' '}
              <button type="button" className="quiz-inline-link-btn" onClick={onOpenAuth}>
                Sign in
              </button>{' '}
              for live AI-generated quizzes.
            </p>
          )}

          {error && (
            <div className="quiz-error-alert" role="alert">
              <AppIcon name="error" size={18} />
              <span>{error}</span>
              {showCuratedFallbackBtn && (
                <button
                  type="button"
                  className="quiz-inline-link-btn"
                  onClick={startCuratedQuiz}
                >
                  Practice with Curated Bank instead
                </button>
              )}
            </div>
          )}

          <m.button
            type="button"
            className="quiz-generate-btn"
            onClick={handleGenerateQuiz}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <AppIcon name="auto_awesome" size={18} />
            Start {quizMode === 'timed' ? 'Timed Exam' : 'Practice'} Quiz
          </m.button>
        </div>
      </m.div>
    );
  }

  // LOADING
  if (step === 'loading') {
    return (
      <div className="quiz-container" aria-busy="true" aria-label="Generating quiz questions">
        <m.div
          className="quiz-loading-card"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          <div className="quiz-loading-icon">
            <AppIcon name="auto_awesome" size={44} />
          </div>
          <h1>Generating Your Quiz…</h1>
          <p role="status" aria-live="polite">
            Preparing {numQuestions} {difficulty.toLowerCase()} questions for {selectedSubject?.name}
          </p>
          <div className="quiz-loading-bar">
            <m.div
              className="quiz-loading-bar-fill"
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{ duration: 2.2, ease: 'easeInOut' }}
            />
          </div>
          <div className="quiz-loading-actions">
            <button
              type="button"
              className="quiz-modal-btn quiz-modal-btn--secondary"
              onClick={handleCancelGeneration}
            >
              Cancel
            </button>
          </div>
        </m.div>
      </div>
    );
  }

  // PLAYING
  if (step === 'playing' && questions.length > 0) {
    const q = questions[currentIdx];
    const progress = ((currentIdx + 1) / questions.length) * 100;
    const showFeedback = revealed && !isExamMode;
    const isCorrect = selectedOption === q.correct;
    const isMarked = Boolean(markedForReview[currentIdx]);
    const mins = Math.floor(timeLeftSec / 60);
    const secs = String(timeLeftSec % 60).padStart(2, '0');
    const isLowTime = isExamMode && timeLeftSec < 30;

    return (
      <m.div
        className={`quiz-container${isExamMode ? ' quiz-container--exam' : ''}`}
        key={currentIdx}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22 }}
      >
        <div className="quiz-header quiz-header--wrap">
          <div className="quiz-header-title">
            <h1>{selectedSubject?.name}</h1>
            <span className={`quiz-source-pill${sourceMeta.isFallback ? ' quiz-source-pill--fallback' : ''}`}>
              {sourceMeta.badgeLabel}
            </span>
          </div>
          {isExamMode && (
            <span className="sr-only" role="alert">
              {timeLeftSec < 30 ? 'Less than 30 seconds remaining' : ''}
            </span>
          )}
          <div className="quiz-header-actions">
            {isExamMode && (
              <span
                role="timer"
                aria-label="Time remaining"
                className={`quiz-counter mono-code tabular-nums quiz-timer-chip ${timeLeftSec < 30 ? 'quiz-timer--urgent' : ''}`}
              >
                <AppIcon name="timer" size={16} />
                <span>{mins}:{secs}</span>
                {isLowTime && <span className="quiz-timer-urgent-tag">Low time</span>}
              </span>
            )}
            <button
              type="button"
              onClick={toggleMarkReview}
              aria-pressed={isMarked}
              className={`quiz-mark-btn${isMarked ? ' quiz-mark-btn--marked' : ''}`}
            >
              <AppIcon
                name={isMarked ? 'bookmark_flag' : 'flag'}
                size={16}
                filled={isMarked}
                className={isMarked ? 'quiz-mark-btn__icon--marked' : undefined}
              />
              {isMarked ? 'Marked for Review' : 'Mark for Review'}
            </button>
            {isExamMode && (
              <button
                type="button"
                className="quiz-exit-btn"
                onClick={() => setConfirmExit(true)}
              >
                <AppIcon name="logout" size={16} />
                Exit Exam
              </button>
            )}
          </div>
        </div>

        {/* Question Navigator Pill Bar */}
        <nav aria-label="Question navigator" className="quiz-navigator" ref={navigatorRef}>
          {questions.map((_, idx) => {
            const ans = userAnswers[idx];
            const marked = Boolean(markedForReview[idx]);
            const isCurr = idx === currentIdx;
            const status = marked
              ? 'flagged'
              : ans
                ? (isExamMode ? 'answered' : (ans.isCorrect ? 'correct' : 'incorrect'))
                : 'unanswered';
            const statusLabel = marked
              ? 'flagged for review'
              : ans
                ? (isExamMode ? 'answered' : (ans.isCorrect ? 'answered correctly' : 'answered incorrectly'))
                : 'unanswered';

            return (
              <button
                key={idx}
                type="button"
                className={`quiz-nav-pill quiz-nav-pill--${status}${isCurr ? ' current' : ''}`}
                onClick={() => handleJumpToQuestion(idx)}
                aria-label={`Question ${idx + 1}: ${statusLabel}`}
                aria-current={isCurr ? 'step' : undefined}
              >
                <span className="quiz-nav-number tabular-nums">{idx + 1}</span>
                {marked ? (
                  <AppIcon name="flag" className="quiz-nav-icon" size={12} />
                ) : ans ? (
                  <AppIcon name={isExamMode ? 'lock' : (ans.isCorrect ? 'check' : 'close')} className="quiz-nav-icon" size={12} />
                ) : (
                  <span className="quiz-nav-dot" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>
        <div className="quiz-nav-legend" aria-hidden="true">
          <span><AppIcon name={isExamMode ? 'lock' : 'check'} className="quiz-nav-icon" size={12} /> Answered</span>
          <span><AppIcon name="flag" className="quiz-nav-icon" size={12} /> Flagged</span>
          <span><span className="quiz-nav-dot" /> Unanswered</span>
        </div>

        <div className="quiz-progress-meta">
          <span className="quiz-counter-text tabular-nums">Question {currentIdx + 1} of {questions.length}</span>
          {!isExamMode && streak >= 3 && (
            <span className="quiz-streak-indicator tabular-nums">
              <AppIcon name="local_fire_department" size={16} />
              {streak} streak
            </span>
          )}
          {isExamMode && (
            <button type="button" className="quiz-finish-link" onClick={requestFinish}>
              <AppIcon name="task_alt" size={16} />
              Finish Exam
            </button>
          )}
        </div>

        <div className="quiz-progress-bar" role="progressbar" aria-valuenow={currentIdx + 1} aria-valuemin={1} aria-valuemax={questions.length}>
          <div
            className="quiz-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="quiz-card" key={currentIdx}>
          <m.h2
            className="quiz-question"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {q.question}
          </m.h2>

          <div className="quiz-options">
            {q.options.map((opt, i) => (
              <AnimatedOption
                key={i}
                letter={LETTERS[i]}
                opt={opt}
                index={i}
                selectedOption={selectedOption}
                revealed={revealed}
                showFeedback={showFeedback}
                correct={q.correct}
                onClick={(idx) => !revealed && setSelectedOption(idx)}
                disabled={revealed}
              />
            ))}
          </div>

          <div className="quiz-keyboard-tip">
            Tip: press 1–4 (or A–D) to select, Enter to submit/continue, ← → to navigate, F to flag{!isExamMode ? ', H for hint' : ''}
          </div>

          {!isExamMode && q.hint && !revealed && (
            <div className="quiz-hint-wrap">
              <button
                type="button"
                onClick={() => setShowHint(!showHint)}
                className="quiz-hint-toggle"
                aria-expanded={showHint}
              >
                <AppIcon name="lightbulb" size={16} />
                {showHint ? 'Hide Hint' : 'Need a Hint?'}
              </button>

              <AnimatePresence>
                {showHint && (
                  <m.div
                    className="quiz-hint-box"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                  >
                    <strong>Hint:</strong> {q.hint}
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {isExamMode && revealed && (
            <div className="quiz-exam-locked-note" role="status" aria-live="polite">
              <AppIcon name="lock" size={16} />
              <span>Answer recorded — results and explanations unlock when you finish the exam.</span>
            </div>
          )}

          {showFeedback && (
            <m.div
              className="quiz-explanation-box quiz-explanation-box--stack"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div className="quiz-explanation-head">
                <div className="quiz-explanation-status">
                  <AppIcon name="info" size={18} />
                  <strong>{isCorrect ? 'Correct!' : 'Incorrect'}</strong>
                </div>
                <div className="quiz-explanation-tools">
                  <button
                    type="button"
                    onClick={() => setShowStepByStep((s) => !s)}
                    className="quiz-explain-pill quiz-explain-pill--brand"
                  >
                    {!showStepByStep && <AppIcon name="auto_awesome" size={14} />}
                    {showStepByStep ? 'Hide Step-by-Step' : 'Explain Step-by-Step'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExplainLang((l) => (l === 'en' ? 'ur' : 'en'))}
                    className="quiz-explain-pill"
                  >
                    {explainLang === 'en' ? 'اردو میں دیکھیں' : 'Switch to English'}
                  </button>
                </div>
              </div>

              <p className="quiz-explanation-copy">
                {q.hint || 'Review the correct option above.'}
              </p>

              {showStepByStep && (
                <div
                  className={`quiz-step-box${explainLang === 'ur' ? ' urdu-explanation' : ''}`}
                  dir={explainLang === 'ur' ? 'rtl' : 'ltr'}
                >
                  {buildStepByStepExplanation(q, explainLang)}
                </div>
              )}
            </m.div>
          )}

          <div className="quiz-footer">
            <button
              type="button"
              className="quiz-prev-btn"
              onClick={handlePrevQuestion}
              disabled={currentIdx === 0}
            >
              <AppIcon name="arrow_back" size={18} />
              <span>Previous</span>
            </button>

            {!revealed ? (
              <m.button
                type="button"
                className="btn-quiz-next"
                onClick={handleSubmitAnswer}
                disabled={selectedOption === null}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Submit Answer
                <AppIcon name="check" size={18} />
              </m.button>
            ) : (
              <m.button
                type="button"
                className="btn-quiz-next btn-quiz-finish-next"
                onClick={handleNextQuestion}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {currentIdx + 1 === questions.length ? 'View Results' : 'Next Question'}
                <AppIcon name="arrow_forward" size={18} />
              </m.button>
            )}
          </div>
        </div>

        <Modal isOpen={confirmExit} onClose={() => setConfirmExit(false)} title="Exit this exam?">
          <p className="quiz-modal-copy">
            Your answers so far will not be scored or saved. The exam timer keeps running while this dialog is open.
          </p>
          <div className="quiz-modal-actions">
            <button
              type="button"
              onClick={() => setConfirmExit(false)}
              className="quiz-modal-btn quiz-modal-btn--secondary"
            >
              Keep Going
            </button>
            <button
              type="button"
              onClick={() => { setConfirmExit(false); handleRestart(); }}
              className="quiz-modal-btn quiz-modal-btn--danger"
            >
              Exit Exam
            </button>
          </div>
        </Modal>

        <Modal isOpen={confirmFinish} onClose={() => setConfirmFinish(false)} title="Submit exam?">
          <p className="quiz-modal-copy">
            You still have{' '}
            <strong className="quiz-modal-emphasis">{unansweredCount} unanswered</strong> and{' '}
            <strong className="quiz-modal-emphasis">{flaggedCount} flagged</strong>{' '}
            {unansweredCount + flaggedCount === 1 ? 'question' : 'questions'}. Unanswered questions count as incorrect.
          </p>
          <div className="quiz-modal-actions">
            <button
              type="button"
              onClick={() => {
                setConfirmFinish(false);
                const target = questions.findIndex((_, idx) => !userAnswers[idx] || markedForReview[idx]);
                if (target >= 0) handleJumpToQuestion(target);
              }}
              className="quiz-modal-btn quiz-modal-btn--secondary"
            >
              Review Remaining
            </button>
            <button
              type="button"
              onClick={() => { setConfirmFinish(false); finishQuiz(); }}
              className="quiz-modal-btn quiz-modal-btn--brand"
            >
              Submit Anyway
            </button>
          </div>
        </Modal>
      </m.div>
    );
  }

  // FINISHED
  if (step === 'finished') {
    const analytics = buildQuizAnalytics(questions, userAnswers, markedForReview);
    const pct = analytics.accuracyPct;
    const reviewItems = questions.map((q, idx) => ({
      ...q,
      idx,
      flagged: Boolean(markedForReview[idx]),
      userAns: userAnswers[idx]?.selected,
      revisionCard: quizQuestionToFlashcard(q, selectedSubject?.code),
      status: userAnswers[idx] == null ? 'skipped' : userAnswers[idx].isCorrect ? 'correct' : 'incorrect'
    }));
    const missedCount = analytics.missed;
    const filteredReviewItems = reviewItems.filter((item) => {
      if (reviewFilter === 'missed') return item.status !== 'correct';
      if (reviewFilter === 'correct') return item.status === 'correct';
      if (reviewFilter === 'flagged') return item.flagged;
      return true;
    });

    const correctPct = analytics.total > 0 ? (analytics.correct / analytics.total) * 100 : 0;
    const incorrectPct = analytics.total > 0 ? (analytics.incorrect / analytics.total) * 100 : 0;
    const skippedPct = Math.max(0, 100 - correctPct - incorrectPct);

    return (
      <m.div
        className="quiz-container"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
      >
        <div className="quiz-card quiz-card--summary">
          <div className="quiz-finish-badge">
            <AppIcon
              name={pct >= 75 ? 'military_tech' : pct >= 50 ? 'emoji_events' : 'school'}
              size={52}
              className={pct >= 60 ? 'quiz-finish-icon--pass' : 'quiz-finish-icon--warn'}
            />
          </div>

          <h1 className="quiz-finish-heading">
            {pct >= 75 ? 'Outstanding Performance!' : pct >= 50 ? 'Great Job!' : 'Keep Practicing!'}
          </h1>

          <p className="quiz-finish-sub">
            {selectedSubject?.name} (<span className="mono-code" translate="no">{selectedSubject?.code}</span>)
          </p>

          <p className="quiz-source-caption">
            <span className={`quiz-source-pill${sourceMeta.isFallback ? ' quiz-source-pill--fallback' : ''}`}>
              {sourceMeta.badgeLabel}
            </span>{' '}
            <span>{sourceMeta.description}</span>
          </p>

          <p className="tabular-nums quiz-finish-score">
            You scored <strong>{score}/{questions.length}</strong> ({pct}%)
          </p>

          <div
            className="quiz-breakdown-bar"
            role="img"
            aria-label={`Result breakdown: ${analytics.correct} correct, ${analytics.incorrect} incorrect, ${analytics.skipped} skipped`}
          >
            {correctPct > 0 && <div className="quiz-breakdown-seg quiz-breakdown-seg--correct" style={{ width: `${correctPct}%` }} />}
            {incorrectPct > 0 && <div className="quiz-breakdown-seg quiz-breakdown-seg--incorrect" style={{ width: `${incorrectPct}%` }} />}
            {skippedPct > 0 && <div className="quiz-breakdown-seg quiz-breakdown-seg--skipped" style={{ width: `${skippedPct}%` }} />}
          </div>

          <div className="quiz-stats-row tabular-nums">
            <div className="quiz-stat-item">
              <span className="quiz-stat-value">{analytics.completionPct}%</span>
              <span className="quiz-stat-label">Completed</span>
            </div>
            <div className="quiz-stat-item">
              <span className="quiz-stat-value quiz-stat-value--success">{score}</span>
              <span className="quiz-stat-label">Correct</span>
            </div>
            <div className="quiz-stat-item">
              <span className="quiz-stat-value quiz-stat-value--danger">{questions.length - score}</span>
              <span className="quiz-stat-label">Missed</span>
            </div>
            {elapsedSec != null && (
              <div className="quiz-stat-item">
                <span className="quiz-stat-value">{formatDuration(elapsedSec)}</span>
                <span className="quiz-stat-label">Time Taken</span>
              </div>
            )}
          </div>

          {analytics.topicBreakdown.length > 0 && (
            <section className="quiz-topic-breakdown" aria-label="Topic performance breakdown">
              <h3>Topic Accuracy</h3>
              <ul className="quiz-topic-breakdown-list">
                {analytics.topicBreakdown.map((t) => (
                  <li key={t.topic} className="quiz-topic-breakdown-row">
                    <span>{t.topic}</span>
                    <span className="tabular-nums">{t.correct}/{t.total} ({t.accuracyPct}%)</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Per-question review with filter & missed-question retry */}
          <div className="quiz-review-card">
            <div className="quiz-review-header">
              <div>
                <span className="quiz-review-eyebrow">
                  Answer Review
                </span>
                <h2 className="quiz-review-title">
                  {missedCount > 0
                    ? `${missedCount} Missed ${missedCount === 1 ? 'Question' : 'Questions'} to Revisit`
                    : 'Every Question Answered Correctly'}
                </h2>
              </div>
              {missedCount > 0 && (
                <button
                  type="button"
                  onClick={handleRetryWrongQuestions}
                  className="quiz-review-retry-btn"
                >
                  Retry Missed Questions ({missedCount})
                </button>
              )}
            </div>

            <div className="quiz-review-filters" role="group" aria-label="Filter answer review">
              {[
                { id: 'all', label: `All (${reviewItems.length})` },
                { id: 'missed', label: `Missed (${missedCount})` },
                { id: 'correct', label: `Correct (${analytics.correct})` },
                ...(analytics.flagged > 0 ? [{ id: 'flagged', label: `Flagged (${analytics.flagged})` }] : [])
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={reviewFilter === f.id}
                  className={`quiz-review-filter-btn${reviewFilter === f.id ? ' is-active' : ''}`}
                  onClick={() => setReviewFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="quiz-review-list">
              {filteredReviewItems.map((item) => (
                <div key={item.idx} className="quiz-review-item">
                  <div className="quiz-review-item-head">
                    <span className={`quiz-review-status quiz-review-status--${item.status}`}>
                      <AppIcon
                        name={item.status === 'correct' ? 'check_circle' : item.status === 'incorrect' ? 'cancel' : 'remove_circle'}
                        size={14}
                      />
                      {item.status === 'correct' ? 'Correct' : item.status === 'incorrect' ? 'Incorrect' : 'Skipped'}
                    </span>
                    <span className="quiz-review-qnum tabular-nums">Q{item.idx + 1}</span>
                    {item.flagged && (
                      <span className="quiz-review-flagged-tag">
                        <AppIcon name="flag" size={13} />
                        Flagged
                      </span>
                    )}
                    <button
                      type="button"
                      className="revision-star-btn"
                      aria-pressed={revisionIds.includes(item.revisionCard.id)}
                      onClick={() => setRevisionIds(toggleRevisionCard(item.revisionCard))}
                    >
                      <AppIcon
                        name={revisionIds.includes(item.revisionCard.id) ? 'star' : 'star_border'}
                        filled={revisionIds.includes(item.revisionCard.id)}
                        size={16}
                      />
                      {revisionIds.includes(item.revisionCard.id) ? 'Saved for Revision' : 'Star for Revision'}
                    </button>
                  </div>
                  <p className="quiz-review-question">
                    {item.question}
                  </p>
                  <p className={item.status === 'correct' ? 'quiz-review-answer' : 'quiz-review-answer quiz-review-wrong'}>
                    Your answer: {item.userAns != null ? `${LETTERS[item.userAns]}. ${item.options[item.userAns]}` : 'Not answered'}
                  </p>
                  <p className="quiz-review-correct">
                    <AppIcon name="check" size={14} className="quiz-review-correct-icon" />
                    Correct answer: {LETTERS[item.correct]}. {item.options[item.correct]}
                  </p>
                  {item.hint && (
                    <p className="quiz-review-hint">
                      {item.hint}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="quiz-finish-actions">
            <button
              type="button"
              className="btn-quiz-next btn-quiz-primary"
              onClick={handleGenerateQuiz}
            >
              <AppIcon name="refresh" size={18} />
              New Quiz
            </button>

            <button
              type="button"
              className="btn-quiz-next btn-quiz-whatsapp"
              onClick={handleShareResult}
            >
              <AppIcon name="share" size={18} />
              Share on WhatsApp
            </button>

            <button
              type="button"
              className="btn-quiz-next btn-quiz-secondary"
              onClick={handleRestart}
            >
              <AppIcon name="menu_book" size={18} />
              Change Subject
            </button>
          </div>
        </div>
      </m.div>
    );
  }
  return null;
}
