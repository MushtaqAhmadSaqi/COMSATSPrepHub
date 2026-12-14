import { CHEAT_SHEETS } from '../constants/cheatSheets.js';
import { DEFAULT_SUBJECTS } from '../constants/subjects.js';
import { normalizeCourseCode } from './paperSearch.js';

// Last resort for abbreviations such as DSA. Only match word initials so
// unrelated labels can't fill the results for a short tool name like GPA.
function initials(label) {
  return label.toLowerCase().split(/[^a-z0-9]+/).filter(word => word && word !== 'and').map(word => word[0]).join('');
}

const RECENT_COURSES_KEY = 'pph_recent_courses';

export function recordRecentCourse(subject) {
  if (!subject?.code) return;
  try {
    const raw = localStorage.getItem(RECENT_COURSES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const next = [
      { code: subject.code, name: subject.name || '', department: subject.department || '' },
      ...safeList.filter((item) => item?.code !== subject.code)
    ].slice(0, 5);
    localStorage.setItem(RECENT_COURSES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function getRecentCourseCodes() {
  try {
    const raw = localStorage.getItem(RECENT_COURSES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((c) => c && c.code) : [];
  } catch {
    return [];
  }
}

// Build once per catalog or session change. No questions, files or solutions
// are fetched or included. Keep support for older paper metadata names.
export function buildCommandIndex({ isLoggedIn = false, subjects = DEFAULT_SUBJECTS, papers = [] } = {}) {
  const subjectList = subjects?.length ? subjects : DEFAULT_SUBJECTS;
  const dynamicPapers = papers.map((paper, index) => {
    const code = paper.subjectCode || paper.courseCode;
    const meta = [paper.term || paper.examType, paper.semester, paper.year,
      paper.instructorName || paper.teacher].filter(Boolean).join(' · ');
    return {
      id: `paper_${paper.id ?? index}`,
      group: 'Papers',
      label: [code, paper.isSample ? paper.title?.split(' — ').pop() : paper.title || meta].filter(Boolean).join(' — '),
      meta: paper.isSample ? paper.subjectName : meta,
      icon: 'description',
      path: 'paper-view',
      subjectCode: code,
      searchText: paper.subjectName,
      paper
    };
  });

  const allItems = [
    // Pages Group
    { id: 'page_home', group: 'Pages', label: 'Home', icon: 'home', path: 'home' },
    { id: 'page_subjects', group: 'Pages', label: 'Subjects & Past Papers', icon: 'menu_book', path: 'subjects' },
    { id: 'page_midterm_papers', group: 'Pages', label: 'Midterm Past Papers Library', icon: 'description', path: 'subjects?exam=Midterm', searchText: 'midterm past papers exam' },
    { id: 'page_terminal_papers', group: 'Pages', label: 'Terminal Past Papers Library', icon: 'library_books', path: 'subjects?exam=Terminal', searchText: 'terminal final past papers exam' },
    { id: 'page_quiz', group: 'Pages', label: 'Practice Quiz', searchText: 'quizzes timed exam practice mcq', icon: 'quiz', path: 'quiz' },
    { id: 'page_ai_quiz', group: 'Pages', label: 'AI Quiz Generator', searchText: 'generate custom quizzes', icon: 'auto_awesome', path: 'ai-quiz-generator' },
    { id: 'page_study_hub', group: 'Pages', label: 'Study Hub', icon: 'psychology', path: 'study-hub' },
    { id: 'page_gpa', group: 'Pages', label: 'GPA & CGPA Calculator', searchText: 'sgpa grades credit hours target NAT aggregate marks', icon: 'calculate', path: 'gpa' },
    { id: 'page_upload', group: 'Pages', label: 'Upload or Request Past Paper', icon: 'upload_file', path: 'upload' },
    { id: 'page_dashboard', group: 'Pages', label: 'Student Dashboard', icon: 'dashboard', path: 'dashboard' },
    { id: 'page_account', group: 'Pages', label: 'Account & Profile Settings', icon: 'manage_accounts', path: 'account' },
    { id: 'page_faq', group: 'Pages', label: 'FAQ, Contact & Feedback', icon: 'help', path: 'faq' },
    { id: 'page_about', group: 'Pages', label: 'About & Our Team', icon: 'groups', path: 'about' },
    { id: 'page_terms', group: 'Pages', label: 'Terms of Use', icon: 'gavel', path: 'terms' },

    { id: 'privacy', group: 'Pages', label: 'Privacy Policy', icon: 'lock', path: 'privacy' },
    { id: 'disclaimer', group: 'Pages', label: 'Copyright & Disclaimer', icon: 'gavel', path: 'disclaimer' },

    // Subjects Group
    ...subjectList.map((subj) => ({
      id: `subj_${subj.code}`,
      group: 'Subjects',
      label: `${subj.code} — ${subj.name}`,
      meta: `${subj.department || 'COMSATS'} · Past papers`,
      icon: subj.icon || 'menu_book',
      path: 'subject-papers',
      subjectCode: subj.code,
      subject: subj,
    })),

    // Past Papers Group
    ...dynamicPapers,

    ...subjectList.map(subject => ({
      id: `quiz_${subject.code}`, group: 'Quizzes', icon: 'quiz',
      label: `${subject.code} — Practice quiz`, meta: subject.name,
      subjectCode: subject.code, path: `quiz?code=${encodeURIComponent(subject.code)}`
    })),
    ...CHEAT_SHEETS.map(sheet => ({
      id: `sheet_${sheet.code}`, group: 'Resources', icon: 'menu_book',
      label: `${sheet.code} — ${sheet.title}`, meta: 'Cheat sheet',
      subjectCode: sheet.code, path: `study-hub?tab=cheatsheets&code=${sheet.code}`
    })),
    { id: 'sheets', group: 'Resources', label: 'Course cheat sheets', icon: 'menu_book', path: 'study-hub?tab=cheatsheets' },
    { id: 'revision', group: 'Resources', label: 'Revision deck', icon: 'star', path: 'study-hub?tab=revision' },

    // Actions Group
    { id: 'action_daily', group: 'Actions', label: 'Start Today’s 5-Question Daily Challenge', icon: 'local_fire_department', path: 'study-hub?tab=daily' },
    { id: 'action_flashcards', group: 'Actions', label: 'Review Spaced-Repetition Flashcards', icon: 'style', path: 'study-hub?tab=flashcards' },
    { id: 'action_dark_mode', group: 'Actions', label: 'Toggle dark / light mode', icon: 'dark_mode', actionId: 'toggle_dark_mode' },
    { id: 'action_lang_toggle', group: 'Actions', label: 'Toggle English / Urdu (اردو) study helper', icon: 'translate', actionId: 'toggle_language' },
    ...(isLoggedIn
      ? [
          { id: 'action_profile', group: 'Actions', label: 'Profile & Account Settings', icon: 'settings', path: 'account' },
          { id: 'action_sign_out', group: 'Actions', label: 'Sign out', icon: 'logout', actionId: 'sign_out' }
        ]
      : [{ id: 'action_sign_in', group: 'Actions', label: 'Sign in or Create Account', icon: 'login', actionId: 'open_auth' }]
    ),
  ];

  return allItems.map(item => ({
    ...item,
    code: normalizeCourseCode(item.subjectCode),
    abbreviation: initials(item.subject?.name || item.label),
    keywords: [item.label, item.meta, item.searchText].filter(Boolean).join(' ').toLowerCase()
  }));
}

export function getCommandPaletteResults(query = '', options = {}) {
  const allItems = options.index || buildCommandIndex(options);
  const subjectList = options.subjects || DEFAULT_SUBJECTS;
  const trimmed = query.trim().toLowerCase();

  if (!trimmed) {
    const recentCodes = getRecentCourseCodes();
    const recentItems = recentCodes
      .map((entry) => {
        const matched = subjectList.find((s) => s.code === entry.code) || {
          code: entry.code,
          name: entry.name || entry.code,
          department: entry.department || 'COMSATS'
        };
        return {
          id: `recent_${matched.code}`,
          group: 'Recent',
          label: `${matched.code} — ${matched.name}`,
          meta: `${matched.department || 'COMSATS'} · Recent course`,
          icon: matched.icon || 'history',
          path: 'subject-papers',
          subjectCode: matched.code,
          subject: matched
        };
      })
      .slice(0, 4);

    const shortcuts = ['page_study_hub', 'page_dashboard', 'page_quiz', 'page_ai_quiz',
      'page_subjects', 'page_gpa', 'page_account', 'page_upload', 'page_home',
      'action_flashcards', 'action_daily', 'action_dark_mode', 'action_lang_toggle',
      'action_sign_in', 'action_sign_out'];
    return [...recentItems, ...shortcuts.map(id => allItems.find(item => item.id === id)).filter(Boolean)];
  }

  const normalized = normalizeCourseCode(trimmed);
  const words = trimmed.replace(/([a-z]{2,})[ _-]+(\d{3})\b/g, '$1$2').split(/\s+/);
  const groups = new Map();
  for (const item of allItems) {
    let score = 0;
    if (normalized && item.code === normalized) score = item.subject ? 150 : 115;
    else if (normalized && item.code.startsWith(normalized)) score = item.subject ? 130 : 105;
    else if (item.label.toLowerCase() === trimmed) score = 140;
    else if (item.subject?.name?.toLowerCase() === trimmed) score = 125;
    else if (item.label.toLowerCase().includes(trimmed)) score = 110;
    else if (words.every(word => item.keywords.includes(word))) score = 95;
    else if (trimmed.length >= 2 && item.abbreviation === trimmed) score = 70;
    if (!score) continue;
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push({ ...item, score });
  }

  // Keep each listbox group contiguous so keyboard and visual order agree.
  const ranked = [...groups.values()].map(rows => rows.sort((a, b) => b.score - a.score))
    .sort((a, b) => b[0].score - a[0].score);
  const limit = ranked.length > 1 ? 6 : 16;
  return ranked.flatMap(rows => rows.slice(0, limit)).slice(0, 20);
}
