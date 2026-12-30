(() => {
  'use strict';

  const home = document.getElementById('pxWeatherHome');
  const settings = document.getElementById('pxSettingsWeather');
  if (!home || !settings) return;

  const ttl = 30 * 60 * 1000;
  const fallback = { name: 'Alexandria, Egypt', latitude: 31.20, longitude: 29.92 };
  const alerts = {
    rain: { label: 'Rain expected', field: 'precipitation_probability', threshold: 50, min: 0, max: 100, unit: '%', icon: 'rain' },
    heat: { label: 'High temperature expected', field: 'temperature_2m', threshold: 35, min: -80, max: 70, unit: '°C', icon: 'sun' },
    cold: { label: 'Cold weather expected', field: 'temperature_2m', threshold: 10, min: -80, max: 70, unit: '°C', icon: 'snow' },
    wind: { label: 'Strong winds expected', field: 'wind_speed_10m', threshold: 35, min: 0, max: 300, unit: 'km/h', icon: 'wind' }
  };
  const defaults = () => ({
    enabled: false, home: true, hourly: true, unit: 'C', mode: 'manual',
    city: fallback, device: null, notifications: false,
    alerts: Object.fromEntries(Object.entries(alerts).map(([key, rule]) =>
      [key, { enabled: true, threshold: rule.threshold }]))
  });

  // This namespace is outside PXStore, pending snapshots and account backups.
  const storageKey = (owner, kind) => 'px-weather-v1:' + encodeURIComponent(owner) + ':' + kind;
  function read(owner, kind) {
    try { return JSON.parse(localStorage.getItem(storageKey(owner, kind))); }
    catch { return null; }
  }
  function write(owner, kind, value) {
    try {
      localStorage.setItem(storageKey(owner, kind), JSON.stringify(value));
      return true;
    } catch { return false; }
  }
  function activeOwner() {
    const state = window.__pxSaveState?.();
    return state?.ready && typeof state.scope === 'string' && state.scope ? state.scope : null;
  }

  const icons = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    cloud: '<path d="M7 18a4 4 0 1 1 .8-7.9 5 5 0 0 1 9.6 1.4A3.3 3.3 0 1 1 18 18Z"/>',
    rain: '<path d="M6 15a4 4 0 0 1 1-7.8 5 5 0 0 1 9.7 1.2A3.4 3.4 0 1 1 18 15M8 16l-2 4m7-4-2 4m7-4-2 4"/>',
    snow: '<path d="M12 3v18M4 7l16 10M4 17 20 7M9 5l3 3 3-3m-6 14 3-3 3 3"/>',
    wind: '<path d="M3 8h13a2 2 0 1 0-2-2M2 12h18a2 2 0 1 1-2 2M4 16h8a2 2 0 1 1-2 2"/>',
    storm: '<path d="M7 16a4 4 0 1 1 1-7.9 5 5 0 0 1 9.4 1.2A3.4 3.4 0 1 1 18 16h-2m-3-4-4 6h4l-2 4"/>',
    moon: '<path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z"/>'
  };
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = icons[key];
    return svg;
  }
  function condition(code, day) {
    if (code === 0) return day === 0 ? ['Clear night', 'moon'] : ['Clear', 'sun'];
    if (code === 1 || code === 2) return ['Partly cloudy', 'cloud'];
    if (code === 3) return ['Overcast', 'cloud'];
    if (code === 45 || code === 48) return ['Fog', 'cloud'];
    if (code >= 95) return ['Thunderstorms', 'storm'];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ['Snow', 'snow'];
    if ([56, 57, 66, 67].includes(code)) return ['Freezing rain', 'rain'];
    if (code >= 51) return [code <= 55 ? 'Drizzle' : 'Rain', 'rain'];
    return ['Conditions unavailable', 'cloud'];
  }
  function el(tag, content, className) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  const rainModelHours = 26;
  const rainModelIds = ['gfs_seamless', 'icon_seamless', 'ecmwf_ifs025'];
  const hourlyFields = ['temperature_2m', 'precipitation_probability', 'wind_speed_10m', 'weather_code', 'is_day'];
  const pointKey = point => point.latitude.toFixed(2) + ',' + point.longitude.toFixed(2);
  const requests = new Map();
  async function json(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
      });
      if (!response.ok) throw Error('Weather service unavailable');
      return await response.json();
    } finally { clearTimeout(timeout); }
  }
  function forecast(point) {
    const key = pointKey(point);
    if (requests.has(key)) return requests.get(key);
    const [latitude, longitude] = key.split(',');
    const query = new URLSearchParams({
      latitude, longitude, timezone: 'auto', timeformat: 'unixtime', forecast_days: '3',
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,rain,showers',
      hourly: hourlyFields.join(','), daily: 'temperature_2m_min,temperature_2m_max'
    });
    const comparison = new URLSearchParams({
      latitude, longitude, timezone: 'auto', timeformat: 'unixtime', forecast_hours: String(rainModelHours),
      hourly: 'precipitation_probability', models: rainModelIds.join(',')
    });
    const endpoint = 'https://api.open-meteo.com/v1/forecast?';
    const task = Promise.all([
      json(endpoint + query),
      json(endpoint + comparison).catch(() => null)
    ]).then(([data, models]) => {
      if (!Number.isFinite(data.current?.time) || !Number.isFinite(data.current.temperature_2m) ||
          !Array.isArray(data.hourly?.time) || !Array.isArray(data.daily?.temperature_2m_min)) {
        throw Error('Invalid forecast response');
      }
      new Intl.DateTimeFormat('en', { timeZone: data.timezone }).format();
      return { ...data, rainModels: models?.hourly ?? null, rainModelHours };
    }).finally(() => requests.delete(key));
    requests.set(key, task);
    return task;
  }
  function hoursAhead(data, now = Date.now()) {
    const seconds = now / 1000;
    const hour = data.hourly.time.find(time => time <= seconds && seconds < time + 3600) ?? seconds;
    return data.hourly.time.flatMap((time, index) => {
      if (time < hour || time >= hour + 24 * 3600) return [];
      const values = Object.fromEntries(hourlyFields.map(field => [field, data.hourly[field]?.[index]]));
      // Open-Meteo reports rain probability for the hour ending at its timestamp.
      values.precipitation_probability = data.hourly.precipitation_probability?.[index + 1];
      return [{ time, ...values }];
    });
  }
  function compareRainModels(hourly, hours) {
    if (!Array.isArray(hourly?.time) || !hours.length) return null;
    const slots = hours.flatMap(({ time }) => {
      // Open-Meteo reports the chance for the preceding hour at the ending timestamp.
      const index = hourly.time.indexOf(time + 3600);
      if (index < 0) return [];
      const probabilities = rainModelIds.map(id => hourly['precipitation_probability_' + id]?.[index])
        .filter(value => Number.isFinite(value) && value >= 0 && value <= 100);
      if (probabilities.length < 2) return [];
      return [{ time, low: Math.min(...probabilities), high: Math.max(...probabilities), count: probabilities.length }];
    });
    return slots.reduce((peak, slot) => !peak || slot.high > peak.high ? slot : peak, null);
  }
  function warnings(hours, prefs) {
    return Object.entries(alerts).flatMap(([key, rule]) => {
      const setting = prefs.alerts[key];
      if (!setting.enabled) return [];
      const reachesThreshold = hour => Number.isFinite(hour[rule.field]) &&
        (key === 'cold' ? hour[rule.field] <= setting.threshold : hour[rule.field] >= setting.threshold);
      const first = hours.findIndex(reachesThreshold);
      if (first < 0) return [];
      let last = first;
      while (hours[last + 1]?.time === hours[last].time + 3600 && reachesThreshold(hours[last + 1])) last++;
      return [{ key, start: hours[first].time, end: hours[last].time + 3600, ...rule }];
    }).sort((a, b) => a.start - b.start);
  }

  let owner = null;
  let prefs = defaults();
  let generation = 0;
  let cache = null;
  let message = '';
  let locationMessage = '';
  let failedAt = 0;
  let loading = false;
  const form = settings.querySelector('form');
  const lookup = settings.querySelector('[data-weather-lookup]');
  const options = settings.querySelector('[data-weather-results]');
  const searchStatus = settings.querySelector('[data-weather-search-status]');
  const controls = form.elements;
  const details = home.querySelector('details');
  const priority = home.querySelector('[data-weather-priority]');
  const display = home.querySelector('[data-weather-display]');
  const hourly = home.querySelector('[data-weather-hours]');
  const locate = settings.querySelector('[data-weather-locate]');
  const notify = settings.querySelector('[data-weather-notify]');
  const refresh = settings.querySelector('[data-weather-refresh]');
  const status = settings.querySelector('[data-weather-status]');
  const alertRows = settings.querySelector('[data-weather-alerts]');
  for (const [key, rule] of Object.entries(alerts)) {
    const label = el('label', rule.label.replace(' expected', ''));
    const toggle = el('input');
    toggle.type = 'checkbox';
    toggle.name = key;
    label.prepend(toggle);
    const limitLabel = el('label', 'Threshold (' + rule.unit + ')');
    const input = el('input');
    Object.assign(input, { type: 'number', name: key + 'Limit', min: rule.min, max: rule.max, step: 'any', required: true });
    limitLabel.append(input);
    const row = el('div', undefined, 'pxWeatherThreshold');
    row.append(label, limitLabel);
    alertRows.append(row);
  }
  const selected = () => prefs.mode === 'auto' ? prefs.device || prefs.city : prefs.city;
  const locale = () => document.documentElement.lang || 'en';
  const temperature = value => Number.isFinite(value)
    ? Math.round(prefs.unit === 'F' ? value * 9 / 5 + 32 : value) + '°' + prefs.unit : '—';
  const metric = (value, unit) => Number.isFinite(value) ? Math.round(value) + unit : '—';

  function localTime(value, timezone, date = false) {
    return new Intl.DateTimeFormat(locale(), {
      timeZone: timezone, ...(date ? { month: 'short', day: 'numeric' } : {}),
      hour: 'numeric', minute: '2-digit'
    }).format(value);
  }
  function warningText(warning, timezone) {
    const start = localTime(warning.start * 1000, timezone, true);
    const end = localTime(warning.end * 1000, timezone, true);
    return warning.label + ' · ' + start + ' – ' + end;
  }
  function rainingAtPoint(current) {
    return current.rain > 0 || current.showers > 0 ||
      [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(current.weather_code);
  }
  function renderRainPriority(current, hours, timezone) {
    if (!prefs.alerts.rain.enabled || Date.now() - cache.at >= ttl) return false;
    const arabic = locale().startsWith('ar');
    const age = Date.now() - current.time * 1000;
    if (age >= -15 * 60 * 1000 && age < ttl && rainingAtPoint(current)) {
      const copy = el('div');
      copy.append(el('strong', arabic ? 'الطقس يشير لمطر الآن · البس جاكت ضد المطر'
        : 'Rain indicated now · Wear a rain jacket'));
      priority.replaceChildren(icon('rain'), copy);
      priority.hidden = false;
      return true;
    }
    const highChance = hour => hour.precipitation_probability > 70;
    const first = hours.findIndex(highChance);
    if (first < 0) return false;

    let last = first;
    let peak = hours[first].precipitation_probability;
    while (hours[last + 1]?.time === hours[last].time + 3600 && highChance(hours[last + 1])) {
      last++;
      peak = Math.max(peak, hours[last].precipitation_probability);
    }
    const start = localTime(hours[first].time * 1000, timezone, true);
    const end = localTime((hours[last].time + 3600) * 1000, timezone, true);
    const title = arabic ? 'احتمال المطر ' + peak + '٪ · البس جاكت ضد المطر'
      : peak + '% chance of rain · Wear a rain jacket';
    const copy = el('div');
    copy.append(el('strong', title), el('span', start + ' – ' + end));
    priority.replaceChildren(icon('rain'), copy);
    priority.hidden = false;
    return true;
  }
  function stateText() {
    if (!navigator.onLine) return cache ? 'Offline · cached forecast is outdated' : 'Offline · no saved forecast';
    if (loading) return cache ?
      (Date.now() - cache.at >= ttl ? 'Refreshing · cached forecast is outdated' : 'Refreshing forecast…') : 'Loading forecast…';
    if (message) return message;
    if (cache && Date.now() - cache.at >= ttl) return 'Cached forecast is outdated';
    return '';
  }
  function render() {
    home.hidden = !(owner && prefs.enabled && prefs.home);
    controls.enabled.disabled = !owner;
    lookup.hidden = !(owner && prefs.enabled);
    settings.querySelector('[data-weather-controls]').hidden = !(owner && prefs.enabled);
    for (const key of ['enabled', 'home', 'hourly']) controls[key].checked = prefs[key];
    controls.unit.value = prefs.unit;
    controls.mode.value = prefs.mode;
    locate.hidden = prefs.mode !== 'auto';
    locate.disabled = !navigator.geolocation || locate.hasAttribute('aria-busy');
    for (const key of Object.keys(alerts)) {
      controls[key].checked = prefs.alerts[key].enabled;
      if (document.activeElement !== controls[key + 'Limit']) {
        controls[key + 'Limit'].value = prefs.alerts[key].threshold;
      }
    }
    refresh.disabled = !owner || loading || !navigator.onLine;
    notify.disabled = !('Notification' in window) || Notification.permission === 'denied';
    notify.setAttribute('aria-pressed', String(prefs.notifications && !notify.disabled));
    notify.textContent = prefs.notifications ? 'Turn off browser alerts' : 'Enable browser alerts';
    if (notify.disabled) notify.textContent = 'Browser alerts unavailable';
    details.hidden = !prefs.hourly || !cache;
    const point = selected();
    const data = cache?.data;
    settings.querySelector('[data-weather-city]').textContent = point.name;
    const updated = data ? 'Updated ' + localTime(cache.at, data.timezone, true) + ' · ' + data.timezone : '';
    status.textContent = [locationMessage, stateText(), updated].filter(Boolean).join(' · ');
    priority.hidden = true;
    display.replaceChildren();
    hourly.replaceChildren();
    const diagnostics = settings.querySelector('[data-weather-diagnostics]');
    diagnostics.replaceChildren();

    const now = data?.current;
    const hours = data ? hoursAhead(data) : [];
    const ar = locale().startsWith('ar');
    const fresh = data && navigator.onLine && Date.now() - cache.at < ttl;
    const sameDay = data && new Intl.DateTimeFormat('en-CA', { timeZone: data.timezone, dateStyle: 'short' });
    const today = sameDay?.format(Date.now());
    const remaining = hours.filter(({ time }) => sameDay.format(time * 1000) === today);
    const comparison = fresh ? compareRainModels(data.rainModels, remaining) : null;
    const day = data?.daily.time?.findIndex(time => sameDay.format(time * 1000) === today) ?? 0;
    const low = temperature(data?.daily.temperature_2m_min?.[day]);
    const high = temperature(data?.daily.temperature_2m_max?.[day]);
    const probability = hour => hour?.precipitation_probability;
    const peak = remaining.reduce((best, hour) => Number.isFinite(probability(hour)) &&
      (!best || probability(hour) > probability(best)) ? hour : best, null);
    const useModels = comparison && (!peak || comparison.high >= probability(peak));
    const peakTime = useModels ? comparison.time : peak?.time;
    const peakChance = useModels ? comparison.high : probability(peak);
    const interval = time => localTime(time * 1000, data.timezone) + ' – ' +
      localTime((time + 3600) * 1000, data.timezone);

    if (now) {
      diagnostics.append(el('p', [
        (ar ? 'احتمال المطر هذه الساعة ' : 'Rain chance this hour ') + metric(probability(hours[0]), '%'),
        (ar ? 'المحسوسة ' : 'Feels like ') + temperature(now.apparent_temperature),
        (ar ? 'الرياح ' : 'Wind ') + metric(now.wind_speed_10m, ' km/h')
      ].join(' · '), 'tiny muted'));
      if (comparison) {
        diagnostics.append(el('p', (ar ? 'مقارنة نماذج المطر' : 'Rain model comparison') +
          ' · ' + comparison.low + '–' + comparison.high + '% · ' + interval(comparison.time) +
          (ar ? ' · عدد النماذج ' : ' · Models: ') + comparison.count, 'tiny muted'));
      } else if (fresh && Object.hasOwn(data, 'rainModels')) {
        diagnostics.append(el('p', ar ? 'مقارنة نماذج المطر غير متاحة' : 'Rain model comparison unavailable', 'tiny muted'));
      }
      const notices = el('ul', undefined, 'pxWeatherWarnings');
      for (const warning of warnings(hours, prefs)) {
        const item = el('li', warningText(warning, data.timezone));
        item.dataset.kind = warning.key;
        notices.append(item);
      }
      if (notices.childElementCount) diagnostics.append(notices);
    }
    if (home.hidden) return;

    const headline = el('div', undefined, 'pxWeatherHeadline');
    const summary = el('div');
    const [label, symbol] = now ? condition(now.weather_code, now.is_day) : ['Weather', 'cloud'];
    const wet = now && rainingAtPoint(now);
    summary.append(el('h3', point.name), el('p', wet && symbol !== 'rain' ? (ar ? 'مطر' : 'Rain') : label));
    headline.append(icon(wet && symbol !== 'storm' ? 'rain' : symbol), summary);
    if (now) {
      const readings = el('div', undefined, 'pxWeatherTemperature');
      readings.append(el('strong', temperature(now.temperature_2m)), el('span', low + ' / ' + high));
      headline.append(readings);
    }
    display.append(headline);
    if (now) {
      const priorityRain = renderRainPriority(now, hours, data.timezone);
      const summaryLabel = ar ? 'المطر باقي اليوم' : 'Rain later today';
      let estimate = Number.isFinite(peakChance) ? metric(peakChance, '%') : (ar ? 'غير متاح' : 'Unavailable');
      if (useModels && comparison.low !== comparison.high) estimate = comparison.low + '–' + comparison.high + '%';
      const rain = el('p', undefined, 'pxWeatherToday');
      rain.append(el('strong', summaryLabel + ' · ' + estimate));
      if (peakChance > 0) rain.append(el('span', interval(peakTime)));
      if (!priorityRain && fresh && prefs.alerts.rain.enabled && peakChance > 70) {
        rain.dataset.risk = 'high';
        rain.append(el('span', useModels && comparison.low <= 70
          ? (ar ? 'النماذج مختلفة. خد جاكت احتياطًا.' : 'Models disagree. Consider a rain jacket.')
          : (ar ? 'خد جاكت ضد المطر.' : 'Take a rain jacket.')));
      }
      display.append(rain);
      for (const hour of hours) {
        const [label, symbol] = condition(hour.weather_code, hour.is_day);
        const tile = el('li');
        const glyph = icon(symbol);
        const accessible = el('span', label, 'pxHomeSrOnly');
        tile.append(el('time', localTime(hour.time * 1000, data.timezone)), glyph, accessible,
          el('b', temperature(hour.temperature_2m)), el('span', 'Rain ' + metric(probability(hour), '%')));
        hourly.append(tile);
      }
    }
    const state = stateText();
    if (state) display.append(el('p', state, 'tiny muted pxWeatherMeta'));
  }

  function loadCache() {
    const stored = owner && read(owner, 'forecast');
    cache = stored?.point === pointKey(selected()) && stored.data ? stored : null;
  }
  async function maybeNotify(data) {
    if (!prefs.notifications || !('Notification' in window) || Notification.permission !== 'granted' ||
        document.visibilityState !== 'visible') return;
    const account = owner;
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: data.timezone, dateStyle: 'short' }).format();
    const sent = read(account, 'notifications');
    const seen = sent?.day === day && Array.isArray(sent.seen) ? sent.seen : [];
    const point = pointKey(selected());
    const upcoming = warnings(hoursAhead(data), prefs).filter(warning => !seen.includes(point + ':' + warning.key));
    if (!upcoming.length) return;
    const body = upcoming.map(warning => warningText(warning, data.timezone)).join('\n');
    // Claim the alert before delivery so rapid refreshes and tabs do not repeat it.
    if (!write(account, 'notifications', { day, seen: [...seen, ...upcoming.map(warning => point + ':' + warning.key)] })) return;
    const config = { body, tag: 'progressxx-weather-' + point, timestamp: Date.now() };
    try {
      const worker = await navigator.serviceWorker?.getRegistration();
      if (activeOwner() !== account || owner !== account || !prefs.enabled || !prefs.notifications ||
          pointKey(selected()) !== point || document.visibilityState !== 'visible') return;
      if (worker?.active) await worker.showNotification('ProgressXX weather', config);
      else new Notification('ProgressXX weather', config);
    } catch { /* Browser support varies. In-app alerts remain available. */ }
  }
  async function update(force = false) {
    if (!owner || !prefs.enabled || loading || !navigator.onLine || document.hidden ||
        (!force && cache && Date.now() - cache.at < ttl && cache.data.rainModelHours === rainModelHours) ||
        (!force && Date.now() - failedAt < 60000)) return;
    const revision = generation;
    const account = owner;
    const point = selected();
    const stillCurrent = () => generation === revision && activeOwner() === account;
    loading = true;
    message = '';
    render();
    try {
      const data = await forecast(point);
      if (!stillCurrent()) return;
      cache = { point: pointKey(point), at: Date.now(), data };
      write(account, 'forecast', cache);
      void maybeNotify(data);
    } catch {
      if (!stillCurrent()) return;
      failedAt = Date.now();
      message = cache ? 'Weather service unavailable · cached forecast is outdated' : 'Weather service unavailable · try refreshing';
    } finally {
      if (stillCurrent()) {
        loading = false;
        render();
      }
    }
  }
  function reconcile() {
    const account = activeOwner();
    if (account !== owner) {
      owner = account;
      generation++;
      prefs = owner ? { ...defaults(), ...read(owner, 'preferences') } : defaults();
      locationMessage = message = '';
      loading = false;
      failedAt = 0;
      details.open = false;
      lookup.reset();
      options.replaceChildren();
      searchStatus.textContent = '';
      loadCache();
    }
    render();
    if ((home.closest('.section.active') && !home.hidden) || settings.classList.contains('pxSettingsSelected')) {
      void update();
    }
  }
  function save(next) {
    if (!owner || activeOwner() !== owner) return;
    const changedPoint = pointKey(selected());
    const wasEnabled = prefs.enabled;
    prefs = next;
    if (changedPoint !== pointKey(selected()) || wasEnabled !== prefs.enabled) {
      generation++;
      loading = false;
      failedAt = 0;
      message = '';
      loadCache();
    }
    if (!write(owner, 'preferences', prefs)) locationMessage = 'Weather preferences could not be saved on this device.';
    render();
    void update();
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('change', event => {
    if (event.target === controls.enabled) {
      save({ ...prefs, enabled: controls.enabled.checked });
      return;
    }
    const next = { ...prefs, alerts: { ...prefs.alerts } };
    for (const key of ['home', 'hourly']) next[key] = controls[key].checked;
    for (const key of ['unit', 'mode']) next[key] = controls[key].value;
    for (const key of Object.keys(alerts)) {
      const limit = controls[key + 'Limit'];
      if (event.target === limit && !limit.reportValidity()) {
        limit.value = prefs.alerts[key].threshold;
        return;
      }
      next.alerts[key] = { enabled: controls[key].checked, threshold: limit.validity.valid ? limit.valueAsNumber : prefs.alerts[key].threshold };
    }
    if (next.mode !== prefs.mode) locationMessage = '';
    save(next);
  });
  locate.addEventListener('click', () => {
    if (!owner || activeOwner() !== owner || !prefs.enabled || !navigator.geolocation) return;
    const account = owner;
    const current = () => account === owner && account === activeOwner() && prefs.enabled && prefs.mode === 'auto';
    locate.setAttribute('aria-busy', 'true');
    locationMessage = 'Waiting for device location…';
    render();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      locate.removeAttribute('aria-busy');
      if (!current()) { render(); return; }
      locationMessage = '';
      save({ ...prefs, device: {
        name: 'Device location', latitude: Number(coords.latitude.toFixed(2)), longitude: Number(coords.longitude.toFixed(2))
      } });
    }, () => {
      locate.removeAttribute('aria-busy');
      if (!current()) { render(); return; }
      locationMessage = 'Device location unavailable. Using ' + prefs.city.name + '.';
      save({ ...prefs, device: null });
    }, { enableHighAccuracy: false, timeout: 7000, maximumAge: 30 * 60 * 1000 });
  });

  let searchRevision = 0;
  let searching = false;
  lookup.addEventListener('submit', async event => {
    event.preventDefault();
    const account = owner;
    const name = lookup.elements.city.value.trim();
    if (!account || activeOwner() !== account || !prefs.enabled || searching || name.length < 2) return;
    const revision = ++searchRevision;
    const current = () => owner === account && activeOwner() === account && prefs.enabled && revision === searchRevision;
    options.replaceChildren();
    searchStatus.textContent = navigator.onLine ? 'Searching…' : 'City search requires a connection.';
    if (!navigator.onLine) return;
    searching = true;
    try {
      const query = new URLSearchParams({ name, count: '7', language: locale().split('-')[0], format: 'json' });
      const result = await json('https://geocoding-api.open-meteo.com/v1/search?' + query);
      if (!current()) return;
      const cities = (result.results || []).filter(city => typeof city.name === 'string' &&
        Number.isFinite(city.latitude) && Number.isFinite(city.longitude));
      searchStatus.textContent = cities.length ? 'Choose a city' : 'No matching cities';
      for (const city of cities) {
        const label = [...new Set([city.name, city.admin1, city.country].filter(Boolean))].join(', ');
        const button = el('button', label, 'btn soft');
        button.type = 'button';
        button.addEventListener('click', () => {
          if (!current()) return;
          locationMessage = '';
          save({ ...prefs, mode: 'manual', city: { name: label, latitude: city.latitude, longitude: city.longitude } });
          options.replaceChildren();
          searchStatus.textContent = '';
          lookup.elements.city.focus();
        });
        options.append(button);
      }
    } catch {
      if (current()) searchStatus.textContent = 'City search unavailable · try again';
    } finally { searching = false; }
  });
  refresh.addEventListener('click', () => void update(true));
  notify.addEventListener('click', async () => {
    const account = owner;
    if (!account || activeOwner() !== account || !prefs.enabled || !('Notification' in window)) return;
    if (prefs.notifications) {
      save({ ...prefs, notifications: false });
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (owner !== account || activeOwner() !== account || !prefs.enabled) return;
      if (permission === 'granted') {
        save({ ...prefs, notifications: true });
        if (cache && Date.now() - cache.at < ttl && navigator.onLine) void maybeNotify(cache.data);
      } else {
        locationMessage = 'Browser alert permission was not granted.';
        render();
      }
    } catch {
      locationMessage = 'Browser alerts are unavailable.';
      render();
    }
  });
  const observer = new MutationObserver(reconcile);
  for (const node of [home.parentElement, settings, document.getElementById('pxAccountTools')]) {
    if (node) observer.observe(node, { attributes: true, attributeFilter: ['class', 'hidden'] });
  }
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  window.addEventListener('online', reconcile);
  window.addEventListener('offline', reconcile);
  window.addEventListener('pageshow', reconcile);
  document.addEventListener('visibilitychange', reconcile);
  window.addEventListener('storage', event => {
    if (owner && event.key === storageKey(owner, 'preferences')) {
      owner = null;
      reconcile();
    }
  });
  setInterval(() => { if (!document.hidden && (owner || activeOwner())) reconcile(); }, 60000);
  reconcile();
})();
