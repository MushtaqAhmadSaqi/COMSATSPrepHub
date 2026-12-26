import { DEFAULT_SUBJECTS } from '../constants/subjects.js';

const departmentByCode = new Map(
  DEFAULT_SUBJECTS.map((subj) => [normalizeCourseCode(subj.code), subj.department])
);

/**
 * Course-code matching ignores case, spaces, hyphens and underscores so
 * "csc 103", "CSC-103" and "csc103" all resolve to the same code.
 */
export function normalizeCourseCode(value) {
  return String(value || '').toLowerCase().replace(/[\s\-_]/g, '');
}

/**
 * Infers a COMSATS academic department from a course code and/or title.
 */
export function inferDepartment(code = '', name = '') {
  const normalizedCode = normalizeCourseCode(code);
  const catalogDept = departmentByCode.get(normalizedCode);
  if (catalogDept) return catalogDept;

  const upper = String(code || '').toUpperCase().replace(/[\s\-_]/g, '');
  if (upper.startsWith('SWE')) return 'Software Eng';
  if (upper.startsWith('MTH') || upper.startsWith('MATH') || upper.startsWith('STAT')) return 'Math';
  if (upper.startsWith('EEE') || upper.startsWith('EE')) return 'Electrical';
  if (upper.startsWith('PHY')) return 'Physics & Sciences';
  if (upper.startsWith('HUM') || upper.startsWith('MGT') || upper.startsWith('ENG') || upper.startsWith('ECO')) {
    return 'Humanities & Management';
  }
  if (upper.startsWith('CSC') || upper.startsWith('CSE') || upper.startsWith('AIC') || upper.startsWith('BCS')) {
    return 'CS & IT';
  }

  const text = `${code} ${name}`.toLowerCase();
  if (text.includes('math') || text.includes('calculus') || text.includes('algebra') || text.includes('probability') || text.includes('statistics')) {
    return 'Math';
  }
  if (text.includes('software')) return 'Software Eng';
  if (text.includes('physics')) return 'Physics & Sciences';
  if (text.includes('circuit') || text.includes('electric') || text.includes('digital logic')) return 'Electrical';
  if (text.includes('english') || text.includes('management') || text.includes('marketing') || text.includes('islamic') || text.includes('pakistan studies')) {
    return 'Humanities & Management';
  }
  return 'CS & IT';
}

/**
 * Normalizes inconsistent exam type tags (e.g. "Mid Term", "Mid-Term", "Finalterm")
 * and corrects papers whose title explicitly says Midterm while tagged Terminal/Exam.
 */
export function normalizeExamType(term = '', title = '') {
  const rawTerm = String(term || '').trim();
  const rawTitle = String(title || '').trim();

  const titleIsMidterm = /\bmid[\s-]?term\b/i.test(rawTitle);
  const titleIsSessional1 = /\bsessional[\s-]*(1|i)\b/i.test(rawTitle);
  const titleIsSessional2 = /\bsessional[\s-]*(2|ii)\b/i.test(rawTitle);

  if (/\bsample\b/i.test(rawTerm)) return 'Sample';
  if (/\bmid[\s-]?term\b/i.test(rawTerm) || /^mid$/i.test(rawTerm)) return 'Midterm';
  if (/\bsessional[\s-]*(1|i)\b/i.test(rawTerm)) return 'Sessional 1';
  if (/\bsessional[\s-]*(2|ii)\b/i.test(rawTerm)) return 'Sessional 2';
  if (/\bsessional\b/i.test(rawTerm)) return 'Sessional';

  const termIsGenericOrFinal = !rawTerm || /^(exam|final[\s-]?term|terminal|final)$/i.test(rawTerm);
  if (termIsGenericOrFinal) {
    if (titleIsMidterm) return 'Midterm';
    if (titleIsSessional1) return 'Sessional 1';
    if (titleIsSessional2) return 'Sessional 2';
  }

  if (/\b(final[\s-]?term|terminal|final)\b/i.test(rawTerm)) return 'Terminal';
  if (rawTerm) return rawTerm;
  if (/\b(final[\s-]?term|terminal)\b/i.test(rawTitle)) return 'Terminal';
  return 'Exam';
}

export function paperMatchesQuery(paper, query) {
  const raw = String(query || '').trim().toLowerCase();
  if (!raw) return true;
  const code = normalizeCourseCode(paper.subjectCode);
  const normalizedTerm = normalizeExamType(paper.term, paper.title);
  const haystack = [
    paper.title, paper.subjectName, paper.term, normalizedTerm, paper.semester, paper.year,
    paper.instructorName || paper.teacher, getPaperDepartment(paper)
  ].map(value => String(value ?? '').toLowerCase()).join(' ');
  const tokens = raw.replace(/\b([a-z]{2,})[ _-]+(\d{3})\b/g, '$1$2').split(/\s+/);
  return tokens.every(token => {
    const normalized = normalizeCourseCode(token);
    const codeMatch = /[a-z]/.test(normalized) && code.includes(normalized);
    return codeMatch || haystack.includes(token);
  });
}

export function getPaperDepartment(paper) {
  if (paper.department && paper.department !== 'Other') return paper.department;
  return (
    departmentByCode.get(normalizeCourseCode(paper.subjectCode)) ||
    inferDepartment(paper.subjectCode, paper.subjectName || paper.title)
  );
}

export function getPaperFacets(papers) {
  const examTypes = Array.from(
    new Set(papers.map((p) => normalizeExamType(p.term, p.title)).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const years = Array.from(
    new Set(papers.map((p) => String(p.year || '')).filter(Boolean))
  ).sort((a, b) => Number(b) - Number(a));

  const semesters = ['Spring', 'Fall', 'Summer'].filter((season) =>
    papers.some((p) => String(p.semester || '').toLowerCase().includes(season.toLowerCase()))
  );

  const departments = Array.from(
    new Set(papers.map((p) => getPaperDepartment(p)).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  return { examTypes, years, semesters, departments };
}

export function filterPapers(papers, { query = '', examType = 'All', semester = 'All', year = 'All', department = 'All' } = {}) {
  const wantedExam = examType === 'All' ? 'All' : normalizeExamType(examType).toLowerCase();
  return papers.filter((paper) => {
    if (!paperMatchesQuery(paper, query)) return false;
    if (wantedExam !== 'All' && normalizeExamType(paper.term, paper.title).toLowerCase() !== wantedExam) return false;
    if (semester !== 'All' && !String(paper.semester || '').toLowerCase().includes(semester.toLowerCase())) return false;
    if (year !== 'All' && String(paper.year || '') !== year) return false;
    if (department !== 'All' && getPaperDepartment(paper) !== department) return false;
    return true;
  });
}