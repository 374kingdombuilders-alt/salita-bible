// Bible data layer: versions, reference parsing, chapter loading, offline cache, search.
(function () {
  'use strict';

  // src: 'bolls' = bolls.life API, 'getbible' = api.getbible.net, 'link' = opens YouVersion (not licensed for free apps)
  const VERSIONS = [
    { id: 'NKJV', label: 'NKJV', name: 'New King James Version', src: 'bolls' },
    { id: 'NIV', label: 'NIV', name: 'New International Version', src: 'link', yv: 111 },
    { id: 'NLT', label: 'NLT', name: 'New Living Translation', src: 'bolls' },
    { id: 'ESV', label: 'ESV', name: 'English Standard Version', src: 'bolls' },
    { id: 'KJV', label: 'KJV', name: 'King James Version', src: 'bolls' },
    { id: 'NASB', label: 'NASB', name: 'New American Standard Bible (1995)', src: 'bolls' },
    { id: 'AMP', label: 'AMP', name: 'Amplified Bible', src: 'bolls' },
    { id: 'MSG', label: 'MSG', name: 'The Message', src: 'bolls' },
    { id: 'CSB17', label: 'CSB', name: 'Christian Standard Bible', src: 'bolls' },
    { id: 'NET', label: 'NET', name: 'New English Translation', src: 'bolls' },
    { id: 'CEB', label: 'CEB', name: 'Common English Bible', src: 'bolls' },
    { id: 'GNTD', label: 'GNT', name: 'Good News Translation', src: 'bolls' },
    { id: 'CEVD', label: 'CEV', name: 'Contemporary English Version', src: 'bolls' },
    { id: 'ERV', label: 'ERV', name: 'Easy-to-Read Version', src: 'bolls' },
    { id: 'RSV', label: 'RSV', name: 'Revised Standard Version', src: 'bolls' },
    { id: 'LSB', label: 'LSB', name: 'Legacy Standard Bible', src: 'bolls' },
    { id: 'MEV', label: 'MEV', name: 'Modern English Version', src: 'bolls' },
    { id: 'BSB', label: 'BSB', name: 'Berean Standard Bible', src: 'bolls' },
    { id: 'WEB', label: 'WEB', name: 'World English Bible', src: 'bolls' },
    { id: 'ASV', label: 'ASV', name: 'American Standard Version (1901)', src: 'bolls' },
    { id: 'YLT', label: 'YLT', name: "Young's Literal Translation", src: 'bolls' },
    { id: 'ADB', label: 'ADB', name: 'Ang Dating Biblia (Tagalog, 1905)', src: 'getbible', gb: 'tagalog', lang: 'tl' }
  ];
  const byId = Object.fromEntries(VERSIONS.map(v => [v.id, v]));
  const BOOKS = window.BOOKS;

  // ---------- reference parsing ----------
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/^(iii|ii|i)(?=\s)/, m => ({ i: '1', ii: '2', iii: '3' })[m])
    .replace(/[\s.\-]+/g, '');
  const ALIAS = new Map();
  for (const b of BOOKS) {
    const keys = [b.en, b.tl, b.tl.replace(/\bmga\b\s*/i, '').replace(/\btaga-?/i, ''), b.code, ...b.abbr];
    for (const k of keys) { const n = norm(k); if (n && !ALIAS.has(n)) ALIAS.set(n, b); }
  }
  function findBook(name) {
    const k = norm(name);
    if (!k) return null;
    if (ALIAS.has(k)) return ALIAS.get(k);
    if (k.length < 3) return null;
    return BOOKS.find(b => norm(b.en).startsWith(k)) || BOOKS.find(b => norm(b.tl).startsWith(k)) || null;
  }

  // "John 3:16-18", "1 Cor 13", "Juan 3:16", "ps 23:1-3" -> {book, ch, v1, v2}
  function parseRef(str) {
    const m = String(str || '').trim().match(/^((?:[1-3]|i{1,3})?\s*[a-zA-ZÀ-ɏ][a-zA-ZÀ-ɏ.\- ]*?)\.?\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$/i);
    if (!m) return null;
    const book = findBook(m[1]);
    if (!book) return null;
    const ch = +m[2];
    if (ch < 1 || ch > book.chapters) return null;
    const v1 = m[3] ? +m[3] : null;
    const v2 = m[4] ? Math.max(+m[4], v1) : v1;
    return { book: book.n, ch, v1, v2 };
  }

  // Finds every reference in free text (sermon notes). Abbreviations need chapter:verse to count,
  // so ordinary words like "am 5" or "is 3" aren't mistaken for Amos or Isaiah.
  let refRegex = null;
  function buildRefRegex() {
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const flex = s => esc(s).replace(/^([1-3])\s*/, '$1\\s*').replace(/[\s-]+/g, '[\\s-]*');
    const full = new Set(), short = new Set();
    for (const b of BOOKS) {
      [b.en, b.tl, b.tl.replace(/^([1-3] )?Mga /, '$1')].forEach(n => full.add(flex(n)));
      if (b.en === 'Psalms') full.add('Psalm');
      b.abbr.filter(a => a.length >= 2).forEach(a => short.add(flex(a)));
    }
    const sort = set => [...set].sort((a, b) => b.length - a.length).join('|');
    refRegex = new RegExp(
      `(?<![\\w])(?:(${sort(full)})\\.?\\s*(\\d{1,3})(?:\\s*:\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?|(${sort(short)})\\.?\\s*(\\d{1,3})\\s*:\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)(?![\\w])`,
      'gi');
  }
  function findRefs(text) {
    if (!refRegex) buildRefRegex();
    const out = [], seen = new Set();
    for (const m of String(text || '').matchAll(refRegex)) {
      const r = parseRef(m[1] ? `${m[1]} ${m[2]}${m[3] ? ':' + m[3] : ''}${m[4] ? '-' + m[4] : ''}`
                              : `${m[5]} ${m[6]}:${m[7]}${m[8] ? '-' + m[8] : ''}`);
      if (!r) continue;
      const key = refKey(r);
      if (!seen.has(key)) { seen.add(key); out.push(r); }
    }
    return out;
  }
  const refKey = r => `${r.book}.${r.ch}.${r.v1 || ''}.${r.v2 || ''}`;

  function bookName(n, lang) { const b = BOOKS[n - 1]; return lang === 'tl' ? b.tl : b.en; }
  function refLabel(r, lang) {
    let s = `${bookName(r.book, lang)} ${r.ch}`;
    if (r.v1) s += `:${r.v1}${r.v2 && r.v2 !== r.v1 ? '-' + r.v2 : ''}`;
    return s;
  }
  function youVersionUrl(r, verId = 'NIV') {
    const v = byId[verId];
    const code = BOOKS[r.book - 1].code;
    return `https://www.bible.com/bible/${v.yv}/${code}.${r.ch}${r.v1 ? '.' + r.v1 + (r.v2 && r.v2 !== r.v1 ? '-' + r.v2 : '') : ''}.${verId}`;
  }

  // ---------- text cleanup ----------
  // Keeps <i>/<em>/<b> and words of Jesus, drops Strong's numbers, footnote markers and anything else.
  function clean(html) {
    let s = String(html || '')
      .replace(/<S>\d+<\/S>/gi, '')
      .replace(/<sup>[\s\S]*?<\/sup>/gi, '')
      .replace(/<br\s*\/?>/gi, ' ');
    const keep = [];
    s = s.replace(/<(\/?)(i|em|b|strong|J)>/gi, (_, close, tag) => {
      const t = tag === 'J' ? (close ? '</span>' : '<span class="j">') : `<${close}${tag.toLowerCase() === 'strong' ? 'b' : tag.toLowerCase() === 'em' ? 'i' : tag.toLowerCase()}>`;
      keep.push(t); return `\u0000${keep.length - 1}\u0000`;
    });
    s = s.replace(/<[^>]*>/g, '').replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z]+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
    return s.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  }
  function plain(html) {
    const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s{2,}/g, ' ').trim();
  }

  // ---------- IndexedDB chapter cache ----------
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open('salita', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('ch');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction('ch', mode);
      const out = fn(tx.objectStore('ch'));
      tx.oncomplete = () => res(out && 'result' in out ? out.result : out);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  }
  const cKey = (ver, book, ch) => `${ver}/${book}/${ch}`;
  const getCached = (ver, book, ch) => idb('readonly', s => s.get(cKey(ver, book, ch))).catch(() => undefined);
  const putCached = (ver, book, ch, verses) => idb('readwrite', s => { s.put(verses, cKey(ver, book, ch)); }).catch(() => {});

  // ---------- network ----------
  async function fetchRetry(url, tries = 3) {
    let last;
    for (let i = 0; i < tries; i++) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 20000);
      try {
        const r = await fetch(url, { signal: ctl.signal });
        if (r.ok) return r;
        last = new Error('HTTP ' + r.status);
        if (r.status < 500 && r.status !== 429) break;
      } catch (e) { last = e; } finally { clearTimeout(timer); }
      await new Promise(res => setTimeout(res, 700 * (i + 1)));
    }
    throw last;
  }

  const inflight = new Map();
  // Returns [[verseNumber, html], ...]
  async function getChapter(ver, book, ch) {
    const v = byId[ver];
    if (!v || v.src === 'link') throw new Error('unavailable');
    const cached = await getCached(ver, book, ch);
    if (cached) return cached;
    const key = cKey(ver, book, ch);
    if (inflight.has(key)) return inflight.get(key);
    const p = (async () => {
      let verses;
      if (v.src === 'bolls') {
        const data = await (await fetchRetry(`https://bolls.life/get-text/${v.id}/${book}/${ch}/`)).json();
        verses = data.map(x => [x.verse, clean(x.text)]);
      } else {
        const data = await (await fetchRetry(`https://api.getbible.net/v2/${v.gb}/${book}/${ch}.json`)).json();
        verses = data.verses.map(x => [x.verse, clean(x.text)]);
      }
      verses = verses.filter(x => x[1]);
      if (!verses.length) throw new Error('empty');
      putCached(ver, book, ch, verses);
      return verses;
    })().finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  async function getPassage(r, ver) {
    const verses = await getChapter(ver, r.book, r.ch);
    const sel = r.v1 ? verses.filter(([n]) => n >= r.v1 && n <= (r.v2 || r.v1)) : verses;
    return sel;
  }

  // ---------- offline downloads ----------
  const DL_KEY = 'salita.downloaded';
  const downloaded = () => { try { return JSON.parse(localStorage.getItem(DL_KEY)) || {}; } catch { return {}; } };
  const isDownloaded = ver => !!downloaded()[ver];
  function setDownloaded(ver, on) {
    const d = downloaded(); if (on) d[ver] = Date.now(); else delete d[ver];
    localStorage.setItem(DL_KEY, JSON.stringify(d));
  }

  async function readWithProgress(resp, onProgress) {
    const total = +resp.headers.get('content-length') || 0;
    if (!resp.body || !resp.body.getReader) return new Uint8Array(await resp.arrayBuffer());
    const reader = resp.body.getReader();
    const parts = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length;
      if (total) onProgress(Math.min(0.9, got / total * 0.9));
    }
    const out = new Uint8Array(got); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  // Minimal zip reader: first entry, via the central directory (the bolls zips use data descriptors).
  async function unzipFirst(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('bad zip');
    const cd = dv.getUint32(eocd + 16, true);
    const method = dv.getUint16(cd + 10, true);
    const csize = dv.getUint32(cd + 20, true);
    const lho = dv.getUint32(cd + 42, true);
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const data = buf.subarray(start, start + csize);
    if (method === 0) return new TextDecoder().decode(data);
    if (typeof DecompressionStream === 'undefined') throw new Error('unsupported');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).text();
  }

  async function downloadVersion(ver, onProgress = () => {}) {
    const v = byId[ver];
    const chapters = new Map(); // "book/ch" -> verses
    const add = (b, c, n, t) => {
      if (b < 1 || b > 66) return;
      const k = b + '/' + c;
      if (!chapters.has(k)) chapters.set(k, []);
      const txt = clean(t); if (txt) chapters.get(k).push([n, txt]);
    };
    onProgress(0.01);
    if (v.src === 'bolls') {
      const resp = await fetchRetry(`https://bolls.life/static/translations/${v.id}.zip`);
      const json = JSON.parse(await unzipFirst(await readWithProgress(resp, onProgress)));
      for (const x of json) add(x.book, x.chapter, x.verse, x.text);
    } else if (v.src === 'getbible') {
      const resp = await fetchRetry(`https://api.getbible.net/v2/${v.gb}.json`);
      const json = JSON.parse(new TextDecoder().decode(await readWithProgress(resp, onProgress)));
      for (const b of json.books) for (const c of b.chapters) for (const x of c.verses) add(b.nr, c.chapter, x.verse, x.text);
    } else throw new Error('unavailable');
    onProgress(0.93);
    if (chapters.size < 1000) throw new Error('incomplete');
    await idb('readwrite', s => {
      for (const [k, verses] of chapters) { const [b, c] = k.split('/'); s.put(verses.sort((a, z) => a[0] - z[0]), cKey(ver, b, c)); }
    });
    setDownloaded(ver, true);
    onProgress(1);
  }

  async function removeVersion(ver) {
    await idb('readwrite', s => { s.delete(IDBKeyRange.bound(ver + '/', ver + '/￿')); });
    setDownloaded(ver, false);
  }

  // ---------- search ----------
  // Downloaded versions are searched on the phone (works offline); others use the bolls.life search API.
  async function search(ver, query, page = 1) {
    const q = query.trim();
    const v = byId[ver];
    if (isDownloaded(ver)) {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const results = [];
      await idb('readonly', s => {
        const req = s.openCursor(IDBKeyRange.bound(ver + '/', ver + '/￿'));
        req.onsuccess = () => {
          const cur = req.result; if (!cur) return;
          const [, b, c] = cur.key.split('/');
          for (const [n, html] of cur.value) {
            const low = html.replace(/<[^>]+>/g, '').toLowerCase();
            if (words.every(w => low.includes(w))) results.push({ book: +b, ch: +c, verse: n, html });
          }
          cur.continue();
        };
      });
      results.sort((a, z) => a.book - z.book || a.ch - z.ch || a.verse - z.verse);
      return { results, total: results.length, more: false };
    }
    if (v.src !== 'bolls') { const e = new Error('needDownload'); e.code = 'needDownload'; throw e; }
    const limit = 40;
    const url = `https://bolls.life/v2/find/${v.id}?search=${encodeURIComponent(q)}&match_case=false&match_whole=false&limit=${limit}&page=${page}`;
    const data = await (await fetchRetry(url)).json();
    const results = (data.results || []).filter(x => x.book <= 66).map(x => ({
      book: x.book, ch: x.chapter, verse: x.verse,
      html: clean(String(x.text).replace(/<mark>/g, '<b>').replace(/<\/mark>/g, '</b>'))
    }));
    return { results, total: data.total || results.length, more: page * limit < (data.total || 0) };
  }

  window.Bible = {
    VERSIONS, byId, BOOKS, parseRef, findRefs, refKey, refLabel, bookName, youVersionUrl,
    getChapter, getPassage, plain, downloadVersion, removeVersion, isDownloaded, search
  };
})();
