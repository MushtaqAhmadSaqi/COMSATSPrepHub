import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../src/utils/toast';
import GpaCalculatorPage from '../src/pages/GpaCalculator/GpaCalculator';

vi.mock('../src/services/supabase', () => ({
  authHelper: {
    getAccessToken: vi.fn().mockResolvedValue('mock-access-token'),
  },
}));

function installMemoryStorage() {
  const store = new Map();
  const storage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  return storage;
}

function renderGpa() {
  return render(
    <ToastProvider>
      <GpaCalculatorPage />
    </ToastProvider>
  );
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
    dispatchEvent: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('COMSATS GPA & CGPA Calculator UI', () => {
  it('computes weighted SGPA, single-course SGPA, retake CGPA, invalid credits, empty state, and 8+ course rows', () => {
    renderGpa();

    // Single course: 3 cr A = 4.00
    const grade1 = screen.getByLabelText('Course 1 grade');
    fireEvent.change(grade1, { target: { value: 'A' } });
    expect(screen.getAllByText('4.00').length).toBeGreaterThan(0);

    // Unequal credits via stepper + selection: Course 1 (3 cr A=4.00) + Course 2 (1 cr B=3.00) -> 3.75
    fireEvent.click(screen.getByRole('button', { name: /Add course/i }));
    const dec2 = screen.getByRole('button', { name: /Decrease Course 2 credits/i });
    fireEvent.click(dec2);
    fireEvent.click(dec2);
    expect(screen.getByLabelText('Course 2 credit hours').value).toBe('1');
    fireEvent.change(screen.getByLabelText('Course 2 grade'), { target: { value: 'B' } });
    expect(screen.getAllByText('3.75').length).toBeGreaterThan(0);

    // Invalid credits via direct numeric keyboard input
    const cr2 = screen.getByLabelText('Course 2 credit hours');
    fireEvent.change(cr2, { target: { value: '0' } });
    expect(cr2.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Credits must be a whole number between 1 and 6/i)).toBeTruthy();

    fireEvent.change(cr2, { target: { value: '2.5' } });
    expect(cr2.getAttribute('aria-invalid')).toBe('true');

    // Remove Course 2 -> verify 3 cr D -> A retake with 30 prior credits @ 2.50 yields 2.80 CGPA
    fireEvent.click(screen.getByRole('button', { name: /Remove Course 2/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Include previous semesters in CGPA calculation/i }));
    fireEvent.change(screen.getByLabelText('Current CGPA'), { target: { value: '2.50' } });
    fireEvent.change(screen.getByLabelText('Completed credit hours'), { target: { value: '30' } });
    fireEvent.click(screen.getByLabelText(/Repeating a previous grade/i));
    fireEvent.change(screen.getByLabelText(/Previous replaced grade for Course 1/i), { target: { value: 'D' } });
    expect(screen.getAllByText('2.80').length).toBeGreaterThan(0);

    // Delete final row -> graceful empty state
    fireEvent.click(screen.getByRole('button', { name: /Remove Course 1/i }));
    expect(screen.getByText(/No courses added yet/i)).toBeTruthy();

    // Add 8 courses with long titles
    for (let i = 1; i <= 8; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Add course/i }));
      fireEvent.change(screen.getByLabelText(`Course ${i} name, optional`), {
        target: { value: `CSC${400 + i} Advanced Distributed Computing and Parallel Architectures ${i}` },
      });
      fireEvent.change(screen.getByLabelText(`Course ${i} grade`), { target: { value: 'A-' } });
    }
    expect(document.querySelectorAll('.grade-workspace__course-row').length).toBe(8);
    expect(screen.getAllByText('3.66').length).toBeGreaterThan(0);
  });

  it('supports Target CGPA projections (achievable, impossible, achieved, and mode switching)', () => {
    renderGpa();
    fireEvent.click(screen.getByRole('tab', { name: /Target CGPA/i }));

    // Achievable: 3.00 over 60 cr -> target 3.20 over 2 sems x 15 cr (30 cr) => required 3.60
    fireEvent.change(screen.getByLabelText('Current CGPA'), { target: { value: '3.00' } });
    fireEvent.change(screen.getByLabelText('Completed credit hours'), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText('Target CGPA', { selector: 'input' }), { target: { value: '3.20' } });
    expect(screen.getAllByText('3.60').length).toBeGreaterThan(0);

    // Switch to total credits mode & trigger impossible target (> 4.00)
    fireEvent.change(screen.getByLabelText(/Plan remaining credits by/i), { target: { value: 'credits' } });
    fireEvent.change(screen.getByLabelText('Total remaining credit hours'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('Target CGPA', { selector: 'input' }), { target: { value: '3.95' } });
    expect(screen.getByText('Target exceeds 4.00')).toBeTruthy();

    // Trigger achieved target: 3.85 over 60 cr yields 3.08 even with 0.00 across 15 remaining cr -> target 2.80 secured
    fireEvent.change(screen.getByLabelText('Current CGPA'), { target: { value: '3.85' } });
    fireEvent.change(screen.getByLabelText('Target CGPA', { selector: 'input' }), { target: { value: '2.80' } });
    expect(screen.getByText('Target secured')).toBeTruthy();
  });

  it('computes sessional + lab course estimates, applies to semester courses, and calculates NTS NAT aggregate', () => {
    renderGpa();

    // Sessional + lab estimator
    fireEvent.click(screen.getByRole('tab', { name: /Subject marks/i }));
    fireEvent.change(screen.getByLabelText('Subject name'), { target: { value: 'Software Engineering' } });
    fireEvent.click(screen.getByRole('switch', { name: /Include 1-credit lab marks/i }));
    fireEvent.change(screen.getByLabelText('Quizzes obtained out of 15'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Assignments obtained out of 10'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Midterm obtained out of 25'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Final exam obtained out of 50'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('Lab assignment obtained marks'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Lab midterm obtained marks'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Lab final obtained marks'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('Credit hours'), { target: { value: '4' } });

    expect(screen.getAllByText('85%').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Add to semester courses/i }));
    expect(screen.getByLabelText('Course 1 name, optional').value).toBe('Software Engineering');
    expect(screen.getByLabelText('Course 1 grade').value).toBe('A');

    // NTS NAT aggregate
    fireEvent.click(screen.getByRole('tab', { name: /NAT aggregate/i }));
    const groups = document.querySelectorAll('.grade-workspace__nat-group');
    expect(groups.length).toBe(3);
    fireEvent.change(within(groups[0]).getByLabelText('Obtained marks'), { target: { value: '990' } });
    fireEvent.change(within(groups[1]).getByLabelText('Obtained marks'), { target: { value: '880' } });
    fireEvent.change(within(groups[2]).getByLabelText('Obtained marks'), { target: { value: '80' } });
    expect(screen.getAllByText('81.00%').length).toBeGreaterThan(0);
  });

  it('stages mocked OCR scans for explicit confirmation, handles errors with Dismiss, and supports Discard', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    renderGpa();

    // Seed manual Course 1 so we prove failed or discarded OCR scans never overwrite user work
    fireEvent.change(screen.getByLabelText('Course 1 name, optional'), { target: { value: 'Existing Course' } });
    fireEvent.change(screen.getByLabelText('Course 1 grade'), { target: { value: 'B+' } });

    const uploadInput = screen.getByLabelText('Upload a subject marks screenshot');

    const getScanErrorAlert = () => document.querySelector('.grade-workspace__scan-error[role="alert"]');

    // 1. Invalid MIME type shows inline error alert + Dismiss
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(uploadInput, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(getScanErrorAlert()).toBeTruthy();
    });
    const alert1 = getScanErrorAlert();
    expect(alert1.textContent).toContain('Upload a PNG, JPEG, or WebP screenshot.');
    fireEvent.click(within(alert1).getByRole('button', { name: /Dismiss/i }));
    expect(getScanErrorAlert()).toBeNull();

    // 2. HTTP 503 OCR outage leaves Existing Course untouched and surfaces Dismiss alert
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({ error: 'AI OCR provider unavailable' }),
    });
    const png1 = new File(['png-bytes'], 'cuonline.png', { type: 'image/png' });
    fireEvent.change(uploadInput, { target: { files: [png1] } });
    await waitFor(() => {
      expect(getScanErrorAlert()).toBeTruthy();
    });
    const alert2 = getScanErrorAlert();
    expect(alert2.textContent).toContain('AI OCR provider unavailable');
    expect(screen.getByLabelText('Course 1 name, optional').value).toBe('Existing Course');

    // 3. HTTP 200 stages pendingScan without modifying courses until user confirms; Discard leaves work intact
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        subjectName: 'Database Systems',
        creditHours: 4,
        theory: {
          quizzes: [{ obtained: 13.5, total: 15 }],
          assignments: [{ obtained: 9, total: 10 }],
          mid: { obtained: 22.5, total: 25 },
          final: { obtained: 45, total: 50 },
        },
      }),
    });
    const png2 = new File(['png-bytes-2'], 'db-marks.png', { type: 'image/png' });
    fireEvent.change(uploadInput, { target: { files: [png2] } });

    const reviewSubjectInput = await screen.findByLabelText('Review detected subject name');
    expect(reviewSubjectInput.value).toBe('Database Systems');
    // Courses still have only 1 row until confirmed
    expect(document.querySelectorAll('.grade-workspace__course-row').length).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: /Discard/i }));
    expect(screen.queryByLabelText('Review detected subject name')).toBeNull();
    expect(document.querySelectorAll('.grade-workspace__course-row').length).toBe(1);

    // 4. Confirming Add subject to semester appends Database Systems cleanly
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        subjectName: 'Database Systems',
        creditHours: 4,
        theory: {
          quizzes: [{ obtained: 13.5, total: 15 }],
          assignments: [{ obtained: 9, total: 10 }],
          mid: { obtained: 22.5, total: 25 },
          final: { obtained: 45, total: 50 },
        },
      }),
    });
    fireEvent.change(uploadInput, { target: { files: [png2] } });
    await screen.findByLabelText('Review detected subject name');
    fireEvent.click(screen.getByRole('button', { name: /Add subject to semester/i }));

    await waitFor(() => {
      expect(document.querySelectorAll('.grade-workspace__course-row').length).toBe(2);
    });
    expect(screen.getByLabelText('Course 2 name, optional').value).toBe('Database Systems');
    expect(screen.getByLabelText('Course 2 credit hours').value).toBe('4');
    expect(screen.getByLabelText('Course 2 grade').value).toBe('A');
  });

  it('recovers weighted saved history with legacy strings and skips incomplete entries', () => {
    localStorage.setItem('pph_gpa_semesters', JSON.stringify([
      { id: 'one', label: 'Fall', sgpa: '3.33', credits: '3' },
      { id: 'two', label: 'Spring', sgpa: 4, credits: 2 },
      { id: 'bad', label: 'Missing grade', sgpa: null, credits: 15 },
    ]));
    renderGpa();
    expect(screen.getByText('2 semesters · 5 cr · 3.60 weighted CGPA')).toBeTruthy();
    expect(screen.queryByText('Missing grade')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Use saved history in CGPA/i }));
    expect(screen.getByLabelText('Current CGPA').value).toBe('3.60');
    expect(screen.getByLabelText('Completed credit hours').value).toBe('5');
  });

  it('persists semester GPA history across remounts and loads history into CGPA calculation', () => {
    const firstRender = renderGpa();
    fireEvent.change(screen.getByLabelText('Course 1 grade'), { target: { value: 'A-' } });
    fireEvent.change(screen.getByLabelText('Semester label'), { target: { value: 'Fall 2026' } });
    fireEvent.click(screen.getByRole('button', { name: /Save 3\.66/i }));

    expect(screen.getByText('Fall 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Use saved history in CGPA/i })).toBeTruthy();

    // Unmount and remount to verify localStorage persistence recovery
    firstRender.unmount();
    renderGpa();
    expect(screen.getByText('Fall 2026')).toBeTruthy();

    // One-click apply saved history populates previous CGPA & credits
    fireEvent.click(screen.getByRole('button', { name: /Use saved history in CGPA/i }));
    expect(screen.getByLabelText('Current CGPA').value).toBe('3.66');
    expect(screen.getByLabelText('Completed credit hours').value).toBe('3');
  });
});
