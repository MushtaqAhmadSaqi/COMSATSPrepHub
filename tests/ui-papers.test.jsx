import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Subjects from '../src/pages/Subjects/Subjects';
import SubjectPapers from '../src/pages/SubjectPapers/SubjectPapers';
import PaperView from '../src/pages/PaperView/PaperView';
import MathText from '../src/components/MathText/MathText';
import { ToastProvider } from '../src/utils/toast';

const mermaidInitializeMock = vi.fn();
const mermaidRenderMock = vi.fn(async (id) => ({
  svg: `<svg id="${id}" width="320" height="120" viewBox="0 0 320 120"><g><rect width="120" height="40" /><text x="10" y="24">Node A</text></g></svg>`
}));

vi.mock('mermaid', () => ({
  default: {
    initialize: (...args) => mermaidInitializeMock(...args),
    render: (...args) => mermaidRenderMock(...args)
  }
}));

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

beforeEach(() => {
  installMemoryStorage();
  mermaidInitializeMock.mockClear();
  mermaidRenderMock.mockClear();
  window.location.hash = '';
  Element.prototype.scrollIntoView = vi.fn();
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
  sessionStorage.clear();
  delete document.documentElement.dataset.readerFocus;
});

function renderWithToast(ui) {
  return render(<ToastProvider>{ui}</ToastProvider>);
}

describe('Phase 5 Past Papers Explorer & Reader', () => {
  it('Subjects renders department icons, level filters, list view toggle, and syncs filters to URL', async () => {
    window.location.hash = '#subjects';
    renderWithToast(<Subjects onSelectSubject={() => {}} onSelectPaper={() => {}} />);

    await waitFor(() => {
      expect(screen.getAllByText(/Data Structures/i).length).toBeGreaterThan(0);
    });

    const levelGroup = screen.getByRole('group', { name: /Filter subjects by academic level/i });
    fireEvent.click(within(levelGroup).getByRole('button', { name: /200-level/i }));

    await waitFor(() => {
      expect(window.location.hash).toContain('level=200');
    });

    fireEvent.click(screen.getByRole('button', { name: /List view/i }));
    await waitFor(() => {
      expect(document.querySelector('.subjects-list')).toBeTruthy();
      expect(window.location.hash).toContain('view=list');
    });
  });

  it('SubjectPapers collapses secondary filters on mobile, toggles view modes, URL filters, and bookmarks', async () => {
    window.location.hash = '#subject-papers?code=CSC211';
    renderWithToast(
      <SubjectPapers
        subject={{ name: 'Data Structures & Algorithms', code: 'CSC211', department: 'CS & IT' }}
        onBack={() => {}}
        onNavigate={() => {}}
        onViewPaper={() => {}}
      />
    );

    await waitFor(() => {
      expect(document.querySelector('.btn-bookmark-paper')).toBeTruthy();
    });

    const filtersToggle = screen.getByRole('button', { name: /Filters/i });
    expect(filtersToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(filtersToggle);
    expect(filtersToggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Card view/i }));
    await waitFor(() => {
      expect(window.location.hash).toContain('view=card');
    });

    const bookmarkBtn = document.querySelector('.btn-bookmark-paper');
    expect(bookmarkBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(bookmarkBtn);
    expect(bookmarkBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('PaperView supports Warm Paper, zoom scaling, Focus mode cleanup, Outline jump, hints, solutions, bookmarks, and notes', async () => {
    const paper = {
      id: 'phase5-test-paper',
      title: 'CSC211 Data Structures Midterm 2025',
      subjectName: 'Data Structures & Algorithms',
      subjectCode: 'CSC211',
      term: 'Midterm',
      semester: 'Fall',
      year: 2025,
      totalMarks: 25,
      isSample: true,
      questions: [
        {
          id: 'q-1',
          question_number: 1,
          marks: 10,
          question_text: 'Analyze binary search recurrence $T(n) = T(n/2) + O(1)$.',
          hint: 'Apply Master Theorem case 2.',
          solution_text: 'By Master Theorem, $T(n) = \\Theta(\\log n)$.'
        },
        {
          id: 'q-2',
          question_number: 2,
          marks: 15,
          question_text: 'Trace topological sort on a directed acyclic graph.',
          solution_text: 'Maintain in-degree counts with a FIFO queue.'
        }
      ]
    };

    const { unmount } = renderWithToast(<PaperView paper={paper} user={{ id: 'u1' }} authReady />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('CSC211 Data Structures Midterm 2025');
    });

    // Warm Paper + persistent prefs
    const warmBtn = screen.getByRole('button', { name: /Warm paper reading surface/i });
    fireEvent.click(warmBtn);
    const sheet = document.querySelector('.paperview-exam-sheet');
    expect(sheet.classList.contains('paperview-exam-sheet--warm')).toBe(true);
    expect(JSON.parse(localStorage.getItem('pph_reader_prefs')).surface).toBe('warm');

    // Zoom in updates CSS variable & readout
    fireEvent.click(screen.getByRole('button', { name: /Zoom in/i }));
    expect(screen.getByText('110%')).toBeTruthy();
    expect(sheet.style.getPropertyValue('--paper-zoom')).toBe('1.1');

    // Focus mode + Escape + unmount cleanup
    const focusBtn = screen.getByRole('button', { name: /Toggle focus reading mode/i });
    fireEvent.click(focusBtn);
    expect(document.documentElement.dataset.readerFocus).toBe('true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.documentElement.dataset.readerFocus).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: /Toggle focus reading mode/i }));
    expect(document.documentElement.dataset.readerFocus).toBe('true');

    // Hint & Solution disclosures
    fireEvent.click(screen.getByRole('button', { name: /Show hint/i }));
    expect(screen.getByText(/Master Theorem case 2/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Show solution/i })[0]);
    expect(screen.getByRole('region', { name: /Solution for Question 1/i })).toBeTruthy();

    // Outline jump navigation
    const outlineToggle = screen.getByRole('button', { name: /Toggle question outline/i });
    fireEvent.click(outlineToggle);
    const outlineItems = document.querySelectorAll('.paperview-outline-btn-item');
    expect(outlineItems.length).toBe(2);
    fireEvent.click(outlineItems[1]);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

    // Bookmark & Notes selectors compatible with ui-guest-audit
    const bookmarkBtn = document.querySelector('.paperview-btn-secondary[aria-pressed]');
    expect(bookmarkBtn).toBeTruthy();
    fireEvent.click(bookmarkBtn);
    expect(bookmarkBtn.getAttribute('aria-pressed')).toBe('true');

    const notesBtn = document.querySelector('.paperview-btn-secondary[aria-expanded]');
    expect(notesBtn).toBeTruthy();
    fireEvent.click(notesBtn);
    const textarea = screen.getByRole('textbox', { name: /Personal study notes for this past paper/i });
    fireEvent.change(textarea, { target: { value: 'Revise Master Theorem cases' } });
    fireEvent.click(screen.getByRole('button', { name: /Save notes/i }));
    expect(localStorage.getItem('pph_paper_notes')).toContain('Revise Master Theorem cases');

    unmount();
    expect(document.documentElement.dataset.readerFocus).toBeUndefined();
  });

  it('PaperView renders explicit EmptyState when no paper is selected and supports scripts/sample-paper.json format', async () => {
    const emptyRender = renderWithToast(<PaperView onNavigate={() => {}} />);
    expect(screen.getByText(/No past paper selected/i)).toBeTruthy();
    emptyRender.unmount();

    const sampleJson = JSON.parse(
      readFileSync(resolve(process.cwd(), 'scripts/sample-paper.json'), 'utf8')
    );
    renderWithToast(
      <PaperView
        paper={{ ...sampleJson, id: 'sample-json-1', isSample: true }}
        user={{ id: 'u1' }}
        authReady
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(sampleJson.title);
      expect(document.querySelectorAll('.paperview-question-card').length).toBe(sampleJson.questions.length);
    });
  });
});

describe('Phase 5 Math, Diagram, Table, Code, and RTL Regression Suite', () => {
  it('renders matrices, fractions, integrals, superscripts/subscripts, and cases via KaTeX without errors', () => {
    const expr = [
      'Inline $x_{ij}^{2} + y_{k}^{n}$ expression.',
      '',
      '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} + \\int_0^{\\infty} \\frac{e^{-x}}{x+1} \\, dx = \\begin{cases} 1 & x > 0 \\\\ 0 & x \\le 0 \\end{cases}$$'
    ].join('\n');

    render(<MathText text={expr} />);

    expect(document.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    const displayBox = document.querySelector('.math-display-container');
    expect(displayBox).toBeTruthy();
    expect(displayBox.getAttribute('tabindex')).toBe('0');
    expect(document.querySelector('.math-render-fallback')).toBeNull();
  });

  it('wraps wide Markdown tables and fenced code blocks cleanly', () => {
    const content = [
      '| Col1 | Col2 | Col3 | Col4 | Col5 |',
      '| --- | --- | --- | --- | --- |',
      '| A | B | C | D | E |',
      '',
      '```cpp',
      'int sum = 0;',
      '```'
    ].join('\n');

    render(<MathText text={content} />);
    const tableWrap = document.querySelector('.table-scroll-container');
    expect(tableWrap).toBeTruthy();
    expect(tableWrap.getAttribute('tabindex')).toBe('0');
    expect(document.querySelector('.code-block-card')).toBeTruthy();
    expect(document.querySelector('.btn-copy-code')).toBeTruthy();
  });

  it('renders Mermaid diagrams with strict securityLevel inside scrollable region', async () => {
    const diagram = ['```mermaid', 'graph TD', '  A[Start] --> B[End]', '```'].join('\n');
    render(<MathText text={diagram} />);

    await waitFor(() => {
      expect(mermaidInitializeMock).toHaveBeenCalledWith(expect.objectContaining({ securityLevel: 'strict' }));
      const svgHost = document.querySelector('.mermaid-svg-container[tabindex="0"]');
      expect(svgHost).toBeTruthy();
      expect(svgHost.querySelector('svg')).toBeTruthy();
    });
  });

  it('safely falls back to plain text for malformed LaTeX and preserves Urdu RTL + math', () => {
    const { container } = render(
      <div>
        <MathText text={'$$\\frac{1}{$$'} />
        <div className="urdu-text" dir="rtl">
          <MathText text={'توانائی کا فارمولا $E = mc^2$ ہے اور مکمل سوال حل کریں۔'} />
        </div>
      </div>
    );

    expect(container.querySelector('.math-render-fallback')).toBeTruthy();
    expect(container.querySelector('.urdu-text')?.getAttribute('dir')).toBe('rtl');
    expect(container.querySelector('.urdu-text')?.textContent).toContain('توانائی کا فارمولا');
    expect(container.querySelector('.urdu-text .katex')).toBeTruthy();
  });
});
