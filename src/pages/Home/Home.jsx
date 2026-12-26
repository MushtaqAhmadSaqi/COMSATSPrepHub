import React, { useState, useRef, useMemo, useEffect, useId, Suspense, lazy } from 'react';
import { useCounter } from '../../utils/useCounter';
import { DEFAULT_SUBJECTS } from '../../constants/subjects';
import { CHEAT_SHEETS } from '../../constants/cheatSheets';
import { computePlatformStats } from '../../constants/platformStats';
import { fetchSubjectsFromSupabase, fetchAllPapersFromSupabase } from '../../services/papersService';
import { isSupabaseConfigured, supabase } from '../../services/supabase';
import { buildCommandIndex, getRecentCourseCodes } from '../../utils/fuzzySearch';
import {
  buildHomeSearchSuggestions,
  buildContinueStudyingItems,
  buildHomeStatistics,
  buildDepartmentSummaries
} from '../../utils/homeWorkspace';
import {
  getRecentActivity,
  getBookmarkedPapers,
  getRevisionDeckIds,
  getSemesterGpaHistory,
  getDailyChallengeStatus,
  mapRemoteActivity
} from '../../utils/studyTracker';
import AppIcon from '../../components/ui/AppIcon';
import './Home.css';

const ExamLoopPlayer = lazy(() => import('../../components/ExamLoopPlayer/ExamLoopPlayer'));

const QUICK_JUMP_CODES = ['CSC211', 'MTH104', 'CSC241', 'CSC371'];

const DISCOVERY_FILTERS = [
  { label: 'Midterms', path: 'subjects?exam=Midterm', icon: 'description' },
  { label: 'Terminals', path: 'subjects?exam=Terminal', icon: 'library_books' },
  { label: 'Fall papers', path: 'subjects?sem=Fall', icon: 'schedule' },
  { label: 'Spring papers', path: 'subjects?sem=Spring', icon: 'schedule' },
  { label: 'Summer papers', path: 'subjects?sem=Summer', icon: 'schedule' }
];

const WORKFLOW_HIGHLIGHTS = [
  { icon: 'search', title: 'Course search', desc: 'Open CSC211, MTH104, or teacher papers in one query.' },
  { icon: 'quiz', title: 'Active recall', desc: 'Timed COMSATS MCQs, flags, and AI topic drills.' },
  { icon: 'calculate', title: 'GPA planner', desc: 'Exact 4.00 SGPA, repeat rules, and target grades.' }
];

const STUDY_RESOURCE_LINKS = [
  { icon: 'local_fire_department', label: 'Daily 5-Question Challenge', path: 'study-hub?tab=daily' },
  { icon: 'style', label: 'Spaced-Repetition Flashcards', path: 'study-hub?tab=flashcards' },
  { icon: 'star', label: 'Starred Revision Deck', path: 'study-hub?tab=revision' }
];

const SUPPORT_RESOURCE_LINKS = [
  { icon: 'cloud_upload', label: 'Upload or Request a Past Paper', path: 'upload' },
  { icon: 'dashboard', label: 'Student Dashboard & Exam Countdowns', path: 'dashboard' },
  { icon: 'help', label: 'FAQ & Contact', path: 'faq' },
  { icon: 'groups', label: 'About & Contributors', path: 'about' }
];

function StatItem({ num, label, suffix }) {
  const target = typeof num === 'number' ? num : parseInt(String(num).replace(/\D/g, ''), 10);
  const { ref, display } = useCounter(target, { duration: 900, suffix });

  return (
    <div className="home-stat-item" ref={ref}>
      <div className="home-stat-num tabular-nums">{display}</div>
      <div className="home-stat-label">{label}</div>
    </div>
  );
}

/* ── Restrained Academic SVG Illustrations ── */
function VaultIllustration() {
  return (
    <svg className="bento-illustration bento-illustration--vault" viewBox="0 0 180 132" fill="none" aria-hidden="true">
      <rect x="28" y="18" width="112" height="96" rx="10" className="illus-sheet-back" />
      <rect x="16" y="10" width="116" height="104" rx="10" className="illus-sheet-front" />
      <rect x="30" y="24" width="44" height="10" rx="4" className="illus-accent-fill" />
      <rect x="30" y="44" width="82" height="6" rx="3" className="illus-line-strong" />
      <rect x="30" y="57" width="68" height="6" rx="3" className="illus-line-soft" />
      <rect x="30" y="70" width="76" height="6" rx="3" className="illus-line-soft" />
      <circle cx="132" cy="96" r="18" className="illus-badge-bg" />
      <path d="M124 96.5l5 5 11-11" className="illus-check-stroke" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QuizIllustration() {
  return (
    <svg className="bento-illustration bento-illustration--quiz" viewBox="0 0 132 88" fill="none" aria-hidden="true">
      <rect x="8" y="8" width="116" height="72" rx="10" className="illus-sheet-front" />
      <circle cx="26" cy="28" r="7" className="illus-brand-fill" />
      <path d="M22.8 28.2l2.2 2.2 4.2-4.4" className="illus-on-brand-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="24" width="66" height="7" rx="3.5" className="illus-line-strong" />
      <circle cx="26" cy="52" r="7" className="illus-ring-stroke" strokeWidth="1.6" />
      <rect x="42" y="49" width="52" height="6" rx="3" className="illus-line-soft" />
    </svg>
  );
}

function GpaIllustration() {
  return (
    <svg className="bento-illustration bento-illustration--gpa" viewBox="0 0 132 88" fill="none" aria-hidden="true">
      <rect x="8" y="8" width="116" height="72" rx="10" className="illus-sheet-front" />
      <line x1="24" y1="64" x2="108" y2="64" className="illus-ring-stroke" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="28" y="44" width="14" height="20" rx="4" className="illus-line-soft" />
      <rect x="50" y="34" width="14" height="30" rx="4" className="illus-brand-soft" />
      <rect x="72" y="24" width="14" height="40" rx="4" className="illus-brand-fill" />
      <rect x="94" y="30" width="14" height="34" rx="4" className="illus-accent-fill" />
    </svg>
  );
}

function ResumeEmptyIllustration() {
  return (
    <svg className="bento-illustration bento-illustration--empty" viewBox="0 0 88 64" fill="none" aria-hidden="true">
      <rect x="14" y="8" width="60" height="48" rx="8" className="illus-sheet-front" />
      <path d="M52 8v18l-6-4-6 4V8" className="illus-brand-soft" />
      <rect x="24" y="34" width="38" height="5" rx="2.5" className="illus-line-strong" />
    </svg>
  );
}

function readLocalWorkspaceSnapshot() {
  return {
    recentActivity: getRecentActivity(10),
    bookmarkedPapers: getBookmarkedPapers(),
    revisionDeckIds: getRevisionDeckIds(),
    gpaHistory: getSemesterGpaHistory(),
    recentCourses: getRecentCourseCodes(),
    dailyChallenge: getDailyChallengeStatus()
  };
}

export default function Home({
  onNavigate = () => {},
  onSelectSubject = () => {},
  onSelectPaper = () => {},
  onOpenCommandPalette = () => {},
  user = null,
  isDark = false
}) {
  const [heroQuery, setHeroQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [escapeDismissed, setEscapeDismissed] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);

  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [isLiveCatalog, setIsLiveCatalog] = useState(false);
  const [papers, setPapers] = useState([]);
  const [papersLoaded, setPapersLoaded] = useState(false);

  const [workspaceSnapshot, setWorkspaceSnapshot] = useState(readLocalWorkspaceSnapshot);
  const [remoteWorkspace, setRemoteWorkspace] = useState(null);
  const userId = user?.id;

  const [loadShowcase, setLoadShowcase] = useState(false);
  const showcaseHostRef = useRef(null);
  const suggestionsListId = useId();

  // Fetch live subject counts when Supabase is configured; distinguish fallback vs live
  useEffect(() => {
    let active = true;
    fetchSubjectsFromSupabase()
      .then((rows) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        setSubjects(rows);
        if (isSupabaseConfigured && rows !== DEFAULT_SUBJECTS) {
          setIsLiveCatalog(true);
        }
      })
      .catch(() => { /* keep DEFAULT_SUBJECTS fallback */ });
    return () => { active = false; };
  }, []);

  // Lazily fetch papers index only when the student types >= 2 chars in hero search
  const shouldLoadPapers = heroQuery.trim().length >= 2 && !papersLoaded;
  useEffect(() => {
    if (!shouldLoadPapers) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      fetchAllPapersFromSupabase()
        .then((rows) => {
          if (active && Array.isArray(rows)) {
            setPapers(rows);
            setPapersLoaded(true);
          }
        })
        .catch(() => {
          if (active) setPapersLoaded(true);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [shouldLoadPapers]);

  // Keep local workspace state fresh across study events and account switches
  useEffect(() => {
    const refresh = () => setWorkspaceSnapshot(readLocalWorkspaceSnapshot());
    refresh();
    window.addEventListener('pph:study-activity', refresh);
    window.addEventListener('pph:workspace-owner-changed', refresh);
    return () => {
      window.removeEventListener('pph:study-activity', refresh);
      window.removeEventListener('pph:workspace-owner-changed', refresh);
    };
  }, []);

  // Read-only recent activity sync for signed-in users (without overwriting localStorage)
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) {
      setRemoteWorkspace(null);
      return undefined;
    }
    let active = true;
    supabase
      .from('user_activity')
      .select('id, client_id, type, title, description, metadata, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data)) return;
        setRemoteWorkspace({ ownerId: userId, activity: data.map(mapRemoteActivity) });
      })
      .catch(() => { /* keep local workspace state */ });
    return () => { active = false; };
  }, [userId]);

  // Defer Remotion showcase bundle until scrolled near or explicitly requested
  useEffect(() => {
    if (loadShowcase) return undefined;
    const host = showcaseHostRef.current;
    if (!host || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setLoadShowcase(true);
          observer.disconnect();
        }
      },
      { rootMargin: '80px 0px', threshold: 0.01 }
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [loadShowcase]);

  const platformStats = useMemo(() => computePlatformStats(subjects), [subjects]);
  const statsModel = useMemo(
    () => buildHomeStatistics({ subjects, isLiveCatalog, cheatSheetCount: CHEAT_SHEETS.length }),
    [subjects, isLiveCatalog]
  );
  const departmentSummaries = useMemo(() => buildDepartmentSummaries(subjects), [subjects]);

  const searchIndex = useMemo(
    () => buildCommandIndex({ isLoggedIn: Boolean(user), subjects, papers }),
    [user, subjects, papers]
  );

  const suggestions = useMemo(
    () => buildHomeSearchSuggestions({
      query: heroQuery,
      index: searchIndex,
      subjects,
      recentCourses: workspaceSnapshot.recentCourses
    }),
    [heroQuery, searchIndex, subjects, workspaceSnapshot.recentCourses]
  );

  const mergedActivity = useMemo(() => {
    if (!remoteWorkspace || remoteWorkspace.ownerId !== userId || !remoteWorkspace.activity.length) {
      return workspaceSnapshot.recentActivity;
    }
    const seen = new Set(workspaceSnapshot.recentActivity.map((item) => item.id));
    const additions = remoteWorkspace.activity.filter((item) => item?.id && !seen.has(item.id));
    return [...workspaceSnapshot.recentActivity, ...additions].sort(
      (a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0)
    );
  }, [workspaceSnapshot.recentActivity, remoteWorkspace, userId]);

  const resumeItems = useMemo(
    () => buildContinueStudyingItems({
      recentActivity: mergedActivity,
      bookmarkedPapers: workspaceSnapshot.bookmarkedPapers,
      revisionDeckIds: workspaceSnapshot.revisionDeckIds,
      gpaHistory: workspaceSnapshot.gpaHistory,
      recentCourses: workspaceSnapshot.recentCourses,
      dailyChallenge: workspaceSnapshot.dailyChallenge,
      subjects,
      limit: 3
    }),
    [mergedActivity, workspaceSnapshot, subjects]
  );

  const latestGpa = workspaceSnapshot.gpaHistory.length > 0
    ? workspaceSnapshot.gpaHistory[workspaceSnapshot.gpaHistory.length - 1]
    : null;

  const isSuggestionsOpen = !escapeDismissed && searchFocused;
  const activeSuggestionId =
    isSuggestionsOpen && activeSuggestionIdx >= 0 && suggestions[activeSuggestionIdx]
      ? `${suggestionsListId}-opt-${activeSuggestionIdx}`
      : undefined;

  const handleSelectSuggestion = (item) => {
    if (!item) return;
    setSearchFocused(false);
    setEscapeDismissed(true);
    setActiveSuggestionIdx(-1);
    if (item.paper) {
      onSelectPaper(item.paper);
    } else if (item.subject) {
      onSelectSubject(item.subject);
    } else if (item.actionId === 'open_auth') {
      onNavigate('auth');
    } else if (item.path) {
      onNavigate(item.path);
    } else {
      onNavigate('subjects');
    }
  };

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    if (activeSuggestionIdx >= 0 && suggestions[activeSuggestionIdx]) {
      handleSelectSuggestion(suggestions[activeSuggestionIdx]);
      return;
    }
    const query = heroQuery.trim();
    onNavigate(query ? `subjects?q=${encodeURIComponent(query)}` : 'subjects');
  };

  const handleHeroSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setEscapeDismissed(true);
      setSearchFocused(false);
      setActiveSuggestionIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown' && !isSuggestionsOpen) {
      e.preventDefault();
      setEscapeDismissed(false);
      setSearchFocused(true);
      setActiveSuggestionIdx(0);
      return;
    }
    if (!isSuggestionsOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveSuggestionIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveSuggestionIdx(suggestions.length - 1);
    }
  };

  const handleResumeItemClick = (item) => {
    if (item.kind === 'paper' && item.paper) {
      onSelectPaper(item.paper);
    } else if (item.kind === 'subject' && item.subject) {
      onSelectSubject(item.subject);
    } else if (item.path) {
      onNavigate(item.path);
    }
  };

  const firstName =
    user?.user_metadata?.full_name?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    null;

  return (
    <div className="home-page-wrapper">
      <section className="home-hero" aria-labelledby="home-hero-heading">
        <div className="home-hero-ambient" aria-hidden="true" />
        <div className="home-shell home-hero-inner">
          <h1 id="home-hero-heading" className="home-title">
            <span className="home-title-brand" translate="no">COMSATS</span> Past Papers &amp; Exam Prep
          </h1>

          <p className="home-subtitle">
            Search courses and past papers, drill timed or AI quizzes, and calculate your exact COMSATS GPA.
          </p>

          <div
            onFocusCapture={() => setSearchFocused(true)}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setSearchFocused(false);
                setActiveSuggestionIdx(-1);
              }
            }}
            className="home-search-wrap"
          >
            <form onSubmit={handleHeroSearchSubmit} role="search" aria-label="Search COMSATS courses and past papers">
              <div className="home-search-box">
                <AppIcon name="search" size={20} className="home-search-icon" />
                <input
                  type="search"
                  spellCheck={false}
                  autoComplete="off"
                  value={heroQuery}
                  onFocus={() => setEscapeDismissed(false)}
                  onChange={(e) => {
                    setHeroQuery(e.target.value);
                    setEscapeDismissed(false);
                    setActiveSuggestionIdx(-1);
                  }}
                  onKeyDown={handleHeroSearchKeyDown}
                  placeholder="Search CSC211, GPA..."
                  aria-label="Search by course code, paper title, or study tool"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isSuggestionsOpen}
                  aria-controls={isSuggestionsOpen ? suggestionsListId : undefined}
                  aria-activedescendant={activeSuggestionId}
                  className="home-search-input"
                />
                <button type="submit" className="home-search-submit">
                  Explore
                </button>
              </div>
            </form>

            {isSuggestionsOpen && (
              <div
                id={suggestionsListId}
                role="listbox"
                aria-label="Course suggestions"
                className="home-suggestions-panel"
              >
                {suggestions.length === 0 ? (
                  <div className="home-suggestions-empty">
                    {shouldLoadPapers ? 'Searching past papers…' : 'No matching results. Press Explore to search the paper library.'}
                  </div>
                ) : (
                  suggestions.map((item, idx) => (
                    <button
                      key={item.id}
                      id={`${suggestionsListId}-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={idx === activeSuggestionIdx}
                      tabIndex={-1}
                      onClick={() => handleSelectSuggestion(item)}
                      onMouseMove={() => setActiveSuggestionIdx(idx)}
                      className={`home-suggestion-btn${idx === activeSuggestionIdx ? ' is-active' : ''}`}
                    >
                      <span className="home-suggestion-main">
                        <AppIcon name={item.icon || 'menu_book'} size={17} className="home-suggestion-icon" />
                        {item.subjectCode && (
                          <strong translate="no" className="home-suggestion-code mono-code">
                            {item.subjectCode}
                          </strong>
                        )}
                        <span className="home-suggestion-label">
                          {item.subject?.name || (item.subjectCode && item.label.startsWith(item.subjectCode + ' — ')
                            ? item.label.slice(item.subjectCode.length + 3) : item.label)}
                        </span>
                      </span>
                      <span className="home-suggestion-meta tabular-nums">
                        {item.meta || item.group}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="home-hero-actions">
            <div className="home-quick-jumps" role="group" aria-label="Popular COMSATS courses">
              {QUICK_JUMP_CODES.map((code) => {
                const matched = subjects.find((s) => s.code === code) || { code, name: code };
                return (
                  <button
                    key={code}
                    type="button"
                    className="home-quick-jump-btn mono-code"
                    translate="no"
                    onClick={() => onSelectSubject(matched)}
                    aria-label={`Open ${code} ${matched.name} past papers`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            <div className="home-primary-ctas">
              <button
                type="button"
                className="home-cta-primary"
                onClick={() => onNavigate('subjects')}
              >
                <AppIcon name="auto_stories" size={18} />
                Browse Past Papers
              </button>
              <button
                type="button"
                className="home-cta-secondary"
                onClick={onOpenCommandPalette}
              >
                <AppIcon name="search" size={18} />
                <span>Quick Switcher</span>
                <kbd className="home-kbd mono-code">
                  {typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}
                </kbd>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="home-shell">
        <section className="home-bento-section" aria-label="Academic workspace">
          <div className="home-bento-grid">
            {/* 1. Past Paper Vault */}
            <article className="bento-card bento-card--vault">
              <div className="bento-vault-copy">
                <h2 className="bento-card-title">Past Paper Vault</h2>
                <p className="bento-card-desc">
                  Open COMSATS midterms, terminals, and practice sets indexed by course code, teacher, and semester.
                </p>
                <p className="bento-card-meta tabular-nums">
                  {isLiveCatalog
                    ? `${platformStats.paperCount} indexed papers across ${platformStats.courseCount} courses`
                    : `${platformStats.courseCount} courses indexed in catalog`}
                </p>
                <div className="bento-card-actions">
                  <button
                    type="button"
                    className="bento-btn-primary"
                    onClick={() => onNavigate('subjects')}
                  >
                    <AppIcon name="picture_as_pdf" size={18} />
                    Open Vault
                  </button>
                  <button
                    type="button"
                    className="bento-btn-secondary"
                    onClick={() => onNavigate('subjects?exam=Midterm')}
                  >
                    Midterms
                  </button>
                  <button
                    type="button"
                    className="bento-btn-secondary"
                    onClick={() => onNavigate('subjects?exam=Terminal')}
                  >
                    Terminals
                  </button>
                </div>
              </div>
              <div className="bento-vault-visual">
                <VaultIllustration />
              </div>
            </article>

            {/* 2. Continue Studying */}
            <article className="bento-card bento-card--resume" aria-label="Continue studying">
              <div className="bento-card-head">
                <div>
                  <h2 className="bento-card-title">Continue studying</h2>
                  <p className="bento-card-meta">
                    {firstName ? `Study workspace for ${firstName}` : 'Saved locally on this device'}
                  </p>
                </div>
                <button
                  type="button"
                  className="bento-link-btn"
                  onClick={() => onNavigate('dashboard')}
                >
                  Dashboard
                  <AppIcon name="arrow_forward" size={16} />
                </button>
              </div>

              {resumeItems.length > 0 ? (
                <div className="bento-resume-list">
                  {resumeItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="bento-resume-item"
                      onClick={() => handleResumeItemClick(item)}
                    >
                      <AppIcon name={item.icon || 'history'} size={20} className="bento-resume-icon" />
                      <span className="bento-resume-body">
                        <span className="bento-resume-title">
                          {item.code && (
                            <span className="bento-resume-code mono-code" translate="no">{item.code}</span>
                          )}
                          <span>{item.title}</span>
                        </span>
                        <span className="bento-resume-meta">{item.meta}</span>
                      </span>
                      <AppIcon name="chevron_right" size={18} className="bento-resume-arrow" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bento-resume-empty">
                  <ResumeEmptyIllustration />
                  <p className="bento-card-desc">
                    Your recently viewed papers, quiz attempts, and saved GPA terms on this device will appear here.
                  </p>
                  <div className="bento-card-actions">
                    <button
                      type="button"
                      className="bento-btn-secondary"
                      onClick={() => onNavigate('dashboard')}
                    >
                      Open Dashboard
                    </button>
                    <button
                      type="button"
                      className="bento-btn-secondary"
                      onClick={() => onNavigate('study-hub?tab=daily')}
                    >
                      Daily Challenge
                    </button>
                  </div>
                </div>
              )}
            </article>

            {/* 3. Smart Quiz Arena */}
            <article className="bento-card bento-card--quiz">
              <div className="bento-card-top-split">
                <div>
                  <h2 className="bento-card-title">Smart Quiz Arena</h2>
                  <p className="bento-card-desc">
                    Switch between exam-timed COMSATS MCQs with question flagging and custom AI-generated topic drills.
                  </p>
                </div>
                <QuizIllustration />
              </div>
              <div className="bento-card-actions">
                <button
                  type="button"
                  className="bento-btn-primary"
                  onClick={() => onNavigate('quiz')}
                >
                  <AppIcon name="timer" size={18} />
                  Practice Quiz
                </button>
                <button
                  type="button"
                  className="bento-btn-secondary"
                  onClick={() => onNavigate('ai-quiz-generator')}
                >
                  <AppIcon name="auto_awesome" size={18} />
                  AI Quiz Generator
                </button>
              </div>
            </article>

            {/* 4. COMSATS GPA Calculator */}
            <article className="bento-card bento-card--gpa">
              <div className="bento-card-top-split">
                <div>
                  <h2 className="bento-card-title">COMSATS GPA Calculator</h2>
                  <p className="bento-card-desc">
                    Compute exact SGPA, cumulative CGPA with repeat-course replacement, sessional marks, and target grades.
                  </p>
                  <p className="bento-card-meta tabular-nums">
                    {latestGpa
                      ? `Latest saved: ${latestGpa.label} · ${Number(latestGpa.sgpa).toFixed(2)} SGPA`
                      : 'COMSATS 4.00 scale · A 4.00 · A- 3.66 · B+ 3.33'}
                  </p>
                </div>
                <GpaIllustration />
              </div>
              <div className="bento-card-actions">
                <button
                  type="button"
                  className="bento-btn-primary"
                  onClick={() => onNavigate('gpa')}
                >
                  <AppIcon name="calculate" size={18} />
                  Open GPA Calculator
                </button>
              </div>
            </article>
          </div>
        </section>

        {/* Academic Statistics */}
        <section className="home-stats-section" aria-label="Catalog summary">
          <div className="home-stats-grid">
            {statsModel.items.map((item) => (
              <StatItem key={item.id} num={item.num} label={item.label} suffix={item.suffix} />
            ))}
          </div>
          <p className="home-stats-note">{statsModel.sourceNote}</p>
        </section>

        {/* Department & Term Discovery */}
        <section className="home-discovery-section" aria-labelledby="home-discovery-heading">
          <div className="home-section-head">
            <div>
              <h2 id="home-discovery-heading" className="home-section-title">
                Browse by department &amp; term
              </h2>
              <p className="home-section-subtitle">
                Jump directly to courses in your department or filter past papers by exam session.
              </p>
            </div>
            <button
              type="button"
              className="bento-link-btn"
              onClick={() => onNavigate('subjects')}
            >
              All courses
              <AppIcon name="arrow_forward" size={16} />
            </button>
          </div>

          <div className="home-dept-grid">
            {departmentSummaries.map((dept) => (
              <button
                key={dept.department}
                type="button"
                className="home-dept-card"
                onClick={() => onNavigate(`subjects?dept=${encodeURIComponent(dept.department)}`)}
              >
                <div className="home-dept-top">
                  <span className="home-dept-name">{dept.department}</span>
                  <span className="home-dept-count tabular-nums">
                    {dept.courseCount} {dept.courseCount === 1 ? 'course' : 'courses'}
                  </span>
                </div>
                <div className="home-dept-codes mono-code" translate="no">
                  {dept.sampleCodes.join(' · ')}
                </div>
              </button>
            ))}
          </div>

          <div className="home-term-row" role="group" aria-label="Filter papers by exam type or semester">
            {DISCOVERY_FILTERS.map((filter) => (
              <button
                key={filter.path}
                type="button"
                className="home-term-btn"
                onClick={() => onNavigate(filter.path)}
              >
                <AppIcon name={filter.icon} size={16} />
                <span>{filter.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Study Resources & Contribution */}
        <section className="home-resources-section" aria-label="Study resources and student support">
          <div className="home-resources-grid">
            <div className="home-resource-panel">
              <h2 className="home-section-title">Study Hub &amp; Cheat Sheets</h2>
              <p className="home-section-subtitle">
                Keep daily streaks, review spaced-repetition flashcards, or open concise formula sheets before class.
              </p>
              <div className="home-resource-links">
                {STUDY_RESOURCE_LINKS.map((link) => (
                  <button key={link.path} type="button" className="home-resource-link" onClick={() => onNavigate(link.path)}>
                    <AppIcon name={link.icon} size={18} />
                    <span>{link.label}</span>
                    <AppIcon name="chevron_right" size={16} />
                  </button>
                ))}
              </div>
              <div className="home-sheet-row" role="group" aria-label="Course cheat sheets">
                {CHEAT_SHEETS.map((sheet) => (
                  <button
                    key={sheet.code}
                    type="button"
                    className="home-sheet-btn"
                    onClick={() => onNavigate(`study-hub?tab=cheatsheets&code=${encodeURIComponent(sheet.code)}`)}
                  >
                    <span className="mono-code" translate="no">{sheet.code}</span>
                    <span>Cheat sheet</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="home-resource-panel">
              <h2 className="home-section-title">Contribute &amp; Support</h2>
              <p className="home-section-subtitle">
                Share a missing midterm or terminal paper, track your local progress, or reach the student team.
              </p>
              <div className="home-resource-links">
                {SUPPORT_RESOURCE_LINKS.map((link) => (
                  <button key={link.path} type="button" className="home-resource-link" onClick={() => onNavigate(link.path)}>
                    <AppIcon name={link.icon} size={18} />
                    <span>{link.label}</span>
                    <AppIcon name="chevron_right" size={16} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Deferred Interactive Remotion Study Loop Preview */}
        <div ref={showcaseHostRef} className="home-showcase-host">
          {loadShowcase ? (
            <Suspense
              fallback={(
                <section aria-label="Interactive COMSATSPrepHub workflow preview" className="exam-loop-section">
                  <div className="exam-loop-stage exam-loop-stage--placeholder">
                    <span className="exam-loop-loading-label">Loading workflow preview...</span>
                  </div>
                </section>
              )}
            >
              <ExamLoopPlayer isDark={isDark} stats={platformStats} />
            </Suspense>
          ) : (
            <section
              aria-label="Interactive COMSATSPrepHub workflow preview"
              className="exam-loop-section exam-loop-section--deferred"
            >
              <div className="exam-loop-head">
                <div>
                  <h2 className="exam-loop-title">See the study workflow in motion</h2>
                  <p className="exam-loop-subtitle">
                    From finding your course code to checking proofs and projecting your semester GPA.
                  </p>
                </div>
                <button
                  type="button"
                  className="exam-loop-load-btn"
                  onClick={() => setLoadShowcase(true)}
                >
                  <AppIcon name="play_arrow" size={18} />
                  <span>Load workflow preview</span>
                </button>
              </div>

              <div className="exam-loop-stage exam-loop-stage--placeholder">
                <div className="exam-loop-poster">
                  {WORKFLOW_HIGHLIGHTS.map((step) => (
                    <div key={step.title} className="exam-loop-poster-card">
                      <AppIcon name={step.icon} size={20} className="exam-loop-poster-icon" />
                      <div>
                        <div className="exam-loop-poster-title">{step.title}</div>
                        <p className="exam-loop-poster-desc">{step.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
