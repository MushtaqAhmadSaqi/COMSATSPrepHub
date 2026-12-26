import React, { Component } from 'react';
import { logger } from '../../utils/logger';
import AppIcon from '../ui/AppIcon';
import './ErrorBoundary.css';

/**
 * ErrorBoundary — catches React rendering errors and shows a friendly fallback.
 * Uses class component since getDerivedStateFromError is only available in classes.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    logger.error('ErrorBoundary', `${error?.message || error} ${errorInfo?.componentStack || ''}`);
  }

  handleReset = () => {
    const message = String(this.state.error?.message || this.state.error || '');
    const isPreloadError = /unable to preload css|loading chunk|failed to fetch dynamically imported module|importing a module script failed/i.test(message);
    if (isPreloadError && typeof window !== 'undefined') {
      try {
        const key = 'pph_preload_reload_at';
        const last = Number(sessionStorage.getItem(key) || 0);
        const now = Date.now();
        if (now - last > 15000) {
          sessionStorage.setItem(key, String(now));
          window.location.reload();
          return;
        }
      } catch {
        window.location.reload();
        return;
      }
    }
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    if (this.props.onGoHome) this.props.onGoHome();
    else window.location.hash = 'home';
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary" role="alert">
          <div className="error-boundary__card">
            <div className="error-boundary__icon">
              <AppIcon name="warning" size={48} />
            </div>
            <h1 className="error-boundary__title">Something went wrong</h1>
            <p className="error-boundary__message">
              This page could not load. Try again, reload the page, or return home.
            </p>
            {import.meta.env.DEV && this.state.error && (
              <details className="error-boundary__details">
                <summary>Developer error details</summary>
                <pre>{String(this.state.error?.message || this.state.error)}</pre>
              </details>
            )}
            <div className="error-boundary__actions">
              <button
                type="button"
                className="error-boundary__btn error-boundary__btn--primary"
                onClick={this.handleReset}
              >
                <AppIcon name="restart_alt" size={18} />
                Try Again
              </button>
              <button
                type="button"
                className="error-boundary__btn error-boundary__btn--secondary"
                onClick={this.handleReload}
              >
                <AppIcon name="refresh" size={18} />
                Reload Page
              </button>
              <button
                type="button"
                className="error-boundary__btn error-boundary__btn--secondary"
                onClick={this.handleGoHome}
              >
                <AppIcon name="home" size={18} />
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
