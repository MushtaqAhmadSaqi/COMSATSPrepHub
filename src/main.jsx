import React from 'react';
import ReactDOM from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </LazyMotion>
  </React.StrictMode>
);

// Recover cleanly when a stale deployment's lazy CSS/JS chunk fails to preload
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'pph_preload_reload_at';
      const last = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (now - last > 15000) {
        sessionStorage.setItem(key, String(now));
        event.preventDefault();
        window.location.reload();
      }
    } catch {
      event.preventDefault();
      window.location.reload();
    }
  });
}

// Register PWA Service Worker in production for offline app-shell & paper caching
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  import.meta.env?.PROD
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration is a progressive enhancement
    });
  });
}
