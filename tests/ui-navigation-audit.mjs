import assert from 'node:assert/strict';

export async function auditNavigation({ send, check, navigate, evaluate, wait, key, screenshot, report, stage, baseOrigin }) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(baseOrigin).hostname));
  report.target = 'navigation';
  const size = width => send('Emulation.setDeviceMetricsOverride', { width, height: width < 768 ? 844 : 940, deviceScaleFactor: 1, mobile: false });
  const click = async selector => {
    await wait(`document.querySelector('${selector}')?.getClientRects().length`);
    await evaluate(`document.querySelector('${selector}').click()`);
  };
  const type = async text => {
    await send('Input.insertText', { text });
    await evaluate('new Promise(resolve => setTimeout(resolve, 300))');
  };
  const focused = 'document.activeElement.matches(".cmd-palette__input")';
  const open = async () => {
    await evaluate('document.querySelector(".cmd-trigger-btn").focus()');
    await key('k', 'KeyK', 2);
    await wait(focused);
  };
  const settled = () => wait("!document.getAnimations().some(a=>a.playState==='running' && a.effect.getTiming().iterations===1 && a.effect.getTiming().duration<1000)");
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('pph_analytics_consent','declined');
    sessionStorage.setItem('pph_install_dismissed','true');
  ` });
  for (const mode of ['light', 'dark']) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
    for (const width of [360, 390, 768, 1024, 1280, 1536]) {
      await check(`${mode} ${width} shell and search`, async () => {
        await size(width);
        await navigate('');
        await settled();
        assert.equal(await evaluate('document.documentElement.style.colorScheme'), mode);
        await screenshot(`home-${mode}-${width}-${stage}`);
        const mobile = width < 1024;
        const nav = mobile ? '.mobile-grid' : '.desktop-nav-links';
        const trigger = nav + ' .quiz-disclosure > button';
        if (stage !== 'before') {
          const controls = await evaluate(`[...document.querySelectorAll('header.header-sticky button, .mobile-grid button')].filter(el => el.getClientRects().length).map(el=>{
            const r = el.getBoundingClientRect();
            return [el.innerText, r.x, r.right, r.width, r.height];
          })`);
          for (const [label, x, end, w, h] of controls) {
            assert.ok(x >= 0 && end <= width && w >= 44 && h >= 44, JSON.stringify({ label, x, end, w, h }));
          }
          await evaluate(`document.querySelector('${trigger}').focus()`);
          await key('ArrowDown');
          await wait('document.activeElement.textContent === "Practice Quiz"');
          await key('End');
          await wait('document.activeElement.textContent === "AI Quiz Generator"');
          await screenshot(`quizzes-${mode}-${width}-${stage}`);
          await key('Escape');
          assert.equal(await evaluate(`document.activeElement.matches('${trigger}')`), true);
        }
        await open();
        await type('csc 211');
        await screenshot(`search-${mode}-${width}-${stage}`);
        if (stage !== 'before') {
          const selected = 'document.getElementById(document.activeElement.getAttribute("aria-activedescendant"))';
          await wait(selected + '?.textContent.includes("CSC211")');
          await key('End');
          assert.equal(await evaluate(selected + ' === document.querySelector(".cmd-palette__item:last-of-type:last-child[aria-selected=true]")'), true);
          await key('Home');
          await key('ArrowDown');
          await key('ArrowUp');
          assert.equal(await evaluate(selected + ' === document.querySelector(".cmd-palette__item")'), true);
        }
        await key('Escape');
        await wait('!document.querySelector("dialog[open]")');
        if (stage !== 'before') {
          await wait('document.activeElement.matches(".cmd-trigger-btn")');
          if (mobile) {
            await click('.mobile-grid > button:last-child');
            await wait(focused);
            await click('.cmd-palette__close');
            await wait('!document.querySelector("dialog[open]")');
          }
          await click(trigger);
          await click(nav + ' .quiz-links button:' + (mobile ? 'first' : 'last') + '-child');
          await wait(mobile ? 'document.querySelector(".quiz-container")' : 'document.querySelector("[role=radiogroup]")');
          assert.equal(await evaluate(`document.querySelector('${trigger}').classList.contains('active')`), true);
        }
      });
    }
  }

  if (stage === 'before') return;
  const direct = async (hash, selector) => {
    await send('Page.navigate', { url: baseOrigin + '/#' + hash });
    await wait(`document.querySelector('${selector}')`);
  };
  const command = async text => {
    await open();
    await type(text);
    await wait('document.querySelector(".cmd-palette__item--selected") && document.querySelector(".cmd-palette__input").value === ' + JSON.stringify(text));
    await key('Enter');
  };
  for (const mode of ['light', 'dark']) {
    await size(mode === 'light' ? 390 : 1280);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
    await check(mode + ' empty search and modal isolation', async () => {
      await navigate('');
      await key('k', 'KeyK', 4);
      await wait(focused);
      await type('zzzzzzzz');
      await wait('document.querySelector(".cmd-palette__empty-text")');
      await key('Tab');
      assert.ok(await evaluate(focused));
      await key('Escape');
      await command('sign in');
      await wait('document.querySelector(".auth-modal-dialog[open]")');
      await key('k', 'KeyK', 2);
      assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'), 1);
      await key('Escape');
      await wait('!document.querySelector("dialog[open]")');
    });
    await check(mode + ' quiz deep link and course change', async () => {
      await navigate('');
      await command('csc 211 quiz');
      await wait('document.querySelector(".quiz-selected-badge")?.textContent.includes("CSC211")');
      await click('.quiz-back-btn');
      await wait('location.hash === "#quiz" && document.querySelector(".quiz-subject-card")');
    });
    await check(mode + ' study intent, refresh, Back and Forward', async () => {
      await navigate('');
      await command('flashcards');
      const flash = 'document.querySelector("#study-tab-flashcards")?.ariaSelected === "true"';
      await wait(flash);
      await click('#study-tab-revision');
      await wait('location.hash.includes("revision")');
      await evaluate('history.back()');
      await wait(flash);
      await evaluate('history.forward()');
      await wait('document.querySelector("#study-tab-revision")?.ariaSelected === "true"');
      await direct('flashcards', '#study-tab-flashcards');
      await wait(flash);
      await send('Page.reload');
      await wait('document.readyState === "complete" && ' + flash);
      await command('CSC371 cheat sheet');
      await wait('document.activeElement.id === "sheet-CSC371" && document.title.includes("Cheat Sheets")');
    });
    await check(mode + ' course, paper, history and contextual breadcrumbs', async () => {
      await navigate('');
      await command('csc 211');
      await wait('location.hash.includes("code=CSC211") && document.querySelector(".btn-view-paper")');
      await evaluate('document.querySelector("#paper-search-input").focus()');
      await type('sample');
      await wait('location.hash.includes("q=sample")');
      await click('.btn-view-paper');
      await wait('document.querySelector(".paperview-question-card")');
      await evaluate('history.back()');
      await wait('document.querySelector("#paper-search-input")?.value === "sample"');
      await evaluate('history.forward()');
      await wait('document.querySelector(".paperview-question-card")');
      await click('.breadcrumbs-item:nth-child(2) button');
      await wait('document.querySelector("#paper-search-input")?.value === "sample"');
      await command('CSC371 sample');
      await wait('document.querySelector(".paperview-question-card") && document.title.includes("CSC371")');
    });
    await check(mode + ' same-route query, preserved keys and guest guards', async () => {
      await navigate('');
      await direct('subjects?q=CSC211&source=shared', '.subjects-search-bar');
      await wait('document.querySelector(".subjects-search-bar").value === "CSC211"');
      await click('.subjects-search-clear-btn');
      await wait('location.hash === "#subjects?source=shared"');
      await command('midterm');
      await wait('location.hash === "#subjects?exam=Midterm" && document.querySelector(".active-filter-chip")');
      await evaluate('history.back()');
      await wait('location.hash.includes("source=shared") && !document.querySelector(".active-filter-chip")');
      for (const route of ['admin-generate', 'admin-paste']) {
        await navigate(route);
        assert.equal(await evaluate('document.querySelector(".guard-shell h1").textContent'), 'Authentication Required');
      }
    });
  }
}
