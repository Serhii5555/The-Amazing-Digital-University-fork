#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'extension');
const DIST = path.join(ROOT, 'dist');

const baseManifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
const VERSION = baseManifest.version || '1.0.0';

// Minimal zero-dependency ZIP writer (supports DEFLATE compression, valid for .zip and .xpi)
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const createZip = (dirPath, outFile) => {
  const entries = [];
  const walk = (cur, rel = '') => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(cur, entry.name);
      const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, nextRel);
      else entries.push({ name: nextRel, data: fs.readFileSync(full) });
    }
  };
  walk(dirPath);

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of entries) {
    const nameBuf = Buffer.from(item.name, 'utf8');
    const raw = item.data;
    const deflated = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(raw);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outFile, Buffer.concat([...localParts, centralDir, eocd]));
};

const copyExtensionTree = (destDir, manifestMutator) => {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.cpSync(SRC, destDir, { recursive: true });
  const manifest = structuredClone(baseManifest);
  manifestMutator(manifest);
  fs.writeFileSync(path.join(destDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
};

fs.mkdirSync(DIST, { recursive: true });

// 1. Chromium (Chrome, Helium, Edge, Brave, Opera, Vivaldi, Arc)
const chromiumDir = path.join(DIST, 'chromium');
copyExtensionTree(chromiumDir, (m) => {
  delete m.browser_specific_settings;
  m.background = { service_worker: 'scripts/background.js' };
});
const chromiumZip = path.join(DIST, `ztu-cabinet-chromium-v${VERSION}.zip`);
createZip(chromiumDir, chromiumZip);

// 2. Firefox (Firefox Desktop, Zen, Floorp, LibreWolf, Waterfox, Firefox Android)
const FIREFOX_ID = 'ztu-cabinet-ui@mallar2d.dev';
const REPO_SLUG = 'mallardask-ops/The-Amazing-Digital-University';
const firefoxDir = path.join(DIST, 'firefox');
copyExtensionTree(firefoxDir, (m) => {
  m.background = { scripts: ['scripts/background.js'] };
  m.browser_specific_settings = {
    gecko: {
      id: FIREFOX_ID,
      strict_min_version: '109.0',
      update_url: `https://raw.githubusercontent.com/${REPO_SLUG}/main/updates.json`,
      data_collection_permissions: { required: ['none'] }
    },
    gecko_android: {
      strict_min_version: '120.0'
    }
  };
});
const firefoxXpi = path.join(DIST, `ztu-cabinet-firefox-v${VERSION}.xpi`);
createZip(firefoxDir, firefoxXpi);

// Update self-hosted Firefox updates.json manifest at repository root
const updatesManifest = {
  addons: {
    [FIREFOX_ID]: {
      updates: [
        {
          version: VERSION,
          // Firefox ships through AMO now: the self-hosted channel hands users the
          // listed AMO build, which has no update_url, so AMO updates them from then on.
          update_link: 'https://addons.mozilla.org/firefox/downloads/latest/the-amazing-digital-university/latest.xpi'
        }
      ]
    }
  }
};
fs.writeFileSync(path.join(ROOT, 'updates.json'), JSON.stringify(updatesManifest, null, 2) + '\n', 'utf8');

// Store packages (Chrome Web Store, Firefox AMO listed): no GitHub update check,
// no self-hosted update_url; the store delivers updates.
const STORE_DIR = path.join(DIST, 'store');
fs.mkdirSync(STORE_DIR, { recursive: true });
const markStoreBuild = (dir) => {
  const bg = path.join(dir, 'scripts', 'background.js');
  const src = fs.readFileSync(bg, 'utf8');
  if (!src.includes('const STORE_BUILD = false;')) throw new Error('STORE_BUILD flag not found in background.js');
  fs.writeFileSync(bg, src.replace('const STORE_BUILD = false;', 'const STORE_BUILD = true;'), 'utf8');
};

const chromeStoreDir = path.join(DIST, 'chrome-store');
copyExtensionTree(chromeStoreDir, (m) => {
  delete m.browser_specific_settings;
  m.background = { service_worker: 'scripts/background.js' };
});
markStoreBuild(chromeStoreDir);
const chromeStoreZip = path.join(STORE_DIR, `the-amazing-digital-university-chrome-store-v${VERSION}.zip`);
createZip(chromeStoreDir, chromeStoreZip);

const amoDir = path.join(DIST, 'firefox-amo');
copyExtensionTree(amoDir, (m) => {
  m.background = { scripts: ['scripts/background.js'] };
  m.browser_specific_settings = {
    gecko: {
      id: FIREFOX_ID,
      strict_min_version: '109.0',
      data_collection_permissions: { required: ['none'] }
    },
    gecko_android: {
      strict_min_version: '120.0'
    }
  };
});
markStoreBuild(amoDir);
const amoZip = path.join(STORE_DIR, `the-amazing-digital-university-firefox-amo-v${VERSION}.zip`);
createZip(amoDir, amoZip);

// 3. Safari Web Extension source (for Xcode safari-web-extension-converter on macOS/iOS)
const safariDir = path.join(DIST, 'safari');
copyExtensionTree(safariDir, (m) => {
  delete m.browser_specific_settings;
  m.background = { scripts: ['scripts/background.js'], persistent: false };
});
const safariZip = path.join(DIST, `ztu-cabinet-safari-v${VERSION}.zip`);
createZip(safariDir, safariZip);

// 4. Universal Userscript (.user.js) for Safari (Userscripts / Stay), Tampermonkey, Violentmonkey, Orion
const cssBundle = ['tokens.css', 'shell.css', 'pages.css']
  .map((f) => fs.readFileSync(path.join(SRC, 'styles', f), 'utf8'))
  .join('\n\n');
const themeBootJs = fs.readFileSync(path.join(SRC, 'scripts', 'theme-boot.js'), 'utf8');
const fontsJs = fs.readFileSync(path.join(SRC, 'scripts', 'fonts.js'), 'utf8');
// Userscripts cannot ship files: embed the Montserrat subsets Ukrainian UI text needs
// (latin-ext is left out for size; those rare glyphs use the metric-matched fallback)
const fontUrls = Object.fromEntries(['cyrillic', 'cyrillic-ext', 'latin'].map((subset) => [
  subset,
  'data:font/woff2;base64,' + fs.readFileSync(path.join(SRC, 'fonts', `montserrat-${subset}.woff2`)).toString('base64')
]));
const iconsJs = fs.readFileSync(path.join(SRC, 'scripts', 'icons.js'), 'utf8');
const qrJs = fs.readFileSync(path.join(SRC, 'scripts', 'qr.js'), 'utf8');
const enhanceJs = fs.readFileSync(path.join(SRC, 'scripts', 'enhance.js'), 'utf8');
const navJs = fs.readFileSync(path.join(SRC, 'scripts', 'nav.js'), 'utf8');

const userscript = `// ==UserScript==
// @name         The Amazing Digital University
// @namespace    https://t.me/mallar2d
// @version      ${VERSION}
// @description  Неофіційний охайний і швидкий інтерфейс кабінету здобувача Житомирської політехніки (cabinet.ztu.edu.ua). Автор: Шевчук Едуард Леонідович (@mallar2d). Не збирає і не відправляє жодних даних.
// @author       Шевчук Едуард Леонідович (@mallar2d)
// @match        https://cabinet.ztu.edu.ua/*
// @match        https://newcabinet.ztu.edu.ua/*
// @updateURL    https://github.com/${REPO_SLUG}/releases/latest/download/ztu-cabinet.user.js
// @downloadURL  https://github.com/${REPO_SLUG}/releases/latest/download/ztu-cabinet.user.js
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  window.__ZTU_VERSION__ = ${JSON.stringify(VERSION)};
  const ZTU_CSS = ${JSON.stringify(cssBundle)};

  const injectStyles = () => {
    if (document.getElementById('ztu-userscript-styles')) return;
    const style = document.createElement('style');
    style.id = 'ztu-userscript-styles';
    style.textContent = ZTU_CSS;
    (document.head || document.documentElement).appendChild(style);
  };

  injectStyles();

  window.__ZTU_FONT_URLS__ = ${JSON.stringify(fontUrls)};
${fontsJs}

${themeBootJs}

${iconsJs}
${qrJs}
${enhanceJs}

  const runEnd = () => {
    injectStyles();
${navJs}
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runEnd, { once: true });
  } else {
    runEnd();
  }
})();
`;

const userscriptPath = path.join(DIST, `ztu-cabinet-v${VERSION}.user.js`);
const userscriptLatestPath = path.join(DIST, 'ztu-cabinet.user.js');
fs.writeFileSync(userscriptPath, userscript, 'utf8');
fs.writeFileSync(userscriptLatestPath, userscript, 'utf8');

// Firefox is distributed through AMO; the unsigned XPI stays in dist/ for local testing only
const artifacts = [chromiumZip, safariZip, userscriptPath, userscriptLatestPath];
const checksumLines = artifacts.map((p) => {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  return `${hash}  ${path.basename(p)}`;
});
const checksumsPath = path.join(DIST, 'SHA256SUMS.txt');
fs.writeFileSync(checksumsPath, checksumLines.join('\n') + '\n', 'utf8');

const report = [...artifacts, checksumsPath].map((p) => {
  const kb = (fs.statSync(p).size / 1024).toFixed(1);
  return `  - ${path.relative(ROOT, p)} (${kb} KB)`;
});

console.log(`Built all browser packages for v${VERSION}:\n${report.join('\n')}`);
