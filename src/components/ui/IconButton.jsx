import React, { useEffect, useState } from 'react';
import AppIcon from './AppIcon';
import './IconButton.css';

// The visible hint repeats the button's accessible name. Keep it out of the
// accessibility tree so screen readers don't announce the same text twice.
export default function IconButton({ label, icon, children, busy = false, disabled, className = '', ...props }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const dismiss = event => {
      if (event.key === 'Escape') setVisible(false);
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [visible]);

  return (
    <button
      {...props}
      type="button"
      className={`ui-icon-button ${className}`}
      aria-label={label}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onPointerEnter={event => setVisible(event.pointerType === 'mouse')}
      onPointerLeave={event => {
        if (!event.currentTarget.matches(':focus-visible')) setVisible(false);
      }}
      onFocus={event => setVisible(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setVisible(false)}
      onClick={event => {
        setVisible(false);
        props.onClick?.(event);
      }}
    >
      {children ?? <AppIcon name={icon} size={18} />}
      {visible && <span aria-hidden="true" className="ui-icon-hint">{label}</span>}
    </button>
  );
}
