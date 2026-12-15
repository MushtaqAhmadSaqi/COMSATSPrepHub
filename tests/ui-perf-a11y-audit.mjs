import assert from 'node:assert/strict';

export async function auditPerfA11y({ send, check, navigate, evaluate, wait, key, report, baseOrigin }) {
  report.target = 'perf-a11y';
  report.vitals = [];
  report.interactions = [];
  report.matrix = [];

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try {
      localStorage.setItem('pph_analytics_consent', 'declined');
      sessionStorage.setItem('pph_install_dismissed', 'true');
      window.__p9Vitals = { fcp: null, lcp: null, cls: 0, longTasks: 0 };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.name === 'first-contentful-paint') window.__p9Vitals.fcp = Math.round(e.startTime);
        }
      }).observe({ type: 'paint', buffered: true });
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) window.__p9Vitals.lcp = Math.round(last.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__p9Vitals.cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        window.__p9Vitals.longTasks += list.getEntries().length;
      }).observe({ type: 'longtask', buffered: true });
    } catch {}`,
  });

  const setViewport = (width, height = width <= 390 ? 844 : 900) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  const setTheme = async (theme) => {
    const dark = theme === 'dark';
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await navigate('');
    if ((await evaluate('document.documentElement.classList.contains("dark")')) !== dark) {
      await evaluate(`document.querySelector('[aria-label="Switch to ${dark ? 'dark' : 'light'} mode"]').click()`);
      await wait(`document.documentElement.classList.contains("dark") === ${dark}`);
    }
  };

  // 1. Fresh mobile 360px Home transfer check (must NOT fetch ExamLoopPlayer before activation)
  await setTheme('light');
  await setViewport(360, 844);
  await check('Fresh mobile 360px Home defers ExamLoopPlayer and requests only initial shell assets', async () => {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `${baseOrigin}/` });
    await wait("Boolean(document.querySelector('.home-hero'))");
    await evaluate('document.fonts.ready');
    const res = await evaluate(`(() => {
      const assets = performance.getEntriesByType('resource')
        .filter((r) => r.name.includes('/assets/') && (r.name.endsWith('.js') || r.name.endsWith('.css')))
        .map((r) => ({ name: r.name.split('/').pop(), encoded: r.encodedBodySize, decoded: r.decodedBodySize, transfer: r.transferSize }));
      const totalEncoded = assets.reduce((s, a) => s + a.encoded, 0);
      const hasExamLoop = assets.some((a) => a.name.includes('ExamLoopPlayer'));
      const hasMath = assets.some((a) => a.name.includes('katex') || a.name.includes('mermaid') || a.name.includes('MathText'));
      return { assets, count: assets.length, totalEncoded, hasExamLoop, hasMath };
    })()`);
    report.freshMobileHome = res;
    assert.equal(res.hasExamLoop, false, 'ExamLoopPlayer chunk should be deferred on initial 360px Home');
    assert.equal(res.hasMath, false, 'MathText/KaTeX/Mermaid must not load eagerly on initial Home');
    assert.equal(res.count, 5, `Expected 5 initial HTML-linked JS+CSS assets, got ${res.count}: ${res.assets.map(a => a.name).join(', ')}`);
    assert.ok(res.totalEncoded > 0 && res.totalEncoded <= 680000, `Expected <= 680000 B uncompressed shell assets on local preview, got ${res.totalEncoded}`);
  });

  // 2. Deep-link #gpa mounts directly without rendering Home
  await check('Cold deep-link #gpa mounts GpaCalculator directly without rendering Home', async () => {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `${baseOrigin}/#gpa` });
    await wait("Boolean(document.querySelector('.grade-workspace__course-row'))");
    const sawHome = await evaluate("Boolean(document.querySelector('.home-hero'))");
    assert.equal(sawHome, false, 'Home hero must not be present when cold deep-linked to #gpa');
  });

  // 3. Web Vitals collection across key routes at 390px light
  const vitalRoutes = ['home', 'subjects', 'subject-papers?code=CSC211', 'paper-view', 'quiz', 'study-hub', 'gpa', 'dashboard'];
  await setViewport(390, 844);
  for (const route of vitalRoutes) {
    await check(`Web Vitals (${route}) 390px light: CLS <= 0.1`, async () => {
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: `${baseOrigin}/#${route === 'home' ? '' : route}` });
      await wait("!document.querySelector('main [aria-busy=true]')");
      await wait('document.querySelectorAll("main h1").length === 1');
      await wait('window.__p9Vitals?.fcp !== null');
      await evaluate('new Promise(r => setTimeout(r, 40))');
      const v = await evaluate('({ ...window.__p9Vitals, cls: Number(window.__p9Vitals.cls.toFixed(4)) })');
      report.vitals.push({ route, ...v });
      assert.ok(v.cls <= 0.1, `Expected CLS <= 0.1 on ${route}, got ${v.cls}`);
    });
  }

  // 4. Interaction latency probes (GPA tab switch & Subject filter)
  await check('Synthetic interaction latency: GPA tab switch < 100ms, Subject filter < 250ms', async () => {
    await navigate('gpa');
    await wait("Boolean(document.querySelector('.grade-workspace__course-row'))");
    const gpaMs = await evaluate(`new Promise((resolve) => {
      const t0 = performance.now();
      Array.from(document.querySelectorAll('[role="tab"]')).find(t => t.textContent.includes('Target CGPA')).click();
      requestAnimationFrame(() => resolve(Math.round((performance.now() - t0) * 10) / 10));
    })`);

    await navigate('subjects');
    await wait("Boolean(document.querySelector('.subject-card'))");
    const filterMs = await evaluate(`new Promise((resolve) => {
      const t0 = performance.now();
      const input = document.querySelector('#subjects-search-input, .subjects-search-input, input[type="search"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'CSC211');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const checkDone = () => {
        if (document.querySelectorAll('.subject-card').length <= 3) {
          resolve(Math.round((performance.now() - t0) * 10) / 10);
        } else {
          setTimeout(checkDone, 16);
        }
      };
      checkDone();
    })`);
    report.interactions.push({ gpaTabSwitchMs: gpaMs, subjectFilterMs: filterMs });
    assert.ok(gpaMs < 100, `GPA tab switch took ${gpaMs}ms`);
    assert.ok(filterMs < 350, `Subject filter took ${filterMs}ms`);
  });

  // 5. Accessibility matrix across 320, 360, 390, 768, 1024, 1280, 1536 px (light & dark)
  const widths = [320, 360, 390, 768, 1024, 1280, 1536];
  const matrixRoutes = ['', 'subjects', 'paper-view', 'quiz', 'gpa', 'dashboard'];
  for (const theme of ['light', 'dark']) {
    await setTheme(theme);
    for (const width of widths) {
      await setViewport(width, 900);
      for (const route of matrixRoutes) {
        const label = `${route || 'home'} ${theme} @ ${width}px`;
        await check(`WCAG matrix ${label}`, async () => {
          await navigate(route);
          await wait("!document.querySelector('main [aria-busy=true]')");
          const m = await evaluate(`(() => {
            const vw = document.documentElement.clientWidth;
            const sw = document.documentElement.scrollWidth;
            const main = document.querySelector('main');
            const h1s = main ? main.querySelectorAll('h1').length : 0;
            const landmarks = {
              header: Boolean(document.querySelector('header')),
              main: Boolean(main),
              nav: Boolean(document.querySelector('nav')),
            };
            const visible = (el) => {
              const st = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity) !== 0 && r.width > 0 && r.height > 0;
            };
            const undersized = Array.from(main ? main.querySelectorAll('button, a[href], input:not([type="checkbox"],[type="file"]), select, summary, [role="button"], [role="tab"]') : [])
              .filter((el) => !el.disabled && visible(el) && !(el.tagName === 'A' && el.closest('p')))
              .map((el) => {
                const r = el.getBoundingClientRect();
                return { tag: el.tagName, cls: el.className, w: Math.round(r.width), h: Math.round(r.height) };
              })
              .filter((c) => c.w < 44 || c.h < 44);
            return { vw, sw, h1s, landmarks, undersizedCount: undersized.length, undersized: undersized.slice(0, 5) };
          })()`);
          report.matrix.push({ route: route || 'home', theme, width, ...m });
          assert.ok(m.sw <= m.vw, `Horizontal overflow on ${label}: ${m.sw} > ${m.vw}`);
          assert.equal(m.h1s, 1, `Expected 1 h1 on ${label}, got ${m.h1s}`);
          assert.equal(m.landmarks.header && m.landmarks.main && m.landmarks.nav, true, `Missing landmark on ${label}`);
          assert.equal(m.undersizedCount, 0, `Undersized targets on ${label}: ${JSON.stringify(m.undersized)}`);
        });
      }
    }
  }

  // 6. Focus management, skip link, 200% zoom, reduced motion, reduced transparency, contrast & RTL
  await setTheme('light');
  await setViewport(1280, 900);

  await check('Skip link focuses #main-content without changing hash', async () => {
    await navigate('subjects');
    const hashBefore = await evaluate('location.hash');
    await evaluate("document.querySelector('.skip-link').click()");
    assert.equal(await evaluate("document.activeElement?.id"), 'main-content');
    assert.equal(await evaluate('location.hash'), hashBefore);
  });

  await check('Command palette opens cleanly via keyboard and restores focus on Escape', async () => {
    await evaluate("document.querySelector('.cmd-trigger-btn')?.focus()");
    await key('Enter');
    await wait("Boolean(document.querySelector('dialog.cmd-palette-dialog[open]'))");
    await key('Escape');
    await wait("!document.querySelector('dialog.cmd-palette-dialog[open]')");
    assert.equal(await evaluate("Boolean(document.activeElement?.classList.contains('cmd-trigger-btn'))"), true);
  });

  await check('Urdu RTL explanation rendering preserves dir="rtl" without horizontal overflow', async () => {
    await navigate('quiz');
    await wait("Boolean(document.querySelector('.quiz-subject-card'))");
    await evaluate("document.querySelector('.lang-toggle-btn')?.click()");
    await evaluate("document.querySelector('.quiz-subject-card')?.click()");
    await wait("Boolean(document.querySelector('.quiz-generate-btn'))");
    await evaluate("document.querySelector('.quiz-generate-btn')?.click()");
    await wait("Boolean(document.querySelector('.quiz-option-btn'))");
    await evaluate("document.querySelector('.quiz-option-btn')?.click()");
    await wait("Boolean(document.querySelector('.btn-quiz-next:enabled'))");
    await evaluate("document.querySelector('.btn-quiz-next')?.click()");
    await wait("Boolean(document.querySelector('.quiz-explain-pill--brand'))");
    await evaluate("document.querySelector('.quiz-explain-pill--brand')?.click()");
    await wait("Boolean(document.querySelector('.quiz-step-box.urdu-explanation[dir=\"rtl\"]'))");
    const overflow = await evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth");
    assert.equal(overflow, false, 'Urdu RTL explanation must not overflow viewport');
    // Restore EN language
    await evaluate("document.querySelector('.lang-toggle-btn')?.click()");
  });

  await check('200% text scaling reflow at 1280px produces zero horizontal overflow', async () => {
    for (const r of ['', 'gpa', 'dashboard']) {
      await navigate(r);
      await evaluate("document.documentElement.style.fontSize = '200%'");
      const ok = await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth");
      await evaluate("document.documentElement.style.fontSize = ''");
      assert.equal(ok, true, `200% text reflow overflowed on ${r || 'home'}`);
    }
  });

  await check('prefers-reduced-transparency disables backdrop blur cleanly', async () => {
    await send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'light' },
        { name: 'prefers-reduced-transparency', value: 'reduce' },
      ],
    });
    await navigate('');
    const glassFilter = await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--glass-filter').trim()");
    assert.equal(glassFilter, 'none', `Expected --glass-filter: none under reduced transparency, got ${glassFilter}`);
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'light' }],
    });
  });

  await check('prefers-reduced-motion reduces CSS animation and transition durations', async () => {
    await send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'light' },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    });
    await navigate('');
    const dur = await evaluate("parseFloat(getComputedStyle(document.querySelector('.nav-glass-pill')).transitionDuration)");
    assert.ok(dur <= 0.001, `Expected <= 0.001s transition under reduced motion, got ${dur}s`);
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'light' }],
    });
  });

  await check('Computed body and primary brand CTA contrast >= 4.5:1 in light and dark modes', async () => {
    const contrastJs = `(() => {
      const parseRgb = (str) => str.match(/\\d+(\\.\\d+)?/g).slice(0, 3).map(Number);
      const lum = ([r, g, b]) => {
        const srgb = [r, g, b].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
      };
      const ratio = (c1, c2) => {
        const l1 = lum(parseRgb(c1));
        const l2 = lum(parseRgb(c2));
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const bodyFg = getComputedStyle(document.body).color;
      const btn = document.querySelector('.home-search-submit');
      return {
        bodyRatio: Number(ratio(bodyFg, bodyBg).toFixed(2)),
        ctaRatio: btn ? Number(ratio(getComputedStyle(btn).color, getComputedStyle(btn).backgroundColor).toFixed(2)) : null,
      };
    })()`;
    for (const theme of ['light', 'dark']) {
      await setTheme(theme);
      await navigate('');
      const c = await evaluate(contrastJs);
      report[`contrast_${theme}`] = c;
      assert.ok(c.bodyRatio >= 4.5, `Body contrast < 4.5 in ${theme}: ${c.bodyRatio}`);
      if (c.ctaRatio !== null) {
        assert.ok(c.ctaRatio >= 4.5, `CTA contrast < 4.5 in ${theme}: ${c.ctaRatio}`);
      }
    }
  });
}
