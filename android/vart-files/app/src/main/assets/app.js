'use strict';
/* VArt Files — интерфейс. Java-часть доступна как window.VFA, события приходят в VF.ev(). */
const A = window.VFA || null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function J(s, d) { try { return JSON.parse(s); } catch (e) { return d; } }
const LS = localStorage;

let INFO = A ? J(A.info(), {}) : { home: '/storage/emulated/0', download: '/storage/emulated/0/Download', perm: true, sdk: 34 };
const P = {
  lang: LS.lang || 'auto', hidden: LS.hidden === '1', view: LS.view || 'grid', sort: LS.sort || 'name', desc: LS.desc === '1',
  trash: LS.trash !== '0', thumbs: LS.thumbs !== '0',
};
function saveP() { for (const k in P) LS[k] = typeof P[k] === 'boolean' ? (P[k] ? '1' : '0') : P[k]; }

/* ---------------- язык ---------------- */
let LANG = 'ru', LI = 0;
function setLang() {
  let l = P.lang === 'auto' ? (INFO.lang || 'ru') : P.lang;
  if (l === 'iw') l = 'he';
  if (!['ru', 'en', 'he'].includes(l)) l = l === 'uk' || l === 'be' || l === 'kk' ? 'ru' : 'en';
  LANG = l; LI = { ru: 0, en: 1, he: 2 }[l];
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
}
function t(k, ...a) { const r = T[k]; let s = r ? (r[LI] || r[0]) : k; a.forEach((v, i) => { s = s.split('%' + (i + 1)).join(v); }); return s; }

/* ---------------- форматы ---------------- */
function fmtSize(n) {
  if (n == null || n < 0) return '';
  const u = t('units').split(' '); let i = 0; let x = n;
  while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
  return (i ? x.toFixed(x < 10 ? 1 : 0) : x) + ' ' + u[i];
}
function fmtDate(ms) {
  if (!ms) return '';
  const d = new Date(ms), now = new Date();
  const loc = LANG === 'he' ? 'he-IL' : LANG === 'en' ? 'en-GB' : 'ru-RU';
  if (d.toDateString() === now.toDateString()) return t('today') + ' ' + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
function ext(n) { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; }
function base(p) { return p.split('/').pop(); }
function parent(p) { const i = p.lastIndexOf('/'); return i > 0 ? p.slice(0, i) : '/'; }
const CATS = ['img', 'vid', 'aud', 'doc', 'apk', 'zip', 'txt', 'other'];
const CAT_EM = { img: '🖼️', vid: '🎬', aud: '🎵', doc: '📄', apk: '📦', zip: '🗜️', txt: '📝', other: '📎' };
const CAT_COL = { img: 'var(--pink)', vid: 'var(--red)', aud: 'var(--lilac)', doc: 'var(--sky)', apk: 'var(--mint)', zip: 'var(--orange)', txt: '#fff', other: 'var(--gray)' };

/* ---------------- состояние ---------------- */
const S = {
  view: 'home', arg: null, items: [], sel: new Set(), selmode: false, clip: null, hist: [], vols: [], scan: null, scanAt: 0,
  scanning: false, stale: true, searchOp: null, net: null, netLog: [], apkCache: {},
};
const ops = {};
const fav = { get() { return J(LS.fav || '[]', []); }, has(p) { return this.get().includes(p); },
  toggle(p) { let l = this.get(); l = l.includes(p) ? l.filter((x) => x !== p) : [p].concat(l).slice(0, 40); LS.fav = JSON.stringify(l); } };

/* ---------------- мост ---------------- */
const VF = window.VF = {
  t,
  ev(o) { const f = ops[o.id]; if (f) f(o); },
  toast,
  back,
  key(k) { onKey(k); },
  onPerm(r) {
    INFO = J(A.info(), INFO);
    if (r === 'ok' && INFO.perm) { start(); return; }
    renderPerm(r);
  },
  onResume() {
    const was = INFO.perm, wasAll = INFO.allFiles, wasInst = INFO.canInstall;
    INFO = J(A.info(), INFO);
    if (!was && INFO.perm) { start(); return; }
    if (!INFO.perm) { renderPerm(); return; }
    if (wasAll !== INFO.allFiles || wasInst !== INFO.canInstall) { loadVols(); if (S.view === 'settings') render(); }
    if (S.pendingInstall && INFO.canInstall) { const p = S.pendingInstall; S.pendingInstall = null; doInstall(p); }
    if (S.view === 'dir') refresh(true);
  },
  onVolumes() { loadVols(); toast(t('volChanged')); if (S.view === 'home' || S.view === 'storage') render(); },
  onVoice(txt) { if (txt && S.voiceCb) S.voiceCb(txt); S.voiceCb = null; },
  onIncoming() { INFO = J(A.info(), INFO); showIncoming(); },
  onSendBack(dir, got) { if (got > 0 && dir) { S.stale = true; go('dir', dir); toast(t('sendGot', got)); } },
  onNetUpload(p) { S.netLog.unshift(p); S.stale = true; toast(t('netGot', base(p))); if (S.view === 'net') renderNetLog(); if (S.view === 'dir' && parent(p) === S.arg) refresh(true); },
  state() { return { view: S.view, arg: S.arg, items: S.items.length, sel: S.sel.size, clip: S.clip, layers: $('#layers').children.length, scan: !!S.scan, focus: document.activeElement && (document.activeElement.dataset.p || document.activeElement.textContent.slice(0, 40)) }; },
  // для автотестов
  go: (v, a) => go(v, a), sel: (paths) => { S.selmode = true; S.sel = new Set(paths); renderSel(); drawSelState(); },
  menuFor: (p) => openMenu([itemByPath(p) || { p, n: base(p), d: false }]),
  run: (spec) => runOp(spec, 'Test'),
  open: (p) => openItem(itemByPath(p) || { p, n: base(p), d: false, c: catOf(base(p)) }),
};

/* ---------------- всплывающее сообщение ---------------- */
let toastT;
function toast(s) { const e = $('#toast'); e.textContent = s; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3200); }

/* ---------------- навигация пультом ---------------- */
function topLayer() { const l = $('#layers').lastElementChild; if (l) return l; if (document.body.classList.contains('drawer')) return $('#side'); return document.body; }
const narrow = () => window.innerWidth < 720;
function focusables(root) {
  return $$('.f, button, input, select, textarea', root).filter((e) => {
    if (e.disabled || e.closest('[hidden]')) return false;
    if (root === document.body && e.closest('#layers')) return false;
    if (root === document.body && narrow() && e.closest('#side')) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}
function focusEl(e) {
  if (!e) return;
  e.focus({ preventScroll: true });
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function focusFirst(root) {
  root = root || topLayer();
  const pref = $('[data-autofocus]', root) || (root === document.body ? $('#view .it, #view .f, #view button, #view input') : null);
  focusEl(pref || focusables(root)[0]);
}
function move(dir) {
  const root = topLayer();
  const cur = document.activeElement;
  const list = focusables(root);
  if (!cur || cur === document.body || !list.includes(cur)) { focusFirst(root); return; }
  const a = cur.getBoundingClientRect();
  const ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
  let best = null, bs = Infinity;
  for (const e of list) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect();
    const bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2;
    let prim, sec, overlap;
    if (dir === 'down') { if (b.top < a.bottom - 6 && by <= ay + 2) continue; prim = Math.max(0, b.top - a.bottom); overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left); sec = Math.abs(bx - ax); }
    else if (dir === 'up') { if (b.bottom > a.top + 6 && by >= ay - 2) continue; prim = Math.max(0, a.top - b.bottom); overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left); sec = Math.abs(bx - ax); }
    else if (dir === 'right') { if (b.left < a.right - 6 && bx <= ax + 2) continue; prim = Math.max(0, b.left - a.right); overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); sec = Math.abs(by - ay); }
    else { if (b.right > a.left + 6 && bx >= ax - 2) continue; prim = Math.max(0, a.left - b.right); overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); sec = Math.abs(by - ay); }
    const s = prim + (overlap > 0 ? sec * 0.15 : sec * 2.2 + 40);
    if (s < bs) { bs = s; best = e; }
  }
  if (best) focusEl(best);
}
let enterT = null, enterLong = false, enterDown = false;
document.addEventListener('input', (e) => { if (e.target && e.target.dataset) e.target.dataset.typed = '1'; }, true);
document.addEventListener('keydown', (e) => {
  const k = e.key;
  const tgt = e.target;
  const typing = tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT');
  const arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  if (arrows[k]) {
    if (S.viewer && S.viewer.key && S.viewer.key(arrows[k], e)) { e.preventDefault(); return; }
    if (typing && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
    if (typing && tgt.tagName === 'TEXTAREA' && !e.altKey) {
      const v = tgt.value, pos = tgt.selectionStart;
      if (k === 'ArrowUp' && v.lastIndexOf('\n', pos - 1) >= 0) return;
      if (k === 'ArrowDown' && v.indexOf('\n', pos) >= 0) return;
    }
    e.preventDefault();
    move(arrows[k]);
    return;
  }
  if (k === 'Enter' && typing && tgt.tagName !== 'SELECT' && !tgt.dataset.typed) {
    tgt.dataset.typed = '1';
    if (INFO.tv) { e.preventDefault(); e.stopImmediatePropagation(); A.ime(); return; }
  }
  if (k === 'Enter' && !typing) {
    if (S.viewer && S.viewer.key && S.viewer.key('enter', e)) { e.preventDefault(); return; }
    e.preventDefault();
    if (e.repeat || enterDown) {
      if (!enterLong) { clearTimeout(enterT); enterLong = true; const el = document.activeElement; if (el && el.classList.contains('it')) longPress(el); }
      return;
    }
    enterLong = false;
    enterDown = true;
    clearTimeout(enterT);
    const el = document.activeElement;
    enterT = setTimeout(() => { enterLong = true; if (el && el.classList.contains('it')) longPress(el); }, 600);
    return;
  }
  if (k === 'Escape') { e.preventDefault(); back(); return; }
  if ((k === 'ContextMenu' || k === 'F10') && !typing) { e.preventDefault(); onKey('menu'); }
  if (k === 'Delete' && !typing) { e.preventDefault(); const it = focusedItems(); if (it.length) askDelete(it); }
}, true);
document.addEventListener('keyup', (e) => {
  if (e.key !== 'Enter') return;
  enterDown = false;
  const tgt = e.target;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT')) return;
  if (S.viewer && S.viewer.key && S.viewer.keyUp) return;
  clearTimeout(enterT);
  if (enterLong) { enterLong = false; return; }
  const el = document.activeElement;
  if (el && el !== document.body) { e.preventDefault(); el.click(); }
});
function onKey(k) {
  if (S.viewer && S.viewer.key && S.viewer.key(k)) return;
  if (k === 'menu') { if ($('#layers').children.length) return; const it = focusedItems(); if (it.length) openMenu(it); else moreMenu(); }
  else if (k === 'search') go('search', { root: S.view === 'dir' ? S.arg : INFO.home, q: '' });
  else if (k === 'info') { const it = focusedItems(); if (it.length === 1) showProps(it[0]); }
}
function focusedItems() {
  if (S.selmode && S.sel.size) return Array.from(S.sel).map(itemByPath).filter(Boolean);
  const e = document.activeElement;
  if (e && e.classList && e.classList.contains('it') && e.dataset.p) { const it = itemByPath(e.dataset.p); return it ? [it] : []; }
  return [];
}

/* ---------------- окна поверх ---------------- */
function layer(content, opts = {}) {
  const prevFocus = document.activeElement;
  const l = h('div', 'layer');
  l.appendChild(content);
  l._close = (v) => { l.remove(); if (opts.onClose) opts.onClose(v); if (prevFocus && document.contains(prevFocus)) focusEl(prevFocus); else focusFirst(); };
  l.addEventListener('click', (e) => { if (e.target === l && !opts.modal) l._close(null); });
  $('#layers').appendChild(l);
  setTimeout(() => focusFirst(l), 30);
  return l;
}
function closeTop(v) { const l = $('#layers').lastElementChild; if (l) { (l._close || (() => l.remove()))(v); return true; } return false; }
function dialog(title, text, buttons, extra) {
  return new Promise((res) => {
    const d = h('div', 'dlg');
    d.innerHTML = '<h3>' + esc(title) + '</h3>' + (text ? '<p>' + esc(text).replace(/\n/g, '<br>') + '</p>' : '');
    if (extra) d.appendChild(extra);
    const acts = h('div', 'acts');
    let l;
    buttons.forEach((b, i) => {
      const bt = h('button', 'btn ' + (b.cls || ''), esc(b.label));
      if (b.focus || (i === buttons.length - 1 && !buttons.some((x) => x.focus))) bt.dataset.autofocus = '1';
      bt.onclick = () => l._close(b.value);
      acts.appendChild(bt);
    });
    d.appendChild(acts);
    l = layer(d, { onClose: res });
  });
}
function prompt2(title, value, selBase) {
  return new Promise((res) => {
    const inp = h('input', 'inp'); inp.type = 'text'; inp.value = value || ''; inp.dataset.autofocus = '1';
    inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('spellcheck', 'false');
    const wrap = h('div'); wrap.appendChild(inp);
    let done = false;
    const p = dialog(title, '', [{ label: t('cancel'), value: null }, { label: 'OK', value: 'ok', cls: 'yel' }], wrap);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done = true; closeTop('ok'); } });
    setTimeout(() => {
      inp.focus();
      if (selBase) { const d = value.lastIndexOf('.'); inp.setSelectionRange(0, d > 0 ? d : value.length); } else inp.select();
    }, 60);
    p.then((v) => res(v === 'ok' || done ? inp.value.trim() : null));
  });
}

/* ---------------- фоновые операции с прогрессом ---------------- */
function runOp(spec, title, quiet) {
  return new Promise((res, rej) => {
    const id = A.op(JSON.stringify(spec));
    let dlg = null, bar, info;
    const timer = quiet ? null : setTimeout(() => {
      const d = h('div', 'dlg');
      d.innerHTML = '<h3>' + esc(title) + '</h3><div class="prog"><i></i></div><p class="pi hint">…</p>';
      const acts = h('div', 'acts');
      const c = h('button', 'btn red', esc(t('cancel'))); c.dataset.autofocus = '1';
      c.onclick = () => { A.cancel(id); c.disabled = true; c.textContent = t('cancelling'); };
      acts.appendChild(c); d.appendChild(acts);
      bar = $('.prog i', d); info = $('.pi', d);
      dlg = layer(d, { modal: true });
    }, 450);
    ops[id] = (o) => {
      if (o.state === 'run') {
        if (bar) bar.style.width = (o.total ? Math.min(100, o.done / o.total * 100) : 30) + '%';
        if (info) info.textContent = (o.total ? fmtSize(o.done) + ' / ' + fmtSize(o.total) : t('filesCount', o.files || 0)) + (o.cur ? ' · ' + o.cur : '');
        if (spec.onRun) spec.onRun(o);
        return;
      }
      clearTimeout(timer);
      delete ops[id];
      if (dlg && document.contains(dlg)) dlg.remove();
      if (o.state === 'done') res(o.result);
      else rej(o);
    };
  });
}
function opError(o, what) {
  if (o && o.state === 'cancelled') { toast(t('cancelled')); return; }
  const e = (o && o.error) || '';
  let msg = t('opFail', what);
  if (/into itself/.test(e)) msg = t('intoItself');
  else if (/ENOSPC|No space/i.test(e)) msg = t('noSpace');
  else if (/EACCES|EROFS|Permission|denied|Read-only|mkdir|delete/i.test(e)) msg = t('noWrite');
  dialog(t('oops'), msg + (e ? '\n\n' + e : ''), [{ label: 'OK', value: 1, cls: 'yel' }]);
}

/* ---------------- значки и элементы списка ---------------- */
function catOf(n) {
  const e = ext(n);
  const m = { img: 'jpg jpeg png gif webp bmp heic heif avif', vid: 'mp4 mkv webm avi mov 3gp m4v ts flv wmv mpg mpeg', aud: 'mp3 m4a aac ogg opus flac wav wma amr mid midi',
    apk: 'apk apks xapk', zip: 'zip rar 7z tar gz tgz bz2 xz jar obb', txt: 'txt md log json xml html htm css js ini cfg conf srt sub vtt m3u m3u8 yml yaml properties sh java py kt',
    doc: 'pdf doc docx xls xlsx ppt pptx odt ods odp rtf epub fb2 djvu csv' };
  for (const c of ['apk', 'img', 'vid', 'aud', 'txt', 'doc', 'zip']) if (m[c].split(' ').includes(e)) return c;
  return 'other';
}
function thumbUrl(p, s) { return '/thumb?s=' + (s || 256) + '&p=' + encodeURIComponent(p); }
function rawUrl(p) { return '/raw?p=' + encodeURIComponent(p); }
function iconEl(it) {
  const i = h('div', 'ic');
  if (it.d) {
    const n = it.n.toLowerCase();
    const c = /download|загруз/.test(n) ? 'c2' : /dcim|camera|picture|фото|photo/.test(n) ? 'c4' : /music|музык|movie|video|видео/.test(n) ? 'c3' : '';
    i.className = 'ic dir ' + c;
    const em = /download|загруз/.test(n) ? '↓' : /dcim|camera/.test(n) ? '◉' : /music|музык/.test(n) ? '♪' : /movie|video|видео/.test(n) ? '▶' : /vart send/.test(n) ? 'V' : '';
    i.innerHTML = '<div class="fo"><b>' + em + '</b></div>';
    return i;
  }
  const c = it.c || catOf(it.n);
  i.classList.add('c-' + c);
  const e = ext(it.n);
  i.innerHTML = '<span class="ex">' + esc(e ? e.slice(0, 5) : '•') + '</span>';
  if (P.thumbs && (c === 'img' || c === 'vid' || c === 'aud' || c === 'apk')) {
    if (c === 'apk') i.classList.add('apk');
    const im = new Image();
    im.loading = 'lazy'; im.decoding = 'async'; im.alt = '';
    im.onerror = () => im.remove();
    im.src = thumbUrl(it.p, c === 'apk' ? 128 : 256) + '&m=' + (it.m || 0);
    i.appendChild(im);
    if (c === 'vid') i.appendChild(h('span', 'play', '▶'));
  }
  return i;
}
function metaOf(it, mode) {
  if (mode === 'trash') return t('deletedAt', fmtDate(it.t)) + ' · ' + (it.origin ? parent(it.origin).replace(INFO.home, t('memShort')) : '');
  if (it.d) return it.k == null ? fmtDate(it.m) : (it.k < 0 ? t('noAccess') : t('itemsN', it.k));
  if (mode === 'search') return fmtSize(it.s) + ' · ' + parent(it.p).replace(INFO.home, t('memShort'));
  return fmtSize(it.s) + ' · ' + fmtDate(it.m);
}
function itemEl(it, mode) {
  const e = h('div', 'it f');
  e.tabIndex = -1;
  e.dataset.p = it.p;
  e.appendChild(iconEl(it));
  const tx = h('div', 'tx');
  tx.innerHTML = '<div class="nm">' + esc(it.n) + '</div><div class="mt">' + esc(metaOf(it, mode)) + '</div>';
  e.appendChild(tx);
  if (mode === 'apk' && S.apkCache[it.p]) { const st = apkState(S.apkCache[it.p]); e.appendChild(h('span', 'chip ' + st.c, esc(st.t))); }
  e.appendChild(h('span', 'ck', '✓'));
  if (fav.has(it.p)) e.appendChild(h('span', 'star', '★'));
  if (S.sel.has(it.p)) e.classList.add('sel');
  if (S.clip && S.clip.mode === 'move' && S.clip.paths.includes(it.p)) e.classList.add('cut');
  e.onclick = () => clickItem(it, mode);
  e.oncontextmenu = (ev) => { ev.preventDefault(); longPress(e); };
  return e;
}
function longPress(e) {
  const it = itemByPath(e.dataset.p);
  if (!it) return;
  if (S.view === 'trash') { trashMenu(it); return; }
  if (S.selmode) { openMenu(Array.from(S.sel).map(itemByPath).filter(Boolean).concat(S.sel.has(it.p) ? [] : [it])); return; }
  openMenu([it]);
}
function itemByPath(p) { return S.items.find((x) => x.p === p) || (S.extra || []).find((x) => x.p === p) || null; }
function clickItem(it, mode) {
  if (mode === 'trash') { trashMenu(it); return; }
  if (S.selmode) { toggleSel(it.p); return; }
  if (INFO.pick && !it.d) { A.pick(JSON.stringify([it.p])); return; }
  openItem(it);
}

/* ---------------- выбор нескольких ---------------- */
function toggleSel(p) {
  if (S.sel.has(p)) S.sel.delete(p); else S.sel.add(p);
  if (!S.sel.size && !INFO.pick) S.selmode = false;
  drawSelState();
  renderSel();
}
function drawSelState() {
  $('#view').classList.toggle('selmode', S.selmode);
  $$('#view .it').forEach((e) => e.classList.toggle('sel', S.sel.has(e.dataset.p)));
}
function exitSel() { S.selmode = false; S.sel.clear(); drawSelState(); renderSel(); }
function renderSel() {
  const b = $('#selbar');
  if (!S.selmode) { b.hidden = true; return; }
  b.hidden = false;
  b.innerHTML = '';
  b.appendChild(h('span', 'cnt', esc(t('selected', S.sel.size))));
  const items = () => Array.from(S.sel).map(itemByPath).filter(Boolean);
  const add = (label, cls, fn) => { const x = h('button', 'btn sm ' + cls, esc(label)); x.onclick = fn; b.appendChild(x); return x; };
  if (INFO.pick) { add(t('pickDone'), 'yel', () => A.pick(JSON.stringify(Array.from(S.sel)))); }
  else {
    add('☑ ' + t('selAll'), '', () => { S.items.forEach((i) => S.sel.add(i.p)); drawSelState(); renderSel(); });
    add('⧉ ' + t('copy'), 'yel', () => setClip('copy', items()));
    add('✂ ' + t('cut'), 'yel', () => setClip('move', items()));
    add('🗑 ' + t('delete'), 'red', () => askDelete(items()));
    add('🗜 ZIP', 'mint', () => askZip(items()));
    add('📡 ' + t('toSend'), 'lil', () => sendFiles(items()));
    add('⋯ ' + t('more'), '', () => openMenu(items()));
  }
  add('✕', 'ink', exitSel);
}

/* ---------------- буфер обмена ---------------- */
function setClip(mode, items) {
  if (!items.length) return;
  S.clip = { mode, paths: items.map((i) => i.p) };
  exitSel();
  renderClip();
  toast(t(mode === 'copy' ? 'clipCopied' : 'clipCut', items.length));
  $$('#view .it').forEach((e) => e.classList.toggle('cut', mode === 'move' && S.clip.paths.includes(e.dataset.p)));
}
function renderClip() {
  const c = $('#clip');
  if (!S.clip || S.view !== 'dir') { c.hidden = true; return; }
  c.hidden = false;
  c.innerHTML = '<span class="sp">📋 ' + esc(t(S.clip.mode === 'copy' ? 'clipBarCopy' : 'clipBarMove', S.clip.paths.length)) + '</span>';
  const p = h('button', 'btn sm ink', esc(t('pasteHere'))); p.onclick = paste; c.appendChild(p);
  const x = h('button', 'btn sm', esc(t('cancel'))); x.onclick = () => { S.clip = null; renderClip(); $$('#view .it.cut').forEach((e) => e.classList.remove('cut')); }; c.appendChild(x);
}
async function paste() {
  if (!S.clip || S.view !== 'dir') return;
  const c = S.clip;
  try {
    const made = await runOp({ type: c.mode, src: JSON.stringify(c.paths), dst: S.arg }, t(c.mode === 'copy' ? 'copying' : 'moving'));
    if (c.mode === 'move') S.clip = null;
    S.stale = true;
    renderClip();
    await refresh(true);
    toast(t('pasted', (made || []).length || c.paths.length));
    if (made && made[0]) { const e = $('#view .it[data-p="' + CSS.escape(made[0]) + '"]'); if (e) focusEl(e); }
  } catch (o) { opError(o, t('copy')); refresh(true); }
}

/* ---------------- действия ---------------- */
async function askDelete(items) {
  if (!items.length) return;
  const one = items.length === 1;
  const name = one ? '«' + items[0].n + '»' : t('objectsN', items.length);
  const bs = [{ label: t('cancel'), value: null }];
  bs.push({ label: '🔥 ' + t('deleteForever'), value: 'forever', cls: 'red' });
  if (P.trash) bs.push({ label: '🗑 ' + t('toTrash'), value: 'trash', cls: 'yel', focus: true });
  const v = await dialog(t('deleteQ', name), P.trash ? t('deleteText') : t('deleteText2'), bs);
  if (!v) return;
  try {
    await runOp({ type: v === 'trash' ? 'trash' : 'delete', src: JSON.stringify(items.map((i) => i.p)) }, t('deleting'));
    toast(v === 'trash' ? t('trashed', items.length) : t('deleted', items.length));
  } catch (o) { opError(o, t('delete')); }
  exitSel();
  S.stale = true;
  if (S.clip) { S.clip.paths = S.clip.paths.filter((p) => !items.some((i) => i.p === p)); if (!S.clip.paths.length) S.clip = null; renderClip(); }
  refresh(true);
}
async function askRename(it) {
  const n = await prompt2(t('rename'), it.n, !it.d);
  if (!n || n === it.n) return;
  const r = J(A.rename(it.p, n), {});
  if (!r.ok) { toast(r.error === 'exists' ? t('exists') : t('noWrite')); return; }
  if (fav.has(it.p)) { fav.toggle(it.p); fav.toggle(r.path); renderNav(); }
  await refresh(true);
  const e = $('#view .it[data-p="' + CSS.escape(r.path) + '"]'); if (e) focusEl(e);
}
async function askMkdir() {
  const n = await prompt2(t('newFolder'), t('newFolderName'));
  if (!n) return;
  const r = J(A.mkdir(S.arg, n), {});
  if (!r.ok) { toast(r.error === 'exists' ? t('exists') : t('noWrite')); return; }
  await refresh(true);
  const e = $('#view .it[data-p="' + CSS.escape(r.path) + '"]'); if (e) focusEl(e);
}
async function askNewFile() {
  const n = await prompt2(t('newFile'), t('newFileName'), true);
  if (!n) return;
  const r = J(A.newFile(S.arg, n), {});
  if (!r.ok) { toast(r.error === 'exists' ? t('exists') : t('noWrite')); return; }
  await refresh(true);
  openText({ p: r.path, n: base(r.path) }, true);
}
async function askZip(items) {
  if (!items.length) return;
  const def = (items.length === 1 ? items[0].n.replace(/\.[^.]+$/, '') : base(S.view === 'dir' ? S.arg : parent(items[0].p))) + '.zip';
  const n = await prompt2(t('zipName'), def, true);
  if (!n) return;
  const dst = S.view === 'dir' ? S.arg : parent(items[0].p);
  try {
    const out = await runOp({ type: 'zip', src: JSON.stringify(items.map((i) => i.p)), dst, name: n }, t('zipping'));
    exitSel(); S.stale = true;
    toast(t('zipDone', base(out)));
    if (S.view === 'dir') { await refresh(true); const e = $('#view .it[data-p="' + CSS.escape(out) + '"]'); if (e) focusEl(e); }
  } catch (o) { opError(o, 'ZIP'); }
}
async function doUnzip(it, dst) {
  try {
    const out = await runOp({ type: 'unzip', src: it.p, dst: dst || parent(it.p) }, t('unzipping'));
    S.stale = true;
    closeTop();
    toast(t('unzipDone'));
    go('dir', out);
  } catch (o) { opError(o, t('unzip')); }
}
async function showProps(it) {
  const pr = J(A.props(it.p), it);
  const d = h('div', 'dlg');
  d.innerHTML = '<h3>' + esc(it.n) + '</h3>';
  const kv = h('dl', 'kv');
  const row = (k, v) => { kv.insertAdjacentHTML('beforeend', '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>'); };
  row(t('pType'), it.d ? t('folder') : (pr.mime || '') + (ext(it.n) ? ' (.' + ext(it.n) + ')' : ''));
  row(t('pPlace'), parent(it.p));
  const szRow = it.d ? t('counting') : fmtSize(pr.s) + ' (' + (pr.s || 0).toLocaleString() + ' ' + t('bytes') + ')';
  row(t('pSize'), szRow);
  row(t('pDate'), new Date(pr.m || it.m).toLocaleString());
  if (pr.w) row(t('pDims'), pr.w + ' × ' + pr.h);
  if (it.d && pr.k != null) row(t('pItems'), String(pr.k));
  row(t('pWrite'), pr.write ? t('yes') : t('no'));
  d.appendChild(kv);
  const acts = h('div', 'acts');
  const ok = h('button', 'btn yel', 'OK'); ok.dataset.autofocus = '1'; acts.appendChild(ok); d.appendChild(acts);
  const l = layer(d); ok.onclick = () => l._close();
  if (it.d) {
    try {
      const r = await runOp({ type: 'size', src: JSON.stringify([it.p]) }, '', true);
      const dd = $$('dd', kv)[2]; if (dd) dd.textContent = fmtSize(r.size) + ' · ' + t('filesCount', r.files);
    } catch (e) { }
  }
}

/* ---------------- меню действий ---------------- */
function openMenu(items) {
  items = items.filter(Boolean);
  if (!items.length) return;
  const one = items.length === 1 ? items[0] : null;
  const d = h('div', 'dlg menu');
  const mh = h('div', 'mh');
  if (one) { mh.appendChild(iconEl(one)); mh.appendChild(h('b', '', esc(one.n))); }
  else mh.innerHTML = '<b>' + esc(t('objectsN', items.length)) + '</b>';
  d.appendChild(mh);
  const box = h('div', 'cols');
  d.appendChild(box);
  let l;
  const add = (em, label, fn, cls) => { const b = h('button', 'mi ' + (cls || ''), '<span class="em">' + em + '</span>' + esc(label)); b.onclick = () => { l._close(); setTimeout(fn, 20); }; box.appendChild(b); };
  if (one && !one.d) {
    add('▶', t('open'), () => openItem(one));
    add('↗', t('openWith'), () => openExternal(one, true));
  }
  if (one && one.d) add('▶', t('open'), () => go('dir', one.p));
  if (!INFO.pick) {
    add('☑', t('select'), () => { S.selmode = true; items.forEach((i) => S.sel.add(i.p)); drawSelState(); renderSel(); });
    add('⧉', t('copy'), () => setClip('copy', items));
    add('✂', t('cut'), () => setClip('move', items));
    if (one) add('✎', t('rename'), () => askRename(one));
    add('🗜', t('toZip'), () => askZip(items));
    if (one && !one.d && ext(one.n) === 'zip') add('📂', t('unzip'), () => doUnzip(one));
    if (one && !one.d && catOf(one.n) === 'apk') add('📦', t('install'), () => apkSheet(one));
    if (one && !one.d && catOf(one.n) === 'txt') add('✏️', t('edit'), () => openText(one, true));
    if (!items.some((i) => i.d)) add('📤', t('share'), () => A.share(JSON.stringify(items.map((i) => i.p))));
    if (!items.some((i) => i.d)) add('📡', t('toSend'), () => sendFiles(items));
    if (one) add(fav.has(one.p) ? '☆' : '★', fav.has(one.p) ? t('unfav') : t('fav'), () => { fav.toggle(one.p); renderNav(); refreshStars(); toast(fav.has(one.p) ? t('favAdded') : t('favRemoved')); });
    if (S.view !== 'dir' && one) add('📁', t('showInFolder'), () => go('dir', parent(one.p), true, one.p));
    if (one) add('ℹ', t('props'), () => showProps(one));
    add('🗑', t('delete'), () => askDelete(items), 'danger');
  }
  l = layer(d);
}
function refreshStars() { if (S.view === 'dir' || S.view === 'list' || S.view === 'search') renderList(); }
function moreMenu() {
  const d = h('div', 'dlg menu');
  d.innerHTML = '<div class="mh"><b>' + esc(t('menu')) + '</b></div>';
  const box = h('div', 'cols'); d.appendChild(box);
  let l;
  const add = (em, label, fn) => { const b = h('button', 'mi', '<span class="em">' + em + '</span>' + esc(label)); b.onclick = () => { l._close(); setTimeout(fn, 20); }; box.appendChild(b); };
  if (S.view === 'dir') {
    add('＋', t('newFolder'), askMkdir);
    add('📝', t('newFile'), askNewFile);
    add('☑', t('select'), () => { S.selmode = true; drawSelState(); renderSel(); });
    add('⇅', t('sort'), sortMenu);
    add(P.view === 'grid' ? '☰' : '▦', P.view === 'grid' ? t('asList') : t('asGrid'), toggleView);
    add(P.hidden ? '🙈' : '👁', P.hidden ? t('hideHidden') : t('showHidden'), () => { P.hidden = !P.hidden; saveP(); refresh(true); });
    add(fav.has(S.arg) ? '☆' : '★', fav.has(S.arg) ? t('unfav') : t('favFolder'), () => { fav.toggle(S.arg); renderNav(); toast(fav.has(S.arg) ? t('favAdded') : t('favRemoved')); });
    add('📥', t('receiveHere'), () => receiveHere(S.arg));
    add('🔍', t('searchHere'), () => go('search', { root: S.arg, q: '' }));
  }
  add('📶', t('wifi'), () => go('net'));
  add('⚙', t('settings'), () => go('settings'));
  l = layer(d);
}
function sortMenu() {
  const d = h('div', 'dlg menu');
  d.innerHTML = '<div class="mh"><b>' + esc(t('sort')) + '</b></div>';
  const box = h('div'); d.appendChild(box);
  let l;
  [['name', t('sName')], ['date', t('sDate')], ['size', t('sSize')], ['type', t('sType')]].forEach(([k, lb]) => {
    const on = P.sort === k;
    const b = h('button', 'mi', '<span class="em">' + (on ? (P.desc ? '↓' : '↑') : '') + '</span>' + esc(lb));
    if (on) b.dataset.autofocus = '1';
    b.onclick = () => { if (P.sort === k) P.desc = !P.desc; else { P.sort = k; P.desc = k === 'date' || k === 'size'; } saveP(); l._close(); sortItems(); renderList(); };
    box.appendChild(b);
  });
  l = layer(d);
}
function toggleView() { P.view = P.view === 'grid' ? 'list' : 'grid'; saveP(); renderTools(); renderList(); }

/* ---------------- открыть файл ---------------- */
function openItem(it) {
  if (it.d) { go('dir', it.p); return; }
  const c = it.c || catOf(it.n);
  const e = ext(it.n);
  if (c === 'img') return openImage(it);
  if (c === 'vid') return openVideo(it);
  if (c === 'aud') return openAudio(it);
  if (c === 'txt') return openText(it);
  if (c === 'apk' && e === 'apk') return apkSheet(it);
  if (e === 'zip' || e === 'jar') return zipSheet(it);
  openExternal(it, false);
}
function openExternal(it, chooser) {
  const r = A.open(it.p, !!chooser);
  if (r !== 'ok') {
    dialog(t('noApp'), t('noAppText', ext(it.n).toUpperCase() || it.n), [{ label: t('asText'), value: 'text' }, { label: 'OK', value: null, cls: 'yel' }]).then((v) => { if (v === 'text') openText(it); });
  }
}
function siblings(it, cat) { const l = S.items.filter((x) => !x.d && (x.c || catOf(x.n)) === cat); return l.some((x) => x.p === it.p) ? l : [it]; }

function viewerShell(it, light) {
  const v = h('div', 'viewer' + (light ? ' light' : ''));
  const bar = h('div', 'vbar');
  const bk = h('button', 'btn sm ' + (light ? '' : 'ink'), '← ' + esc(t('backBtn')));
  bk.onclick = () => closeViewer();
  bar.appendChild(bk);
  const tt = h('div', 'vt', esc(it.n)); bar.appendChild(tt);
  v.appendChild(bar);
  const stage = h('div', 'stage'); v.appendChild(stage);
  const l = h('div', 'layer'); l.style.padding = '0'; l.appendChild(v);
  l._close = () => { if (S.viewer && S.viewer.destroy) S.viewer.destroy(); S.viewer = null; l.remove(); focusFirst(); };
  $('#layers').appendChild(l);
  return { v, bar, stage, tt, l, bk };
}
function closeViewer() { closeTop(); }
function addBtn(parentEl, label, cls, fn) { const b = h('button', 'btn sm ' + (cls || ''), label); b.onclick = fn; parentEl.appendChild(b); return b; }

function openImage(it) {
  const list = siblings(it, 'img');
  let idx = Math.max(0, list.findIndex((x) => x.p === it.p)), zoom = 1, rot = 0, slide = null;
  const sh = viewerShell(it);
  const img = new Image(); sh.stage.appendChild(img);
  img.onerror = () => { if (img.src) toast(t('noPlay') + ' · ' + t('openWith')); };
  const cnt = h('span', 'chip'); sh.bar.appendChild(cnt);
  const bSlide = addBtn(sh.bar, '▶ ' + t('slideshow'), 'yel', () => toggleSlide());
  addBtn(sh.bar, '⟳', '', () => { rot = (rot + 90) % 360; apply(); });
  addBtn(sh.bar, '⋯', '', () => openMenu([list[idx]]));
  function apply() { img.style.transform = 'rotate(' + rot + 'deg) scale(' + zoom + ')'; }
  function show() {
    const x = list[idx]; zoom = 1; rot = 0; apply();
    img.src = rawUrl(x.p);
    sh.tt.textContent = x.n; cnt.textContent = (idx + 1) + ' / ' + list.length;
  }
  function step(d) { idx = (idx + d + list.length) % list.length; show(); }
  function toggleSlide() {
    if (slide) { clearInterval(slide); slide = null; bSlide.textContent = '▶ ' + t('slideshow'); A.keepScreen(false); }
    else { slide = setInterval(() => step(1), 4000); bSlide.textContent = '⏸ ' + t('stop'); A.keepScreen(true); }
  }
  let x0 = null;
  sh.stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  sh.stage.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); x0 = null; });
  S.viewer = {
    key(k) {
      const inBar = sh.bar.contains(document.activeElement);
      if (k === 'left' && !inBar) { step(LANG === 'he' ? 1 : -1); return true; }
      if (k === 'right' && !inBar) { step(LANG === 'he' ? -1 : 1); return true; }
      if (k === 'down' && inBar) { document.activeElement.blur(); return true; }
      if (k === 'up' && !inBar) { focusEl(sh.bk); return true; }
      if (k === 'enter' && !inBar) { zoom = zoom === 1 ? 2 : zoom === 2 ? 3 : 1; apply(); return true; }
      if (k === 'playpause') { toggleSlide(); return true; }
      if (k === 'next' || k === 'ff') { step(1); return true; }
      if (k === 'prev' || k === 'rew') { step(-1); return true; }
      if (k === 'menu') { openMenu([list[idx]]); return true; }
      return false;
    },
    destroy() { if (slide) { clearInterval(slide); A.keepScreen(false); } },
  };
  show();
  document.activeElement && document.activeElement.blur();
}

function fmtTime(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); const m = Math.floor(s / 60), x = s % 60, hh = Math.floor(m / 60); return (hh ? hh + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
function mediaControls(sh, media, onNext, onPrev) {
  const ctl = h('div', 'vctl');
  const bPrev = onPrev ? addBtn(ctl, '⏮', '', onPrev) : null;
  addBtn(ctl, '−10', '', () => { media.currentTime = Math.max(0, media.currentTime - 10); });
  const bPlay = addBtn(ctl, '⏸', 'yel', () => { if (media.paused) media.play(); else media.pause(); });
  addBtn(ctl, '+10', '', () => { media.currentTime = Math.min(media.duration || 0, media.currentTime + 10); });
  if (onNext) addBtn(ctl, '⏭', '', onNext);
  const seek = h('div', 'seek f', '<i></i>'); seek.tabIndex = -1; ctl.appendChild(seek);
  const tm = h('span', 'tm', '0:00'); ctl.appendChild(tm);
  const speeds = [1, 1.25, 1.5, 2, 0.75];
  let si = 0;
  const bSp = addBtn(ctl, '1×', '', () => { si = (si + 1) % speeds.length; media.playbackRate = speeds[si]; bSp.textContent = speeds[si] + '×'; });
  sh.v.appendChild(ctl);
  const upd = () => { const d = media.duration || 0; $('i', seek).style.width = (d ? media.currentTime / d * 100 : 0) + '%'; tm.textContent = fmtTime(media.currentTime) + ' / ' + fmtTime(d); };
  media.addEventListener('timeupdate', upd);
  media.addEventListener('loadedmetadata', upd);
  media.addEventListener('play', () => { bPlay.textContent = '⏸'; A.keepScreen(true); });
  media.addEventListener('pause', () => { bPlay.textContent = '▶'; A.keepScreen(false); });
  seek.addEventListener('click', (e) => { if (e.clientX && media.duration) { const r = seek.getBoundingClientRect(); let k = (e.clientX - r.left) / r.width; if (LANG === 'he') k = 1 - k; media.currentTime = k * media.duration; } });
  return { ctl, bPlay, seek, bPrev };
}
function openVideo(it) {
  const list = siblings(it, 'vid');
  let idx = Math.max(0, list.findIndex((x) => x.p === it.p));
  const sh = viewerShell(it);
  const v = document.createElement('video');
  v.autoplay = true; v.playsInline = true; v.preload = 'metadata';
  sh.stage.appendChild(v);
  addBtn(sh.bar, '↗ ' + t('otherPlayer'), '', () => openExternal(list[idx], true));
  const mc = mediaControls(sh, v, list.length > 1 ? () => step(1) : null, list.length > 1 ? () => step(-1) : null);
  function show() { const x = list[idx]; sh.tt.textContent = x.n; v.src = rawUrl(x.p); v.play().catch(() => { }); }
  function step(d) { idx = (idx + d + list.length) % list.length; show(); }
  v.addEventListener('ended', () => { if (list.length > 1 && idx < list.length - 1) step(1); });
  v.addEventListener('error', () => {
    dialog(t('noPlay'), t('noPlayText'), [{ label: t('cancel'), value: null }, { label: '↗ ' + t('otherPlayer'), value: 1, cls: 'yel' }]).then((r) => { if (r) openExternal(list[idx], true); });
  });
  let hideT;
  const showCtl = () => { mc.ctl.style.opacity = 1; sh.bar.style.opacity = 1; clearTimeout(hideT); hideT = setTimeout(() => { if (!v.paused && !mc.ctl.contains(document.activeElement) && !sh.bar.contains(document.activeElement)) { mc.ctl.style.opacity = 0; sh.bar.style.opacity = 0; } }, 3500); };
  v.addEventListener('play', showCtl);
  sh.v.addEventListener('mousemove', showCtl);
  sh.v.addEventListener('touchstart', showCtl, { passive: true });
  S.viewer = {
    key(k) {
      showCtl();
      const inUi = mc.ctl.contains(document.activeElement) || sh.bar.contains(document.activeElement);
      if (document.activeElement === mc.seek && (k === 'left' || k === 'right')) { const d = (k === 'right') !== (LANG === 'he') ? 10 : -10; v.currentTime = Math.max(0, v.currentTime + d); return true; }
      if (!inUi) {
        if (k === 'left' || k === 'rew') { v.currentTime = Math.max(0, v.currentTime - 10); return true; }
        if (k === 'right' || k === 'ff') { v.currentTime += 10; return true; }
        if (k === 'enter' || k === 'playpause') { if (v.paused) v.play(); else v.pause(); return true; }
        if (k === 'down' || k === 'up') { focusEl(mc.bPlay); return true; }
      }
      if (k === 'playpause') { if (v.paused) v.play(); else v.pause(); return true; }
      if (k === 'ff') { v.currentTime += 30; return true; }
      if (k === 'rew') { v.currentTime = Math.max(0, v.currentTime - 30); return true; }
      if (k === 'next' && list.length > 1) { step(1); return true; }
      if (k === 'prev' && list.length > 1) { step(-1); return true; }
      return false;
    },
    destroy() { v.pause(); v.removeAttribute('src'); v.load(); A.keepScreen(false); clearTimeout(hideT); },
  };
  show();
  document.activeElement && document.activeElement.blur();
}
function openAudio(it) {
  const list = siblings(it, 'aud');
  let idx = Math.max(0, list.findIndex((x) => x.p === it.p)), shuffle = false;
  const sh = viewerShell(it, true);
  sh.stage.remove();
  const box = h('div', 'audio');
  const cover = h('div', 'cover', '♪');
  const side = h('div', 'side');
  side.innerHTML = '<h2></h2><div class="hint"></div>';
  const pl = h('div', 'pl');
  box.appendChild(cover); box.appendChild(side);
  sh.v.appendChild(box);
  const a = new Audio(); a.autoplay = true;
  const mc = mediaControls(sh, a, () => step(1), () => step(-1));
  mc.ctl.style.background = 'var(--paper2)'; mc.ctl.style.borderTop = '3px solid var(--ink)';
  const bSh = addBtn(mc.ctl, '🔀', '', () => { shuffle = !shuffle; bSh.classList.toggle('ink', shuffle); });
  side.appendChild(pl);
  list.forEach((x, i) => { const b = h('button', 'f', (i + 1) + '. ' + esc(x.n)); b.onclick = () => { idx = i; show(); }; pl.appendChild(b); });
  function show() {
    const x = list[idx];
    $('h2', side).textContent = x.n.replace(/\.[^.]+$/, '');
    $('.hint', side).textContent = (idx + 1) + ' / ' + list.length + ' · ' + fmtSize(x.s);
    sh.tt.textContent = x.n;
    cover.innerHTML = '♪';
    const im = new Image(); im.onerror = () => im.remove(); im.src = thumbUrl(x.p, 512); cover.appendChild(im);
    $$('button', pl).forEach((b, i) => b.classList.toggle('on', i === idx));
    a.src = rawUrl(x.p); a.play().catch(() => { });
  }
  function step(d) { if (shuffle && list.length > 2) { let n; do { n = Math.floor(Math.random() * list.length); } while (n === idx); idx = n; } else idx = (idx + d + list.length) % list.length; show(); }
  a.addEventListener('ended', () => step(1));
  a.addEventListener('error', () => toast(t('noPlay')));
  S.viewer = {
    key(k) {
      if (k === 'playpause') { if (a.paused) a.play(); else a.pause(); return true; }
      if (k === 'next' || k === 'ff') { step(1); return true; }
      if (k === 'prev' || k === 'rew') { step(-1); return true; }
      return false;
    },
    destroy() { a.pause(); a.removeAttribute('src'); A.keepScreen(false); },
  };
  show();
  setTimeout(() => focusEl(mc.bPlay), 50);
}
function openText(it, edit) {
  const r = J(A.text(it.p), {});
  const sh = viewerShell(it, true);
  sh.stage.remove();
  if (!r.ok) { sh.v.appendChild(h('div', 'empty', esc(t('cantRead')))); S.viewer = {}; return; }
  let area;
  const pre = h('pre', 'textv f'); pre.tabIndex = -1; pre.textContent = r.text;
  sh.v.appendChild(pre);
  if (r.big) toast(t('bigText'));
  const bEdit = r.write && !r.big ? addBtn(sh.bar, '✏️ ' + t('edit'), 'yel', () => startEdit()) : null;
  function startEdit() {
    if (area) return;
    area = h('textarea', 'textv'); area.value = r.text; area.spellcheck = false;
    pre.replaceWith(area);
    if (bEdit) { bEdit.textContent = '💾 ' + t('save'); bEdit.onclick = save; }
    setTimeout(() => area.focus(), 50);
  }
  function save() {
    if (A.save(it.p, area.value)) { r.text = area.value; toast(t('saved')); S.stale = true; } else toast(t('noWrite'));
  }
  S.viewer = {
    key(k) {
      if (document.activeElement === pre && (k === 'up' || k === 'down')) { pre.scrollTop += (k === 'down' ? 1 : -1) * pre.clientHeight * 0.8; return true; }
      return false;
    },
    destroy() { if (area && area.value !== r.text) { if (A.save(it.p, area.value)) toast(t('saved')); } },
  };
  if (edit && bEdit) startEdit(); else setTimeout(() => focusEl(pre), 50);
}

/* ---------------- APK ---------------- */
function apkState(i) {
  if (!i || !i.ok) return { t: t('apkBad'), c: 'r' };
  if (!i.installed) return { t: t('apkNew'), c: 'b' };
  if (i.code > i.icode) return { t: t('apkUpdate', i.ver), c: 'y' };
  if (i.code === i.icode) return { t: t('apkSame'), c: 'g' };
  return { t: t('apkOlder'), c: 'r' };
}
function apkSheet(it) {
  const i = J(A.apk(it.p), {});
  S.apkCache[it.p] = i;
  const d = h('div', 'dlg');
  const top = h('div', 'apkv');
  const ic = iconEl(it); top.appendChild(ic);
  const st = apkState(i);
  const tx = h('div');
  tx.innerHTML = '<h3 style="margin:0">' + esc(i.ok ? i.label : it.n) + '</h3>' + (i.ok ? '<div class="hint">' + esc(i.pkg) + '</div><div style="margin-top:6px;font-weight:800">' + esc(t('version')) + ' ' + esc(i.ver) + ' · ' + esc(fmtSize(i.size)) + '</div>' : '')
    + '<div style="margin-top:6px"><span class="chip ' + st.c + '">' + esc(st.t) + '</span></div>';
  top.appendChild(tx);
  d.appendChild(top);
  if (i.ok && i.installed) d.appendChild(h('p', 'hint', esc(t('apkInstalledVer', i.iver))));
  if (!INFO.canInstall) d.appendChild(h('p', '', esc(t('apkPermHint'))));
  const acts = h('div', 'acts');
  let l;
  const add = (label, cls, fn, focus) => { const b = h('button', 'btn ' + cls, esc(label)); if (focus) b.dataset.autofocus = '1'; b.onclick = fn; acts.appendChild(b); };
  add(t('close'), '', () => l._close());
  if (i.ok && i.installed) add('🗑 ' + t('uninstall'), '', () => { A.uninstall(i.pkg); l._close(); });
  if (i.ok && i.installed) add('▶ ' + t('launch'), 'mint', () => { if (!A.launch(i.pkg)) toast(t('noLaunch')); l._close(); });
  if (i.ok) add('📦 ' + (i.installed ? (i.code > i.icode ? t('update') : t('reinstall')) : t('install')), 'yel', () => { l._close(); doInstall(it.p); }, true);
  d.appendChild(acts);
  l = layer(d);
}
function doInstall(p) {
  const r = A.install(p);
  if (r === 'perm') {
    S.pendingInstall = p;
    const d = h('div');
    d.innerHTML = '<ol class="steps"><li>' + esc(t('instStep1')) + '</li><li>' + esc(t('instStep2')) + '</li><li>' + esc(t('instStep3')) + '</li></ol>';
    dialog(t('instPermT'), t('instPermText'), [{ label: t('cancel'), value: null }, { label: t('openSettings'), value: 1, cls: 'yel' }], d).then((v) => { if (v) { if (!A.openInstallSettings()) toast(t('noSettings')); } else S.pendingInstall = null; });
  } else if (r === 'bad') toast(t('apkBad'));
  else toast(t('installing'));
}
VF.onInstalled = () => { S.apkCache = {}; if (S.view === 'apk') render(); };

function zipSheet(it) {
  const l0 = J(A.zipList(it.p), []);
  const d = h('div', 'dlg');
  d.innerHTML = '<h3>🗜 ' + esc(it.n) + '</h3><p class="hint">' + esc(t('zipInside', l0.length >= 500 ? '500+' : l0.length)) + '</p>';
  const box = h('div', 'list'); box.style.maxHeight = '40vh'; box.style.overflow = 'auto';
  l0.slice(0, 60).forEach((e) => { box.insertAdjacentHTML('beforeend', '<div style="font-weight:700;font-size:13.5px;padding:3px 0;border-bottom:1.5px dashed rgba(0,0,0,.2)">' + (e.d ? '📁 ' : '') + esc(e.n) + (e.d ? '' : ' <span class="hint">' + esc(fmtSize(e.s)) + '</span>') + '</div>'); });
  d.appendChild(box);
  const acts = h('div', 'acts');
  let l;
  const b1 = h('button', 'btn', esc(t('close'))); b1.onclick = () => l._close(); acts.appendChild(b1);
  const b2 = h('button', 'btn', '↗ ' + esc(t('openWith'))); b2.onclick = () => { l._close(); openExternal(it, true); }; acts.appendChild(b2);
  const b3 = h('button', 'btn yel', '📂 ' + esc(t('unzipHere'))); b3.dataset.autofocus = '1'; b3.onclick = () => doUnzip(it); acts.appendChild(b3);
  d.appendChild(acts);
  l = layer(d);
}

/* ---------------- VArt Send ---------------- */
function sendFiles(items) {
  const files = items.filter((i) => !i.d).map((i) => i.p);
  if (!files.length) { toast(t('sendNoFolders')); return; }
  exitSel();
  A.send('send', INFO.download + '/VArt Send', JSON.stringify(files));
}
function receiveHere(dir) { A.send('receive', dir, null); }

function showIncoming() {
  const b = $('#banner');
  if (!INFO.incoming) { if (b.dataset.kind === 'in') b.hidden = true; return; }
  b.dataset.kind = 'in';
  b.hidden = false;
  b.innerHTML = '<span class="sp">📨 ' + esc(t('incoming', INFO.incoming)) + '</span>';
  const s = h('button', 'btn sm ink', esc(t('saveHere')));
  s.onclick = async () => {
    const dst = S.view === 'dir' ? S.arg : INFO.download;
    try { const made = await runOp({ type: 'incoming', dst }, t('saving')); INFO.incoming = 0; b.hidden = true; toast(t('savedN', (made || []).length)); S.stale = true; go('dir', dst); }
    catch (o) { opError(o, t('save')); }
  };
  b.appendChild(s);
  const x = h('button', 'btn sm', esc(t('cancel'))); x.onclick = () => { b.hidden = true; INFO.incoming = 0; A.clearIncoming(); }; b.appendChild(x);
}

/* ---------------- переходы ---------------- */
function go(view, arg, push = true, focusPath) {
  if (push && (S.view !== view || JSON.stringify(S.arg) !== JSON.stringify(arg))) {
    const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.p : null;
    S.hist.push({ view: S.view, arg: S.arg, focus: f, scroll: $('#view').scrollTop });
    if (S.hist.length > 60) S.hist.shift();
  }
  if (S.searchOp && view !== 'search') { A.cancel(S.searchOp); S.searchOp = null; }
  if (S.view === 'net' && view !== 'net') { /* сервер продолжает работать, пока его не выключат */ }
  if (S.selmode && !INFO.pick) exitSel();
  while ($('#layers').children.length) closeTop();
  S.view = view; S.arg = arg; S.focusPath = focusPath || null;
  document.body.classList.remove('drawer');
  render();
}
function back() {
  if ($('#layers').children.length) { closeTop(); return true; }
  if (document.body.classList.contains('drawer')) { document.body.classList.remove('drawer'); return true; }
  if (S.selmode && !INFO.pick) { exitSel(); return true; }
  const prev = S.hist.pop();
  if (prev) {
    S.view = prev.view; S.arg = prev.arg; S.focusPath = prev.focus; S.restoreScroll = prev.scroll;
    render();
    return true;
  }
  if (S.view !== 'home') { S.view = 'home'; S.arg = null; render(); return true; }
  if (INFO.pick) { A.pick('[]'); return true; }
  return false;
}
function render() {
  if (!INFO.perm) { renderPerm(); return; }
  renderNav();
  renderTools();
  renderClip();
  renderSel();
  if (INFO.incoming) showIncoming();
  const v = $('#view');
  v.innerHTML = '';
  v.scrollTop = 0;
  v.classList.toggle('selmode', S.selmode);
  ({ home: renderHome, dir: renderDir, list: renderListView, search: renderSearch, trash: renderTrash, storage: renderStorage, apk: renderApk, net: renderNet, settings: renderSettings }[S.view] || renderHome)();
}

/* ---------------- боковое меню ---------------- */
function volLabel(v) { return v.primary ? t('internal') : v.usb ? t('usb') + (v.label && !/usb/i.test(v.label) ? ' · ' + v.label : '') : (v.label || t('sd')); }
function loadVols() { S.vols = J(A.volumes(), []); renderNav(); }
function renderNav() {
  const n = $('#nav');
  const keepFocus = n.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  n.innerHTML = '';
  const sec = (label) => n.appendChild(h('div', 'nh', esc(label)));
  const item = (key, em, label, on, fn, extra) => {
    const b = h('button', 'ni f' + (on ? ' on' : ''), '<span class="em">' + em + '</span><span class="nt">' + esc(label) + (extra || '') + '</span>');
    b.dataset.key = key;
    b.onclick = fn;
    n.appendChild(b);
    return b;
  };
  item('home', '🏠', t('home'), S.view === 'home', () => go('home'));
  sec(t('storage'));
  S.vols.forEach((v) => {
    const used = v.total ? (v.total - v.free) / v.total : 0;
    const on = S.view === 'dir' && S.arg && (S.arg === v.path || S.arg.startsWith(v.path + '/')) && !S.arg.startsWith(INFO.download);
    item('vol:' + v.path, v.primary ? '📱' : v.usb ? '🔌' : '💾', volLabel(v), on, () => go('dir', v.path),
      '<span class="bar"><i style="width:' + Math.round(used * 100) + '%"></i></span>');
  });
  sec(t('quick'));
  item('dl', '⬇️', t('downloads'), S.view === 'dir' && S.arg && S.arg.startsWith(INFO.download), () => go('dir', INFO.download));
  item('recent', '🕒', t('recent'), S.view === 'list' && S.arg === 'recent', () => go('list', 'recent'));
  item('apk', '📦', t('apks'), S.view === 'apk', () => go('apk'));
  for (const c of ['img', 'vid', 'aud', 'doc']) item('cat:' + c, CAT_EM[c], t('cat_' + c), S.view === 'search' && S.arg && S.arg.cat === c && S.arg.browse, () => go('search', { root: INFO.home, q: '', cat: c, browse: true }));
  const fl = fav.get();
  if (fl.length) {
    sec(t('favorites'));
    fl.slice(0, 10).forEach((p) => item('fav:' + p, '★', base(p) || p, S.view === 'dir' && S.arg === p, () => go(isDirPath(p) ? 'dir' : 'dir', isDirPath(p) ? p : parent(p), true, isDirPath(p) ? null : p)));
  }
  sec(t('tools'));
  item('search', '🔍', t('search'), S.view === 'search' && !(S.arg && S.arg.browse), () => go('search', { root: INFO.home, q: '' }));
  item('storage', '📊', t('analysis'), S.view === 'storage', () => go('storage'));
  item('send', '📡', 'VArt Send', false, () => receiveHere(S.view === 'dir' ? S.arg : INFO.download + '/VArt Send'));
  item('net', '📶', t('wifi'), S.view === 'net', () => go('net'), S.net ? ' <span class="nb">ON</span>' : '');
  item('trash', '🗑', t('trash'), S.view === 'trash', () => go('trash'));
  item('settings', '⚙', t('settings'), S.view === 'settings', () => go('settings'));
  if (keepFocus) { const e = $$('.ni', n).find((x) => x.dataset.key === keepFocus); if (e) e.focus({ preventScroll: true }); }
}
function isDirPath(p) { return !/\.[a-z0-9]{1,5}$/i.test(base(p)); }

/* ---------------- верхняя панель ---------------- */
function renderTools() {
  const c = $('#crumbs'), tl = $('#tools');
  c.innerHTML = ''; tl.innerHTML = '';
  $('#bUp').hidden = S.view !== 'dir' || !upPath();
  const tool = (txt, title, fn, on) => { const b = h('button', 'ib f' + (on ? ' on' : ''), txt); b.title = title; b.setAttribute('aria-label', title); b.onclick = fn; tl.appendChild(b); return b; };
  if (S.view === 'dir') {
    const parts = crumbParts(S.arg);
    parts.forEach((p, i) => {
      if (i) c.appendChild(h('span', 'sep', '›'));
      const b = h('button', 'cr f' + (i === parts.length - 1 ? ' last' : ''), esc(p.label));
      b.onclick = () => { if (p.path !== S.arg) go('dir', p.path); };
      c.appendChild(b);
    });
    setTimeout(() => { c.scrollLeft = LANG === 'he' ? -c.scrollWidth : c.scrollWidth; }, 0);
    tool('🔍', t('searchHere'), () => go('search', { root: S.arg, q: '' }));
    if (!narrow()) {
      tool('⇅', t('sort'), sortMenu);
      tool(P.view === 'grid' ? '☰' : '▦', P.view === 'grid' ? t('asList') : t('asGrid'), toggleView);
    }
    tool('☑', t('select'), () => { if (S.selmode) exitSel(); else { S.selmode = true; drawSelState(); renderSel(); } }, S.selmode);
    if (!narrow()) tool('＋', t('newFolder'), askMkdir);
    tool('⋮', t('menu'), moreMenu);
  } else {
    const titles = { home: t('home'), list: S.arg === 'recent' ? t('recent') : '', search: S.arg && S.arg.browse ? t('cat_' + S.arg.cat) : t('search'), trash: t('trash'), storage: t('analysis'), apk: t('apks'), net: t('wifi'), settings: t('settings') };
    c.appendChild(h('div', 'ttl', esc(titles[S.view] || 'VArt Files')));
    if (S.view === 'list' || S.view === 'search' || S.view === 'apk') tool(P.view === 'grid' ? '☰' : '▦', P.view === 'grid' ? t('asList') : t('asGrid'), toggleView);
    if (S.view === 'trash') tool('🧹', t('emptyTrash'), emptyTrash);
    tool('⋮', t('menu'), moreMenu);
  }
}
function rootOf(p) { let best = null; S.vols.forEach((v) => { if ((p === v.path || p.startsWith(v.path + '/')) && (!best || v.path.length > best.path.length)) best = v; }); return best; }
function upPath() { const r = rootOf(S.arg || ''); if (!S.arg || (r && S.arg === r.path)) return null; return parent(S.arg); }
function crumbParts(p) {
  const r = rootOf(p);
  const out = [];
  let start = '';
  if (r) { out.push({ label: volLabel(r), path: r.path }); start = r.path; }
  else out.push({ label: '/', path: '/' });
  const rest = p.slice(start.length).split('/').filter(Boolean);
  let acc = start;
  rest.forEach((s) => { acc += '/' + s; out.push({ label: s, path: acc }); });
  return out;
}
$('#bUp').onclick = () => { const u = upPath(); if (u) go('dir', u, true, S.arg); };
$('#bDrawer').onclick = () => { document.body.classList.toggle('drawer'); if (document.body.classList.contains('drawer')) setTimeout(() => focusEl($('#nav .ni.on') || $('#nav .ni')), 50); };
$('.logo').onclick = () => go('home');

/* ---------------- папка ---------------- */
function sortItems() {
  const k = P.sort, d = P.desc ? -1 : 1;
  const col = new Intl.Collator(LANG, { numeric: true, sensitivity: 'base' });
  S.items.sort((a, b) => {
    if (a.d !== b.d) return a.d ? -1 : 1;
    let r = 0;
    if (k === 'date') r = (a.m || 0) - (b.m || 0);
    else if (k === 'size') r = (a.d ? (a.k || 0) - (b.k || 0) : (a.s || 0) - (b.s || 0));
    else if (k === 'type') r = col.compare(ext(a.n), ext(b.n));
    if (!r) r = col.compare(a.n, b.n) * (k === 'name' ? 1 : d);
    return r * d;
  });
}
async function refresh(keepFocus) {
  if (S.view !== 'dir') { if (S.view === 'trash') render(); return; }
  const f = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.p : null;
  const st = $('#view').scrollTop;
  const r = J(A.list(S.arg, P.hidden), { items: [] });
  S.items = r.items || [];
  S.dirInfo = r;
  sortItems();
  renderList();
  $('#view').scrollTop = st;
  if (f) { const e = $('#view .it[data-p="' + CSS.escape(f) + '"]'); if (e) e.focus({ preventScroll: true }); }
}
function renderDir() {
  const r = J(A.list(S.arg, P.hidden), { items: [], error: 'denied' });
  S.items = r.items || [];
  S.dirInfo = r;
  sortItems();
  renderList();
  if (S.restoreScroll) { $('#view').scrollTop = S.restoreScroll; S.restoreScroll = 0; }
}
function renderList(mode) {
  const v = $('#view');
  mode = mode || S.listMode || '';
  const old = $('.grid, .list', v);
  const box = h('div', P.view === 'grid' ? 'grid' : 'list');
  if (S.view === 'dir' && S.dirInfo && S.dirInfo.error) {
    v.innerHTML = '';
    const e = h('div', 'empty', '<div class="big">' + esc(S.dirInfo.error === 'missing' ? t('missing') : t('denied')) + '</div>' + esc(S.dirInfo.error === 'missing' ? '' : t('deniedText')));
    if (S.dirInfo.error !== 'missing' && INFO.allFilesScreen && !INFO.allFiles) { const b = h('button', 'btn yel', esc(t('allFilesBtn'))); b.style.marginTop = '12px'; b.onclick = () => A.openAllFiles(); e.appendChild(h('br')); e.appendChild(b); }
    v.appendChild(e);
    return;
  }
  const MAX = 3000;
  S.items.slice(0, MAX).forEach((it) => box.appendChild(itemEl(it, mode)));
  if (old) old.replaceWith(box); else { $$('.empty', v).forEach((e) => e.remove()); v.appendChild(box); }
  if (!S.items.length && S.view === 'dir') {
    const e = h('div', 'empty', '<div class="big">' + esc(t('emptyFolder')) + '</div>' + esc(t('emptyFolderText')));
    const row = h('div', 'row'); row.style.justifyContent = 'center'; row.style.marginTop = '12px';
    const b1 = h('button', 'btn yel', '📥 ' + esc(t('receiveHere'))); b1.onclick = () => receiveHere(S.arg); row.appendChild(b1);
    if (S.clip) { const b2 = h('button', 'btn ink', esc(t('pasteHere'))); b2.onclick = paste; row.appendChild(b2); }
    e.appendChild(row);
    v.appendChild(e);
  }
  if (S.items.length > MAX) v.appendChild(h('p', 'hint', esc(t('tooMany', MAX))));
  drawSelState();
  if (S.focusPath) {
    const e = $('.it[data-p="' + CSS.escape(S.focusPath) + '"]', v);
    S.focusPath = null;
    if (e) { setTimeout(() => focusEl(e), 0); return; }
  }
  if (!$('#side').contains(document.activeElement) && !$('#top').contains(document.activeElement) || document.activeElement === document.body) setTimeout(() => { const f = $('.it', v) || $('button', v); if (f && !$('#layers').children.length) focusEl(f); }, 0);
}

/* ---------------- главная ---------------- */
function renderHome() {
  const v = $('#view');
  const hero = h('div', 'hero');
  const vc = h('div', 'card t1');
  vc.style.background = 'var(--paper2)';
  vc.innerHTML = '<h3>' + esc(t('storage')) + '</h3>';
  S.vols.forEach((vol) => {
    const used = vol.total - vol.free;
    const b = h('button', 'vol f');
    b.style.cssText = 'background:transparent;border:2.5px solid transparent;border-radius:14px;padding:6px 8px';
    let meter = '<div class="meter">';
    if (vol.primary && S.scan) {
      CATS.forEach((c) => { const s = S.scan.cats[c].s; if (s > 0) meter += '<i style="width:' + (s / vol.total * 100).toFixed(2) + '%;background:' + CAT_COL[c] + '"></i>'; });
      const known = CATS.reduce((a, c) => a + S.scan.cats[c].s, 0);
      const sys = Math.max(0, used - known);
      meter += '<i style="width:' + (sys / vol.total * 100).toFixed(2) + '%;background:var(--ink)"></i>';
    } else meter += '<i style="width:' + (used / vol.total * 100).toFixed(1) + '%;background:var(--red)"></i>';
    meter += '</div>';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;font-weight:800"><span>' + (vol.primary ? '📱 ' : vol.usb ? '🔌 ' : '💾 ') + esc(volLabel(vol)) + '</span><span>' + esc(t('freeOf', fmtSize(vol.free), fmtSize(vol.total))) + '</span></div>' + meter + (vol.write || vol.primary ? '' : '<div class="hint">' + esc(t('readOnlyVol')) + '</div>');
    b.onclick = () => go('dir', vol.path);
    vc.appendChild(b);
  });
  if (S.scan) {
    const lg = h('div', 'legend');
    CATS.forEach((c) => { if (S.scan.cats[c].s > 0) lg.insertAdjacentHTML('beforeend', '<span><b style="background:' + CAT_COL[c] + '"></b>' + esc(t('cat_' + c)) + '</span>'); });
    lg.insertAdjacentHTML('beforeend', '<span><b style="background:var(--ink)"></b>' + esc(t('cat_sys')) + '</span>');
    vc.appendChild(lg);
  }
  hero.appendChild(vc);
  const qc = h('div', 'card t2');
  qc.style.background = 'var(--mint)';
  qc.innerHTML = '<h3>' + esc(t('heroT')) + '</h3><p style="margin:4px 0 10px;font-weight:700">' + esc(t('heroText')) + '</p>';
  const qr = h('div', 'row');
  const q1 = h('button', 'btn ink', '📥 ' + esc(t('fromPhone'))); q1.onclick = () => receiveHere(INFO.download + '/VArt Send'); qr.appendChild(q1);
  const q2 = h('button', 'btn yel', '📶 ' + esc(t('wifi'))); q2.onclick = () => go('net'); qr.appendChild(q2);
  const q3 = h('button', 'btn', '🔍 ' + esc(t('search'))); q3.onclick = () => go('search', { root: INFO.home, q: '' }); qr.appendChild(q3);
  qc.appendChild(qr);
  hero.appendChild(qc);
  v.appendChild(hero);
  if (INFO.pick) { $('#banner').hidden = false; $('#banner').dataset.kind = 'pick'; $('#banner').innerHTML = '<span class="sp">👆 ' + esc(t('pickBanner')) + '</span>'; }

  secTitle(v, '01', t('categories'));
  const tiles = h('div', 'tiles');
  const tileDefs = [['dl', '⬇️', t('downloads'), 'var(--sky)'], ['img', CAT_EM.img, t('cat_img'), 'var(--pink)'], ['vid', CAT_EM.vid, t('cat_vid'), 'var(--red)'], ['aud', CAT_EM.aud, t('cat_aud'), 'var(--lilac)'],
    ['doc', CAT_EM.doc, t('cat_doc'), 'var(--paper2)'], ['apk', CAT_EM.apk, t('apks'), 'var(--mint)'], ['zip', CAT_EM.zip, t('cat_zip'), 'var(--orange)'], ['trash', '🗑', t('trash'), 'var(--gray)']];
  tileDefs.forEach(([k, em, label, bg]) => {
    const b = h('button', 'tile f');
    b.dataset.key = 'tile:' + k;
    b.style.background = bg;
    let meta = S.scan ? '' : (S.scanning ? t('counting') : '');
    if (S.scan && S.scan.cats[k]) meta = t('filesCount', S.scan.cats[k].n) + ' · ' + fmtSize(S.scan.cats[k].s);
    if (k === 'apk' && S.scan) meta = t('filesCount', S.scan.apks.length);
    if (k === 'dl') meta = t('folder');
    if (k === 'trash') meta = t('trashHint');
    b.innerHTML = '<span class="te">' + em + '</span><div><div class="tn">' + esc(label) + '</div><div class="tm">' + esc(meta) + '</div></div>';
    b.onclick = () => { if (k === 'dl') go('dir', INFO.download); else if (k === 'apk') go('apk'); else if (k === 'trash') go('trash'); else go('search', { root: INFO.home, q: '', cat: k, browse: true }); };
    tiles.appendChild(b);
  });
  v.appendChild(tiles);

  if (S.scan && S.scan.recent.length) {
    secTitle(v, '02', t('recent'), () => go('list', 'recent'));
    const row = h('div', 'hrow');
    S.extra = S.scan.recent;
    S.scan.recent.slice(0, 16).forEach((it) => row.appendChild(itemEl(it)));
    v.appendChild(row);
  }
  const fl = fav.get();
  if (fl.length) {
    secTitle(v, S.scan && S.scan.recent.length ? '03' : '02', t('favorites'));
    const row = h('div', 'hrow');
    S.extra = (S.extra || []).slice();
    fl.forEach((p) => {
      const isDir = isDirPath(p);
      const it = { p, n: base(p), d: isDir, c: isDir ? null : catOf(base(p)) };
      S.extra.push(it);
      const e = itemEl(it);
      e.onclick = () => (isDir ? go('dir', p) : go('dir', parent(p), true, p));
      row.appendChild(e);
    });
    v.appendChild(row);
  }
  const tip = h('div', 'card');
  tip.style.cssText = 'margin-top:22px;background:var(--lilac)';
  tip.innerHTML = '<b>🎮 ' + esc(t('remoteTipT')) + '</b> ' + esc(INFO.tv ? t('remoteTip') : t('touchTip'));
  v.appendChild(tip);
  if (S.stale || !S.scan) scanNow();
  setTimeout(() => { if (!$('#layers').children.length && (document.activeElement === document.body || !document.activeElement)) focusEl($('.tile', v)); }, 0);
}
function secTitle(v, num, title, more) {
  const s = h('div', 'sec', '<span class="num">' + num + '</span><h2>' + esc(title) + '</h2>');
  if (more) { const b = h('button', 'btn sm', esc(t('all')) + ' →'); b.onclick = more; s.appendChild(b); }
  v.appendChild(s);
}
async function scanNow() {
  if (S.scanning) return;
  S.scanning = true;
  try {
    const r = await runOp({ type: 'scan', root: INFO.home }, '', true);
    S.scan = r; S.scanAt = Date.now(); S.stale = false;
    if (S.view === 'home' || S.view === 'storage' || S.view === 'apk' || (S.view === 'list' && S.arg === 'recent')) {
      const f = document.activeElement;
      const key = f && (f.dataset.p || f.dataset.key || f.textContent);
      const st = $('#view').scrollTop;
      render();
      $('#view').scrollTop = st;
      if (key) { const e = $$('#app .f, #app button').find((x) => (x.dataset.p || x.dataset.key || x.textContent) === key); if (e) e.focus({ preventScroll: true }); else if (S.view === 'home') focusEl($('#view .tile')); }
    }
  } catch (e) { }
  S.scanning = false;
}

/* ---------------- списки: недавние ---------------- */
function renderListView() {
  if (!S.scan) { $('#view').appendChild(h('div', 'empty', '<div class="big">' + esc(t('counting')) + '</div>')); scanNow(); return; }
  S.items = S.scan.recent.slice();
  S.listMode = 'search';
  renderList('search');
  S.listMode = '';
}

/* ---------------- поиск ---------------- */
function renderSearch() {
  const a = S.arg || { root: INFO.home, q: '' };
  const v = $('#view');
  if (!a.browse) {
    const box = h('div', 'sbox');
    const inp = h('input', 'inp'); inp.type = 'search'; inp.placeholder = t('searchPh'); inp.value = a.q || '';
    inp.setAttribute('enterkeyhint', 'search');
    box.appendChild(inp);
    const go1 = h('button', 'btn red', esc(t('find'))); box.appendChild(go1);
    if (INFO.voice) { const vb = h('button', 'btn pink', '🎤'); vb.onclick = () => { S.voiceCb = (txt) => { inp.value = txt; run(); }; A.voice(LANG === 'he' ? 'he-IL' : LANG === 'en' ? 'en-US' : 'ru-RU'); }; box.appendChild(vb); }
    v.appendChild(box);
    const chips = h('div', 'chips');
    const scopes = [{ k: 'here', l: t('scopeHere', base(a.root0 || a.root) || '/'), root: a.root0 || a.root }].concat(S.vols.map((x) => ({ k: x.path, l: volLabel(x), root: x.path })));
    const seen = new Set();
    scopes.forEach((s) => {
      if (seen.has(s.root)) return; seen.add(s.root);
      const b = h('button', 'btn sm' + (a.root === s.root ? ' on' : ''), esc(s.l)); b.onclick = () => { a.root0 = a.root0 || a.root; a.root = s.root; $$('.btn', chips).forEach((x) => x.classList.remove('on')); b.classList.add('on'); run(); };
      chips.appendChild(b);
    });
    v.appendChild(chips);
    const cats = h('div', 'chips');
    [['', t('all')]].concat(['img', 'vid', 'aud', 'doc', 'apk', 'zip'].map((c) => [c, t('cat_' + c)])).forEach(([c, l]) => {
      const b = h('button', 'btn sm' + ((a.cat || '') === c ? ' on' : ''), esc(l)); b.onclick = () => { a.cat = c; $$('.btn', cats).forEach((x) => x.classList.remove('on')); b.classList.add('on'); run(); };
      cats.appendChild(b);
    });
    v.appendChild(cats);
    let deb;
    inp.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { if (inp.value.trim().length >= 2) run(); }, 500); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); inp.blur(); } });
    go1.onclick = run;
    function run() { a.q = inp.value.trim(); if (!a.q && !a.cat) return; startSearch(a); }
    setTimeout(() => { if (!a.q) focusEl(inp); }, 30);
  }
  const st = h('p', 'hint st'); v.appendChild(st);
  S.items = [];
  v.appendChild(h('div', P.view === 'grid' ? 'grid' : 'list'));
  if (a.q || a.cat) startSearch(a);
}
function startSearch(a) {
  if (S.searchOp) A.cancel(S.searchOp);
  const v = $('#view');
  S.items = [];
  const st = $('.st', v);
  let box = $('.grid, .list', v);
  box.innerHTML = '';
  st.textContent = t('searching');
  const id = A.op(JSON.stringify({ type: 'search', root: a.root, q: a.q || '', cat: a.cat || '', hidden: P.hidden }));
  S.searchOp = id;
  let firstFocus = !!a.browse;
  ops[id] = (o) => {
    if (S.searchOp !== id) return;
    box = $('.grid, .list', $('#view'));
    if (!box) return;
    (o.items || []).forEach((it) => { S.items.push(it); box.appendChild(itemEl(it, 'search')); });
    if (firstFocus && S.items.length) { firstFocus = false; const e = $('.it', box); if (e && !$('#layers').children.length) focusEl(e); }
    if (o.state === 'done') {
      delete ops[id]; S.searchOp = null;
      st.textContent = S.items.length ? t('found', S.items.length) + (o.limit ? ' ' + t('limitHit') : '') : t('nothing');
      if (a.browse) { P.sort = P.sort || 'date'; const bySort = P.sort; P.sort = 'date'; const d0 = P.desc; P.desc = true; sortItems(); P.sort = bySort; P.desc = d0; S.listMode = 'search'; renderList('search'); S.listMode = ''; }
    } else st.textContent = t('searchingN', S.items.length);
  };
}

/* ---------------- корзина ---------------- */
function renderTrash() {
  const v = $('#view');
  S.items = J(A.trashList(), []).sort((a, b) => b.t - a.t);
  const total = S.items.reduce((s, x) => s + (x.s || 0), 0);
  v.appendChild(h('p', 'hint', esc(t('trashInfo', S.items.length, fmtSize(total)))));
  if (!S.items.length) { v.appendChild(h('div', 'empty', '<div class="big">🧹 ' + esc(t('trashEmpty')) + '</div>' + esc(t('trashEmptyText')))); return; }
  S.listMode = 'trash';
  renderList('trash');
  S.listMode = '';
}
function trashMenu(it) {
  const d = h('div', 'dlg menu');
  d.innerHTML = '<div class="mh"></div>';
  $('.mh', d).appendChild(iconEl(it)); $('.mh', d).appendChild(h('b', '', esc(it.n)));
  d.appendChild(h('p', 'hint', esc(t('wasIn', it.origin ? parent(it.origin) : '?'))));
  let l;
  const add = (em, label, fn, cls) => { const b = h('button', 'mi ' + (cls || ''), '<span class="em">' + em + '</span>' + esc(label)); b.onclick = () => { l._close(); setTimeout(fn, 20); }; d.appendChild(b); };
  add('↩', t('restore'), async () => { try { await runOp({ type: 'restore', src: JSON.stringify([it.slot]) }, t('restoring')); toast(t('restored')); S.stale = true; render(); } catch (o) { opError(o, t('restore')); } });
  add('🔥', t('deleteForever'), async () => {
    const ok = await dialog(t('deleteQ', '«' + it.n + '»'), t('foreverText'), [{ label: t('cancel'), value: null, focus: true }, { label: t('deleteForever'), value: 1, cls: 'red' }]);
    if (!ok) return;
    try { await runOp({ type: 'purgeSlots', src: JSON.stringify([it.slot]) }, t('deleting')); render(); } catch (o) { opError(o, t('delete')); }
  }, 'danger');
  l = layer(d);
}
async function emptyTrash() {
  const ok = await dialog(t('emptyTrashQ'), t('foreverText'), [{ label: t('cancel'), value: null, focus: true }, { label: t('emptyTrash'), value: 1, cls: 'red' }]);
  if (!ok) return;
  try { await runOp({ type: 'emptyTrash' }, t('deleting')); toast(t('trashCleared')); S.stale = true; render(); } catch (o) { opError(o, t('delete')); }
}

/* ---------------- анализ памяти ---------------- */
function renderStorage() {
  const v = $('#view');
  S.vols.forEach((vol, i) => {
    const c = h('div', 'card ' + (i % 2 ? 't2' : 't1'));
    c.style.marginBottom = '14px';
    const used = vol.total - vol.free;
    c.innerHTML = '<h3>' + (vol.primary ? '📱 ' : vol.usb ? '🔌 ' : '💾 ') + esc(volLabel(vol)) + '</h3><div class="big">' + esc(fmtSize(used)) + ' <span style="font-size:15px;opacity:.6">/ ' + esc(fmtSize(vol.total)) + '</span></div>';
    let meter = '<div class="meter">';
    if (vol.primary && S.scan) {
      CATS.forEach((k) => { const s = S.scan.cats[k].s; if (s > 0) meter += '<i style="width:' + (s / vol.total * 100).toFixed(2) + '%;background:' + CAT_COL[k] + '"></i>'; });
      const known = CATS.reduce((a, k) => a + S.scan.cats[k].s, 0);
      meter += '<i style="width:' + (Math.max(0, used - known) / vol.total * 100).toFixed(2) + '%;background:var(--ink)"></i>';
    } else meter += '<i style="width:' + (used / vol.total * 100).toFixed(1) + '%;background:var(--red)"></i>';
    c.insertAdjacentHTML('beforeend', meter + '</div><div class="hint">' + esc(t('freeOf', fmtSize(vol.free), fmtSize(vol.total))) + '</div>');
    if (vol.primary && S.scan) {
      const tb = h('div', 'kv'); tb.style.marginTop = '10px';
      CATS.forEach((k) => { const x = S.scan.cats[k]; if (x.n) tb.insertAdjacentHTML('beforeend', '<dt>' + CAT_EM[k] + ' ' + esc(t('cat_' + k)) + '</dt><dd>' + esc(fmtSize(x.s)) + ' · ' + esc(t('filesCount', x.n)) + '</dd>'); });
      const known = CATS.reduce((a, k) => a + S.scan.cats[k].s, 0);
      tb.insertAdjacentHTML('beforeend', '<dt>⚙ ' + esc(t('cat_sys')) + '</dt><dd>' + esc(fmtSize(Math.max(0, used - known))) + '</dd>');
      c.appendChild(tb);
    }
    const b = h('button', 'btn sm', esc(t('openVol'))); b.style.marginTop = '10px'; b.onclick = () => go('dir', vol.path); c.appendChild(b);
    v.appendChild(c);
  });
  if (!S.scan) { v.appendChild(h('p', 'hint', esc(t('counting')))); scanNow(); return; }
  secTitle(v, '01', t('bigFiles'));
  v.appendChild(h('p', 'hint', esc(t('bigFilesHint'))));
  S.items = S.scan.big.slice();
  const box = h('div', 'list');
  S.items.forEach((it) => box.appendChild(itemEl(it, 'search')));
  v.appendChild(box);
  const rs = h('div', 'row'); rs.style.marginTop = '16px';
  const rb = h('button', 'btn yel', '↻ ' + esc(t('rescan'))); rb.onclick = () => { S.scan = null; render(); }; rs.appendChild(rb);
  v.appendChild(rs);
}

/* ---------------- APK ---------------- */
function renderApk() {
  const v = $('#view');
  if (!INFO.canInstall) {
    const c = h('div', 'card'); c.style.cssText = 'background:var(--yellow);margin-bottom:14px';
    c.innerHTML = '<b>' + esc(t('apkPermHint')) + '</b> ';
    const b = h('button', 'btn sm ink', esc(t('openSettings'))); b.onclick = () => { if (!A.openInstallSettings()) toast(t('noSettings')); }; c.appendChild(b);
    v.appendChild(c);
  }
  if (!S.scan) { v.appendChild(h('div', 'empty', '<div class="big">' + esc(t('counting')) + '</div>')); scanNow(); return; }
  S.items = S.scan.apks.slice();
  if (!S.items.length) { v.appendChild(h('div', 'empty', '<div class="big">📦 ' + esc(t('noApk')) + '</div>' + esc(t('noApkText')))); return; }
  S.items.slice(0, 80).forEach((it) => { if (!S.apkCache[it.p]) S.apkCache[it.p] = J(A.apk(it.p), {}); });
  const dups = S.items.filter((it) => { const i = S.apkCache[it.p]; return i && i.ok && i.installed && i.code <= i.icode; });
  v.appendChild(h('p', 'hint', esc(t('apkInfo', S.items.length))));
  if (dups.length) {
    const c = h('div', 'card'); c.style.cssText = 'background:var(--mint);margin-bottom:12px';
    c.innerHTML = '<b>🧹 ' + esc(t('apkClean', dups.length, fmtSize(dups.reduce((s, x) => s + x.s, 0)))) + '</b> ';
    const b = h('button', 'btn sm ink', esc(t('apkCleanBtn'))); b.onclick = () => askDelete(dups); c.appendChild(b);
    v.appendChild(c);
  }
  S.listMode = 'apk';
  renderList('apk');
  S.listMode = '';
}

/* ---------------- доступ по Wi‑Fi ---------------- */
function renderNet() {
  const v = $('#view');
  const c = h('div', 'card');
  c.style.background = 'var(--paper2)';
  if (!S.net) {
    c.innerHTML = '<h3>📶 ' + esc(t('wifiT')) + '</h3><p style="font-weight:700">' + esc(t('wifiText')) + '</p><ol class="steps"><li>' + esc(t('wifiS1')) + '</li><li>' + esc(t('wifiS2')) + '</li><li>' + esc(t('wifiS3')) + '</li></ol>';
    const b = h('button', 'btn red', '▶ ' + esc(t('wifiOn'))); b.dataset.autofocus = '1';
    b.onclick = () => { const r = J(A.netStart(), {}); if (!r.ok) { toast(t('wifiFail')); return; } S.net = r; render(); };
    c.appendChild(b);
    c.appendChild(h('p', 'hint', esc(t('wifiSafe'))));
    v.appendChild(c);
    setTimeout(() => focusEl(b), 30);
    return;
  }
  const g = h('div', 'net');
  const q = h('div', 'qr');
  try {
    const qr = qrcode(0, 'M'); qr.addData(S.net.url); qr.make();
    const n = qr.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
    q.innerHTML = '<svg viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" shape-rendering="crispEdges"><rect x="-1" y="-1" width="' + (n + 2) + '" height="' + (n + 2) + '" fill="#fff"/><path d="' + d + '" fill="#141414"/></svg>';
  } catch (e) { q.textContent = 'QR'; }
  g.appendChild(q);
  const side = h('div');
  side.innerHTML = '<h3 style="font:400 22px var(--disp);margin:0 0 6px">' + esc(t('wifiReady')) + '</h3><p style="font-weight:700;margin:0">' + esc(t('wifiScan')) + '</p><div class="url">' + esc(S.net.url) + '</div><p class="hint">' + esc(t('wifiNote')) + '</p>';
  const stop = h('button', 'btn ink', '■ ' + esc(t('wifiOff'))); stop.dataset.autofocus = '1';
  stop.onclick = () => { A.netStop(); S.net = null; render(); };
  side.appendChild(stop);
  g.appendChild(side);
  c.appendChild(g);
  v.appendChild(c);
  secTitle(v, '01', t('wifiGot'));
  v.appendChild(h('div', 'list netlog'));
  renderNetLog();
  if (!S.net.ip) v.appendChild(h('p', 'hint', esc(t('wifiNoIp'))));
  setTimeout(() => focusEl(stop), 30);
}
function renderNetLog() {
  const box = $('.netlog');
  if (!box) return;
  box.innerHTML = '';
  if (!S.netLog.length) { box.appendChild(h('p', 'hint', esc(t('wifiNone')))); return; }
  S.extra = S.netLog.map((p) => ({ p, n: base(p), d: false, c: catOf(base(p)), m: Date.now() }));
  S.extra.forEach((it) => box.appendChild(itemEl(it, 'search')));
}

/* ---------------- настройки ---------------- */
function renderSettings() {
  const v = $('#view');
  const c = h('div', 'card');
  c.style.background = 'var(--paper2)';
  c.innerHTML = '<h3>' + esc(t('language')) + '</h3>';
  const lr = h('div', 'chips');
  [['auto', t('langAuto')], ['ru', 'Русский'], ['en', 'English'], ['he', 'עברית']].forEach(([k, l]) => {
    const b = h('button', 'btn sm' + (P.lang === k ? ' on' : ''), esc(l)); b.onclick = () => { P.lang = k; saveP(); setLang(); render(); }; lr.appendChild(b);
  });
  c.appendChild(lr);
  const opt = (label, key, hint) => {
    const b = h('button', 'mi f', '<span class="em">' + (P[key] ? '☑' : '☐') + '</span>' + esc(label));
    b.style.cssText = 'display:flex;gap:10px;width:100%;text-align:start;background:var(--paper);border:2.5px solid var(--ink);border-radius:12px;padding:9px 12px;margin:8px 0;font-weight:800';
    b.onclick = () => { P[key] = !P[key]; saveP(); render(); };
    c.appendChild(b);
    if (hint) c.appendChild(h('div', 'hint', esc(hint)));
  };
  c.insertAdjacentHTML('beforeend', '<h3 style="margin-top:16px">' + esc(t('options')) + '</h3>');
  opt(t('optHidden'), 'hidden');
  opt(t('optThumbs'), 'thumbs');
  opt(t('optTrash'), 'trash', t('optTrashHint'));
  v.appendChild(c);

  const pc = h('div', 'card t1');
  pc.style.cssText = 'margin-top:16px;background:var(--yellow)';
  pc.innerHTML = '<h3>' + esc(t('access')) + '</h3>';
  const line = (ok, txt) => pc.insertAdjacentHTML('beforeend', '<div style="font-weight:800;margin:6px 0">' + (ok ? '✅ ' : '⚠️ ') + esc(txt) + '</div>');
  line(INFO.perm, t('accFiles'));
  if (INFO.sdk >= 30) {
    line(INFO.allFiles, t('accAll'));
    if (!INFO.allFiles) { pc.appendChild(h('div', 'hint', esc(INFO.allFilesScreen ? t('accAllHint') : t('accAllNoScreen')))); if (INFO.allFilesScreen) { const b = h('button', 'btn sm ink', esc(t('allFilesBtn'))); b.onclick = () => A.openAllFiles(); pc.appendChild(b); } }
  }
  line(INFO.canInstall, t('accInstall'));
  if (!INFO.canInstall) { const b = h('button', 'btn sm ink', esc(t('openSettings'))); b.onclick = () => { if (!A.openInstallSettings()) toast(t('noSettings')); }; pc.appendChild(b); }
  v.appendChild(pc);

  const ab = h('div', 'card');
  ab.style.cssText = 'margin-top:16px;background:var(--lilac)';
  ab.innerHTML = '<h3>VArt Files ' + esc(INFO.ver || '') + '</h3><div style="font-weight:700">' + esc(t('about')) + '</div><div class="hint" style="margin-top:6px">' + esc(INFO.model || '') + ' · Android API ' + esc(INFO.sdk) + (INFO.tv ? ' · TV' : '') + '</div>';
  v.appendChild(ab);
}

/* ---------------- первый запуск: доступ к файлам ---------------- */
function renderPerm(state) {
  $('#nav').innerHTML = '';
  $('#crumbs').innerHTML = '<div class="ttl">VArt Files</div>';
  $('#tools').innerHTML = '';
  $('#bUp').hidden = true;
  const v = $('#view');
  v.innerHTML = '';
  const w = h('div', 'perm');
  const c = h('div', 'card t1');
  c.style.background = 'var(--paper2)';
  c.innerHTML = '<h1>' + esc(t('permT')) + '</h1><p style="font-weight:700">' + esc(t('permText')) + '</p>'
    + (state === 'never' ? '<p style="font-weight:800;color:var(--red)">' + esc(t('permNever')) + '</p>' : state === 'denied' ? '<p style="font-weight:800;color:var(--red)">' + esc(t('permDenied')) + '</p>' : '');
  const row = h('div', 'row');
  const b = h('button', 'btn red', '🔓 ' + esc(state === 'never' ? t('openSettings') : t('permBtn'))); b.dataset.autofocus = '1';
  b.onclick = () => { if (state === 'never') A.openAppSettings(); else A.askPerm(); };
  row.appendChild(b);
  if (INFO.sdk >= 30 && INFO.allFilesScreen) { const b2 = h('button', 'btn', esc(t('allFilesBtn'))); b2.onclick = () => A.openAllFiles(); row.appendChild(b2); }
  c.appendChild(row);
  c.appendChild(h('p', 'hint', esc(t('permPrivacy'))));
  w.appendChild(c);
  v.appendChild(w);
  setTimeout(() => focusEl(b), 50);
}

/* ---------------- запуск ---------------- */
function start() {
  INFO = J(A.info(), INFO);
  loadVols();
  if (INFO.incoming) showIncoming();
  if (INFO.net) S.net = { url: INFO.net, ok: true };
  if (INFO.pick) {
    $('#banner').hidden = false; $('#banner').dataset.kind = 'pick';
    $('#banner').innerHTML = '<span class="sp">👆 ' + esc(t(INFO.pick.multi ? 'pickBannerMulti' : 'pickBanner')) + '</span>';
    if (INFO.pick.multi) S.selmode = true;
    go('dir', INFO.download, false);
    return;
  }
  render();
}
setLang();
if (!A) { document.body.innerHTML = '<p style="padding:20px">VArt Files</p>'; }
else if (INFO.perm) start(); else renderPerm();
