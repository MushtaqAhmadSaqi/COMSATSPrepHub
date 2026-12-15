import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Dashboard from '../src/pages/Dashboard/Dashboard';
import { getRecentActivity, setStudentWorkspaceOwner } from '../src/utils/studyTracker';

const { requests, removeChannel } = vi.hoisted(() => ({ requests: new Map(), removeChannel: vi.fn() }));
vi.mock('../src/services/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from() {
      let owner;
      return {
        select() { return this; },
        eq(key, id) { owner = id; return this; },
        order() { return this; },
        limit() {
          return new Promise(resolve => {
            requests.set(owner, resolve);
          });
        }
      };
    },
    channel() {
      return { on() { return this; }, subscribe() { return this; } };
    },
    removeChannel
  }
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps account activity scoped to the active workspace and cleans up the old subscription', async () => {
  const storage = new Map();
  const memory = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  vi.stubGlobal('localStorage', memory);

  setStudentWorkspaceOwner('first');
  const { rerender } = render(<Dashboard user={{ id: 'first' }} />);
  expect(screen.queryByText('Sample activity')).toBeNull();

  act(() => {
    setStudentWorkspaceOwner('second');
    rerender(<Dashboard user={{ id: 'second' }} />);
  });
  expect(removeChannel).toHaveBeenCalledOnce();

  const item = title => ({ id: title, title, type: 'paper', created_at: '2026-12-15T00:00:00Z' });
  await act(async () => {
    requests.get('first')({ data: [item('Old account result')], error: null });
    requests.get('second')({ data: [item('Current account result')], error: null });
  });
  expect(screen.getByText('Current account result')).toBeTruthy();
  expect(screen.queryByText('Old account result')).toBeNull();
  expect(getRecentActivity().map(entry => entry.title)).toEqual(['Current account result']);
});
