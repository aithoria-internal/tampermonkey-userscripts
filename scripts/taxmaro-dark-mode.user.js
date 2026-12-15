// ==UserScript==
// @name         Taxmaro: Dark Mode
// @name:de      Taxmaro: Dunkler Modus
// @namespace    https://aithoria.de/
// @version      1.1.0
// @description  Dark mode for the Taxmaro web app. Follows the system setting by default; switch Auto/On/Off via the Tampermonkey menu or Alt+Shift+D. Images, documents and PDF previews keep their original colors.
// @description:de Dunkler Modus für die Taxmaro-Web-App. Folgt standardmäßig der Systemeinstellung; Auto/An/Aus über das Tampermonkey-Menü oder Alt+Umschalt+D. Bilder, Dokumente und PDF-Vorschauen behalten ihre Originalfarben.
// @homepageURL  https://github.com/aithoria-internal/tampermonkey-userscripts
// @updateURL    https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/taxmaro-dark-mode.user.js
// @downloadURL  https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/taxmaro-dark-mode.user.js
// @match        https://*.taxmaro.com/*
// @exclude      https://www.taxmaro.com/*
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
  //
  // Flächen, die in Taxmaro schon dunkel sind (Seitenleiste, Buttons, Timer-Widget),
  // würden durch das Invertieren hell. Sie bekommen die Klasse KEEP und werden
  // zurückgedreht, sehen also aus wie im Original.
  //
  // Das Script liest und sendet keine Seiteninhalte, es prüft nur Hintergrundfarben.
  const STYLE_ID = 'aith-taxmaro-dark';
  const KEEP = 'aith-tx-keep';
  const KEY = 'mode'; // 'auto' | 'on' | 'off'
  const MODES = ['auto', 'on', 'off'];

  const de = (navigator.language || '').toLowerCase().startsWith('de');
  const LABEL = de
    ? { auto: 'Auto (wie System)', on: 'An', off: 'Aus', menu: 'Dunkler Modus' }
    : { auto: 'Auto (follow system)', on: 'On', off: 'Off', menu: 'Dark mode' };

  const MEDIA = 'img, picture, video, canvas, iframe, embed, object, [style*="background-image"]';

  const CSS = `
    html {
      filter: invert(0.9) hue-rotate(180deg) !important;
      background: #fff !important;
    }
    ${MEDIA.split(', ').join(',\n    ')},
    .${KEEP} {
      filter: invert(1) hue-rotate(180deg) !important;
    }
    /* Innerhalb bereits zurückgedrehter Bereiche nicht noch einmal drehen */
    .${KEEP} :is(${MEDIA}, .${KEEP}),
    [style*="background-image"] img,
    picture img {
      filter: none !important;
    }
  `;

  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = GM_getValue(KEY, 'auto');
  if (!MODES.includes(mode)) mode = 'auto';

  const isDark = () => mode === 'on' || (mode === 'auto' && systemDark.matches);

  // --- Ursprünglich dunkle Flächen finden ---------------------------------

  // getComputedStyle liefert die Originalfarben, der Filter ändert sie nicht.
  function isOriginallyDark(el) {
    const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (!m) return false;
    const [r, g, b, a = 1] = m.map(Number);
    if (a < 0.5) return false;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum < 0.3;
  }

  function mark(root) {
    if (!(root instanceof Element)) return;
    const els = [root, ...root.querySelectorAll('*')];
    for (const el of els) {
      if (el === document.documentElement || el === document.body) continue;
      if (el.matches(MEDIA) || el.closest(`.${KEEP}`)) continue;
      if (el.offsetWidth * el.offsetHeight < 200) continue; // Punkte, Linien, Badges
      if (isOriginallyDark(el)) el.classList.add(KEEP);
    }
  }

  // Neue Knoten gesammelt einmal pro Frame prüfen
  const pending = new Set();
  let scheduled = false;
  function queue(node) {
    pending.add(node);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const nodes = [...pending];
      pending.clear();
      if (!isDark()) return;
      for (const n of nodes) if (n.isConnected) mark(n);
    });
  }

  // --- Ein- und Ausschalten ------------------------------------------------

  function apply() {
    const dark = isDark();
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
    if (dark && document.body) queue(document.body);
  }

  function setMode(next) {
    mode = next;
    GM_setValue(KEY, mode);
    apply();
  }

  function start() {
    apply();
    systemDark.addEventListener('change', apply);
    document.addEventListener('DOMContentLoaded', apply);

    // Taxmaro ist eine Single-Page-App: neue Inhalte prüfen und den Style
    // wieder einhängen, falls <head> ersetzt wurde
    new MutationObserver((records) => {
      if (isDark() && !document.getElementById(STYLE_ID)) apply();
      if (!isDark()) return;
      for (const r of records) for (const n of r.addedNodes) queue(n);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // Bei document-start fehlt manchmal sogar <html> noch
  if (document.documentElement) {
    start();
  } else {
    new MutationObserver((_, obs) => {
      if (!document.documentElement) return;
      obs.disconnect();
      start();
    }).observe(document, { childList: true });
  }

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
