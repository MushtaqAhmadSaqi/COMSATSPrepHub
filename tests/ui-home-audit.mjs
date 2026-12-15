import assert from 'node:assert/strict';

function computePlaceholderContrast() {
  const input = document.querySelector('.home-search-input');
  const box = document.querySelector('.home-search-box');
  if (!input || !box) return null;

  const parseColor = (raw) => {
    const match = String(raw || '').match(/[\d.]+/g);
    return match ? match.slice(0, 4).map(Number) : [0, 0, 0, 1];
  };
  const luminance = ([r, g, b]) => {
    return [r, g, b].reduce((sum, channel, idx) => {
      const c = channel / 255;
      const lin = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      return sum + [0.2126, 0.7152, 0.0722][idx] * lin;
    }, 0);
  };

  const baseBg = parseColor(getComputedStyle(document.body).backgroundColor);
  const boxBg = parseColor(getComputedStyle(box).backgroundColor);
  const boxAlpha = boxBg[3] ?? 1;
  const effectiveBg = baseBg.slice(0, 3).map((ch, i) => boxBg[i] * boxAlpha + ch * (1 - boxAlpha));

  const ph = parseColor(getComputedStyle(input, '::placeholder').color);
  const phAlpha = ph[3] ?? 1;
  const effectiveFg = effectiveBg.map((ch, i) => ph[i] * phAlpha + ch * (1 - phAlpha));

  const l1 = luminance(effectiveFg);
  const l2 = luminance(effectiveBg);
  return {
    ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05),
    placeholderColor: getComputedStyle(input, '::placeholder').color,
    boxBg: getComputedStyle(box).backgroundColor
  };
}

export async function auditHome({ send, check, navigate, evaluate, wait, key, screenshot, report, stage, baseOrigin }) {
  report.target = 'home';
  report.stage = stage;
  report.measurements = [];

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try {
      localStorage.setItem('pph_analytics_consent', 'declined');
      sessionStorage.setItem('pph_install_dismissed', 'true');
    } catch {}`
  });

  const setViewport = (width) => {
    const height = width === 360 ? 640 : width === 390 ? 844 : 900;
    return send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  };

  const setTheme = async (theme) => {
    const dark = theme === 'dark';
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await navigate('');
    if (await evaluate('document.documentElement.classList.contains("dark")') !== dark) {
      await evaluate(`document.querySelector('[aria-label="Switch to ${dark ? 'dark' : 'light'} mode"]').click()`);
      await wait(`document.documentElement.classList.contains("dark") === ${dark}`);
    }
  };

  // Fresh 360x640 network & above-the-fold measurement
  await setViewport(360);
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await navigate('');
  await evaluate('document.fonts.ready');
  await wait("!document.querySelector('.route-loading-grid') && document.querySelector('.home-search-input')");

  const initialNetwork = await evaluate(`(() => {
    const resources = performance.getEntriesByType('resource')
      .filter((r) => r.name.startsWith(${JSON.stringify(baseOrigin)}))
      .filter((r) => r.name.endsWith('.js') || r.name.endsWith('.css'));
    const totalEncoded = resources.reduce((sum, r) => sum + (r.encodedBodySize || 0), 0);
    const hasShowcaseChunk = resources.some((r) => r.name.includes('ExamLoopPlayer') || r.name.includes('PrepHubShowcase'));
    return {
      totalEncodedBytes: totalEncoded,
      hasShowcaseChunk,
      files: resources.map((r) => ({ name: r.name.split('/').pop(), encodedBodySize: r.encodedBodySize }))
    };
  })()`);
  report.initial360Network = initialNetwork;

  await send('Network.setCacheDisabled', { cacheDisabled: false });

  if (stage !== 'before') {
    await check('Fresh 360px Home stays under 210 kB and defers showcase chunk', async () => {
      assert.equal(initialNetwork.hasShowcaseChunk, false, JSON.stringify(initialNetwork.files));
      assert.ok(initialNetwork.totalEncodedBytes <= 210 * 1024, `Encoded bytes: ${initialNetwork.totalEncodedBytes}`);
    });
  }

  const widths = [360, 390, 768, 1280, 1536];
  for (const theme of ['light', 'dark']) {
    await setTheme(theme);
    for (const width of widths) {
      await setViewport(width);
      await navigate('');
      await evaluate('document.fonts.ready');
      await wait("getComputedStyle(document.querySelector('main h1')).opacity === '1'");

      const metrics = await evaluate(`(() => {
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        const main = document.querySelector('main');
        const visible = (el) => {
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity) !== 0 && r.width > 0 && r.height > 0;
        };
        const describe = (el) => {
          const cls = Array.from(el.classList).slice(0, 2).join('.');
          return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '');
        };
        const searchRect = document.querySelector('.home-search-input')?.getBoundingClientRect() || null;
        const overflowing = Array.from(main.querySelectorAll('*'))
          .filter((el) => visible(el) && !el.closest('[aria-hidden="true"]'))
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.left < -1 || r.right > vw + 1)
          .slice(0, 15)
          .map(({ el, r }) => ({ el: describe(el), left: Math.round(r.left), right: Math.round(r.right) }));
        const controls = Array.from(main.querySelectorAll('button, a[href], input, select, [role="button"]'))
          .filter((el) => !el.disabled && visible(el))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { el: describe(el), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10, inlineLink: el.tagName === 'A' && Boolean(el.closest('p')) };
          });
        const undersized = controls.filter((c) => !c.inlineLink && (c.width < 44 || c.height < 44));
        return {
          viewportWidth: vw,
          viewportHeight: vh,
          documentScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          searchRect: searchRect ? { top: Math.round(searchRect.top), bottom: Math.round(searchRect.bottom), width: Math.round(searchRect.width), height: Math.round(searchRect.height) } : null,
          overflowing,
          undersized
        };
      })()`);

      let placeholder = null;
      if (width === 360) {
        placeholder = await evaluate(`(${computePlaceholderContrast})()`);
      }

      report.measurements.push({ theme, width, ...metrics, placeholder });

      await check(`Home layout ${theme} at ${width}px`, async () => {
        assert.ok(metrics.documentScrollWidth <= metrics.viewportWidth, `Overflow: ${metrics.documentScrollWidth} > ${metrics.viewportWidth}`);
        if (stage !== 'before') {
          assert.deepEqual(metrics.overflowing, []);
          assert.deepEqual(metrics.undersized, []);
          if (width === 360) {
            assert.ok(metrics.searchRect && metrics.searchRect.top >= 0 && metrics.searchRect.bottom <= 640, JSON.stringify(metrics.searchRect));
            if (theme === 'dark') {
              assert.ok(placeholder && placeholder.ratio >= 4.5, JSON.stringify(placeholder));
            }
          }
        }
      });

      await screenshot(`home-${theme}-${width}-${stage}`);
    }
  }

  if (stage === 'before') return;

  // Interactive showcase mount without layout shift
  await setTheme('light');
  await setViewport(1280);
  await navigate('');
  await check('Deferred showcase mounts cleanly without layout jump', async () => {
    await wait("document.querySelector('.exam-loop-stage')");
    const beforeHeight = await evaluate("document.querySelector('.exam-loop-stage').getBoundingClientRect().height");
    await evaluate("document.querySelector('.exam-loop-load-btn').click()");
    await wait("document.querySelector('.exam-loop-player')");
    const afterHeight = await evaluate("document.querySelector('.exam-loop-stage').getBoundingClientRect().height");
    assert.ok(Math.abs(afterHeight - beforeHeight) < 2, `Stage height jumped from ${beforeHeight} to ${afterHeight}`);
  });

  // Unified search interaction
  await setViewport(360);
  await navigate('');
  await check('Unified Home search navigates to CSC211 on ArrowDown + Enter', async () => {
    await evaluate("document.querySelector('.home-search-input').focus()");
    await send('Input.insertText', { text: 'csc 211' });
    await wait("document.querySelector('[role=\"listbox\"] [role=\"option\"]')");
    await key('ArrowDown');
    await wait("document.getElementById(document.activeElement.getAttribute('aria-activedescendant'))?.textContent.includes('CSC211')");
    await key('Enter');
    await wait("location.hash.includes('code=CSC211') && document.querySelector('.papers-container')");
  });

  // Returning guest Continue Studying state
  await evaluate(`(() => {
    const now = Date.now();
    localStorage.setItem('pph_study_history', JSON.stringify([
      {
        id: 'paper-rec-1',
        type: 'paper',
        paperId: 'fallback-csc211-terminal-2024',
        title: 'Data Structures & Algorithms — Sample Practice Paper A',
        subjectCode: 'CSC211',
        subjectName: 'Data Structures & Algorithms',
        term: 'Sample',
        year: 2024,
        timestamp: now - 60000
      },
      {
        id: 'quiz-rec-1',
        type: 'quiz',
        title: 'Object Oriented Programming',
        subjectCode: 'CSC241',
        description: '4/5 correct',
        score: 4,
        totalQuestions: 5,
        timestamp: now - 120000
      }
    ]));
    localStorage.setItem('pph_gpa_semesters', JSON.stringify([
      { id: 'sem-1', label: 'Fall 2026', sgpa: 3.66, credits: 16 }
    ]));
  })()`);

  await setTheme('light');
  await setViewport(360);
  await navigate('');
  await wait("document.querySelector('.bento-resume-list')");
  await screenshot('home-returning-light-360-after');

  await setTheme('dark');
  await setViewport(1280);
  await navigate('');
  await wait("document.querySelector('.bento-resume-list')");
  await screenshot('home-returning-dark-1280-after');

  await check('Returning guest Continue Studying resumes real saved paper', async () => {
    const items = await evaluate("Array.from(document.querySelectorAll('.bento-resume-item')).map(el => el.textContent.trim())");
    assert.ok(items.some((t) => t.includes('CSC211')));
    await evaluate("document.querySelector('.bento-resume-item').click()");
    await wait("location.hash.startsWith('#paper-view') && document.querySelector('.paperview-container')");
  });

  await navigate('');
  await check('Returning guest can reopen quiz setup for a previously attempted course', async () => {
    await wait("Array.from(document.querySelectorAll('.bento-resume-item')).some(item => item.textContent.includes('CSC241'))");
    await evaluate("Array.from(document.querySelectorAll('.bento-resume-item')).find(item => item.textContent.includes('CSC241')).click()");
    await wait("location.hash === '#quiz?code=CSC241' && document.querySelector('.quiz-selected-badge')?.textContent.includes('CSC241')");
  });
}
