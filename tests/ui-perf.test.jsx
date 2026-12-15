import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const { fetchSubjectsSpy, fetchPapersSpy } = vi.hoisted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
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
  }
  return {
    fetchSubjectsSpy: vi.fn().mockResolvedValue([]),
    fetchPapersSpy: vi.fn().mockResolvedValue([]),
  };
});

vi.mock('../src/services/papersService', () => ({
  fetchSubjectsFromSupabase: fetchSubjectsSpy,
  fetchAllPapersFromSupabase: fetchPapersSpy,
  clearPapersCache: vi.fn(),
  getPaperById: vi.fn(),
  getPapersForCourse: vi.fn().mockResolvedValue([]),
}));

vi.mock('../src/services/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      signOut: vi.fn().mockResolvedValue({}),
    },
  },
  authHelper: {
    getAccessToken: vi.fn().mockResolvedValue(null),
  },
}));

import App from '../src/App';
import MathText from '../src/components/MathText/MathText';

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
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
  window.location.hash = '';
  vi.clearAllMocks();
});

describe('Phase 9 performance & route initialization regressions', () => {
  it('mounts a deep-linked route (#faq) directly without flashing Home or fetching Home catalog stats', async () => {
    window.location.hash = '#faq';
    render(<App />);

    // Home hero search must never mount when deep-linked directly to #faq
    expect(screen.queryByText(/COMSATS Past Papers & Exam Prep/i)).toBeNull();
    expect(fetchSubjectsSpy).not.toHaveBeenCalled();
    expect(fetchPapersSpy).not.toHaveBeenCalled();

    // Lazy FAQ page resolves
    const h1 = await screen.findByRole('heading', { level: 1, name: /FAQ & Contact Us/i });
    expect(h1).toBeTruthy();
  });

  it('memoizes MathText and preserves mathematical rendering stability across parent state changes', () => {
    expect(MathText.$$typeof).toBe(Symbol.for('react.memo'));

    function ParentWrapper({ count, formula }) {
      return (
        <div data-count={count}>
          <MathText text={formula} />
        </div>
      );
    }

    const formula = 'Compute $x^2 + y^2 = r^2$ carefully.';
    const { container, rerender } = render(<ParentWrapper count={1} formula={formula} />);
    const firstKatexNode = container.querySelector('.katex');
    expect(firstKatexNode).toBeTruthy();

    rerender(<ParentWrapper count={2} formula={formula} />);
    expect(container.querySelector('.katex')).toBe(firstKatexNode);
  });
});
