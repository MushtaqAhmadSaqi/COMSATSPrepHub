// Keep the first render consistent with public/theme-init.js, even if that request failed.
const system = window.matchMedia('(prefers-color-scheme: dark)');
const key = 'pph_dark';
const root = document.documentElement;
const meta = document.querySelector('meta[name="theme-color"]');
const listeners = new Set();
let snapshot;
let frame;

function read() {
  try {
    const value = localStorage.getItem(key);
    if (value === 'true') return 'dark';
    if (value === 'false') return 'light';
  } catch { /* Storage may be unavailable in private browsing. */ }
  return 'system';
}

function apply(preference) {
  const isDark = preference === 'system' ? system.matches : preference === 'dark';
  if (snapshot?.preference === preference && snapshot.isDark === isDark) return;
  if (snapshot && snapshot.isDark !== isDark) {
    root.dataset.themeChanging = '';
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => delete root.dataset.themeChanging);
    });
  }
  snapshot = { preference, isDark };
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  meta?.setAttribute('content', isDark ? '#090e1a' : '#f7f8fa');
  listeners.forEach(listener => listener());
}

function setPreference(preference) {
  try {
    if (preference === 'system') localStorage.removeItem(key);
    else localStorage.setItem(key, String(preference === 'dark'));
  } catch { /* Still apply the choice for this tab. */ }
  apply(preference);
}

apply(read());
system.addEventListener('change', () => apply(snapshot.preference));
window.addEventListener('storage', event => {
  if (event.key === key || event.key === null) apply(read());
});
export const theme = {
  getSnapshot: () => snapshot,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  setPreference
};
