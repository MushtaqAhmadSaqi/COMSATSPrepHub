import React, { useEffect, useState, useMemo } from 'react';
import { isSupabaseConfigured, supabase } from '../../services/supabase';
import {
  getStudyStats,
  getRecentActivity,
  getBookmarkedPapers,
  getWeakTopicsSummary,
  getQuizHistory,
  getExamCountdowns,
  saveExamCountdowns,
  mapRemoteActivity,
  mergeRemoteActivity
} from '../../utils/studyTracker';
import AppIcon from '../../components/ui/AppIcon';
import './Dashboard.css';

const DEFAULT_ROUTES = {
  papers: 'subjects',
  quiz: 'ai-quiz-generator',
  practiceQuiz: 'quiz',
  gpa: 'gpa',
  studyHub: 'study-hub',
  account: 'account'
};

const readExams = () => getExamCountdowns().filter(exam =>
  exam?.course && /^\d{4}-\d{2}-\d{2}$/.test(exam.date) &&
  !String(exam.id || '').startsWith('exam-default-')
);

function dateOrdinal(date) {
  return Date.parse(date + 'T00:00:00Z') / 86400000;
}

function daysUntil(date) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  return dateOrdinal(date) - today;
}

function Icon({ name, className = '' }) {
  return <AppIcon name={name} className={className} size={20} />;
}

export default function Dashboard({
  user = null,
  onNavigate = () => {},
  onOpenAuth,
  onSelectPaper,
  onStartTargetedDrill,
  routes = DEFAULT_ROUTES,
  stats = null,
  activity = []
}) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [exams, setExams] = useState(readExams);
  const [newExamCourse, setNewExamCourse] = useState('');
  const [newExamDate, setNewExamDate] = useState('');
  const [liveActivity, setLiveActivity] = useState(() => (
    activity.length > 0 ? activity : getRecentActivity()
  ));
  const [dataVersion, setDataVersion] = useState(0);
  const [activitySync, setActivitySync] = useState(null);
  const userId = user?.id;
  const syncStatus = activitySync?.owner === userId ? activitySync?.status : undefined;

  const fullName = user?.user_metadata?.full_name?.trim();
  const displayName =
    fullName?.split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'Student';

  const localStats = useMemo(() => stats || getStudyStats(), [stats, dataVersion]);
  const bookmarkedPapers = useMemo(() => getBookmarkedPapers(), [dataVersion]);
  const weakTopics = useMemo(() => getWeakTopicsSummary(), [dataVersion]);
  const quizHistory = useMemo(() => getQuizHistory(6), [dataVersion]);

  const destinations = { ...DEFAULT_ROUTES, ...routes };

  useEffect(() => {
    const handleLocalActivity = (event) => {
      if (event.detail) {
        setLiveActivity((current) => [
          { ...event.detail, time: new Date(event.detail.timestamp).toLocaleDateString() },
          ...current.filter((item) => item.id !== event.detail.id)
        ].slice(0, 12));
        setDataVersion((version) => version + 1);
      }
    };

    window.addEventListener('pph:study-activity', handleLocalActivity);
    return () => window.removeEventListener('pph:study-activity', handleLocalActivity);
  }, []);

  useEffect(() => {
    const handleOwnerChange = () => {
      setLiveActivity(getRecentActivity());
      setExams(readExams());
      setNewExamCourse('');
      setNewExamDate('');
      setActivitySync(null);
      setDataVersion((version) => version + 1);
    };

    window.addEventListener('pph:workspace-owner-changed', handleOwnerChange);
    return () => window.removeEventListener('pph:workspace-owner-changed', handleOwnerChange);
  }, []);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return undefined;

    let channel;
    let cancelled = false;

    setActivitySync({ owner: userId, status: 'loading' });
    async function loadActivity() {
      try {
        const { data, error } = await supabase
          .from('user_activity')
          .select('id, client_id, type, title, description, metadata, created_at')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(12);
        if (cancelled) return;
        if (error) throw error;

        mergeRemoteActivity((data || []).map(mapRemoteActivity));
        setLiveActivity(getRecentActivity(12));
        setDataVersion((version) => version + 1);
        setActivitySync({ owner: userId, status: 'ready' });
      } catch {
        if (!cancelled) setActivitySync({ owner: userId, status: 'unavailable' });
      }
    }

    loadActivity();

    if (typeof supabase.channel === 'function') {
      channel = supabase
        .channel(`dashboard-activity-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'user_activity',
            filter: `user_id=eq.${user.id}`
          },
          (payload) => {
            if (cancelled) return;
            const item = mapRemoteActivity(payload.new);
            mergeRemoteActivity([item]);
            setLiveActivity((current) => [
              item,
              ...current.filter((existing) => existing.id !== item.id)
            ].slice(0, 12));
            setDataVersion((version) => version + 1);
          }
        )
        .subscribe();
    }

    return () => {
      cancelled = true;
      if (channel && typeof supabase.removeChannel === 'function') {
        supabase.removeChannel(channel);
      }
    };
  }, [user?.id]);

  const metrics = [
    {
      label: 'Quizzes completed',
      value: String(localStats.quizzesAttempted ?? 0),
      description: 'Recorded quiz attempts',
      icon: 'quiz'
    },
    {
      label: 'Average accuracy',
      value: Number.isFinite(localStats.averageAccuracy) && localStats.quizzesAttempted > 0
          ? `${localStats.averageAccuracy}%`
          : '—',
      description: 'Across your completed quizzes',
      icon: 'track_changes'
    },
    {
      label: 'Bookmarked papers',
      value: String(bookmarkedPapers.length),
      description: 'Your revision collection',
      icon: 'bookmark'
    },
    {
      label: 'Study streak',
      value: `${localStats.streakDays || 0} ${localStats.streakDays === 1 ? 'day' : 'days'}`,
      description: `Level ${localStats.level || 1} · ${localStats.levelTitle || 'Focused Scholar'} (${localStats.xp || 0} XP)`,
      icon: 'local_fire_department'
    }
  ];

  const recentActivity = liveActivity;

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);
    setSignOutError('');

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      onNavigate('home');
    } catch {
      setSignOutError('Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  function handleAddExam(e) {
    e.preventDefault();
    if (!newExamCourse.trim() || !newExamDate || exams.length >= 15) return;
    const updated = saveExamCountdowns([
      ...exams,
      {
        id: `exam-${Date.now()}`,
        course: newExamCourse.trim().slice(0, 60),
        examType: 'Exam',
        date: newExamDate
      }
    ]);
    setExams(updated);
    setNewExamCourse('');
    setNewExamDate('');
  }

  function handleRemoveExam(id) {
    const updated = saveExamCountdowns(exams.filter((item) => item.id !== id));
    setExams(updated);
  }

  const sortedExams = [...exams].sort((a, b) => {
    const daysA = daysUntil(a.date);
    const daysB = daysUntil(b.date);
    return Number(daysA < 0) - Number(daysB < 0) || (daysA < 0 ? daysB - daysA : daysA - daysB);
  });

  const openPaper = paper => {
    if (onSelectPaper) onSelectPaper(paper);
    else onNavigate(paper.subjectCode ? `subject-papers?code=${encodeURIComponent(paper.subjectCode)}` : destinations.papers);
  };

  return (
    <div className="study-dashboard">
      <header className="study-dashboard__header">
        <div>
          <h1>{user ? `${displayName}’s study dashboard` : 'Study dashboard'}</h1>
          <p className="study-dashboard__intro">
            {user ? 'Account activity and resources saved in this browser.' : 'Guest workspace · Your progress and saved resources stay in this browser.'}
          </p>
        </div>

        <div className="study-dashboard__header-actions">
          <button
            type="button"
            className="study-dashboard__signout"
            onClick={() => onNavigate(destinations.account)}
          >
            <Icon name="manage_accounts" />
            Profile &amp; Settings
          </button>

          {user ? (
            <button
              type="button"
              className="study-dashboard__signout"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <Icon name="logout" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          ) : (
            <button
              type="button"
              className="study-dashboard__primary study-dashboard__primary--flush"
              onClick={() => {
                if (typeof onOpenAuth === 'function') onOpenAuth();
                else onNavigate('auth');
              }}
            >
              <Icon name="login" />
              Sign in to sync
            </button>
          )}
        </div>
      </header>

      {signOutError && (
        <p className="study-dashboard__error" role="alert">
          {signOutError}
        </p>
      )}

      <section
        className="study-dashboard__metrics study-dashboard__metrics--cards"
        aria-label="Study overview"
      >
        {metrics.map((metric) => (
          <article
            className="study-dashboard__metric"
            key={metric.label}
          >
            <div className="study-dashboard__metric-top">
              <span>{metric.label}</span>
              <Icon name={metric.icon} />
            </div>

            <strong className="study-dashboard__metric-value tabular-nums">
              {metric.value}
            </strong>

            <p>{metric.description}</p>
          </article>
        ))}
      </section>

      {/* Earned Badges Strip */}
      {localStats.badges && localStats.badges.length > 0 && (
        <section
          aria-label="Earned study badges"
          className="study-dashboard__badges"
        >
          {localStats.badges.map((b) => (
            <span
              key={b.id}
              className="study-dashboard__badge"
            >
              <Icon name={b.icon} />
              {b.label}
            </span>
          ))}
        </section>
      )}

      <div className="study-dashboard__layout">
        <div className="study-dashboard__main">
          <section className="study-dashboard__feature">
            <div className="study-dashboard__feature-top">
              <h2>Continue studying</h2>
              <Icon name="library_books" />
            </div>

            <p>
              Open a past paper or pick up a review session in Study Hub.
            </p>

            <div className="study-dashboard__feature-actions">
              <button
                type="button"
                className="study-dashboard__primary"
                onClick={() => onNavigate(destinations.papers)}
              >
                Browse past papers
                <Icon name="arrow_forward" />
              </button>

              <button
                type="button"
                className="study-dashboard__signout study-dashboard__signout--aligned"
                onClick={() => onNavigate(destinations.studyHub)}
              >
                <Icon name="local_fire_department" />
                Daily Challenge &amp; Flashcards
              </button>
            </div>
          </section>

          {/* Quiz History Chart & Weak Topics */}
          <section
            className="study-dashboard__activity study-dashboard__activity--spaced"
            aria-label="Quiz accuracy history and weak topics"
          >
            <div className="study-dashboard__section-heading">
              <div>
                <h2>Quiz History &amp; Weak-Topic Detection</h2>
              </div>
            </div>

            {quizHistory.length > 0 ? (
              <div className="study-dashboard__chart-wrap">
                <div className="study-dashboard__chart-grid">
                  {quizHistory.slice().reverse().map((q) => (
                    <div
                      key={q.id}
                      className="study-dashboard__chart-col"
                    >
                      <span className="study-dashboard__chart-pct tabular-nums">
                        {q.accuracy}%
                      </span>
                      <div
                        className={`study-dashboard__chart-bar${q.accuracy >= 70 ? ' study-dashboard__chart-bar--high' : ''}`}
                        style={{ '--bar-h': `${q.accuracy}%` }}
                        title={`${q.title}: ${q.accuracy}% (${q.dateLabel})`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="study-dashboard__chart-hint">
                Complete a quiz to see its score here.
              </p>
            )}

            {weakTopics.length > 0 ? (
              <div>
                <p className="study-dashboard__weak-label">
                  Courses below 75% average in your quiz history
                </p>
                <div className="study-dashboard__weak-list">
                  {weakTopics.map((wt) => (
                    <div
                      key={wt.subject}
                      className="study-dashboard__weak-item"
                    >
                      <div>
                        <strong className="study-dashboard__weak-title">{wt.subject}</strong>
                        <span className="study-dashboard__weak-meta tabular-nums">
                          Avg accuracy: {wt.averageAccuracy}% across {wt.attempts} {wt.attempts === 1 ? 'attempt' : 'attempts'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="study-dashboard__signout"
                        onClick={() => {
                          if (typeof onStartTargetedDrill === 'function') {
                            onStartTargetedDrill({
                              topic: wt.subject,
                              subjectCode: wt.subjectCode || '',
                              difficulty: 'Medium',
                              numQuestions: 5
                            });
                          } else {
                            onNavigate('ai-quiz-generator');
                          }
                        }}
                      >
                        <Icon name="bolt" />
                        Practice Drill
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="study-dashboard__weak-empty">
                <Icon name="check_circle" />
                <span>Targeted practice suggestions appear here when a course average is below 75%.</span>
              </p>
            )}
          </section>

          {/* Bookmarked Papers */}
          <section
            className="study-dashboard__activity study-dashboard__activity--spaced"
            aria-label="Bookmarked past papers"
          >
            <div className="study-dashboard__section-heading">
              <div>
                <h2>Bookmarked Papers ({bookmarkedPapers.length})</h2>
              </div>
            </div>
            {bookmarkedPapers.length > 0 ? (
              <ul className="study-dashboard__activity-list">
                {bookmarkedPapers.slice(0, 5).map((bp) => (
                  <li key={bp.id}>
                    <div className="study-dashboard__activity-icon">
                      <Icon name="bookmark" />
                    </div>
                    <div className="study-dashboard__activity-copy">
                      <h3>{bp.title}</h3>
                      <p>
                        <span className="mono-code" translate="no">{bp.subjectCode}</span>
                        {' · '}
                        {bp.term} {bp.year}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="study-dashboard__signout"
                      onClick={() => openPaper(bp)}
                      aria-label={`Open ${bp.title}`}
                    >
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="study-dashboard__empty">
                <Icon name="bookmark_add" />
                <h3>No bookmarked papers yet</h3>
                <p>
                  Open any COMSATS past paper and tap Bookmark to keep it handy here for exam night.
                </p>
                <button
                  type="button"
                  className="study-dashboard__signout study-dashboard__empty-action"
                  onClick={() => onNavigate(destinations.papers)}
                >
                  Browse Past Papers
                </button>
              </div>
            )}
          </section>

          <section
            className="study-dashboard__activity"
            aria-labelledby="study-activity-title"
          >
            <div className="study-dashboard__section-heading">
              <div>
                <h2 id="study-activity-title">Recent activity</h2>
              </div>

              <span className="study-dashboard__live-label" role="status">
                {syncStatus === 'loading' ? 'Checking account activity…' :
                  syncStatus === 'ready' ? 'Account and device activity' :
                  syncStatus === 'unavailable' ? 'Sync unavailable · device activity' : 'Device activity'}
              </span>
            </div>

            {recentActivity.length > 0 ? (
              <ul className="study-dashboard__activity-list">
                {recentActivity.map((item) => (
                  <li key={item.id}>
                    <div className="study-dashboard__activity-icon">
                      <Icon name={item.icon || 'description'} />
                    </div>

                    <div className="study-dashboard__activity-copy">
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </div>

                    {item.type === 'paper' && item.paperId && (
                      <button type="button" className="study-dashboard__signout"
                        aria-label={`Reopen ${item.title}`}
                        onClick={() => openPaper({
                          id: item.paperId, title: item.title, subjectCode: item.subjectCode,
                          subjectName: item.subjectName, term: item.term, year: item.year
                        })}
                      >Open</button>
                    )}

                    <span className="study-dashboard__activity-time">
                      {item.time}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="study-dashboard__empty">
                <Icon name="history" />
                <h3>Your study history starts here</h3>
                <p>
                  Open a paper or complete a quiz to start your activity history.
                </p>
              </div>
            )}
          </section>
        </div>

        <aside className="study-dashboard__sidebar">
          <section className="study-dashboard__tools">
            <h2>A good next step</h2>

            <button
              type="button"
              className="study-dashboard__tool"
              onClick={() => onNavigate(destinations.studyHub)}
            >
              <span className="study-dashboard__tool-icon">
                <Icon name="psychology" />
              </span>
              <span className="study-dashboard__tool-copy">
                <strong>Study Hub &amp; Daily Challenge</strong>
                <span>Daily challenge, flashcards and course cheat sheets.</span>
              </span>
              <Icon name="arrow_forward" />
            </button>

            <button
              type="button"
              className="study-dashboard__tool"
              onClick={() => onNavigate(destinations.quiz)}
            >
              <span className="study-dashboard__tool-icon">
                <Icon name="auto_awesome" />
              </span>
              <span className="study-dashboard__tool-copy">
                <strong>AI Quiz Generator</strong>
                <span>Create a custom quiz around any topic.</span>
              </span>
              <Icon name="arrow_forward" />
            </button>

            <button
              type="button"
              className="study-dashboard__tool"
              onClick={() => onNavigate(destinations.practiceQuiz)}
            >
              <span className="study-dashboard__tool-icon">
                <Icon name="quiz" />
              </span>
              <span className="study-dashboard__tool-copy">
                <strong>Course Practice Quiz</strong>
                <span>Revise COMSATS subjects with MCQs.</span>
              </span>
              <Icon name="arrow_forward" />
            </button>

            <button
              type="button"
              className="study-dashboard__tool"
              onClick={() => onNavigate(destinations.gpa)}
            >
              <span className="study-dashboard__tool-icon">
                <Icon name="calculate" />
              </span>
              <span className="study-dashboard__tool-copy">
                <strong>Plan your semester</strong>
                <span>Work out your SGPA, CGPA, and target grades.</span>
              </span>
              <Icon name="arrow_forward" />
            </button>
          </section>

          {/* Exam Countdown & Reminders Widget */}
          <section className="study-dashboard__tools" aria-label="Exam countdown reminders">
            <h2>Exam planner</h2>

            <div className="study-dashboard__exam-list">
              {sortedExams.length === 0 && <p className="study-dashboard__chart-hint">Add a course and date to start a countdown on this device.</p>}
              {sortedExams.map((ex) => {
                const days = daysUntil(ex.date);
                const isPassed = days !== null && days < 0;
                return (
                  <div
                    key={ex.id}
                    className={`study-dashboard__exam-item${isPassed ? ' study-dashboard__exam-item--passed' : ''}`}
                  >
                    <div className="study-dashboard__exam-info">
                      <strong className="study-dashboard__exam-course">{ex.course}</strong>
                      <span className="study-dashboard__exam-date">
                        {ex.date}
                      </span>
                    </div>
                    <div className="study-dashboard__exam-actions">
                      <span className="study-dashboard__exam-pill tabular-nums">
                        {!Number.isFinite(days) ? '—' : isPassed ? 'Passed' : days === 0 ? 'Today' : `${days}d left`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExam(ex.id)}
                        aria-label={`Remove ${ex.course} exam reminder`}
                        className="study-dashboard__exam-remove"
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddExam} className="study-dashboard__exam-form">
              <input
                type="text"
                placeholder="Course (e.g. CSC311 Final)"
                value={newExamCourse}
                onChange={(e) => setNewExamCourse(e.target.value)}
                aria-label="Exam course title"
                required
                maxLength={60}
                className="study-dashboard__exam-input"
              />
              <div className="study-dashboard__exam-row">
                <input
                  type="date"
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                  aria-label="Exam date"
                  required
                  className="study-dashboard__exam-date-input"
                />
                <button
                  type="submit"
                  disabled={exams.length >= 15}
                  className="study-dashboard__signout study-dashboard__exam-add"
                >
                  Add
                </button>
              </div>
              {exams.length >= 15 && <p role="status">Remove an exam before adding another. The planner holds 15 exams.</p>}
            </form>
          </section>

        </aside>
      </div>

    </div>
  );
}
