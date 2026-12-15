import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Home from '../src/pages/Home/Home';
import { setStudentWorkspaceOwner } from '../src/utils/studyTracker';

function installMemoryStorage() {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  return storage;
}

beforeEach(() => {
  installMemoryStorage();
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Home workspace integration', () => {
  it('renders honest empty Continue Studying state and fallback catalog stats for new guests', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('COMSATS Past Papers & Exam Prep');
    expect(screen.getByText(/recently viewed papers, quiz attempts, and saved GPA terms/i)).toBeTruthy();
    expect(screen.getByText(/Built-in catalog preview/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Load workflow preview/i })).toBeTruthy();
  });

  it('surfaces real saved study states for returning guests and resumes paper or quiz', () => {
    localStorage.setItem('pph_study_history', JSON.stringify([
      {
        id: 'act-paper-1',
        type: 'paper',
        paperId: 'fallback-csc211-terminal-2024',
        title: 'Data Structures — Sample Practice Paper A',
        subjectCode: 'CSC211',
        subjectName: 'Data Structures & Algorithms',
        term: 'Sample',
        year: 2024,
        timestamp: Date.now() - 1000
      },
      {
        id: 'act-quiz-1',
        type: 'quiz',
        title: 'Database Systems',
        subjectCode: 'CSC371',
        description: '4/5 correct',
        score: 4,
        totalQuestions: 5,
        timestamp: Date.now() - 5000
      }
    ]));
    localStorage.setItem('pph_gpa_semesters', JSON.stringify([
      { id: 'sem-1', label: 'Fall 2026', sgpa: 3.66, credits: 16 }
    ]));

    const onSelectPaper = vi.fn();
    const onNavigate = vi.fn();
    render(<Home onSelectPaper={onSelectPaper} onNavigate={onNavigate} />);

    const resumeCard = screen.getByRole('article', { name: 'Continue studying' });
    expect(screen.getByText(/Latest saved: Fall 2026/i)).toBeTruthy();
    fireEvent.click(within(resumeCard).getByRole('button', { name: /Data Structures — Sample Practice Paper A/i }));
    expect(onSelectPaper).toHaveBeenCalledWith(expect.objectContaining({
      id: 'fallback-csc211-terminal-2024',
      subjectCode: 'CSC211'
    }));

    fireEvent.click(within(resumeCard).getByRole('button', { name: /Database Systems/i }));
    expect(onNavigate).toHaveBeenCalledWith('quiz?code=CSC371');
  });

  it('updates Continue Studying cleanly for signed-in users and workspace switches', async () => {
    setStudentWorkspaceOwner(null);
    localStorage.setItem('pph_study_history', JSON.stringify([
      {
        id: 'guest-quiz',
        type: 'quiz',
        title: 'Guest Calculus Quiz',
        subjectCode: 'MTH104',
        description: '3/5 correct',
        timestamp: Date.now()
      }
    ]));

    const signedInUser = {
      id: 'user-1',
      email: 'ayesha@comsats.edu.pk',
      user_metadata: { full_name: 'Ayesha Khan' }
    };

    const { rerender } = render(<Home user={null} />);
    expect(screen.getByText(/Guest Calculus Quiz/i)).toBeTruthy();

    setStudentWorkspaceOwner(signedInUser.id);
    rerender(<Home user={signedInUser} />);

    await waitFor(() => {
      expect(screen.getByText(/Study workspace for Ayesha/i)).toBeTruthy();
      expect(screen.queryByText(/Guest Calculus Quiz/i)).toBeNull();
    });
  });

  it('supports unified course search selection via keyboard and form submit', async () => {
    const onSelectSubject = vi.fn();
    const onNavigate = vi.fn();
    render(<Home onSelectSubject={onSelectSubject} onNavigate={onNavigate} />);

    const input = screen.getByRole('combobox', { name: /Search by course code/i });
    fireEvent.focus(input);
    expect(screen.getByRole('listbox').textContent).not.toMatch(/\d+ papers/);
    fireEvent.change(input, { target: { value: 'csc 211' } });

    await waitFor(() => {
      expect(screen.getByRole('listbox', { name: 'Course suggestions' })).toBeTruthy();
    });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.submit(input.closest('form'));
    expect(onSelectSubject).toHaveBeenCalledWith(expect.objectContaining({ code: 'CSC211' }));

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'GPA' } });
    expect(within(screen.getByRole('listbox')).getAllByRole('option')[0].textContent).toContain('GPA & CGPA Calculator');
    fireEvent.blur(input, { relatedTarget: document.body });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.change(input, { target: { value: 'algorithms' } });
    fireEvent.submit(input.closest('form'));
    expect(onNavigate).toHaveBeenCalledWith('subjects?q=algorithms');
  });
});
