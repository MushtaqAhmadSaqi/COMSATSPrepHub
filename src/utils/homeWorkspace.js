import { DEFAULT_SUBJECTS, DEPARTMENTS } from '../constants/subjects.js';
import { computePlatformStats } from '../constants/platformStats.js';
import { getCommandPaletteResults } from './fuzzySearch.js';

const PREFERRED_SEARCH_GROUPS = new Set(['Subjects', 'Papers', 'Quizzes', 'Resources']);

/**
 * Derive unified search suggestions for the Home hero combobox using the
 * shared CommandPalette index and ranking logic.
 */
export function buildHomeSearchSuggestions({
  query = '',
  index,
  subjects = DEFAULT_SUBJECTS,
  recentCourses = []
} = {}) {
  const subjectList = Array.isArray(subjects) && subjects.length > 0 ? subjects : DEFAULT_SUBJECTS;
  const trimmed = String(query || '').trim();

  if (!trimmed) {
    const seen = new Set();
    const items = [];

    for (const entry of Array.isArray(recentCourses) ? recentCourses : []) {
      const code = String(entry?.code || '').toUpperCase();
      if (!code || seen.has(code)) continue;
      const matched = subjectList.find((s) => String(s.code).toUpperCase() === code) || {
        code,
        name: entry.name || code,
        department: entry.department || 'COMSATS',
        papers: 0
      };
      seen.add(code);
      items.push({
        id: `home-recent-${code}`,
        group: 'Recent',
        label: `${matched.code} · ${matched.name}`,
        meta: matched.papers ? `${matched.papers} papers · Recent` : `${matched.department || 'COMSATS'} · Recent`,
        subjectCode: matched.code,
        subject: matched,
        path: 'subject-papers',
        isRecent: true
      });
      if (items.length >= 6) return items;
    }

    for (const subj of subjectList) {
      const code = String(subj?.code || '').toUpperCase();
      if (!code || seen.has(code)) continue;
      seen.add(code);
      items.push({
        id: `home-subj-${code}`,
        group: 'Subjects',
        label: `${subj.code} · ${subj.name}`,
        meta: subj.papers ? `${subj.papers} papers` : subj.department || 'COMSATS',
        subjectCode: subj.code,
        subject: subj,
        path: 'subject-papers',
        isRecent: false
      });
      if (items.length >= 6) break;
    }

    return items;
  }

  const ranked = getCommandPaletteResults(trimmed, { index, subjects: subjectList });
  const preferred = ranked.filter((item) => PREFERRED_SEARCH_GROUPS.has(item.group));
  const secondary = ranked.filter((item) => !PREFERRED_SEARCH_GROUPS.has(item.group));
  return [...preferred, ...secondary].slice(0, 8);
}

/**
 * Derive genuine, resumable study items from existing persisted workspace
 * state. Never fabricates sample papers, quizzes, or streaks when empty.
 */
export function buildContinueStudyingItems({
  recentActivity = [],
  bookmarkedPapers = [],
  revisionDeckIds = [],
  gpaHistory = [],
  recentCourses = [],
  dailyChallenge = null,
  subjects = DEFAULT_SUBJECTS,
  limit = 3
} = {}) {
  const subjectList = Array.isArray(subjects) && subjects.length > 0 ? subjects : DEFAULT_SUBJECTS;
  const items = [];
  const seenPaperIds = new Set();
  const seenSubjectCodes = new Set();
  const seenRoutes = new Set();
  let hasDailyItem = false;

  const pushItem = (entry) => {
    if (items.length >= limit) return;
    items.push(entry);
  };

  for (const act of Array.isArray(recentActivity) ? recentActivity : []) {
    if (items.length >= limit) break;
    if (!act || !act.type) continue;

    if (act.type === 'paper') {
      const paperId = act.paperId || act.id;
      if (paperId && seenPaperIds.has(paperId)) continue;
      if (paperId) seenPaperIds.add(paperId);
      if (act.subjectCode) seenSubjectCodes.add(String(act.subjectCode).toUpperCase());
      pushItem({
        id: `resume-paper-${paperId || items.length}`,
        kind: 'paper',
        icon: 'description',
        code: act.subjectCode || '',
        title: act.title || 'Past paper',
        meta: [act.term, act.time].filter(Boolean).join(' · ') || 'Recently viewed',
        paper: {
          id: paperId,
          title: act.title || 'Past paper',
          subjectCode: act.subjectCode || '',
          subjectName: act.subjectName || '',
          term: act.term || 'Exam',
          year: act.year || '',
          isSample: String(paperId || '').startsWith('fallback-')
        }
      });
    } else if (act.type === 'quiz') {
      const code = String(act.subjectCode || '').toUpperCase();
      if (code === 'DAILY') {
        if (hasDailyItem) continue;
        hasDailyItem = true;
        pushItem({
          id: `resume-daily-${act.id || items.length}`,
          kind: 'route',
          path: 'study-hub?tab=daily',
          icon: 'local_fire_department',
          code: '',
          title: act.title || 'Daily Challenge',
          meta: [act.description, act.time].filter(Boolean).join(' · ') || 'Completed challenge'
        });
      } else {
        const route = code ? `quiz?code=${encodeURIComponent(code)}` : 'quiz';
        if (seenRoutes.has(route)) continue;
        seenRoutes.add(route);
        if (code) seenSubjectCodes.add(code);
        pushItem({
          id: `resume-quiz-${act.id || items.length}`,
          kind: 'route',
          path: route,
          icon: 'quiz',
          code,
          title: act.title || 'Practice Quiz',
          meta: [act.description, act.time].filter(Boolean).join(' · ') || 'Practice quiz'
        });
      }
    } else if (act.type === 'ai_generation') {
      const route = 'ai-quiz-generator';
      if (seenRoutes.has(route)) continue;
      seenRoutes.add(route);
      if (act.subjectCode) seenSubjectCodes.add(String(act.subjectCode).toUpperCase());
      pushItem({
        id: `resume-ai-${act.id || items.length}`,
        kind: 'route',
        path: route,
        icon: 'auto_awesome',
        code: act.subjectCode || '',
        title: act.title || 'AI Quiz Generator',
        meta: [act.description, act.time].filter(Boolean).join(' · ') || 'AI quiz session'
      });
    }
  }

  for (const bm of Array.isArray(bookmarkedPapers) ? bookmarkedPapers : []) {
    if (items.length >= limit) break;
    if (!bm?.id || seenPaperIds.has(bm.id)) continue;
    seenPaperIds.add(bm.id);
    if (bm.subjectCode) seenSubjectCodes.add(String(bm.subjectCode).toUpperCase());
    pushItem({
      id: `resume-bm-${bm.id}`,
      kind: 'paper',
      icon: 'bookmark',
      code: bm.subjectCode || '',
      title: bm.title || 'Bookmarked paper',
      meta: [bm.term, 'Bookmarked'].filter(Boolean).join(' · '),
      paper: {
        ...bm,
        isSample: String(bm.id || '').startsWith('fallback-')
      }
    });
  }

  if (items.length < limit && Array.isArray(revisionDeckIds) && revisionDeckIds.length > 0) {
    pushItem({
      id: 'resume-revision',
      kind: 'route',
      path: 'study-hub?tab=revision',
      icon: 'star',
      code: '',
      title: 'Revision Deck',
      meta: `${revisionDeckIds.length} starred ${revisionDeckIds.length === 1 ? 'card' : 'cards'} saved`
    });
  }

  if (items.length < limit && Array.isArray(gpaHistory) && gpaHistory.length > 0) {
    const latest = gpaHistory[gpaHistory.length - 1];
    if (latest && latest.sgpa !== undefined) {
      pushItem({
        id: 'resume-gpa',
        kind: 'route',
        path: 'gpa',
        icon: 'calculate',
        code: '',
        title: `GPA · ${latest.label || 'Saved semester'}`,
        meta: `${Number(latest.sgpa).toFixed(2)} SGPA · ${latest.credits || 0} credits`
      });
    }
  }

  if (items.length < limit && dailyChallenge?.completedToday && !hasDailyItem) {
    hasDailyItem = true;
    pushItem({
      id: 'resume-daily-today',
      kind: 'route',
      path: 'study-hub?tab=daily',
      icon: 'local_fire_department',
      code: '',
      title: 'Daily Challenge',
      meta: dailyChallenge.todayScore ? `${dailyChallenge.todayScore} today` : 'Completed today'
    });
  }

  for (const entry of Array.isArray(recentCourses) ? recentCourses : []) {
    if (items.length >= limit) break;
    const code = String(entry?.code || '').toUpperCase();
    if (!code || seenSubjectCodes.has(code)) continue;
    seenSubjectCodes.add(code);
    const matched = subjectList.find((s) => String(s.code).toUpperCase() === code) || {
      code,
      name: entry.name || code,
      department: entry.department || 'COMSATS'
    };
    pushItem({
      id: `resume-course-${code}`,
      kind: 'subject',
      icon: 'menu_book',
      code,
      title: matched.name || code,
      meta: `${matched.department || 'COMSATS'} · Past papers`,
      subject: matched
    });
  }

  return items;
}

/**
 * Derive factual academic statistics distinguishing live Supabase totals
 * from the built-in catalog preview.
 */
export function buildHomeStatistics({
  subjects = DEFAULT_SUBJECTS,
  isLiveCatalog = false,
  cheatSheetCount = 4
} = {}) {
  const stats = computePlatformStats(subjects);

  if (isLiveCatalog) {
    return {
      isLiveCatalog: true,
      items: [
        { id: 'papers', num: stats.paperCount, label: 'Past papers', suffix: '' },
        { id: 'courses', num: stats.courseCount, label: 'Supported courses', suffix: '' },
        { id: 'departments', num: stats.departmentCount, label: 'Academic departments', suffix: '' }
      ],
      sourceNote: 'Live counts from the COMSATSPrepHub catalog.'
    };
  }

  return {
    isLiveCatalog: false,
    items: [
      { id: 'courses', num: stats.courseCount, label: 'Catalog courses', suffix: '' },
      { id: 'departments', num: stats.departmentCount, label: 'Academic departments', suffix: '' },
      { id: 'sheets', num: Number(cheatSheetCount) || 0, label: 'Course cheat sheets', suffix: '' }
    ],
    sourceNote: 'Built-in catalog preview. Live past-paper counts appear when connected.'
  };
}

/**
 * Group courses by academic department in canonical order.
 */
export function buildDepartmentSummaries(subjects = DEFAULT_SUBJECTS) {
  const list = Array.isArray(subjects) && subjects.length > 0 ? subjects : DEFAULT_SUBJECTS;
  const grouped = new Map();

  for (const subj of list) {
    const dept = String(subj?.department || '').trim();
    if (!dept) continue;
    if (!grouped.has(dept)) grouped.set(dept, []);
    grouped.get(dept).push(subj);
  }

  const canonical = DEPARTMENTS.filter((d) => d !== 'All' && grouped.has(d));
  const extras = Array.from(grouped.keys()).filter((d) => !canonical.includes(d)).sort();

  return [...canonical, ...extras].map((department) => {
    const courses = grouped.get(department) || [];
    return {
      department,
      courseCount: courses.length,
      sampleCodes: courses.slice(0, 3).map((c) => c.code)
    };
  });
}
