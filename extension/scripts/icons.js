(() => {
  const wrap = (paths, size = 18) =>
    `<svg class="ztu-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${paths}</svg>`;

  // Brand mark of the extension (icons/icon.svg): graduation cap over a shield,
  // on the same gradient plate the store icon uses. The gradient id is prefixed
  // so it cannot collide with one the cabinet page defines.
  const ZTU_CREST = `<svg class="ztu-crest-svg" width="36" height="36" viewBox="0 0 128 128" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="ztu-crest-bg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#2A58B0"/>
        <stop offset="1" stop-color="#132A5C"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" rx="28" fill="url(#ztu-crest-bg)"/>
    <path d="M34 60L64 74L94 60V84C94 84 82 95 64 95C46 95 34 84 34 84Z" fill="#9DB8EA"/>
    <path d="M16 50L64 72L112 50V55L64 77L16 55Z" fill="#C9D7F0"/>
    <path d="M64 28L112 50L64 72L16 50Z" fill="#FFFFFF"/>
    <path d="M64 50L101 59V82" stroke="#EE781C" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="64" cy="50" r="5" fill="#EE781C"/>
    <rect x="94" y="82" width="14" height="14" rx="2.5" fill="#EE781C"/>
  </svg>`;

  const ROUTE_ICONS = {
    '/student/schedule': wrap('<rect x="3" y="4" width="18" height="17"/><path d="M8 2v4M16 2v4M3 9h18M8 14h3M13 14h3M8 18h3"/>'),
    '/student/session': wrap('<path d="M4 19h16M7 15v-4M12 15V7M17 15v-6"/>'),
    '/student/session-schedule': wrap('<rect x="3" y="4" width="18" height="17"/><path d="M8 2v4M16 2v4M3 9h18"/><circle cx="15" cy="15" r="3"/><path d="M15 13.5V15l1 1"/>'),
    '/student/individual-plan': wrap('<path d="M4 5h16M4 10h16M4 15h10M4 20h10M17 15l2 2 3-4"/>'),
    '/student/elective-choice': wrap('<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>'),
    '/student/qualification-work': wrap('<path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11.5V17c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5"/><path d="M22 9v6"/>'),
    '/student/poll': wrap('<path d="M4 4h16v12H9l-5 4V4z"/><path d="M8 9h8M8 12.5h5"/>'),
    '/student/fee': wrap('<rect x="2" y="5" width="20" height="14"/><path d="M2 10h20M16 14h2"/>'),
    '/student/financial-documents': wrap('<path d="M3 10h18M5 10v8M10 10v8M14 10v8M19 10v8M2 18h20M12 3l9 5H3l9-5z"/>'),
    '/student/contract': wrap('<path d="M6 2h9l5 5v15H6V2z"/><path d="M14 2v6h6M9 12h6M9 16h4"/>'),
    '/student/acknowledgement': wrap('<path d="M4 4h16v16H4V4z"/><path d="M8 12l3 3 5-6"/>'),
    '/student/bypass-sheet': wrap('<path d="M9 6h11M9 12h11M9 18h11M4 6l1.5 1.5L7.5 5M4 12l1.5 1.5L7.5 11M4 18h2"/>'),
    '/student/student/personal-info': wrap('<rect x="3" y="4" width="18" height="16"/><circle cx="9" cy="10" r="2.2"/><path d="M6 16c.6-1.8 2-2.6 3-2.6s2.4.8 3 2.6M14 9h4M14 13h4"/>'),
    '/student/name-transliteration': wrap('<path d="M3 6h10M8 4v2M4 15c2.5-1.5 4.5-4.5 5.5-9M5.5 9c1 2.2 2.4 4.2 4.5 5.5"/><path d="M13 19l4-10 4 10M14.5 16h5"/>'),
    '/student/settings': wrap('<rect x="3" y="4" width="18" height="16"/><circle cx="12" cy="10" r="2.5"/><path d="M7.5 17.5c1-2.2 2.6-3.3 4.5-3.3s3.5 1.1 4.5 3.3"/>'),
    '/site/change-password': wrap('<rect x="4" y="10" width="16" height="11"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/>')
  };

  const UI_ICONS = {
    search: wrap('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 16),
    calendar: wrap('<rect x="3" y="4" width="18" height="17"/><path d="M8 2v4M16 2v4M3 9h18"/>', 20),
    grades: wrap('<path d="M4 19h16M7 15v-4M12 15V7M17 15v-6"/>', 20),
    card: wrap('<rect x="2" y="5" width="20" height="14"/><path d="M2 10h20M15 14h3"/>', 20),
    user: wrap('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1-3.8 4-5.8 7.5-5.8s6.5 2 7.5 5.8"/>', 20),
    grid: wrap('<rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="4" width="6.5" height="6.5"/><rect x="4" y="13.5" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/>', 20),
    chevron: wrap('<path d="M6 9l6 6 6-6"/>', 14),
    sun: wrap('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 17),
    moon: wrap('<path d="M20 14.5A8 8 0 0 1 9.5 4 7 7 0 1 0 20 14.5z"/>', 17),
    menu: wrap('<path d="M3 6h18M3 12h18M3 18h18"/>', 18),
    close: wrap('<path d="M5 5l14 14M19 5L5 19"/>', 18),
    collapse: wrap('<path d="M15 4v16M9 8l-4 4 4 4"/>', 17),
    expand: wrap('<path d="M9 4v16M15 8l4 4-4 4"/>', 17),
    logout: wrap('<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>', 17),
    group: wrap('<circle cx="9" cy="8" r="3"/><path d="M3 19c.6-3 2.8-4.5 6-4.5s5.4 1.5 6 4.5"/><circle cx="17" cy="9" r="2.2"/><path d="M17 14.5c2 0 3.6 1 4 3.5"/>', 16),
    eye: wrap('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 14),
    eyeOff: wrap('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>', 14),
    arrowLeft: wrap('<path d="M19 12H5M11 6l-6 6 6 6"/>', 16),
    fallback: wrap('<rect x="4" y="4" width="16" height="16"/><path d="M9 12h6"/>', 18)
  };

  window.__ZTU_ICONS__ = {
    crest: ZTU_CREST,
    ui: UI_ICONS,
    forRoute(href) {
      if (!href) return UI_ICONS.fallback;
      const clean = href.split('?')[0].replace(/\/+$/, '');
      return ROUTE_ICONS[clean] || UI_ICONS.fallback;
    }
  };
})();
