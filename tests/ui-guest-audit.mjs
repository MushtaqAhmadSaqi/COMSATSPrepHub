import assert from 'node:assert/strict';

// Run via UI_AUDIT_GUEST=1 in .ui-audit-browser.mjs against a production preview.
// All data is local to the harness's temporary profile. API calls return 503.
export async function auditGuest({ send, check, navigate, evaluate, wait, key, screenshot, report, stage, baseOrigin }) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(baseOrigin).hostname), 'Use a local preview');
  report.target = 'guest';
  report.stage = stage;
  report.measurements = [];
  const element = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const visible = selector => wait(`${element(selector)}?.getClientRects().length`);
  const click = async selector => {
    await visible(selector);
    await evaluate(`${element(selector)}.click()`);
  };
  const text = selector => evaluate(`${element(selector)}.textContent.trim()`);
  const tabTo = async selector => {
    await visible(selector);
    for (let i = 0; i < 50; i++) {
      if (await evaluate(`document.activeElement.matches(${JSON.stringify(selector)})`)) return;
      await key('Tab');
    }
    assert.fail(`Tab did not reach ${selector}`);
  };
  const answer = async count => {
    for (let index = 1; index <= count; index++) {
      await visible(`.quiz-progress-bar[aria-valuenow="${index}"]`);
      const digit = String(1 + (index - 1) % 4);
      await key(digit, 'Digit' + digit);
      await visible('.btn-quiz-next:enabled');
      await key('Enter');
      await visible('.btn-quiz-finish-next');
      await key('Enter');
    }
  };
  async function regularQuiz(timed, theme, width) {
    await navigate('quiz');
    await tabTo('.quiz-subject-card');
    await key('Enter');
    await tabTo(`[aria-label="Select quiz mode"] button:${timed ? 'last' : 'first'}-child`);
    await key('Enter');
    await tabTo('.quiz-count-chip:first-child');
    await key('Enter');
    await tabTo('.quiz-generate-btn');
    await key('Enter');
    await visible('.quiz-question');
    if (timed) {
      await visible('[role=timer]');
      assert.equal(await evaluate("!!document.querySelector('.brand-logo')"), false);
    }
    await answer(5);
    await visible('.quiz-card--summary');
    await visible('.brand-logo');
    assert.equal(await evaluate("document.querySelectorAll('.quiz-review-item').length"), 5);
    const missed = Number(await text('.quiz-stat-value--danger'));
    report.measurements.push({ theme, width, timed, missed });
    if (missed) {
      await tabTo('.quiz-review-retry-btn');
      await key('Enter');
      await visible('.quiz-question');
      assert.equal(await evaluate("document.querySelectorAll('.quiz-nav-pill').length"), missed);
      await answer(missed);
      await visible('.quiz-card--summary');
      assert.equal(await evaluate("document.querySelectorAll('.quiz-review-item').length"), missed);
    }
  }
  async function paper() {
    await navigate('paper-view');
    const bookmark = '.paperview-btn-secondary[aria-pressed]';
    const notes = '.paperview-btn-secondary[aria-expanded]';
    await click(bookmark);
    await click(notes);
    await visible('.paperview-notes-textarea');
    await evaluate("document.querySelector('.paperview-notes-textarea').focus()");
    await send('Input.insertText', { text: 'Review question 1' });
    await click('.paperview-notes-actions button');
    await navigate('paper-view');
    await visible(bookmark + '[aria-pressed=true]');
    await click(notes);
    await wait("document.querySelector('.paperview-notes-textarea')?.value === 'Review question 1'");
  }
  async function gpa() {
    await navigate('gpa');
    for (const type of ['text/plain', 'image/png']) {
      await evaluate(`(() => {
        const input = document.querySelector('.grade-workspace__image-import input[type=file]');
        const files = new DataTransfer();
        files.items.add(new File(['test'], 'test', { type: '${type}' }));
        input.files = files.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await wait(type === 'text/plain' ? "document.body.innerText.includes('Upload a PNG')" :
        "document.body.innerText.includes('Blocked for isolated UI audit')");
    }
    assert.equal(await evaluate("document.querySelectorAll('.grade-workspace__course-row').length"), 1);
    await evaluate(`(() => {
      const grade = document.querySelector('[aria-label="Course 1 grade"]');
      grade.value = 'A-';
      grade.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await visible('.grade-workspace__save-bar button');
    assert.equal(await text('.grade-workspace__save-bar button'), 'Save 3.66');
    await click('.grade-workspace__save-bar button');
    await navigate('gpa');
    await visible('.grade-workspace__bar-value');
    assert.equal(await text('.grade-workspace__bar-value'), '3.66');
  }
  async function daily() {
    await navigate('study-hub');
    for (let i = 0; i < 5; i++) await click('.daily-option-btn:enabled');
    await visible('.daily-challenge-summary strong');
    const score = await text('.daily-challenge-summary strong');
    await navigate('study-hub');
    assert.match(await text('.daily-challenge-title'), /completed today/);
    assert.equal(await text('.daily-challenge-summary strong'), score + '/5');
  }
  async function flashcards(theme, width) {
    await navigate('study-hub');
    await click('#study-tab-flashcards');
    await visible('#flashcard-prompt');
    const front = await text('#flashcard-prompt p');
    await click('.flashcard-actions .revision-star-btn');
    await visible('.flashcard-box, .flashcard-empty');
    const emptyAfterStar = await evaluate("!!document.querySelector('.flashcard-empty')");
    report.measurements.push({ theme, width, emptyAfterStar });
    if (emptyAfterStar) {
      console.warn('First star emptied the due queue', theme, width);
      await screenshot(`first-star-${theme}-${width}-${stage}`);
    }
    await navigate('study-hub');
    await click('#study-tab-flashcards');
    await visible('.flashcard-box');
    assert.equal(await text('#flashcard-prompt p'), front);
    await evaluate("document.querySelector('.flashcard-box').focus()");
    await key('Enter');
    await visible('.flashcard-box.is-flipped');
    await key('2', 'Digit2');
    await wait("document.querySelector('.flashcard-session progress').value === 1");
    await navigate('study-hub');
    await click('#study-tab-flashcards');
    await visible('#flashcard-prompt');
    assert.notEqual(await text('#flashcard-prompt p'), front);
    await click('#study-tab-revision');
    await visible('.revision-card-list summary');
    assert.ok((await text('.revision-card-list summary')).includes(front));
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [360, 768, 1280]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await navigate('');
      // Reset just the isolated test origin between independent guest runs.
      await evaluate(`localStorage.clear(); localStorage.setItem('pph_dark', '${theme === 'dark'}')`);
      const run = (name, task) => check(`${name} · ${theme} ${width}`, async () => {
        await task();
        assert.equal(await evaluate("document.documentElement.classList.contains('dark')"), theme === 'dark');
        assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
      });
      await run('Bookmark and notes', paper);
      await run('GPA import failure, manual save and reload', gpa);
      await run('Keyboard practice and review', () => regularQuiz(false, theme, width));
      await run('Keyboard exam and review', () => regularQuiz(true, theme, width));
      await run('Curated quiz and review', async () => {
        await navigate('take-ai-quiz');
        await visible('.ai-quiz-topic-badge');
        assert.match(await text('.ai-quiz-topic-badge'), /Curated Bank/);
        await answer(5);
        await visible('.quiz-revision-review');
        await wait("getComputedStyle(document.querySelector('.take-ai-container')).opacity === '1'");
        await screenshot(`curated-review-${theme}-${width}-${stage}`);
      });
      await run('Flashcard rating and revision deck', () => flashcards(theme, width));
      await run('Daily challenge persistence', daily);
    }
  }
  await check('Warm GPA reload offline and reconnect', async () => {
    await navigate('gpa');
    await wait('navigator.serviceWorker?.controller');
    const connection = offline => send('Network.emulateNetworkConditions', {
      offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    });
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    try {
      await connection(true);
      await visible('.offline-banner--offline');
      assert.equal(await evaluate("fetch('/offline-probe', {cache:'no-store'}).then(() => true, () => false)"), false);
      await navigate('gpa');
      await visible('.offline-banner--offline');
      assert.equal(await text('.grade-workspace__bar-value'), '3.66');
      await screenshot(`offline-gpa-dark-1280-${stage}`);
    } finally {
      await connection(false);
      await send('Network.setCacheDisabled', { cacheDisabled: false });
    }
    await visible('.offline-banner--online');
  });
}
