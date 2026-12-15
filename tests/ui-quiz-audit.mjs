import assert from 'node:assert/strict';

export async function auditQuiz({ send, check, navigate, evaluate, wait, key, screenshot, report, stage, baseOrigin }) {
  report.target = 'quiz';
  report.stage = stage;
  report.measurements = [];

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try {
      localStorage.setItem('pph_analytics_consent', 'declined');
      sessionStorage.setItem('pph_install_dismissed', 'true');
    } catch {}`
  });

  const setViewport = (width) => {
    const height = width <= 390 ? 1000 : 900;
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

  const waitForRouteReady = async (route) => {
    await wait("!document.querySelector('main [aria-busy=true]')");
    if (route === 'quiz') {
      await wait("document.querySelector('.quiz-subject-card')");
      await wait("Array.from(document.querySelectorAll('.quiz-subject-card')).every(c => getComputedStyle(c).opacity === '1')");
    } else if (route === 'ai-quiz-generator') {
      await wait("document.querySelector('#ai-topic-input')");
    } else if (route === 'take-ai-quiz') {
      await wait("document.querySelector('.take-ai-container .quiz-question')");
    }
  };

  const routes = ['quiz', 'ai-quiz-generator', 'take-ai-quiz'];
  const widths = [360, 390, 768, 1280, 1536];

  for (const theme of ['light', 'dark']) {
    await setTheme(theme);
    for (const width of widths) {
      await setViewport(width);
      for (const route of routes) {
        await navigate(route);
        await waitForRouteReady(route);
        await evaluate('document.fonts.ready');

        const metrics = await evaluate(`(() => {
          const vw = document.documentElement.clientWidth;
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
          const overflowing = Array.from(main.querySelectorAll('*'))
            .filter((el) => visible(el) && !el.closest('[aria-hidden="true"]'))
            .map((el) => ({ el, r: el.getBoundingClientRect() }))
            .filter(({ r }) => r.left < -1 || r.right > vw + 1)
            .slice(0, 15)
            .map(({ el, r }) => ({ el: describe(el), left: Math.round(r.left), right: Math.round(r.right) }));
          const controls = Array.from(main.querySelectorAll('button, a[href], input, select, [role="button"], [role="radio"], [role="option"]'))
            .filter((el) => !el.disabled && visible(el))
            .map((el) => {
              const r = el.getBoundingClientRect();
              return { el: describe(el), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10, inlineLink: el.tagName === 'A' && Boolean(el.closest('p')) };
            });
          const undersized = controls.filter((c) => !c.inlineLink && (c.width < 44 || c.height < 44));
          return {
            viewportWidth: vw,
            documentScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            h1Count: main.querySelectorAll('h1').length,
            overflowing,
            undersized
          };
        })()`);

        report.measurements.push({ route, theme, width, ...metrics });

        await check(`${route} ${theme} at ${width}px`, async () => {
          assert.ok(metrics.documentScrollWidth <= metrics.viewportWidth, `Overflow: ${metrics.documentScrollWidth} > ${metrics.viewportWidth}`);
          if (stage !== 'before') {
            assert.equal(metrics.h1Count, 1, `Expected single h1 on ${route}`);
            assert.deepEqual(metrics.overflowing, []);
            assert.deepEqual(metrics.undersized, []);
          }
        });

        await screenshot(`${route}-${theme}-${width}-${stage}`);
      }
    }
  }

  if (stage === 'before') return;

  const answerQuestions = async (count, isExam = false) => {
    for (let i = 1; i <= count; i++) {
      await wait(`document.querySelector('.quiz-progress-bar[aria-valuenow="${i}"]')`);
      const digit = String(1 + ((i - 1) % 4));
      await key(digit, 'Digit' + digit);
      await wait("document.querySelector('.btn-quiz-next:enabled')");
      await key('Enter');
      await wait("document.querySelector('.btn-quiz-finish-next')");
      if (isExam && i === 1) {
        const expBox = await evaluate("Boolean(document.querySelector('.quiz-explanation-box'))");
        const correctClass = await evaluate("Boolean(document.querySelector('.quiz-option-btn.correct'))");
        assert.equal(expBox, false, 'Exam mode must not reveal explanation box mid-exam');
        assert.equal(correctClass, false, 'Exam mode must not reveal correct option class mid-exam');
      }
      await key('Enter');
    }
  };

  // Interactive check 1: Practice Quiz keyboard completion & review at 360px light
  await setTheme('light');
  await setViewport(360);
  await navigate('quiz');
  await waitForRouteReady('quiz');

  await check('Practice Quiz keyboard completion, flagging, Previous/Next, and review', async () => {
    await evaluate("document.querySelector('.quiz-subject-card').click()");
    await wait("document.querySelector('.quiz-count-chip')");
    await evaluate("document.querySelector('.quiz-count-chip:first-child').click()");
    await evaluate("document.querySelector('.quiz-generate-btn').click()");
    await wait("document.querySelector('.quiz-question')");

    const hasSource = await evaluate("Boolean(document.querySelector('.quiz-source-pill'))");
    assert.equal(hasSource, true, 'Source provenance pill missing during quiz');

    // Flag with F
    await evaluate('document.body.focus()');
    await key('f', 'KeyF');
    await wait("document.querySelector('.quiz-mark-btn--marked')");

    // Select option 1 -> non-color Selected tag -> Submit -> non-color Correct/Incorrect badge
    await key('1', 'Digit1');
    await wait("document.querySelector('.quiz-option-btn.selected .quiz-option-state-tag')");
    await key('Enter');
    await wait("document.querySelector('.quiz-explanation-box')");

    // Verify Previous control present & disabled on Q1
    const prevDisabled = await evaluate("document.querySelector('.quiz-prev-btn')?.disabled === true");
    assert.equal(prevDisabled, true, 'Previous button must be disabled on Q1');

    // Complete remaining 4 questions via Next + keyboard
    await key('Enter');
    for (let i = 2; i <= 5; i++) {
      await wait(`document.querySelector('.quiz-progress-bar[aria-valuenow="${i}"]')`);
      await key('2', 'Digit2');
      await wait("document.querySelector('.btn-quiz-next:enabled')");
      await key('Enter');
      await wait("document.querySelector('.btn-quiz-finish-next')");
      await key('Enter');
    }

    // Finish confirmation modal appears because Q1 was flagged
    await wait("document.querySelector('.quiz-modal-btn--brand')");
    await evaluate("document.querySelector('.quiz-modal-btn--brand').click()");
    await wait("document.querySelector('.quiz-card--summary')");

    const summaryOk = await evaluate(`(() => ({
      items: document.querySelectorAll('.quiz-review-item').length,
      filters: document.querySelectorAll('.quiz-review-filter-btn').length,
      hasAccuracy: Boolean(document.querySelector('.quiz-stat-label'))
    }))()`);
    assert.equal(summaryOk.items, 5);
    assert.ok(summaryOk.filters >= 3);
    await screenshot('quiz-review-light-360-after');
  });

  // Interactive check 2: Timed Exam Mode non-premature reveal & chrome hiding at 1280px dark
  await setTheme('dark');
  await setViewport(1280);
  await navigate('quiz');
  await waitForRouteReady('quiz');

  await check('Timed Exam Mode hides chrome, locks without premature reveal, confirms partial submit', async () => {
    await evaluate("document.querySelector('.quiz-subject-card').click()");
    await wait("document.querySelector('[aria-label=\"Select quiz mode\"]')");
    await evaluate("document.querySelector('[aria-label=\"Select quiz mode\"] button:last-child').click()");
    await evaluate("document.querySelector('.quiz-count-chip:first-child').click()");
    await evaluate("document.querySelector('.quiz-generate-btn').click()");
    await wait("document.querySelector('[role=timer]')");

    const chromeHidden = await evaluate("!document.querySelector('.brand-logo')");
    assert.equal(chromeHidden, true, 'Site chrome must hide during active timed exam');

    // Answer Q1 only and verify neutral locked/Recorded state without premature feedback
    await key('1', 'Digit1');
    await wait("document.querySelector('.btn-quiz-next:enabled')");
    await key('Enter');
    await wait("document.querySelector('.btn-quiz-finish-next')");
    const midExam = await evaluate(`(() => ({
      explanation: Boolean(document.querySelector('.quiz-explanation-box')),
      correctOpt: Boolean(document.querySelector('.quiz-option-btn.correct')),
      recorded: document.body.innerText.includes('Recorded')
    }))()`);
    assert.equal(midExam.explanation, false);
    assert.equal(midExam.correctOpt, false);
    assert.equal(midExam.recorded, true);
    await screenshot('quiz-exam-dark-1280-after');

    // Partial finish opens confirmation modal
    await evaluate("document.querySelector('.quiz-finish-link').click()");
    await wait("document.querySelector('.quiz-modal-btn--brand')");
    await evaluate("document.querySelector('.quiz-modal-btn--brand').click()");
    await wait("document.querySelector('.quiz-card--summary') && document.querySelector('.brand-logo')");
  });

  // Interactive check 3: AI Quiz Generator validation + TakeAiQuiz provenance, nav sizing, Flag & Review
  await navigate('ai-quiz-generator');
  await waitForRouteReady('ai-quiz-generator');

  await check('AiQuizGenerator validates empty topic and TakeAiQuiz preserves provenance, 44px pills & review', async () => {
    await evaluate("document.querySelector('.ai-input-clear-btn')?.click()");
    await evaluate("document.querySelector('.btn-generate-ai').click()");
    await wait("document.querySelector('#ai-topic-error[role=\"alert\"]')");

    // Select 5 Qs preset ("Quick Sprint") and submit
    await evaluate("document.querySelectorAll('.ai-preset-card')[1].click()");
    await evaluate("document.querySelector('#ai-topic-input').focus()");
    await send('Input.insertText', { text: 'Data Structures & Algorithms' });
    await evaluate("document.querySelector('.btn-generate-ai').click()");

    await wait("document.querySelector('.take-ai-container .quiz-question')");
    const badge = await evaluate("document.querySelector('.ai-quiz-topic-badge')?.textContent || ''");
    assert.match(badge, /Curated Bank/);

    const fallbackBanner = await evaluate("Boolean(document.querySelector('.ai-quiz-fallback-banner'))");
    assert.equal(fallbackBanner, true);

    const pillBox = await evaluate(`(() => {
      const r = document.querySelector('.ai-quiz-nav-pill')?.getBoundingClientRect();
      return r ? { width: Math.round(r.width), height: Math.round(r.height) } : null;
    })()`);
    assert.ok(pillBox && pillBox.width >= 44 && pillBox.height >= 44, `Undersized AI nav pill: ${JSON.stringify(pillBox)}`);

    // Complete 5 Qs and verify revision review summary
    await answerQuestions(5, false);
    await wait("document.querySelector('.quiz-revision-review')");
    await wait("getComputedStyle(document.querySelector('.take-ai-container')).opacity === '1'");
    await screenshot('take-ai-quiz-review-dark-1280-after');
  });
  await check('AI quiz setup survives a same-tab reload and restores the curated entry', async () => {
    const readSetup = "JSON.parse(sessionStorage.getItem('pph_aiQuizParams'))";
    const setup = await evaluate(readSetup);
    assert.equal(setup.topic, 'Data Structures & Algorithms');
    assert.equal(setup.numQuestions, 5);
    await send('Page.reload');
    await wait("document.querySelector('.take-ai-container .quiz-question') && document.querySelector('.ai-quiz-topic-badge').textContent.includes('Curated Bank')");
    assert.deepEqual(await evaluate(readSetup), setup);
    assert.equal(await evaluate("document.querySelectorAll('.ai-quiz-nav-pill').length"), 5);
  });

}
