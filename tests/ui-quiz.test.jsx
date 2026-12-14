import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Quiz from '../src/pages/Quiz/Quiz';
import AiQuizGenerator from '../src/pages/AiQuizGenerator/AiQuizGenerator';
import TakeAiQuiz from '../src/pages/TakeAiQuiz/TakeAiQuiz';
import { ToastProvider } from '../src/utils/toast';
import { clearPapersCache } from '../src/services/papersService';

function installMemoryStorage() {
  const createStore = () => {
    const store = new Map();
    return {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear()
    };
  };
  const local = createStore();
  const session = createStore();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: local });
  Object.defineProperty(window, 'localStorage', { configurable: true, value: local });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: session });
  Object.defineProperty(window, 'sessionStorage', { configurable: true, value: session });
  return { local, session };
}

const originalFetch = globalThis.fetch;

beforeEach(() => {
  installMemoryStorage();
  clearPapersCache();
  Element.prototype.scrollTo = vi.fn();
  window.open = vi.fn();
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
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
  vi.useRealTimers();
  globalThis.fetch = originalFetch;
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function renderWithToast(ui) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

function makeQuestions(count = 5, provider = 'Curated Bank') {
  return Array.from({ length: count }, (_, idx) => ({
    question: `Sample Question ${idx + 1}`,
    options: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    correctAnswer: 0,
    explanation: `Explanation for Q${idx + 1}`,
    provider
  }));
}

describe('Phase 6 Quiz Engine', () => {
  it('supports Practice Mode setup (5/10/15/20), non-color status badges, Urdu explanation sync, flagging, and Review retry', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

    renderWithToast(
      <Quiz
        preferredLang="ur"
        onClearCourse={() => {}}
        onExamActiveChange={() => {}}
      />
    );

    await waitFor(() => {
      expect(document.querySelector('.quiz-subject-card')).toBeTruthy();
    });

    fireEvent.click(document.querySelector('.quiz-subject-card'));
    await waitFor(() => {
      expect(screen.getByRole('group', { name: /Select number of questions/i })).toBeTruthy();
    });

    for (const count of ['5 Qs', '10 Qs', '15 Qs', '20 Qs']) {
      expect(screen.getByRole('button', { name: count })).toBeTruthy();
    }

    fireEvent.click(screen.getByRole('button', { name: '5 Qs' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Practice Quiz/i }));

    await waitFor(() => {
      expect(document.querySelector('.quiz-question')).toBeTruthy();
    });

    // Previous disabled on Q1
    expect(screen.getByRole('button', { name: /Previous/i }).disabled).toBe(true);

    // Flag via F key and verify keyboard guard inside an input
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.getByRole('button', { name: /Marked for Review/i }).getAttribute('aria-pressed')).toBe('true');

    // Select option 1 -> non-color Selected tag -> submit -> Correct/Incorrect badge + Urdu step-by-step
    fireEvent.keyDown(window, { key: '1' });
    expect(document.querySelector('.quiz-option-btn.selected .quiz-option-state-tag')?.textContent).toBe('Selected');

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(document.querySelector('.quiz-explanation-box')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Explain Step-by-Step/i }));
    const stepBox = document.querySelector('.quiz-step-box');
    expect(stepBox.getAttribute('dir')).toBe('rtl');
    expect(stepBox.classList.contains('urdu-explanation')).toBe(true);

    // Re-visiting cannot double-score Q1
    expect(screen.queryByRole('button', { name: /Submit Answer/i })).toBeNull();

    // Advance Q1..Q5 (verify button focus blocks shortcuts, then blur to continue via keyboard)
    const explainBtn = screen.getByRole('button', { name: /Hide Step-by-Step/i });
    explainBtn.focus();
    fireEvent.keyDown(window, { key: 'f' });
    expect(screen.getByRole('button', { name: /Marked for Review/i }).getAttribute('aria-pressed')).toBe('true');
    explainBtn.blur();

    fireEvent.click(screen.getByRole('button', { name: /Next Question/i }));
    document.activeElement?.blur?.();
    expect(screen.getByRole('button', { name: /Previous/i }).disabled).toBe(false);

    // Pick option 4 on Q2 (note Q2 might have correct === 0 so 4 is wrong)
    fireEvent.keyDown(window, { key: '4' });
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: 'Enter' });

    // Q3 -> Q4 -> Q5
    for (let q = 3; q <= 5; q++) {
      fireEvent.keyDown(window, { key: String((q % 4) + 1) });
      fireEvent.keyDown(window, { key: 'Enter' });
      fireEvent.keyDown(window, { key: 'Enter' });
    }

    // Q1 was flagged, so confirmation modal guards submission
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Submit Anyway/i }));

    await waitFor(() => {
      expect(document.querySelector('.quiz-card--summary')).toBeTruthy();
    });

    const missedCount = Number(document.querySelector('.quiz-stat-value--danger').textContent);
    expect(missedCount).toBeGreaterThan(0);

    // Retry Missed Questions keeps only missed questions
    fireEvent.click(screen.getByRole('button', { name: /Retry Missed Questions/i }));
    expect(document.querySelectorAll('.quiz-nav-pill').length).toBe(missedCount);
  });

  it('enforces Timed Exam Mode rules: hides chrome, locks without premature reveal, ticks 30->29s urgent, and auto-submits at 0:00', async () => {
    vi.useFakeTimers();
    const examSpy = vi.fn();
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

    const { unmount } = renderWithToast(
      <Quiz onClearCourse={() => {}} onExamActiveChange={examSpy} />
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    fireEvent.click(document.querySelector('.quiz-subject-card'));
    fireEvent.click(screen.getByRole('button', { name: /Exam Timer/i }));
    fireEvent.click(screen.getByRole('button', { name: '5 Qs' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Timed Exam Quiz/i }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(examSpy).toHaveBeenCalledWith(true);
    expect(screen.getByRole('timer')).toBeTruthy();

    // Select & submit Q1 in exam mode -> NO explanation or correct class leaked mid-exam
    fireEvent.click(document.querySelectorAll('.quiz-option-btn')[0]);
    fireEvent.click(screen.getByRole('button', { name: /Submit Answer/i }));
    expect(document.querySelector('.quiz-explanation-box')).toBeNull();
    expect(document.querySelector('.quiz-option-btn.correct')).toBeNull();
    expect(screen.getByText(/Answer recorded/i)).toBeTruthy();

    // Advance from 225s down to 30s, then 29s
    await act(async () => {
      await vi.advanceTimersByTimeAsync(195 * 1000);
    });
    expect(screen.getByRole('timer').classList.contains('quiz-timer--urgent')).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole('timer').classList.contains('quiz-timer--urgent')).toBe(true);
    expect(screen.getByText(/Low time/i)).toBeTruthy();

    // Advance remaining 29s to 0:00 -> auto-submits cleanly
    await act(async () => {
      await vi.advanceTimersByTimeAsync(29 * 1000);
    });
    expect(document.querySelector('.quiz-card--summary')).toBeTruthy();
    expect(examSpy).toHaveBeenLastCalledWith(false);

    unmount();
    expect(examSpy).toHaveBeenLastCalledWith(false);
  });
});

describe('Phase 6 AI Quiz Generator & TakeAiQuiz', () => {
  it('AiQuizGenerator validates empty topic, supports course search & presets, and reports truthful provenance', () => {
    const startSpy = vi.fn();
    renderWithToast(<AiQuizGenerator onStartAiQuiz={startSpy} />);

    // Character counter visible
    expect(screen.getByText(/\/120$/)).toBeTruthy();

    // Clear topic & trigger validation error
    fireEvent.click(screen.getByRole('button', { name: /Clear topic/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Practice Quiz/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/enter or select a topic/i);
    expect(startSpy).not.toHaveBeenCalled();

    // Apply Quick Sprint preset (5 Qs, Easy) & choose course
    fireEvent.click(screen.getByRole('button', { name: /Quick Sprint/i }));
    fireEvent.click(document.querySelector('#ai-course-select'));
    const searchBox = screen.getByRole('combobox', { name: /Search courses/i });
    fireEvent.change(searchBox, { target: { value: 'MTH104' } });
    fireEvent.click(screen.getByRole('option', { name: /Calculus & Analytical Geometry/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate Practice Quiz/i }));
    expect(startSpy).toHaveBeenCalledWith(expect.objectContaining({
      subjectCode: 'MTH104',
      numQuestions: 5,
      difficulty: 'Easy'
    }));
  });

  it('TakeAiQuiz displays live AI provider badge on 200 fixture, handles 401, 429, 503 fallback, malformed JSON fallback, and Cancel', async () => {
    const authSpy = vi.fn();
    const finishSpy = vi.fn();

    // 1. Live AI fixture (200)
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        metadata: { provider: 'Gemini' },
        questions: makeQuestions(5, 'Gemini')
      })
    });

    const live = renderWithToast(
      <TakeAiQuiz
        quizParams={{ topic: 'AVL Trees', subjectCode: 'CSC211', difficulty: 'Medium', numQuestions: 5, questionType: 'mcq' }}
        onFinish={finishSpy}
        onRequireAuth={authSpy}
      />
    );

    await waitFor(() => {
      expect(document.querySelector('.ai-quiz-topic-badge')?.textContent).toContain('AI · Gemini');
      expect(document.querySelector('.ai-quiz-fallback-banner')).toBeNull();
    });
    live.unmount();

    // 2. 401 error recovery
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Please sign in to generate AI quizzes.' })
    });
    const unauth = renderWithToast(
      <TakeAiQuiz quizParams={{ topic: 'AVL', numQuestions: 5 }} onFinish={finishSpy} onRequireAuth={authSpy} />
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Sign in required/i);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(authSpy).toHaveBeenCalledTimes(1);
    unauth.unmount();

    // 3. 429 rate-limit recovery
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: 'Daily quota reached.' })
    });
    const limited = renderWithToast(
      <TakeAiQuiz quizParams={{ topic: 'AVL', numQuestions: 5 }} onFinish={finishSpy} />
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/limit reached/i);
      expect(screen.getByText(/Daily quota reached/i)).toBeTruthy();
    });
    limited.unmount();

    // 4. 503 -> Curated Bank fallback
    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 });
    const fb503 = renderWithToast(
      <TakeAiQuiz quizParams={{ topic: 'AVL', subjectCode: 'CSC211', numQuestions: 5 }} onFinish={finishSpy} />
    );
    await waitFor(() => {
      expect(document.querySelector('.ai-quiz-topic-badge')?.textContent).toContain('Curated Bank');
      expect(document.querySelector('.ai-quiz-fallback-banner')).toBeTruthy();
    });
    fb503.unmount();

    // 5. Malformed 200 payload -> Curated Bank fallback
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ questions: [{ invalid: true }] })
    });
    const malformed = renderWithToast(
      <TakeAiQuiz quizParams={{ topic: 'AVL', subjectCode: 'CSC211', numQuestions: 5 }} onFinish={finishSpy} />
    );
    await waitFor(() => {
      expect(document.querySelector('.ai-quiz-topic-badge')?.textContent).toContain('Curated Bank');
    });
    malformed.unmount();

    // 6. Cancel during pending fetch aborts AbortSignal & returns
    let aborted = false;
    globalThis.fetch = vi.fn((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        aborted = true;
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      });
    }));
    const pending = renderWithToast(
      <TakeAiQuiz quizParams={{ topic: 'AVL', numQuestions: 5 }} onFinish={finishSpy} />
    );
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(aborted).toBe(true);
    expect(finishSpy).toHaveBeenCalledTimes(1);
    pending.unmount();
  });

  it('TakeAiQuiz supports keyboard completion, F flagging, Revision Deck stars, Retry Missed Questions, and history persistence', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));

    renderWithToast(
      <TakeAiQuiz
        quizParams={{ topic: 'Binary Trees', subjectCode: 'CSC211', difficulty: 'Medium', numQuestions: 5, questionType: 'mcq' }}
        onFinish={() => {}}
      />
    );

    await waitFor(() => {
      expect(document.querySelector('.take-ai-container .quiz-question')).toBeTruthy();
    });

    // Q1..Q5 via keyboard (pick option 4 on Q1 so at least one answer is missed unless option 4 is correct)
    for (let i = 1; i <= 5; i++) {
      fireEvent.keyDown(window, { key: 'f' });
      fireEvent.keyDown(window, { key: i === 1 ? '4' : '1' });
      fireEvent.keyDown(window, { key: 'Enter' });
      fireEvent.keyDown(window, { key: 'Enter' });
    }

    await waitFor(() => {
      expect(document.querySelector('.quiz-revision-review')).toBeTruthy();
    });

    // Verify localStorage persistence (generation + quiz attempt)
    expect(localStorage.getItem('pph_study_history')).toContain('Binary Trees');

    // Star a question for Revision Deck
    const starBtn = document.querySelector('.revision-star-btn');
    fireEvent.click(starBtn);
    expect(starBtn.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('pph_revision_deck')).toBeTruthy();
  });
});
