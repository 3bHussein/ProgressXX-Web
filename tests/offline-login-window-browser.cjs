const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:8765';
const deviceKey = 'pxx_commercial_auth_preview_v1:device';
const account = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'offline@example.test' };

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 750 } });
    const errors = [];
    let requests = 0;
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (!url.hostname.endsWith('.supabase.co')) return route.abort();
      requests++;
      if (url.pathname.startsWith('/auth/v1/')) {
        return route.fulfill({ json: {
          access_token: 'mock-access', refresh_token: 'mock-refresh',
          expires_at: Math.floor(Date.now() / 1000) + 3600, user: account
        } });
      }
      return route.fulfill({ json: url.pathname.endsWith('/user_app_snapshots')
        ? [{ payload: { 'qa-login-account': 'retained', 'progressx-reminders': '[]' } }] : [] });
    });

    async function open(path = '/index.html') {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.text().includes('Account activation failed')) errors.push(message.text());
      });
      page.on('dialog', dialog => dialog.accept());
      const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200);
      return page;
    }

    async function expectLocked(page) {
      await page.locator('#pxCommercialGate').waitFor({ state: 'visible' });
      assert.equal(await page.evaluate(() => window.__pxCommercialReady()), false);
      assert.equal(await page.locator('#pxSignin').isDisabled(), true);
      assert.match(await page.locator('#pxMintAuthTagline').textContent(), /offline/i);
    }

    let page = await open();
    await page.fill('#pxEmail', account.email);
    await page.fill('#pxPassword', 'mock-sign-in-only');
    await page.click('#pxSignin');
    await page.locator('#pxCommercialGate').waitFor({ state: 'hidden' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const record = await page.evaluate(({ key }) => {
      const saved = JSON.parse(localStorage.getItem(key));
      saved.verifiedAt = Date.now() - (23 * 60 + 59) * 60 * 1000;
      saved.session.expires_at = Math.floor(Date.now() / 1000) - 100;
      localStorage.setItem(key, JSON.stringify(saved));
      return saved;
    }, { key: deviceKey });

    await context.setOffline(true);
    const onlineRequests = requests;
    await page.close();
    page = await open('/?from=installed-app');
    try {
      await page.waitForFunction(() => window.__pxSaveState().localWorkspace && document.getElementById('pxCommercialGate').hidden, null, { timeout: 8000 });
    } catch (error) {
      const state = await page.evaluate(key => ({
        online: navigator.onLine, workspace: window.__pxSaveState(),
        hasSession: Boolean(localStorage.getItem(key)),
        status: document.getElementById('pxLoginMessage').textContent
      }), deviceKey);
      throw new Error(JSON.stringify({ state, errors }), { cause: error });
    }
    assert.equal(await page.evaluate(() => window.__pxSaveState().scope), account.id);
    assert.equal(await page.evaluate(() => window.__pxActiveStore.getItem('qa-login-account')), 'retained');
    assert.equal(requests, onlineRequests);

    // An explicit sign-out removes the device session even while offline.
    await page.evaluate(() => document.getElementById('pxLogout').click());
    await expectLocked(page);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), deviceKey), null);

    // An out-of-window record leaves the saved workspace locked after a fresh launch.
    await page.evaluate(({ key, saved }) => {
      saved.verifiedAt = Date.now() - 24 * 3600 * 1000 - 1000;
      localStorage.setItem(key, JSON.stringify(saved));
    }, { key: deviceKey, saved: record });
    await page.close();
    page = await open();
    await expectLocked(page);
    assert.equal(await page.evaluate(() => window.__pxSaveState().scope), null);
    assert.equal(requests, onlineRequests);
    assert.deepEqual(errors, []);
    console.log('PASS: real offline shell, new tab without sessionStorage, 23h59m restore, 24h expiry and offline sign-out');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
