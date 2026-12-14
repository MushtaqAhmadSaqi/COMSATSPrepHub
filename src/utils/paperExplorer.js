import { normalizeCourseCode } from './paperSearch.js';

export const DEPARTMENT_ICONS = {
  All: 'category',
  'CS & IT': 'computer',
  'Software Eng': 'terminal',
  Math: 'functions',
  Electrical: 'memory',
  'Physics & Sciences': 'science',
  'Humanities & Management': 'business_center'
};

export function getDepartmentIcon(department) {
  return DEPARTMENT_ICONS[String(department || '').trim()] || 'menu_book';
}

export const ACADEMIC_LEVELS = ['All', '100', '200', '300', '400'];

export function getCourseLevel(code) {
  const match = String(code || '').match(/(\d)\d{2}/);
  return match ? `${match[1]}00` : null;
}

export function formatLevelLabel(level) {
  return level === 'All' ? 'All levels' : `${level}-level`;
}

export function filterSubjectsCatalog(subjects, { query = '', department = 'All', level = 'All' } = {}) {
  const list = Array.isArray(subjects) ? subjects : [];
  const raw = String(query || '').trim().toLowerCase();
  const normalized = normalizeCourseCode(raw);

  return list.filter((subject) => {
    if (department !== 'All' && subject.department !== department) return false;
    if (level !== 'All' && getCourseLevel(subject.code) !== level) return false;
    if (!raw) return true;

    const code = String(subject.code || '').toLowerCase();
    const name = String(subject.name || '').toLowerCase();
    const dept = String(subject.department || '').toLowerCase();
    return (
      name.includes(raw) ||
      code.includes(raw) ||
      dept.includes(raw) ||
      (normalized && normalizeCourseCode(code).includes(normalized))
    );
  });
}

const READER_PREFS_KEY = 'pph_reader_prefs';
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 1.35;

function clampZoom(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(num.toFixed(2))));
}

export function readReaderPrefs() {
  const defaults = { zoom: 1, surface: 'default' };
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(READER_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      zoom: clampZoom(parsed?.zoom),
      surface: parsed?.surface === 'warm' ? 'warm' : 'default'
    };
  } catch {
    return defaults;
  }
}

export function saveReaderPrefs(partial = {}) {
  const current = readReaderPrefs();
  const next = {
    zoom: partial.zoom !== undefined ? clampZoom(partial.zoom) : current.zoom,
    surface: partial.surface === 'warm' ? 'warm' : partial.surface === 'default' ? 'default' : current.surface
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota / privacy block errors
    }
  }
  return next;
}
