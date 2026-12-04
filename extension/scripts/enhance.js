(() => {
  // Built inside a Speculation Rules prerender (nav.js): the page is complete before
  // it is shown, so CSS skips every entrance effect on it.
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (document.prerendering || (nav && nav.activationStart > 0)) {
      document.documentElement.setAttribute('data-ztu-prerendered', '');
    }
  } catch {}

  const ROUTE_META = {
    '/student/schedule': { title: 'Розклад занять', group: 'study', order: 1 },
    '/student/session': { title: 'Сесія та оцінки', group: 'study', order: 2, injectHeader: true, subtitle: 'Результати екзаменів, заліків та практик за семестрами' },
    '/student/session-schedule': { title: 'Розклад сесії', group: 'study', order: 3 },
    '/student/individual-plan': { title: 'Індивідуальний план', group: 'study', order: 4 },
    '/student/elective-choice': { title: 'Вибіркові дисципліни', group: 'study', order: 5 },
    '/student/qualification-work': { title: 'Кваліфікаційна робота', group: 'study', order: 6, injectHeader: true },
    '/student/poll': { title: 'Опитування', group: 'study', order: 7, injectHeader: true },
    '/student/fee': { title: 'Оплата', group: 'finance', order: 1 },
    '/student/financial-documents': { title: 'Фінансові документи', group: 'finance', order: 2 },
    '/student/contract': { title: 'Мій договір', group: 'finance', order: 3 },
    '/student/acknowledgement': { title: 'Ознайомлення', group: 'finance', order: 4 },
    '/student/bypass-sheet': { title: 'Обхідний лист', group: 'finance', order: 5, injectHeader: true },
    '/student/student/personal-info': { title: 'Особиста інформація', group: 'profile', order: 1 },
    '/student/name-transliteration': { title: 'Транслітерація імені', group: 'profile', order: 2 },
    '/student/settings': { title: 'Фотографія здобувача', group: 'profile', order: 3 },
    '/site/change-password': { title: 'Зміна паролю', group: 'profile', order: 4 }
  };

  const GROUP_LABELS = {
    study: 'Навчання',
    finance: 'Документи і фінанси',
    profile: 'Профіль і безпека'
  };

  const normalizePath = (url) => {
    try {
      return new URL(url, location.origin).pathname.replace(/\/+$/, '') || '/';
    } catch {
      return (url || '').split('?')[0].replace(/\/+$/, '') || '/';
    }
  };

  const resolveRoute = (path) =>
    ROUTE_META[path]
    || Object.entries(ROUTE_META).find(([k]) => k !== '/' && path.startsWith(k + '/'))?.[1]
    || {};

  // Accurate active highlight (fixes host bug where "Сесія" stayed active on other pages).
  // Returns the label of the current item, if any.
  const syncActiveLinks = (aside, currentPath) => {
    let currentLabel = '';
    aside.querySelectorAll('.menu-block__item').forEach((item) => {
      const link = item.querySelector('a.menu-link, button.menu-link');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      const path = normalizePath(href);
      const isCurrent = Boolean(href) && (currentPath === path || (path !== '/' && currentPath.startsWith(path + '/')));
      link.classList.toggle('active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'page');
        const labelEl = link.querySelector('.menu-label');
        currentLabel = (labelEl ? labelEl.textContent : link.textContent).trim();
      } else {
        link.removeAttribute('aria-current');
      }
    });
    return currentLabel;
  };

  // Set once the shell is built; used to refresh it after a soft navigation (nav.js)
  let shellRefs = null;

  // Fallback only: fonts.js normally serves Montserrat from the extension itself
  const loadBrandFont = () => {
    if (window.__ZTU_LOCAL_FONTS__) return;
    if (document.getElementById('ztu-montserrat-font')) return;
    const pre1 = document.createElement('link');
    pre1.rel = 'preconnect';
    pre1.href = 'https://fonts.googleapis.com';
    const pre2 = document.createElement('link');
    pre2.rel = 'preconnect';
    pre2.href = 'https://fonts.gstatic.com';
    pre2.crossOrigin = 'anonymous';
    const font = document.createElement('link');
    font.id = 'ztu-montserrat-font';
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap';
    document.head.append(pre1, pre2, font);
  };

  const isDark = () => document.documentElement.getAttribute('data-ztu-theme') === 'dark';

  const toggleTheme = () => {
    const next = isDark() ? 'light' : 'dark';
    window.__ZTU_PREFS__?.save({ theme: next });
  };

  const updateThemeButtons = () => {
    const dark = isDark();
    document.querySelectorAll('.ztu-theme-toggle').forEach((btn) => {
      btn.innerHTML = dark ? window.__ZTU_ICONS__.ui.sun : window.__ZTU_ICONS__.ui.moon;
      btn.setAttribute('aria-label', dark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему');
      btn.setAttribute('title', dark ? 'Світла тема' : 'Темна тема');
      btn.setAttribute('aria-pressed', String(dark));
    });
  };

  const buildCommandDialog = (items) => {
    if (document.getElementById('ztu-cmd-dialog')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'ztu-cmd-dialog';
    dialog.className = 'ztu-cmd-dialog';
    dialog.setAttribute('aria-label', 'Швидкий перехід по кабінету');

    dialog.innerHTML = `
      <div class="ztu-cmd-head">
        ${window.__ZTU_ICONS__.ui.search}
        <input type="search" class="ztu-cmd-input" placeholder="Пошук розділів кабінету..." aria-label="Пошук розділів кабінету" autocomplete="off">
        <button type="button" class="ztu-cmd-close" aria-label="Закрити пошук">Esc</button>
      </div>
      <div class="ztu-cmd-list" role="listbox"></div>
      <div class="ztu-cmd-foot">
        <span>Стрілки для вибору, Enter для переходу</span>
      </div>
    `;
    document.body.appendChild(dialog);

    const input = dialog.querySelector('.ztu-cmd-input');
    const list = dialog.querySelector('.ztu-cmd-list');
    const closeBtn = dialog.querySelector('.ztu-cmd-close');
    let activeIdx = 0;
    let filtered = items.slice();

    const render = () => {
      list.innerHTML = '';
      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ztu-cmd-empty';
        empty.textContent = 'Нічого не знайдено. Спробуйте іншу назву розділу.';
        list.appendChild(empty);
        return;
      }
      filtered.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ztu-cmd-item' + (idx === activeIdx ? ' is-selected' : '');
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(idx === activeIdx));
        btn.innerHTML = `
          <span class="ztu-cmd-icon">${item.icon}</span>
          <span class="ztu-cmd-label">${item.label}</span>
          <span class="ztu-cmd-group">${item.groupLabel}</span>
        `;
        btn.addEventListener('click', () => {
          dialog.close();
          item.action();
        });
        list.appendChild(btn);
      });
    };

    const openDialog = () => {
      if (dialog.open) return;
      input.value = '';
      filtered = items.slice();
      activeIdx = 0;
      render();
      dialog.showModal();
      input.focus();
    };

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      filtered = items.filter((it) =>
        it.label.toLowerCase().includes(q) || it.groupLabel.toLowerCase().includes(q)
      );
      activeIdx = 0;
      render();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx + 1) % filtered.length;
          render();
          list.children[activeIdx]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) {
          activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
          render();
          list.children[activeIdx]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = filtered[activeIdx];
        if (target) {
          dialog.close();
          target.action();
        }
      }
    });

    closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (document.documentElement.getAttribute('data-ztu-enabled') !== 'true') return;
        e.preventDefault();
        if (dialog.open) dialog.close();
        else openDialog();
      }
    });

    return openDialog;
  };

  // Group / education-programme switcher. The site renders #modalEducationList after
  // .site-content, so at shell-build time the list usually does not exist yet. An empty
  // list then means "not parsed yet", not "one group": until the modal is in the DOM the
  // site's own switcher stays untouched. The guard runs again on DOMContentLoaded.
  let eduState = { singleGroupOnly: false, eduModal: null, eduBtn: null };

  const applyEducationGuard = () => {
    const eduBtn = document.getElementById('educationSelectButton');
    const eduModal = document.getElementById('educationModal');
    const eduList = document.getElementById('modalEducationList');
    eduState = { singleGroupOnly: false, eduModal, eduBtn };
    if (!eduBtn || !eduList) return;

    const singleGroupOnly = [...eduList.querySelectorAll('.modal-education')].length <= 1;
    eduState.singleGroupOnly = singleGroupOnly;

    if (singleGroupOnly) {
      eduList.innerHTML = '<div class="ztu-edu-notice">Вибір груп не працює</div>';
      eduBtn.dataset.ztuSingleGroup = 'true';
      const gLabel = eduBtn.querySelector('.group-name')?.textContent?.trim() || 'Поточна група';
      eduBtn.setAttribute('title', `Група ${gLabel}`);
      if (eduBtn.dataset.ztuSingleBound !== 'true') {
        eduBtn.dataset.ztuSingleBound = 'true';
        // Bound once; the state is read at click time so a later re-evaluation wins
        eduBtn.addEventListener('click', (e) => {
          if (!eduState.singleGroupOnly) return;
          e.preventDefault();
          e.stopImmediatePropagation();
        }, true);
      }
    } else {
      delete eduBtn.dataset.ztuSingleGroup;
      eduBtn.setAttribute('title', 'Змінити групу або освітню програму');
    }
  };

  const enhanceCabinetShell = () => {
    const aside = document.querySelector('aside.menu-aside');
    const siteContent = document.querySelector('.site-content');
    if (!aside || !siteContent || aside.dataset.ztuEnhanced === 'true') return;
    aside.dataset.ztuEnhanced = 'true';

    const icons = window.__ZTU_ICONS__;
    const currentPath = normalizePath(location.pathname);

    // 1. Add Skip-to-Content link for keyboard users
    if (!document.querySelector('.ztu-skip-link')) {
      const skip = document.createElement('a');
      skip.href = '#ztu-main-content';
      skip.className = 'ztu-skip-link';
      skip.textContent = 'Перейти до основного вмісту';
      document.body.prepend(skip);
      siteContent.id = siteContent.id || 'ztu-main-content';
    }

    // 2. Fix active link detection and upgrade sidebar icons
    const menuItems = [...aside.querySelectorAll('.menu-block__item')];
    const cmdItems = [];
    const activeLabel = syncActiveLinks(aside, currentPath);
    const currentTitle = document.title?.trim() || activeLabel;

    menuItems.forEach((item) => {
      const link = item.querySelector('a.menu-link, button.menu-link');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      const path = normalizePath(href);
      const labelEl = link.querySelector('.menu-label');
      const label = labelEl ? labelEl.textContent.trim() : link.textContent.trim();

      // Replace duplicate CSS background icons with crisp unique inline SVG
      const iconEl = link.querySelector('.menu-icon');
      const svgMarkup = icons.forRoute(path);
      if (iconEl) {
        iconEl.innerHTML = svgMarkup;
        iconEl.classList.add('ztu-icon-upgraded');
      }
      link.setAttribute('title', label);

      const meta = ROUTE_META[path];
      const groupKey = meta ? meta.group : 'profile';
      item.dataset.ztuGroup = groupKey;
      item.dataset.ztuOrder = String(meta ? meta.order : 99);

      cmdItems.push({
        label,
        icon: svgMarkup,
        groupLabel: GROUP_LABELS[groupKey],
        action: () => link.click()
      });
    });

    // Add utility commands to quick jumper
    cmdItems.push({
      label: 'Перемкнути світлу / темну тему',
      icon: icons.ui.moon,
      groupLabel: 'Інтерфейс',
      action: toggleTheme
    });

    // 3. Reorganize menu items into logical semantic groups inside .menu
    const menuContainer = aside.querySelector('.menu');
    if (menuContainer) {
      const oldHeadings = [...menuContainer.querySelectorAll(':scope > h2')];
      const oldBlocks = [...menuContainer.querySelectorAll(':scope > .menu-block')];
      oldHeadings.forEach((h) => h.classList.add('ztu-legacy-hidden'));

      const groups = { study: [], finance: [], profile: [] };
      menuItems.forEach((item) => {
        const g = item.dataset.ztuGroup || 'profile';
        (groups[g] || groups.profile).push(item);
      });

      const navWrapper = document.createElement('nav');
      navWrapper.className = 'ztu-nav-groups';
      navWrapper.setAttribute('aria-label', 'Навігація кабінету');

      ['study', 'finance', 'profile'].forEach((groupKey) => {
        const list = groups[groupKey].sort(
          (a, b) => Number(a.dataset.ztuOrder) - Number(b.dataset.ztuOrder)
        );
        if (!list.length) return;
        const section = document.createElement('div');
        section.className = 'ztu-nav-group';

        const heading = document.createElement('div');
        heading.className = 'ztu-nav-group__title';
        heading.textContent = GROUP_LABELS[groupKey];
        section.appendChild(heading);

        const itemsBox = document.createElement('div');
        itemsBox.className = 'ztu-nav-group__items';
        list.forEach((el) => itemsBox.appendChild(el));
        section.appendChild(itemsBox);
        navWrapper.appendChild(section);
      });

      oldBlocks.forEach((b) => {
        if (!b.children.length) b.classList.add('ztu-legacy-hidden');
      });
      menuContainer.prepend(navWrapper);
    }

    // 4. Build crisp Brand Header in Sidebar
    const inner = aside.querySelector('.menu-aside__inner');
    const brandBar = document.createElement('div');
    brandBar.className = 'ztu-brand-bar';
    brandBar.innerHTML = `
      <a href="/student/schedule" class="ztu-brand-link" aria-label="Житомирська політехніка, на головну">
        ${icons.crest}
        <span class="ztu-brand-text">
          <span class="ztu-brand-name">Житомирська політехніка</span>
          <span class="ztu-brand-sub">Кабінет здобувача</span>
        </span>
      </a>
      <button type="button" class="ztu-sidebar-collapse-btn" aria-label="Згорнути бокове меню" title="Згорнути меню">
        ${icons.ui.collapse}
      </button>
      <button type="button" class="ztu-drawer-close-btn" aria-label="Закрити меню">
        ${icons.ui.close}
      </button>
    `;

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'ztu-sidebar-search';
    searchBtn.innerHTML = `
      ${icons.ui.search}
      <span class="ztu-sidebar-search__text">Швидкий пошук</span>
      <kbd class="ztu-kbd">Ctrl K</kbd>
    `;

    // Organize footer inside sidebar (profile + group + logout)
    const userCard = aside.querySelector('.user-card');
    const eduBtn = aside.querySelector('#educationSelectButton');
    const footerWrap = document.createElement('div');
    footerWrap.className = 'ztu-sidebar-footer';

    if (eduBtn) {
      const iconSpan = eduBtn.querySelector('[data-icon="group"]');
      if (iconSpan) {
        iconSpan.innerHTML = icons.ui.group;
        iconSpan.classList.add('ztu-icon-upgraded');
      }
      footerWrap.appendChild(eduBtn);
    }
    // The modal is parsed after .site-content, so at shell-build time it usually does
    // not exist yet: applyEducationGuard() runs again on DOMContentLoaded.
    applyEducationGuard();
    if (userCard) {
      const logoutDesktop = userCard.querySelector('.logout-container.desktop');
      if (logoutDesktop) {
        logoutDesktop.innerHTML = icons.ui.logout;
        logoutDesktop.setAttribute('aria-label', 'Вийти з акаунту');
      }
      footerWrap.appendChild(userCard);
    }

    if (inner) {
      inner.prepend(searchBtn);
      inner.prepend(brandBar);
      inner.appendChild(footerWrap);
    }

    // 5. Build Command Dialog
    const openCommand = buildCommandDialog(cmdItems);
    searchBtn.addEventListener('click', openCommand);

    // 6. Collapse sidebar button (desktop)
    const collapseBtn = brandBar.querySelector('.ztu-sidebar-collapse-btn');
    const syncCollapseBtn = () => {
      const collapsed = document.documentElement.getAttribute('data-ztu-sidebar') === 'collapsed';
      collapseBtn.innerHTML = collapsed ? icons.ui.expand : icons.ui.collapse;
      collapseBtn.setAttribute('aria-label', collapsed ? 'Розгорнути бокове меню' : 'Згорнути бокове меню');
      collapseBtn.setAttribute('title', collapsed ? 'Розгорнути меню' : 'Згорнути меню');
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    };
    syncCollapseBtn();
    collapseBtn.addEventListener('click', () => {
      const collapsed = document.documentElement.getAttribute('data-ztu-sidebar') === 'collapsed';
      window.__ZTU_PREFS__?.save({ collapsed: !collapsed });
      syncCollapseBtn();
    });

    // 7. Mobile Drawer open/close + backdrop + Escape
    const backdrop = document.createElement('div');
    backdrop.className = 'ztu-drawer-backdrop';
    document.body.appendChild(backdrop);

    const setDrawerOpen = (open) => {
      aside.classList.toggle('open', open);
      backdrop.classList.toggle('is-visible', open);
      document.documentElement.classList.toggle('ztu-drawer-open', open);
      const mobileTrigger = document.querySelector('.ztu-mobile-menu-btn');
      if (mobileTrigger) mobileTrigger.setAttribute('aria-expanded', String(open));
    };

    backdrop.addEventListener('click', () => setDrawerOpen(false));
    brandBar.querySelector('.ztu-drawer-close-btn').addEventListener('click', () => setDrawerOpen(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && aside.classList.contains('open')) {
        setDrawerOpen(false);
      }
    });

    // 8. Inject unified Topbar inside .site-content
    const routeInfo = resolveRoute(currentPath);
    const resolvedTitle = routeInfo.title || currentTitle || 'Кабінет здобувача';
    if (!document.title || !document.title.trim()) {
      document.title = `${resolvedTitle} | Житомирська політехніка`;
    }

    const groupText = aside.querySelector('#educationSelectButton .group-name')?.textContent?.trim() || '';
    const topbar = document.createElement('header');
    topbar.className = 'ztu-topbar';
    topbar.innerHTML = `
      <div class="ztu-topbar__left">
        <button type="button" class="ztu-mobile-menu-btn" aria-label="Відкрити меню навігації" aria-expanded="false">
          ${icons.ui.menu}
          <span>Меню</span>
        </button>
        <div class="ztu-topbar__crumb">
          <span class="ztu-topbar__section">${GROUP_LABELS[routeInfo.group] || 'Кабінет'}</span>
          <span class="ztu-topbar__sep" aria-hidden="true">/</span>
          <span class="ztu-topbar__page">${resolvedTitle}</span>
        </div>
      </div>
      <div class="ztu-topbar__actions">
        ${groupText ? `<button type="button" class="ztu-group-chip" title="Змінити групу">${icons.ui.group}<span>${groupText}</span></button>` : ''}
        <button type="button" class="ztu-topbar-search-btn" aria-label="Швидкий пошук розділів" title="Швидкий пошук (Ctrl+K)">
          ${icons.ui.search}
          <span class="ztu-topbar-search-btn__label">Пошук</span>
          <kbd class="ztu-kbd">Ctrl K</kbd>
        </button>
        <button type="button" class="ztu-theme-toggle" aria-label="Перемкнути тему"></button>
      </div>
    `;

    siteContent.prepend(topbar);

    topbar.querySelector('.ztu-mobile-menu-btn').addEventListener('click', () => setDrawerOpen(true));
    topbar.querySelector('.ztu-topbar-search-btn').addEventListener('click', openCommand);
    topbar.querySelector('.ztu-theme-toggle').addEventListener('click', toggleTheme);
    const groupChip = topbar.querySelector('.ztu-group-chip');
    if (groupChip) {
      groupChip.addEventListener('click', () => {
        const { singleGroupOnly: single, eduModal: modal, eduBtn: btn } = eduState;
        if (single && modal) {
          modal.style.display = 'flex';
          const closeBtn = modal.querySelector('.close');
          if (closeBtn && !closeBtn.dataset.ztuBound) {
            closeBtn.dataset.ztuBound = 'true';
            closeBtn.addEventListener('click', () => { modal.style.display = 'none'; });
            modal.addEventListener('click', (ev) => {
              if (ev.target === modal) modal.style.display = 'none';
            });
          }
        } else if (btn) {
          btn.click();
        }
      });
    }

    shellRefs = { aside, siteContent, topbar };

    // 9. Inject missing page heading on pages without one (Session, Bypass, Qualification, Poll)
    injectPageHeader(routeInfo, { pending: true });

    // Scroll active link into view cleanly
    scrollActiveLinkIntoView(aside);

    updateThemeButtons();
  };

  const injectPageHeader = (routeInfo, { pending = false } = {}) => {
    if (!shellRefs || !routeInfo.injectHeader) return;
    const { siteContent, topbar } = shellRefs;
    if (siteContent.querySelector(':scope > .ztu-injected-head')) return;
    const visibleHeading = [...siteContent.querySelectorAll('h1, h2, h3')].find(
      (h) => !h.closest('.ztu-topbar, .modal, .teacher-modal')
    );
    if (visibleHeading) return;
    const header = document.createElement('div');
    header.className = 'ztu-injected-head';
    // Added before the page content is parsed: kept invisible until init() knows
    // whether the page brings its own heading, so nothing appears and disappears.
    if (pending) header.setAttribute('data-ztu-head-pending', 'true');
    header.innerHTML = `
      <div class="ztu-injected-head__text">
        <h1 class="ztu-page-title">${routeInfo.title}</h1>
        ${routeInfo.subtitle ? `<p class="ztu-page-subtitle">${routeInfo.subtitle}</p>` : ''}
      </div>
    `;
    topbar.insertAdjacentElement('afterend', header);
  };

  // The shell is built before the page content is parsed, so the injected heading is
  // added up front (no layout jump) and dropped again if the page has its own heading.
  const dropRedundantInjectedHeader = () => {
    if (!shellRefs) return;
    const injected = shellRefs.siteContent.querySelector(':scope > .ztu-injected-head');
    if (!injected) return;
    const ownHeading = [...shellRefs.siteContent.querySelectorAll('h1, h2, h3')].find(
      (h) => !h.closest('.ztu-topbar, .ztu-injected-head, .modal, .teacher-modal')
    );
    if (ownHeading) injected.remove();
    else injected.removeAttribute('data-ztu-head-pending');
  };

  const scrollActiveLinkIntoView = (aside) => {
    const activeLink = aside.querySelector('.menu-link.active');
    if (activeLink) {
      requestAnimationFrame(() => activeLink.scrollIntoView({ block: 'nearest' }));
    }
  };

  // Called by nav.js after it swapped the page content in place (soft navigation):
  // the shell stays, so only route-dependent parts are refreshed.
  const refreshAfterSoftNavigation = () => {
    if (!shellRefs) return;
    const { aside, topbar } = shellRefs;
    const currentPath = normalizePath(location.pathname);
    const activeLabel = syncActiveLinks(aside, currentPath);
    const routeInfo = resolveRoute(currentPath);
    const title = routeInfo.title || activeLabel || document.title?.trim() || 'Кабінет здобувача';

    const section = topbar.querySelector('.ztu-topbar__section');
    const page = topbar.querySelector('.ztu-topbar__page');
    if (section) section.textContent = GROUP_LABELS[routeInfo.group] || 'Кабінет';
    if (page) page.textContent = title;
    if (!document.title || !document.title.trim()) {
      document.title = `${title} | Житомирська політехніка`;
    }

    injectPageHeader(routeInfo);
    enhancePages();
    // A soft swap can bring a page that raises the site's overlay again
    tameLoadingOverlay();
    applyEducationGuard();
    scrollActiveLinkIntoView(aside);
    updateThemeButtons();
  };

  // Page-specific safe UX enhancements (zero host logic mutations)
  const enhanceSchedulePage = () => {
    const schedule = document.getElementById('schedule');
    if (!schedule || schedule.dataset.ztuEnhanced === 'true') return;
    schedule.dataset.ztuEnhanced = 'true';

    // Track explicit Table / List preference and auto-use List on narrow screens
    const tableBtn = schedule.querySelector('a.table-list-btn[href*="type=table"], a.table-list-btn:not([href*="type=list"])');
    const listBtn = schedule.querySelector('a.table-list-btn[href*="type=list"]');
    if (tableBtn) {
      tableBtn.addEventListener('click', () => {
        try { sessionStorage.setItem('ztu_schedule_prefer_table', '1'); } catch {}
      });
    }
    if (listBtn) {
      listBtn.addEventListener('click', () => {
        try { sessionStorage.removeItem('ztu_schedule_prefer_table'); } catch {}
      });
    }

    const isTableView = Boolean(schedule.querySelector('.schedule-grid')) && !schedule.querySelector('.schedule-list-week-days');
    let preferTable = false;
    try { preferTable = sessionStorage.getItem('ztu_schedule_prefer_table') === '1'; } catch {}
    if (isTableView && window.innerWidth <= 768 && !preferTable && listBtn && listBtn.href) {
      // A prerendered page (nav.js) may not navigate itself: wait until it is shown
      if (document.prerendering) {
        document.addEventListener('prerenderingchange', () => window.location.replace(listBtn.href), { once: true });
      } else {
        window.location.replace(listBtn.href);
      }
      return;
    }

    // Hide completely empty Sunday columns in each week pane so Mon-Sat / Mon-Fri fits cleanly
    schedule.querySelectorAll('.schedule-week-pane').forEach((pane) => {
      const headerRow = pane.querySelector('.grid-header-row');
      if (!headerRow) return;
      const dayHeaders = [...headerRow.children];
      if (dayHeaders.length < 7) return;

      const rows = [...pane.querySelectorAll('.grid-row')];
      const sundayHasLessons = rows.some((row) => {
        const sunCell = row.children[7];
        return sunCell && sunCell.textContent.trim().length > 0;
      });
      if (!sundayHasLessons) {
        pane.classList.add('ztu-hide-sunday');
      }
      const satHasLessons = rows.some((row) => {
        const satCell = row.children[6];
        return satCell && satCell.textContent.trim().length > 0;
      });
      if (!sundayHasLessons && !satHasLessons) {
        pane.classList.add('ztu-hide-weekend');
      }
    });

    // Fix host backtick typo in Ukrainian "П`ятниця" -> "П’ятниця" in table headers
    schedule.querySelectorAll('.grid-header-row .grid-cell').forEach((cell) => {
      cell.childNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE && node.nodeValue.includes('`')) {
          node.nodeValue = node.nodeValue.replace(/`/g, '’');
        }
      });
    });

    // Compact responsive day pills in List view (full names on desktop, 2-letter codes on phones)
    const DAY_SHORT = {
      'all': 'Усі',
      'понеділок': 'Пн',
      'вівторок': 'Вт',
      'середа': 'Ср',
      'четвер': 'Чт',
      'п’ятниця': 'Пт',
      'п`ятниця': 'Пт',
      "п'ятниця": 'Пт',
      'субота': 'Сб',
      'неділя': 'Нд'
    };
    schedule.querySelectorAll('.schedule-list-week-days button').forEach((btn) => {
      const raw = btn.textContent.trim().replace(/`/g, '’');
      const key = (btn.dataset.dayName || raw).trim().toLowerCase();
      const shortText = DAY_SHORT[key] || DAY_SHORT[raw.toLowerCase()] || raw.slice(0, 2);
      btn.setAttribute('aria-label', raw);
      btn.setAttribute('title', raw);
      btn.innerHTML = `<span class="ztu-day-full">${raw}</span><span class="ztu-day-short" aria-hidden="true">${shortText}</span>`;
    });

    // Label icon-only links/buttons inside schedule cards for accessibility
    schedule.querySelectorAll('.schedule-grid a[href]').forEach((a) => {
      if (!a.getAttribute('aria-label') && !a.textContent.trim()) {
        a.setAttribute('aria-label', 'Відкрити посилання на заняття');
        a.setAttribute('title', 'Відкрити посилання на заняття');
      }
    });
    schedule.querySelectorAll('.schedule-grid button').forEach((btn) => {
      if (!btn.getAttribute('aria-label') && !btn.textContent.trim()) {
        btn.setAttribute('aria-label', 'Примітки до заняття');
        btn.setAttribute('title', 'Примітки до заняття');
      }
    });

    // Schedule notes (List view .pair-description-note):
    // keep the teacher's line breaks and links, replace raw URLs that duplicate the
    // links block with compact link chips, and offer a toggle to view the original.
    enhanceScheduleNotes(schedule);
  };

  const NOTE_URL_RE = /https?:\/\/[^\s<>"']+/gi;
  const NOTE_BLOCK_TAGS = /^(P|DIV|LI|UL|OL|H[1-6]|TR|BLOCKQUOTE)$/;

  const normalizeNoteUrl = (u) => {
    const raw = (u || '').trim();
    try {
      return new URL(raw).href.replace(/\/+$/, '');
    } catch {
      return raw.replace(/\/+$/, '');
    }
  };

  // Drop sentence punctuation and unbalanced closing brackets glued to the end of a URL
  const trimNoteUrl = (raw) => {
    let url = raw;
    for (;;) {
      const last = url.slice(-1);
      if (/[.,;:!?»…]/.test(last)) {
        url = url.slice(0, -1);
        continue;
      }
      if (last === ')' && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) {
        url = url.slice(0, -1);
        continue;
      }
      return url;
    }
  };

  // Flatten the note's real content into text/link tokens without losing <br>, block
  // breaks, newline characters or the href of links the site already rendered.
  const readNoteTokens = (root) => {
    const tokens = [];
    const pushText = (value) => {
      if (!value) return;
      const text = value.replace(/\r\n?/g, '\n');
      let last = 0;
      let m;
      NOTE_URL_RE.lastIndex = 0;
      while ((m = NOTE_URL_RE.exec(text)) !== null) {
        const url = trimNoteUrl(m[0]);
        if (m.index > last) tokens.push({ type: 'text', value: text.slice(last, m.index) });
        tokens.push({ type: 'link', href: url, label: url, raw: true });
        last = m.index + url.length;
        NOTE_URL_RE.lastIndex = last;
      }
      if (last < text.length) tokens.push({ type: 'text', value: text.slice(last) });
    };
    const walk = (node) => {
      node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          pushText(child.nodeValue);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const tag = child.tagName;
          if (tag === 'BR') {
            tokens.push({ type: 'text', value: '\n' });
          } else if (tag === 'A' && child.getAttribute('href')) {
            const label = child.textContent.trim();
            tokens.push({ type: 'link', href: child.href, label: label || child.href, raw: !label || label === child.href });
          } else {
            const block = NOTE_BLOCK_TAGS.test(tag);
            if (block) tokens.push({ type: 'text', value: '\n' });
            walk(child);
            if (block) tokens.push({ type: 'text', value: '\n' });
          }
        }
      });
    };
    walk(root);
    return tokens;
  };

  const noteLinkHost = (href) => {
    try {
      return new URL(href).hostname.replace(/^www\./, '');
    } catch {
      return href;
    }
  };

  const makeNoteLink = (href, text, className) => {
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (className) a.className = className;
    a.textContent = text;
    return a;
  };

  // Tidy whitespace per line: collapse runs of spaces/tabs, never newlines
  const tidyNoteTokens = (tokens) => {
    const merged = [];
    tokens.forEach((t) => {
      const prev = merged[merged.length - 1];
      if (t.type === 'text' && prev && prev.type === 'text') prev.value += t.value;
      else merged.push({ ...t });
    });
    merged.forEach((t) => {
      if (t.type === 'text') {
        t.value = t.value
          .replace(/[^\S\n]+/g, ' ')
          .replace(/ *\n */g, '\n')
          .replace(/\n{3,}/g, '\n\n');
      }
    });
    const first = merged[0];
    const last = merged[merged.length - 1];
    if (first && first.type === 'text') first.value = first.value.replace(/^\s+/, '');
    if (last && last.type === 'text') last.value = last.value.replace(/\s+$/, '');
    return merged.filter((t) => t.type !== 'text' || t.value);
  };

  const enhanceScheduleNotes = (schedule) => {
    const icons = window.__ZTU_ICONS__;
    let noteSeq = 0;

    schedule.querySelectorAll('.schedule-list-content-pair').forEach((pair) => {
      const note = pair.querySelector('.pair-description-note');
      if (!note || note.dataset.ztuNote === 'done') return;
      const span = note.querySelector(':scope > span');
      if (!span) return;
      note.dataset.ztuNote = 'done';

      const existingLinks = new Set(
        [...pair.querySelectorAll('.pair-description-links a[href]')].map((a) => normalizeNoteUrl(a.href))
      );
      const isDuplicate = (t) => t.type === 'link' && t.raw && existingLinks.has(normalizeNoteUrl(t.href));

      const original = readNoteTokens(span);
      const tidy = tidyNoteTokens(original);

      // Note made only of duplicate URLs: the links block already shows everything
      const leftover = tidy
        .filter((t) => !isDuplicate(t))
        .map((t) => (t.type === 'text' ? t.value : t.label))
        .join('')
        .replace(/[\s:;,.\-\u2013\u2014]+/g, '');
      if (!leftover) {
        note.classList.add('ztu-legacy-hidden');
        return;
      }

      // Clean view: line breaks kept, duplicate raw URLs shown as short link chips
      const clean = document.createElement('span');
      clean.className = 'ztu-note-text';
      let hasChip = false;
      tidy.forEach((t) => {
        if (t.type === 'text') {
          clean.appendChild(document.createTextNode(t.value));
        } else if (isDuplicate(t)) {
          hasChip = true;
          const host = noteLinkHost(t.href);
          const chip = makeNoteLink(t.href, host, 'ztu-note-chip');
          chip.title = t.href;
          chip.setAttribute('aria-label', `${host} (відкриється в новій вкладці)`);
          clean.appendChild(chip);
        } else {
          clean.appendChild(makeNoteLink(t.href, t.label));
        }
      });

      // Original view: exactly as written, every URL shown in full and clickable
      noteSeq += 1;
      const raw = document.createElement('span');
      raw.className = 'ztu-note-raw';
      raw.id = `ztu-note-raw-${noteSeq}`;
      raw.hidden = true;
      original.forEach((t) => {
        raw.appendChild(t.type === 'text' ? document.createTextNode(t.value) : makeNoteLink(t.href, t.label));
      });

      // Keep the site's own span in the DOM: its scripts may look for it, and it is what
      // shows when the clean-notes switch is off (pages.css)
      const body = document.createElement('div');
      body.className = 'ztu-note-body';
      span.replaceWith(body);
      span.classList.add('ztu-legacy-hidden');
      body.append(span, clean, raw);

      // Toggle only when the clean view hides something the teacher wrote
      if (hasChip && icons) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'ztu-note-toggle';
        toggle.setAttribute('aria-controls', raw.id);
        const render = (showRaw) => {
          toggle.setAttribute('aria-pressed', String(showRaw));
          toggle.innerHTML = `${showRaw ? icons.ui.eyeOff : icons.ui.eye}<span>${showRaw ? 'Охайний вигляд' : 'Оригінал'}</span>`;
          toggle.title = showRaw ? 'Показати охайний вигляд примітки' : 'Показати примітку так, як її написав викладач';
          clean.hidden = showRaw;
          raw.hidden = !showRaw;
        };
        render(false);
        toggle.addEventListener('click', () => render(toggle.getAttribute('aria-pressed') !== 'true'));
        body.appendChild(toggle);
      }
    });
  };

  const enhanceElectivePage = () => {
    const root = document.querySelector('.elective-results, .er-container');
    if (!root || root.dataset.ztuEnhanced === 'true') return;
    root.dataset.ztuEnhanced = 'true';

    // Remove decorative leading emojis from headings/category titles cleanly
    const emojiRe = /[\u{1F393}\u{1F4C2}\u{1F4C5}\u2728\u{1F525}\u{1F4CC}\u2705]\s*/gu;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (emojiRe.test(node.nodeValue)) {
        node.nodeValue = node.nodeValue.replace(emojiRe, '');
      }
    }

    // Restructure each .er-card into a clear horizontal row: title + status on left, compact priority pill on right
    root.querySelectorAll('.er-card').forEach((card) => {
      if (card.dataset.ztuCardDone === 'true') return;
      card.dataset.ztuCardDone = 'true';

      const nameEl = card.querySelector('.er-disc-name');
      const prioLabel = card.querySelector('.er-prio-label');
      const badgeEl = card.querySelector('.er-badge');
      const statusEl = card.querySelector('.er-status');

      if (!nameEl || !badgeEl) return;

      const statusText = (statusEl?.textContent || '').trim().toLowerCase();
      let state = 'assigned';
      if (statusEl) {
        if (statusEl.classList.contains('success') || statusText.includes('призначено')) {
          state = 'assigned';
        } else if (statusText.includes('вичерпано норму')) {
          state = 'quota';
        } else {
          state = 'full';
        }
      } else {
        state = 'summary';
      }
      card.dataset.ztuState = state;

      const mainCol = document.createElement('div');
      mainCol.className = 'ztu-er-main';
      mainCol.appendChild(nameEl);
      if (statusEl) mainCol.appendChild(statusEl);

      const rightCol = document.createElement('div');
      rightCol.className = 'ztu-er-prio';
      if (prioLabel) {
        prioLabel.textContent = 'Пріоритет';
        rightCol.appendChild(prioLabel);
      }
      rightCol.appendChild(badgeEl);

      card.replaceChildren(mainCol, rightCol);
    });

    // Turn the noisy middle explanation header + box into a clean collapsible <details> accordion
    const headers = [...root.querySelectorAll('.er-header')];
    const explanation = root.querySelector('.er-explanation');
    if (explanation) {
      const accordion = document.createElement('details');
      accordion.className = 'ztu-er-accordion';
      const summary = document.createElement('summary');
      summary.className = 'ztu-er-accordion__summary';
      const expTitle = explanation.querySelector('h2, h3')?.textContent?.trim() || 'Як працює алгоритм розподілу?';
      summary.textContent = expTitle;
      const bodyWrap = document.createElement('div');
      bodyWrap.className = 'ztu-er-accordion__body';
      explanation.parentNode.insertBefore(accordion, explanation);
      bodyWrap.appendChild(explanation);
      accordion.append(summary, bodyWrap);

      // Remove redundant second .er-header banner ("Пояснення роботи алгоритму запису")
      if (headers.length > 1) {
        headers.slice(1).forEach((h) => h.classList.add('ztu-legacy-hidden'));
      }
    }

    // Wrap the detailed breakdown items after the accordion into a clean section panel
    const detailsStart = root.querySelector('.ztu-er-accordion');
    if (detailsStart && detailsStart.parentElement) {
      const parent = detailsStart.parentElement;
      const siblings = [];
      let cur = detailsStart.nextElementSibling;
      while (cur && !cur.classList.contains('er-status-section')) {
        siblings.push(cur);
        cur = cur.nextElementSibling;
      }
      if (siblings.length) {
        const panel = document.createElement('div');
        panel.className = 'er-section ztu-er-details-panel';
        detailsStart.insertAdjacentElement('afterend', panel);
        siblings.forEach((el) => panel.appendChild(el));
      }
    }
  };

  const enhanceFeePage = () => {
    const page = document.querySelector('.sfee-page');
    if (!page || page.dataset.ztuEnhanced === 'true') return;
    page.dataset.ztuEnhanced = 'true';

    const head = page.querySelector('.sfee-head');
    const tabs = page.querySelector('.sfee-tabs');
    if (head && tabs) {
      const textWrap = document.createElement('div');
      textWrap.className = 'ztu-sfee-head-text';
      [...head.children].forEach((ch) => textWrap.appendChild(ch));
      head.append(textWrap, tabs);
      head.classList.add('ztu-sfee-head-row');
    }

    const classifyFee = () => {
      page.querySelectorAll('.sfee-summary').forEach((summary) => {
        const cls = summary.className || '';
        const badgeText = (summary.querySelector('.sfee-summary__badge')?.textContent || '').trim().toLowerCase();
        const isOk = /sfee-summary--(ok|paid|zero|overpay|credit)/.test(cls)
          || badgeText.includes('немає')
          || badgeText.includes('оплачено')
          || badgeText.includes('переплата');
        const isDebt = !isOk && (cls.includes('sfee-summary--debt') || badgeText.includes('сплатити') || badgeText.includes('борг'));
        summary.dataset.ztuFeeState = isDebt ? 'debt' : 'ok';
      });

      page.querySelectorAll('.sfee-history__item').forEach((item) => {
        const amountEl = item.querySelector('.sfee-history__amount');
        if (!amountEl) return;
        const txt = amountEl.textContent.trim();
        const cls = `${item.className || ''} ${amountEl.className || ''}`.toLowerCase();
        let sign = 'neutral';
        if (txt.startsWith('+') || /(plus|pay|paid|credit|income|in\b)/.test(cls)) {
          sign = 'plus';
        } else if (/^[-−\u2212]/.test(txt) || /(minus|charge|debt|out\b)/.test(cls)) {
          sign = 'minus';
        }
        amountEl.dataset.ztuSign = sign;
        item.dataset.ztuSign = sign;
      });
    };

    classifyFee();
    const obs = new MutationObserver(() => requestAnimationFrame(classifyFee));
    obs.observe(page, { childList: true, subtree: true });
  };

  const enhanceIndividualPlanPage = () => {
    const plan = document.querySelector('.inp-student');
    if (!plan || plan.dataset.ztuEnhanced === 'true') return;
    plan.dataset.ztuEnhanced = 'true';

    plan.querySelectorAll('table').forEach((table) => {
      if (!table.parentElement?.classList.contains('ztu-table-scroll') && !table.parentElement?.classList.contains('table-responsive')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'ztu-table-scroll';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
    });
  };

  // Session grade card, rebuilt as plain text: type line instead of colored tags,
  // a number instead of the site's canvas ring, one footer for status and date.
  // The site's own nodes are only hidden (never moved or removed), so its scripts
  // ("show all teachers", modals) keep working on them.
  const GRADE_TYPE_NOISE = /^навчальна дисципліна$/i;
  const ICON_CHECK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  const ICON_CALENDAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';

  const textOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

  const rebuildGradeCard = (card) => {
    const upper = card.querySelector('.upper');
    const info = upper && upper.querySelector('.info');
    const chart = upper && upper.querySelector('.chart-point');
    if (!upper || !info) return;

    // Type line: "Залік · Вибіркова" (the generic "Навчальна дисципліна" says nothing)
    const badges = info.querySelector('.badges');
    if (badges && !info.querySelector(':scope > .ztu-grade-type')) {
      const parts = [...badges.querySelectorAll('.form-control-span, .edu-component, .bg-mandarine, .is-selective')]
        .filter((el) => !el.parentElement.closest('.form-control-span, .edu-component, .bg-mandarine, .is-selective'))
        .map((el) => ({ text: textOf(el), selective: el.classList.contains('is-selective') }))
        .filter((p) => p.text && !GRADE_TYPE_NOISE.test(p.text));
      const seen = new Set();
      const line = document.createElement('div');
      line.className = 'ztu-grade-type';
      parts.forEach((p) => {
        if (seen.has(p.text)) return;
        seen.add(p.text);
        if (line.childNodes.length) line.append(' · ');
        const span = document.createElement('span');
        if (p.selective) span.className = 'ztu-grade-type__sel';
        span.textContent = p.text;
        line.append(span);
      });
      if (line.childNodes.length) {
        badges.before(line);
        badges.setAttribute('data-ztu-replaced', '');
      }
    }

    // Score: the number and ECTS letter come from the ring's label, the word below it
    if (chart) {
      const inner = textOf(chart.querySelector('.inner-points'));
      const numMatch = inner.match(/\d+(?:[.,]\d+)?/);
      const num = numMatch ? numMatch[0] : '';
      const letter = num ? inner.replace(num, '').trim() : '';
      const word = textOf(chart.querySelector('.word'));
      const graded = Boolean(num) && card.getAttribute('data-ztu-grade') !== 'none';
      const key = `${num}|${letter}|${word}|${graded}`;
      let score = chart.parentElement.querySelector(':scope > .ztu-grade-score');
      if (!score || score.dataset.key !== key) {
        if (!score) {
          score = document.createElement('div');
          score.className = 'ztu-grade-score';
          chart.after(score);
        }
        score.dataset.key = key;
        score.replaceChildren();
        const numEl = document.createElement('div');
        numEl.className = 'ztu-grade-score__num';
        numEl.textContent = graded ? num : '–';
        const wordEl = document.createElement('div');
        wordEl.className = 'ztu-grade-score__word';
        wordEl.textContent = graded
          ? [letter.length <= 2 ? letter : '', word].filter(Boolean).join(' · ')
          : 'Ще немає';
        score.append(numEl, wordEl);
        score.setAttribute('aria-label', graded ? `Оцінка ${num}${letter ? ` (${letter})` : ''}${word ? `, ${word}` : ''}` : 'Оцінки ще немає');
        chart.setAttribute('data-ztu-replaced', '');
      }
    }

    // Footer: agreed status and date in one line, pinned to the bottom of the card
    const agreed = card.querySelector('.agreed');
    const date = card.querySelector('.date-control, .date-block');
    const agreedText = textOf(agreed);
    const dateText = textOf(date).replace(/\s*\/\s*/, ', ');
    const footKey = `${agreedText}|${dateText}`;
    let foot = card.querySelector(':scope > .ztu-grade-foot');
    if ((agreedText || dateText) && (!foot || foot.dataset.key !== footKey)) {
      if (!foot) {
        foot = document.createElement('div');
        foot.className = 'ztu-grade-foot';
        card.append(foot);
      }
      foot.dataset.key = footKey;
      foot.innerHTML = '';
      if (agreedText) {
        const ok = document.createElement('span');
        ok.className = 'ztu-grade-foot__ok';
        ok.innerHTML = ICON_CHECK;
        ok.append(/погоджено/i.test(agreedText) ? 'Оцінку погоджено' : agreedText);
        foot.append(ok);
      }
      if (dateText) {
        const when = document.createElement('span');
        when.className = 'ztu-grade-foot__date';
        when.innerHTML = ICON_CALENDAR;
        when.append(dateText);
        foot.append(when);
      }
      if (agreed) agreed.setAttribute('data-ztu-replaced', '');
      if (date) date.setAttribute('data-ztu-replaced', '');
      const agreedBlock = card.querySelector('.agreed-block');
      if (agreedBlock && ![...agreedBlock.children].some((c) => !c.hasAttribute('data-ztu-replaced'))) {
        agreedBlock.setAttribute('data-ztu-replaced', '');
      }
    }
  };

  const enhanceSessionPage = () => {
    const container = document.getElementById('pointsContainer');
    if (!container) return;

    // Align semester picker cleanly on the right side of the injected page header
    const semBtn = document.querySelector('.session-block .semester-button');
    const head = document.querySelector('.ztu-injected-head');
    if (semBtn && head && !head.contains(semBtn)) {
      head.classList.add('ztu-injected-head--with-action');
      head.appendChild(semBtn);
    }

    const classifyCards = () => {
      container.querySelectorAll('.point-item, :scope > div').forEach((card) => {
        if (card.classList.contains('teacher-modal') || card.classList.contains('teacher-modal-overlay')) return;

        // Replace cryptic single-letter abbreviations ("Д", "П", "В") with clear full labels
        card.querySelectorAll('.edu-component[data-tooltip]').forEach((badge) => {
          const full = badge.getAttribute('data-tooltip')?.trim();
          if (full && badge.textContent.trim().length <= 3) {
            badge.textContent = full;
            badge.removeAttribute('data-tooltip');
          }
        });
        card.querySelectorAll('.is-selective').forEach((badge) => {
          if (badge.textContent.trim().toUpperCase() === 'В') {
            badge.textContent = 'Вибіркова';
          }
        });

        const wordText = (card.querySelector('.word')?.textContent || card.textContent || '').trim().toLowerCase();
        if (wordText.includes('незадовільно')) {
          card.setAttribute('data-ztu-grade', 'fail');
        } else if (wordText.includes('відмінно') || wordText.includes('зараховано')) {
          card.setAttribute('data-ztu-grade', 'high');
        } else if (wordText.includes('добре')) {
          card.setAttribute('data-ztu-grade', 'good');
        } else if (wordText.includes('задовільно')) {
          card.setAttribute('data-ztu-grade', 'mid');
        } else {
          card.setAttribute('data-ztu-grade', 'none');
        }

        if (card.classList.contains('point-item')) rebuildGradeCard(card);
      });
    };

    classifyCards();
    const obs = new MutationObserver(() => requestAnimationFrame(classifyCards));
    obs.observe(container, { childList: true, subtree: true });
  };

  const enhanceLoginPage = () => {
    const loginBlock = document.querySelector('.site-login');
    if (!loginBlock || loginBlock.dataset.ztuEnhanced === 'true') return;
    loginBlock.dataset.ztuEnhanced = 'true';

    const icons = window.__ZTU_ICONS__;
    const formHead = loginBlock.querySelector('.login-form__head');
    if (formHead) {
      const brand = document.createElement('div');
      brand.className = 'ztu-login-brand';
      brand.innerHTML = `
        <div class="ztu-login-brand__row">
          ${icons.crest}
          <div>
            <div class="ztu-login-brand__uni">Житомирська політехніка</div>
            <h1 class="ztu-login-brand__title">Кабінет здобувача</h1>
          </div>
        </div>
        <button type="button" class="ztu-theme-toggle" aria-label="Перемкнути тему"></button>
      `;
      formHead.replaceChildren(brand);
      brand.querySelector('.ztu-theme-toggle').addEventListener('click', toggleTheme);
    }

    // Add real visible labels for accessibility without breaking Yii form structure
    const userInput = document.getElementById('studentloginform-username');
    if (userInput && !document.querySelector('label[for="studentloginform-username"]')) {
      const lbl = document.createElement('label');
      lbl.htmlFor = 'studentloginform-username';
      lbl.className = 'ztu-field-label';
      lbl.textContent = 'Логін';
      userInput.parentElement.prepend(lbl);
    }
    const passInput = document.getElementById('password-input');
    const toggleBtn = document.getElementById('toggle-password');
    if (passInput && !document.querySelector('label[for="password-input"]')) {
      const lbl = document.createElement('label');
      lbl.htmlFor = 'password-input';
      lbl.className = 'ztu-field-label';
      lbl.textContent = 'Пароль';
      passInput.parentElement.prepend(lbl);
    }
    if (passInput && toggleBtn && !passInput.parentElement.classList.contains('ztu-pass-wrap')) {
      const wrap = document.createElement('div');
      wrap.className = 'ztu-pass-wrap';
      passInput.parentNode.insertBefore(wrap, passInput);
      wrap.append(passInput, toggleBtn);
      toggleBtn.setAttribute('aria-label', 'Показати або приховати пароль');
    }

    updateThemeButtons();
  };

  const enhanceChangePasswordPage = () => {
    const box = document.querySelector('.centered-message');
    if (!box || box.dataset.ztuEnhanced === 'true') return;
    if (!location.pathname.includes('change-password')) return;
    box.dataset.ztuEnhanced = 'true';

    const icons = window.__ZTU_ICONS__;
    const bar = document.createElement('header');
    bar.className = 'ztu-standalone-bar';
    bar.innerHTML = `
      <a href="/student/session" class="ztu-back-link">
        ${icons.ui.arrowLeft}
        <span>Повернутися до кабінету</span>
      </a>
      <div class="ztu-standalone-bar__right">
        ${icons.crest}
        <span class="ztu-standalone-bar__uni">Житомирська політехніка</span>
        <button type="button" class="ztu-theme-toggle" aria-label="Перемкнути тему"></button>
      </div>
    `;
    document.body.prepend(bar);
    bar.querySelector('.ztu-theme-toggle').addEventListener('click', toggleTheme);

    // Label inputs cleanly for accessibility
    box.querySelectorAll('input[type="password"]').forEach((inp) => {
      if (inp.placeholder && !inp.getAttribute('aria-label')) {
        inp.setAttribute('aria-label', inp.placeholder);
      }
    });

    updateThemeButtons();
  };

  const checkUpdateNotice = () => {
    const actions = document.querySelector('.ztu-topbar__actions');
    if (!actions || actions.querySelector('.ztu-update-pill')) return;

    const showPill = (info) => {
      if (!info?.available || !info.latestVersion) return;
      try {
        if (localStorage.getItem('ztu_dismissed_update') === info.latestVersion) return;
      } catch {}
      if (actions.querySelector('.ztu-update-pill')) return;

      const pill = document.createElement('div');
      pill.className = 'ztu-update-pill';
      pill.innerHTML = `
        <a href="${info.url || 'https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest'}" target="_blank" rel="noopener noreferrer" class="ztu-update-pill__link" title="Доступна нова версія розширення The Amazing Digital University">Оновлення v${info.latestVersion}</a>
        <button type="button" class="ztu-update-pill__close" aria-label="Сховати повідомлення про оновлення" title="Сховати">×</button>
      `;
      pill.querySelector('.ztu-update-pill__close').addEventListener('click', () => {
        try { localStorage.setItem('ztu_dismissed_update', info.latestVersion); } catch {}
        pill.remove();
      });
      actions.prepend(pill);
    };

    const api = typeof browser !== 'undefined' && browser.runtime ? browser : (typeof chrome !== 'undefined' && chrome.runtime ? chrome : null);
    if (api?.runtime?.sendMessage) {
      let done = false;
      const finish = (info) => {
        if (done) return;
        done = true;
        showPill(info);
      };
      try {
        const p = api.runtime.sendMessage({ type: 'ztu:check-update', force: false }, finish);
        if (p && typeof p.then === 'function') p.then(finish).catch(() => {});
      } catch {}
      return;
    }

    // Fallback check for Userscript builds
    const current = window.__ZTU_VERSION__;
    if (!current) return;
    const parseVer = (v) => String(v || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const isNewer = (a, b) => {
      const pa = parseVer(a), pb = parseVer(b);
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if ((pa[i] || 0) > (pb[i] || 0)) return true;
        if ((pa[i] || 0) < (pb[i] || 0)) return false;
      }
      return false;
    };
    try {
      const raw = localStorage.getItem('ztu_us_update_cache');
      const cached = raw ? JSON.parse(raw) : null;
      if (cached && cached.currentVersion === current && (Date.now() - (cached.checkedAt || 0)) < 6 * 60 * 60 * 1000) {
        showPill(cached);
        return;
      }
    } catch {}
    fetch('https://api.github.com/repos/mallardask-ops/The-Amazing-Digital-University/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.tag_name) return;
        const latestVersion = String(data.tag_name).replace(/^v/i, '').trim();
        const info = {
          available: isNewer(latestVersion, current),
          currentVersion: current,
          latestVersion,
          url: data.html_url || 'https://github.com/mallardask-ops/The-Amazing-Digital-University/releases/latest',
          checkedAt: Date.now()
        };
        try { localStorage.setItem('ztu_us_update_cache', JSON.stringify(info)); } catch {}
        showPill(info);
      })
      .catch(() => {});
  };

  // The site shows a full-screen 90% black "Завантаження..." overlay (#loading-indicator)
  // on every page until its student-profile request finishes. CSS hides it; it is
  // allowed back (data-ztu-allow) only when the site raises it again after that first
  // load, which means a real action is in progress rather than a page transition.
  const tameLoadingOverlay = () => {
    const overlay = document.getElementById('loading-indicator');
    if (!overlay || overlay.dataset.ztuTamed === 'true') return;
    overlay.dataset.ztuTamed = 'true';
    let pageLoadDone = false;
    const sync = () => {
      const display = overlay.style.display;
      // The cabinet starts with display:flex from its stylesheet. An empty inline
      // value is still startup; the cabinet sets display:none when it finishes.
      if (display === 'none') pageLoadDone = true;
      overlay.toggleAttribute('data-ztu-allow', pageLoadDone && display === 'flex');
    };
    sync();
    new MutationObserver(sync).observe(overlay, { attributes: true, attributeFilter: ['style'] });
  };

  // Every page enhancer is idempotent (guarded by a data flag on its root element)
  const enhancePages = () => {
    enhanceSchedulePage();
    enhanceElectivePage();
    enhanceFeePage();
    enhanceIndividualPlanPage();
    enhanceSessionPage();
    enhanceLoginPage();
    enhanceChangePasswordPage();
  };

  // Session grades: the site fills #pointsContainer after an AJAX request. CSS draws
  // a skeleton while it holds nothing but the site's own spinner; this only tells
  // assistive tech it is busy. The site's createLoader() puts a .loader child in the
  // container, so "no children" would wrongly read as loaded.
  const markSessionLoading = () => {
    const container = document.getElementById('pointsContainer');
    if (!container || container.dataset.ztuBusyTracked === 'true') return;
    container.dataset.ztuBusyTracked = 'true';
    const hasGrades = () => [...container.children].some((el) => !el.classList.contains('loader'));
    const sync = () => container.setAttribute('aria-busy', String(!hasGrades()));
    sync();
    new MutationObserver(sync).observe(container, { childList: true });
  };

  const PHOTO_PLACEHOLDER_DELAY_MS = 120;

  // Profile photo arrives after the page paints. It gets a round frame that shimmers
  // while the image downloads; the photo then fades in over it (shell.css).
  const markProfilePhotoLoading = () => {
    document.querySelectorAll('.menu-aside .user-card .student-image').forEach((img) => {
      let frame = img.parentElement;
      if (!frame || !frame.classList.contains('ztu-avatar')) {
        frame = document.createElement('span');
        frame.className = 'ztu-avatar';
        img.replaceWith(frame);
        frame.appendChild(img);
      }
      if (img.complete || img.dataset.ztuWatched) return;
      img.dataset.ztuWatched = 'true';
      // A cached photo arrives within a frame or two: hiding it behind the placeholder
      // would make it blink on every page. Only a genuinely slow photo gets one.
      let settled = false;
      const done = () => {
        settled = true;
        img.removeAttribute('data-ztu-loading');
        frame.removeAttribute('data-ztu-loading');
      };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      setTimeout(() => {
        if (settled || img.complete) return;
        img.dataset.ztuLoading = 'true';
        frame.dataset.ztuLoading = 'true';
      }, PHOTO_PLACEHOLDER_DELAY_MS);
    });
  };

  // Shell first, as early as possible: content scripts run at document_start and
  // the sidebar is rebuilt the moment .site-content appears in the parsed DOM. The
  // sidebar and the empty content area are then complete, and nothing of the raw
  // layout has been shown (shell.css keeps them hidden until data-ztu-shell-ready).
  let shellBuilt = false;
  const buildShell = () => {
    if (shellBuilt) return;
    try {
      loadBrandFont();
      enhanceCabinetShell();
      markProfilePhotoLoading();
      shellBuilt = true;
      document.documentElement.setAttribute('data-ztu-shell-ready', '1');
    } catch (err) {
      // Leave data-ztu-shell-ready unset (the CSS failsafe reveals the raw layout) and
      // allow one more attempt from init(): a throw here must not leave a half-built
      // sidebar revealed with no way back.
      console.error('[ZTU] shell enhancement failed', err);
      const aside = document.querySelector('aside.menu-aside');
      if (aside) delete aside.dataset.ztuEnhanced;
    }
  };

  const shellParsed = () => Boolean(document.querySelector('aside.menu-aside') && document.querySelector('.site-content'));

  const init = () => {
    buildShell();
    dropRedundantInjectedHeader();
    tameLoadingOverlay();
    applyEducationGuard();
    markSessionLoading();
    enhancePages();
    checkUpdateNotice(); // once per full page load, not on soft swaps

    window.__ZTU_ENHANCE__ = { refresh: refreshAfterSoftNavigation };
    document.addEventListener('ztu:prefs-changed', updateThemeButtons);
  };

  if (document.readyState === 'loading') {
    if (shellParsed()) {
      buildShell();
    } else {
      const shellWatcher = new MutationObserver(() => {
        if (!shellParsed()) return;
        shellWatcher.disconnect();
        buildShell();
      });
      shellWatcher.observe(document.documentElement, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => shellWatcher.disconnect(), { once: true });
    }
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
