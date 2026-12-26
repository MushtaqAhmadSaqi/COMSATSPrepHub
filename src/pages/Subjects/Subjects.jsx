import { routeParams, replaceRouteFilters } from '../../utils/routeState';
import React, { useState, useEffect, useMemo } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { fetchSubjectsFromSupabase, fetchAllPapersFromSupabase } from '../../services/papersService';
import { DEPARTMENTS } from '../../constants/subjects';
import { getPaperFacets, filterPapers } from '../../utils/paperSearch';
import {
  ACADEMIC_LEVELS,
  formatLevelLabel,
  getDepartmentIcon,
  filterSubjectsCatalog
} from '../../utils/paperExplorer';
import { SubjectCardSkeleton } from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/PageHeader/PageHeader';
import AppIcon from '../../components/ui/AppIcon';
import './Subjects.css';

/* ── Highlight Matched Substring ── */
function highlightMatch(text, query) {
  if (!query || !query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = String(text).split(regex);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="subject-match-mark">{part}</mark>
    ) : (
      part
    )
  );
}

function triggerSubjectViewTransition(e) {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-vt="subject-hero"]').forEach((el) => {
    el.removeAttribute('data-vt');
  });
  e.currentTarget.setAttribute('data-vt', 'subject-hero');
}

/* ── Subject Card ── */
function SubjectCard({ subject, idx, searchQuery = '', onSelect }) {
  return (
    <m.button
      type="button"
      className="subject-card"
      onClick={(e) => {
        triggerSubjectViewTransition(e);
        onSelect(subject);
      }}
      aria-label={`Browse ${subject.name} papers`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(idx * 0.015, 0.16) }}
    >
      <div className="subject-card__top">
        <div className="subject-code mono-code" translate="no">{subject.code}</div>
        <span className="subject-card__icon">
          <AppIcon name={subject.icon || getDepartmentIcon(subject.department)} size={20} />
        </span>
      </div>
      <div className="subject-name">{highlightMatch(subject.name, searchQuery)}</div>
      <div className="subject-meta">
        <span>{subject.department}</span>
        <span className="subject-papers-count tabular-nums">
          <AppIcon name="description" size={16} />
          {subject.papers} {subject.papers === 1 ? 'paper' : 'papers'}
        </span>
      </div>
    </m.button>
  );
}

/* ── Subject Compact List Row ── */
function SubjectListRow({ subject, searchQuery = '', onSelect }) {
  return (
    <button
      type="button"
      className="subjects-list-row"
      onClick={(e) => {
        triggerSubjectViewTransition(e);
        onSelect(subject);
      }}
      aria-label={`Browse ${subject.name} papers`}
    >
      <span className="subjects-list-code mono-code" translate="no">{subject.code}</span>
      <span className="subjects-list-main">
        <span className="subjects-list-name">{highlightMatch(subject.name, searchQuery)}</span>
        <span className="subjects-list-dept">{subject.department}</span>
      </span>
      <span className="subjects-list-count tabular-nums">{subject.papers} {subject.papers === 1 ? 'paper' : 'papers'}</span>
      <AppIcon name="arrow_forward" size={18} className="subjects-list-arrow" />
    </button>
  );
}

/* ── Department Chip ── */
function DepartmentChip({ dept, count, isSelected, disabled = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isSelected}
      title={disabled ? `No courses available in ${dept}` : undefined}
      className={`department-chip ${isSelected ? 'selected' : ''}`}
    >
      <AppIcon name={getDepartmentIcon(dept)} size={16} />
      <span>{dept}</span>
      {typeof count === 'number' && (
        <span className="department-chip__count tabular-nums">{count}</span>
      )}
    </button>
  );
}

/* ── Global Paper Result Card ── */
function PaperResultCard({ paper, onOpen }) {
  const metaBits = [
    paper.term,
    paper.year ? String(paper.year) : null,
    paper.semester || null,
    paper.instructorName || null
  ].filter(Boolean);
  return (
    <button
      type="button"
      className="paper-result-card"
      onClick={() => onOpen(paper)}
      aria-label={`Open ${paper.title}`}
    >
      <div className="paper-result-top">
        <span className="subject-code mono-code" translate="no">{paper.subjectCode || 'Paper'}</span>
        {paper.isSample && <span className="paper-sample-badge">Sample</span>}
        <AppIcon name="arrow_forward" className="paper-result-arrow" size={18} />
      </div>
      <div className="paper-result-title">{paper.title}</div>
      <div className="paper-result-meta">{metaBits.join(' · ') || 'Past paper'}</div>
    </button>
  );
}

/* ── Facet Select ── */
function FacetSelect({ id, label, value, options, onChange }) {
  return (
    <div className="paper-facet-field">
      <label className="paper-facet-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        className="paper-facet-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="All">All</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  );
}

function readInitialFilters() {
  const defaults = {
    q: '',
    dept: 'All',
    level: 'All',
    course: 'All',
    examType: 'All',
    department: 'All',
    semester: 'All',
    year: 'All',
    view: 'card'
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const params = routeParams();
    return {
      q: params.get('q') || '',
      dept: params.get('dept') || 'All',
      level: ACADEMIC_LEVELS.includes(params.get('level')) ? params.get('level') : 'All',
      course: params.get('course') || 'All',
      examType: params.get('exam') || 'All',
      department: params.get('pdept') || 'All',
      semester: params.get('sem') || 'All',
      year: params.get('year') || 'All',
      view: params.get('view') === 'list' ? 'list' : 'card'
    };
  } catch {
    return defaults;
  }
}

const EMPTY_PAPER_FILTERS = { examType: 'All', department: 'All', semester: 'All', year: 'All', course: 'All' };
const PAPERS_PAGE_SIZE = 12;

export default function Subjects({ onSelectSubject = () => {}, onViewPaper = () => {} }) {
  const initialState = useMemo(readInitialFilters, []);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState(initialState.q);
  const [debouncedQuery, setDebouncedQuery] = useState(() => initialState.q.trim());
  const [selectedDept, setSelectedDept] = useState(initialState.dept);
  const [selectedLevel, setSelectedLevel] = useState(initialState.level);
  const [viewMode, setViewMode] = useState(initialState.view);
  const [paperExplorerOpen, setPaperExplorerOpen] = useState(false);

  const [allPapers, setAllPapers] = useState([]);
  const [papersLoading, setPapersLoading] = useState(false);
  const [papersError, setPapersError] = useState(null);
  const [papersLoaded, setPapersLoaded] = useState(false);
  const [paperFilters, setPaperFilters] = useState({
    examType: initialState.examType,
    department: initialState.department,
    semester: initialState.semester,
    year: initialState.year,
    course: initialState.course
  });
  const [visiblePapers, setVisiblePapers] = useState(PAPERS_PAGE_SIZE);

  // 180ms search debounce for smooth typing on mobile devices
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Sync active filters to shareable hash query parameters
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (selectedDept !== 'All') params.set('dept', selectedDept);
    if (selectedLevel !== 'All') params.set('level', selectedLevel);
    if (paperFilters.course !== 'All') params.set('course', paperFilters.course);
    if (paperFilters.examType !== 'All') params.set('exam', paperFilters.examType);
    if (paperFilters.department !== 'All') params.set('pdept', paperFilters.department);
    if (paperFilters.semester !== 'All') params.set('sem', paperFilters.semester);
    if (paperFilters.year !== 'All') params.set('year', paperFilters.year);
    if (viewMode === 'list') params.set('view', 'list');
    replaceRouteFilters(
      'subjects',
      ['q', 'dept', 'level', 'course', 'exam', 'pdept', 'sem', 'year', 'view'],
      params
    );
  }, [debouncedQuery, selectedDept, selectedLevel, paperFilters, viewMode]);

  const loadSubjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const dbSubjects = await fetchSubjectsFromSupabase();
      setSubjects(dbSubjects || []);
    } catch (err) {
      setError(err.message || 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadAllPapers = async () => {
    setPapersLoading(true);
    setPapersError(null);
    try {
      const papers = await fetchAllPapersFromSupabase();
      setAllPapers(papers || []);
      setPapersLoaded(true);
    } catch (err) {
      setPapersError(err.message || 'Failed to load papers.');
    } finally {
      setPapersLoading(false);
    }
  };

  const activePaperFilters = Object.entries(paperFilters).filter(([, value]) => value !== 'All');
  const hasPaperFilters = activePaperFilters.length > 0;
  const shouldShowPaperResults = debouncedQuery.length > 0 || hasPaperFilters || paperExplorerOpen;

  // Load the full paper library once a search, paper facet, or explorer panel is active
  useEffect(() => {
    if (shouldShowPaperResults && !papersLoaded && !papersLoading) {
      loadAllPapers();
    }
  }, [shouldShowPaperResults, papersLoaded, papersLoading]);

  useEffect(() => {
    setVisiblePapers(PAPERS_PAGE_SIZE);
  }, [debouncedQuery, paperFilters]);

  const facets = useMemo(() => getPaperFacets(allPapers), [allPapers]);

  const courseOptions = useMemo(() => {
    const codes = new Set();
    subjects.forEach((s) => { if (s?.code) codes.add(String(s.code).toUpperCase()); });
    allPapers.forEach((p) => { if (p?.subjectCode) codes.add(String(p.subjectCode).toUpperCase()); });
    return Array.from(codes).sort();
  }, [subjects, allPapers]);

  const deptCounts = useMemo(() => {
    const map = new Map([['All', subjects.length]]);
    subjects.forEach((s) => {
      if (s?.department) map.set(s.department, (map.get(s.department) || 0) + 1);
    });
    return map;
  }, [subjects]);

  const paperResults = useMemo(() => {
    if (!shouldShowPaperResults) return [];
    const base = filterPapers(allPapers, {
      query: debouncedQuery,
      examType: paperFilters.examType,
      department: paperFilters.department,
      semester: paperFilters.semester,
      year: paperFilters.year
    });
    if (paperFilters.course === 'All') return base;
    return base.filter(
      (p) => String(p.subjectCode || '').toUpperCase() === paperFilters.course.toUpperCase()
    );
  }, [allPapers, shouldShowPaperResults, debouncedQuery, paperFilters]);

  const filtered = useMemo(
    () => filterSubjectsCatalog(subjects, {
      query: debouncedQuery,
      department: selectedDept,
      level: selectedLevel
    }),
    [subjects, debouncedQuery, selectedDept, selectedLevel]
  );

  const filteredPaperTotal = useMemo(
    () => filtered.reduce((sum, s) => sum + (Number(s?.papers) || 0), 0),
    [filtered]
  );

  const hasActiveFilters = selectedDept !== 'All' || selectedLevel !== 'All';
  const hasSearch = debouncedQuery.length > 0;
  const showingSamples = paperResults.some((paper) => paper.isSample);

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setPaperFilters(EMPTY_PAPER_FILTERS);
  };

  const clearEverything = () => {
    clearSearch();
    setSelectedDept('All');
    setSelectedLevel('All');
  };

  const paperFilterLabels = {
    course: 'Course',
    examType: 'Exam type',
    department: 'Department',
    semester: 'Semester',
    year: 'Year'
  };

  return (
    <m.div
      className="subjects-container"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <PageHeader
        title="Browse Past Papers & Courses"
        subtitle="Search by course code, title, or instructor, filter by department and level, or switch between card and list views."
      />

      {/* Sticky responsive discovery toolbar */}
      <div className="subjects-filter-panel">
        <div className="subjects-toolbar-top">
          <div className="subjects-search-col">
            <label className="subjects-search-label" htmlFor="subject-search">
              Search courses &amp; past papers
            </label>
            <div className="subjects-search-wrapper">
              <input
                id="subject-search"
                type="search"
                spellCheck={false}
                autoComplete="off"
                className="subjects-search-bar"
                placeholder="Search code, course, or teacher…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search subjects and past papers"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="subjects-search-clear-btn"
                  onClick={clearSearch}
                  aria-label="Clear search"
                >
                  <AppIcon name="close" size={18} />
                </button>
              )}
            </div>
          </div>

          <div className="subjects-toolbar-actions">
            <button
              type="button"
              className={`subjects-explorer-toggle${shouldShowPaperResults ? ' is-open' : ''}`}
              aria-expanded={shouldShowPaperResults}
              onClick={() => setPaperExplorerOpen((v) => !v)}
            >
              <AppIcon name="description" size={18} />
              <span>Paper filters</span>
              {activePaperFilters.length > 0 && (
                <span className="subjects-badge-count tabular-nums">{activePaperFilters.length}</span>
              )}
            </button>

            <div className="subjects-view-toggle" role="group" aria-label="Display view">
              <button
                type="button"
                className={`subjects-view-btn${viewMode === 'card' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'card'}
                onClick={() => setViewMode('card')}
                aria-label="Card view"
              >
                <AppIcon name="grid_on" size={17} />
                <span>Cards</span>
              </button>
              <button
                type="button"
                className={`subjects-view-btn${viewMode === 'list' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                aria-label="List view"
              >
                <AppIcon name="format_list_bulleted" size={17} />
                <span>List</span>
              </button>
            </div>
          </div>
        </div>

        <div className="subjects-filter-row">
          <div className="subjects-filter-chips" role="group" aria-label="Filter subjects by department">
            {DEPARTMENTS.map((dept) => {
              const count = deptCounts.get(dept) ?? 0;
              const isSelected = selectedDept === dept;
              return (
                <DepartmentChip
                  key={dept}
                  dept={dept}
                  count={count}
                  isSelected={isSelected}
                  disabled={!loading && dept !== 'All' && !isSelected && count === 0}
                  onClick={() => setSelectedDept(dept)}
                />
              );
            })}
          </div>

          <div className="subjects-level-row">
            <div className="subjects-level-chips" role="group" aria-label="Filter subjects by academic level">
              {ACADEMIC_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`level-chip${selectedLevel === level ? ' selected' : ''}`}
                  aria-pressed={selectedLevel === level}
                  onClick={() => setSelectedLevel(level)}
                >
                  {formatLevelLabel(level)}
                </button>
              ))}
            </div>

            {(hasActiveFilters || hasSearch || hasPaperFilters) && (
              <button type="button" className="clear-filters-btn" onClick={clearEverything}>
                Clear all
              </button>
            )}
          </div>
        </div>

        {(hasActiveFilters || hasSearch || hasPaperFilters) && (
          <div className="active-filter-row" aria-label="Active filters">
            <span className="active-filter-label">Active:</span>
            {hasSearch && (
              <button type="button" className="active-filter-chip" onClick={clearSearch}>
                Search: &ldquo;{debouncedQuery}&rdquo;
                <AppIcon name="close" size={16} />
              </button>
            )}
            {selectedDept !== 'All' && (
              <button type="button" className="active-filter-chip" onClick={() => setSelectedDept('All')}>
                Department: {selectedDept}
                <AppIcon name="close" size={16} />
              </button>
            )}
            {selectedLevel !== 'All' && (
              <button type="button" className="active-filter-chip" onClick={() => setSelectedLevel('All')}>
                Level: {formatLevelLabel(selectedLevel)}
                <AppIcon name="close" size={16} />
              </button>
            )}
            {activePaperFilters.map(([key, value]) => (
              <button
                key={key}
                type="button"
                className="active-filter-chip"
                onClick={() => setPaperFilters((prev) => ({ ...prev, [key]: 'All' }))}
              >
                {paperFilterLabels[key]}: {value}
                <AppIcon name="close" size={16} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Global past-paper results ── */}
      {shouldShowPaperResults && (
        <section className="paper-results-panel" aria-label="Past paper search results">
          <div className="paper-results-heading">
            <h2 className="paper-results-title">
              <AppIcon name="description" size={20} />
              Past papers explorer
            </h2>
            <p className="subjects-result-count tabular-nums" aria-live="polite">
              {papersLoading
                ? 'Searching the paper library…'
                : papersError
                  ? 'Paper search unavailable'
                  : `${paperResults.length} ${paperResults.length === 1 ? 'paper' : 'papers'} found`}
            </p>
          </div>

          {papersLoading ? (
            <div className="paper-results-grid" aria-busy="true" aria-label="Loading papers">
              {Array.from({ length: 4 }).map((_, i) => (
                <SubjectCardSkeleton key={i} />
              ))}
            </div>
          ) : papersError ? (
            <ErrorState message={papersError} onRetry={loadAllPapers} />
          ) : (
            <>
              <div className="paper-facet-selects" role="group" aria-label="Filter paper results">
                <FacetSelect
                  id="paper-facet-course"
                  label="Course"
                  value={paperFilters.course}
                  options={courseOptions}
                  onChange={(value) => setPaperFilters((prev) => ({ ...prev, course: value }))}
                />
                <FacetSelect
                  id="paper-facet-exam"
                  label="Exam type"
                  value={paperFilters.examType}
                  options={facets.examTypes}
                  onChange={(value) => setPaperFilters((prev) => ({ ...prev, examType: value }))}
                />
                <FacetSelect
                  id="paper-facet-dept"
                  label="Department"
                  value={paperFilters.department}
                  options={facets.departments}
                  onChange={(value) => setPaperFilters((prev) => ({ ...prev, department: value }))}
                />
                <FacetSelect
                  id="paper-facet-sem"
                  label="Semester"
                  value={paperFilters.semester}
                  options={facets.semesters}
                  onChange={(value) => setPaperFilters((prev) => ({ ...prev, semester: value }))}
                />
                <FacetSelect
                  id="paper-facet-year"
                  label="Year"
                  value={paperFilters.year}
                  options={facets.years.map(String)}
                  onChange={(value) => setPaperFilters((prev) => ({ ...prev, year: value }))}
                />
              </div>

              {paperResults.length === 0 ? (
                <EmptyState
                  icon="search_off"
                  title="No papers match this search"
                  description="Try a course code like CSC211, remove a filter, or check the spelling."
                  actionLabel="Clear filters"
                  onAction={() => setPaperFilters(EMPTY_PAPER_FILTERS)}
                />
              ) : (
                <>
                  {showingSamples && (
                    <p className="paper-sample-note">
                      <AppIcon name="info" size={16} />
                      Sample practice sets are shown when the live library is unavailable. They are clearly labelled and never imitate a real exam.
                    </p>
                  )}

                  {viewMode === 'list' ? (
                    <div className="paper-results-table-wrap" role="region" aria-label="Past papers table" tabIndex={0}>
                      <table className="paper-results-table">
                        <thead>
                          <tr>
                            <th scope="col">Course</th>
                            <th scope="col">Paper</th>
                            <th scope="col">Term</th>
                            <th scope="col">Year</th>
                            <th scope="col">Instructor</th>
                            <th scope="col">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paperResults.slice(0, visiblePapers).map((paper) => (
                            <tr key={paper.id}>
                              <td>
                                <span className="subject-code mono-code" translate="no">{paper.subjectCode || 'Paper'}</span>
                              </td>
                              <td className="paper-table-title">
                                <span>{paper.title}</span>
                                {paper.isSample && <span className="paper-sample-badge">Sample</span>}
                              </td>
                              <td>{[paper.term, paper.semester].filter(Boolean).join(' · ') || 'Exam'}</td>
                              <td className="tabular-nums">{paper.year || '—'}</td>
                              <td>{paper.instructorName || 'COMSATS Faculty'}</td>
                              <td>
                                <button
                                  type="button"
                                  className="paper-table-open-btn"
                                  onClick={() => onViewPaper(paper)}
                                >
                                  Open
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="paper-results-grid">
                      {paperResults.slice(0, visiblePapers).map((paper) => (
                        <PaperResultCard key={paper.id} paper={paper} onOpen={onViewPaper} />
                      ))}
                    </div>
                  )}

                  {paperResults.length > visiblePapers && (
                    <button
                      type="button"
                      className="paper-results-more"
                      onClick={() => setVisiblePapers((count) => count + PAPERS_PAGE_SIZE)}
                    >
                      Show more papers ({paperResults.length - visiblePapers} remaining)
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}

      {/* ── Subject catalog ── */}
      <div className="subjects-catalog-header">
        <h2 className="subjects-section-title">
          {shouldShowPaperResults ? 'Matching courses' : 'Courses by department'}
        </h2>
        <p className="subjects-result-count subjects-catalog-count tabular-nums" aria-live="polite">
          {loading
            ? 'Loading subjects…'
            : filtered.length === 0 && hasSearch
              ? `No courses match "${debouncedQuery}"`
              : `${filtered.length} ${filtered.length === 1 ? 'course' : 'courses'} · ${filteredPaperTotal} ${filteredPaperTotal === 1 ? 'paper' : 'papers'}`}
        </p>
      </div>

      {loading ? (
        <div className="subjects-grid" aria-busy="true" aria-label="Loading subjects">
          {Array.from({ length: typeof window !== 'undefined' && window.innerWidth < 768 ? 6 : 8 }).map((_, i) => (
            <SubjectCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadSubjects} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search_off"
          title="No subjects match your filter"
          description='Try selecting "All" or typing a different keyword'
          actionLabel="Reset Filters"
          onAction={clearEverything}
        />
      ) : viewMode === 'list' ? (
        <div className="subjects-list" role="list" aria-label="Course catalog list">
          {filtered.map((subj) => (
            <SubjectListRow
              key={subj.code}
              subject={subj}
              searchQuery={debouncedQuery}
              onSelect={onSelectSubject}
            />
          ))}
        </div>
      ) : (
        <m.div
          className="subjects-grid"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          <AnimatePresence>
            {filtered.map((subj, idx) => (
              <SubjectCard
                key={subj.code}
                subject={subj}
                idx={idx}
                searchQuery={debouncedQuery}
                onSelect={onSelectSubject}
              />
            ))}
          </AnimatePresence>
        </m.div>
      )}
    </m.div>
  );
}
