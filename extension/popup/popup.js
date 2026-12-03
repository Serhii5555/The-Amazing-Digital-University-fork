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

  load();
})();
