import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import IconButton from '../src/components/ui/IconButton';
import EmptyState from '../src/components/ui/EmptyState';
import ErrorState from '../src/components/ui/ErrorState';
import Modal from '../src/components/ui/Modal';
import { SkeletonCard } from '../src/components/ui/Skeleton';

afterEach(cleanup);

it('keeps icon buttons named and prevents activation while busy or disabled', () => {
  const onClick = vi.fn();
  const button = <IconButton label="Save" icon="bookmark" onClick={onClick} />;
  const { rerender } = render(React.cloneElement(button, { busy: true }));
  const control = screen.getByRole('button', { name: 'Save' });
  expect(control.type).toBe('button');
  expect(control.getAttribute('aria-busy')).toBe('true');
  expect(control.disabled).toBe(true);
  fireEvent.click(control);
  rerender(React.cloneElement(button, { disabled: true }));
  fireEvent.click(control);
  expect(onClick).not.toHaveBeenCalled();
  rerender(button);
  fireEvent.click(control);
  expect(onClick).toHaveBeenCalledOnce();
});

it('exposes one page title and only actionable empty-state controls', () => {
  const onAction = vi.fn();
  const { rerender } = render(<EmptyState title="No papers" actionLabel="Clear filters" />);
  expect(screen.queryByRole('heading')).toBeNull();
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<EmptyState heading="h1" title="No papers" actionLabel="Clear filters" onAction={onAction} />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('No papers');
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(onAction).toHaveBeenCalledOnce();
});

it('hides loading decoration and announces the error with a working retry', () => {
  const retry = vi.fn();
  const { container, rerender } = render(<SkeletonCard />);
  expect(container.firstElementChild.getAttribute('aria-hidden')).toBe('true');
  rerender(<ErrorState message="Unable to load papers" onRetry={retry} />);
  expect(screen.getByRole('alert').textContent).toBe('Unable to load papers');
  fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
  expect(retry).toHaveBeenCalledOnce();
});

it('labels multiple mounted dialogs independently', () => {
  const { container } = render(<><Modal title="First" /><Modal title="Second" /></>);
  const titles = Array.from(container.querySelectorAll('dialog'), dialog =>
    document.getElementById(dialog.getAttribute('aria-labelledby')).textContent);
  expect(titles).toEqual(['First', 'Second']);
});
