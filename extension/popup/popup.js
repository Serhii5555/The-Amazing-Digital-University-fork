(() => {
  const api = typeof browser !== 'undefined' && browser.storage ? browser : (typeof chrome !== 'undefined' && chrome.storage ? chrome : null);
  const toggleEnabled = document.getElementById('toggle-enabled');
  const themeBtns = [...document.querySelectorAll('[data-theme]')];
  const densityBtns = [...document.querySelectorAll('[data-density]')];

  const storageGet = (keys, cb) => {
    if (!api?.storage?.local) return cb({});
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      cb(res || {});
    };
    try {
      const p = api.storage.local.get(keys, finish);
      if (p && typeof p.then === 'function') p.then(finish).catch(() => finish({}));
    } catch {
      finish({});
    }
  };

  const syncUI = (state) => {
    toggleEnabled.checked = state.enabled !== false;
    const theme = state.theme || 'light';
    const density = state.density || 'comfortable';
    themeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === theme)));
    densityBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.density === density)));
  };

  const defaults = { enabled: true, theme: 'light', density: 'comfortable' };

  const load = () => {
    storageGet(['enabled', 'theme', 'density'], (res) => {
      syncUI({ ...defaults, ...(res || {}) });
    });
  };

  const save = (patch) => {
    storageGet(['enabled', 'theme', 'density'], (res) => {
      const next = { ...defaults, ...(res || {}), ...patch };
      if (api?.storage?.local) api.storage.local.set(next);
      syncUI(next);
    });
  };

  toggleEnabled.addEventListener('change', () => save({ enabled: toggleEnabled.checked }));
  themeBtns.forEach((b) => b.addEventListener('click', () => save({ theme: b.dataset.theme })));
  densityBtns.forEach((b) => b.addEventListener('click', () => save({ density: b.dataset.density })));

  // GitHub release update check
  const updateBox = document.getElementById('pop-update');
  const updateVer = document.getElementById('pop-update-ver');
  const updateLink = document.getElementById('pop-update-link');
  const checkBtn = document.getElementById('btn-check-update');
  const versionLabel = document.getElementById('pop-version');

  const currentVer = api?.runtime?.getManifest?.()?.version || '';
  if (versionLabel && currentVer) {
    versionLabel.textContent = `Версія v${currentVer}`;
  }

  const renderUpdate = (info, manual) => {
    if (!info) return;
    // Store install: the store updates the extension, so the manual check is hidden
    if (info.store) {
      if (checkBtn) checkBtn.hidden = true;
      return;
    }
    if (info.available && updateBox && updateVer && updateLink) {
      updateBox.hidden = false;
      updateVer.textContent = `v${info.currentVersion} -> v${info.latestVersion}`;
      updateLink.href = info.url;
      if (versionLabel) versionLabel.textContent = `Доступна v${info.latestVersion}`;
    } else if (manual && versionLabel) {
      versionLabel.textContent = info.error
        ? 'Не вдалося перевірити оновлення'
        : `Встановлено актуальну версію v${info.currentVersion || currentVer}`;
    }
  };

  const requestUpdateCheck = (force) => {
    if (!api?.runtime?.sendMessage) return;
    if (force && checkBtn) checkBtn.disabled = true;
    let done = false;
    const finish = (info) => {
      if (done) return;
      done = true;
      if (checkBtn) checkBtn.disabled = false;
      renderUpdate(info, force);
    };
    try {
      const p = api.runtime.sendMessage({ type: 'ztu:check-update', force }, finish);
      if (p && typeof p.then === 'function') p.then(finish).catch(() => finish({ error: true }));
    } catch {
      finish({ error: true });
    }
  };

  if (checkBtn) {
    checkBtn.addEventListener('click', () => requestUpdateCheck(true));
  }

  load();
  requestUpdateCheck(false);
})();
