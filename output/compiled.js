(function () {
  'use strict';

  // Only act inside an Aras Innovator client: the top window's URL contains /Client/.
  try {
    if (!/\/Client\//i.test(window.top.location.pathname)) return;
  } catch (e) {
    return;
  }

  // Exact data-id values (default and responsive form layouts) + exact label fallback.
  const ACTIONS = {
    edit:    { label: 'edit',    ids: ['itemview.itemcommandbar.default.edit'] },
    done:    { label: 'done',    ids: ['itemview.itemcommandbar.default.done',
                                       'itemview.itemcommandbar.responsive_form.done'] },
    discard: { label: 'discard', ids: ['itemview.itemcommandbar.default.discard',
                                       'itemview.itemcommandbar.responsive_form.discard'] },
    promote: { label: 'promote', ids: ['itemview.itemcommandbar.default.promote'] }
  };

  function getDocs() {
    const docs = [document];
    try { if (window.top && window.top.document !== document) docs.push(window.top.document); } catch (e) {}
    try { if (window.parent && window.parent.document !== document) docs.push(window.parent.document); } catch (e) {}
    return docs;
  }

  function isUsable(btn) {
    const visible = btn.offsetParent !== null || btn.getClientRects().length > 0;
    return visible && btn.getAttribute('aria-disabled') !== 'true' && !btn.disabled;
  }

  // Find the visible, enabled toolbar button for ONE action. Matches by data-id first,
  // then by exact title/text. Never matches a different action's button.
  function findButton(action) {
    const { label, ids } = ACTIONS[action];
    for (const doc of getDocs()) {
      for (const id of ids) {
        for (const btn of doc.querySelectorAll('button[data-id="' + id + '"]')) {
          if (isUsable(btn)) return btn;
        }
      }
      for (const btn of doc.querySelectorAll('aras-toolbar button')) {
        const dataId = (btn.getAttribute('data-id') || '').toLowerCase();
        const title = (btn.getAttribute('title') || '').trim().toLowerCase();
        const text = (btn.textContent || '').trim().toLowerCase();
        // skip buttons that belong to another action
        const other = Object.keys(ACTIONS).some(function (k) {
          return k !== action && dataId && ACTIONS[k].ids.indexOf(btn.getAttribute('data-id')) !== -1;
        });
        if (other) continue;
        if ((title === label || text === label) && isUsable(btn)) return btn;
      }
    }
    return null;
  }

  function blurActive() {
    const seen = [];
    (function walk(w) {
      try {
        if (!w || seen.indexOf(w) !== -1) return;
        seen.push(w);
        const a = w.document.activeElement;
        if (a && a.blur && a !== w.document.body) a.blur();
        for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]);
      } catch (e) {}
    })(window.top);
  }

  function run(e, action) {
    e.preventDefault();            // block the browser's own shortcut on Aras pages only
    e.stopImmediatePropagation();
    if (e.repeat) return;          // holding the keys must not fire twice
    const btn = findButton(action);
    if (btn) {
      // A real mouse click first moves focus off the field being edited, so Aras registers
      // that field's change BEFORE the button runs. A scripted click does not, so do it here.
      if (action === 'discard' || action === 'done') blurActive();
      console.log('[aras-shortcuts]', action, '->', btn.getAttribute('data-id') || btn.title);
      setTimeout(function () { btn.click(); }, 0);
    }
  }


  // ---- Ctrl+C: copy the open item's ID (only when no text is selected) ----

  // Is the user copying real text? Then leave the browser's normal copy alone.
  // Checks every frame (the form usually lives in a nested iframe), not just this one.
  function hasTextSelection() {
    const seen = [];
    function check(w) {
      try {
        if (!w || seen.indexOf(w) !== -1) return false;
        seen.push(w);
        const sel = w.getSelection && w.getSelection();
        if (sel && String(sel).length > 0) return true;
        let a = w.document.activeElement;
        // descend through nested active elements (e.g. an iframe holding the focused input)
        if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') &&
            typeof a.selectionStart === 'number' && a.selectionStart !== a.selectionEnd) return true;
        for (let i = 0; i < w.frames.length; i++) if (check(w.frames[i])) return true;
      } catch (e) {}
      return false;
    }
    return check(window.top) || check(window);
  }

  function idFromWindow(w) {
    try { if (w.document && w.document.thisItem && w.document.thisItem.getID) return w.document.thisItem.getID(); } catch (e) {}
    try { if (typeof w.getItem === 'function') { const n = w.getItem(); if (n && n.getAttribute) return n.getAttribute('id'); } } catch (e) {}
    return null;
  }

  // Current window first (the form frame), then its parents, then visible iframes of the top window.
  function findItemId() {
    let w = window;
    for (let i = 0; i < 6 && w; i++) {
      const id = idFromWindow(w);
      if (id) return id;
      if (w === w.parent) break;
      w = w.parent;
    }
    try {
      for (const f of window.top.document.querySelectorAll('iframe')) {
        const visible = f.offsetParent !== null || f.getClientRects().length > 0;
        if (!visible) continue;
        const id = idFromWindow(f.contentWindow);
        if (id) return id;
      }
    } catch (e) {}
    return null;
  }

  // navigator.clipboard needs https, and Aras is often plain http, so use execCommand.
  function copyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok;
  }

  function toast(msg) {
    const d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#222;color:#fff;' +
      'padding:8px 12px;border-radius:4px;font:13px sans-serif;opacity:.95';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 1500);
  }

  function copyItemId(e) {
    if (hasTextSelection()) return;          // normal text copy: do nothing
    const id = findItemId();
    if (!id) return;                         // no item found: let the browser handle it
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (copyText(id)) { console.log('[aras-shortcuts] copied item id', id); toast('Copied ID: ' + id); }
  }


  // ---- Ctrl+I: create a new item of the current item type ----

  function typeFromWindow(w) {
    try { if (w.document && w.document.thisItem && w.document.thisItem.getType) return w.document.thisItem.getType(); } catch (e) {}
    try { if (typeof w.getItem === 'function') { const n = w.getItem(); if (n && n.getAttribute) return n.getAttribute('type'); } } catch (e) {}
    // inside an item search grid frame
    try { if (typeof w.itemTypeName === 'string' && w.itemTypeName) return w.itemTypeName; } catch (e) {}
    return null;
  }

  // Same search order as findItemId: this frame, its parents, then visible iframes of the top window.
  function findItemTarget() {
    function probe(w) { const t = typeFromWindow(w); return t ? { type: t, win: w } : null; }
    let w = window;
    for (let i = 0; i < 6 && w; i++) {
      const r = probe(w);
      if (r) return r;
      if (w === w.parent) break;
      w = w.parent;
    }
    try {
      for (const f of window.top.document.querySelectorAll('iframe')) {
        const visible = f.offsetParent !== null || f.getClientRects().length > 0;
        if (!visible) continue;
        const r = probe(f.contentWindow);
        if (r) return r;
      }
    } catch (e) {}
    return null;
  }

  function findArasObject() {
    let w = window;
    for (let i = 0; i < 8 && w; i++) {
      try { if (w.aras && typeof w.aras.uiNewItemEx === 'function') return w.aras; } catch (e) {}
      if (w === w.parent) break;
      w = w.parent;
    }
    try { if (window.top.aras && typeof window.top.aras.uiNewItemEx === 'function') return window.top.aras; } catch (e) {}
    return null;
  }

  function newItem(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    // 1) In a search grid the toolbar has "New <ItemType>": click it if it is visible and enabled.
    for (const doc of getDocs()) {
      for (const btn of doc.querySelectorAll('button[data-id="searchview.commandbar.default.new"]')) {
        if (isUsable(btn)) {
          console.log('[aras-shortcuts] new item ->', btn.title || btn.textContent.trim());
          btn.click();
          return;
        }
      }
    }
    // 2) An item is open: create a new item of the same type with the client's own function.
    const target = findItemTarget();
    const a = findArasObject();
    if (target && a) {
      console.log('[aras-shortcuts] new item of type', target.type);
      a.uiNewItemEx(target.type);
    }
  }


  // ---- Ctrl+Shift+S: open the search grid of the current item type ----

  function findWindowWith(prop, check) {
    let w = window;
    for (let i = 0; i < 8 && w; i++) {
      try { if (w[prop] && check(w[prop])) return w[prop]; } catch (e) {}
      if (w === w.parent) break;
      w = w.parent;
    }
    try { if (window.top[prop] && check(window.top[prop])) return window.top[prop]; } catch (e) {}
    return null;
  }

  function openSearchGrid(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const target = findItemTarget();
    const a = findWindowWith('aras', function (x) { return typeof x.getItemTypeId === 'function'; });
    const tabs = findWindowWith('arasTabs', function (x) { return typeof x.openSearch === 'function'; });
    if (!target || !a || !tabs) return;
    const typeId = a.getItemTypeId(target.type);
    if (!typeId) return;
    console.log('[aras-shortcuts] search grid of', target.type);
    tabs.openSearch(typeId);
  }

  // ---- Ctrl+Shift+I: open the ItemType definition of the current item / search grid ----

  function openItemType(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const target = findItemTarget();
    const a = findWindowWith('aras', function (x) {
      return typeof x.getItemTypeId === 'function' && typeof x.uiShowItem === 'function';
    });
    if (!target || !a) return;
    const typeId = a.getItemTypeId(target.type);
    if (!typeId) return;
    console.log('[aras-shortcuts] open ItemType', target.type);
    a.uiShowItem('ItemType', typeId);
  }

  // Physical key code when the browser provides it; otherwise the typed character.
  function isKey(e, letter) {
    if (e.code) return e.code === 'Key' + letter.toUpperCase();
    return (e.key || '').toLowerCase() === letter;
  }

  // ---- Ctrl+Left / Ctrl+Right: previous / next Aras tab; Alt+W: close current tab ----

  // The main window's arasTabs object knows the open tab ids and which one is selected.
  function findTabs() {
    const t = findWindowWith('arasTabs', function (x) {
      return Array.isArray(x.tabs) && typeof x.selectTab === 'function';
    });
    return t;
  }

  // True while the cursor is in a text box (Ctrl+Left/Right then moves by word, leave it alone).
  function isTyping() {
    const seen = [];
    function check(w) {
      try {
        if (!w || seen.indexOf(w) !== -1) return false;
        seen.push(w);
        const a = w.document.activeElement;
        if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
        for (let i = 0; i < w.frames.length; i++) if (check(w.frames[i])) return true;
      } catch (err) {}
      return false;
    }
    return check(window.top);
  }

  // Previous / next tab, wrapping around at the ends.
  function switchTab(e, step) {
    if (isTyping()) return;
    const tabs = findTabs();
    if (!tabs || tabs.tabs.length < 2) return;
    const cur = tabs.tabs.indexOf(tabs.selectedTab);
    if (cur < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const next = tabs.tabs[(cur + step + tabs.tabs.length) % tabs.tabs.length];
    console.log('[aras-shortcuts] switch tab ->', next);
    tabs.selectTab(next);
  }

  // Ctrl+W is reserved by the browser (a page cannot override it), so closing uses Alt+W.
  function closeTab(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const tabs = findTabs();
    if (!tabs || typeof tabs.removeTab !== 'function' || !tabs.selectedTab) return;
    console.log('[aras-shortcuts] close tab', tabs.selectedTab);
    tabs.removeTab(tabs.selectedTab);
  }


  // ---- Alt+Left / Alt+Right: previous / next RELATIONSHIP tab of the open item ----

  function isShown(el) { return el.offsetParent !== null || el.getClientRects().length > 0; }

  // The relationship tabs (BOM, Documents, ...) sit in the item window's relationship accordion,
  // in a frame below the top window. The form's own tab ("Part") is a different tab list.
  function findRelTabs() {
    const seen = [];
    let found = null;
    (function walk(w) {
      try {
        if (!w || found || seen.indexOf(w) !== -1) return;
        seen.push(w);
        if (w !== window.top) {
          const tabs = Array.prototype.filter.call(
            w.document.querySelectorAll('.aras-item-view__relationship-accordion [role="tab"]'), isShown);
          if (tabs.length > 1) { found = tabs; return; }
        }
        for (let i = 0; i < w.frames.length; i++) walk(w.frames[i]);
      } catch (err) {}
    })(window.top);
    return found;
  }

  function switchRelTab(e, step) {
    const tabs = findRelTabs();
    if (!tabs) return;
    const sel = [];
    for (let i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('aria-selected') === 'true') sel.push(i);
    }
    // where we last went; used when the page marks none or several tabs as selected
    const mem = lastRel && lastRel.n === tabs.length && lastRel.i < tabs.length ? lastRel.i : -1;
    let cur = -1;
    if (sel.length === 1) cur = sel[0];
    else if (sel.length > 1) cur = sel.indexOf(mem) !== -1 ? mem : sel[sel.length - 1];
    else if (mem !== -1) cur = mem;
    else if (!tabs.some(function (t) { return t.hasAttribute('aria-selected'); })) {
      // class guess only if the tabs carry no aria-selected at all
      for (let i = 0; i < tabs.length; i++) {
        if (/(^|[\s_-])(active|selected)(\s|$)/.test(tabs[i].className)) { cur = i; break; }
      }
    }
    if (cur < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const idx = (cur + step + tabs.length) % tabs.length;
    const next = tabs[idx];
    lastRel = { i: idx, n: tabs.length };
    console.log('[aras-shortcuts] relationship tab', cur + 1, '->', idx + 1, 'of', tabs.length, (next.textContent || '').trim(), '(aria-selected on', sel.length, ')');
    next.click();
  }
  let lastRel = null;


  // ---- Ctrl+Shift+A: open the Nash (AML) tool in a new browser tab ----

  function openNash(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    try {
      const loc = window.top.location;
      const base = loc.pathname.replace(/\/Client\/.*$/i, '');
      const url = loc.origin + base + '/Client/scripts/nash.aspx';
      console.log('[aras-shortcuts] open Nash', url);
      window.open(url, '_blank');
    } catch (err) {}
  }


  // ---- Ctrl+/ : cheat-sheet of all shortcuts (Esc or Ctrl+/ again to close) ----
  // Each shortcut can be switched on/off and re-bound to another key from the cheat-sheet; both are remembered.

  // [id, default keys, description, action]
  const SHORTCUTS = [
    ['edit',       'Ctrl+E',       'Edit',                              function (e) { run(e, 'edit'); }],
    ['done',       'Ctrl+D',       'Done',                              function (e) { run(e, 'done'); }],
    ['discard',    'Ctrl+Shift+D', 'Discard',                           function (e) { run(e, 'discard'); }],
    ['promote',    'Ctrl+P',       'Promote',                           function (e) { run(e, 'promote'); }],
    ['copyid',     'Ctrl+C',       'Copy item ID (nothing selected)',   function (e) { copyItemId(e); }],
    ['newitem',    'Ctrl+I',       'New item of current type',          function (e) { newItem(e); }],
    ['itemtype',   'Ctrl+Shift+I', 'Open the ItemType',                 function (e) { openItemType(e); }],
    ['searchgrid', 'Ctrl+Shift+S', 'Open search grid',                  function (e) { openSearchGrid(e); }],
    ['tabprev',    'Ctrl+Left',    'Previous tab',                      function (e) { switchTab(e, -1); }],
    ['tabnext',    'Ctrl+Right',   'Next tab',                          function (e) { switchTab(e, 1); }],
    ['relprev',    'Alt+Left',     'Previous relationship tab',         function (e) { switchRelTab(e, -1); }],
    ['relnext',    'Alt+Right',    'Next relationship tab',             function (e) { switchRelTab(e, 1); }],
    ['closetab',   'Alt+W',        'Close current tab',                 function (e) { closeTab(e); }],
    ['nash',       'Ctrl+Shift+A', 'Open Nash (AML tool)',              function (e) { openNash(e); }]
  ];
  const HELP_KEYS = 'Ctrl+/';

  // Off until the user turns it on from the cheat-sheet.
  const DEFAULT_OFF = { itemtype: true };
  // Earlier versions stored one switch for each pair.
  const PREF_ALIAS = { tabprev: 'tabs', tabnext: 'tabs', relprev: 'reltabs', relnext: 'reltabs' };
  const PREFS_KEY = 'aras-shortcuts-prefs';
  const KEYS_KEY = 'aras-shortcuts-keys';

  function storage() {
    try { return window.top.localStorage; } catch (err) {}
    try { return window.localStorage; } catch (err) {}
    return null;
  }

  function loadJson(key) {
    try { return JSON.parse(storage().getItem(key)) || {}; } catch (err) { return {}; }
  }

  function saveJson(key, obj) {
    try { storage().setItem(key, JSON.stringify(obj)); } catch (err) {}
  }

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function isEnabled(id) {
    const p = loadJson(PREFS_KEY);
    if (has(p, id)) return !!p[id];
    if (PREF_ALIAS[id] && has(p, PREF_ALIAS[id])) return !!p[PREF_ALIAS[id]];
    return !DEFAULT_OFF[id];
  }

  function setEnabled(id, on) {
    const p = loadJson(PREFS_KEY);
    p[id] = !!on;
    saveJson(PREFS_KEY, p);
  }

  // The keys a shortcut currently answers to: the user's choice, else the default.
  function bindingOf(id) {
    const k = loadJson(KEYS_KEY);
    if (has(k, id) && k[id]) return k[id];
    for (let i = 0; i < SHORTCUTS.length; i++) if (SHORTCUTS[i][0] === id) return SHORTCUTS[i][1];
    return '';
  }

  function setBinding(id, combo) {
    const k = loadJson(KEYS_KEY);
    k[id] = combo;
    saveJson(KEYS_KEY, k);
  }

  function resetBinding(id) {
    const k = loadJson(KEYS_KEY);
    delete k[id];
    saveJson(KEYS_KEY, k);
  }

  const KEY_NAMES = { ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', ' ': 'Space' };

  // Turns a key event into text such as "Ctrl+Shift+E"; null for a bare modifier key.
  function comboOf(e) {
    const k = e.key;
    if (k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') return null;
    let name;
    const code = e.code || '';
    if (/^Key[A-Z]$/.test(code)) name = code.charAt(3);
    else if (/^Digit[0-9]$/.test(code)) name = code.charAt(5);
    else if (code === 'Slash') name = '/';
    else if (KEY_NAMES[k]) name = KEY_NAMES[k];
    else if (k && k.length === 1) name = k.toUpperCase();
    else name = k;
    if (!name) return null;
    return (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') +
      (e.metaKey ? 'Meta+' : '') + name;
  }

  const HELP_ID = 'aras-shortcuts-help';
  let capture = null;   // { id, msg } while the cheat-sheet waits for a new key press
  let helpMsg = '';

  function helpDoc() {
    try { return window.top.document; } catch (err) { return document; }
  }

  function helpOpen() { return !!helpDoc().getElementById(HELP_ID); }

  function closeHelp() {
    capture = null;
    helpMsg = '';
    const el = helpDoc().getElementById(HELP_ID);
    if (el) el.remove();
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function renderHelp() {
    const panel = helpDoc().getElementById(HELP_ID + '-panel');
    if (!panel) return;
    const btn = 'font:inherit;min-width:130px;padding:2px 8px;border:1px solid #aaa;border-radius:4px;background:#f4f4f4;cursor:pointer';
    const rows = SHORTCUTS.map(function (s) {
      const id = s[0];
      const cur = bindingOf(id);
      const custom = cur !== s[1];
      const waiting = capture && capture.id === id;
      return '<tr><td style="padding:3px 10px 3px 0"><input type="checkbox" data-id="' + id + '"' +
        (isEnabled(id) ? ' checked' : '') + '></td>' +
        '<td style="padding:3px 12px 3px 0"><button data-key="' + id + '" title="Click, then press the new keys" style="' + btn +
        (waiting ? ';background:#ffefb0;border-color:#c90' : '') + (custom ? ';font-weight:bold' : '') + '">' +
        (waiting ? 'Press keys…' : esc(cur)) + '</button></td>' +
        '<td style="padding:3px 12px 3px 0">' + s[2] + '</td>' +
        '<td>' + (custom ? '<a href="#" data-reset="' + id + '" title="Back to ' + esc(s[1]) + '" style="text-decoration:none">reset</a>' : '') + '</td></tr>';
    }).join('') +
      '<tr><td></td><td style="padding:3px 12px 3px 0"><b>' + HELP_KEYS + '</b></td><td colspan="2">This cheat-sheet</td></tr>';
    panel.innerHTML = '<div style="font-size:15px;font-weight:bold;margin-bottom:8px">Aras Power Shortcuts</div>' +
      '<table>' + rows + '</table>' +
      '<div style="margin-top:8px;min-height:16px;color:#b00020">' + esc(helpMsg) + '</div>' +
      '<div style="margin-top:4px;color:#777">Tick to turn a shortcut on or off. Click a key box, then press the new keys to change it (Esc cancels).<br>Changes are saved automatically. Esc or click outside to close.</div>';
  }

  function toggleHelp(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (helpOpen()) { closeHelp(); return; }
    const doc = helpDoc();
    const box = doc.createElement('div');
    box.id = HELP_ID;
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.45);' +
      'display:flex;align-items:center;justify-content:center;font:13px sans-serif';
    box.innerHTML = '<div id="' + HELP_ID + '-panel" style="background:#fff;color:#222;padding:18px 24px;border-radius:6px;' +
      'box-shadow:0 4px 24px rgba(0,0,0,.4);max-height:90vh;overflow:auto"></div>';
    box.addEventListener('click', function (ev) {
      const t = ev.target;
      if (t === box) { closeHelp(); return; }
      const attr = t && t.getAttribute ? t.getAttribute.bind(t) : null;
      if (!attr) return;
      if (attr('data-key')) { capture = { id: attr('data-key') }; helpMsg = ''; renderHelp(); }
      else if (attr('data-reset')) { ev.preventDefault(); resetBinding(attr('data-reset')); capture = null; helpMsg = ''; renderHelp(); }
    });
    box.addEventListener('change', function (ev) {
      const id = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-id');
      if (id) setEnabled(id, ev.target.checked);
    });
    doc.body.appendChild(box);
    renderHelp();
  }

  // The next key press while a key box is waiting becomes that shortcut's keys.
  function captureKey(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { capture = null; helpMsg = ''; return renderHelp(); }
    const combo = comboOf(e);
    if (!combo) return;                       // only a modifier so far: keep waiting
    if (!e.ctrlKey && !e.altKey && !e.metaKey) { helpMsg = 'Use Ctrl, Alt or Meta together with another key.'; return renderHelp(); }
    if (combo === HELP_KEYS) { helpMsg = combo + ' is reserved for this cheat-sheet.'; return renderHelp(); }
    for (let i = 0; i < SHORTCUTS.length; i++) {
      const s = SHORTCUTS[i];
      if (s[0] !== capture.id && bindingOf(s[0]) === combo) { helpMsg = combo + ' is already used by "' + s[2] + '".'; return renderHelp(); }
    }
    setBinding(capture.id, combo);
    capture = null;
    helpMsg = '';
    renderHelp();
  }

  function onKeyDown(e) {
    if (capture) return captureKey(e);
    if (e.key === 'Escape' && helpOpen()) { e.preventDefault(); e.stopImmediatePropagation(); return closeHelp(); }
    const combo = comboOf(e);
    if (!combo) return;
    if (combo === HELP_KEYS) return toggleHelp(e);
    for (let i = 0; i < SHORTCUTS.length; i++) {
      const s = SHORTCUTS[i];
      if (isEnabled(s[0]) && bindingOf(s[0]) === combo) return s[3](e);
    }
  }

  window.addEventListener('keydown', onKeyDown, true);
})();
