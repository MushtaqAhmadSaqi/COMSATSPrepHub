import React, { useEffect, useMemo, useRef, useState } from 'react';
import Breadcrumbs from '../../components/Breadcrumbs/Breadcrumbs';
import MathText from '../../components/MathText/MathText';
import AppIcon from '../../components/ui/AppIcon';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { fetchQuestionsForPaperFromSupabase } from '../../services/papersService';
import { isSafeHttpUrl } from '../../utils/adminGuard';
import { readReaderPrefs, saveReaderPrefs } from '../../utils/paperExplorer';
import { getPaperKey, hasPaperIdentity } from '../../utils/paperSelection';
import { isSafePdfUrl } from '../../utils/sanitize';
import {
  addModerationSubmission,
  getPaperNote,
  isPaperBookmarked,
  recordPaperView,
  savePaperNote,
  togglePaperBookmark
} from '../../utils/studyTracker';
import { useToast } from '../../utils/toast';
import { usePrefersReducedMotion } from '../../utils/usePrefersReducedMotion';
import './PaperView.css';

const MIN_ZOOM = 0.85;
const MAX_ZOOM = 1.35;
const ZOOM_STEP = 0.1;

function resolveActivePaper(propPaper) {
  if (hasPaperIdentity(propPaper)) {
    return propPaper;
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = sessionStorage.getItem('pph_selectedPaper');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (hasPaperIdentity(parsed)) return parsed;
      }
    } catch {
      // ignore storage read issues
    }
  }
  return null;
}

function normalizeQuestionItem(item, index) {
  const numMatch = String(item?.number || '').match(/\d+/);
  const questionNum = item?.question_number ?? (numMatch ? numMatch[0] : index + 1);
  const rawMarks = item?.marks;
  const marksLabel =
    typeof rawMarks === 'number'
      ? `${rawMarks} Marks`
      : String(rawMarks || '').trim();
  const shortMarks = marksLabel ? marksLabel.replace(/\s*marks?/i, 'm') : '';

  const rawText = String(item?.questionText ?? item?.question_text ?? '').trim();
  const rawSolution = String(
    item?.answerText ?? item?.solution_text ?? item?.model_answer ?? item?.answer ?? ''
  ).trim();
  const rawHint = String(item?.hint ?? item?.hintText ?? '').trim();

  const previewText = rawText
    .replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, 'math expression')
    .replace(/```[\s\S]*?```/g, 'code block')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: item?.id ?? `q-${index + 1}`,
    numberLabel: item?.number || `Question ${questionNum}`,
    shortLabel: `Q${questionNum}`,
    marksLabel,
    shortMarks,
    section: String(item?.section || item?.clo || '').trim(),
    questionText: rawText,
    answerText: rawSolution,
    hint: rawHint,
    subParts: Array.isArray(item?.subParts) ? item.subParts : null,
    options: Array.isArray(item?.options) ? item.options : null,
    source: item?.source || 'curated',
    outlineSnippet: previewText.length > 52 ? `${previewText.slice(0, 52)}…` : previewText || `Question ${questionNum}`
  };
}

export default function PaperView({
  paper = null,
  onBack = () => {},
  onNavigate = () => {},
  onStartPaperQuiz = () => {},
  user = null,
  authReady = true,
  onRequireAuth = () => {}
}) {
  const toast = useToast();
  const reducedMotion = usePrefersReducedMotion();
  const activePaper = useMemo(() => resolveActivePaper(paper), [paper]);
  const hasPaper = hasPaperIdentity(activePaper);
  const paperKey = getPaperKey(activePaper);
  const paperRef = useRef(activePaper);
  paperRef.current = activePaper;

  const paperId = activePaper?.id || paperKey || '';
  const subjectCode = activePaper?.subjectCode || activePaper?.subject_code || 'COURSE';
  const subjectName = activePaper?.subjectName || activePaper?.subject_name || 'COMSATS Course';
  const paperTerm = activePaper?.term || activePaper?.exam_type || 'Exam';
  const paperSemester = activePaper?.semester || '';
  const paperYear = activePaper?.year || '';
  const instructorName = activePaper?.instructor || activePaper?.instructor_name || '';
  const totalMarks = activePaper?.totalMarks || activePaper?.total_marks || '';
  const pdfUrl = activePaper?.fileUrl || activePaper?.file_url || activePaper?.pdfUrl || '';
  const isSamplePaper = Boolean(activePaper?.isSample);
  const hasSafePdfDownload = isSafeHttpUrl(pdfUrl);
  const hasSafePdfEmbed = isSafePdfUrl(pdfUrl);

  const paperTitle = useMemo(() => {
    if (!hasPaper) return 'Past Paper Reader';
    if (activePaper?.title && String(activePaper.title).trim()) {
      return String(activePaper.title).trim();
    }
    const schedulePart = [paperSemester, paperYear].filter(Boolean).join(' ');
    return [subjectCode, paperTerm, schedulePart].filter(Boolean).join(' · ') || 'COMSATS Past Paper';
  }, [hasPaper, activePaper?.title, subjectCode, paperTerm, paperSemester, paperYear]);

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(hasPaper);
  const [reloadKey, setReloadKey] = useState(0);
  const [expandedSolutions, setExpandedSolutions] = useState({});
  const [expandedHints, setExpandedHints] = useState({});
  const [bookmarked, setBookmarked] = useState(() => isPaperBookmarked(paperId));
  const [showNotesPanel, setShowNotesPanel] = useState(false);
  const [noteText, setNoteText] = useState(() => getPaperNote(paperId));
  const [showToolsDrawer, setShowToolsDrawer] = useState(false);
  const [showOutlineDrawer, setShowOutlineDrawer] = useState(false);
  const [showPdfEmbed, setShowPdfEmbed] = useState(false);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const initialPrefs = useMemo(() => readReaderPrefs(), []);
  const [zoom, setZoom] = useState(initialPrefs.zoom);
  const [surfaceMode, setSurfaceMode] = useState(initialPrefs.surface);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportQuestionLabel, setReportQuestionLabel] = useState('');
  const [reportType, setReportType] = useState('typo');
  const [reportDetails, setReportDetails] = useState('');

  const questionRefs = useRef([]);

  useEffect(() => {
    setBookmarked(isPaperBookmarked(paperId));
    setNoteText(getPaperNote(paperId));
  }, [paperId]);

  useEffect(() => {
    if (focusMode) {
      document.documentElement.dataset.readerFocus = 'true';
    } else {
      delete document.documentElement.dataset.readerFocus;
    }
    return () => {
      delete document.documentElement.dataset.readerFocus;
    };
  }, [focusMode]);

  useEffect(() => {
    if (hasPaper) {
      recordPaperView({
        id: paperId,
        title: paperTitle,
        subjectName,
        subjectCode,
        term: paperTerm,
        semester: paperSemester,
        year: paperYear,
        isSample: isSamplePaper
      });
    }
  }, [hasPaper, paperId, paperTitle, subjectName, subjectCode, paperTerm, paperSemester, paperYear, isSamplePaper]);

  useEffect(() => {
    if (!hasPaper) {
      setQuestions([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    async function loadQuestions() {
      const currentPaper = paperRef.current;
      setLoading(true);
      setExpandedSolutions({});
      setExpandedHints({});
      try {
        const inlineQuestions = Array.isArray(currentPaper?.questions) && currentPaper.questions.length > 0
          ? currentPaper.questions
          : null;
        const currentTitle = currentPaper?.title
          ? String(currentPaper.title).trim()
          : `${currentPaper?.subjectCode || currentPaper?.subject_code || 'COURSE'} · ${currentPaper?.term || currentPaper?.exam_type || 'Exam'}`;
        const rawList = inlineQuestions
          ? inlineQuestions
          : await fetchQuestionsForPaperFromSupabase(currentPaper?.id, {
              subjectName: currentPaper?.subjectName || currentPaper?.subject_name || 'COMSATS Course',
              subjectCode: currentPaper?.subjectCode || currentPaper?.subject_code || 'COURSE',
              title: currentTitle,
              term: currentPaper?.term || currentPaper?.exam_type || 'Exam',
              year: currentPaper?.year || ''
            });
        if (!cancelled) {
          setQuestions((rawList || []).map(normalizeQuestionItem));
        }
      } catch {
        if (!cancelled) {
          setQuestions([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadQuestions();
    return () => {
      cancelled = true;
    };
  }, [hasPaper, paperKey, reloadKey, authReady]);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isGuestRestricted = authReady && !user && !isSamplePaper;
  const visibleQuestions = useMemo(
    () => (isGuestRestricted ? questions.slice(0, 2) : questions),
    [isGuestRestricted, questions]
  );

  const hasOfflineQuestions = questions.some((q) => q?.source === 'curated') || isSamplePaper;
  const provenanceLabel = hasSafePdfDownload
    ? 'Official past paper record with source PDF'
    : hasOfflineQuestions
      ? 'Curated practice & sample exam archive'
      : 'Verified COMSATSPrepHub exam record';

  const allSolutionsExpanded =
    visibleQuestions.length > 0 && visibleQuestions.every((q) => Boolean(expandedSolutions[q.id]));

  const updateZoom = (delta) => {
    setZoom((prev) => {
      const nextVal = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev + delta).toFixed(2))));
      const saved = saveReaderPrefs({ zoom: nextVal });
      return saved.zoom;
    });
  };

  const toggleSurfaceMode = () => {
    setSurfaceMode((prev) => {
      const next = prev === 'warm' ? 'default' : 'warm';
      const saved = saveReaderPrefs({ surface: next });
      return saved.surface;
    });
  };

  const toggleFocus = () => {
    setFocusMode((prev) => !prev);
  };

  const handleBookmark = () => {
    const res = togglePaperBookmark({
      id: paperId,
      title: paperTitle,
      subjectName,
      subjectCode,
      term: paperTerm,
      semester: paperSemester,
      year: paperYear,
      isSample: isSamplePaper
    });
    const nextState = Boolean(res?.bookmarked);
    setBookmarked(nextState);
    toast.success(nextState ? 'Bookmark saved on this device.' : 'Bookmark removed from this device.');
  };

  const handleSaveNote = () => {
    savePaperNote(paperId, noteText);
    toast.success('Study notes saved locally on this device.');
  };

  const toggleSolution = (qId) => {
    setExpandedSolutions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const toggleHint = (qId) => {
    setExpandedHints((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const toggleAllSolutions = () => {
    if (allSolutionsExpanded) {
      setExpandedSolutions({});
      return;
    }
    const next = {};
    visibleQuestions.forEach((q) => {
      next[q.id] = true;
    });
    setExpandedSolutions(next);
  };

  const jumpToQuestion = (idx) => {
    if (idx < 0 || idx >= visibleQuestions.length) return;
    setActiveQuestionIdx(idx);
    const el = questionRefs.current[idx] || document.getElementById(`paper-question-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      el.focus?.({ preventScroll: true });
    }
    setShowOutlineDrawer(false);
  };

  const handleOpenReport = (qLabel) => {
    setReportQuestionLabel(qLabel);
    setReportType('typo');
    setReportDetails('');
    setReportModalOpen(true);
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportDetails.trim()) {
      toast.info('Please describe the issue before submitting.');
      return;
    }
    const { sync } = addModerationSubmission({
      type: 'report',
      paperId,
      paperTitle,
      subjectCode,
      title: `${reportQuestionLabel} — ${reportType}`,
      details: reportDetails.trim()
    });
    const result = await sync;
    setReportModalOpen(false);
    setReportDetails('');
    if (result.ok) {
      toast.success('Issue report submitted. Thank you for helping keep papers accurate.');
    } else {
      toast.info('Report queued locally on this device for moderation review.');
    }
  };

  const handleStartQuiz = () => {
    onStartPaperQuiz({
      topic: `${subjectName} — ${paperTerm}`,
      subjectCode,
      difficulty: 'Medium',
      numQuestions: Math.min(10, Math.max(5, questions.length || 5)),
      questionType: 'mcq'
    });
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        if (reportModalOpen) {
          setReportModalOpen(false);
          return;
        }
        if (showOutlineDrawer) {
          setShowOutlineDrawer(false);
          return;
        }
        if (focusMode) {
          setFocusMode(false);
        }
        return;
      }

      if (reportModalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;

      const lower = e.key.toLowerCase();
      if (lower === 'j') {
        e.preventDefault();
        jumpToQuestion(Math.min(visibleQuestions.length - 1, activeQuestionIdx + 1));
      } else if (lower === 'k') {
        e.preventDefault();
        jumpToQuestion(Math.max(0, activeQuestionIdx - 1));
      } else if (lower === 'e') {
        e.preventDefault();
        toggleAllSolutions();
      } else if (lower === 'b') {
        e.preventDefault();
        handleBookmark();
      } else if (lower === 'n') {
        e.preventDefault();
        setShowNotesPanel((prev) => !prev);
      } else if (lower === 'f') {
        e.preventDefault();
        toggleFocus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const metaItems = [
    `${subjectCode} · ${subjectName}`,
    [paperTerm, paperSemester, paperYear].filter(Boolean).join(' · '),
    instructorName || null,
    totalMarks ? `${totalMarks} marks` : null,
    questions.length > 0 ? `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}` : null
  ].filter(Boolean);

  const breadcrumbItems = useMemo(
    () => [
      {
        label: 'Past Papers',
        onClick: () => onNavigate(window.history.state?.library || 'subjects')
      },
      {
        label: subjectCode || subjectName,
        onClick: onBack
      },
      { label: paperTitle }
    ],
    [onNavigate, onBack, subjectCode, subjectName, paperTitle]
  );

  if (!hasPaper) {
    return (
      <div className="paperview-container">
        <EmptyState
          heading="h1"
          icon="find_in_page"
          title="No past paper selected"
          description="Choose a course and past paper from the library to open the reader."
          actionLabel="Browse past papers"
          onAction={() => onNavigate('subjects')}
        />
      </div>
    );
  }

  return (
    <div className={`paperview-container${focusMode ? ' paperview-container--focus' : ''}`}>
      {!focusMode && <Breadcrumbs items={breadcrumbItems} />}
      {focusMode && (
        <div className="paperview-focus-bar" role="region" aria-label="Focus reading bar">
          <span className="paperview-focus-title">{paperTitle}</span>
          <div className="paperview-focus-actions">
            <button
              type="button"
              className="paperview-outline-toggle"
              onClick={() => setShowOutlineDrawer((v) => !v)}
              aria-expanded={showOutlineDrawer}
              aria-label="Toggle question outline"
            >
              <AppIcon name="format_list_bulleted" size={18} />
              <span>Outline</span>
            </button>
            <button
              type="button"
              className="paperview-mode-btn paperview-mode-btn--active"
              onClick={toggleFocus}
              aria-label="Exit focus reading mode"
            >
              <AppIcon name="close" size={18} />
              <span>Exit focus</span>
            </button>
          </div>
        </div>
      )}

      <div className="paperview-top-actions">
        <div className="paperview-top-primary">
          <button
            type="button"
            className="paperview-btn-back"
            onClick={onBack}
            aria-label="Go back to subject papers"
          >
            <AppIcon name="arrow_back" size={18} />
            <span>Back</span>
          </button>

          <button
            type="button"
            className={`paperview-btn-secondary${bookmarked ? ' paperview-btn-secondary--active' : ''}`}
            onClick={handleBookmark}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'Remove paper bookmark' : 'Bookmark this paper'}
          >
            <AppIcon name={bookmarked ? 'bookmark_added' : 'bookmark_add'} size={18} />
            <span>{bookmarked ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            className={`paperview-btn-secondary${showNotesPanel ? ' paperview-btn-secondary--active' : ''}`}
            onClick={() => setShowNotesPanel((v) => !v)}
            aria-expanded={showNotesPanel}
            aria-label="Toggle personal study notes"
          >
            <AppIcon name="edit_note" size={18} />
            <span>Notes</span>
          </button>

          <button
            type="button"
            className="paperview-tools-toggle"
            onClick={() => setShowToolsDrawer((v) => !v)}
            aria-expanded={showToolsDrawer}
            aria-controls="paperview-tools-drawer"
          >
            <AppIcon name="functions" size={18} />
            <span>Tools</span>
          </button>

          {!focusMode && (
            <button
              type="button"
              className="paperview-outline-toggle"
              onClick={() => setShowOutlineDrawer((v) => !v)}
              aria-expanded={showOutlineDrawer}
              aria-label="Toggle question outline"
            >
              <AppIcon name="format_list_bulleted" size={18} />
              <span>Outline</span>
            </button>
          )}

          <button
            type="button"
            className="paperview-btn-quiz"
            onClick={handleStartQuiz}
            aria-label="Quiz from this paper"
          >
            <AppIcon name="quiz" size={18} />
            <span>Quiz</span>
          </button>
        </div>

        <div
          id="paperview-tools-drawer"
          className={`paperview-tools-drawer${showToolsDrawer ? ' paperview-tools-drawer--open' : ''}`}
        >
          <div className="paperview-zoom-control" role="group" aria-label="Paper font size">
            <button
              type="button"
              className="paperview-zoom-btn"
              onClick={() => updateZoom(-ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
            >
              <AppIcon name="remove" size={18} />
            </button>
            <span className="paperview-zoom-readout" aria-live="polite">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="paperview-zoom-btn"
              onClick={() => updateZoom(ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
            >
              <AppIcon name="add" size={18} />
            </button>
          </div>

          <button
            type="button"
            className={`paperview-mode-btn${surfaceMode === 'warm' ? ' paperview-mode-btn--active' : ''}`}
            onClick={toggleSurfaceMode}
            aria-pressed={surfaceMode === 'warm'}
            aria-label="Warm paper reading surface"
          >
            <AppIcon name="description" size={18} />
            <span>Warm paper</span>
          </button>

          <button
            type="button"
            className={`paperview-mode-btn${focusMode ? ' paperview-mode-btn--active' : ''}`}
            onClick={toggleFocus}
            aria-pressed={focusMode}
            aria-label="Toggle focus reading mode"
          >
            <AppIcon name={focusMode ? 'visibility_off' : 'visibility'} size={18} />
            <span>Focus</span>
          </button>

          <button
            type="button"
            className="paperview-mode-btn"
            onClick={() => window.print()}
            aria-label="Print past paper"
          >
            <AppIcon name="save" size={18} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {showNotesPanel && (
        <section className="paperview-notes-panel" aria-label="Personal paper notes">
          <div className="paperview-notes-header">
            <div>
              <h2>Personal study notes</h2>
              <p className="paperview-notes-scope">Saved locally on this device in your browser.</p>
            </div>
            <button
              type="button"
              className="paperview-notes-close"
              onClick={() => setShowNotesPanel(false)}
              aria-label="Close study notes panel"
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
          <textarea
            className="paperview-notes-textarea"
            rows={4}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write formulas to revise, lecturer emphasis, or step reminders…"
            aria-label="Personal study notes for this past paper"
          />
          <div className="paperview-notes-actions">
            <button
              type="button"
              className="paperview-btn-save-note"
              onClick={handleSaveNote}
            >
              <AppIcon name="save" size={18} />
              <span>Save notes</span>
            </button>
          </div>
        </section>
      )}

      <div className={`paperview-workspace${focusMode ? ' paperview-workspace--focus' : ''}`}>
        <article
          className={`paperview-exam-sheet${surfaceMode === 'warm' ? ' paperview-exam-sheet--warm' : ''}`}
          style={{ '--paper-zoom': String(zoom) }}
        >
          <header className="paperview-header">
            <h1 className="paperview-title">{paperTitle}</h1>

            <div className="paperview-meta-strip">
              {metaItems.map((item, idx) => (
                <span key={idx} className="paperview-meta-item">
                  {item}
                </span>
              ))}
            </div>

            <div className="paperview-provenance">
              <span className="paperview-provenance-text">
                <AppIcon name="school" size={16} />
                <span>{provenanceLabel}</span>
              </span>
              {hasSafePdfDownload && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-download"
                >
                  <AppIcon name="download" size={18} />
                  <span>Open source PDF</span>
                </a>
              )}
              {hasSafePdfEmbed && (
                <button
                  type="button"
                  className="paperview-mode-btn"
                  onClick={() => setShowPdfEmbed((v) => !v)}
                  aria-expanded={showPdfEmbed}
                >
                  <AppIcon name="description" size={18} />
                  <span>{showPdfEmbed ? 'Hide PDF viewer' : 'Inline PDF'}</span>
                </button>
              )}
            </div>
          </header>

          {showPdfEmbed && hasSafePdfEmbed && (
            <div className="paperview-pdf-frame-wrap">
              <iframe
                src={pdfUrl}
                title={`Original PDF for ${paperTitle}`}
                className="paperview-pdf-frame"
              />
            </div>
          )}

          {loading ? (
            <div className="paperview-loading" aria-busy="true" aria-label="Loading exam questions">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : visibleQuestions.length === 0 ? (
            <EmptyState
              icon="find_in_page"
              title="No transcribed questions yet"
              description={
                hasSafePdfDownload
                  ? 'This record links to an external PDF file. Use Open source PDF above to read it directly.'
                  : 'Questions have not been added for this past paper yet.'
              }
              actionLabel={questions.length === 0 ? 'Retry loading paper' : undefined}
              onAction={questions.length === 0 ? () => setReloadKey((k) => k + 1) : undefined}
            />
          ) : (
            <div className="paperview-questions-list">
              {visibleQuestions.map((q, idx) => {
                const isSolOpen = Boolean(expandedSolutions[q.id]);
                const isHintOpen = Boolean(expandedHints[q.id]);
                const isActive = activeQuestionIdx === idx;
                return (
                  <section
                    key={q.id}
                    id={`paper-question-${idx}`}
                    ref={(el) => {
                      questionRefs.current[idx] = el;
                    }}
                    tabIndex={-1}
                    aria-label={q.numberLabel}
                    className={`paperview-question-card${isActive ? ' paperview-question-card--active' : ''}`}
                    onFocus={() => setActiveQuestionIdx(idx)}
                  >
                    <div className="paperview-q-header">
                      <div className="paperview-q-identity">
                        <span className="paperview-q-badge">{q.numberLabel}</span>
                        {q.section && <span className="paperview-q-section">{q.section}</span>}
                        {q.marksLabel && <span className="paperview-q-marks">{q.marksLabel}</span>}
                      </div>

                      <button
                        type="button"
                        className="btn-report-flag"
                        onClick={() => handleOpenReport(q.numberLabel)}
                        aria-label={`Report an issue in ${q.numberLabel}`}
                        title={`Report an issue in ${q.numberLabel}`}
                      >
                        <AppIcon name="flag" size={16} />
                      </button>
                    </div>

                    <div className="paperview-question-content">
                      <MathText text={q.questionText} />

                      {q.options && q.options.length > 0 && (
                        <ul className="paperview-q-options">
                          {q.options.map((opt, optIdx) => (
                            <li key={optIdx} className="paperview-q-option">
                              <MathText text={String(opt)} />
                            </li>
                          ))}
                        </ul>
                      )}

                      {q.subParts && q.subParts.length > 0 && (
                        <ol className="paperview-q-subparts">
                          {q.subParts.map((part, pIdx) => {
                            const partText = typeof part === 'string' ? part : part?.text || part?.question || '';
                            const partMarks = typeof part === 'object' && part?.marks ? ` (${part.marks})` : '';
                            return (
                              <li key={pIdx} className="paperview-q-subpart">
                                <MathText text={`${partText}${partMarks}`} />
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>

                    <div className="paperview-q-controls">
                      {q.hint && (
                        <button
                          type="button"
                          className="btn-toggle-hint"
                          onClick={() => toggleHint(q.id)}
                          aria-expanded={isHintOpen}
                        >
                          <AppIcon name="lightbulb" size={18} />
                          <span>{isHintOpen ? 'Hide hint' : 'Show hint'}</span>
                        </button>
                      )}

                      {q.answerText && (
                        <button
                          type="button"
                          className="btn-toggle-sol"
                          onClick={() => toggleSolution(q.id)}
                          aria-expanded={isSolOpen}
                        >
                          <AppIcon name={isSolOpen ? 'visibility_off' : 'visibility'} size={18} />
                          <span>{isSolOpen ? 'Hide solution' : 'Show solution'}</span>
                        </button>
                      )}
                    </div>

                    {q.hint && isHintOpen && (
                      <div className="paperview-hint-box" role="note" aria-label={`Hint for ${q.numberLabel}`}>
                        <div className="paperview-hint-label">
                          <AppIcon name="lightbulb" size={16} />
                          <span>Hint</span>
                        </div>
                        <div className="paperview-question-content">
                          <MathText text={q.hint} />
                        </div>
                      </div>
                    )}

                    {q.answerText && isSolOpen && (
                      <div className="paperview-solution-box" role="region" aria-label={`Solution for ${q.numberLabel}`}>
                        <div className="paperview-solution-label">
                          <AppIcon name="check_circle" size={16} />
                          <span>Solution &amp; marking approach</span>
                        </div>
                        <div className="paperview-question-content">
                          <MathText text={q.answerText} isSolution />
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}

              {isGuestRestricted && questions.length > 2 && (
                <section className="paperview-guest-gate" aria-label="Unlock full past paper">
                  <div className="paperview-guest-gate-copy">
                    <AppIcon name="lock_open" size={22} />
                    <div>
                      <h2>{questions.length - 2} more {questions.length - 2 === 1 ? 'question' : 'questions'} in this paper</h2>
                      <p>
                        You are reading a 2-question guest preview. Sign in free to read all questions and model answers.
                        Saved bookmarks and notes remain stored locally on this device.
                      </p>
                    </div>
                  </div>
                  <div className="paperview-guest-gate-actions">
                    <button
                      type="button"
                      className="paperview-guest-btn"
                      onClick={onRequireAuth}
                    >
                      <AppIcon name="login" size={18} />
                      <span>Sign in to unlock</span>
                    </button>
                    <button
                      type="button"
                      className="paperview-mode-btn"
                      onClick={() => onNavigate('subjects')}
                    >
                      <AppIcon name="menu_book" size={18} />
                      <span>Browse all courses</span>
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          <p className="paperview-shortcuts-hint">
            Keyboard shortcuts: <kbd>J</kbd>/<kbd>K</kbd> next or previous question, <kbd>E</kbd> expand solutions, <kbd>B</kbd> bookmark, <kbd>N</kbd> notes, <kbd>F</kbd> focus mode.
          </p>
        </article>

        <aside
          className={`paperview-outline${showOutlineDrawer ? ' paperview-outline--open' : ''}`}
          aria-label="Question outline"
        >
          <div className="paperview-outline-card">
            <div className="paperview-outline-head">
              <h2>Outline</h2>
              {showOutlineDrawer && (
                <button
                  type="button"
                  className="paperview-outline-close"
                  onClick={() => setShowOutlineDrawer(false)}
                  aria-label="Close question outline"
                >
                  <AppIcon name="close" size={18} />
                </button>
              )}
            </div>

            {visibleQuestions.length > 0 && (
              <>
                <button
                  type="button"
                  className="paperview-outline-expand-all"
                  onClick={toggleAllSolutions}
                >
                  <AppIcon name={allSolutionsExpanded ? 'visibility_off' : 'visibility'} size={16} />
                  <span>{allSolutionsExpanded ? 'Collapse solutions' : 'Expand all solutions'}</span>
                </button>

                <ul className="paperview-outline-list">
                  {visibleQuestions.map((q, idx) => (
                    <li key={q.id}>
                      <button
                        type="button"
                        className={`paperview-outline-btn-item${activeQuestionIdx === idx ? ' paperview-outline-btn-item--active' : ''}`}
                        onClick={() => jumpToQuestion(idx)}
                      >
                        <span className="paperview-outline-num">{q.shortLabel}</span>
                        <span className="paperview-outline-snippet">{q.outlineSnippet}</span>
                        {q.shortMarks && <span className="paperview-outline-marks">{q.shortMarks}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </aside>
      </div>

      {showScrollTop && (
        <button
          type="button"
          className="btn-scroll-top"
          onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
          aria-label="Scroll to top of paper"
        >
          <AppIcon name="expand_less" size={22} />
        </button>
      )}

      {reportModalOpen && (
        <div
          className="paperview-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportModalOpen(false);
          }}
        >
          <div
            className="paperview-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paperview-report-title"
          >
            <div className="paperview-modal-head">
              <h2 id="paperview-report-title">Report an issue — {reportQuestionLabel}</h2>
              <button
                type="button"
                className="paperview-outline-close"
                onClick={() => setReportModalOpen(false)}
                aria-label="Close report dialog"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="paperview-modal-form">
              <label className="paperview-modal-label" htmlFor="paperview-report-type">
                Issue category
              </label>
              <select
                id="paperview-report-type"
                className="paperview-modal-select"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                aria-label="Issue category"
              >
                <option value="typo">Typo or missing text</option>
                <option value="math_rendering">Math expression or diagram issue</option>
                <option value="wrong_answer">Incorrect model answer</option>
                <option value="missing_solution">Missing solution</option>
                <option value="other">Other issue</option>
              </select>

              <label className="paperview-modal-label" htmlFor="paperview-report-details">
                Details
              </label>
              <textarea
                id="paperview-report-details"
                className="paperview-modal-textarea"
                rows={4}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what needs fixing or clarification…"
                aria-label="Describe the issue in this past paper"
              />

              <div className="paperview-modal-actions">
                <button
                  type="button"
                  className="paperview-mode-btn"
                  onClick={() => setReportModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-submit-report">
                  Submit report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
