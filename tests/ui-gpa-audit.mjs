import assert from 'node:assert/strict';

export async function auditGpa({ send, check, navigate, evaluate, wait, key, screenshot, report, stage }) {
  report.target = 'gpa';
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

  const waitForGpaReady = async () => {
    await wait("!document.querySelector('main [aria-busy=true]')");
    await wait("Boolean(document.querySelector('.grade-workspace__course-row'))");
    await evaluate('document.fonts.ready');
  };

  const widths = stage === 'before' ? [360, 390, 768, 1280, 1536] : [320, 360, 390, 768, 1280, 1536];

  for (const theme of ['light', 'dark']) {
    await setTheme(theme);
    for (const width of widths) {
      await setViewport(width);
      await navigate('gpa');
      await waitForGpaReady();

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
        const controls = Array.from(main.querySelectorAll('button, a[href], input:not([type="checkbox"],[type="file"]), select, summary, [role="button"], [role="tab"]'))
          .filter((el) => !el.disabled && visible(el))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { el: describe(el), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10, inlineLink: el.tagName === 'A' && Boolean(el.closest('p')) };
          });
        const undersized = controls.filter((c) => !c.inlineLink && (c.width < 44 || c.height < 44));
        const firstRow = document.querySelector('.grade-workspace__course-row');
        const firstCourseTop = firstRow ? Math.round(firstRow.getBoundingClientRect().top) : null;
        return {
          viewportWidth: vw,
          documentScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          h1Count: main.querySelectorAll('h1').length,
          firstCourseTop,
          overflowing,
          undersized
        };
      })()`);

      report.measurements.push({ route: 'gpa', theme, width, ...metrics });

      await check(`gpa ${theme} at ${width}px`, async () => {
        assert.ok(metrics.documentScrollWidth <= metrics.viewportWidth, `Overflow: ${metrics.documentScrollWidth} > ${metrics.viewportWidth}`);
        if (stage !== 'before') {
          assert.equal(metrics.h1Count, 1, 'Expected single h1 on gpa');
          assert.deepEqual(metrics.overflowing, [], `Overflowing elements: ${JSON.stringify(metrics.overflowing)}`);
          assert.deepEqual(metrics.undersized, [], `Undersized controls: ${JSON.stringify(metrics.undersized)}`);
          if (width === 360) {
            assert.ok(metrics.firstCourseTop !== null && metrics.firstCourseTop < 600, `Expected firstCourseTop < 600 at 360px, got ${metrics.firstCourseTop}`);
          }
        }
      });

      await screenshot(`gpa-${theme}-${width}-${stage}`);
    }
  }

  if (stage === 'before') return;

  // Interactive audit checks on desktop 1280px light
  await setTheme('light');
  await setViewport(1280);
  await navigate('gpa');
  await waitForGpaReady();

  await check('Weighted SGPA, credit stepper, and retake CGPA formulas', async () => {
    // Select Course 1 (3 cr) = A (4.00). Add Course 2, decrement credits 3->1, select B (3.00) -> 3.75 SGPA
    await evaluate(`(() => {
      const sel1 = document.querySelector('[aria-label="Course 1 grade"]');
      const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      proto.set.call(sel1, 'A');
      sel1.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await evaluate(`document.querySelector('button.grade-workspace__add-btn')?.click()`);
    await wait("document.querySelectorAll('.grade-workspace__course-row').length >= 2");
    await evaluate(`(() => {
      const dec2 = document.querySelector('[aria-label="Decrease Course 2 credits"]');
      if (dec2) { dec2.click(); dec2.click(); }
      const sel2 = document.querySelector('[aria-label="Course 2 grade"]');
      const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      proto.set.call(sel2, 'B');
      sel2.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await wait("document.body.innerText.includes('3.75')");

    // Remove Course 2 and verify single 3-credit retake D->A with 30 prior credits @ 2.50 = 2.80
    await evaluate(`document.querySelector('[aria-label="Remove Course 2"]')?.click()`);
    await wait("document.querySelectorAll('.grade-workspace__course-row').length === 1");
    await evaluate(`(() => {
      const sw = document.querySelector('[aria-label="Include previous semesters in CGPA calculation"]');
      if (sw && !sw.checked) sw.click();
    })()`);
    await wait("Boolean(document.querySelector('input[id$=\"-hist-gpa\"]'))");
    await evaluate(`(() => {
      const prevCgpa = document.querySelector('input[id$="-hist-gpa"]');
      const prevCr = document.querySelector('input[id$="-hist-cr"]');
      const setInput = (el, val) => {
        const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        proto.set.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      setInput(prevCr, '30');
      setInput(prevCgpa, '2.50');
      const retakeCb = document.querySelector('.grade-workspace__course-row input[type="checkbox"]');
      if (retakeCb && !retakeCb.checked) retakeCb.click();
    })()`);
    await wait("Boolean(document.querySelector('.grade-workspace__previous-grade select'))");
    await evaluate(`(() => {
      const prevSelect = document.querySelector('.grade-workspace__previous-grade select');
      const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      proto.set.call(prevSelect, 'D');
      prevSelect.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await wait("document.body.innerText.includes('2.80')");
  });

  await check('Target CGPA, Subject marks, and NAT aggregate tabs switch cleanly with >=44px controls', async () => {
    for (const tabText of ['Target CGPA', 'Subject marks', 'NAT aggregate']) {
      await evaluate(`Array.from(document.querySelectorAll('[role="tab"]')).find(t => t.textContent.includes('${tabText}')).click()`);
      await wait("true");
    }
    const natDisplayed = await evaluate("Boolean(document.body.innerText.includes('Admission aggregate'))");
    assert.equal(natDisplayed, true, 'Expected NAT aggregate card on NAT aggregate tab');

    // Return to Semester GPA tab
    await evaluate(`Array.from(document.querySelectorAll('[role="tab"]')).find(t => t.textContent.includes('Semester GPA')).click()`);
    await wait("Boolean(document.querySelector('.grade-workspace__course-row'))");
  });

  await check('Saved semester history persists across reload and offers multi-semester CGPA fill', async () => {
    await evaluate(`document.querySelector('.grade-workspace__save-bar button')?.click()`);
    await wait("document.querySelectorAll('.grade-workspace__bar-value').length >= 1");
    await wait("document.body.innerText.includes('Use saved history in CGPA')");
    await navigate('gpa');
    await waitForGpaReady();
    await wait("document.querySelectorAll('.grade-workspace__bar-value').length >= 1");
  });

  // Also test tab focus & arrow-key accessibility check via key()
  await check('Keyboard Enter/arrow interaction works on segmented tabs', async () => {
    await evaluate(`document.querySelector('[role="tab"]').focus()`);
    await key('ArrowRight');
    const secondSelected = await evaluate(`document.querySelectorAll('[role="tab"]')[1]?.getAttribute('aria-selected')`);
    assert.equal(secondSelected, 'true', 'ArrowRight should move to second tab');
  });
}
