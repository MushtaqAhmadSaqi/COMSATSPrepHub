import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { buildCommandIndex, getCommandPaletteResults } from '../../utils/fuzzySearch';
import { fetchSubjectsFromSupabase, fetchAllPapersFromSupabase } from '../../services/papersService';
import { DEFAULT_SUBJECTS } from '../../constants/subjects';
import { usePrefersReducedMotion } from '../../utils/usePrefersReducedMotion';
import AppIcon from '../ui/AppIcon';
import './CommandPalette.css';

function renderHighlightedLabel(text, query) {
  const q = String(query || '').trim();
  if (!q || !text) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'ig'));
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1
      ? <mark key={i} className="cmd-palette__mark">{part}</mark>
      : part
  );
}

/**
 * CommandPalette — Ctrl/Cmd+K quick switcher built on native Top-Layer <dialog>.
 */
export default function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onSelectSubject,
  onSelectPaper,
  onExecuteAction,
  isLoggedIn = false
}) {
  const prefersReduced = usePrefersReducedMotion();
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState(null);
  const [subjects, setSubjects] = useState(DEFAULT_SUBJECTS);
  const [papers, setPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const searchPapers = isOpen && query.trim().length >= 2;
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchSubjectsFromSupabase().then(rows => {
      if (active && rows?.length) setSubjects(rows);
    }).catch(() => { if (active) setSubjects(DEFAULT_SUBJECTS); });
    return () => { active = false; };
  }, [isOpen]);

  // Opening the dialog alone never requests paper rows. The service shares
  // its capped catalog request with Subjects, including through quick reopens.
  useEffect(() => {
    if (!searchPapers) return;
    let active = true;
    setLoadingPapers(true);
    const timer = setTimeout(async () => {
      try {
        const rows = await fetchAllPapersFromSupabase();
        if (active) setPapers(rows);
      } catch {
        if (active) setPapers([]);
      } finally {
        if (active) setLoadingPapers(false);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchPapers]);

  const index = useMemo(() => buildCommandIndex({ isLoggedIn, subjects, papers }), [isLoggedIn, subjects, papers]);
  const results = useMemo(() => getCommandPaletteResults(query, { index, subjects }), [query, index, subjects]);

  // Keep an explicitly selected row stable when metadata arrives.
  const selectedIndex = Math.max(0, results.findIndex(item => item.id === selection));
  const setSelectedIndex = next => {
    const position = typeof next === 'function' ? next(selectedIndex) : next;
    setSelection(results[position]?.id ?? null);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      setQuery('');
      setSelection(null);
      inputRef.current?.focus({ preventScroll: true });
      if (listRef.current) listRef.current.scrollTop = 0;
      return undefined;
    }
    if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
    setQuery('');
    setSelection(null);
    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      previousFocusRef.current.focus({ preventScroll: true });
      previousFocusRef.current = null;
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const selectedEl = listRef.current.querySelector('.cmd-palette__item--selected');
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest', behavior: prefersReduced ? 'instant' : 'smooth' });
    }
  }, [selectedIndex, prefersReduced, isOpen, results]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isOpen || !viewport) return;
    const resize = () => dialogRef.current?.style.setProperty('--palette-height', (viewport.height - 32) + 'px');
    resize();
    viewport.addEventListener('resize', resize);
    return () => viewport.removeEventListener('resize', resize);
  }, [isOpen]);

  const handleSelect = (item) => {
    // Release the native top layer before an action opens another dialog.
    dialogRef.current?.close();
    previousFocusRef.current = null;
    setQuery('');
    setSelection(null);
    onClose();
    if (item.actionId) {
      onExecuteAction(item.actionId);
    } else if (item.paper && typeof onSelectPaper === 'function') {
      onSelectPaper(item.paper);
    } else if (item.subject && typeof onSelectSubject === 'function') {
      onSelectSubject(item.subject);
    } else if (item.path) {
      onNavigate(item.path);
    }
  };

  const handleKeyDown = (e) => {
    if (e.isComposing || e.nativeEvent?.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      dialogRef.current?.close();
      setQuery('');
      setSelection(null);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus({ preventScroll: true });
        previousFocusRef.current = null;
      }
      onClose();
      return;
    }

    if (e.target?.tagName === 'BUTTON') return;
    if (results.length === 0) {
      if (e.key === 'Tab') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedIndex(results.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleSelect(results[selectedIndex]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
      } else {
        setSelectedIndex((prev) => (prev + 1) % results.length);
      }
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab'].includes(e.key)) {
      inputRef.current?.focus();
    }
  };

  const groupedResults = useMemo(() => {
    const groups = [];
    let flatIdx = 0;
    results.forEach((item) => {
      let groupObj = groups.find((g) => g.name === item.group);
      if (!groupObj) {
        groupObj = { name: item.group, items: [] };
        groups.push(groupObj);
      }
      groupObj.items.push({ ...item, flatIndex: flatIdx });
      flatIdx++;
    });
    return groups;
  }, [results]);

  return (
    <dialog
      ref={dialogRef}
      className="native-dialog cmd-palette-dialog"
      aria-label="Command palette"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div
        className="cmd-palette-panel"
        onKeyDown={handleKeyDown}
      >
            {/* Input Row */}
            <div className="cmd-palette__input-row">
              <AppIcon name="search" className="cmd-palette__search-icon" size={20} />
              <input
                ref={inputRef}
                type="text"
                spellCheck={false}
                autoComplete="off"
                className="cmd-palette__input"
                maxLength={160}
                placeholder="Courses, papers, quizzes, tools…"
                value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  setSelection(null);
                }}
                aria-label="Search courses, papers, teachers, and pages"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={isOpen}
                aria-controls={`${listId}-results`}
                aria-activedescendant={results[selectedIndex] ? `${listId}-option-${selectedIndex}` : undefined}
              />
              <button type="button" aria-label="Close search" className="cmd-palette__close" onClick={onClose}>
                <AppIcon name="close" size={18} />
              </button>
            </div>
            <span className="sr-only" role="status">
              {searchPapers && loadingPapers ? 'Searching papers' : `${results.length} results`}
            </span>

            {/* Results List */}
            <div className="cmd-palette__list" ref={listRef} id={`${listId}-results`} role="listbox" aria-label="Search results">
              {results.length === 0 ? (
                <div className="cmd-palette__empty">
                  <div className="cmd-palette__empty-icon">
                    <AppIcon name="search_off" size={28} />
                  </div>
                  {searchPapers && loadingPapers ? <p>Searching papers…</p> : (
                    <>
                      <strong>No matches for “{query}”</strong>
                      <p className="cmd-palette__empty-text">Try a course code like CSC211, an instructor, or a tool like GPA.</p>
                    </>
                  )}
                </div>
              ) : (
                groupedResults.map((group) => (
                  <div key={group.name} className="cmd-palette__group" role="group" aria-label={group.name}>
                    <div className="cmd-palette__group-title">{group.name}</div>
                    {group.items.map((item) => {
                      const isSelected = item.flatIndex === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          id={`${listId}-option-${item.flatIndex}`}
                          aria-selected={isSelected}
                          tabIndex={-1}
                          className={`cmd-palette__item ${isSelected ? 'cmd-palette__item--selected' : ''}`}
                          onClick={() => handleSelect(item)}
                          onMouseMove={() => setSelectedIndex(item.flatIndex)}
                        >
                          <AppIcon name={item.icon} className="cmd-palette__item-icon" size={18} />
                          <span className="cmd-palette__item-text">
                            <span className="cmd-palette__item-label" translate={item.subjectCode ? 'no' : undefined}>
                              {renderHighlightedLabel(item.label, query)}
                            </span>
                            {item.meta && (
                              <span className="cmd-palette__item-meta">{renderHighlightedLabel(item.meta, query)}</span>
                            )}
                          </span>
                          {isSelected && (
                            <AppIcon name="keyboard_return" className="cmd-palette__enter-icon" size={16} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Hint Row */}
            <div className="cmd-palette__footer">
              <div className="cmd-palette__hint">
                <kbd className="cmd-palette__kbd">↑↓</kbd>
                <span>Navigate</span>
              </div>
              <div className="cmd-palette__hint">
                <kbd className="cmd-palette__kbd">↵</kbd>
                <span>Open</span>
              </div>
              <div className="cmd-palette__hint">
                <kbd className="cmd-palette__kbd">esc</kbd>
                <span>Close</span>
              </div>
            </div>
      </div>
    </dialog>
  );
}
