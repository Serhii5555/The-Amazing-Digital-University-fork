// Fast navigation for the student cabinet.
//
// The cabinet is a server-rendered Yii2 site whose HTML is sent with
// "Cache-Control: no-store", so the browser cache and <link rel="prefetch"> cannot
// help. Most pages also run their own scripts (top-level const declarations,
// DOMContentLoaded handlers, delegated jQuery handlers, KEP/Diia signing), which
// makes swapping their DOM in place unsafe. So there are two strategies:
//
// 1. "prerender" (Chromium): on hover/focus intent, add a Speculation Rules entry
//    for the link. The browser loads the real page, scripts included, in a hidden
//    tab and activates it instantly on click. Nothing on the site can break.
// 2. "swap" (browsers without Speculation Rules): prefetch the HTML into a short
//    in-memory cache and, only when both the current and the target page are
//    plain (no page-specific scripts, same shell), swap the content in place.
//    Anything else falls back to an ordinary navigation.
(() => {
  if (window.__ZTU_NAV__) return;
  window.__ZTU_NAV__ = true;

  const INTENT_DELAY_MS = 65;
  const PROGRESS_DELAY_MS = 120;
  const PROGRESS_GIVE_UP_MS = 15000;
  const PRERENDER_TTL_MS = 60000;
  const PRERENDER_MAX = 3;
  const CACHE_TTL_MS = 45000;
  const CACHE_MAX = 6;
  const STYLE_LOAD_TIMEOUT_MS = 3000;
  const LEARNED_KEY = 'ztu_nav_scripted_routes';
  const WARM_ROUTES = ['/student/schedule', '/student/session'];
  const WARM_DELAY_MS = 1500;
  const WARM_KEY = 'ztu_nav_warmed';

  const root = document.documentElement;
  // The new interface is switched on (popup)
  const isEnabled = () => root.getAttribute('data-ztu-enabled') !== 'false';
  const saveData = () => Boolean(navigator.connection && navigator.connection.saveData);

  const supportsSpeculationRules = (() => {
    try {
      return typeof HTMLScriptElement.supports === 'function' && HTMLScriptElement.supports('speculationrules');
    } catch {
      return false;
    }
  })();
  const MODE = supportsSpeculationRules ? 'prerender' : 'swap';

  // Firefox content scripts: content.fetch sends the request as the page itself
  const pageFetch = (typeof content !== 'undefined' && content && typeof content.fetch === 'function')
    ? content.fetch.bind(content)
    : window.fetch.bind(window);

  /* ------------------------------------------------------------------------
     Link eligibility
     ------------------------------------------------------------------------ */

  // Never prefetched, prerendered or soft-navigated: logout, signing and
  // state-changing flows, JSON endpoints and file downloads.
  const NEVER_PATH_RE = /(^|\/)(logout|download|export|print|sign|send|delete|remove|revoke|change-education-id|get-[\w-]+)(\/|$)/i;
  const NEVER_ROUTES = [
    '/student/acknowledgement',
    '/student/contract',
    '/student/bypass-sheet',
    '/student/settings'
  ];
  const FILE_RE = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|zip|rar|7z|p7s|asice|png|jpe?g|gif|csv|txt)$/i;

  // Routes known to load page-specific scripts (checked on the live site); in
  // swap mode they are never prefetched because they can only be loaded normally.
  const SCRIPTED_ROUTES = [
    '/student/schedule',
    '/student/session',
    '/student/individual-plan',
    '/student/fee',
    '/student/financial-documents',
    '/student/acknowledgement',
    '/student/bypass-sheet',
    '/student/settings',
    '/student/name-transliteration'
  ];

  // Only known plain GET views may be loaded ahead of time. Hovering a link to an
  // unknown endpoint must never trigger a full page load with its scripts, so the
  // denylist below is a second layer on top of this allowlist.
  const SAFE_ROUTES = [
    '/student/schedule',
    '/student/session',
    '/student/session-schedule',
    '/student/individual-plan',
    '/student/elective-choice',
    '/student/qualification-work',
    '/student/fee',
    '/student/financial-documents',
    '/student/student/personal-info',
    '/student/name-transliteration'
  ];

  const routeMatches = (path, route) => path === route || path.startsWith(route + '/');
  const trimPath = (path) => path.replace(/\/+$/, '') || '/';

  const LEARNED_MAX = 20;
  const readLearned = () => {
    try {
      const list = JSON.parse(sessionStorage.getItem(LEARNED_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  const learnScripted = (path) => {
    const list = readLearned();
    if (list.some((r) => routeMatches(path, r))) return;
    list.push(path);
    while (list.length > LEARNED_MAX) list.shift();
    try { sessionStorage.setItem(LEARNED_KEY, JSON.stringify(list)); } catch {}
  };
  const isScriptedRoute = (path) =>
    SCRIPTED_ROUTES.some((r) => routeMatches(path, r)) || readLearned().some((r) => routeMatches(path, r));

  const linkFrom = (target) => (target instanceof Element ? target.closest('a[href]') : null);

  const linkUrl = (a) => {
    const raw = (a.getAttribute('href') || '').trim();
    if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel|data|blob):/i.test(raw)) return null;
    if (a.target && a.target.toLowerCase() !== '_self') return null;
    if (a.hasAttribute('download')) return null;
    if (a.matches('[data-method], [data-confirm], [data-toggle], [data-bs-toggle], [data-pjax], [data-ztu-no-nav], [onclick]')) return null;
    let url;
    try {
      url = new URL(a.href, location.href);
    } catch {
      return null;
    }
    if (url.origin !== location.origin) return null;
    return url;
  };

  // A page we may load ahead of time: a GET of another known cabinet page
  const eligibleUrl = (a) => {
    const url = linkUrl(a);
    if (!url) return null;
    const path = trimPath(url.pathname);
    if (!SAFE_ROUTES.some((r) => routeMatches(path, r))) return null;
    if (NEVER_PATH_RE.test(path) || FILE_RE.test(path)) return null;
    if (NEVER_ROUTES.some((r) => routeMatches(path, r))) return null;
    // Same page with other query (week, view type): in-page state, not worth preloading
    if (path === trimPath(location.pathname)) return null;
    return url;
  };

  // Any click that will leave this document, for the progress bar
  const leavesPage = (a) => {
    const url = linkUrl(a);
    if (!url || FILE_RE.test(url.pathname)) return false;
    return trimPath(url.pathname) !== trimPath(location.pathname) || url.search !== location.search;
  };

  const withoutHash = (url) => {
    const u = new URL(url);
    u.hash = '';
    return u.href;
  };

  /* ------------------------------------------------------------------------
     Progress bar
     ------------------------------------------------------------------------ */

  const progress = (() => {
    let el = null;
    let showTimer = 0;
    let giveUpTimer = 0;
    let hideTimer = 0;

    const ensure = () => {
      if (el) return el;
      el = document.createElement('div');
      el.className = 'ztu-progress';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="ztu-progress__bar"></div>';
      document.body.appendChild(el);
      return el;
    };

    const clearTimers = () => {
      clearTimeout(showTimer);
      clearTimeout(giveUpTimer);
      clearTimeout(hideTimer);
    };

    const reset = () => {
      clearTimers();
      if (el) el.removeAttribute('data-state');
    };

    // Shown only if the page has not arrived after a short delay
    const schedule = () => {
      reset();
      showTimer = setTimeout(() => {
        const bar = ensure();
        bar.removeAttribute('data-state');
        void bar.offsetWidth; // restart the transition from zero
        bar.setAttribute('data-state', 'loading');
      }, PROGRESS_DELAY_MS);
      giveUpTimer = setTimeout(reset, PROGRESS_GIVE_UP_MS);
    };

    const done = () => {
      const wasVisible = el && el.getAttribute('data-state') === 'loading';
      clearTimers();
      if (!wasVisible) {
        reset();
        return;
      }
      el.setAttribute('data-state', 'done');
      hideTimer = setTimeout(reset, 450);
    };

    return { schedule, done, reset };
  })();

  /* ------------------------------------------------------------------------
     Strategy 1: Speculation Rules prerender (Chromium)
     ------------------------------------------------------------------------ */

  const prerenders = new Map(); // url -> { el, timer }

  const dropPrerender = (url) => {
    const entry = prerenders.get(url);
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.el.remove(); // removing the rule cancels or discards the prerender
    prerenders.delete(url);
  };

  const prerender = (url) => {
    const key = withoutHash(url);
    if (prerenders.has(key)) {
      // Keep the hottest URL last so eviction drops the coldest one
      const entry = prerenders.get(key);
      prerenders.delete(key);
      prerenders.set(key, entry);
      return;
    }
    while (prerenders.size >= PRERENDER_MAX) dropPrerender(prerenders.keys().next().value);
    const el = document.createElement('script');
    el.type = 'speculationrules';
    el.textContent = JSON.stringify({
      prerender: [{ source: 'list', urls: [key], eagerness: 'immediate' }]
    });
    (document.head || root).appendChild(el);
    // A prerendered page older than the TTL is discarded, so the next hover loads fresh data
    prerenders.set(key, { el, timer: setTimeout(() => dropPrerender(key), PRERENDER_TTL_MS) });
  };

  /* ------------------------------------------------------------------------
     Strategy 2: prefetch cache + soft swap of plain pages
     ------------------------------------------------------------------------ */

  const cache = new Map(); // url without hash -> { promise, time }

  const fetchPage = (url) => {
    const key = withoutHash(url);
    const hit = cache.get(key);
    if (hit && (!hit.time || Date.now() - hit.time < CACHE_TTL_MS)) return hit.promise;

    const entry = { time: 0, promise: null };
    entry.promise = pageFetch(key, {
      method: 'GET',
      credentials: 'include',
      redirect: 'follow',
      headers: { Accept: 'text/html' }
    })
      .then(async (res) => {
        const type = res.headers.get('content-type') || '';
        if (!res.ok || !type.includes('text/html')) throw new Error(`Unexpected response ${res.status}`);
        return { html: await res.text(), finalUrl: res.url || key, redirected: res.redirected };
      })
      .then(
        (page) => {
          entry.time = Date.now();
          return page;
        },
        (err) => {
          if (cache.get(key) === entry) cache.delete(key);
          throw err;
        }
      );
    cache.set(key, entry);
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return entry.promise;
  };

  // Scripts every page loads: site-wide helpers and the shared libraries
  const SHARED_SCRIPT_DIR_RE = /^\/scripts\/(global|utils|layout)\//;
  const SHARED_LIBS = new Set([
    'jquery.js', 'jquery.min.js',
    'yii.js', 'yii.validation.js', 'yii.activeForm.js',
    'kv-widgets.js', 'kv-widgets.min.js',
    'bootstrap.js', 'bootstrap.min.js', 'bootstrap.bundle.js', 'bootstrap.bundle.min.js',
    'bootstrap-tabs-x.js', 'bootstrap-tabs-x.min.js'
  ]);
  const isSharedScript = (url) => {
    if (url.origin !== location.origin) return false;
    if (SHARED_SCRIPT_DIR_RE.test(url.pathname)) return true;
    const m = url.pathname.match(/^\/assets\/[^/]+\/(?:js\/)?([^/]+)$/);
    return Boolean(m && SHARED_LIBS.has(m[1]));
  };
  // The only inline script plain pages carry: Yii's Bootstrap modal registration.
  // Bootstrap's data API opens such modals without it, so it needs no re-run.
  const SAFE_INLINE_RE = /^jQuery\(function \(\$\) \{\s*(?:jQuery\('#[\w-]+'\)\.modal\(\{"show":false\}\);\s*)*\}\);$/;
  const DATA_SCRIPT_TYPES = /^(application\/(ld\+)?json|text\/(template|x-template|html)|speculationrules|importmap)$/i;
  // Any on* attribute counts, not a fixed list of names
  const hasInlineHandler = (root) =>
    [...root.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name)));

  // Returns null when the document is plain, otherwise the reason it is not
  const scriptProblem = (doc, baseUrl, currentSrcs) => {
    for (const s of doc.querySelectorAll('script')) {
      const type = (s.getAttribute('type') || '').trim();
      if (type && DATA_SCRIPT_TYPES.test(type)) continue;
      if (type && !/^(text|application)\/(java|ecma)script$/i.test(type)) return `script type ${type}`;
      // A script inside the swapped area would be adopted into the live document and
      // run again on insertion, so such a page can only be loaded normally.
      if (s.closest('.site-content')) return 'script inside content';
      const src = s.getAttribute('src');
      if (src) {
        let u;
        try {
          u = new URL(src, baseUrl);
        } catch {
          return 'bad script src';
        }
        if (!isSharedScript(u)) return `page script ${u.pathname}`;
        // The site serves scripts with a cache-busting ?v=, so the query matters
        if (currentSrcs && !currentSrcs.has(u.pathname + u.search)) return `shared script not loaded ${u.pathname}`;
      } else if (!SAFE_INLINE_RE.test(s.textContent.trim())) {
        return 'inline script';
      }
    }
    const content = doc.querySelector('.site-content');
    if (content && hasInlineHandler(content)) return 'inline event handler';
    return null;
  };

  // Shell parts outside the content area, as "tag#id" or "tag.firstClass"
  const IGNORED_OUTSIDE = /^(modal-backdrop|tooltip|popover|ztu)/;
  const outsideParts = (doc) => {
    const parts = new Set();
    const add = (el) => {
      if (/^(SCRIPT|NOSCRIPT|LINK|STYLE|TEMPLATE)$/.test(el.tagName)) return;
      if (el.classList.contains('site-content')) return; // swapped, never compared
      const first = el.classList[0] || '';
      if ((el.id || '').startsWith('ztu') || IGNORED_OUTSIDE.test(first)) return;
      parts.add(el.id ? `${el.tagName}#${el.id}` : `${el.tagName}.${first}`);
    };
    [...doc.body.children].forEach(add);
    const index = doc.querySelector('.site-index');
    if (index) [...index.children].forEach(add);
    return parts;
  };

  const currentScriptSrcs = () =>
    new Set([...document.querySelectorAll('script[src]')].map((s) => {
      try {
        const u = new URL(s.getAttribute('src'), location.href);
        return u.pathname + u.search;
      } catch {
        return '';
      }
    }));

  // The page we are on must be plain too: its own scripts would keep running
  // against content that is no longer there.
  let currentIsPlain = null;
  const currentPagePlain = () => {
    if (currentIsPlain === null) {
      currentIsPlain = Boolean(
        document.querySelector('aside.menu-aside')
        && document.querySelector('.site-content > .ztu-topbar')
        && !scriptProblem(document, location.href, null)
      );
    }
    return currentIsPlain;
  };

  const canSoftNavigate = (url) =>
    MODE === 'swap'
    && Boolean(window.__ZTU_ENHANCE__)
    && currentPagePlain()
    && !isScriptedRoute(trimPath(url.pathname));

  const siteStylesheets = (doc) =>
    [...doc.querySelectorAll('head link[rel~="stylesheet"][href]')].filter((l) => !(l.id || '').startsWith('ztu'));

  // Bring the target page's stylesheets in without applying them yet, so the
  // swap and the style change land in the same frame.
  const stageStyles = async (doc, baseUrl) => {
    const have = new Map(siteStylesheets(document).map((l) => [l.href, l]));
    const want = siteStylesheets(doc).map((l) => new URL(l.getAttribute('href'), baseUrl).href);
    const staged = [];
    const loads = [];
    const loaded = new Set();
    want.forEach((href) => {
      if (have.has(href)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.media = 'not all';
      link.dataset.ztuPageCss = 'true';
      loads.push(new Promise((resolve) => {
        link.addEventListener('load', () => { loaded.add(link); resolve(); }, { once: true });
        link.addEventListener('error', resolve, { once: true });
      }));
      document.head.appendChild(link);
      staged.push(link);
    });
    // Only same-origin site CSS is ever removed; CDN fonts and other add-ons stay
    const stale = [...have.entries()]
      .filter(([href, l]) => !want.includes(href) && new URL(href).origin === location.origin && !l.media.includes('not all'))
      .map(([, l]) => l);
    const timeout = new Promise((resolve) => setTimeout(resolve, STYLE_LOAD_TIMEOUT_MS));
    await Promise.race([Promise.all(loads), timeout]);

    // Inline <style> in the target head, added by us and replaced on every swap
    const wantStyles = [...doc.querySelectorAll('head style')].map((s) => s.textContent);
    const haveStyles = new Set([...document.querySelectorAll('head style')].map((s) => s.textContent));

    return {
      apply() {
        // A sheet that timed out is dropped rather than applied later: applying it
        // after the swap would reflow content that is already on screen.
        staged.forEach((l) => {
          if (loaded.has(l)) l.removeAttribute('media');
          else l.remove();
        });
        stale.forEach((l) => l.remove());
        document.querySelectorAll('head style[data-ztu-page-style]').forEach((s) => {
          if (!wantStyles.includes(s.textContent)) s.remove();
        });
        wantStyles.forEach((text) => {
          if (haveStyles.has(text)) return;
          const style = document.createElement('style');
          style.dataset.ztuPageStyle = 'true';
          style.textContent = text;
          document.head.appendChild(style);
        });
      },
      cancel() {
        staged.forEach((l) => l.remove());
      }
    };
  };

  const announce = (text) => {
    let region = document.getElementById('ztu-nav-announcer');
    if (!region) {
      region = document.createElement('div');
      region.id = 'ztu-nav-announcer';
      region.className = 'ztu-visually-hidden';
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.appendChild(region);
    }
    region.textContent = '';
    requestAnimationFrame(() => { region.textContent = text; });
  };

  let navToken = 0;
  // Set after our first soft navigation; until then history belongs to the site
  // (the schedule page pushes its own week/day entries).
  let ownsHistory = false;
  let displayedKey = location.pathname + location.search;

  const hardNavigate = (url, fromHistory, reason) => {
    if (reason) console.debug('[ZTU nav] full navigation:', reason);
    if (fromHistory) location.reload(); // the address bar already shows the target
    else location.assign(url);
  };

  const rememberScroll = () => {
    history.replaceState({ ...(history.state || {}), ztuSoft: true, scrollY: window.scrollY }, '');
  };

  const softNavigate = async (href, { fromHistory = false, scrollY = 0 } = {}) => {
    const token = ++navToken;
    const target = new URL(href, location.href);
    progress.schedule();
    // Screen readers get a busy state for the whole swap, not only the progress bar
    const busyEl = document.querySelector('.site-content');
    if (busyEl) busyEl.setAttribute('aria-busy', 'true');

    let page;
    try {
      page = await fetchPage(target.href);
    } catch {
      if (token === navToken) hardNavigate(target.href, fromHistory, 'fetch failed');
      return;
    }
    if (token !== navToken) return;

    const finalUrl = new URL(page.finalUrl, location.href);
    finalUrl.hash = target.hash;
    // Redirected elsewhere (expired session goes to /login): let the browser handle it
    if (page.redirected && trimPath(finalUrl.pathname) !== trimPath(target.pathname)) {
      hardNavigate(target.href, fromHistory, 'redirected');
      return;
    }

    const doc = new DOMParser().parseFromString(page.html, 'text/html');
    const nextContent = doc.querySelector('.site-content');
    const content = document.querySelector('.site-content');
    const topbar = content && content.querySelector(':scope > .ztu-topbar');
    const problem = !doc.querySelector('aside.menu-aside') || !nextContent || !topbar
      ? 'different layout'
      : scriptProblem(doc, finalUrl.href, currentScriptSrcs());
    const here = outsideParts(document);
    const extraOutside = [...outsideParts(doc)].some((p) => !here.has(p));
    if (problem || extraOutside) {
      // Only a page that carries its own scripts is worth remembering: a layout
      // mismatch is not the target's fault and must not disable it for the session.
      if (typeof problem === 'string' && /script|handler/.test(problem)) {
        learnScripted(trimPath(target.pathname));
      }
      hardNavigate(target.href, fromHistory, problem || 'page-specific elements outside the content area');
      return;
    }

    const styles = await stageStyles(doc, finalUrl.href);
    if (token !== navToken) {
      styles.cancel();
      return;
    }

    if (!fromHistory) {
      rememberScroll();
      history.pushState({ ztuSoft: true, scrollY: 0 }, '', finalUrl.href);
    }
    history.scrollRestoration = 'manual';
    ownsHistory = true;
    displayedKey = location.pathname + location.search;

    try {
      // Swap everything below our topbar (the injected page head goes with it)
      [...content.childNodes].forEach((node) => {
        if (node !== topbar) node.remove();
      });
      root.setAttribute('data-ztu-soft-nav', ''); // shallow fade for swapped-in content (shell.css)
      content.append(...[...nextContent.childNodes].map((node) => document.adoptNode(node)));
      styles.apply();
    } catch (err) {
      // A half-swapped page is worse than a normal navigation: reload the target
      console.error('[ZTU nav] swap failed', err);
      styles.cancel();
      hardNavigate(target.href, false, 'swap failed');
      return;
    }

    document.title = doc.title || document.title;
    ['csrf-param', 'csrf-token'].forEach((name) => {
      const next = doc.querySelector(`meta[name="${name}"]`);
      const cur = document.querySelector(`meta[name="${name}"]`);
      if (next && cur) cur.setAttribute('content', next.getAttribute('content') || '');
    });

    try {
      window.__ZTU_ENHANCE__.refresh();
    } catch (err) {
      console.error('[ZTU] refresh after navigation failed', err);
    }

    const anchor = finalUrl.hash && document.getElementById(decodeURIComponent(finalUrl.hash.slice(1)));
    if (anchor) anchor.scrollIntoView();
    else window.scrollTo(0, fromHistory ? scrollY : 0);

    if (!content.hasAttribute('tabindex')) content.setAttribute('tabindex', '-1');
    content.focus({ preventScroll: true });
    // The topbar title is the resolved route name; document.title is the site's own
    const pageTitle = document.querySelector('.ztu-topbar__page')?.textContent?.trim();
    announce(pageTitle || document.title);
    content.removeAttribute('aria-busy');
    progress.done();
    document.dispatchEvent(new CustomEvent('ztu:soft-navigated', { detail: { url: location.href } }));
  };

  /* ------------------------------------------------------------------------
     Intent detection (hover, focus, touch) and click handling
     ------------------------------------------------------------------------ */

  const onIntent = (a) => {
    if (!isEnabled() || saveData()) return;
    const url = eligibleUrl(a);
    if (!url) return;
    if (MODE === 'prerender') {
      prerender(url.href);
    } else if (canSoftNavigate(url)) {
      fetchPage(url.href).catch(() => {});
    }
  };

  let intentLink = null;
  let intentTimer = 0;

  const startIntent = (a, delay) => {
    if (a === intentLink) return;
    clearTimeout(intentTimer);
    intentLink = a;
    if (delay <= 0) onIntent(a);
    else intentTimer = setTimeout(() => onIntent(a), delay);
  };

  const cancelIntent = (a) => {
    if (a !== intentLink) return;
    clearTimeout(intentTimer);
    intentLink = null;
  };

  document.addEventListener('pointerover', (e) => {
    const a = linkFrom(e.target);
    if (a) startIntent(a, e.pointerType === 'touch' ? 0 : INTENT_DELAY_MS);
  }, { passive: true });

  // Mouse press: start now instead of waiting out the hover delay (the click
  // follows ~100ms later, on release)
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = linkFrom(e.target);
    if (!a) return;
    clearTimeout(intentTimer);
    intentLink = a;
    onIntent(a);
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    const a = linkFrom(e.target);
    if (a && !(e.relatedTarget instanceof Node && a.contains(e.relatedTarget))) cancelIntent(a);
  }, { passive: true });

  document.addEventListener('focusin', (e) => {
    const a = linkFrom(e.target);
    if (a) startIntent(a, INTENT_DELAY_MS);
  });

  document.addEventListener('focusout', (e) => {
    const a = linkFrom(e.target);
    if (a) cancelIntent(a);
  });

  // Bubble phase on window: the site's own click handlers (which may rewrite
  // href or cancel the click) have all run by now.
  window.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!isEnabled()) return;
    const a = linkFrom(e.target);
    if (!a) return;

    const url = eligibleUrl(a);
    if (url && canSoftNavigate(url)) {
      e.preventDefault();
      softNavigate(url.href);
      return;
    }
    if (leavesPage(a)) progress.schedule();
  });

  window.addEventListener('popstate', () => {
    if (!ownsHistory) return;
    const key = location.pathname + location.search;
    if (key === displayedKey) return; // hash change within the same page
    const state = history.state || {};
    softNavigate(location.href, { fromHistory: true, scrollY: state.scrollY || 0 });
  });

  // Interface switched off in the popup: drop pending prerenders and cached pages
  // right away so nothing more is loaded ahead.
  new MutationObserver(() => {
    if (isEnabled()) return;
    [...prerenders.keys()].forEach(dropPrerender);
    cache.clear();
    progress.reset();
  }).observe(root, { attributes: true, attributeFilter: ['data-ztu-enabled'] });

  // Idle warm-up (Chromium): the first cabinet page of a tab prerenders the two
  // most used routes once it is idle, so a click made without hovering first is
  // still instant. Once per tab: later pages rely on hover, so browsing around
  // never multiplies the load on the cabinet server.
  const warmUp = () => {
    if (!isEnabled() || saveData() || document.visibilityState !== 'visible') return;
    if (/2g$/.test((navigator.connection && navigator.connection.effectiveType) || '')) return;
    const links = [...document.querySelectorAll('.menu-aside a[href]')];
    const urls = WARM_ROUTES
      .map((path) => links.find((a) => trimPath(a.pathname) === path))
      .map((a) => a && eligibleUrl(a))
      .filter(Boolean);
    if (!urls.length) return; // login page or no sidebar yet: try on the next page
    try {
      if (sessionStorage.getItem(WARM_KEY)) return;
      sessionStorage.setItem(WARM_KEY, '1');
    } catch {
      return;
    }
    urls.forEach((url) => prerender(url.href));
  };

  if (MODE === 'prerender') {
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 0));
    const scheduleWarmUp = () => setTimeout(() => idle(warmUp, { timeout: 2000 }), WARM_DELAY_MS);
    const afterLoad = () => {
      if (document.readyState === 'complete') scheduleWarmUp();
      else window.addEventListener('load', scheduleWarmUp, { once: true });
    };
    // A page that is itself prerendered waits until the user actually opens it
    if (document.prerendering) document.addEventListener('prerenderingchange', afterLoad, { once: true });
    else afterLoad();
  }

  // Back/forward cache restore: never leave a stale bar behind
  window.addEventListener('pageshow', () => progress.reset());
  window.addEventListener('pagehide', () => progress.reset());

  window.__ZTU_NAV__ = { mode: MODE };
  root.setAttribute('data-ztu-nav', MODE);
})();
