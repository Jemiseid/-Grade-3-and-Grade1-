/* =========================================================
   Grade 1 Collapse / Uncollapse — Event Delegation Controller
   - One delegated click + keydown listener on document, so every
     dynamically rendered button keeps working without rebinding.
   - Persists sidebar, book groups, note sections, chapter cards
     and exam sections in localStorage.
   - Keyboard (Enter / Space) + aria-expanded / aria-controls.
   - Day/Night mode, font size, ICT/English toggles untouched.
   ========================================================= */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'grade1_collapse_v2';
  var SIDEBAR_KEY = 'grade1_sidebar_collapsed_v1';
  var LEGACY_NOTE_KEY = 'grade1_collapsed_note_sections_v1';

  var TRIGGER_ATTRS = [
    'data-collapse-sidebar',
    'data-collapse-book',
    'data-collapse-note',
    'data-collapse-chapter-card',
    'data-collapse-exam-section'
  ];

  function readStore() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeStore(map) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  // Migrate any v1 sidebar / note-section preference into the unified store.
  function migrateLegacy(map) {
    try {
      if (!('sidebar' in map)) {
        var sb = global.localStorage.getItem(SIDEBAR_KEY);
        map.sidebar = sb === 'true' || sb === '1';
      }
      var legacyNotes = global.localStorage.getItem(LEGACY_NOTE_KEY);
      if (legacyNotes) {
        var notes = JSON.parse(legacyNotes);
        if (notes && typeof notes === 'object') {
          Object.keys(notes).forEach(function (k) {
            var key = 'note:' + k;
            if (!(key in map)) map[key] = !!notes[k];
          });
        }
      }
    } catch (e) {}
    return map;
  }

  var state = migrateLegacy(readStore());

  var PREFIXES = {
    'data-collapse-sidebar': 'sidebar',
    'data-collapse-book': 'book',
    'data-collapse-note': 'note',
    'data-collapse-chapter-card': 'chapterCard',
    'data-collapse-exam-section': 'examSection'
  };

  function keyOf(btn) {
    for (var i = 0; i < TRIGGER_ATTRS.length; i++) {
      var attr = TRIGGER_ATTRS[i];
      if (btn.hasAttribute(attr)) {
        if (attr === 'data-collapse-sidebar') return 'sidebar';
        return PREFIXES[attr] + ':' + btn.getAttribute(attr);
      }
    }
    return '';
  }

  function isCollapsed(key) {
    return !!state[key];
  }

  function setCollapsed(key, collapsed) {
    state[key] = !!collapsed;
    writeStore(state);
    sync();
  }

  function syncSidebar() {
    var collapsed = isCollapsed('sidebar');
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    var label = collapsed ? 'የጎን ማውጫውን ክፈት (Uncollapse)' : 'የጎን ማውጫውን አጥፋ (Collapse)';
    document.querySelectorAll('[data-collapse-sidebar]').forEach(function (btn) {
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label + ' (Alt+C)');
      var lbl = btn.querySelector('.tool-btn-label');
      var labelText = collapsed ? 'ማውጫ ክፈት' : 'ማውጫ አጥፋ';
      if (lbl && lbl.textContent !== labelText) lbl.textContent = labelText;
      if (btn.hasAttribute('data-collapse-sidebar-inside')) {
        var arrow = collapsed ? '»' : '«';
        if (btn.textContent !== arrow) btn.textContent = arrow;
      }
    });
    var menuBtn = document.getElementById('menu-toggle-btn');
    var sidebarEl = document.getElementById('sidebar');
    var drawerOpen = !!(sidebarEl && sidebarEl.classList.contains('open'));
    if (menuBtn) menuBtn.setAttribute('aria-expanded', (!collapsed && drawerOpen) ? 'true' : 'false');
  }

  function sync() {
    syncSidebar();
    document.querySelectorAll(TRIGGER_ATTRS.map(function (a) { return '[' + a + ']'; }).join(',')).forEach(function (btn) {
      var key = keyOf(btn);
      if (!key || key === 'sidebar') return;
      var collapsed = isCollapsed(key);
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      var targetId = btn.getAttribute('aria-controls');
      if (targetId) {
        var target = document.getElementById(targetId);
        if (target) target.hidden = collapsed;
      }
      var badge = btn.querySelector('.collapse-state');
      var badgeText = collapsed ? '▸' : '▾';
      if (badge && badge.textContent !== badgeText) badge.textContent = badgeText;
    });
  }

  function triggerFromEvent(ev) {
    var target = ev.target;
    if (!target || !target.closest) return null;
    for (var i = 0; i < TRIGGER_ATTRS.length; i++) {
      var el = target.closest('[' + TRIGGER_ATTRS[i] + ']');
      if (el) return el;
    }
    return null;
  }

  function handleClick(ev) {
    var btn = triggerFromEvent(ev);
    if (!btn || btn.disabled) return;
    var key = keyOf(btn);
    if (!key) return;
    ev.preventDefault();
    var next = !isCollapsed(key);
    if (key === 'sidebar' && next) {
      // Closing the desktop sidebar also closes the mobile drawer.
      var sidebar = document.getElementById('sidebar');
      var backdrop = document.getElementById('mobile-backdrop');
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
    }
    setCollapsed(key, next);
    if (key === 'sidebar') {
      var menuBtn = document.getElementById('menu-toggle-btn');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function handleKeydown(ev) {
    var isEnter = ev.key === 'Enter' || ev.keyCode === 13;
    var isSpace = ev.key === ' ' || ev.key === 'Spacebar' || ev.keyCode === 32;
    if (!isEnter && !isSpace) return;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var btn = triggerFromEvent(ev);
    if (!btn || btn.disabled) return;
    // Handle Enter and Space ourselves so keyboard toggling works on both
    // native <button> and role="button" elements without double activation:
    // preventDefault() suppresses the browser's implicit click for that key.
    ev.preventDefault();
    btn.click();
  }

  function handleGlobalKeydown(ev) {
    if (ev.altKey && (ev.key === 'c' || ev.key === 'C') && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      setCollapsed('sidebar', !isCollapsed('sidebar'));
      return;
    }
    if (ev.key === 'Escape') {
      var sidebar = document.getElementById('sidebar');
      if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
        var backdrop = document.getElementById('mobile-backdrop');
        if (backdrop) backdrop.classList.remove('open');
        var menuBtn = document.getElementById('menu-toggle-btn');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      if (isCollapsed('sidebar') && global.innerWidth > 900) {
        setCollapsed('sidebar', false);
        var mainBtn = document.getElementById('sidebar-collapse-btn');
        if (mainBtn) mainBtn.focus();
      }
    }
  }

  function start() {
    document.addEventListener('click', handleClick, true);
    document.addEventListener('keydown', handleKeydown, true);
    document.addEventListener('keydown', handleGlobalKeydown);
    var observer = new MutationObserver(function () { sync(); });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    sync();
  }

  global.Grade1Collapse = {
    sync: sync,
    toggle: function (key) { setCollapsed(key, !isCollapsed(key)); },
    isCollapsed: isCollapsed,
    setCollapsed: setCollapsed,
    STORAGE_KEY: STORAGE_KEY
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(window);
