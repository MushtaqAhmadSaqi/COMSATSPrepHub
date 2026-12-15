import assert from 'node:assert/strict';

export async function auditPapers({ send, check, navigate, evaluate, wait, key, screenshot, report, stage, baseOrigin }) {
  report.target = 'papers';
  report.stage = stage;
  report.measurements = [];

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `try {
      localStorage.setItem('pph_analytics_consent', 'declined');
      sessionStorage.setItem('pph_install_dismissed', 'true');
      sessionStorage.setItem('pph_selectedSubject', JSON.stringify({
        name: 'Data Structures & Algorithms',
        code: 'CSC211',
        department: 'CS & IT'
      }));
      if (!sessionStorage.getItem('pph_selectedPaper')) {
        sessionStorage.setItem('pph_selectedPaper', JSON.stringify({
          id: 'ui-audit-paper',
          title: 'Data Structures Midterm 2025',
          subjectName: 'Data Structures & Algorithms',
          subjectCode: 'CSC211',
          department: 'CS & IT',
          term: 'Midterm',
          semester: 'Fall',
          year: 2025,
          totalMarks: 30,
          isSample: true
        }));
      }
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

  const routes = ['subjects', 'subject-papers', 'paper-view'];
  const widths = [360, 390, 768, 1280, 1536];

  for (const theme of process.env.UI_AUDIT_TARGET === 'reader' ? [] : ['light', 'dark']) {
    await setTheme(theme);
    for (const width of widths) {
      await setViewport(width);
      for (const route of routes) {
        await navigate(route);
        await wait("!document.querySelector('main [aria-busy=true]')");
        if (route === 'paper-view') {
          await wait("document.querySelector('.paperview-question-card')");
        }
        await wait("Array.from(document.querySelectorAll('.subject-card')).every(c => getComputedStyle(c).opacity === '1')");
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
          const rectTop = (sel) => {
            const el = document.querySelector(sel);
            if (!el || !el.getClientRects().length) return null;
            return Math.round(el.getBoundingClientRect().top);
          };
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
            documentScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            h1Count: main.querySelectorAll('h1').length,
            bookmarkTop: rectTop('.btn-bookmark-paper'),
            questionTop: rectTop('.paperview-question-card'),
            bottomNavTop: rectTop('.mobile-bottom-nav'),
            overflowing,
            undersized
          };
        })()`);

        report.measurements.push({ route, theme, width, ...metrics });

        await check(`${route} ${theme} at ${width}px`, async () => {
          assert.ok(metrics.documentScrollWidth <= metrics.viewportWidth, `Overflow: ${metrics.documentScrollWidth} > ${metrics.viewportWidth}`);
          if (stage !== 'before') {
            assert.deepEqual(metrics.overflowing, []);
            assert.deepEqual(metrics.undersized, []);
            if (route === 'paper-view') {
              assert.equal(metrics.h1Count, 1);
              if (width === 360) {
                assert.ok(metrics.questionTop !== null && metrics.questionTop < 760, `Question 1 top=${metrics.questionTop}`);
                assert.ok(!metrics.bottomNavTop || metrics.questionTop < metrics.bottomNavTop, `Question 1 below bottom nav`);
              }
            }
            if (route === 'subject-papers' && width === 360) {
              assert.ok(metrics.bookmarkTop !== null && metrics.bookmarkTop < 700, `First bookmark top=${metrics.bookmarkTop}`);
              assert.ok(!metrics.bottomNavTop || metrics.bookmarkTop < metrics.bottomNavTop, `First bookmark below bottom nav`);
            }
          }
        });

        await screenshot(`${route}-${theme}-${width}-${stage}`);
      }
    }
  }

  if (stage === 'before') return;

  // Subjects URL filter + view persistence across reload
  await setTheme('dark');
  await setViewport(1280);
  await check('Subjects URL filter and list view survive reload', async () => {
    await send('Page.navigate', { url: `${baseOrigin}/#subjects?dept=CS+%26+IT&level=200&view=list` });
    await wait("document.querySelector('.subjects-list') && !document.querySelector('main [aria-busy=true]')");
    const count = await evaluate("document.querySelectorAll('.subjects-list-row').length");
    assert.ok(count > 0 && count < 15, `Expected filtered 200-level CS & IT courses, got ${count}`);
    await screenshot('subjects-list-dark-1280-after');
    await send('Page.reload');
    await wait("document.querySelector('.subjects-list') && location.hash.includes('view=list') && location.hash.includes('level=200')");
  });

  // PaperView Warm Paper + Mobile Zoom + Outline + Focus Mode + Bookmark/Notes + Print
  await setTheme('light');
  await setViewport(360);
  await navigate('paper-view');
  await wait("document.querySelector('.paperview-question-card')");

  await check('PaperView warm paper surface and mobile zoom scaling', async () => {
    await evaluate("document.querySelector('.paperview-tools-toggle').click()");
    await wait("document.querySelector('[aria-label=\"Warm paper reading surface\"]')");
    const initialPx = await evaluate("parseFloat(getComputedStyle(document.querySelector('.paperview-question-content')).fontSize)");
    await evaluate("document.querySelector('[aria-label=\"Warm paper reading surface\"]').click()");
    await wait("document.querySelector('.paperview-exam-sheet--warm')");
    await evaluate("document.querySelector('[aria-label=\"Zoom in\"]').click()");
    const zoomedPx = await evaluate("parseFloat(getComputedStyle(document.querySelector('.paperview-question-content')).fontSize)");
    assert.ok(zoomedPx > initialPx, `Expected mobile zoom font increase (${initialPx} -> ${zoomedPx})`);
    await screenshot('paper-view-warm-light-360-after');
    await evaluate("document.querySelector('[aria-label=\"Zoom out\"]').click()");
    await evaluate("document.querySelector('[aria-label=\"Warm paper reading surface\"]').click()");
  });

  await setTheme('dark');
  await setViewport(1280);
  await navigate('paper-view');
  await wait("document.querySelector('.paperview-question-card')");

  await check('PaperView Focus mode hides chrome, Outline jumps, and Escape exits cleanly', async () => {
    await evaluate("document.querySelector('[aria-label=\"Toggle focus reading mode\"]').click()");
    await wait("document.documentElement.dataset.readerFocus === 'true'");
    const headerDisplay = await evaluate("getComputedStyle(document.querySelector('.header-sticky')).display");
    assert.equal(headerDisplay, 'none');
    await screenshot('paper-view-focus-dark-1280-after');
    await evaluate("document.querySelector('[aria-label=\"Toggle question outline\"]')?.click()");
    await wait("document.querySelector('.paperview-outline-btn-item')");
    await evaluate("document.querySelectorAll('.paperview-outline-btn-item')[1]?.click()");
    await key('Escape');
    await wait("!document.documentElement.dataset.readerFocus");
  });

  await check('Reader restores saved bookmark and notes after reload', async () => {
    await evaluate(`document.querySelector('[aria-label="Bookmark this paper"]').click()`);
    await evaluate(`document.querySelector('[aria-label="Toggle personal study notes"]').click()`);
    await evaluate("document.querySelector('.paperview-notes-textarea').focus()");
    await send('Input.insertText', { text: 'Review the boundary cases.' });
    await evaluate("document.querySelector('.paperview-btn-save-note').click()");
    await send('Page.reload');
    await wait(`document.querySelector('[aria-label="Remove paper bookmark"]')`);
    await evaluate(`document.querySelector('[aria-label="Toggle personal study notes"]').click()`);
    await wait(`document.querySelector('.paperview-notes-textarea').value === 'Review the boundary cases.'`);
  });

  await check('Reader contains genuinely wide rendered math, diagrams, code and tables at 360 px', async () => {
    const originalPaper = await evaluate("sessionStorage.getItem('pph_selectedPaper')");
    const matrixRow = Array.from({ length: 8 }, (_, i) => 'a_{' + (i + 10) + '}^{2025}').join(' & ');
    const fixture = {
      id: 'wide-math-audit-paper',
      title: 'Reader rendering fixture',
      subjectCode: 'MTH231',
      term: 'Sample',
      isSample: true,
      questions: [{
        id: 'fixture-question',
        question_number: 1,
        question_text: [
          'توانائی کا فارمولا $E = mc^2$ ہے۔ Use the equation and the listed data to explain the result.',
          '',
          '$$' + String.raw`\begin{pmatrix}` + matrixRow + String.raw`\\ ` + matrixRow +
            String.raw`\end{pmatrix} + \int_0^1 \frac{x^2}{1+x} dx` + '$$',
          '',
          '| Column one | Column two | Column three | Column four | Column five |',
          '| --- | --- | --- | --- | --- |',
          '| Alpha | Beta | Gamma | Delta | Epsilon |',
          '',
          '```mermaid', 'graph TD', 'A[Input] --> B[Result]', '```',
          '',
          '```text', 'long_identifier_'.repeat(16), '```'
        ].join('\n')
      }]
    };
    try {
      await setViewport(360);
      await evaluate(`sessionStorage.setItem('pph_selectedPaper', ${JSON.stringify(JSON.stringify(fixture))})`);
      await send('Page.reload');
      await wait("document.querySelector('.paperview-title')?.textContent.includes('Reader rendering fixture')");
      try {
        await wait("document.querySelector('.math-display-container .katex') && document.querySelector('.mermaid-svg-container svg')");
      } catch (error) {
        const rendered = await evaluate(`({
          formula: document.querySelector('.math-fallback-text')?.textContent,
          diagramSource: document.querySelector('.diagram-code')?.textContent,
          katex: document.querySelectorAll('.katex').length,
          diagramSvg: Boolean(document.querySelector('.mermaid-svg-container svg'))
        })`);
        throw new Error(error.message + ' ' + JSON.stringify(rendered));
      }
      const rendered = await evaluate(`(() => {
        const equation = document.querySelector('.math-display-container');
        equation.focus();
        equation.scrollLeft = equation.scrollWidth;
        return {
          mathFocused: document.activeElement === equation,
          canScroll: equation.scrollLeft > 0,
          hasDiagramLabels: ['Input', 'Result'].every(label =>
            Array.from(document.querySelectorAll('.mermaid-svg-container svg text')).some(node => node.textContent.trim() === label)
          ),
          hasTable: Boolean(document.querySelector('.math-table td')),
          hasCode: Boolean(document.querySelector('.code-block-card pre')),
          hasUrdu: document.querySelector('.paperview-question-content').textContent.includes('توانائی'),
          fallback: Boolean(document.querySelector('.math-render-fallback')),
          docFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth
        };
      })()`);
      assert.deepEqual(rendered, {
        mathFocused: true, canScroll: true, hasDiagramLabels: true, hasTable: true, hasCode: true,
        hasUrdu: true, fallback: false, docFits: true
      });
      await screenshot('paper-view-math-dark-360-after');
    } finally {
      await evaluate(`sessionStorage.setItem('pph_selectedPaper', ${JSON.stringify(originalPaper)})`);
      await setViewport(1280);
      await send('Page.reload');
      await wait("document.querySelector('.paperview-question-card')");
    }
  });

  await check('PaperView print media hides chrome and toolbars', async () => {
    await send('Emulation.setEmulatedMedia', { media: 'print' });
    const hidden = await evaluate(`(() => ({
      header: getComputedStyle(document.querySelector('.header-sticky')).display,
      footer: getComputedStyle(document.querySelector('.app-footer')).display,
      actions: getComputedStyle(document.querySelector('.paperview-top-actions')).display,
      questionInk: getComputedStyle(document.querySelector('.paperview-question-content .math-text-container')).color
    }))()`);
    assert.deepEqual(hidden, { header: 'none', footer: 'none', actions: 'none', questionInk: 'rgb(0, 0, 0)' });
    await send('Emulation.setEmulatedMedia', { media: 'screen' });
  });
}
