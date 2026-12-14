const assert = require('node:assert/strict');
const { browserType } = require('./helpers/browser-engine.cjs');

const origin = process.env.PX_TEST_ORIGIN || 'http://127.0.0.1:8765';
const url = origin + (origin.endsWith('/') ? 'index.html' : '/index.html');
// Keep the mock diary on the same calendar day across UTC and Cairo.
const fixtureTime = new Date('2026-11-12T12:00:00Z');
const fixtureExpiry = Math.floor(fixtureTime.getTime() / 1000) + 3600;
const user = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'nutrition@example.test' };
const original = {
  id: 'prior-cheese', source_id: 'prior-cheese', name: 'My saved cheese',
  serving_qty: 80, serving_unit: 'g', calories: 130, protein_g: 7, carbs_g: 2, fat_g: 10
};
const tables = {
  food_products: new Map([[original.source_id, original]]),
  food_entries: new Map()
};
let snapshot = null;

async function openAccount(browser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  // Exercise account restoration with a verified token. Sign-in form flow has its own browser tests.
  await context.addInitScript(({ user, expiresAt }) => {
    const key = 'pxx_commercial_auth_preview_v1:device';
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify({
      session: { access_token: 'mock-account-token', refresh_token: 'mock-refresh', expires_at: expiresAt, user },
      verifiedAt: (expiresAt - 3600) * 1000,
      baseline: '[]'
    }));
  }, { user, expiresAt: fixtureExpiry });
  const page = await context.newPage();
  await page.clock.setFixedTime(fixtureTime);
  const calls = [];
  page.on('dialog', dialog => dialog.accept());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await context.route('**/*', route => {
    const request = route.request();
    const target = new URL(request.url());
    const respond = data => route.fulfill({ json: data });
    if (target.pathname.startsWith('/auth/v1/')) {
      calls.push(target.pathname);
      return respond({
        access_token: 'mock-account-token', refresh_token: 'mock-refresh',
        expires_at: fixtureExpiry, user
      });
    }
    if (target.pathname.startsWith('/rest/v1/')) {
      const table = target.pathname.split('/').at(-1);
      const method = request.method();
      if (table === 'user_app_snapshots') {
        if (method === 'POST') {
          const row = request.postDataJSON();
          assert.equal(row.user_id, user.id);
          snapshot = row.payload;
          return respond([{}]);
        }
        return respond(snapshot ? [{ payload: snapshot }] : []);
      }
      const rows = tables[table];
      if (!rows) return respond([]);
      if (method === 'POST') {
        const row = request.postDataJSON();
        assert.equal(row.user_id, user.id);
        const key = row.source_id || row.client_id;
        const saved = { ...row, id: 'mock-' + key };
        rows.set(key, saved);
        return respond([saved]);
      }
      const key = target.searchParams.get('source_id')?.slice(3);
      if (method === 'DELETE') {
        rows.delete(key);
        return respond([]);
      }
      return respond(key ? [rows.get(key)].filter(Boolean) : [...rows.values()]);
    }
    if (target.origin === new URL(url).origin) return route.continue();
    return route.abort();
  });

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => window.__pxCommercialReady?.() === true && document.getElementById('pxCommercialGate')?.hidden, null, { polling: 100, timeout: 20000 });
  } catch (error) {
    throw new Error(JSON.stringify({ url: page.url(), calls, errors, gate: await page.locator('#pxCommercialGate').textContent() }), { cause: error });
  }
  await page.evaluate(async () => {
    await window.__pxLoadProducts();
    go('nutrition');
    pxShowAllPageSections('nutrition');
  });
  return { context, page };
}

async function test() {
  const browser = await browserType.launch({ headless: true });
  try {
    const { context, page } = await openAccount(browser, { width: 390, height: 900 });
    assert.equal(await page.evaluate(() => pxLibraryFoods().length), 176);
    assert.equal(tables.food_products.size, 1, 'Defaults must not write account rows');
    assert.equal(await page.evaluate(() => {
      const foods = PX_EGYPTIAN_FOODS;
      return new Set(foods.map(food => food.id)).size === foods.length &&
        foods.every(food => food.name && food.nameAr && food.aliases.length >= 2 && food.reference &&
          food.servingQty === 100 && ['g', 'ml'].includes(food.servingUnit) &&
          [food.calories, food.protein, food.carbs, food.fat].every(value => Number.isFinite(value) && value >= 0));
    }), true);
    assert.equal(await page.evaluate(() => {
      foodProducts.push(normalizeFoodProduct({ id: 'my-baladi', name: 'عَيْش بَلَدِى' }));
      const deduped = !pxLibraryFoods().some(food => food.id === 'eg-baladi');
      foodProducts.pop();
      return deduped;
    }), true);

    await page.evaluate(() => {
      $('pxFoodLibraryDetails').open = true;
      $('foodSearch').value = 'كُشَري';
      renderFoodLibrary();
    });
    const card = page.locator('#foodLibrary [data-food-product-id=eg-koshari]');
    assert.match(await card.innerText(), /Koshari|koshari/);
    assert.match(await card.innerText(), /Estimated.*USDA/);
    if (process.env.PX_SCREENSHOTS) {
      await page.locator('#pxFoodLibraryDetails').screenshot({ path: process.env.PX_SCREENSHOTS + '/progressxx-food-library.png' });
    }
    await page.evaluate(() => {
      pxRevealNavigationTarget($('foodQuickProduct'));
      pxChoiceOpen($('foodQuickProduct'));
    });
    const search = page.locator('#pxChoiceSearch');
    const quick = page.locator('#pxChoiceList .pxChoiceOption').filter({ hasText: 'Egyptian koshari' });
    await search.fill('koshary');
    assert.equal(await quick.isVisible(), true);
    await search.fill('كشري مصري');
    assert.equal(await quick.isVisible(), true);
    if (process.env.PX_SCREENSHOTS) {
      await page.locator('#pxChoiceDialog').screenshot({ path: process.env.PX_SCREENSHOTS + '/progressxx-choose-food.png' });
    }
    await quick.click();
    const portions = await page.evaluate(async () => {
      const product = selectedFoodProduct();
      const results = [];
      for (const amount of [50, 100, 150, 200]) {
        $('foodQuickProduct').value = product.id;
        $('foodQuickAmount').value = amount;
        await addFoodToDiary();
        const entry = foodLog.find(food => food.productId === product.id && food.amount === amount);
        results.push(['calories', 'protein', 'carbs', 'fat'].every(key =>
          Math.abs(entry[key] - product[key] * amount / 100) < 0.00001));
      }
      toggleFoodFavorite(product.id);
      return results;
    });
    assert.deepEqual(portions, [true, true, true, true]);
    await page.waitForFunction(() => pxFoodOutbox().length === 0);
    assert.equal(tables.food_entries.size, 4);

    await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
    await page.evaluate(async () => {
      editFoodProduct('eg-koshari');
      $('foodCalories').value = 200;
      await saveFoodProduct();
      pxSetFoodArchive('eg-feteer', true);
      await deleteFoodProduct('eg-konafa');
    });
    assert.equal(await page.evaluate(() => pxFoodOutbox().some(item => item.id === 'eg-koshari')), true);
    assert.equal(tables.food_products.size, 1);
    await page.evaluate(async () => {
      delete navigator.onLine;
      await pxFlushFoodOutbox();
      await window.__pxLoadProducts();
      await window.__pxLoadProducts();
    });
    assert.equal(tables.food_products.size, 2);
    assert.equal(tables.food_products.get('eg-koshari').calories, 200);
    assert.deepEqual(tables.food_products.get(original.source_id), original);
    await page.waitForFunction(() => pxFoodOutbox().length === 0);
    for (let attempt = 0; attempt < 100 && !snapshot?.['progressxx-egyptian-food-archive']; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    assert.match(snapshot?.['progressxx-egyptian-food-archive'] || '', /eg-feteer/);
    assert.match(snapshot?.['pxx-food-deleted-ids'] || '', /eg-konafa/);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__pxCommercialReady?.() === true && document.getElementById('pxCommercialGate')?.hidden);
    const verify = () => {
      const foods = pxLibraryFoods();
      return {
        koshari: foods.filter(food => food.id === 'eg-koshari').map(food => food.calories),
        favorite: isFoodFavorite('eg-koshari'),
        recent: recentFoodEntries(20).some(food => food._productId === 'eg-koshari'),
        archived: pxIsFoodArchived('eg-feteer'),
        deleted: !foods.some(food => food.id === 'eg-konafa'),
        original: foods.find(food => food.id === 'prior-cheese')?.calories,
        count: foods.length
      };
    };
    const expected = { koshari: [200], favorite: true, recent: true, archived: true, deleted: true, original: 130, count: 175 };
    await page.evaluate(() => window.__pxRefreshNutrition(true));
    assert.deepEqual(await page.evaluate(verify), expected);

    await context.close();
    const desktop = await openAccount(browser, { width: 1440, height: 950 });
    await desktop.page.evaluate(() => window.__pxRefreshNutrition(true));
    assert.deepEqual(await desktop.page.evaluate(verify), expected);
    assert.equal(await desktop.page.evaluate(() => $('foodQuickProduct').options.length), 175);
    await desktop.context.close();
    console.log('PASS: 175 Egyptian foods, bilingual search, portions, favorites, edits, dedupe, delete/archive and account sync');
  } finally {
    await browser.close();
  }
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
