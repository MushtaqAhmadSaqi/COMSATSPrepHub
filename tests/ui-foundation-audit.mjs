import assert from 'node:assert/strict';

// Run in Chrome so aliases, alpha blending and dark mode resolve from the real CSS.
function measureContrast() {
  const style = getComputedStyle(document.documentElement);
  const rgb = token => {
    const value = style.getPropertyValue('--' + token).trim();
    if (value.startsWith('#')) return value.slice(1).match(/../g).map(n => parseInt(n, 16));
    return value.match(/[\d.]+/g).map(Number);
  };
  const luminance = channels => channels.reduce((sum, channel, i) => {
    const c = channel / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  const pairs = {};
  function pair(ink, fill, base = 'surface') {
    const color = rgb(fill);
    const alpha = color[3] ?? 1;
    const bg = rgb(base).map((channel, i) => color[i] * alpha + channel * (1 - alpha));
    const a = luminance(rgb(ink));
    const b = luminance(bg);
    pairs[[ink, fill, base].join('/')] = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  for (const fill of ['surface', 'surface-2', 'paper-surface', 'bg']) {
    for (const ink of ['text', 'text-muted', 'placeholder', 'field-edge', 'focus-outline']) pair(ink, fill);
  }
  pair('text-subtle', 'surface-2'); // Disabled controls
  for (const ink of ['success-ink', 'warning-ink', 'info-ink', 'danger-ink']) pair(ink, 'surface-elevated');
  for (const fill of ['brand', 'brand-hover']) pair('on-brand', fill);
  for (const base of ['print-ink', 'switch-knob']) {
    pair('text-muted', 'glass-tint', base);
    pair('nav-mobile-text', 'mobile-tint', base);
  }
  for (const status of ['success', 'danger', 'warning']) pair(status + '-ink', status + '-soft');
  return pairs;
}

export async function auditFoundation({ send, check, navigate, evaluate, wait, key, screenshot, report }) {
  report.target = 'foundation';
  const media = (value, transparency = 'no-preference') => send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value },
    { name: 'prefers-reduced-transparency', value: transparency }
  ] });
  const select = value => evaluate(`(() => {
    const select = document.querySelector('#account-theme');
    select.value = '${value}';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const scheme = value => wait(`document.documentElement.style.colorScheme === '${value}' &&
    document.documentElement.classList.contains('dark') === ${value === 'dark'} &&
    document.querySelector('meta[name=theme-color]').content === '${value === 'dark' ? '#090e1a' : '#f7f8fa'}'`);
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('pph_analytics_consent', 'declined');
    sessionStorage.setItem('pph_install_dismissed', 'true');
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive') window.initialScheme = document.documentElement.style.colorScheme;
    });` });
  await check('System boot and live updates, manual reload, return to system', async () => {
    await media('dark');
    await navigate('account');
    await scheme('dark');
    assert.equal(await evaluate('window.initialScheme'), 'dark');
    assert.equal(await evaluate('localStorage.pph_dark'), undefined);
    await media('light');
    await scheme('light');
    await select('dark');
    await navigate('account');
    await scheme('dark');
    assert.equal(await evaluate('window.initialScheme'), 'dark');
    assert.equal(await evaluate('localStorage.pph_dark'), 'true');
    await select('light');
    await media('dark');
    await navigate('account');
    await scheme('light');
    assert.equal(await evaluate('localStorage.pph_dark'), 'false');
    await select('system');
    await scheme('dark');
    assert.equal(await evaluate('localStorage.pph_dark'), undefined);
  });
  report.contrast = {};
  for (const mode of ['light', 'dark']) {
    await media(mode);
    await navigate('account');
    await scheme(mode);
    await check(mode + ' contrast', async () => {
      const pairs = await evaluate('(' + measureContrast + ')()');
      report.contrast[mode] = pairs;
      for (const [name, value] of Object.entries(pairs)) {
        assert.ok(value >= (/^(field-edge|focus-outline)/.test(name) ? 3 : 4.5), name + ' ' + value);
      }
    });
    await check(mode + ' narrow shell, tooltip and keyboard focus', async () => {
      await evaluate('document.querySelector(".cmd-trigger-btn").focus()');
      await key('Tab');
      await wait('document.querySelector(".ui-icon-hint")');
      assert.equal(await evaluate('getComputedStyle(document.activeElement).outlineWidth'), '2px');
      await key('Escape');
      await wait('!document.querySelector(".ui-icon-hint")');
      await evaluate('document.querySelector("#account-theme").scrollIntoView({block:"center",behavior:"instant"})');
      await wait('!document.querySelector(".mobile-bottom-nav").getAnimations().some(a=>a.playState==="running")');
      await screenshot('account-' + mode + '-320');
      const clipped = await evaluate(`Array.from(document.querySelectorAll('header button, .mobile-nav-item, .text-label, .account-select')).filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && (r.left < 0 || r.right > innerWidth || r.height < (e.tagName==='SPAN'?0:44) || e.scrollWidth > e.clientWidth + 1);
      }).map(e => e.className)`);
      assert.deepEqual(clipped, []);
    });
    await check(mode + ' dialog returns focus, transparency fallback', async () => {
      await evaluate('document.querySelector(".account-clear-data").focus()');
      await key('Enter');
      await wait('document.activeElement.matches(".ui-modal-close")');
      const blur = 'getComputedStyle(document.querySelector(".mobile-bottom-nav")).backdropFilter';
      assert.equal(await evaluate(blur), 'none');
      await key('Escape');
      await wait('document.activeElement.matches(".account-clear-data")');
      await media(mode, 'reduce');
      await wait(blur + ' === "none"');
    });
  }

  // Simulate ticks in the isolated page only, without changing app code or
  // waiting 225 wall-clock seconds per scheme.
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 844, deviceScaleFactor: 1, mobile: false });
  for (const mode of ['light', 'dark']) {
    await check(mode + ' timer threshold and expiry', async () => {
      await media(mode);
      await navigate('quiz');
      for (const selector of ['.quiz-subject-card', '[aria-label="Select quiz mode"] button:last-child', '.quiz-count-chip:first-child']) {
        await wait(`document.querySelector('${selector}')`);
        await evaluate(`document.querySelector('${selector}').click()`);
      }
      await evaluate(`(() => {
        const schedule = window.setInterval;
        window.setInterval = (callback, delay, ...args) => {
          if (delay !== 1000) return schedule(callback, delay, ...args);
          window.setInterval = schedule;
          window.tickQuiz = count => { for (let i = 0; i < count; i++) callback(); };
          return 0;
        };
        document.querySelector('.quiz-generate-btn').click();
      })()`);
      await wait('window.tickQuiz && document.querySelector("[role=timer]")');
      await evaluate('tickQuiz(195)');
      await wait('document.querySelector("[role=timer]").textContent.trim() === "0:30"');
      assert.equal(await evaluate('!!document.querySelector(".quiz-timer--urgent")'), false);
      await evaluate('tickQuiz(3)');
      await wait('document.querySelector(".quiz-timer--urgent") && document.querySelector(".quiz-header [role=alert]")?.textContent.includes("30 seconds")');
      const style = await evaluate(`(() => {
        const timer = getComputedStyle(document.querySelector('[role=timer]'));
        return [timer.borderWidth, timer.animationName, timer.color, timer.backgroundColor];
      })()`);
      assert.deepEqual(style.slice(0, 2), ['2px', 'none']);
      assert.notEqual(style[2], style[3]);
      await wait('getComputedStyle(document.querySelector(".quiz-question")).opacity === "1"');
      await screenshot('exam-warning-' + mode + '-360');
      await evaluate('tickQuiz(27)');
      await wait('document.querySelector(".quiz-card--summary") && document.querySelector(".brand-logo")');
    });
  }

  await check('Blocked theme storage keeps system and session controls usable', async () => {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
      for (const name of ['getItem', 'setItem', 'removeItem']) {
        const original = Storage.prototype[name];
        Storage.prototype[name] = function (key, ...args) {
          if (key === 'pph_dark') throw new DOMException('Blocked', 'SecurityError');
          return original.call(this, key, ...args);
        };
      }` });
    await media('dark');
    await navigate('account');
    assert.equal(await evaluate('window.initialScheme'), 'dark');
    await scheme('dark');
    await select('light');
    await scheme('light');
    await select('system');
    await scheme('dark');
  });
}
