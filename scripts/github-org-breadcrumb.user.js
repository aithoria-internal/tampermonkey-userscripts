// ==UserScript==
// @name         GitHub: Organizations breadcrumb
// @name:de      GitHub: Breadcrumb „Organisationen“
// @namespace    https://aithoria.de/
// @version      1.4.1
// @description  Adds "aithoria / Organizations ▾" breadcrumbs before the owner name in the GitHub header: a link to the aithoria enterprise and a switcher for all of your organizations.
// @description:de Setzt im GitHub-Header vor den Owner-Namen die Breadcrumbs „aithoria / Organisationen ▾“: einen Link zum Enterprise aithoria und eine filterbare Liste aller eigenen Organisationen zum direkten Wechsel.
// @homepageURL  https://github.com/aithoria-internal/tampermonkey-userscripts
// @updateURL    https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/github-org-breadcrumb.user.js
// @downloadURL  https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/github-org-breadcrumb.user.js
// @match        https://github.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const CRUMB_ID = 'aith-org-crumb';
  const MENU_ID = 'aith-org-menu';
  const CACHE_KEY = 'aith-org-crumb-orgs';
  const CACHE_MS = 24 * 60 * 60 * 1000; // Org-Liste einen Tag zwischenspeichern
  const LIST_URL = '/settings/organizations';
  const ENT_ID = 'aith-ent-crumb';
  const ENT_URL = 'https://github.com/enterprises/aithoria/organizations';
  const ENT_LABEL = 'aithoria';

  // ---------- Sprache: Deutsch, sonst Englisch (Browsersprache) ----------
  const STRINGS = {
    de: {
      crumb: 'Organisationen ▾',
      enterprise: 'Organisationen im Enterprise aithoria GmbH',
      title: 'Organisation wechseln (Tastenkürzel: g dann o · Strg/Mittelklick: Liste öffnen)',
      filter: 'Organisation filtern …',
      loading: 'Lade …',
      manage: 'Alle verwalten',
      refresh: 'Liste aktualisieren',
      noMatch: 'Keine Treffer',
      none: 'Keine Organisationen gefunden',
      error: 'Konnte Organisationen nicht laden: ',
    },
    en: {
      crumb: 'Organizations ▾',
      enterprise: 'Organizations in the aithoria GmbH enterprise',
      title: 'Switch organization (shortcut: g then o · Ctrl/middle-click: open list)',
      filter: 'Filter organizations …',
      loading: 'Loading …',
      manage: 'Manage all',
      refresh: 'Refresh list',
      noMatch: 'No matches',
      none: 'No organizations found',
      error: 'Could not load organizations: ',
    },
  };
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
  const T = STRINGS[String(langs[0]).toLowerCase().startsWith('de') ? 'de' : 'en'];

  // Erste Pfadsegmente, die keine Owner sind
  const RESERVED = new Set([
    'settings', 'notifications', 'pulls', 'issues', 'marketplace', 'explore',
    'topics', 'trending', 'codespaces', 'sponsors', 'new', 'login', 'logout',
    'search', 'dashboard', 'features', 'enterprise', 'enterprises', 'collections',
    'events', 'about', 'pricing', 'copilot', 'apps', 'users', 'account',
    'stars', 'watching', 'discussions', 'security', 'site', 'contact',
  ]);
  const NOT_ORGS = new Set(['new', 'plan']);

  // ---------- Owner der aktuellen Seite ----------
  function currentOwner() {
    const p = location.pathname.split('/').filter(Boolean);
    if (p[0] === 'organizations' || p[0] === 'orgs') return p[1] || null;
    if (!p[0] || RESERVED.has(p[0].toLowerCase())) return null;
    return p[0];
  }

  // ---------- Org-Liste laden (aus /settings/organizations) ----------
  async function loadOrgs(force = false) {
    if (!force) {
      try {
        const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (c && Date.now() - c.t < CACHE_MS && c.orgs.length) return c.orgs;
      } catch { /* Cache defekt: neu laden */ }
    }
    const res = await fetch(LIST_URL, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const names = new Map(); // lowercase -> Schreibweise
    doc.querySelectorAll('a[href], form[action]').forEach((el) => {
      const v = el.getAttribute('href') || el.getAttribute('action') || '';
      const m = v.match(/^\/organizations\/([A-Za-z0-9][A-Za-z0-9-]*)\//);
      if (m && !NOT_ORGS.has(m[1].toLowerCase())) names.set(m[1].toLowerCase(), m[1]);
    });
    const orgs = [...names.values()].sort((a, b) => a.localeCompare(b, 'de'));
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), orgs })); } catch { /* egal */ }
    return orgs;
  }

  // ---------- Owner-Link im Header finden ----------
  function findOwnerLink(owner) {
    const header = document.querySelector('header.AppHeader') ||
                   document.querySelector('header[role="banner"]') ||
                   document.querySelector('header');
    if (!header) return null;
    const target = '/' + owner.toLowerCase();
    return [...header.querySelectorAll('a[href]')].find((a) => {
      if (a.closest('#' + CRUMB_ID) || a.closest('#' + ENT_ID)) return false;
      let path;
      try { path = new URL(a.href, location.origin).pathname.replace(/\/$/, '').toLowerCase(); } catch { return false; }
      return path === target && a.offsetParent !== null && a.textContent.trim().length > 0;
    }) || null;
  }

  // ---------- Breadcrumb einfügen ----------
  function buildCrumb(tagName, className, withSeparator) {
    const wrap = document.createElement(tagName);
    wrap.id = CRUMB_ID;
    if (className) wrap.className = className;
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';

    const link = document.createElement('a');
    link.href = LIST_URL;
    link.textContent = T.crumb;
    link.title = T.title;
    link.style.cssText = 'color:var(--fgColor-muted,#9198a1);font-weight:600;text-decoration:none;white-space:nowrap;padding:2px 6px;border-radius:6px;';
    link.addEventListener('mouseenter', () => { link.style.background = 'var(--bgColor-neutral-muted,rgba(110,118,129,.2))'; });
    link.addEventListener('mouseleave', () => { link.style.background = ''; });
    link.addEventListener('click', (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return; // normale Links-Verhalten erlauben
      e.preventDefault();
      e.stopPropagation();
      toggleMenu(link);
    });

    const sep = document.createElement('span');
    sep.textContent = '/';
    sep.setAttribute('aria-hidden', 'true');
    sep.style.cssText = 'color:var(--fgColor-muted,#9198a1);';

    wrap.append(link);
    if (withSeparator) wrap.append(sep);
    return wrap;
  }

  // Link zum Enterprise, steht vor „Organisationen ▾“
  function buildEnterpriseCrumb(tagName, className, withSeparator) {
    const wrap = document.createElement(tagName);
    wrap.id = ENT_ID;
    if (className) wrap.className = className;
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';

    const link = document.createElement('a');
    link.href = ENT_URL;
    link.textContent = ENT_LABEL;
    link.title = T.enterprise;
    link.style.cssText = 'color:var(--fgColor-muted,#9198a1);font-weight:600;text-decoration:none;white-space:nowrap;padding:2px 6px;border-radius:6px;';
    link.addEventListener('mouseenter', () => { link.style.background = 'var(--bgColor-neutral-muted,rgba(110,118,129,.2))'; });
    link.addEventListener('mouseleave', () => { link.style.background = ''; });
    wrap.append(link);

    if (withSeparator) {
      const sep = document.createElement('span');
      sep.textContent = '/';
      sep.setAttribute('aria-hidden', 'true');
      sep.style.cssText = 'color:var(--fgColor-muted,#9198a1);';
      wrap.append(sep);
    }
    return wrap;
  }

  function ensureCrumb() {
    const owner = currentOwner();
    const existing = document.getElementById(CRUMB_ID);
    if (!owner) { existing?.remove(); document.getElementById(ENT_ID)?.remove(); return; }
    if (existing && existing.isConnected && document.getElementById(ENT_ID)) return;
    existing?.remove();
    document.getElementById(ENT_ID)?.remove();

    const ownerLink = findOwnerLink(owner);
    if (!ownerLink) return;

    const li = ownerLink.closest('li');
    if (li && li.parentElement) {
      li.parentElement.insertBefore(buildEnterpriseCrumb('li', li.className, false), li);
      li.parentElement.insertBefore(buildCrumb('li', li.className, false), li);
    } else {
      ownerLink.parentElement.insertBefore(buildEnterpriseCrumb('span', '', true), ownerLink);
      ownerLink.parentElement.insertBefore(buildCrumb('span', '', true), ownerLink);
    }
  }

  // ---------- Dropdown ----------
  function closeMenu() {
    document.getElementById(MENU_ID)?.remove();
    document.removeEventListener('mousedown', onOutside, true);
    document.removeEventListener('keydown', onKey, true);
  }
  function onOutside(e) {
    const menu = document.getElementById(MENU_ID);
    if (menu && !menu.contains(e.target) && !e.target.closest('#' + CRUMB_ID)) closeMenu();
  }
  function onKey(e) { if (e.key === 'Escape') closeMenu(); }

  function toggleMenu(anchor) {
    if (document.getElementById(MENU_ID)) { closeMenu(); return; }

    const r = anchor ? anchor.getBoundingClientRect() : { bottom: 56, left: 16 };
    const menu = document.createElement('div');
    menu.id = MENU_ID;
    menu.style.cssText = [
      'position:fixed', `top:${r.bottom + 6}px`, `left:${Math.max(8, r.left)}px`,
      'z-index:2147483000', 'width:300px', 'max-height:60vh', 'display:flex', 'flex-direction:column',
      'background:var(--overlay-bgColor,#151b23)', 'color:var(--fgColor-default,#f0f6fc)',
      'border:1px solid var(--borderColor-default,#3d444d)', 'border-radius:12px',
      'box-shadow:var(--shadow-floating-large,0 8px 24px rgba(0,0,0,.4))', 'overflow:hidden', 'font-size:14px',
    ].join(';');

    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = T.filter;
    input.style.cssText = 'margin:8px;padding:6px 8px;border-radius:6px;border:1px solid var(--borderColor-default,#3d444d);background:var(--bgColor-default,#0d1117);color:inherit;font:inherit;';

    const list = document.createElement('div');
    list.style.cssText = 'overflow:auto;padding:0 4px 4px;';
    list.textContent = T.loading;

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;justify-content:space-between;gap:8px;padding:8px 12px;border-top:1px solid var(--borderColor-muted,#3d444db3);font-size:12px;';
    const all = document.createElement('a');
    all.href = LIST_URL;
    all.textContent = T.manage;
    const refresh = document.createElement('a');
    refresh.href = '#';
    refresh.textContent = T.refresh;
    refresh.addEventListener('click', (e) => { e.preventDefault(); fill(true); });
    footer.append(all, refresh);

    menu.append(input, list, footer);
    document.body.appendChild(menu);
    input.focus();

    const owner = (currentOwner() || '').toLowerCase();
    let orgs = [];
    let items = [];
    let selected = 0;

    function highlight() {
      items.forEach((a, i) => {
        a.style.background = i === selected ? 'var(--bgColor-neutral-muted,rgba(110,118,129,.2))' : '';
      });
      items[selected]?.scrollIntoView({ block: 'nearest' });
    }

    function render() {
      const q = input.value.trim().toLowerCase();
      const shown = orgs.filter((o) => o.toLowerCase().includes(q));
      list.replaceChildren();
      if (!shown.length) {
        items = [];
        list.textContent = orgs.length ? T.noMatch : T.none;
        list.style.padding = '8px 12px';
        return;
      }
      list.style.padding = '0 4px 4px';
      items = [];
      selected = 0;
      shown.forEach((o, i) => {
        const a = document.createElement('a');
        a.href = '/' + o;
        a.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;color:inherit;text-decoration:none;';
        if (o.toLowerCase() === owner) a.style.fontWeight = '600';
        a.addEventListener('mousemove', () => { if (selected !== i) { selected = i; highlight(); } });
        const img = document.createElement('img');
        img.src = `https://github.com/${o}.png?size=40`;
        img.width = 20; img.height = 20; img.alt = '';
        img.style.borderRadius = '4px';
        const span = document.createElement('span');
        span.textContent = o + (o.toLowerCase() === owner ? '  ✓' : '');
        a.append(img, span);
        list.appendChild(a);
        items.push(a);
      });
      highlight();
    }

    async function fill(force) {
      list.textContent = T.loading;
      try { orgs = await loadOrgs(force); render(); }
      catch (err) { list.textContent = T.error + err.message; }
    }

    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        const step = e.key === 'ArrowDown' ? 1 : -1;
        selected = (selected + step + items.length) % items.length;
        highlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = items[selected];
        if (target) location.href = target.href;
      }
    });

    document.addEventListener('mousedown', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    fill(false);
  }

  // ---------- Tastenkürzel: g, dann o (wie GitHubs eigene „g …“-Kürzel) ----------
  let lastG = 0;
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const key = e.key.toLowerCase();
    if (key === 'g') { lastG = Date.now(); return; }
    if (key === 'o' && Date.now() - lastG < 1500) {
      lastG = 0;
      e.preventDefault();
      e.stopPropagation();
      toggleMenu(document.querySelector('#' + CRUMB_ID + ' a'));
      return;
    }
    lastG = 0;
  }, true);

  // ---------- GitHub ist eine SPA: bei jeder Änderung prüfen ----------
  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; ensureCrumb(); });
  };
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  ['turbo:load', 'pjax:end', 'popstate'].forEach((ev) => window.addEventListener(ev, () => { closeMenu(); schedule(); }));
  ensureCrumb();
})();
