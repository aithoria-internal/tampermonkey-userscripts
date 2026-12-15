// ==UserScript==
// @name         Taxmaro: Dark Mode
// @name:de      Taxmaro: Dunkler Modus
// @namespace    https://aithoria.de/
// @version      1.0.0
// @description  Dark mode for the Taxmaro web app. Follows the system setting by default; switch Auto/On/Off via the Tampermonkey menu or Alt+Shift+D. Images, documents and PDF previews keep their original colors.
// @description:de Dunkler Modus für die Taxmaro-Web-App. Folgt standardmäßig der Systemeinstellung; Auto/An/Aus über das Tampermonkey-Menü oder Alt+Umschalt+D. Bilder, Dokumente und PDF-Vorschauen behalten ihre Originalfarben.
// @homepageURL  https://github.com/aithoria-internal/tampermonkey-userscripts
// @updateURL    https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/taxmaro-dark-mode.user.js
// @downloadURL  https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/taxmaro-dark-mode.user.js
// @match        https://*.taxmaro.com/*
// @match        https://*.taxmaro.de/*
// @exclude      https://www.taxmaro.com/*
// @exclude      https://www.taxmaro.de/*
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// ==/UserScript==

(() => {
  'use strict';

  // Taxmaro hat kein eigenes dunkles Farbschema. Deshalb wird die ganze Seite
  // invertiert und um 180° im Farbton gedreht (Farben bleiben so ungefähr erhalten).
  // Medien werden ein zweites Mal invertiert und erscheinen dadurch im Original.
  // Das Script liest und sendet keine Seiteninhalte, es setzt nur CSS.
  const STYLE_ID = 'aith-taxmaro-dark';
  const KEY = 'mode'; // 'auto' | 'on' | 'off'
  const MODES = ['auto', 'on', 'off'];

  const de = (navigator.language || '').toLowerCase().startsWith('de');
  const LABEL = de
    ? { auto: 'Auto (wie System)', on: 'An', off: 'Aus', menu: 'Dunkler Modus' }
    : { auto: 'Auto (follow system)', on: 'On', off: 'Off', menu: 'Dark mode' };

  const CSS = `
    html {
      filter: invert(0.92) hue-rotate(180deg) !important;
      background: #fff !important;
    }
    img, picture, video, canvas, iframe, embed, object,
    [style*="background-image"] {
      filter: invert(1) hue-rotate(180deg) !important;
    }
    /* Bilder in bereits zurückgedrehten Containern nicht doppelt drehen */
    [style*="background-image"] img,
    picture img {
      filter: none !important;
    }
  `;

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = GM_getValue(KEY, 'auto');
  if (!MODES.includes(mode)) mode = 'auto';

  function apply() {
    const dark = mode === 'on' || (mode === 'auto' && systemDark.matches);
    let style = document.getElementById(STYLE_ID);
    if (dark && !style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      // Bei document-start gibt es oft noch kein <head>
      (document.head || document.documentElement).appendChild(style);
    } else if (!dark && style) {
      style.remove();
    }
  }

  function setMode(next) {
    mode = next;
    GM_setValue(KEY, mode);
    apply();
  }

  apply();
  systemDark.addEventListener('change', apply);

  // Single-Page-Apps ersetzen beim Laden Teile von <head>; Style bei Bedarf wieder einhängen
  new MutationObserver(() => {
    if (!document.getElementById(STYLE_ID)) apply();
  }).observe(document.documentElement, { childList: true, subtree: true });

  for (const m of MODES) {
    GM_registerMenuCommand(`${LABEL.menu}: ${LABEL[m]}`, () => setMode(m));
  }

  // Alt+Umschalt+D schaltet Auto → An → Aus → Auto
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
      e.preventDefault();
      setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
    }
  });
})();
