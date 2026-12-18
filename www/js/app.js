(function () {
  'use strict';
  const B = window.Bible;
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const AppPlugin = window.capacitorApp && window.capacitorApp.App;
  const SharePlugin = window.capacitorShare && window.capacitorShare.Share;
  const FSmod = window.capacitorFilesystemPluginCapacitor;

  // ---------- storage ----------
  const LS = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('salita.' + k)); return v == null ? d : v; } catch { return d; } },
    set(k, v) { localStorage.setItem('salita.' + k, JSON.stringify(v)); }
  };
  const settings = Object.assign({
    theme: 'light', size: 21, lines: false, lang: 'en', ver: 'NKJV', searchVer: '',
    compare: ['NKJV', 'NIV', 'NLT', 'ESV', 'KJV', 'ADB'], preacher: '', church: ''
  }, LS.get('settings', {}));
  if (!B.byId[settings.ver] || B.byId[settings.ver].src === 'link') settings.ver = 'NKJV';
  const pos = LS.get('pos', { book: 43, ch: 1 });
  let hl = LS.get('hl', {});          // "book.ch.verse" -> color
  let bm = LS.get('bm', []);          // [{book, ch, v1, v2, ts}]
  let notes = LS.get('notes', []);    // sermon notes
  const saveSettings = () => LS.set('settings', settings);
  const saveNotes = () => LS.set('notes', notes);

  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const t = (k, n) => { const s = (STRINGS[settings.lang] || STRINGS.en)[k] || STRINGS.en[k] || k; return n == null ? s : s.replace('{n}', n); };
  const lang = () => settings.lang;
  const verLabel = id => B.byId[id].label;
  const label = r => B.refLabel(r, lang());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const fmtDate = (iso, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString(lang() === 'tl' ? 'fil-PH' : 'en-US', opts);
  };
  const debounce = (fn, ms) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };

  const ICONS = {
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    notes: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    more: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    compare: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', checkc: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    noteplus: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 15h6"/><path d="M12 18v-6"/>',
    list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    quote: '<path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    cal: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    wifioff: '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>'
  };
  const I = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

  // ---------- toast ----------
  let toastTimer;
  function toast(msg, action, fn) {
    $('.toast') && $('.toast').remove();
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
    if (action) el.querySelector('button').onclick = () => { el.remove(); fn(); };
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), action ? 4500 : 2200);
  }

  // ---------- sheets ----------
  const sheets = [];
  function openSheet(title, bodyHtml, { tall = false, onClose } = {}) {
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.innerHTML = `<div class="sheet ${tall ? 'tall' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
      <div class="sheet-body">${bodyHtml}</div></div>`;
    const api = { el: scrim, body: $('.sheet-body', scrim), close };
    function close() {
      const i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1);
      scrim.remove(); onClose && onClose();
    }
    scrim.addEventListener('click', e => { if (e.target === scrim || e.target.closest('[data-close]')) close(); });
    $('#overlay').appendChild(scrim);
    sheets.push(api);
    return api;
  }
  function confirmSheet(msg, okLabel) {
    return new Promise(res => {
      let ok = false;
      const s = openSheet(okLabel, `<p>${esc(msg)}</p><div class="btn-row" style="justify-content:flex-end;margin-top:16px">
        <button class="btn ghost" data-close>${esc(t('cancel'))}</button><button class="btn" data-ok style="background:var(--danger);color:#fff">${esc(okLabel)}</button></div>`,
      { onClose: () => res(ok) });
      $('[data-ok]', s.el).onclick = () => { ok = true; s.close(); };
    });
  }

  // ---------- platform ----------
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    toast(t('copied'));
  }
  async function shareText(text, title) {
    try {
      if (isNative && SharePlugin) return await SharePlugin.share({ title, text, dialogTitle: title });
      if (navigator.share) return await navigator.share({ title, text });
    } catch (e) { if (/cancel/i.test(String(e && e.message))) return; }
    copyText(text);
  }
  function openExternal(url) {
    // In the Android app, Capacitor hands non-app URLs to the system (YouVersion app or browser).
    const a = document.createElement('a'); a.href = url; a.rel = 'noopener';
    if (!isNative) a.target = '_blank';
    document.body.appendChild(a); a.click(); a.remove();
  }
  // Wrap scripture in quotes unless the translation already opens with a quotation mark
  const quote = body => /^[“"‘']/.test(body) ? body : `“${body}”`;
  function passageText(r, verses, ver) {
    const body = verses.length === 1 ? B.plain(verses[0][1]) : verses.map(([n, h]) => `${n} ${B.plain(h)}`).join(' ');
    return { ref: `${label(r)} (${verLabel(ver)})`, body };
  }

  // =====================================================================
  // Tabs
  // =====================================================================
  const TABS = [['bible', 'book'], ['search', 'search'], ['notes', 'notes'], ['saved', 'bookmark'], ['more', 'more']];
  let tab = 'bible';
  function renderTabbar() {
    $('#tabbar').innerHTML = TABS.map(([id, ic]) => `<button data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${I(ic)}<span>${esc(t(id))}</span></button>`).join('');
  }
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  function showTab(id) {
    if (id !== 'bible') clearSelection();
    tab = id;
    for (const [v] of TABS) $('#view-' + v).hidden = v !== id;
    renderTabbar();
    if (id === 'notes') renderNotes();
    if (id === 'saved') renderSaved();
    if (id === 'more') renderMore();
    if (id === 'search') renderSearchShell();
  }
  function onScrollBar(view) {
    view.addEventListener('scroll', () => { const bar = $('.bar', view); if (bar) bar.classList.toggle('scrolled', view.scrollTop > 4); }, { passive: true });
  }

  // =====================================================================
  // Reader
  // =====================================================================
  const vBible = $('#view-bible');
  const sel = new Set();
  let loadToken = 0;

  function applyDisplay() {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.style.setProperty('--reader-size', settings.size + 'px');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.documentElement.lang = lang() === 'tl' ? 'fil' : 'en';
  }

  function renderReaderShell() {
    vBible.innerHTML = `
      <header class="bar">
        <button class="pill ref" id="btn-ref" aria-label="Choose book and chapter"></button>
        <button class="pill" id="btn-ver" aria-label="Choose Bible version"></button>
        <span class="spacer"></span>
        <button class="icon-btn" id="btn-aa" aria-label="${esc(t('display'))}">${I('type')}</button>
      </header>
      <article class="reader" id="reader" aria-live="polite"></article>
      <button class="chap-nav prev" id="btn-prev" aria-label="Previous chapter">${I('left')}</button>
      <button class="chap-nav next" id="btn-next" aria-label="Next chapter">${I('right')}</button>`;
    $('#btn-ref').onclick = openBookPicker;
    $('#btn-ver').onclick = () => openVersionPicker(settings.ver, id => { settings.ver = id; saveSettings(); loadChapter(); });
    $('#btn-aa').onclick = openDisplaySheet;
    $('#btn-prev').onclick = () => stepChapter(-1);
    $('#btn-next').onclick = () => stepChapter(1);
    $('#reader').addEventListener('click', onVerseTap);
    onScrollBar(vBible);
    // swipe left/right to change chapter
    let sx = 0, sy = 0, st = 0;
    vBible.addEventListener('touchstart', e => { const p = e.touches[0]; sx = p.clientX; sy = p.clientY; st = Date.now(); }, { passive: true });
    vBible.addEventListener('touchend', e => {
      const p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
      if (Date.now() - st < 600 && Math.abs(dx) > 80 && Math.abs(dy) < 60) stepChapter(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function stepChapter(d) {
    let { book, ch } = pos;
    ch += d;
    if (ch < 1) { if (book === 1) return; book--; ch = B.BOOKS[book - 1].chapters; }
    else if (ch > B.BOOKS[book - 1].chapters) { if (book === 66) return; book++; ch = 1; }
    goTo(book, ch);
  }

  function goTo(book, ch, verse) {
    pos.book = book; pos.ch = ch; LS.set('pos', pos);
    if (tab !== 'bible') showTab('bible');
    loadChapter(verse);
  }

  async function loadChapter(flashVerse) {
    clearSelection();
    const { book, ch } = pos;
    const ver = settings.ver;
    const r = $('#reader');
    $('#btn-ref').innerHTML = `${esc(B.bookName(book, lang()))} ${ch} ${I('down')}`;
    $('#btn-ver').innerHTML = `${esc(verLabel(ver))} ${I('down')}`;
    $('#btn-prev').disabled = book === 1 && ch === 1;
    $('#btn-next').disabled = book === 66 && ch === B.BOOKS[65].chapters;
    const token = ++loadToken;
    r.innerHTML = head() + Array.from({ length: 9 }, (_, i) => `<div class="skeleton" style="width:${[96, 88, 92, 70, 95, 84, 90, 60, 78][i]}%"></div>`).join('');
    vBible.scrollTop = 0;
    let verses;
    try { verses = await B.getChapter(ver, book, ch); }
    catch (e) {
      if (token !== loadToken) return;
      r.innerHTML = head() + `<div class="reader-state">${I('wifioff')}<p><b>${esc(t('loadFail'))}</b><br>${esc(t('offlineHint'))}</p>
        <button class="btn" id="btn-retry">${esc(t('retry'))}</button></div>`;
      $('#btn-retry').onclick = () => loadChapter(flashVerse);
      return;
    }
    if (token !== loadToken) return;
    const body = verses.map(([n, html]) => {
      const c = hl[`${book}.${ch}.${n}`];
      return `<span class="v" data-v="${n}"${c ? ` data-hl="${c}"` : ''}><sup>${n}</sup>${html} </span>`;
    }).join('');
    r.innerHTML = head() + `<p class="${settings.lines ? 'verse-lines' : ''}">${body}</p><div class="attrib">${esc(B.byId[ver].name)}</div>`;
    if (flashVerse) {
      const el = $(`.v[data-v="${flashVerse}"]`, r);
      if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); }
    }
    // warm the cache for the next chapter so swiping feels instant
    if (ch < B.BOOKS[book - 1].chapters) B.getChapter(ver, book, ch + 1).catch(() => {});

    function head() {
      return `<div class="ch-head"><div class="ch-book">${esc(B.bookName(book, lang()))}</div><div class="ch-num">${ch}</div></div>`;
    }
  }

  // ---------- verse selection ----------
  function onVerseTap(e) {
    const v = e.target.closest('.v'); if (!v) return;
    const n = +v.dataset.v;
    if (sel.has(n)) { sel.delete(n); v.classList.remove('sel'); } else { sel.add(n); v.classList.add('sel'); }
    renderSelbar();
  }
  function clearSelection() {
    sel.clear();
    $$('.v.sel').forEach(v => v.classList.remove('sel'));
    $('.selbar') && $('.selbar').remove();
  }
  function selRanges() {
    const ns = [...sel].sort((a, b) => a - b), out = [];
    for (const n of ns) { const last = out[out.length - 1]; if (last && n === last[1] + 1) last[1] = n; else out.push([n, n]); }
    return out;
  }
  function selLabel() {
    const parts = selRanges().map(([a, b]) => a === b ? `${a}` : `${a}-${b}`);
    return `${B.bookName(pos.book, lang())} ${pos.ch}:${parts.join(', ')}`;
  }
  function selRef() { const ns = [...sel].sort((a, b) => a - b); return { book: pos.book, ch: pos.ch, v1: ns[0], v2: ns[ns.length - 1] }; }
  function selText() {
    const ns = [...sel].sort((a, b) => a - b);
    const verses = ns.map(n => { const el = $(`.v[data-v="${n}"]`); const c = el.cloneNode(true); c.querySelector('sup').remove(); return [n, c.innerHTML]; });
    const body = verses.length === 1 ? B.plain(verses[0][1]) : verses.map(([n, h]) => `${n} ${B.plain(h)}`).join(' ');
    return { ref: `${selLabel()} (${verLabel(settings.ver)})`, body };
  }

  function renderSelbar() {
    let bar = $('.selbar');
    if (!sel.size) { bar && bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'selbar';
      bar.innerHTML = `<div class="selbar-top"><div class="selbar-ref"></div>
          <div class="swatches">${['yellow', 'green', 'blue', 'pink'].map(c => `<button class="swatch" data-c="${c}" aria-label="Highlight ${c}"></button>`).join('')}
          <button class="swatch" data-c="none" aria-label="Remove highlight">${I('x')}</button></div></div>
        <div class="selbar-actions">
          <button data-a="copy">${I('copy')}${esc(t('copy'))}</button>
          <button data-a="share">${I('share')}${esc(t('share'))}</button>
          <button data-a="note">${I('noteplus')}${esc(t('note'))}</button>
          <button data-a="compare">${I('compare')}${esc(t('compare'))}</button>
          <button data-a="bookmark">${I('bookmark')}${esc(t('bookmark'))}</button>
        </div>`;
      bar.addEventListener('click', onSelbar);
      vBible.after(bar);
    }
    $('.selbar-ref', bar).textContent = selLabel();
    const colors = [...sel].map(n => hl[`${pos.book}.${pos.ch}.${n}`]);
    $$('.swatch', bar).forEach(s => s.classList.toggle('on', s.dataset.c !== 'none' && colors.every(c => c === s.dataset.c)));
  }

  function onSelbar(e) {
    const sw = e.target.closest('.swatch');
    if (sw) {
      const c = sw.dataset.c;
      const all = [...sel].every(n => hl[`${pos.book}.${pos.ch}.${n}`] === c);
      for (const n of sel) {
        const k = `${pos.book}.${pos.ch}.${n}`;
        if (c === 'none' || all) delete hl[k]; else hl[k] = c;
        const el = $(`.v[data-v="${n}"]`);
        if (hl[k]) el.dataset.hl = hl[k]; else delete el.dataset.hl;
      }
      LS.set('hl', hl);
      clearSelection();
      return;
    }
    const a = e.target.closest('[data-a]'); if (!a) return;
    const { ref, body } = selText();
    switch (a.dataset.a) {
      case 'copy': copyText(`${quote(body)}\n— ${ref}`); break;
      case 'share': shareText(`${quote(body)}\n— ${ref}`, ref); break;
      case 'note': openAddToNote(`${ref}\n${quote(body)}`); break;
      case 'compare': openCompare(selRef()); break;
      case 'bookmark':
        for (const [v1, v2] of selRanges()) {
          if (!bm.some(x => x.book === pos.book && x.ch === pos.ch && x.v1 === v1 && x.v2 === v2)) bm.unshift({ book: pos.book, ch: pos.ch, v1, v2, ts: Date.now() });
        }
        LS.set('bm', bm); toast(t('bookmarked'));
        break;
    }
    clearSelection();
  }

  // ---------- pickers ----------
  function openBookPicker() {
    let testament = pos.book <= 39 ? 'ot' : 'nt';
    const s = openSheet(t('books'), '', { tall: true });
    const drawBooks = () => {
      const list = B.BOOKS.filter(b => testament === 'ot' ? b.n <= 39 : b.n > 39);
      s.body.innerHTML = `<div class="seg" role="group">
          <button data-t="ot" aria-pressed="${testament === 'ot'}">${esc(t('oldT'))}</button>
          <button data-t="nt" aria-pressed="${testament === 'nt'}">${esc(t('newT'))}</button></div>
        <div class="book-grid">${list.map(b => `<button class="book-btn ${b.n === pos.book ? 'cur' : ''}" data-b="${b.n}">${esc(lang() === 'tl' ? b.tl : b.en)}</button>`).join('')}</div>`;
      $$('[data-t]', s.body).forEach(x => x.onclick = () => { testament = x.dataset.t; drawBooks(); });
      $$('[data-b]', s.body).forEach(x => x.onclick = () => drawChapters(+x.dataset.b));
      const cur = $('.book-btn.cur', s.body); if (cur) cur.scrollIntoView({ block: 'center' });
    };
    const drawChapters = n => {
      const b = B.BOOKS[n - 1];
      if (b.chapters === 1) { s.close(); goTo(n, 1); return; }
      s.body.innerHTML = `<button class="back-link" data-back>${I('left')} ${esc(t('books'))}</button>
        <h3 style="font-family:var(--serif);font-size:24px;margin:4px 0 0">${esc(lang() === 'tl' ? b.tl : b.en)}</h3>
        <div class="ch-grid">${Array.from({ length: b.chapters }, (_, i) => `<button class="ch-btn ${n === pos.book && i + 1 === pos.ch ? 'cur' : ''}" data-c="${i + 1}">${i + 1}</button>`).join('')}</div>`;
      $('[data-back]', s.body).onclick = drawBooks;
      $$('[data-c]', s.body).forEach(x => x.onclick = () => { s.close(); goTo(n, +x.dataset.c); });
      s.body.scrollTop = 0;
    };
    drawBooks();
  }

  // onPick(id) gets readable versions; NIV (link-only) opens YouVersion at the current passage instead.
  function openVersionPicker(current, onPick, { linkRef } = {}) {
    const rows = B.VERSIONS.map(v => `<button class="row ${v.id === current ? 'cur' : ''}" data-id="${v.id}">
        <span class="ab">${esc(v.label)}</span>
        <span class="main"><span class="t1">${esc(v.name)}</span>${v.src === 'link' ? `<div class="t2">${esc(t('opensYV'))}</div>` : ''}</span>
        ${v.src === 'link' ? I('ext') : B.isDownloaded(v.id) ? `<span class="badge">${I('checkc')}${esc(t('offline'))}</span>` : ''}
      </button>`).join('');
    const s = openSheet(t('versions'), `<div class="list">${rows}</div>`, { tall: true });
    $$('[data-id]', s.body).forEach(x => x.onclick = () => {
      const v = B.byId[x.dataset.id];
      s.close();
      if (v.src === 'link') { openNivInfo(linkRef || { book: pos.book, ch: pos.ch }); return; }
      onPick(v.id);
    });
    const cur = $('.row.cur', s.body); if (cur) cur.scrollIntoView({ block: 'center' });
  }
  function openNivInfo(r) {
    const s = openSheet('NIV', `<p class="muted">${esc(t('nivNote'))}</p>
      <button class="btn" data-go style="width:100%;margin-top:8px">${I('ext')} ${esc(label(r))} — NIV</button>`);
    $('[data-go]', s.el).onclick = () => { s.close(); openExternal(B.youVersionUrl(r, 'NIV')); };
  }

  function openDisplaySheet() {
    const s = openSheet(t('display'), `
      <div class="section-title" style="margin-top:4px">${esc(t('theme'))}</div>
      <div class="seg" role="group">${['light', 'sepia', 'dark'].map(x => `<button data-th="${x}" aria-pressed="${settings.theme === x}">${esc(t(x))}</button>`).join('')}</div>
      <div class="section-title">${esc(t('textSize'))} · <span id="sz">${settings.size}</span></div>
      <div style="display:flex;align-items:center;gap:12px"><span style="font-family:var(--serif);font-size:16px">A</span>
        <input type="range" min="15" max="32" step="1" value="${settings.size}" id="rng" aria-label="${esc(t('textSize'))}">
        <span style="font-family:var(--serif);font-size:28px">A</span></div>
      <label class="switch" style="margin-top:16px"><span>${esc(t('verseLines'))}</span><input type="checkbox" id="lines" ${settings.lines ? 'checked' : ''}></label>`);
    $$('[data-th]', s.body).forEach(b => b.onclick = () => {
      settings.theme = b.dataset.th; saveSettings(); applyDisplay();
      $$('[data-th]', s.body).forEach(x => x.setAttribute('aria-pressed', x === b));
    });
    $('#rng', s.body).oninput = e => { settings.size = +e.target.value; $('#sz', s.body).textContent = settings.size; applyDisplay(); saveSettings(); };
    $('#lines', s.body).onchange = e => { settings.lines = e.target.checked; saveSettings(); const p = $('#reader > p'); if (p) p.classList.toggle('verse-lines', settings.lines); };
  }

  // ---------- compare ----------
  function openCompare(r) {
    const vers = settings.compare.filter(id => B.byId[id]);
    const s = openSheet(label(r), `<div id="cmp">${vers.map(id => `<div class="cmp" data-id="${id}">
        <div class="cmp-ver">${esc(verLabel(id))} <span>${esc(B.byId[id].name)}</span></div>
        <div class="passage">${B.byId[id].src === 'link' ? `<button class="link-out" data-niv>${esc(t('opensYV'))} ${I('ext')}</button>` : '<div class="skeleton" style="width:90%"></div><div class="skeleton" style="width:70%"></div>'}</div>
      </div>`).join('')}</div>
      <button class="btn ghost sm" data-edit style="margin-top:12px">${esc(t('chooseVersions'))}</button>`, { tall: true });
    $$('[data-niv]', s.body).forEach(b => b.onclick = () => openExternal(B.youVersionUrl(r, 'NIV')));
    $('[data-edit]', s.body).onclick = () => { s.close(); showTab('more'); setTimeout(() => { const el = $('#compare-sec'); if (el) el.scrollIntoView({ block: 'start' }); }, 50); };
    vers.filter(id => B.byId[id].src !== 'link').forEach(async id => {
      const box = $(`.cmp[data-id="${id}"] .passage`, s.body);
      try {
        const verses = await B.getPassage(r, id);
        box.innerHTML = verses.map(([n, h]) => `${verses.length > 1 ? `<sup>${n}</sup>` : ''}${h}`).join(' ') || '—';
      } catch { box.innerHTML = `<span class="muted small">${esc(t('loadFail'))}</span>`; }
    });
  }

  // ---------- passage popup (from notes and saved lists) ----------
  function openPassage(r, { onInsert } = {}) {
    let ver = settings.ver;
    const s = openSheet(label(r), `
      <div class="chips" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px" id="pv-vers">${B.VERSIONS.map(v => `<button class="chip" data-id="${v.id}" aria-pressed="${v.id === ver}">${esc(v.label)}${v.src === 'link' ? ' ' + I('ext') : ''}</button>`).join('')}</div>
      <div class="passage" id="pv-text" style="margin:12px 0 18px"></div>
      <div class="btn-row">
        <button class="btn" data-open>${I('book')} ${esc(t('openInBible'))}</button>
        ${onInsert ? `<button class="btn ghost" data-insert>${I('plus')} ${esc(t('insert'))}</button>` : ''}
        <button class="btn ghost" data-copy aria-label="${esc(t('copy'))}">${I('copy')}</button>
      </div>`, { tall: false });
    const textEl = $('#pv-text', s.body);
    let current = [];
    const draw = async () => {
      $$('#pv-vers .chip', s.body).forEach(c => c.setAttribute('aria-pressed', c.dataset.id === ver));
      textEl.innerHTML = '<div class="skeleton" style="width:92%"></div><div class="skeleton" style="width:76%"></div>';
      try {
        current = await B.getPassage(r, ver);
        textEl.innerHTML = current.map(([n, h]) => `${current.length > 1 ? `<sup>${n}</sup>` : ''}${h}`).join(' ');
      } catch { current = []; textEl.innerHTML = `<span class="muted small">${esc(t('loadFail'))} ${esc(t('offlineHint'))}</span>`; }
    };
    $('#pv-vers', s.body).onclick = e => {
      const c = e.target.closest('[data-id]'); if (!c) return;
      if (B.byId[c.dataset.id].src === 'link') { openExternal(B.youVersionUrl(r, 'NIV')); return; }
      ver = c.dataset.id; draw();
    };
    $('[data-open]', s.body).onclick = () => { s.close(); closeEditor(); goTo(r.book, r.ch, r.v1); };
    $('[data-copy]', s.body).onclick = () => { if (current.length) { const p = passageText(r, current, ver); copyText(`${quote(p.body)}\n— ${p.ref}`); } };
    if (onInsert) $('[data-insert]', s.body).onclick = () => { if (current.length) { const p = passageText(r, current, ver); onInsert(`${p.ref}\n${quote(p.body)}`); s.close(); } };
    const curChip = $('#pv-vers [aria-pressed="true"]', s.body); if (curChip) curChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    draw();
  }

  // =====================================================================
  // Search
  // =====================================================================
  const vSearch = $('#view-search');
  let searchState = { q: '', page: 1, results: [], total: 0, more: false };
  function searchVer() { const v = settings.searchVer || settings.ver; return B.byId[v] && B.byId[v].src !== 'link' ? v : 'NKJV'; }
  function renderSearchShell() {
    if (vSearch.dataset.ready === lang()) { $('#sv-ver').innerHTML = `${esc(verLabel(searchVer()))} ${I('down')}`; return; }
    vSearch.dataset.ready = lang();
    vSearch.innerHTML = `<header class="bar"><h1>${esc(t('search'))}</h1></header>
      <div class="page">
        <form class="search-box" id="sv-form" role="search">${I('search')}
          <input class="input" id="sv-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t('searchPh'))}" value="${esc(searchState.q)}" aria-label="${esc(t('search'))}"></form>
        <div style="display:flex;align-items:center;gap:8px;margin-top:10px" class="small muted">${esc(t('searchIn'))}
          <button class="pill" id="sv-ver" style="height:34px">${esc(verLabel(searchVer()))} ${I('down')}</button></div>
        <div id="sv-goto"></div><div id="sv-out"></div>
      </div>`;
    onScrollBar(vSearch);
    const q = $('#sv-q');
    q.addEventListener('input', () => drawGoto(q.value));
    $('#sv-form').onsubmit = e => { e.preventDefault(); q.blur(); runSearch(q.value, 1); };
    $('#sv-ver').onclick = () => openVersionPicker(searchVer(), id => {
      settings.searchVer = id; saveSettings(); $('#sv-ver').innerHTML = `${esc(verLabel(id))} ${I('down')}`;
      if (searchState.q) runSearch(searchState.q, 1);
    });
    $('#sv-out').addEventListener('click', e => {
      const r = e.target.closest('[data-r]');
      if (r) { const [b, c, v] = r.dataset.r.split('.').map(Number); settings.ver = searchVer(); saveSettings(); goTo(b, c, v); }
      if (e.target.closest('[data-more]')) runSearch(searchState.q, searchState.page + 1);
    });
    drawGoto(searchState.q);
    drawResults();
  }
  function drawGoto(v) {
    const r = B.parseRef(v);
    const box = $('#sv-goto');
    box.innerHTML = r ? `<button class="goto">${I('book')}<span style="flex:1">${esc(t('goTo'))} ${esc(label(r))}</span>${I('right')}</button>` : '';
    if (r) $('.goto', box).onclick = () => goTo(r.book, r.ch, r.v1);
  }
  async function runSearch(q, page) {
    q = q.trim(); if (!q) return;
    const out = $('#sv-out');
    if (page === 1) { searchState = { q, page: 1, results: [], total: 0, more: false }; out.innerHTML = '<div class="skeleton" style="margin-top:20px;width:40%"></div><div class="skeleton" style="width:95%"></div><div class="skeleton" style="width:85%"></div>'; }
    try {
      const res = await B.search(searchVer(), q, page);
      if (q !== searchState.q) return;
      searchState.page = page; searchState.results.push(...res.results); searchState.total = res.total; searchState.more = res.more;
      drawResults();
    } catch (e) {
      out.innerHTML = `<div class="empty">${I(e.code === 'needDownload' ? 'download' : 'wifioff')}<p>${esc(e.code === 'needDownload' ? t('needDl') : t('loadFail') + ' ' + t('offlineHint'))}</p></div>`;
    }
  }
  function drawResults() {
    const out = $('#sv-out'); if (!out) return;
    const s = searchState;
    if (!s.q) { out.innerHTML = `<div class="empty">${I('search')}<p>${esc(t('searchHint'))}</p></div>`; return; }
    if (!s.results.length) { out.innerHTML = `<div class="empty"><p>${esc(t('noResults'))}</p></div>`; return; }
    out.innerHTML = `<div class="section-title">${esc(t('results', s.total))}</div>` +
      s.results.map(x => `<button class="result" data-r="${x.book}.${x.ch}.${x.verse}"><div class="r-ref">${esc(label({ book: x.book, ch: x.ch, v1: x.verse }))}</div><div class="r-txt">${highlightTerms(x.html, s.q)}</div></button>`).join('') +
      (s.more ? `<div style="text-align:center;margin-top:16px"><button class="btn ghost" data-more>${esc(t('loadMore'))}</button></div>` : '');
  }
  function highlightTerms(html, q) {
    if (/<b>/.test(html)) return html; // API already marked the matches
    const words = q.trim().split(/\s+/).filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!words.length) return html;
    const re = new RegExp(`(${words.join('|')})`, 'gi');
    return html.split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : part.replace(re, '<b>$1</b>')).join('');
  }

  // =====================================================================
  // Sermon notes
  // =====================================================================
  const vNotes = $('#view-notes');
  let notesFilter = '';
  function noteText(n) { return [n.title, n.preacher, n.church, n.series, n.scripture, n.body, n.application, n.prayer].join(' ').toLowerCase(); }
  function noteRefs(n) { return B.findRefs([n.scripture, n.body, n.application, n.prayer].join('\n')); }
  function renderNotes() {
    vNotes.innerHTML = `<header class="bar"><h1>${esc(t('notesTitle'))}</h1></header>
      <div class="page" style="padding-bottom:100px">
        ${notes.length ? `<div class="search-box">${I('search')}<input class="input" id="nf" type="search" placeholder="${esc(t('filterNotes'))}" value="${esc(notesFilter)}" aria-label="${esc(t('filterNotes'))}"></div>` : ''}
        <div id="notes-list"></div>
      </div>
      <button class="fab" id="btn-new">${I('plus')} ${esc(t('newNote'))}</button>`;
    onScrollBar(vNotes);
    $('#btn-new').onclick = () => openEditor(newNote());
    const nf = $('#nf');
    if (nf) nf.oninput = () => { notesFilter = nf.value; drawNotesList(); };
    drawNotesList();
  }
  function drawNotesList() {
    const box = $('#notes-list');
    if (!notes.length) {
      box.innerHTML = `<div class="empty">${I('notes')}<h3>${esc(t('notesEmptyT'))}</h3><p>${esc(t('notesEmpty'))}</p></div>`;
      return;
    }
    const words = notesFilter.toLowerCase().split(/\s+/).filter(Boolean);
    const list = notes.filter(n => words.every(w => noteText(n).includes(w)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updated - a.updated);
    if (!list.length) { box.innerHTML = `<div class="empty"><p>${esc(t('noMatch'))}</p></div>`; return; }
    let month = '', html = '';
    for (const n of list) {
      const m = fmtDate(n.date, { month: 'long', year: 'numeric' });
      if (m !== month) { month = m; html += `<div class="month">${esc(m)}</div>`; }
      const refs = noteRefs(n).slice(0, 4);
      const preview = (n.body || n.application || '').replace(/\s+/g, ' ').trim();
      html += `<button class="note-card" data-id="${n.id}" style="margin-bottom:10px">
        <h3>${esc(n.title || t('untitled'))}</h3>
        <div class="note-meta">
          <span>${I('cal')}${esc(fmtDate(n.date))}</span>
          ${n.preacher ? `<span>${I('user')}${esc(n.preacher)}</span>` : ''}
          ${n.church ? `<span>${I('pin')}${esc(n.church)}</span>` : ''}
        </div>
        ${preview ? `<div class="note-prev">${esc(preview)}</div>` : ''}
        ${refs.length ? `<div class="chips">${refs.map(r => `<span class="chip ref">${esc(label(r))}</span>`).join('')}</div>` : ''}
      </button>`;
    }
    box.innerHTML = html;
    $$('.note-card', box).forEach(c => c.onclick = () => openEditor(notes.find(n => n.id === c.dataset.id)));
  }
  function newNote() {
    return { id: uid(), title: '', date: today(), preacher: settings.preacher, church: settings.church, series: '', scripture: '', body: '', application: '', prayer: '', created: Date.now(), updated: Date.now(), _new: true };
  }
  const isBlank = n => !['title', 'scripture', 'body', 'application', 'prayer', 'series'].some(k => (n[k] || '').trim());

  // ---------- editor ----------
  const vEditor = $('#view-editor');
  let editing = null, lastField = null;
  function openEditor(note) {
    editing = note;
    clearSelection();
    vEditor.hidden = false;
    $('#tabbar').hidden = true;
    vEditor.innerHTML = `<header class="bar">
        <button class="icon-btn" id="ed-back" aria-label="Back">${I('back')}</button>
        <span class="save-state" id="ed-state"></span><span class="spacer"></span>
        <button class="icon-btn" id="ed-share" aria-label="${esc(t('share'))}">${I('share')}</button>
        <button class="icon-btn" id="ed-del" aria-label="${esc(t('deleteNote'))}">${I('trash')}</button>
      </header>
      <div class="editor">
        <textarea class="title-input" rows="1" data-f="title" placeholder="${esc(t('titlePh'))}" aria-label="${esc(t('titlePh'))}"></textarea>
        <div class="meta-grid">
          <label class="field"><span>${esc(t('date'))}</span><input class="input" type="date" data-f="date"></label>
          <label class="field"><span>${esc(t('preacher'))}</span><input class="input" data-f="preacher" autocomplete="off"></label>
          <label class="field"><span>${esc(t('church'))}</span><input class="input" data-f="church" autocomplete="off"></label>
          <label class="field"><span>${esc(t('series'))}</span><input class="input" data-f="series" autocomplete="off"></label>
          <label class="field wide"><span>${esc(t('scripture'))}</span><input class="input" data-f="scripture" placeholder="${esc(t('scripturePh'))}" autocomplete="off"></label>
        </div>
        <div id="ed-refs"></div>
        <div class="field"><span style="display:block;font-size:13px;font-weight:600;color:var(--muted);margin:8px 2px 0">${esc(t('notesLabel'))}</span>
          <div class="toolbar">
            <button class="chip" data-tool="point">${I('list')} ${esc(t('point'))}</button>
            <button class="chip" data-tool="verse">${I('quote')} ${esc(t('insertVerse'))}</button>
          </div>
          <textarea class="textarea notes-area" data-f="body" placeholder="${esc(t('notesPh'))}" aria-label="${esc(t('notesLabel'))}"></textarea></div>
        <label class="field"><span>${esc(t('application'))}</span><textarea class="textarea" data-f="application" placeholder="${esc(t('applicationPh'))}"></textarea></label>
        <label class="field"><span>${esc(t('prayer'))}</span><textarea class="textarea" data-f="prayer" placeholder="${esc(t('prayerPh'))}"></textarea></label>
      </div>`;
    onScrollBar(vEditor);
    $$('[data-f]', vEditor).forEach(el => {
      el.value = note[el.dataset.f] || '';
      el.addEventListener('input', () => { note[el.dataset.f] = el.value; if (el.tagName === 'TEXTAREA') grow(el); markDirty(); });
      el.addEventListener('focus', () => { if (el.tagName === 'TEXTAREA' && el.dataset.f !== 'title') lastField = el; });
    });
    requestAnimationFrame(() => $$('textarea', vEditor).forEach(grow));
    lastField = $('[data-f="body"]', vEditor);
    $('#ed-back').onclick = closeEditor;
    $('#ed-share').onclick = () => shareText(formatNote(note), note.title || t('untitled'));
    $('#ed-del').onclick = async () => {
      if (!isBlank(note) && !(await confirmSheet(t('confirmDelete'), t('deleteNote')))) return;
      const i = notes.indexOf(note);
      if (i >= 0) { notes.splice(i, 1); saveNotes(); }
      editing = null; closeEditor();
      if (i >= 0) toast(t('deleted'), t('undo'), () => { notes.splice(i, 0, note); saveNotes(); renderNotes(); });
    };
    $('.toolbar', vEditor).onclick = e => {
      const b = e.target.closest('[data-tool]'); if (!b) return;
      const body = $('[data-f="body"]', vEditor);
      if (b.dataset.tool === 'point') {
        const before = body.value.slice(0, body.selectionStart);
        insertAt(body, (before && !before.endsWith('\n') ? '\n' : '') + '• ');
      } else openInsertVerse(text => insertAt(lastField || body, text));
    };
    $('#ed-state').innerHTML = note._new ? '' : `${I('check')} ${esc(t('savedState'))}`;
    drawEditorRefs();
    vEditor.scrollTop = 0;
    if (note._new) setTimeout(() => $('[data-f="title"]', vEditor).focus(), 60);
  }
  function grow(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
  function insertAt(el, text) {
    const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? el.value.length;
    let ins = text;
    if (text.includes('\n') && s > 0 && el.value[s - 1] !== '\n') ins = '\n' + ins;
    if (text.includes('\n') && el.value[e] !== undefined && el.value[e] !== '\n') ins += '\n';
    el.value = el.value.slice(0, s) + ins + el.value.slice(e);
    el.selectionStart = el.selectionEnd = s + ins.length;
    el.dispatchEvent(new Event('input'));
    el.focus();
  }
  const persist = debounce(() => {
    if (!editing) return;
    commitNote(editing);
    $('#ed-state') && ($('#ed-state').innerHTML = `${I('check')} ${esc(t('savedState'))}`);
    drawEditorRefs();
  }, 450);
  function markDirty() {
    if (!editing) return;
    editing.updated = Date.now();
    $('#ed-state').textContent = t('saving');
    persist();
  }
  function commitNote(n) {
    if (isBlank(n) && n._new) return;
    if (n._new) { delete n._new; notes.unshift(n); }
    if (n.preacher) settings.preacher = n.preacher;
    if (n.church) settings.church = n.church;
    saveSettings(); saveNotes();
  }
  function drawEditorRefs() {
    const box = $('#ed-refs'); if (!box || !editing) return;
    const refs = noteRefs(editing);
    box.innerHTML = refs.length ? `<div class="small muted" style="margin:0 2px 6px;font-weight:600">${esc(t('versesInNote'))}</div>
      <div class="chips" style="margin-bottom:8px">${refs.map((r, i) => `<button class="chip ref" data-i="${i}">${I('book')}${esc(label(r))}</button>`).join('')}</div>` : '';
    $$('[data-i]', box).forEach(c => c.onclick = () => openPassage(refs[+c.dataset.i]));
  }
  function closeEditor() {
    if (vEditor.hidden) return;
    if (editing) { editing.updated = editing.updated || Date.now(); commitNote(editing); }
    editing = null;
    vEditor.hidden = true; vEditor.innerHTML = '';
    $('#tabbar').hidden = false;
    if (tab === 'notes') renderNotes();
  }
  function formatNote(n) {
    const lines = [n.title || t('untitled')];
    const meta = [n.preacher, n.church, fmtDate(n.date)].filter(Boolean).join(' · ');
    if (meta) lines.push(meta);
    if (n.series) lines.push(`${t('series').replace(/\s*\(.*\)/, '')}: ${n.series}`);
    if (n.scripture) lines.push(`${t('scripture')}: ${n.scripture}`);
    const sec = (title, txt) => { if ((txt || '').trim()) lines.push('', title.toUpperCase(), txt.trim()); };
    sec(t('notesLabel'), n.body); sec(t('application'), n.application); sec(t('prayer'), n.prayer);
    return lines.join('\n');
  }

  function openInsertVerse(onInsert) {
    let ver = settings.ver;
    const s = openSheet(t('insertVerse'), `
      <label class="field"><span>${esc(t('reference'))}</span><input class="input" id="iv-ref" placeholder="${esc(t('refPh'))}" autocomplete="off" enterkeyhint="done"></label>
      <div class="chips" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px" id="iv-vers">${B.VERSIONS.filter(v => v.src !== 'link').map(v => `<button class="chip" data-id="${v.id}" aria-pressed="${v.id === ver}">${esc(v.label)}</button>`).join('')}</div>
      <div class="passage" id="iv-prev" style="margin:12px 0 16px;min-height:40px"></div>
      <button class="btn" id="iv-ok" style="width:100%" disabled>${I('plus')} ${esc(t('insert'))}</button>`);
    const inp = $('#iv-ref', s.body), prev = $('#iv-prev', s.body), ok = $('#iv-ok', s.body);
    let cur = null, token = 0;
    const load = debounce(async () => {
      const r = B.parseRef(inp.value), my = ++token;
      ok.disabled = true; cur = null;
      if (!r) { prev.innerHTML = inp.value.trim() ? `<span class="muted small">${esc(t('invalidRef'))}</span>` : ''; return; }
      if (!r.v1) { r.v1 = 1; r.v2 = Math.max(1, r.v2 || 1); }
      prev.innerHTML = '<div class="skeleton" style="width:90%"></div>';
      try {
        const verses = await B.getPassage(r, ver);
        if (my !== token) return;
        if (!verses.length) { prev.innerHTML = `<span class="muted small">${esc(t('invalidRef'))}</span>`; return; }
        cur = passageText(r, verses, ver);
        prev.innerHTML = `<div class="cmp-ver">${esc(cur.ref)}</div>${verses.map(([n, h]) => `${verses.length > 1 ? `<sup>${n}</sup>` : ''}${h}`).join(' ')}`;
        ok.disabled = false;
      } catch { if (my === token) prev.innerHTML = `<span class="muted small">${esc(t('loadFail'))}</span>`; }
    }, 350);
    inp.addEventListener('input', load);
    $('#iv-vers', s.body).onclick = e => { const c = e.target.closest('[data-id]'); if (!c) return; ver = c.dataset.id; $$('#iv-vers .chip', s.body).forEach(x => x.setAttribute('aria-pressed', x === c)); load(); };
    ok.onclick = () => { if (cur) { onInsert(`${cur.ref}\n${quote(cur.body)}`); s.close(); } };
    setTimeout(() => inp.focus(), 80);
  }

  // From the reader: append selected verses to a new or existing note
  function openAddToNote(text) {
    const recent = [...notes].sort((a, b) => b.updated - a.updated).slice(0, 12);
    const s = openSheet(t('addToNote'), `<div class="list">
        <button class="row" data-new>${I('plus')}<span class="main"><span class="t1">${esc(t('newNote'))}</span></span></button>
        ${recent.map(n => `<button class="row" data-id="${n.id}">${I('notes')}<span class="main"><span class="t1">${esc(n.title || t('untitled'))}</span><div class="t2">${esc([fmtDate(n.date), n.preacher].filter(Boolean).join(' · '))}</div></span></button>`).join('')}
      </div>`);
    $('[data-new]', s.body).onclick = () => {
      s.close();
      const n = newNote(); n.body = text + '\n'; n.scripture = text.split('\n')[0].replace(/\s*\([^)]*\)$/, '');
      delete n._new; notes.unshift(n); saveNotes();
      openEditor(n);
    };
    $$('[data-id]', s.body).forEach(b => b.onclick = () => {
      const n = notes.find(x => x.id === b.dataset.id);
      n.body = (n.body ? n.body.replace(/\s*$/, '') + '\n\n' : '') + text + '\n';
      n.updated = Date.now(); saveNotes(); s.close();
      toast(`${t('addedTo')} “${n.title || t('untitled')}”`, t('open'), () => openEditor(n));
    });
  }

  // =====================================================================
  // Saved: highlights + bookmarks
  // =====================================================================
  const vSaved = $('#view-saved');
  let savedTab = 'hl';
  function renderSaved() {
    vSaved.innerHTML = `<header class="bar"><h1>${esc(t('saved'))}</h1></header>
      <div class="page"><div class="seg" role="group">
        <button data-s="hl" aria-pressed="${savedTab === 'hl'}">${esc(t('highlights'))}</button>
        <button data-s="bm" aria-pressed="${savedTab === 'bm'}">${esc(t('bookmarks'))}</button></div>
        <div id="saved-list" style="margin-top:8px"></div></div>`;
    onScrollBar(vSaved);
    $$('[data-s]', vSaved).forEach(b => b.onclick = () => { savedTab = b.dataset.s; renderSaved(); });
    const items = savedTab === 'hl'
      ? Object.entries(hl).map(([k, c]) => { const [book, ch, v] = k.split('.').map(Number); return { book, ch, v1: v, v2: v, c, k }; })
          .sort((a, b) => a.book - b.book || a.ch - b.ch || a.v1 - b.v1)
      : bm.map((x, i) => ({ ...x, i }));
    const box = $('#saved-list');
    if (!items.length) {
      box.innerHTML = `<div class="empty">${I(savedTab === 'hl' ? 'book' : 'bookmark')}<h3>${esc(t('nothingSaved'))}</h3><p>${esc(t(savedTab === 'hl' ? 'hlEmpty' : 'bmEmpty'))}</p></div>`;
      return;
    }
    box.innerHTML = items.map((x, idx) => `<div class="saved-item">
        ${x.c ? `<span class="dot" style="background:var(--hl-${x.c})"></span>` : `<span style="color:var(--accent)">${I('bookmark')}</span>`}
        <button class="main" data-go="${idx}"><div class="r-ref" style="font-weight:700;color:var(--accent);font-size:14px">${esc(label(x))}</div>
          <div class="r-txt passage" style="font-size:17px" data-txt="${idx}"></div></button>
        <button class="icon-btn" data-rm="${idx}" aria-label="${esc(t('remove'))}">${I('x')}</button></div>`).join('');
    box.onclick = e => {
      const g = e.target.closest('[data-go]'), rm = e.target.closest('[data-rm]');
      if (g) { const x = items[+g.dataset.go]; goTo(x.book, x.ch, x.v1); }
      if (rm) {
        const x = items[+rm.dataset.rm];
        if (x.k) { delete hl[x.k]; LS.set('hl', hl); } else { bm.splice(bm.indexOf(bm.find(b => b.ts === x.ts)), 1); LS.set('bm', bm); }
        renderSaved();
      }
    };
    // fill in verse text (from cache when possible)
    items.slice(0, 150).forEach(async (x, idx) => {
      try {
        const verses = await B.getPassage(x, settings.ver);
        const el = $(`[data-txt="${idx}"]`, box);
        if (el) el.innerHTML = verses.map(([, h]) => h).join(' ');
      } catch { /* offline: the reference alone is still useful */ }
    });
  }

  // =====================================================================
  // More: settings, offline downloads, backup
  // =====================================================================
  const vMore = $('#view-more');
  const dlState = {}; // id -> progress 0..1 while downloading
  function renderMore() {
    const readable = B.VERSIONS.filter(v => v.src !== 'link');
    vMore.innerHTML = `<header class="bar"><h1>${esc(t('more'))}</h1></header>
      <div class="page">
        <div class="section-title" style="margin-top:6px">${esc(t('language'))}</div>
        <div class="seg" role="group"><button data-lang="en" aria-pressed="${lang() === 'en'}">English</button><button data-lang="tl" aria-pressed="${lang() === 'tl'}">Filipino</button></div>

        <div class="section-title">${esc(t('display'))}</div>
        <div class="seg" role="group">${['light', 'sepia', 'dark'].map(x => `<button data-th="${x}" aria-pressed="${settings.theme === x}">${esc(t(x))}</button>`).join('')}</div>

        <div class="section-title" id="compare-sec">${esc(t('compareList'))}</div>
        <p class="small muted" style="margin:-2px 2px 10px">${esc(t('compareDesc'))}</p>
        <div class="chips">${B.VERSIONS.map(v => `<button class="chip" data-cmp="${v.id}" aria-pressed="${settings.compare.includes(v.id)}">${esc(v.label)}</button>`).join('')}</div>

        <div class="section-title">${esc(t('offlineT'))}</div>
        <p class="small muted" style="margin:-2px 2px 10px">${esc(t('offlineDesc'))}</p>
        <div class="list" id="dl-list">${readable.map(v => dlRow(v)).join('')}</div>

        <div class="section-title">${esc(t('backup'))}</div>
        <div class="list">
          <button class="row" id="bk-export">${I('download')}<span class="main t1">${esc(t('exportBk'))}</span></button>
          <button class="row" id="bk-import">${I('upload')}<span class="main t1">${esc(t('importBk'))}</span></button>
          <button class="row" id="bk-share">${I('share')}<span class="main t1">${esc(t('shareAll'))}</span></button>
          <input type="file" id="bk-file" accept="application/json,.json" hidden>
        </div>

        <div class="section-title">${esc(t('about'))}</div>
        <div class="card small"><b style="font-family:var(--serif);font-size:18px">Salita Bible</b><p class="muted" style="margin:6px 0 0">${esc(t('aboutText'))}</p>
          <p class="muted" style="margin:8px 0 0">${esc(t('nivNote'))}</p></div>
        <div style="height:24px"></div>
      </div>`;
    onScrollBar(vMore);
    $$('[data-lang]', vMore).forEach(b => b.onclick = () => { settings.lang = b.dataset.lang; saveSettings(); applyDisplay(); renderTabbar(); renderReaderShell(); loadChapter(); renderMore(); });
    $$('[data-th]', vMore).forEach(b => b.onclick = () => { settings.theme = b.dataset.th; saveSettings(); applyDisplay(); $$('[data-th]', vMore).forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $$('[data-cmp]', vMore).forEach(b => b.onclick = () => {
      const id = b.dataset.cmp, on = settings.compare.includes(id);
      settings.compare = on ? settings.compare.filter(x => x !== id) : B.VERSIONS.map(v => v.id).filter(x => x === id || settings.compare.includes(x));
      saveSettings(); b.setAttribute('aria-pressed', !on);
    });
    $('#dl-list').onclick = onDlClick;
    $('#bk-export').onclick = exportBackup;
    $('#bk-import').onclick = () => $('#bk-file').click();
    $('#bk-file').onchange = importBackup;
    $('#bk-share').onclick = () => { if (notes.length) shareText(notes.map(formatNote).join('\n\n— — —\n\n'), t('notesTitle')); };
  }
  function dlRow(v) {
    const p = dlState[v.id], done = B.isDownloaded(v.id);
    return `<div class="row" data-dl="${v.id}"><span class="ab">${esc(v.label)}</span>
      <span class="main"><span class="t1">${esc(v.name)}</span>${p != null ? `<div class="progress"><div style="width:${Math.round(p * 100)}%"></div></div>` : done ? `<div class="t2" style="color:var(--accent)">${I('checkc')} ${esc(t('downloaded'))}</div>` : ''}</span>
      ${p != null ? '' : done ? `<button class="btn danger sm" data-rmv="${v.id}">${esc(t('remove'))}</button>` : `<button class="btn ghost sm" data-get="${v.id}" aria-label="${esc(t('download'))} ${esc(v.label)}">${I('download')}</button>`}
    </div>`;
  }
  function refreshDlRow(id) {
    const row = $(`[data-dl="${id}"]`, vMore);
    if (row) row.outerHTML = dlRow(B.byId[id]);
  }
  async function onDlClick(e) {
    const get = e.target.closest('[data-get]'), rmv = e.target.closest('[data-rmv]');
    if (get) {
      const id = get.dataset.get;
      if (Object.keys(dlState).length) return; // one at a time keeps memory use low on older phones
      dlState[id] = 0; refreshDlRow(id);
      try {
        await B.downloadVersion(id, p => { dlState[id] = p; const bar = $(`[data-dl="${id}"] .progress > div`, vMore); if (bar) bar.style.width = Math.round(p * 100) + '%'; });
        delete dlState[id]; toast(`${B.byId[id].label} · ${t('downloaded')}`);
      } catch (err) {
        delete dlState[id];
        toast(err && err.message === 'unsupported' ? t('dlUnsupported') : t('dlFail'));
      }
      refreshDlRow(id);
    }
    if (rmv) { await B.removeVersion(rmv.dataset.rmv); refreshDlRow(rmv.dataset.rmv); }
  }

  async function exportBackup() {
    const data = JSON.stringify({ app: 'salita-bible', version: 1, exported: new Date().toISOString(), notes, highlights: hl, bookmarks: bm }, null, 1);
    const name = `salita-backup-${today()}.json`;
    if (isNative && FSmod && SharePlugin) {
      try {
        const res = await FSmod.Filesystem.writeFile({ path: name, data, directory: FSmod.Directory.Cache, encoding: FSmod.Encoding.UTF8 });
        await SharePlugin.share({ title: name, files: [res.uri], dialogTitle: t('exportBk') });
      } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast(t('dlFail')); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t('backupDone'));
  }
  async function importBackup(e) {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'salita-bible' || !Array.isArray(d.notes)) throw new Error('bad');
      let count = 0;
      for (const n of d.notes) {
        if (!n || !n.id) continue;
        const i = notes.findIndex(x => x.id === n.id);
        if (i < 0) { notes.push(n); count++; } else if ((n.updated || 0) > (notes[i].updated || 0)) { notes[i] = n; count++; }
      }
      hl = Object.assign({}, d.highlights || {}, hl);
      for (const b of d.bookmarks || []) if (!bm.some(x => x.ts === b.ts)) bm.push(b);
      saveNotes(); LS.set('hl', hl); LS.set('bm', bm);
      toast(t('restored', count));
    } catch { toast(t('badFile')); }
  }

  // =====================================================================
  // Android back button + boot
  // =====================================================================
  function handleBack() {
    if (sheets.length) { sheets[sheets.length - 1].close(); return; }
    if (!vEditor.hidden) { closeEditor(); return; }
    if (sel.size) { clearSelection(); return; }
    if (tab !== 'bible') { showTab('bible'); return; }
    if (AppPlugin) AppPlugin.exitApp();
  }
  if (AppPlugin) {
    AppPlugin.addListener('backButton', handleBack);
    // save whatever is being typed if the app is sent to the background
    AppPlugin.addListener('pause', () => { if (editing) commitNote(editing); });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') handleBack(); });
  window.addEventListener('pagehide', () => { if (editing) commitNote(editing); });

  applyDisplay();
  renderTabbar();
  renderReaderShell();
  loadChapter();
})();
