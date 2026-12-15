import React from 'react';
import { expect, it, vi, afterEach, onTestFinished } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import CommandPalette from '../src/components/CommandPalette/CommandPalette';
import { clearPapersCache } from '../src/services/papersService';

const { from, limit } = vi.hoisted(() => ({ from: vi.fn(), limit: vi.fn() }));
vi.mock('../src/services/supabase', () => ({ supabase: { from }, isSupabaseConfigured: true }));

afterEach(() => {
  cleanup();
  clearPapersCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('reuses in-flight catalog reads after dismissal and waits for typing before loading papers', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const pending = Promise.withResolvers();
  const requests = [];
  from.mockImplementation(() => ({
    select(fields) {
      requests.push(fields);
      return this;
    },
    order() { return this; },
    limit,
    retry: () => pending.promise
  }));
  limit.mockReturnThis();
  const palette = open => <CommandPalette isOpen={open} onClose={() => {}} />;
  const { container, rerender } = render(palette(false));
  // jsdom has no layout or scrollIntoView. Keep the stub local to this fixture.
  const scroll = HTMLElement.prototype.scrollIntoView;
  onTestFinished(() => {
    if (scroll) HTMLElement.prototype.scrollIntoView = scroll;
    else delete HTMLElement.prototype.scrollIntoView;
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  rerender(palette(true));
  rerender(palette(false));
  rerender(palette(true));
  expect(requests).toEqual(['subject_code, subject_name']);
  const input = container.querySelector('input');
  fireEvent.change(input, { target: { value: 'ZXC999' } });
  await waitFor(() => expect(limit).toHaveBeenCalledWith(400));
  pending.resolve({ data: [{ id: 'test', subject_code: 'ZXC999', subject_name: 'Test catalog', title: 'Test exam' }] });
  await waitFor(() => expect(container.querySelector('.cmd-palette__item--selected')?.textContent).toContain('Test catalog'));
  expect(container.textContent).toContain('Test exam');
  expect(requests).toHaveLength(2);
  expect(from.mock.calls.every(([table]) => table === 'past_papers')).toBe(true);
});
