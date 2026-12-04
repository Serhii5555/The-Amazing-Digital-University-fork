(() => {
  const api = typeof browser !== 'undefined' ? browser : chrome;
  if (!api?.runtime) return;

  const RELEASE_API = 'https://api.github.com/repos/mallardask-ops/The-Amazing-Digital-University/releases/latest';
  const FALLBACK_URL = 'https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest';
  const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
  // Set to true by scripts/build-packages.mjs for Chrome Web Store / AMO packages:
  // the store delivers updates itself, so GitHub is never asked.
  const STORE_BUILD = false;

  const storageGet = (keys) => new Promise((resolve) => {
    if (!api.storage?.local) return resolve({});
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      resolve(res || {});
    };
    try {
      const p = api.storage.local.get(keys, finish);
      if (p && typeof p.then === 'function') p.then(finish).catch(() => finish({}));
    } catch {
      finish({});
    }
  });

  const storageSet = (data) => {
    try {
      if (api.storage?.local) api.storage.local.set(data);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  };

  const parseVersion = (v) => String(v || '')
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);

  const isNewer = (latest, current) => {
    const a = parseVersion(latest);
    const b = parseVersion(current);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const av = a[i] || 0;
      const bv = b[i] || 0;
      if (av > bv) return true;
      if (av < bv) return false;
    }
    return false;
  };

  const setUpdateBadge = (available) => {
    const action = api.action || api.browserAction;
    if (!action?.setBadgeText) return;
    try {
      action.setBadgeText({ text: available ? '!' : '' });
      if (available && action.setBadgeBackgroundColor) {
        action.setBadgeBackgroundColor({ color: '#EE781C' });
      }
    } catch {
      // Ignore badge errors on unsupported platforms.
    }
  };

  const checkForUpdates = async (force = false) => {
    const currentVersion = api.runtime.getManifest?.()?.version || '0.0.0';
    if (STORE_BUILD) return { available: false, store: true, currentVersion, latestVersion: currentVersion };
    const stored = await storageGet(['ztu_update_info']);
    const cached = stored.ztu_update_info;

    if (!force && cached && cached.currentVersion === currentVersion && (Date.now() - (cached.checkedAt || 0)) < CHECK_INTERVAL_MS) {
      setUpdateBadge(Boolean(cached.available));
      return cached;
    }

    try {
      const res = await fetch(RELEASE_API, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store'
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const latestVersion = String(data.tag_name || '').replace(/^v/i, '').trim();
      const available = Boolean(latestVersion) && isNewer(latestVersion, currentVersion);
      const info = {
        available,
        currentVersion,
        latestVersion: latestVersion || currentVersion,
        url: data.html_url || FALLBACK_URL,
        checkedAt: Date.now()
      };
      storageSet({ ztu_update_info: info });
      setUpdateBadge(available);
      return info;
    } catch {
      const fallback = cached && cached.currentVersion === currentVersion
        ? cached
        : { available: false, currentVersion, latestVersion: currentVersion, url: FALLBACK_URL, checkedAt: 0, error: true };
      return fallback;
    }
  };

  if (api.runtime.onInstalled) {
    api.runtime.onInstalled.addListener((details) => {
      if (details?.reason === 'install') {
        const url = api.runtime.getURL('welcome/welcome.html');
        if (api.tabs?.create) api.tabs.create({ url });
      }
      checkForUpdates(true);
    });
  }

  if (api.runtime.onStartup) {
    api.runtime.onStartup.addListener(() => {
      checkForUpdates(false);
    });
  }

  if (api.runtime.onMessage) {
    api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type !== 'ztu:check-update') return undefined;
      checkForUpdates(Boolean(msg.force)).then((info) => {
        try { sendResponse(info); } catch {}
      });
      return true;
    });
  }
})();
