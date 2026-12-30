const assert = require('node:assert/strict');
const fs = require('node:fs');
const { browserType, engine } = require('./helpers/browser-engine.cjs');

const url = 'http://127.0.0.1:8765/index.html';
const hour = Math.floor(Date.now() / 3600000) * 3600;
const time = Array.from({ length: 24 }, (_, i) => hour + i * 3600);
const forecast = {
  timezone: 'Africa/Cairo',
  current: { time: Math.floor(Date.now() / 1000), rain: 0, showers: 0, temperature_2m: 35, apparent_temperature: 38, wind_speed_10m: 20, weather_code: 2, is_day: 1 },
  daily: { temperature_2m_min: [20], temperature_2m_max: [36] },
  hourly: {
    time,
    temperature_2m: time.map((_, i) => i < 3 ? 35 : i === 10 ? 10 : 25),
    precipitation_probability: time.map((_, i) => i >= 1 && i <= 3 ? 50 : i === 9 ? 70 : 0),
    wind_speed_10m: time.map((_, i) => i === 8 ? 35 : 20),
    weather_code: time.map(() => 2),
    is_day: time.map(() => 1)
  }
};

(async () => {
  const browser = await browserType.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const errors = [];
    let forecasts = 0;
    let comparisons = 0;
    let comparisonUnavailable = false;
    let requestedPoint = [];
    let response = 'ok';
    let permitForecast;
    await context.route('**/*', async route => {
      const target = new URL(route.request().url());
      if (target.origin === new URL(url).origin) return route.continue();
      if (target.hostname === 'api.open-meteo.com') {
        if (target.searchParams.has('models')) {
          comparisons++;
          assert.equal(target.searchParams.get('forecast_hours'), '26');
          assert.equal(target.searchParams.get('models'), 'gfs_seamless,icon_seamless,ecmwf_ifs025');
          assert.equal(target.searchParams.get('timeformat'), 'unixtime');
          if (comparisonUnavailable) return route.fulfill({ status: 503, body: '' });
          return route.fulfill({ json: { hourly: {
            time,
            precipitation_probability_gfs_seamless: time.map((_, i) => i === 1 ? 82 : 10),
            precipitation_probability_icon_seamless: time.map((_, i) => i === 1 ? 8 : 10),
            precipitation_probability_ecmwf_ifs025: time.map((_, i) => i === 1 ? 97 : 10)
          } } });
        }
        forecasts++;
        requestedPoint = ['latitude', 'longitude'].map(key => target.searchParams.get(key));
        assert.match(target.searchParams.get('current'), /rain,showers/);
        assert.equal(target.searchParams.get('timezone'), 'auto');
        assert.equal(target.searchParams.get('timeformat'), 'unixtime');
        if (response === 'held') await new Promise(resolve => { permitForecast = resolve; });
        return route.fulfill(response === 'error' ? { status: 503, body: '' } : { json: forecast });
      }
      if (target.hostname === 'geocoding-api.open-meteo.com') {
        return route.fulfill({ json: { results: [{ name: 'Cairo', country: 'Egypt', latitude: 30.04, longitude: 31.24 }] } });
      }
      return route.abort();
    });

    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    assert.equal(forecasts + comparisons, 0, 'startup does not request weather');
    await page.evaluate(() => {
      window.weatherTestOwner = 'weather-fixture-a';
      window.__pxSaveState = () => ({ ready: true, scope: window.weatherTestOwner });
      $('pxCommercialGate').hidden = true;
      localStorage.setItem('pxx:full:weather-fixture-a:fixture', 'preserved');
      localStorage.setItem('pxx:pending:weather-fixture-a', 'preserved pending fixture');
      go('settings');
    });

    const card = page.locator('#pxWeatherHome');
    const settings = page.locator('#pxSettingsWeather');
    const enabled = settings.getByLabel('Enable weather', { exact: true });
    const openSettings = async () => {
      await page.evaluate(() => go('settings'));
      await page.locator('[aria-controls="pxSettingsWeather"]').click();
    };
    await page.locator('[aria-controls="pxSettingsWeather"]').click();
    await enabled.waitFor();
    assert.equal(forecasts, 0);
    assert.equal(await enabled.isChecked(), false);
    response = 'held';
    await enabled.check();
    await page.waitForFunction(() => document.querySelector('[data-weather-refresh]').disabled);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    assert.equal(await settings.isVisible(), true);
    for (let i = 0; !permitForecast && i < 100; i++) await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(typeof permitForecast, 'function');
    permitForecast();
    await page.waitForFunction(() => document.querySelector('[data-weather-status]').textContent.includes('Africa/Cairo'));
    assert.equal(forecasts, 1);
    assert.equal(comparisons, 1);

    await page.evaluate(() => go('home'));
    await card.waitFor();
    assert.match(await card.innerText(), /Alexandria, Egypt/);
    assert.match(await card.innerText(), /35°C/);
    const comparison = card.locator('.pxWeatherToday');
    assert.match(await comparison.innerText(), /Rain later today · 8–97%/);
    assert.match(await comparison.innerText(), /Models disagree. Consider a rain jacket/);
    assert.equal(await card.locator('[data-weather-priority]').isVisible(), false, '70% must not show a red warning');
    assert(await card.evaluate(node => node.getBoundingClientRect().bottom < document.querySelector('#pxHomeHub').getBoundingClientRect().top),
      'weather appears above the daily summary');
    const homeHeight = await card.evaluate(node => node.getBoundingClientRect().height);
    assert(homeHeight < 230, 'mobile card stays compact while hourly details are closed');
    assert.equal(await card.getByRole('link', { name: 'Weather data by Open-Meteo' }).count(), 0);
    await openSettings();
    assert.equal(await settings.locator('.pxWeatherWarnings li').count(), 4);
    assert(await settings.getByRole('link', { name: 'Weather data by Open-Meteo' }).isVisible());
    await page.evaluate(() => go('home'));
    await card.locator('summary').click();
    assert.equal(await card.locator('.pxWeatherHours li').count(), 24);

    const screenshotDir = process.env.PX_WEATHER_SCREENSHOTS;
    if (screenshotDir) fs.mkdirSync(screenshotDir, { recursive: true });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        assert(await card.evaluate(node => node.scrollWidth <= node.clientWidth));
        for (const direction of ['ltr', 'rtl']) {
          await page.evaluate(dir => { document.documentElement.dir = dir; }, direction);
          assert(await card.evaluate(node => {
            const box = node.getBoundingClientRect();
            const hours = node.querySelector('[data-weather-hours]');
            return box.left >= 0 && box.right <= innerWidth + 1 && hours.scrollWidth > hours.clientWidth;
          }), 'only the hourly row scrolls horizontally at ' + width + 'px ' + direction);
        }
        await page.evaluate(() => { document.documentElement.dir = 'ltr'; });
        if (width === 390 && screenshotDir) await card.screenshot({ path: screenshotDir + '/weather-home-' + theme + '.png' });
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await openSettings();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      assert(await settings.evaluate(node => node.scrollWidth <= node.clientWidth));
      if (screenshotDir) await settings.screenshot({ path: screenshotDir + '/weather-settings-' + theme + '.png' });
    }
    await settings.getByRole('combobox', { name: 'Temperature', exact: true }).selectOption('F');
    await settings.locator('[name="rainLimit"]').fill('71');
    await settings.locator('[name="rainLimit"]').press('Tab');
    await settings.getByLabel('Show hourly forecast').uncheck();
    await page.evaluate(() => go('home'));
    assert.match(await card.innerText(), /95°F/);
    assert.equal(await settings.locator('[data-kind="rain"]').count(), 0);
    assert.equal(await card.locator('details').isVisible(), false);
    assert.equal(forecasts, 1);

    response = 'ok';
    await openSettings();
    forecast.hourly.precipitation_probability[9] = 71;
    await settings.getByLabel('Search for a city').fill('Cairo');
    await settings.getByRole('button', { name: 'Search', exact: true }).click();
    await settings.getByRole('button', { name: 'Cairo, Egypt' }).click();
    await page.waitForFunction(() => !document.querySelector('[data-weather-refresh]').disabled);
    assert.equal(forecasts, 2);
    await page.evaluate(() => go('home'));
    const priority = card.locator('[data-weather-priority]');
    await priority.waitFor();
    assert.match(await priority.innerText(), /71% chance of rain · Wear a rain jacket/);
    assert(await priority.evaluate(node => node.getBoundingClientRect().bottom <=
      node.nextElementSibling.getBoundingClientRect().top));
    if (screenshotDir) await card.screenshot({ path: screenshotDir + '/weather-rain-warning.png' });
    await openSettings();
    await settings.getByRole('combobox', { name: 'Location mode', exact: true }).selectOption('auto');
    forecast.hourly.precipitation_probability.fill(5);
    forecast.current = { ...forecast.current, time: Math.floor(Date.now() / 1000), weather_code: 3, rain: 0.2 };
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        getCurrentPosition(success) { success({ coords: { latitude: 31.111, longitude: 30.222 } }); }
      } });
    });
    await settings.getByRole('button', { name: 'Use my location' }).click();
    await page.waitForFunction(() => !document.querySelector('[data-weather-refresh]').disabled);
    assert.equal(await settings.locator('[data-weather-city]').textContent(), 'Device location');
    assert.equal(forecasts, 3);
    assert.deepEqual(requestedPoint, ['31.11', '30.22']);
    await page.evaluate(() => go('home'));
    await priority.waitFor();
    assert.match(await priority.innerText(), /Rain indicated now · Wear a rain jacket/);
    assert.match(await settings.locator('[data-weather-diagnostics]').textContent(), /Rain chance this hour 5%/);
    if (screenshotDir) await card.screenshot({ path: screenshotDir + '/weather-current-rain.png' });
    forecast.current = { ...forecast.current, rain: 0 };
    comparisonUnavailable = true;
    await openSettings();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        getCurrentPosition(_, denied) { denied({ code: 1 }); }
      } });
    });
    await settings.getByRole('button', { name: 'Use my location' }).click();
    await page.waitForFunction(() => !document.querySelector('[data-weather-refresh]').disabled);
    assert.equal(await settings.locator('[data-weather-city]').textContent(), 'Cairo, Egypt');
    assert.equal(forecasts, 4);
    await page.evaluate(() => go('home'));
    assert.match(await settings.locator('[data-weather-diagnostics]').textContent(), /Rain model comparison unavailable/);
    assert.match(await card.innerText(), /95°F/);
    await openSettings();

    // A new tab restores preferences and a fresh forecast without another request.
    const secondPage = await context.newPage();
    await secondPage.goto(url);
    await secondPage.evaluate(() => {
      window.__pxSaveState = () => ({ ready: true, scope: 'weather-fixture-a' });
      $('pxCommercialGate').hidden = true;
      window.dispatchEvent(new Event('online'));
    });
    await secondPage.locator('#pxWeatherHome').waitFor();
    assert.match(await secondPage.locator('#pxWeatherHome').innerText(), /Cairo, Egypt/);
    assert.equal(forecasts, 4);
    await secondPage.close();

    response = 'error';
    await settings.getByRole('button', { name: 'Refresh weather' }).click();
    await page.waitForFunction(() => document.querySelector('[data-weather-status]').textContent.includes('service unavailable'));
    await context.setOffline(true);
    await page.evaluate(() => go('home'));
    assert.match(await card.innerText(), /Offline · cached forecast is outdated/);
    assert.match(await card.innerText(), /Cairo, Egypt/);

    await page.evaluate(() => {
      window.weatherTestOwner = 'weather-fixture-b';
      window.dispatchEvent(new Event('offline'));
    });
    assert.equal(await card.isVisible(), false);
    await openSettings();
    assert.equal(await enabled.isChecked(), false);
    await enabled.check();
    assert.equal(await settings.locator('[data-weather-city]').textContent(), 'Alexandria, Egypt');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('px-weather-v1:weather-fixture-b:'))),
      ['px-weather-v1:weather-fixture-b:preferences']);
    await enabled.uncheck();
    await page.evaluate(() => {
      window.weatherTestOwner = 'weather-fixture-a';
      window.dispatchEvent(new Event('offline'));
      go('home');
    });
    await card.waitFor();
    assert.match(await card.innerText(), /Cairo, Egypt/);
    assert.deepEqual(await page.evaluate(() => [
      localStorage.getItem('pxx:full:weather-fixture-a:fixture'),
      localStorage.getItem('pxx:pending:weather-fixture-a')
    ]), ['preserved', 'preserved pending fixture']);
    await openSettings();
    await enabled.uncheck();
    assert.equal(await card.isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('PASS: weather opt-in, single-flight, hours, thresholds, units, layouts, city, location, failures and account isolation (' + engine + ')');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
