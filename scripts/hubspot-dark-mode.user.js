// ==UserScript==
// @name         HubSpot: Dark mode
// @name:de      HubSpot: Dark Mode
// @namespace    https://aithoria.de/
// @version      1.0.0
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

  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  const DE = String(langs[0]).toLowerCase().startsWith('de');
  const T = DE
    ? { toggle: 'Dark Mode ein/aus (Alt+Umschalt+D)' }
    : { toggle: 'Toggle dark mode (Alt+Shift+D)' };

  // Ganze Seite invertieren und den Farbton zurückdrehen, damit HubSpot-Orange orange bleibt.
  // Bilder, Videos, Diagramme und eingebettete Vorschauen (E-Mails, Landingpages) werden
  // zurückinvertiert und behalten so ihre echten Farben.
  const CSS = `
    html {
      background: #fff !important;
      filter: invert(0.9) hue-rotate(180deg) !important;
    }
    img, picture, video, canvas, iframe, embed, object,
    svg image, [style*="background-image"] {
      filter: invert(1) hue-rotate(180deg) !important;
    }
    /* Bilder in Bildern nicht doppelt zurückdrehen */
    [style*="background-image"] img, picture img {
      filter: none !important;
    }
  `;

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
  }

  apply(GM_getValue(KEY, true));

  GM_registerMenuCommand(T.toggle, toggle);

  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyD') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  // Falls HubSpot beim Seitenaufbau das <style> entfernt: wieder einsetzen
  new MutationObserver(() => {
    if (GM_getValue(KEY, true) && !document.getElementById(STYLE_ID)) apply(true);
  }).observe(document.documentElement, { childList: true });
})();
