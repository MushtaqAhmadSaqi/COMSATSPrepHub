// Apply the initial scheme before styles and React, without writing a preference.
(function () {
  let stored;
  try { stored = localStorage.getItem('pph_dark'); } catch { /* Use system. */ }
  const dark = stored === 'true' ||
    (stored !== 'false' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#090e1a' : '#f7f8fa');
})();
