import assert from 'node:assert/strict';

export async function auditStudy({ send, check, navigate, evaluate, wait, key, screenshot, report, stage }) {
  report.target = 'secondary-routes';
  const routes = ['dashboard', 'study-hub', 'account', 'auth', 'upload', 'faq', 'about',
    'terms', 'privacy', 'disclaimer', 'admin-generate', 'admin-paste', 'missing-page'];
  const widths = stage === 'before' ? [360, 1280] : [320, 360, 390, 768, 1280, 1536];
  const size = width => send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('pph_analytics_consent', 'declined');
    sessionStorage.setItem('pph_install_dismissed', 'true');
  ` });

  for (const mode of ['light', 'dark']) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
    for (const width of widths) {
      await size(width);
      for (const route of routes) {
        await check(`${route} ${mode} at ${width}px`, async () => {
          await navigate(route);
          assert.equal(await evaluate('document.documentElement.style.colorScheme'), mode);
          assert.equal(await evaluate('document.querySelectorAll("main h1").length'), 1);
          assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Document overflows');
          if ([360, 1280].includes(width)) await screenshot(`${route}-${mode}-${width}-${stage}`);
        });
      }
    }
  }

  if (stage === 'before') return;
  await size(390);
  await check('Guest dashboard shows honest empty states and saves a real exam date', async () => {
    await navigate('dashboard');
    assert.ok(await evaluate("!document.querySelector('.study-dashboard__exam-item') && !document.querySelector('.study-dashboard__activity-list li')"));
    for (const [field, value] of [['.study-dashboard__exam-input', 'CSC211 Midterm'], ['.study-dashboard__exam-date-input', '2099-11-15']]) {
      await evaluate(`(() => {
        const input = document.querySelector('${field}');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '${value}');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
    }
    await evaluate("document.querySelector('.study-dashboard__exam-add').click()");
    await wait("document.querySelector('.study-dashboard__exam-item')?.textContent.includes('CSC211')");
    await navigate('dashboard');
    await wait("document.querySelector('.study-dashboard__exam-item')?.textContent.includes('2099-11-15')");
    await evaluate("document.querySelector('.study-dashboard__exam-remove').click()");
    await wait("!document.querySelector('.study-dashboard__exam-item')");
  });
  await check('Saved paper opens the reader from Dashboard', async () => {
    await navigate('dashboard');
    await evaluate(`localStorage.setItem('pph_bookmarks', JSON.stringify([{
      id: 'fallback-csc211-terminal-2024', subjectCode: 'CSC211',
      subjectName: 'Data Structures & Algorithms', title: 'Saved browser fixture', term: 'Sample'
    }]))`);
    await navigate('dashboard');
    await wait(`document.querySelector('[aria-label="Open Saved browser fixture"]')`);
    await evaluate(`document.querySelector('[aria-label="Open Saved browser fixture"]').click()`);
    await wait("location.hash === '#paper-view' && document.querySelector('.paperview-title')?.textContent.includes('Saved browser fixture')");
  });
  await check('Contribution shows invalid-file and local-only request states', async () => {
    await navigate('upload');
    await evaluate(`(() => {
      const input = document.querySelector('#paper-file-input');
      const files = new DataTransfer();
      files.items.add(new File(['test'], 'invalid.txt', { type: 'text/plain' }));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await wait("document.querySelector('#upload-file-error')?.textContent.includes('PDF')");
    await evaluate("document.querySelector('#upload-tab-request').click()");
    await evaluate(`(() => {
      const fields = document.querySelectorAll('.upload-card input.ai-input');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      ['CSC211', 'Midterm'].forEach((value, index) => {
        setter.call(fields[index], value);
        fields[index].dispatchEvent(new Event('input', { bubbles: true }));
      });
      document.querySelector('.upload-card button[type=submit]').click();
    })()`);
    await wait("document.querySelector('.upload-card [role=alert]')?.textContent.includes('saved in this browser')");
    assert.equal(await evaluate("Boolean(document.querySelector('.upload-success'))"), false);
  });
  await check('Account data-clear cancellation returns focus without clearing', async () => {
    await navigate('account');
    await evaluate("document.querySelector('.account-clear-data').focus()");
    await key('Enter');
    await wait("!!document.querySelector('dialog[open]')");
    await key('Escape');
    await wait("document.activeElement.matches('.account-clear-data')");
  });
  await check('Guest admin guards show sign-in and the auth dialog dismisses', async () => {
    for (const route of ['admin-generate', 'admin-paste']) {
      await navigate(route);
      assert.ok(await evaluate("document.querySelector('.guard-shell h1').textContent.includes('Authentication Required')"));
      await evaluate("document.querySelector('.guard-shell button').click()");
      await wait("!!document.querySelector('dialog.auth-modal-dialog[open]')");
      await key('Escape');
      await wait("!document.querySelector('dialog.auth-modal-dialog[open]')");
    }
  });
}
