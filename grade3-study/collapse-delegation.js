/* =========================================================
   Grade 3 (grade3-study.vercel.app) — Drop-in Collapse / Uncollapse
   Event-delegation controller for sidebar + chapter cards/sections.
   - Single delegated click + keydown listener on document.
   - aria-expanded, aria-controls, Enter/Space keyboard support.
   - localStorage persistence (grade3_collapse_v2).
   - Does NOT touch Day/Night, font controls, or ICT «አሳይ / Show English».
   Include AFTER ./js/app.js in index.html.
   ========================================================= */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'grade3_collapse_v2';
  var TRIGGERS = [
    'data-g3-collapse-sidebar',
    'data-g3-collapse-book',
    'data-g3-collapse-card',
    'data-g3-collapse-section'
  ];
  var PREFIXES = {
    'data-g3-collapse-sidebar': 'sidebar',
    'data-g3-collapse-book': 'book',
    'data-g3-collapse-card': 'card',
    'data-g3-collapse-section': 'section'
  };

  function readStore() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) { return {}; }
  }

  function writeStore(map) {
    try { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (e) {}
  }

  var state = readStore();

  function keyOf(btn) {
    for (var i = 0; i < TRIGGERS.length; i++) {
      var attr = TRIGGERS[i];
      if (btn.hasAttribute(attr)) {
        return attr === 'data-g3-collapse-sidebar'
          ? 'sidebar'
          : PREFIXES[attr] + ':' + btn.getAttribute(attr);
      }
    }
    return '';
  }

  function isCollapsed(key) { return !!state[key]; }

  function setCollapsed(key, collapsed) {
    state[key] = !!collapsed;
    writeStore(state);
    sync();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Inject sidebar collapse buttons without rewriting the host app's HTML.
  function ensureButtons() {
    var sidebarHeader = document.querySelector('.sidebar-header');
    if (sidebarHeader && !document.getElementById('g3SidebarCollapseInsideBtn')) {
      var b = document.createElement('button');
      b.id = 'g3SidebarCollapseInsideBtn';
      b.type = 'button';
      b.className = 'icon-btn g3-collapse-inside-btn';
      b.setAttribute('data-g3-collapse-sidebar', '1');
      b.setAttribute('aria-controls', 'sidebar');
      b.setAttribute('aria-expanded', 'true');
      b.setAttribute('aria-label', 'የጎን ማውጫውን አጥፋ (Collapse)');
      b.setAttribute('title', 'የጎን ማውጫውን አጥፋ (Alt+C)');
      b.textContent = '«';
      sidebarHeader.appendChild(b);
    }
    var toolbar = document.querySelector('.top-toolbar .toolbar-left') || document.querySelector('.top-toolbar');
    if (toolbar && !document.getElementById('g3SidebarCollapseBtn')) {
      var t = document.createElement('button');
      t.id = 'g3SidebarCollapseBtn';
      t.type = 'button';
      t.className = 'tool-btn g3-collapse-toolbar-btn';
      t.setAttribute('data-g3-collapse-sidebar', '1');
      t.setAttribute('aria-controls', 'sidebar');
      t.setAttribute('aria-expanded', 'true');
      t.setAttribute('aria-label', 'የጎን ማውጫውን አጥፋ (Collapse)');
      t.setAttribute('title', 'የጎን ማውጫውን አጥፋ / ክፈት (Alt+C)');
      t.textContent = '◧ ማውጫ አጥፋ';
      toolbar.insertBefore(t, toolbar.firstChild);
    }
  }

  // Wrap dynamic sections / chapter cards once, leaving inner controls
  // (including ICT «አሳይ / Show English») inside the collapsible body.
  function enhanceDynamicBlocks() {
    var main = document.getElementById('mainContent') || document.body;
    var idSeq = 0;

    function wrap(el, kind, headingText) {
      if (el.getAttribute('data-g3-enhanced') === '1') return;
      el.setAttribute('data-g3-enhanced', '1');
      var id = 'g3-collapse-body-' + (++idSeq) + '-' + Math.random().toString(36).slice(2, 6);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'g3-section-collapse-btn';
      btn.setAttribute(kind, el.getAttribute('data-g3-id') || id);
      btn.setAttribute('aria-controls', id);
      btn.setAttribute('aria-expanded', 'true');
      btn.innerHTML = '<span>' + escapeHtml(headingText) + '</span><span class="g3-collapse-chevron" aria-hidden="true">▶</span>';
      var body = document.createElement('div');
      body.className = 'g3-collapsible-body';
      body.id = id;
      while (el.firstChild) body.appendChild(el.firstChild);
      el.insertBefore(btn, el.firstChild);
      el.appendChild(body);
    }

    main.querySelectorAll('.exam-section, .study-card, .toc-chapter-card, .chapter-card').forEach(function (el) {
      if (el.getAttribute('data-g3-enhanced') === '1') return;
      var head = el.querySelector('h2, h3, .exam-section-title, .chapter-title');
      var label = head ? head.textContent.trim() : (el.classList.contains('toc-chapter-card') || el.classList.contains('chapter-card') ? 'ምዕራፍ' : 'ክፍል');
      var keyId = el.id || (el.getAttribute('data-chapter-id') || '') || (head ? head.textContent.trim().slice(0, 40) : '') || ('block-' + Math.random().toString(36).slice(2, 8));
      el.setAttribute('data-g3-id', keyId);
      wrap(el, el.classList.contains('toc-chapter-card') || el.classList.contains('chapter-card') ? 'data-g3-collapse-card' : 'data-g3-collapse-section', label);
    });
  }

  function sync() {
    ensureButtons();
    enhanceDynamicBlocks();
    var collapsed = isCollapsed('sidebar');
    document.body.classList.toggle('g3-sidebar-collapsed', collapsed);
    document.querySelectorAll(TRIGGERS.map(function (a) { return '[' + a + ']'; }).join(',')).forEach(function (btn) {
      var key = keyOf(btn);
      if (!key) return;
      var stateCollapsed = isCollapsed(key);
      btn.setAttribute('aria-expanded', stateCollapsed ? 'false' : 'true');
      if (btn.id === 'g3SidebarCollapseInsideBtn' || btn.id === 'g3SidebarCollapseBtn') {
        var arrow = btn.id === 'g3SidebarCollapseInsideBtn'
          ? (stateCollapsed ? '»' : '«')
          : (stateCollapsed ? '◧ ማውጫ ክፈት' : '◧ ማውጫ አጥፋ');
        if (btn.textContent !== arrow) btn.textContent = arrow;
        btn.setAttribute('aria-label', stateCollapsed ? 'የጎን ማውጫውን ክፈት (Uncollapse)' : 'የጎን ማውጫውን አጥፋ (Collapse)');
      }
      var target = btn.getAttribute('aria-controls');
      if (target && target !== 'sidebar') {
        var el = document.getElementById(target);
        if (el) el.hidden = stateCollapsed;
      }
    });
  }

  function triggerFromEvent(ev) {
    var target = ev.target;
    if (!target || !target.closest) return null;
    for (var i = 0; i < TRIGGERS.length; i++) {
      var el = target.closest('[' + TRIGGERS[i] + ']');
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
    setCollapsed(key, !isCollapsed(key));
  }

  function handleKeydown(ev) {
    var isEnter = ev.key === 'Enter' || ev.keyCode === 13;
    var isSpace = ev.key === ' ' || ev.key === 'Spacebar' || ev.keyCode === 32;
    if (!isEnter && !isSpace) return;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var btn = triggerFromEvent(ev);
    if (!btn || btn.disabled) return;
    ev.preventDefault();
    btn.click();
  }

  function handleGlobalKeydown(ev) {
    if (ev.altKey && (ev.key === 'c' || ev.key === 'C') && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      setCollapsed('sidebar', !isCollapsed('sidebar'));
      return;
    }
    if (ev.key === 'Escape' && isCollapsed('sidebar') && global.innerWidth > 960) {
      setCollapsed('sidebar', false);
      var btn = document.getElementById('g3SidebarCollapseBtn');
      if (btn) btn.focus();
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

  global.Grade3Collapse = {
    sync: sync,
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
