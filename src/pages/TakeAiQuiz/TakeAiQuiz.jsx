import React, { useState, useEffect, useMemo, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { generateQuizWithGemini, getCuratedPracticeQuestions, AiQuizRequestError } from '../../services/aiQuizService';
import { recordAiQuizGeneration, recordQuizAttempt, getRevisionDeckIds, toggleRevisionCard, quizQuestionToFlashcard } from '../../utils/studyTracker';
import { canSubmitAnswer, scoreAnswers, getAnswerState } from '../../utils/quizSession';
import { resolveQuizSource, buildQuizAnalytics, getMissedQuizTopics } from '../../utils/quizProvenance';
import { fireConfetti } from '../../utils/confetti';
import { useToast } from '../../utils/toast';
import AppIcon from '../../components/ui/AppIcon';
import './TakeAiQuiz.css';
import '../Quiz/Quiz.css';

const LETTERS = ['A', 'B', 'C', 'D'];
const PROGRESS_MESSAGES = [
  'Preparing your quiz session…',
  'Drafting COMSATS syllabus-aligned questions…',
  'Validating options and model explanations…'
];

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function TakeAiQuiz({
  quizParams = { topic: 'Data Structures', subjectCode: 'CSC211', difficulty: 'Medium', numQuestions: 10, questionType: 'mcq' },
  onFinish = () => {},
  onRequireAuth = () => {},
  onNavigate = () => {}
}) {
  const [loading, setLoading] = useState(true);
  const [progressStep, setProgressStep] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [userAnswers, setUserAnswers] = useState({});
  const [markedForReview, setMarkedForReview] = useState({});
  const [elapsedSec, setElapsedSec] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [forceCurated, setForceCurated] = useState(Boolean(quizParams?.mode === 'curated'));
  const [revisionIds, setRevisionIds] = useState(() => getRevisionDeckIds());

  const toast = useToast();
  const prevStreakRef = useRef(0);
  const startedAtRef = useRef(null);
  const abortRef = useRef(null);
  const finishedRef = useRef(false);
  const score = scoreAnswers(userAnswers);
  const sourceMeta = useMemo(() => resolveQuizSource(questions), [questions]);
  const quizTitle = sourceMeta.isFallback ? 'Curated Practice Quiz' : quizParams.topic || 'Practice Quiz';

  useEffect(() => {
    if (!loading) return undefined;
    const interval = setInterval(() => {
      setProgressStep((s) => (s + 1) % PROGRESS_MESSAGES.length);
    }, 900);
    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    setForceCurated(Boolean(quizParams?.mode === 'curated'));
  }, [quizParams?.topic, quizParams?.subjectCode, quizParams?.mode]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    abortRef.current = controller;

    async function loadQuiz() {
      setLoading(true);
      setErrorInfo(null);
      setQuestions([]);
      setCurrentIdx(0);
      setSelectedOption(null);
      setRevealed(false);
      setStreak(0);
      setShowHint(false);
      setIsFinished(false);
      setUserAnswers({});
      setMarkedForReview({});
      setElapsedSec(null);
      prevStreakRef.current = 0;
      finishedRef.current = false;

      try {
        const useCurated = forceCurated || quizParams?.mode === 'curated';
        const generated = useCurated
          ? getCuratedPracticeQuestions({
              subject: quizParams.topic || 'General Knowledge',
              subjectCode: quizParams.subjectCode || '',
              numQuestions: quizParams.numQuestions || 10,
              difficulty: quizParams.difficulty || 'Medium'
            })
          : await generateQuizWithGemini({
              subject: quizParams.topic || 'General Knowledge',
              subjectCode: quizParams.subjectCode || '',
              topic: quizParams.topic || '',
              questionType: quizParams.questionType || 'mcq',
              numQuestions: quizParams.numQuestions || 10,
              difficulty: quizParams.difficulty || 'Medium',
              signal: controller.signal
            });

        if (!cancelled) {
          const meta = resolveQuizSource(generated);
          setQuestions(generated);
          startedAtRef.current = Date.now();
          recordAiQuizGeneration({
            subject: quizParams.topic || 'AI Practice Quiz',
            subjectCode: quizParams.subjectCode || '',
            questionCount: generated.length,
            provider: meta.provider
          });
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'AbortError') {
          setErrorInfo({
            message: err?.message || 'Quiz generation failed.',
            status: err instanceof AiQuizRequestError ? err.status : 0,
            code: err instanceof AiQuizRequestError ? err.code : 'AI_REQUEST_FAILED'
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadQuiz();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    quizParams.topic,
    quizParams.subjectCode,
    quizParams.difficulty,
    quizParams.numQuestions,
    quizParams.questionType,
    quizParams.mode,
    forceCurated,
    reloadKey
  ]);

  const startSessionWithQuestions = (questionList) => {
    finishedRef.current = false;
    setQuestions(questionList);
    setCurrentIdx(0);
    setSelectedOption(null);
    setRevealed(false);
    setStreak(0);
    setShowHint(false);
    setUserAnswers({});
    setMarkedForReview({});
    setIsFinished(false);
    setElapsedSec(null);
    startedAtRef.current = Date.now();
  };

  const handleCancelLoading = () => {
    abortRef.current?.abort();
    onFinish();
  };

  const handleSubmitAnswer = () => {
    if (!canSubmitAnswer(userAnswers, currentIdx, selectedOption)) return;
    setRevealed(true);
    const q = questions[currentIdx];
    const isCorrect = selectedOption === q.correct;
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

  const handleJumpToQuestion = (idx) => {
    if (idx < 0 || idx >= questions.length) return;
    const prevAns = getAnswerState(userAnswers, idx);
    setCurrentIdx(idx);
    setSelectedOption(prevAns.selectedOption);
    setRevealed(prevAns.revealed);
    setShowHint(false);
  };

  const handlePrevQuestion = () => {
    if (currentIdx > 0) {
      handleJumpToQuestion(currentIdx - 1);
    }
  };

  const handleNextQuestion = () => {
    if (currentIdx + 1 >= questions.length) {
      if (finishedRef.current || questions.length === 0) return;
      finishedRef.current = true;
      const elapsed = Math.max(0, Math.round((Date.now() - (startedAtRef.current || Date.now())) / 1000));
      setElapsedSec(elapsed);
      const pct = Math.round((score / questions.length) * 100);
      recordQuizAttempt({
        subject: quizTitle,
        subjectCode: quizParams.subjectCode || '',
        score,
        totalQuestions: questions.length,
        difficulty: quizParams.difficulty || 'Medium',
        wrongTopics: getMissedQuizTopics(questions, userAnswers)
      });
      if (pct >= 70) {
        fireConfetti({ count: 100, spread: 80, originY: 0.5 });
      }
      setIsFinished(true);
    } else {
      handleJumpToQuestion(currentIdx + 1);
    }
  };

  const toggleMarkReview = () => {
    setMarkedForReview((prev) => ({
      ...prev,
      [currentIdx]: !prev[currentIdx]
    }));
  };

  const handleRetryMissedQuestions = () => {
    const missed = questions.filter((_, idx) => !userAnswers[idx]?.isCorrect);
    if (missed.length === 0) return;
    startSessionWithQuestions(missed);
    toast.info(`Retrying ${missed.length} missed question(s)!`);
  };

  const handleRestartQuiz = () => {
    startSessionWithQuestions(questions);
  };

  const handleExportQuizJson = () => {
    const exportPayload = {
      title: `${quizTitle} (${quizParams.difficulty})`,
      source: sourceMeta.provider,
      isFallback: sourceMeta.isFallback,
      exportedAt: new Date().toISOString(),
      questions
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comsats-quiz-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Quiz exported as JSON!');
  };

  const handleShareWhatsApp = () => {
    const pct = Math.round((score / questions.length) * 100);
    const text = `I scored ${score}/${questions.length} (${pct}%) on "${quizTitle}" (${sourceMeta.shareLabel}) on COMSATSPrepHub! Try it: ${window.location.origin}/#ai-quiz-generator`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => {
    if (loading || errorInfo || isFinished || questions.length === 0) return;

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
        if (currentIdx + 1 < questions.length) {
          handleJumpToQuestion(currentIdx + 1);
        }
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevQuestion();
      } else if (lowerKey === 'f') {
        e.preventDefault();
        toggleMarkReview();
      } else if (lowerKey === 'h') {
        if (questions[currentIdx]?.hint && !revealed) {
          e.preventDefault();
          setShowHint((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (loading) {
    return (
      <div className="take-ai-container" aria-busy="true" aria-label="Generating practice quiz">
        <div className="quiz-loading-card">
          <div className="quiz-loading-icon">
            <AppIcon name="auto_awesome" size={44} className="ai-quiz-loading-icon" />
          </div>
          <h1>Generating Practice Quiz…</h1>
          <p>
            Preparing {quizParams.numQuestions || 10} {quizParams.difficulty || 'Medium'} level questions for{' '}
            <strong>&ldquo;{quizParams.topic || 'General'}&rdquo;</strong>
          </p>
          <p
            className="ai-quiz-progress-status"
            role="status"
            aria-live="polite"
          >
            {PROGRESS_MESSAGES[progressStep]}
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
              onClick={handleCancelLoading}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (errorInfo || questions.length === 0) {
    const isAuth = errorInfo?.status === 401;
    const isRateLimited = errorInfo?.status === 429;
    const heading = isAuth
      ? 'Sign in required for AI quizzes'
      : isRateLimited
        ? 'AI quiz limit reached'
        : 'Could not generate your quiz';
    const message = errorInfo?.message || 'No questions were returned for this request.';

    return (
      <div className="take-ai-container">
        <div className="quiz-card" role="alert">
          <div className="ai-quiz-error-head">
            <AppIcon name={isAuth ? 'lock' : isRateLimited ? 'warning' : 'wifi_off'} size={22} />
            <h1>{heading}</h1>
          </div>
          <p className="ai-quiz-error-copy">
            {message}
          </p>

          <div className="ai-quiz-error-actions">
            {isAuth && (
              <button
                type="button"
                className="btn-quiz-next btn-quiz-primary"
                onClick={onRequireAuth}
              >
                <AppIcon name="login" size={18} />
                Sign in
              </button>
            )}

            {(isAuth || isRateLimited) && (
              <button
                type="button"
                className="btn-quiz-next btn-quiz-secondary"
                onClick={() => {
                  setForceCurated(true);
                  setErrorInfo(null);
                  setReloadKey((value) => value + 1);
                }}
              >
                <AppIcon name="menu_book" size={18} />
                Practice Curated Quiz
              </button>
            )}

            {!isAuth && !isRateLimited && (
              <button
                type="button"
                className="btn-quiz-next btn-quiz-primary"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <AppIcon name="refresh" size={18} />
                Retry Generation
              </button>
            )}

            <button
              type="button"
              className="btn-quiz-next btn-quiz-secondary"
              onClick={onFinish}
            >
              <AppIcon name="arrow_back" size={18} />
              Change Topic
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const analytics = buildQuizAnalytics(questions, userAnswers, markedForReview);
    const pct = analytics.accuracyPct;
    const missedCount = analytics.missed;
    const correctPct = analytics.total > 0 ? (analytics.correct / analytics.total) * 100 : 0;
    const incorrectPct = analytics.total > 0 ? (analytics.incorrect / analytics.total) * 100 : 0;
    const skippedPct = Math.max(0, 100 - correctPct - incorrectPct);

    return (
      <m.div
        className="take-ai-container"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <div className="quiz-card ai-quiz-summary-card">
          <div className="quiz-finish-badge ai-quiz-finish-badge">
            <AppIcon
              name={pct >= 75 ? 'military_tech' : pct >= 50 ? 'emoji_events' : 'school'}
              size={52}
              className={pct >= 60 ? 'ai-quiz-finish-icon--pass' : 'ai-quiz-finish-icon--warn'}
            />
          </div>

          <h1 className="ai-quiz-finish-title">
            {pct >= 75 ? 'Awesome Work!' : pct >= 50 ? 'Well Done!' : 'Keep Learning!'}
          </h1>

          <p className="ai-quiz-finish-meta">
            <strong>{quizTitle}</strong> ({quizParams.difficulty})
          </p>

          <p className="quiz-source-caption">
            <span className={`quiz-source-pill${sourceMeta.isFallback ? ' quiz-source-pill--fallback' : ''}`}>
              {sourceMeta.badgeLabel}
            </span>{' '}
            <span>{sourceMeta.description}</span>
          </p>

          <p className="ai-quiz-finish-score tabular-nums">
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
              <span className="quiz-stat-value quiz-stat-value--correct">{score}</span>
              <span className="quiz-stat-label">Correct</span>
            </div>
            <div className="quiz-stat-item">
              <span className="quiz-stat-value quiz-stat-value--incorrect">{missedCount}</span>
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

          <section className="quiz-revision-review" aria-label="Answer review and Revision Deck">
            <div className="quiz-review-header">
              <div>
                <h2>Review &amp; Save for Revision</h2>
                <p>Star questions to review as flashcards in Study Hub. Saved on this device, including for guests.</p>
              </div>
              {missedCount > 0 && (
                <button
                  type="button"
                  onClick={handleRetryMissedQuestions}
                  className="quiz-review-retry-btn"
                >
                  Retry Missed Questions ({missedCount})
                </button>
              )}
            </div>
            {questions.map((question, index) => {
              const card = quizQuestionToFlashcard(question, quizParams.subjectCode);
              const starred = revisionIds.includes(card.id);
              const ans = userAnswers[index];
              return (
                <article key={card.id}>
                  <details>
                    <summary>
                      Q{index + 1}. {question.question} ({ans ? (ans.isCorrect ? 'Correct' : 'Incorrect') : 'Skipped'})
                    </summary>
                    <p>Your answer: {ans ? question.options[ans.selected] : 'Not answered'}</p>
                    <p><strong>Correct answer:</strong> {question.options[question.correct]}</p>
                    {question.hint && <p>{question.hint}</p>}
                  </details>
                  <button
                    type="button"
                    className="revision-star-btn"
                    aria-pressed={starred}
                    aria-label={`Star question ${index + 1} for Revision`}
                    onClick={() => setRevisionIds(toggleRevisionCard(card))}
                  >
                    <AppIcon name={starred ? 'star' : 'star_border'} filled={starred} size={18} />
                  </button>
                </article>
              );
            })}
          </section>

          <div className="ai-quiz-finish-actions">
            <button
              type="button"
              className="btn-quiz-next btn-quiz-primary"
              onClick={handleRestartQuiz}
            >
              <AppIcon name="refresh" size={18} />
              Retry Full Quiz
            </button>

            <button
              type="button"
              className="btn-quiz-next btn-quiz-secondary"
              onClick={handleExportQuizJson}
            >
              <AppIcon name="download" size={18} />
              Export Quiz JSON
            </button>

            <button
              type="button"
              className="btn-quiz-next btn-quiz-whatsapp"
              onClick={handleShareWhatsApp}
            >
              <AppIcon name="share" size={18} />
              Share on WhatsApp
            </button>

            <button
              type="button"
              className="btn-quiz-next btn-quiz-secondary"
              onClick={onFinish}
            >
              <AppIcon name="auto_awesome" size={18} />
              New Topic
            </button>
          </div>
        </div>
      </m.div>
    );
  }

  const q = questions[currentIdx] || { question: 'Question loading…', options: [], correct: 0, hint: '' };
  const progress = ((currentIdx + 1) / questions.length) * 100;
  const isCorrect = selectedOption === q.correct;
  const isMarked = Boolean(markedForReview[currentIdx]);

  return (
    <m.div
      className="take-ai-container"
      key={currentIdx}
      initial={{ opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="ai-quiz-header">
        <div>
          <div className="ai-quiz-topic-badge">
            <AppIcon name={sourceMeta.isFallback ? 'menu_book' : 'auto_awesome'} size={14} />
            {sourceMeta.badgeLabel} · {quizParams.difficulty || 'Medium'}
          </div>
          <h1 className="ai-quiz-topic-name ai-quiz-topic-heading">{quizTitle}</h1>
        </div>
        <div className="ai-quiz-header-meta">
          <button
            type="button"
            onClick={toggleMarkReview}
            aria-pressed={isMarked}
            className={`ai-quiz-flag-pill${isMarked ? ' is-marked' : ''}`}
          >
            <AppIcon name={isMarked ? 'bookmark_flag' : 'flag'} size={15} filled={isMarked} />
            <span>{isMarked ? 'Flagged' : 'Flag'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportQuizJson}
            title="Save / Export Quiz JSON"
            className="ai-quiz-export-pill"
          >
            Export
          </button>
          {streak >= 2 && (
            <span className="ai-quiz-counter ai-quiz-streak tabular-nums">
              <AppIcon name="local_fire_department" size={14} />
              {streak} Streak
            </span>
          )}
          <div className="ai-quiz-counter tabular-nums">
            {currentIdx + 1} / {questions.length}
          </div>
        </div>
      </div>

      {sourceMeta.isFallback && (
        <div className="ai-quiz-fallback-banner" role="note">
          <AppIcon name="info" size={16} />
          <span>{sourceMeta.description}</span>
        </div>
      )}

      <nav aria-label="Question navigator" className="ai-quiz-navigator">
        {questions.map((_, idx) => {
          const ans = userAnswers[idx];
          const marked = Boolean(markedForReview[idx]);
          const isCurr = idx === currentIdx;
          const status = marked ? 'flagged' : ans ? (ans.isCorrect ? 'correct' : 'incorrect') : 'unanswered';
          const statusLabel = marked
            ? 'flagged for review'
            : ans
              ? (ans.isCorrect ? 'answered correctly' : 'answered incorrectly')
              : 'unanswered';

          return (
            <button
              key={idx}
              type="button"
              className={`ai-quiz-nav-pill ai-quiz-nav-pill--${status}${isCurr ? ' current' : ''}`}
              aria-label={`Question ${idx + 1}: ${statusLabel}`}
              aria-current={isCurr ? 'step' : undefined}
              onClick={() => handleJumpToQuestion(idx)}
            >
              <span className="tabular-nums">{idx + 1}</span>
              {marked ? (
                <AppIcon name="flag" className="quiz-nav-icon" size={11} />
              ) : ans ? (
                <AppIcon name={ans.isCorrect ? 'check' : 'close'} className="quiz-nav-icon" size={11} />
              ) : (
                <span className="quiz-nav-dot" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>
      <div className="quiz-nav-legend" aria-hidden="true">
        <span><AppIcon name="check" className="quiz-nav-icon" size={12} /> Answered</span>
        <span><AppIcon name="flag" className="quiz-nav-icon" size={12} /> Flagged</span>
        <span><span className="quiz-nav-dot" /> Unanswered</span>
      </div>

      <div className="quiz-progress-bar" role="progressbar" aria-label="Quiz progress" aria-valuenow={currentIdx + 1} aria-valuemin={1} aria-valuemax={questions.length}>
        <m.div
          className="quiz-progress-fill ai-quiz-progress-fill"
          initial={{ width: `${(currentIdx / questions.length) * 100}%` }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <div className="quiz-card" key={currentIdx}>
        <h2 className="quiz-question">{q.question}</h2>

        <div className="quiz-options">
          {q.options.map((opt, i) => {
            const isSelected = selectedOption === i;
            let optionClass = 'quiz-option-btn';
            if (isSelected) optionClass += ' selected';
            if (revealed) {
              if (i === q.correct) optionClass += ' correct';
              else if (isSelected) optionClass += ' incorrect';
            }

            let stateTag = null;
            if (revealed && i === q.correct) stateTag = 'Correct';
            else if (revealed && isSelected && i !== q.correct) stateTag = 'Incorrect';
            else if (isSelected && !revealed) stateTag = 'Selected';

            return (
              <button
                key={i}
                type="button"
                className={optionClass}
                aria-pressed={isSelected}
                onClick={() => !revealed && setSelectedOption(i)}
                disabled={revealed}
              >
                <span className="quiz-option-letter">{LETTERS[i]}</span>
                <span className="ai-quiz-opt-label">{opt}</span>
                {stateTag && (
                  <span className="quiz-option-state-tag">{stateTag}</span>
                )}
                {revealed && i === q.correct && (
                  <AppIcon name="check_circle" size={20} className="ai-quiz-opt-icon--correct" />
                )}
                {revealed && isSelected && i !== q.correct && (
                  <AppIcon name="cancel" size={20} className="ai-quiz-opt-icon--incorrect" />
                )}
              </button>
            );
          })}
        </div>

        <div className="quiz-keyboard-tip">
          Tip: press 1–4 (or A–D) to select, Enter to confirm/continue, ← → to navigate, F to flag, H for hint
        </div>

        {q.hint && !revealed && (
          <div className="ai-quiz-hint-wrap">
            <button
              type="button"
              onClick={() => setShowHint(!showHint)}
              aria-expanded={showHint}
              className="quiz-hint-toggle"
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

        {revealed && q.hint && (
          <m.div
            className="quiz-explanation-box"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <AppIcon name="info" size={18} />
            <div>
              <strong>{isCorrect ? 'Correct Answer!' : 'Incorrect Answer'}</strong>
              <p className="ai-quiz-explanation-text">
                {q.hint}
              </p>
            </div>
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
            <button
              type="button"
              className="btn-quiz-next btn-quiz-submit"
              onClick={handleSubmitAnswer}
              disabled={selectedOption === null}
            >
              Submit Answer
              <AppIcon name="check" size={18} />
            </button>
          ) : (
            <button
              type="button"
              className="btn-quiz-next btn-quiz-finish-next"
              onClick={handleNextQuestion}
            >
              {currentIdx + 1 === questions.length ? 'View Final Score' : 'Next Question'}
              <AppIcon name="arrow_forward" size={18} />
            </button>
          )}
        </div>
      </div>
    </m.div>
  );
}
