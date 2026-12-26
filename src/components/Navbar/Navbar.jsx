import IconButton from '../ui/IconButton';
import React, { useState, useEffect, useCallback, useRef, useId } from 'react';
import { useToast } from '../../utils/toast';
import AppIcon from '../ui/AppIcon';
import './Navbar.css';

const desktopNavItems = [
  { id: 'home', label: 'Home' },
  { id: 'subjects', label: 'Past Papers' },
  { id: 'quizzes', label: 'Quizzes' },
  { id: 'gpa', label: 'GPA Calculator' },
  { id: 'study-hub', label: 'Study Hub' }
];

const mobileNavItems = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'subjects', label: 'Papers', icon: 'menu_book' },
  { id: 'quizzes', label: 'Quizzes', icon: 'quiz' },
  { id: 'gpa', label: 'GPA', icon: 'calculate' },
  { id: 'search', label: 'Search', icon: 'search' }
];

const quizLinks = [
  { id: 'quiz', label: 'Practice Quiz', icon: 'quiz' },
  { id: 'ai-quiz-generator', label: 'AI Quiz Generator', icon: 'auto_awesome' }
];

// A disclosure, with native Tab order and optional arrow-key shortcuts.
function QuizLinks({ mobile, activePath, onNavigate }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const current = activePath === 'take-ai-quiz' ? 'ai-quiz-generator' : activePath;
  const active = quizLinks.some(link => link.id === current);

  useEffect(() => {
    setOpen(false);
  }, [activePath]);

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function onKeyDown(event) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      trigger.current.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const options = Array.from(container.current.querySelectorAll('.quiz-links button'));
    const index = options.indexOf(event.target);
    const last = options.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
      event.key === 'ArrowUp' ? (index <= 0 ? last : index - 1) : (index + 1) % options.length;
    if (open) options[next]?.focus();
    else {
      setOpen(true);
      requestAnimationFrame(() => options[next]?.focus());
    }
  }

  return (
    <div ref={container} className="quiz-disclosure" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        className={`${mobile ? 'mobile-nav-item' : 'nav-link-btn'}${active ? ' active' : ''}`}
        aria-expanded={open}
        aria-controls={id}
        aria-current={active ? 'true' : undefined}
        onClick={() => setOpen(value => !value)}
      >
        {mobile && <AppIcon name="quiz" size={22} />}
        <span className="text-label">Quizzes</span>
        {!mobile && <AppIcon name="expand_more" size={16} />}
      </button>
      <div className="quiz-links" id={id} hidden={!open}>
        {quizLinks.map(link => (
          <button
            key={link.id}
            type="button"
            aria-current={link.id === current ? 'page' : undefined}
            onClick={() => {
              setOpen(false);
              trigger.current.focus({ preventScroll: true });
              onNavigate(link.id);
            }}
          >
            <AppIcon name={link.icon} size={18} />
            {link.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Navbar({
  activePath = 'home',
  onNavigate = () => {},
  isDark = false,
  onToggleDarkMode = () => {},
  lang = 'en',
  onToggleLanguage = () => {},
  user = null,
  onOpenAuth = () => {},
  onOpenCommandPalette = () => {}
}) {
  const [scrolled, setScrolled] = useState(false);
  const toast = useToast();
  const dock = useRef(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const syncKeyboard = () => {
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]');
      dock.current?.toggleAttribute('data-keyboard', editing && window.innerHeight - viewport.height > 96);
    };
    viewport.addEventListener('resize', syncKeyboard);
    document.addEventListener('focusin', syncKeyboard);
    document.addEventListener('focusout', syncKeyboard);
    return () => {
      viewport.removeEventListener('resize', syncKeyboard);
      document.removeEventListener('focusin', syncKeyboard);
      document.removeEventListener('focusout', syncKeyboard);
    };
  }, []);

  const firstName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    null;

  const handleScroll = useCallback(() => {
    setScrolled(window.scrollY > 12);
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const isNavItemActive = id => id === activePath ||
    (id === 'subjects' && ['subject-papers', 'paper-view'].includes(activePath));

  const renderItem = (item, mobile) => {
    if (item.id === 'quizzes') {
      return <QuizLinks key={item.id} mobile={mobile} activePath={activePath} onNavigate={onNavigate} />;
    }
    const search = item.id === 'search';
    const active = isNavItemActive(item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={search ? onOpenCommandPalette : () => onNavigate(item.id)}
        className={`${mobile ? 'mobile-nav-item' : 'nav-link-btn'}${active ? ' active' : ''}`}
        aria-current={active ? 'page' : undefined}
        aria-haspopup={search ? 'dialog' : undefined}
      >
        {mobile && <AppIcon name={item.icon} size={22} />}
        <span className="text-label">{item.label}</span>
      </button>
    );
  };

  return (
    <>
      <header className={`header-sticky${scrolled ? ' header-scrolled' : ''}`}>
        <div className="nav-container">
          <div className="nav-glass-pill">
            {/* Brand Logo */}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="brand-logo"
              aria-label="COMSATSPrepHub home"
            >
              <img
                src="/logo.png"
                alt="COMSATSPrepHub logo"
                width="32"
                height="32"
                decoding="async"
                fetchPriority="high"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div translate="no">
                <span className="brand-title">COMSATS</span>
                <span className="brand-highlight">PrepHub</span>
              </div>
            </button>

            {/* Desktop Pill Navigation */}
            <nav className="desktop-nav-links" aria-label="Primary">
              {desktopNavItems.map(item => renderItem(item, false))}
            </nav>

            {/* Right Side Controls */}
            <div className="nav-right-actions">
              <button
                type="button"
                onClick={onOpenCommandPalette}
                aria-haspopup="dialog"
                aria-keyshortcuts="Control+k Meta+k"
                className="cmd-trigger-btn"
                aria-label="Search papers, courses, exam types, and pages (Ctrl+K or Cmd+K)"
                title="Quick search (Ctrl+K / ⌘K)"
              >
                <AppIcon name="search" size={18} />
                <span className="cmd-trigger-text">Search</span>
                <kbd className="cmd-trigger-kbd">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
              </button>

              <IconButton
                onClick={() => {
                  onToggleLanguage();
                  toast.info(lang === 'ur' ? 'Quiz explanations switched to English' : 'Quiz explanations switched to Urdu');
                }}
                className="icon-circle-btn lang-toggle-btn"
                label={lang === 'ur' ? 'Switch explanations to English' : 'Switch explanations to Urdu'}
              >
                <span translate="no">{lang === 'ur' ? 'اردو' : 'EN'}</span>
              </IconButton>

              <IconButton
                onClick={onToggleDarkMode}
                className="icon-circle-btn"
                label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                icon={isDark ? 'light_mode' : 'dark_mode'}
              />

              {user ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="signin-gradient-btn"
                  aria-label="Go to student dashboard"
                  title={firstName || 'Dashboard'}
                >
                  <AppIcon name="account_circle" size={19} />
                  <span className="signin-btn-text">{firstName || 'Dashboard'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="signin-gradient-btn"
                  aria-label="Sign in to your account"
                  title="Sign In"
                >
                  <AppIcon name="person" size={19} />
                  <span className="signin-btn-text">Sign In</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile study dock */}
      <nav ref={dock} className="mobile-bottom-nav" aria-label="Mobile primary navigation">
        <div className="mobile-grid">
          {mobileNavItems.map(item => renderItem(item, true))}
        </div>
      </nav>
    </>
  );
}
