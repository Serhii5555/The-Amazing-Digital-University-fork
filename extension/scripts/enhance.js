(() => {
  // Built inside a Speculation Rules prerender (nav.js): the page is complete before
  // it is shown, so CSS skips every entrance effect on it.
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (document.prerendering || (nav && nav.activationStart > 0)) {
      document.documentElement.setAttribute('data-ztu-prerendered', '');
    }
  } catch {}

  // Navigation model. Five top-level categories hold the 16 cabinet routes in
  // their contextual sub-rail. Every route keeps the href the site rendered, so
  // prefetching, soft navigation and the site's own click handlers still work.
  const CATEGORIES = {
    schedule: { label: 'Розклад', icon: 'calendar', href: '/student/schedule', priority: true },
    session: { label: 'Сесія', icon: 'grades', href: '/student/session' },
    finance: { label: 'Оплата', icon: 'card', href: '/student/fee' },
    // Profile keeps its sub-rail but has no rail entry: the account card opens it
    profile: { label: 'Профіль', icon: 'user', href: '/student/student/personal-info' },
    // "Інше" rather than "Сервіси": first-year students do not read the last one
    services: { label: 'Інше', icon: 'grid', href: null }
  };

  const CATEGORY_ORDER = ['schedule', 'session', 'finance', 'profile', 'services'];

  const CATEGORY_TABS = {
    schedule: ['/student/schedule', '/student/session-schedule'],
    session: ['/student/session', '/student/individual-plan'],
    finance: ['/student/fee', '/student/financial-documents', '/student/contract'],
    profile: ['/student/student/personal-info', '/student/name-transliteration', '/student/settings', '/site/change-password'],
    services: [
      '/student/elective-choice',
      '/student/qualification-work',
      '/student/poll',
      '/student/acknowledgement',
      '/student/bypass-sheet'
    ]
  };

  const ROUTE_META = {
    '/student/schedule': { title: 'Розклад занять', cat: 'schedule' },
    '/student/session-schedule': { title: 'Розклад сесії', cat: 'schedule' },
    '/student/session': { title: 'Сесія та оцінки', cat: 'session', injectHeader: true, subtitle: 'Результати екзаменів, заліків та практик за семестрами' },
    '/student/individual-plan': { title: 'Індивідуальний план', cat: 'session' },
    '/student/fee': { title: 'Оплата', cat: 'finance' },
    '/student/financial-documents': { title: 'Фінансові документи', cat: 'finance' },
    '/student/contract': { title: 'Мій договір', cat: 'finance' },
    '/student/student/personal-info': { title: 'Особиста інформація', cat: 'profile' },
    '/student/name-transliteration': { title: 'Транслітерація імені', cat: 'profile' },
    '/student/settings': { title: 'Фотографія здобувача', cat: 'profile' },
    '/site/change-password': { title: 'Зміна паролю', cat: 'profile' },
    '/student/elective-choice': { title: 'Вибіркові дисципліни', cat: 'services', hint: 'Вибір дисциплін на наступний семестр' },
    '/student/qualification-work': { title: 'Кваліфікаційна робота', cat: 'services', hint: 'Тема, керівник і етапи роботи', injectHeader: true },
    '/student/poll': { title: 'Опитування', cat: 'services', hint: 'Оцінювання викладачів і курсів', injectHeader: true },
    '/student/acknowledgement': { title: 'Ознайомлення', cat: 'services', hint: 'Підтвердження ознайомлення' },
    '/student/bypass-sheet': { title: 'Обхідний лист', cat: 'services', hint: 'Обхід підрозділів університету', injectHeader: true }
  };

  const PROFILE_PATH = '/student/student/personal-info';

  const normalizePath = (url) => {
    try {
      return new URL(url, location.origin).pathname.replace(/\/+$/, '') || '/';
    } catch {
      return (url || '').split('?')[0].replace(/\/+$/, '') || '/';
    }
  };

  const resolveRoute = (path) => {
    if (ROUTE_META[path]) return { routePath: path, meta: ROUTE_META[path] };
    const hit = Object.entries(ROUTE_META).find(([key]) => path.startsWith(key + '/'));
    return hit ? { routePath: hit[0], meta: hit[1] } : { routePath: '', meta: null };
  };

  // Original menu links, keyed by path. The header reuses the href the site
  // rendered and its badge, so no destination or counter is lost with the sidebar.
  const readMenuEntries = (aside) => {
    const entries = new Map();
    aside.querySelectorAll('.menu-block__item').forEach((item) => {
      const link = item.querySelector('a.menu-link, button.menu-link');
      if (!link) return;
      const path = normalizePath(link.getAttribute('href') || '');
      if (!path || path === '/') return;
      entries.set(path, {
        href: link.getAttribute('href') || path,
        badge: link.querySelector('.menu-badge')?.textContent?.trim() || '',
        link
      });
    });
    return entries;
  };

  const makeElement = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  // Navigate through the original site link when it exists, so the site's own
  // handler runs and nav.js can prefetch or prerender the target page.
  const clickPath = (path) => {
    const anchors = [...document.querySelectorAll('.ztu-header a[href], .menu-aside a[href]')];
    const target = anchors.find((a) => normalizePath(a.getAttribute('href')) === path);
    if (target) target.click();
    else location.assign(path);
  };

  const buildRailLink = ({ cat, href, label, icon, priority }) => {
    const link = makeElement('a', 'ztu-rail-link');
    link.href = href;
    link.dataset.cat = cat;
    if (priority) link.classList.add('ztu-rail-link--priority');
    const iconBox = makeElement('span', 'ztu-rail-link__icon');
    iconBox.innerHTML = icon;
    link.append(iconBox, makeElement('span', 'ztu-rail-link__label', label));
    return link;
  };

  const buildServicesMenu = (entries, icons) => {
    const wrap = makeElement('div', 'ztu-rail__services');

    const trigger = makeElement('button', 'ztu-rail-link ztu-rail-link--services');
    trigger.type = 'button';
    trigger.dataset.cat = 'services';
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'ztu-services-pop');
    trigger.innerHTML = `
      <span class="ztu-rail-link__icon">${icons.ui.grid}</span>
      <span class="ztu-rail-link__label">Інше</span>
      <span class="ztu-rail-link__chevron">${icons.ui.chevron}</span>
    `;

    const pop = makeElement('div', 'ztu-services-pop');
    pop.id = 'ztu-services-pop';
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Інші розділи кабінету');
    pop.hidden = true;

    CATEGORY_TABS.services.forEach((path) => {
      const meta = ROUTE_META[path];
      const item = makeElement('a', 'ztu-service');
      item.href = entries.get(path)?.href || path;
      item.dataset.path = path;
      item.setAttribute('role', 'menuitem');
      item.innerHTML = `
        <span class="ztu-service__icon">${icons.forRoute(path)}</span>
        <span class="ztu-service__text">
          <span class="ztu-service__name">${meta.title}</span>
          <span class="ztu-service__hint">${meta.hint || ''}</span>
        </span>
      `;
      pop.appendChild(item);
    });

    wrap.append(trigger, pop);
    return { wrap, trigger, pop };
  };

  // Popover: click or ArrowDown/ArrowUp opens, Esc or any outside click closes,
  // arrows move between services and focus returns to the trigger on close.
  const wireServicesPopover = (trigger, pop) => {
    const items = [...pop.querySelectorAll('.ztu-service')];
    const setOpen = (open, focusIndex = -1) => {
      trigger.setAttribute('aria-expanded', String(open));
      pop.hidden = !open;
      if (open && focusIndex >= 0) items[focusIndex]?.focus();
    };

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      setOpen(pop.hidden);
    });

    trigger.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      setOpen(true, event.key === 'ArrowUp' ? items.length - 1 : 0);
    });

    pop.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    });

    // A chosen service starts navigating: never leave the menu open on top of it
    pop.addEventListener('click', () => setOpen(false));

    document.addEventListener('click', (event) => {
      if (pop.hidden) return;
      if (pop.contains(event.target) || trigger.contains(event.target)) return;
      setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || pop.hidden) return;
      setOpen(false);
      trigger.focus();
    });
  };

  // Marks the active category, reveals its sub-rail and marks the active tab.
  // Returns the matched route so callers can title the page from the same match.
  const syncHeaderState = (currentPath) => {
    const header = document.querySelector('.ztu-header');
    if (!header) return { routePath: '', meta: null };

    // The site marks the open item in its own menu; that is the fallback for a
    // route served under a path the navigation model does not list.
    const menuLink = document.querySelector('aside.menu-aside .menu-link.active');
    const menuHref = menuLink?.getAttribute('href');
    let menuPath = '';
    if (menuHref) {
      try {
        menuPath = normalizePath(new URL(menuHref, location.href).href);
      } catch {
        menuPath = '';
      }
    }

    let resolved = resolveRoute(currentPath);
    if (!resolved.meta && menuPath) resolved = resolveRoute(menuPath);
    const { routePath, meta } = resolved;
    // No match means no active category: never point at a page we are not on
    const cat = meta ? meta.cat : '';
    header.dataset.cat = cat;

    header.querySelectorAll('.ztu-rail-link[data-cat]').forEach((item) => {
      const active = Boolean(cat) && item.dataset.cat === cat;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });

    // Profile has no rail entry: its active state sits on the account card
    const account = header.querySelector('.ztu-rail-user');
    if (account) {
      const accountActive = cat === 'profile';
      account.classList.toggle('is-active', accountActive);
      if (accountActive) account.setAttribute('aria-current', 'page');
      else account.removeAttribute('aria-current');
    }

    header.querySelectorAll('.ztu-subrail__tabs').forEach((group) => {
      group.hidden = group.dataset.cat !== cat;
    });

    header.querySelectorAll('.ztu-subrail__tab').forEach((tab) => {
      const active = Boolean(routePath) && tab.dataset.path === routePath;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    header.querySelectorAll('.ztu-service').forEach((item) => {
      item.classList.toggle('is-active', Boolean(routePath) && item.dataset.path === routePath);
    });

    const pop = header.querySelector('.ztu-services-pop');
    if (pop) {
      pop.hidden = true;
      header.querySelector('.ztu-rail-link--services')?.setAttribute('aria-expanded', 'false');
    }

    return { routePath, meta };
  };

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
    // An item with `available()` is listed only while it returns true
    const isAvailable = (item) => !item.available || item.available();
    let activeIdx = 0;
    let filtered = items.filter(isAvailable);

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
      filtered = items.filter(isAvailable);
      activeIdx = 0;
      render();
      dialog.showModal();
      input.focus();
    };

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      filtered = items.filter((it) =>
        isAvailable(it) && (it.label.toLowerCase().includes(q) || it.groupLabel.toLowerCase().includes(q))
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

  const groupName = (eduBtn) => eduBtn.querySelector('.group-name')?.textContent?.trim() || 'поточна';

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
      eduBtn.setAttribute('title', `Група ${groupName(eduBtn)}`);
      eduBtn.setAttribute('aria-label', `Група ${groupName(eduBtn)}`);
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
      // On narrow screens the button shows only its icon, so the name lives in the labels
      eduBtn.setAttribute('title', `Група ${groupName(eduBtn)}: змінити групу або освітню програму`);
      eduBtn.setAttribute('aria-label', `Група ${groupName(eduBtn)}: змінити групу або освітню програму`);
    }
  };

  const enhanceCabinetShell = () => {
    const aside = document.querySelector('aside.menu-aside');
    const siteContent = document.querySelector('.site-content');
    if (!aside || !siteContent || aside.dataset.ztuEnhanced === 'true') return;
    aside.dataset.ztuEnhanced = 'true';

    const icons = window.__ZTU_ICONS__;
    const currentPath = normalizePath(location.pathname);
    const entries = readMenuEntries(aside);

    // 1. Add Skip-to-Content link for keyboard users
    if (!document.querySelector('.ztu-skip-link')) {
      const skip = makeElement('a', 'ztu-skip-link', 'Перейти до основного вмісту');
      skip.href = '#ztu-main-content';
      document.body.prepend(skip);
      siteContent.id = siteContent.id || 'ztu-main-content';
    }

    // 2. Quick jump over every section (Ctrl+K)
    const cmdItems = Object.entries(ROUTE_META).map(([path, meta]) => ({
      label: meta.title,
      icon: icons.forRoute(path),
      groupLabel: CATEGORIES[meta.cat].label,
      action: () => clickPath(path)
    }));
    cmdItems.push({
      label: 'Змінити групу або освітню програму',
      icon: icons.ui.group,
      groupLabel: 'Профіль',
      // Listed only when the site's switcher exists and offers more than one group
      available: () => Boolean(document.getElementById('educationSelectButton')) && !eduState.singleGroupOnly,
      action: () => document.getElementById('educationSelectButton')?.click()
    });
    cmdItems.push({
      label: 'Перемкнути світлу / темну тему',
      icon: icons.ui.moon,
      groupLabel: 'Інтерфейс',
      action: toggleTheme
    });
    const openCommand = buildCommandDialog(cmdItems);

    // 3. Level 1: primary rail (brand, five categories, utilities)
    const rail = makeElement('div', 'ztu-rail');

    const brand = makeElement('a', 'ztu-rail__brand');
    brand.href = entries.get('/student/schedule')?.href || '/student/schedule';
    brand.setAttribute('aria-label', 'Житомирська політехніка, кабінет здобувача');
    brand.innerHTML = `
      ${icons.crest}
      <span class="ztu-rail__brand-text">
        <span class="ztu-rail__brand-name">Житомирська політехніка</span>
        <span class="ztu-rail__brand-sub">Кабінет здобувача</span>
      </span>
    `;

    const primary = makeElement('nav', 'ztu-rail__primary');
    primary.setAttribute('aria-label', 'Основні розділи кабінету');
    CATEGORY_ORDER.forEach((key) => {
      // Profile lives in the account card, "Інше" is the popover trigger below
      if (key === 'services' || key === 'profile') return;
      const category = CATEGORIES[key];
      primary.appendChild(buildRailLink({
        cat: key,
        href: entries.get(category.href)?.href || category.href,
        label: category.label,
        icon: icons.ui[category.icon],
        priority: Boolean(category.priority)
      }));
    });
    const services = buildServicesMenu(entries, icons);
    primary.appendChild(services.wrap);
    wireServicesPopover(services.trigger, services.pop);

    const utils = makeElement('div', 'ztu-rail__utils');

    const search = makeElement('button', 'ztu-rail-search');
    search.type = 'button';
    search.setAttribute('aria-label', 'Пошук розділів кабінету (Ctrl+K)');
    search.title = 'Пошук (Ctrl+K)';
    search.innerHTML = `
      ${icons.ui.search}
      <span class="ztu-rail-search__text">Пошук</span>
      <kbd class="ztu-kbd">Ctrl K</kbd>
    `;
    search.addEventListener('click', openCommand);

    const themeBtn = makeElement('button', 'ztu-theme-toggle ztu-rail-theme');
    themeBtn.type = 'button';
    themeBtn.setAttribute('aria-label', 'Перемкнути тему');
    themeBtn.addEventListener('click', toggleTheme);

    utils.append(search, themeBtn);

    // Academic group switcher: the site's own control, moved and compacted
    const groupBtn = aside.querySelector('#educationSelectButton');
    if (groupBtn) {
      const iconSpan = groupBtn.querySelector('[data-icon="group"]');
      if (iconSpan) {
        iconSpan.innerHTML = icons.ui.group;
        iconSpan.classList.add('ztu-icon-upgraded');
      }
      groupBtn.classList.add('ztu-rail-group');
      utils.appendChild(groupBtn);
    }

    // Compact account card: avatar + name, click opens the profile
    const userCard = aside.querySelector('.user-card');
    if (userCard) {
      const nameEl = userCard.querySelector('.username');
      const userName = nameEl?.textContent?.replace(/\s+/g, ' ').trim() || 'Профіль';
      // The rail shows surname and first name; the full name stays in the title and label
      const shortName = userName.split(' ').slice(0, 2).join(' ');
      if (nameEl && shortName !== userName) nameEl.textContent = shortName;
      userCard.classList.add('ztu-rail-user');
      userCard.setAttribute('title', `Профіль: ${userName}`);
      userCard.setAttribute('aria-label', `Профіль: ${userName}`);
      if (!userCard.matches('a[href], button')) {
        const openProfile = () => clickPath(PROFILE_PATH);
        userCard.setAttribute('role', 'link');
        userCard.tabIndex = 0;
        userCard.addEventListener('click', (event) => {
          if (event.target.closest('a[href], button')) return;
          openProfile();
        });
        userCard.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          openProfile();
        });
      }
      utils.appendChild(userCard);

      // The logout control keeps working; it is only labelled and moved beside the card
      const logout = userCard.querySelector('.logout-container.desktop');
      if (logout) {
        logout.innerHTML = icons.ui.logout;
        logout.setAttribute('aria-label', 'Вийти з акаунту');
        logout.setAttribute('title', 'Вийти з акаунту');
        utils.appendChild(logout);
      }
    }

    rail.append(brand, primary, utils);

    // 4. Level 2: contextual sub-rail with the tabs of every category
    const subrail = makeElement('div', 'ztu-subrail');
    CATEGORY_ORDER.forEach((key) => {
      const category = CATEGORIES[key];
      const tabs = makeElement('nav', 'ztu-subrail__tabs');
      tabs.dataset.cat = key;
      tabs.setAttribute('aria-label', `${category.label}: розділи`);
      CATEGORY_TABS[key].forEach((path) => {
        const route = ROUTE_META[path];
        const tab = makeElement('a', 'ztu-subrail__tab', route.title);
        tab.href = entries.get(path)?.href || path;
        tab.dataset.path = path;
        tab.dataset.title = route.title;
        const badge = entries.get(path)?.badge;
        if (badge) tab.appendChild(makeElement('span', 'ztu-subrail__badge', badge));
        tabs.appendChild(tab);
      });
      tabs.hidden = true;
      subrail.appendChild(tabs);
    });

    const header = makeElement('header', 'ztu-header');
    header.id = 'ztu-shell-header';
    header.append(rail, subrail);

    const skip = document.querySelector('.ztu-skip-link');
    if (skip) skip.after(header);
    else document.body.prepend(header);

    // The sidebar is replaced, not emptied: the site's scripts and clickPath()
    // still find its links, while CSS keeps it out of sight and out of layout.
    shellRefs = { aside, siteContent, header };

    // 5. Route state (active category and tab) and the unified page heading
    const { meta: routeInfo } = syncHeaderState(currentPath);
    const info = routeInfo || {};
    const resolvedTitle = info.title || document.title?.trim() || 'Кабінет здобувача';
    if (!document.title || !document.title.trim()) {
      document.title = `${resolvedTitle} | Житомирська політехніка`;
    }
    injectPageHeader(info, { pending: true });
    applyEducationGuard();
    scrollActiveTabIntoView();
    updateThemeButtons();
  };

  const injectPageHeader = (routeInfo, { pending = false } = {}) => {
    if (!shellRefs || !routeInfo.injectHeader) return;
    const { siteContent } = shellRefs;
    if (siteContent.querySelector(':scope > .ztu-injected-head')) return;
    const visibleHeading = [...siteContent.querySelectorAll('h1, h2, h3')].find(
      (h) => !h.closest('.ztu-injected-head, .modal, .teacher-modal')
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
    siteContent.prepend(header);
  };

  // The shell is built before the page content is parsed, so the injected heading is
  // added up front (no layout jump) and dropped again if the page has its own heading.
  const dropRedundantInjectedHeader = () => {
    if (!shellRefs) return;
    const injected = shellRefs.siteContent.querySelector(':scope > .ztu-injected-head');
    if (!injected) return;
    const ownHeading = [...shellRefs.siteContent.querySelectorAll('h1, h2, h3')].find(
      (h) => !h.closest('.ztu-injected-head, .modal, .teacher-modal')
    );
    if (ownHeading) injected.remove();
    else injected.removeAttribute('data-ztu-head-pending');
  };

  // The sub-rail scrolls horizontally on narrow screens: keep the open tab visible
  const scrollActiveTabIntoView = () => {
    const tab = document.querySelector('.ztu-header .ztu-subrail__tab.is-active');
    const bar = tab?.closest('.ztu-subrail');
    if (!tab || !bar || bar.scrollWidth <= bar.clientWidth + 1) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    bar.scrollTo({ left: Math.max(0, tab.offsetLeft - 16), behavior: reduced ? 'auto' : 'smooth' });
  };

  // Called by nav.js after it swapped the page content in place (soft navigation):
  // the shell stays, so only route-dependent parts are refreshed.
  const refreshAfterSoftNavigation = () => {
    if (!shellRefs) return;
    const currentPath = normalizePath(location.pathname);
    const { meta } = syncHeaderState(currentPath);
    const routeInfo = meta || {};
    const title = routeInfo.title || document.title?.trim() || 'Кабінет здобувача';
    if (!document.title || !document.title.trim()) {
      document.title = `${title} | Житомирська політехніка`;
    }

    injectPageHeader(routeInfo);
    enhancePages();
    // A soft swap can bring a page that raises the site's overlay again
    tameLoadingOverlay();
    applyEducationGuard();
    scrollActiveTabIntoView();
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

  // QR payment button for the requisites card. It sits next to the site's own "Скопіювати
  // все", is rendered on every fee page without any precondition, and reads the fields of
  // the section only when pressed. The amount is never taken from the page: the code leaves
  // it empty and the payer enters it in the bank.
  const QUICK_PAY_FIELDS = [
    ['recipient', /^(отримувач|одержувач|найменування отримувача|отримувач коштів)/i],
    ['iban', /^(iban|рахунок|номер рахунку|розрахунковий рахунок)/i],
    ['edrpou', /^(єдрпоу|едрпоу|код єдрпоу|код за єдрпоу|іпн)/i],
    ['purpose', /^(призначення платежу|призначення)/i]
  ];
  const QUICK_PAY_QR_HEAD = ['BCD', '002', '1', 'UCT', ''];
  const ICON_QR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 19h2M14 20h1M20 14h1" stroke-linecap="round"/></svg>';
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const cleanRequisite = (raw) => (raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*(скопіювати|копіювати|copy)\s*$/i, '')
    .trim();

  // Text of a node without the copy buttons and the advisory notes around a value: the
  // site prints hints like "Вкажіть саме так..." next to the purpose, and a bank must not
  // receive them as part of the payment description.
  const valueWithoutButtons = (node) => {
    if (!node) return '';
    const clone = node.cloneNode(true);
    clone.querySelectorAll('button, svg, small, .sfee-copy, .sfee-tile__copy, [class*="hint"], [class*="note"], [class*="muted"]').forEach((el) => el.remove());
    return cleanRequisite(clone.textContent);
  };

  // Advisory sentences about how to fill the purpose, kept out of the payment description
  const PURPOSE_HINT_RE = /(вкажіть саме так|за призначенням бухгалтер|зарахує оплату|зарахування оплати|не забудьте|зверніться до бухгалтер)/i;

  // The hint is cut from its first marker to the end: it may follow the purpose in the same
  // line, so dropping whole sentences would take the student's own data with it.
  const stripPurposeHints = (text) => {
    const value = String(text || '');
    const hint = value.match(PURPOSE_HINT_RE);
    const kept = hint ? value.slice(0, hint.index) : value;
    return kept.replace(/[\s,;:.]+$/, '').trim();
  };

  // The section is read on every click, so a tab switch or a refreshed card is picked up
  const readFeeRequisites = (card) => {
    const found = {};
    card.querySelectorAll('dt').forEach((term) => {
      const label = cleanRequisite(term.textContent).replace(/:$/, '');
      const field = QUICK_PAY_FIELDS.find(([, pattern]) => pattern.test(label));
      if (!field) return;
      const value = term.nextElementSibling;
      if (value) found[field[0]] = valueWithoutButtons(value);
    });

    const purposeTile = card.querySelector('.sfee-tile--purpose');
    if (purposeTile) {
      const label = cleanRequisite(purposeTile.querySelector('.sfee-tile__label')?.textContent);
      const valueNode = purposeTile.querySelector('.sfee-tile__value');
      const body = valueNode
        ? valueWithoutButtons(valueNode)
        : valueWithoutButtons(purposeTile).replace(label, '').trim();
      found.purpose = found.purpose || body;
    }

    const cardText = cleanRequisite(card.textContent);
    // Spaces are stripped before matching: the site may print the account as UA21 3223 ...
    const flat = cardText.replace(/\s+/g, '');
    if (!found.iban) found.iban = flat.match(/UA\d{27}/)?.[0] || '';
    if (!found.edrpou) found.edrpou = flat.match(/(?:єдрпоу|едрпоу|іпн)(\d{8})/i)?.[1] || '';
    if (!found.recipient) {
      // The first fact row is the recipient unless it holds a code we already matched
      const first = card.querySelector('.sfee-facts dd');
      const guess = valueWithoutButtons(first);
      if (guess && !/^UA\d{27}$/.test(guess.replace(/\s+/g, '')) && !/^\d{8}$/.test(guess)) found.recipient = guess;
    }
    if (!found.recipient) {
      const hinted = card.querySelector('[class*="recipient"], [class*="payee"], [class*="otrimuvach"]');
      if (hinted) found.recipient = valueWithoutButtons(hinted);
    }
    if (!found.purpose) {
      const framed = card.querySelector('.sfee-tile__label');
      const value = framed?.parentElement?.querySelector('.sfee-tile__value');
      if (value && /призначення/i.test(textOf(framed))) found.purpose = valueWithoutButtons(value);
    }

    return {
      recipient: found.recipient || '',
      iban: (found.iban || '').replace(/\s+/g, ''),
      edrpou: (found.edrpou || '').match(/\d{8}/)?.[0] || '',
      purpose: stripPurposeHints(found.purpose)
    };
  };

  // Smallest element that holds both the card title and the account number
  const findFeeCard = (page) => {
    const candidates = [...page.querySelectorAll('.sfee-pay, .sfee-card, section, article, div')]
      .filter((el) => /реквізити для оплати/i.test(textOf(el)) && /UA\d{27}/.test(textOf(el).replace(/\s+/g, '')));
    return candidates.sort((a, b) => textOf(a).length - textOf(b).length)[0] || null;
  };

  // NBU payment QR (Постанова НБУ № 68): BCD, version 002, UTF-8, credit transfer UCT,
  // empty BIC, payee, IBAN, empty amount, EDRPOU and the purpose last. Bank apps read the
  // link form, https://bank.gov.ua/qr/<payload in base64url>, not the raw text.
  const nbuQrPayload = ({ recipient, iban, edrpou, purpose }) => [
    ...QUICK_PAY_QR_HEAD,
    String(recipient || '').slice(0, 70),
    iban,
    '',
    edrpou || '',
    '',
    '',
    String(purpose || '').slice(0, 140)
  ].join('\n');

  const utf8Bytes = (text) => {
    try {
      return [...new TextEncoder().encode(text)];
    } catch {
      return unescape(encodeURIComponent(text)).split('').map((char) => char.charCodeAt(0));
    }
  };

  const utf8Size = (text) => utf8Bytes(text).length;

  const base64Url = (bytes) => {
    let binary = '';
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  const nbuQrUrl = (payload) => `https://bank.gov.ua/qr/${base64Url(utf8Bytes(payload))}`;

  // Keeps the encoded link inside what the encoder can hold, trimming the purpose only
  const nbuQrLink = (parts) => {
    const limit = window.__ZTU_QR__?.capacity?.() || 520;
    let purpose = parts.purpose;
    let url = nbuQrUrl(nbuQrPayload({ ...parts, purpose }));
    while (utf8Size(url) > limit && purpose.length > 0) {
      purpose = purpose.slice(0, Math.max(0, purpose.length - 12)).trimEnd();
      url = nbuQrUrl(nbuQrPayload({ ...parts, purpose: purpose ? `${purpose}…` : '' }));
    }
    return url;
  };

  const qrSvg = (symbol) => {
    const path = [];
    for (let row = 0; row < symbol.size; row += 1) {
      for (let col = 0; col < symbol.size; col += 1) {
        if (symbol.modules[row * symbol.size + col]) path.push(`M${col} ${row}h1v1h-1z`);
      }
    }
    return `<svg class="ztu-pay-qr-code" viewBox="0 0 ${symbol.size} ${symbol.size}" width="232" height="232" role="img" aria-label="QR-код для оплати за стандартом НБУ" shape-rendering="crispEdges"><rect width="${symbol.size}" height="${symbol.size}" fill="#FFFFFF"/><path d="${path.join('')}" fill="#0F172A"/></svg>`;
  };

  const showQrDialog = ({ requisites, symbol, trigger }) => {
    const close = (restoreFocus) => {
      overlay.remove();
      document.removeEventListener('keydown', onKey, true);
      if (restoreFocus) trigger.focus();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') close(true);
    };

    const overlay = document.createElement('div');
    overlay.className = 'ztu-pay-qr-overlay';
    overlay.innerHTML = `
      <div class="ztu-pay-qr-dialog" role="dialog" aria-modal="true" aria-labelledby="ztu-pay-qr-title">
        <div class="ztu-pay-qr-dialog__head">
          <h3 class="ztu-pay-qr-dialog__title" id="ztu-pay-qr-title">Оплата через QR-код</h3>
          <button type="button" class="ztu-pay-qr-dialog__close" aria-label="Закрити">${ICON_CLOSE}</button>
        </div>
        <div class="ztu-pay-qr-dialog__body">
          ${qrSvg(symbol)}
          <p class="ztu-pay-qr-dialog__lead">Відскануйте камерою телефону або через сканер у Приват24 / Monobank — усі реквізити заповняться автоматично</p>
          <p class="ztu-pay-qr-dialog__note">Сума не вказана: введіть її в банку.</p>
          <dl class="ztu-pay-qr-dialog__facts">
            ${requisites.recipient ? `<div><dt>Отримувач</dt><dd>${requisites.recipient}</dd></div>` : ''}
            <div><dt>IBAN</dt><dd>${requisites.iban}</dd></div>
            ${requisites.edrpou ? `<div><dt>ЄДРПОУ</dt><dd>${requisites.edrpou}</dd></div>` : ''}
            ${requisites.purpose ? `<div><dt>Призначення</dt><dd>${requisites.purpose}</dd></div>` : ''}
          </dl>
        </div>
      </div>
    `;

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close(true);
    });
    overlay.querySelector('.ztu-pay-qr-dialog__close').addEventListener('click', () => close(true));
    document.addEventListener('keydown', onKey, true);
    document.body.append(overlay);
    overlay.querySelector('.ztu-pay-qr-dialog__close').focus();
  };

  // The site renders the requisites only when there is something to pay, so nothing here
  // depends on values: the button is placed next to "Скопіювати все" whenever that button
  // exists, and the section is read on click.
  const mountQuickPay = () => {
    if (document.documentElement.getAttribute('data-ztu-enabled') === 'false') return;
    const page = document.querySelector('.sfee-page');
    if (!page || page.querySelector('.ztu-pay-qr')) return;

    const copyAll = page.querySelector('.sfee-pay__copy-all')
      || [...page.querySelectorAll('button, a')].find((el) => /^скопіювати все$/i.test(textOf(el)));
    if (!copyAll) return;

    const row = document.createElement('div');
    row.className = 'ztu-pay-qr__row';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ztu-pay-qr';
    button.innerHTML = `${ICON_QR}<span>Оплатити через QR-код</span>`;
    const status = document.createElement('p');
    status.className = 'ztu-pay-qr__status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    copyAll.before(row);
    row.append(copyAll, button);
    row.after(status);

    button.addEventListener('click', () => {
      const qr = window.__ZTU_QR__;
      if (!qr) {
        status.textContent = 'QR недоступний: не завантажився генератор кодів.';
        return;
      }
      const card = findFeeCard(page);
      const requisites = card ? readFeeRequisites(card) : { recipient: '', iban: '', edrpou: '', purpose: '' };
      if (!requisites.iban) {
        status.textContent = 'Не вдалося прочитати реквізити з картки. Скористайтеся кнопкою «Скопіювати все».';
        console.warn('[ZTU] quick pay: no IBAN in the requisites card', card);
        return;
      }
      const symbol = qr.encode(nbuQrLink(requisites));
      if (!symbol) {
        status.textContent = 'Не вдалося згенерувати QR для цих реквізитів.';
        return;
      }
      status.textContent = '';
      showQrDialog({ requisites, symbol, trigger: button });
    });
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
    mountQuickPay();
    // A tab switch or an AJAX refresh can bring the requisites card later; the sweep is
    // throttled because the page mutates on every history or summary update.
    let quickPayAttemptAt = 0;
    const obs = new MutationObserver(() => requestAnimationFrame(() => {
      classifyFee();
      const now = Date.now();
      if (now - quickPayAttemptAt < 1000) return;
      quickPayAttemptAt = now;
      mountQuickPay();
    }));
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

  // Semester picker. The site keeps its semester list inside a modal that covers the
  // grades and groups nothing, so the button and the dialog are replaced by a local
  // filter. The site's own items stay in the document, hidden, and keep their handlers:
  // the new list mirrors them and replays the click, so the site still makes the request.
  const ACADEMIC_YEAR_RE = /(\d{4})\s*[\/\-]\s*(\d{4})/;
  const SEMESTER_TERM_BEFORE_RE = /(\d{1,2})\s*-?\s*й?\s*семестр/i;
  const SEMESTER_TERM_AFTER_RE = /семестр\s*(\d{1,2})/i;
  const ICON_SEMESTER = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  const ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  const parseSemester = (raw) => {
    const text = (raw || '').replace(/\s+/g, ' ').trim();
    const year = text.match(ACADEMIC_YEAR_RE);
    const term = text.match(SEMESTER_TERM_BEFORE_RE) || text.match(SEMESTER_TERM_AFTER_RE);
    if (!year || !term) return null;
    return {
      label: `${Number(term[1])} семестр ${year[1]}/${year[2]}`,
      term: Number(term[1]),
      year: `${year[1]}/${year[2]}`
    };
  };

  // Innermost node per semester: a wrapper that matches the selector too is dropped so
  // one semester cannot appear twice. Unknown markup yields fewer than two items and the
  // caller keeps the site's own picker, which is better than an empty filter.
  const siteSemesterItems = () => {
    let nodes = [...document.querySelectorAll('.modal-semester')];
    if (!nodes.length) {
      nodes = [...document.querySelectorAll('.modal [class*="semester"], .semester-list [class*="semester"]')];
    }
    const leaves = nodes.filter((node) => !nodes.some((other) => other !== node && node.contains(other)));
    const items = [];
    leaves.forEach((node) => {
      const parsed = parseSemester(textOf(node));
      if (!parsed) return;
      const active = node.classList.contains('active');
      const known = items.find((item) => item.label === parsed.label);
      if (!known) items.push({ ...parsed, node, active });
      else if (active) Object.assign(known, { node, active });
    });
    return items;
  };

  // The oldest academic year in the student's own list is the first course, so no
  // admission year is hardcoded: masters, shortened programmes and older intakes fit.
  // Courses read newest first, and inside a course the second semester sits above the first.
  const groupSemestersByCourse = (items) => {
    const indexed = items.map((item, index) => ({ ...item, index }));
    return [...new Set(indexed.map((item) => item.year))]
      .sort()
      .map((year, index) => ({
        year,
        course: index + 1,
        items: indexed.filter((item) => item.year === year).sort((a, b) => b.term - a.term)
      }))
      .reverse();
  };

  // Source nodes of the filter on screen: a page that swaps its own list (soft
  // navigation, semester request) leaves stale mirrors, which are rebuilt instead.
  const semesterFilterSource = new WeakMap();

  const buildSemesterFilter = () => {
    // The host markup is only restyled while the shell is applied: with the redesign
    // switched off, the site's own picker must stay untouched and alone on the page.
    if (document.documentElement.getAttribute('data-ztu-enabled') === 'false') return;
    const items = siteSemesterItems();
    if (items.length < 2) return;

    const siteButton = document.querySelector('.semester-button');
    const head = document.querySelector('.ztu-injected-head');
    const host = head || document.querySelector('.session-block');
    if (!host) return;

    const existing = host.querySelector('.ztu-semester-filter');
    const key = items.map((item) => item.label).join('|');
    const known = existing && semesterFilterSource.get(existing);
    if (known && known.key === key && known.nodes.every((node, index) => node === items[index].node && node.isConnected)) return;
    if (existing) existing.remove();

    const siteLabel = parseSemester(textOf(siteButton));
    const selected = items.find((item) => item.active)
      || items.find((item) => siteLabel && item.label === siteLabel.label)
      || items[0];
    const groups = groupSemestersByCourse(items);
    const courseOf = (item) => groups.find((group) => group.year === item.year)?.course || 1;

    const filter = document.createElement('div');
    filter.className = 'ztu-semester-filter';
    filter.innerHTML = `
      <button type="button" class="ztu-semester-filter__trigger" aria-haspopup="listbox" aria-controls="ztu-semester-menu" aria-expanded="false">
        <span class="ztu-semester-filter__icon">${ICON_SEMESTER}</span>
        <span class="ztu-semester-filter__text">
          <span class="ztu-semester-filter__cap">Навчальний період</span>
          <span class="ztu-semester-filter__value"></span>
        </span>
        <span class="ztu-semester-filter__chevron">${ICON_CHEVRON}</span>
      </button>
      <div class="ztu-semester-filter__menu" id="ztu-semester-menu" role="listbox" aria-label="Семестр" hidden></div>
    `;

    const trigger = filter.querySelector('.ztu-semester-filter__trigger');
    const menu = filter.querySelector('.ztu-semester-filter__menu');
    const value = filter.querySelector('.ztu-semester-filter__value');
    const setValue = (item) => {
      const text = `${item.label} • ${courseOf(item)} курс`;
      value.textContent = text;
      trigger.title = text;
    };
    setValue(selected);

    let current = selected.label;
    const markSelected = () => {
      menu.querySelectorAll('.ztu-semester-filter__opt').forEach((option) => {
        option.setAttribute('aria-selected', String(option.dataset.label === current));
      });
    };

    let rendered = 0;
    groups.forEach((group) => {
      const block = document.createElement('div');
      block.className = 'ztu-semester-filter__group';
      const title = document.createElement('div');
      title.className = 'ztu-semester-filter__group-title';
      title.textContent = `${group.course} курс (${group.year})`;
      block.append(title);
      group.items.forEach((item) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'ztu-semester-filter__opt';
        option.setAttribute('role', 'option');
        option.dataset.label = item.label;
        const name = document.createElement('span');
        name.className = 'ztu-semester-filter__name';
        name.textContent = item.label;
        option.append(name);
        // The freshest semester of the list is the one being taught now
        if (!rendered++) {
          const badge = document.createElement('span');
          badge.className = 'ztu-semester-filter__badge';
          badge.textContent = 'Поточний';
          option.append(badge);
        }
        const check = document.createElement('span');
        check.className = 'ztu-semester-filter__check';
        check.innerHTML = ICON_CHECK;
        option.append(check);
        block.append(option);
      });
      menu.append(block);
    });
    markSelected();

    const onOutsideClick = (event) => {
      if (!filter.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      close();
      trigger.focus();
    };
    const close = () => {
      if (menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', onOutsideClick, true);
      document.removeEventListener('keydown', onKeyDown);
    };
    const open = ({ focusItem = false } = {}) => {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('click', onOutsideClick, true);
      document.addEventListener('keydown', onKeyDown);
      // A keyboard user lands straight on the current semester; a mouse user keeps the
      // pointer where it is and gets no focus ring across the list.
      if (focusItem) menu.querySelector('[aria-selected="true"]')?.focus();
    };

    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      if (menu.hidden) open({ focusItem: event.detail === 0 });
      else close();
    });

    menu.addEventListener('click', (event) => {
      const option = event.target.closest('.ztu-semester-filter__opt');
      const item = option && items.find((entry) => entry.label === option.dataset.label);
      if (!item) return;
      current = item.label;
      markSelected();
      setValue(item);
      close();
      trigger.focus();
      // The site owns the request and the grade list: replay the click on its own item
      item.node.click();
    });

    if (head && host === head) head.classList.add('ztu-injected-head--with-action');
    if (host === head) host.append(filter);
    else host.prepend(filter);

    if (siteButton) siteButton.setAttribute('data-ztu-replaced', '');
    items[0].node.closest('.modal')?.setAttribute('data-ztu-replaced', '');
    semesterFilterSource.set(filter, { key, nodes: items.map((item) => item.node) });
  };

  const enhanceSessionPage = () => {
    const container = document.getElementById('pointsContainer');
    if (!container) return;

    buildSemesterFilter();
    // The site can render its semester list with the modal markup later in the page
    // lifecycle. Build the filter as soon as two semesters are known, then stop. One
    // watcher at a time: a soft navigation re-enters here with the same page.
    const watchRoot = document.documentElement;
    if (siteSemesterItems().length < 2 && watchRoot.dataset.ztuSemesterWatch !== 'true') {
      watchRoot.dataset.ztuSemesterWatch = 'true';
      let watching = true;
      const watcher = new MutationObserver(() => {
        if (!watching || siteSemesterItems().length < 2) return;
        watching = false;
        watcher.disconnect();
        watchRoot.removeAttribute('data-ztu-semester-watch');
        buildSemesterFilter();
      });
      watcher.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => {
        watching = false;
        watcher.disconnect();
        watchRoot.removeAttribute('data-ztu-semester-watch');
      }, 10000);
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
    const actions = document.querySelector('.ztu-rail__utils');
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
    document.querySelectorAll('.user-card .student-image').forEach((img) => {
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

  // First entry into the cabinet: the site lands the session on the grades page,
  // while the schedule is what a student opens first. Redirect once per tab, and
  // only when the visit came from the site's own entry point (a typed address, a
  // new tab, or the login redirect), so links and bookmarks are never rewritten.
  const LANDING_KEY = 'ztu_landing_redirected';
  const redirectEntryToSchedule = () => {
    const landingPaths = ['/student/session', '/'];
    if (document.prerendering) return; // a prerender must not navigate
    if (!landingPaths.includes(normalizePath(location.pathname))) return;
    if (location.search && normalizePath(location.pathname) !== '/') return; // deep link
    if (document.documentElement.getAttribute('data-ztu-enabled') === 'false') return;
    try {
      if (sessionStorage.getItem(LANDING_KEY)) return;
      sessionStorage.setItem(LANDING_KEY, '1');
    } catch {
      return;
    }
    const ref = document.referrer;
    if (ref) {
      try {
        const from = new URL(ref);
        const fromPath = from.pathname.replace(/\/+$/, '') || '/';
        if (from.origin !== location.origin || !['/', '/login', '/site/login'].includes(fromPath)) return;
      } catch {
        return;
      }
    }
    location.replace('/student/schedule');
    return true;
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

  if (redirectEntryToSchedule()) return;

  if (document.readyState === 'loading') {
    if (shellParsed()) {
      buildShell();
    } else {
      const shellWatcher = new MutationObserver(() => {
        if (!shellParsed()) return;
        shellWatcher.disconnect();
        buildShell();
      });
      shellWatcher.observe(document.documentElement || document, { childList: true, subtree: true });
      document.addEventListener('DOMContentLoaded', () => shellWatcher.disconnect(), { once: true });
    }
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
