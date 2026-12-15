// ==UserScript==
// @name         HubSpot: Dark mode
// @name:de      HubSpot: Dark Mode
// @namespace    https://aithoria.de/
// @version      1.1.0
// @description  Dark mode for the HubSpot app until HubSpot ships its own. Toggle with Alt+Shift+D or via the Tampermonkey menu.
// @description:de Dunkles Design für die HubSpot-App, bis HubSpot ein eigenes liefert. Umschalten mit Alt+Umschalt+D oder über das Tampermonkey-Menü.
// @homepageURL  https://github.com/aithoria-internal/tampermonkey-userscripts
// @updateURL    https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/hubspot-dark-mode.user.js
// @downloadURL  https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/hubspot-dark-mode.user.js
// @include      /^https:\/\/app(-[a-z0-9]+)?\.hubspot\.com\/.*$/
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const STYLE_ID = 'aith-hubspot-dark';
  const KEY = 'enabled';
  const INVERT = 0.93; // Weiß wird zu #121212, Schwarz zu #ededed

  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  const DE = String(langs[0]).toLowerCase().startsWith('de');
  const T = DE
    ? { toggle: 'Dark Mode ein/aus (Alt+Umschalt+D)' }
    : { toggle: 'Toggle dark mode (Alt+Shift+D)' };

  // Grundprinzip: ganze Seite invertieren und den Farbton zurückdrehen, damit HubSpot-Orange
  // orange bleibt. Bilder, Videos, Diagramme und eingebettete Vorschauen werden zurückinvertiert.
  //
  // Bereiche, die HubSpot selbst schon dunkel zeichnet (Seitenleiste, Kopfleiste, Rahmen),
  // würden dabei hell. Die erkennt shell() unten und markiert sie:
  //   data-aith-keep  -> Bereich wird zurückinvertiert und behält seine dunklen Originalfarben
  //   data-aith-shell -> dunkler Rahmen um helle Inhalte; nur sein Hintergrund wird so gesetzt,
  //                      dass er nach dem Invertieren dunkel erscheint
  // Grauwert, der nach invert(INVERT) als #191919 erscheint
  const SHELL = Math.round((25 - INVERT * 255) / (1 - 2 * INVERT));
  const MEDIA = 'img, picture, video, canvas, iframe, embed, object, svg image, [style*="background-image"]';
  const scoped = (prefix) => MEDIA.split(',').map((s) => `${prefix} ${s.trim()}`).join(', ');
  const CSS = `
    html {
      background: #fff !important;
      filter: invert(${INVERT}) hue-rotate(180deg) !important;
    }
    ${MEDIA}, [data-aith-keep] {
      filter: invert(1) hue-rotate(180deg) !important;
    }
    /* Nicht doppelt zurückdrehen */
    [style*="background-image"] img, picture img, ${scoped('[data-aith-keep]')} {
      filter: none !important;
    }
    /* Rahmen in neutralem Fast-Schwarz (#191919), wie sevdesk */
    [data-aith-shell] {
      background-color: rgb(${SHELL}, ${SHELL}, ${SHELL}) !important;
    }
  `;

  // ---------- Ein/Aus ----------
  function apply(on) {
    let style = document.getElementById(STYLE_ID);
    if (!on) { style?.remove(); return; }
    if (style) return;
    style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    // In <html> statt <head>, damit es schon vor dem ersten Zeichnen greift (kein weißes Aufblitzen)
    document.documentElement.appendChild(style);
  }

  function toggle() {
    const on = !GM_getValue(KEY, true);
    GM_setValue(KEY, on);
    apply(on);
    if (on) schedule();
  }

  // ---------- Von HubSpot dunkel gezeichnete Bereiche erkennen ----------
  const MIN_W = 120, MIN_H = 30;   // kleinere Elemente (Buttons, Badges) bleiben, wie sie sind
  const LIGHT_AREA = 200 * 150;    // ab dieser Fläche gilt ein heller Bereich als Inhalt

  function parseColor(s) {
    const m = s && s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  }
  const lum = (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;

  // Eigene Hintergrundfarbe, ohne unsere Überschreibung
  function ownBg(el) {
    if (el.dataset.aithBg) return parseColor(el.dataset.aithBg);
    return parseColor(getComputedStyle(el).backgroundColor);
  }

  // Liefert, ob im Teilbaum ein großer heller Bereich liegt; sammelt dunkle Bereiche ein.
  function walk(el, parentDark, keep, shell) {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (w < MIN_W || h < MIN_H) return { light: false, dark: parentDark };
    const bg = ownBg(el);
    const opaque = bg && bg.a >= 0.5;
    const dark = opaque ? lum(bg) < 0.35 : parentDark;
    let light = opaque && lum(bg) > 0.6 && w * h >= LIGHT_AREA;

    const kids = [];
    for (const child of el.children) {
      if (child.id === STYLE_ID) continue;
      const r = walk(child, dark, keep, shell);
      kids.push([child, r]);
      if (r.light) light = true;
    }

    if (dark && !light) return { light: false, dark, eligible: true };

    // Dieses Element enthält helle Inhalte: dunkle Kinder ohne helle Inhalte zurückinvertieren
    for (const [child, r] of kids) if (r.eligible) keep.add(child);
    // Eigener dunkler Hintergrund (Rahmen um den Inhalt) bleibt dunkel
    if (opaque && lum(bg) < 0.35) shell.set(el, bg);
    return { light, dark };
  }

  function shell() {
    if (!GM_getValue(KEY, true) || !document.body) return;
    const keep = new Set();
    const shells = new Map();
    const r = walk(document.body, false, keep, shells);
    if (r.eligible) keep.add(document.body);

    document.querySelectorAll('[data-aith-keep]').forEach((el) => { if (!keep.has(el)) el.removeAttribute('data-aith-keep'); });
    keep.forEach((el) => { if (!el.hasAttribute('data-aith-keep')) el.setAttribute('data-aith-keep', ''); });

    document.querySelectorAll('[data-aith-shell]').forEach((el) => {
      if (shells.has(el)) return;
      el.removeAttribute('data-aith-shell');
      delete el.dataset.aithBg;
    });
    shells.forEach((bg, el) => {
      if (el.hasAttribute('data-aith-shell')) return;
      // Originalfarbe merken: getComputedStyle liefert ab jetzt unsere Überschreibung
      el.dataset.aithBg = `rgb(${bg.r}, ${bg.g}, ${bg.b})`;
      el.setAttribute('data-aith-shell', '');
    });
  }

  // HubSpot ist eine Single-Page-App: nach Änderungen höchstens einmal pro Sekunde neu prüfen
  let timer = null;
  let last = 0;
  function schedule() {
    if (timer) return;
    const wait = Math.max(150, 1000 - (Date.now() - last));
    timer = setTimeout(() => {
      timer = null;
      last = Date.now();
      shell();
    }, wait);
  }

  // ---------- Start ----------
  apply(GM_getValue(KEY, true));
  GM_registerMenuCommand(T.toggle, toggle);

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  new MutationObserver((records) => {
    if (!GM_getValue(KEY, true)) return;
    // Falls HubSpot beim Seitenaufbau das <style> entfernt: wieder einsetzen
    if (!document.getElementById(STYLE_ID)) apply(true);
    // Eigene Attributänderungen lösen keine neue Prüfung aus
    if (records.some((r) => r.type === 'childList' || !String(r.attributeName).startsWith('data-aith'))) schedule();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

  window.addEventListener('resize', schedule);
  schedule();
})();
