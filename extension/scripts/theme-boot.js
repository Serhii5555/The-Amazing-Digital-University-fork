(() => {
  const STORAGE_KEYS = {
    enabled: 'ztu_ext_enabled',
    theme: 'ztu_ext_theme',
    density: 'ztu_ext_density',
    collapsed: 'ztu_ext_sidebar_collapsed'
  };

  const resolveTheme = (pref) => {
    if (pref === 'dark' || pref === 'light') return pref;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  };

  const applyPrefs = (prefs) => {
    const root = document.documentElement;
    const enabled = prefs.enabled !== false;
    root.setAttribute('data-ztu-enabled', enabled ? 'true' : 'false');
    root.setAttribute('data-ztu-theme-pref', prefs.theme || 'light');
    root.setAttribute('data-ztu-theme', resolveTheme(prefs.theme || 'light'));
    root.setAttribute('data-ztu-density', prefs.density === 'compact' ? 'compact' : 'comfortable');
    root.setAttribute('data-ztu-sidebar', prefs.collapsed ? 'collapsed' : 'expanded');
  };

  const readLocal = () => {
    try {
      const enabledRaw = localStorage.getItem(STORAGE_KEYS.enabled);
      return {
        enabled: enabledRaw === null ? true : enabledRaw !== 'false',
        theme: localStorage.getItem(STORAGE_KEYS.theme) || 'light',
        density: localStorage.getItem(STORAGE_KEYS.density) || 'comfortable',
        collapsed: localStorage.getItem(STORAGE_KEYS.collapsed) === 'true'
      };
    } catch {
      return { enabled: true, theme: 'light', density: 'comfortable', collapsed: false };
    }
  };

  const writeLocal = (prefs) => {
    try {
      if (typeof prefs.enabled === 'boolean') localStorage.setItem(STORAGE_KEYS.enabled, String(prefs.enabled));
      if (prefs.theme) localStorage.setItem(STORAGE_KEYS.theme, prefs.theme);
      if (prefs.density) localStorage.setItem(STORAGE_KEYS.density, prefs.density);
      if (typeof prefs.collapsed === 'boolean') localStorage.setItem(STORAGE_KEYS.collapsed, String(prefs.collapsed));
    } catch {
      // Storage may be restricted in private frames.
    }
  };

  // Synchronous boot before first paint to prevent FOUC
  applyPrefs(readLocal());

  // Sync with extension storage when running inside Chrome/Firefox/Safari extension context
  const api = typeof browser !== 'undefined' && browser.storage ? browser : (typeof chrome !== 'undefined' && chrome.storage ? chrome : null);
  const storageGet = (keys, cb) => {
    if (!api?.storage?.local) return;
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

  if (api && api.storage && api.storage.local) {
    storageGet(['enabled', 'theme', 'density', 'collapsed'], (stored) => {
      if (!stored) return;
      const merged = {
        enabled: typeof stored.enabled === 'boolean' ? stored.enabled : readLocal().enabled,
        theme: stored.theme || readLocal().theme,
        density: stored.density || readLocal().density,
        collapsed: typeof stored.collapsed === 'boolean' ? stored.collapsed : readLocal().collapsed
      };
      writeLocal(merged);
      applyPrefs(merged);
    });

    if (api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        const current = readLocal();
        if (changes.enabled) current.enabled = changes.enabled.newValue;
        if (changes.theme) current.theme = changes.theme.newValue;
        if (changes.density) current.density = changes.density.newValue;
        if (changes.collapsed) current.collapsed = changes.collapsed.newValue;
        writeLocal(current);
        applyPrefs(current);
        document.dispatchEvent(new CustomEvent('ztu:prefs-changed', { detail: current }));
      });
    }
  }

  // React to OS color-scheme changes when theme preference is "system"
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = () => {
      const current = readLocal();
      if (current.theme === 'system') applyPrefs(current);
    };
    if (mq.addEventListener) mq.addEventListener('change', onMqChange);
  }

  // Theme switch reveal: the new theme opens as a circle from the point the user
  // pressed (or the focused toggle for keyboard), so the switch has a visible cause.
  let lastPress = null;
  document.addEventListener('pointerdown', (e) => {
    lastPress = { x: e.clientX, y: e.clientY, time: Date.now() };
  }, { capture: true, passive: true });

  const revealOrigin = () => {
    if (lastPress && Date.now() - lastPress.time < 1500) return lastPress;
    const el = document.activeElement;
    if (el && el !== document.body && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: window.innerWidth - 40, y: 30 };
  };

  let revealToken = 0;
  const withThemeReveal = (update) => {
    const root = document.documentElement;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof document.startViewTransition !== 'function' || document.visibilityState !== 'visible') {
      update();
      return;
    }
    const { x, y } = revealOrigin();
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    // Color transitions would otherwise replay inside the new snapshot
    root.setAttribute('data-ztu-theme-switching', '');
    // A second click skips the first transition; only the latest one clears the flag
    const token = ++revealToken;
    const cleanup = () => {
      if (token === revealToken) root.removeAttribute('data-ztu-theme-switching');
    };
    try {
      const vt = document.startViewTransition(update);
      vt.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      vt.finished.then(cleanup, cleanup);
    } catch {
      cleanup();
      update();
    }
  };

  window.__ZTU_PREFS__ = {
    read: readLocal,
    save(patch) {
      const prev = readLocal();
      const next = { ...prev, ...patch };
      const commit = () => {
        writeLocal(next);
        applyPrefs(next);
        if (api && api.storage && api.storage.local) {
          api.storage.local.set(next);
        }
        document.dispatchEvent(new CustomEvent('ztu:prefs-changed', { detail: next }));
      };
      const themeChanges = next.enabled !== false && resolveTheme(prev.theme) !== resolveTheme(next.theme);
      if (themeChanges) withThemeReveal(commit);
      else commit();
      return next;
    }
  };
})();
