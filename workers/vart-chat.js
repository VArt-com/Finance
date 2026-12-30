// VArt Chat — signaling server (Cloudflare Worker + Durable Objects)
// Room:    passes short connection messages between people in one room. Keeps NO messages, photos or calls:
//          those go directly between devices (WebRTC). If a message can't go directly it is passed through and forgotten.
//          Stored only while the room exists: hashed IP of removed people, one-time invite codes. Erased when the room empties.
// Reports: complaints that people send on purpose (with evidence only if the reporter attaches it).
//          A free rule-based checker sorts them; urgent ones are emailed at once, the rest once a day.
//          Deleted after the admin reviews them, or after 30 days.
// Secrets (Cloudflare): ADMIN_PASSWORD, RESEND_API_KEY, ALERT_EMAIL, optional TURN_KEY_ID + TURN_KEY_API_TOKEN.

const MAX_PEOPLE = 16;
const MAX_MSG = 64 * 1024;
const INVITE_TTL = 24 * 3600 * 1000;
const REPORT_TTL = 30 * 24 * 3600 * 1000;
const BAN_TTL = 30 * 24 * 3600 * 1000;
const ALLOWED_ORIGINS = ['https://org-va.com', 'https://www.org-va.com', 'https://vart-com.github.io'];
const MAIL_FROM = 'VArt Chat <alerts@org-va.com>';

function originOk(origin) {
  return ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
}
function cors(origin) {
  return {
    'Access-Control-Allow-Origin': originOk(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Cache-Control': 'no-store',
  };
}
const json = (obj, origin, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors(origin), 'Content-Type': 'application/json' } });
const rid = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
async function hashIp(ip) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vartchat:' + ip));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
function cleanText(s, n) { return String(s || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n); }
function cleanNick(s) { s = cleanText(s, 24).replace(/[<>]/g, '').trim(); return s || 'Гость'; }
async function passOk(req, env) {
  const got = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const want = env.ADMIN_PASSWORD || '';
  if (!want || want.length < 8 || got.length !== want.length) return false;
  let x = 0; for (let i = 0; i < want.length; i++) x |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return x === 0;
}
const reportsDO = (env) => env.REPORTS.get(env.REPORTS.idFromName('main'));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });

    if (url.pathname === '/ice') {
      let ice = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
      if (env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN) {
        try {
          const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
            method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 7200 }),
          });
          if (r.ok) { const j = await r.json(); if (Array.isArray(j.iceServers)) ice = j.iceServers; }
        } catch (e) {}
      }
      return json({ iceServers: ice }, origin);
    }

    const m = url.pathname.match(/^\/room\/([a-z0-9]{4,32})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      if (!originOk(origin)) return new Response('bad origin', { status: 403 });
      const h = await hashIp(req.headers.get('CF-Connecting-IP') || 'local');
      const r = new Request(req); r.headers.set('X-Vc-Hash', h);
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(r);
    }

    if (url.pathname === '/report' && req.method === 'POST') {
      if (!originOk(origin)) return json({ ok: false }, origin, 403);
      let b; try { b = await req.json(); } catch (e) { return json({ ok: false }, origin, 400); }
      const room = String(b.room || '').replace(/[^a-z0-9]/g, '').slice(0, 32);
      if (room.length < 4) return json({ ok: false }, origin, 400);
      // ask the room for the reported person's hashed IP, so the admin can ban them later
      let target = null;
      try {
        const rr = await env.ROOMS.get(env.ROOMS.idFromName(room)).fetch('https://room/who?id=' + encodeURIComponent(String(b.who || '').slice(0, 16)));
        if (rr.ok) target = await rr.json();
      } catch (e) {}
      const h = await hashIp(req.headers.get('CF-Connecting-IP') || 'local');
      const out = await reportsDO(env).fetch('https://reports/add', { method: 'POST', body: JSON.stringify({ b, room, target, by: h }) });
      return json(await out.json(), origin, out.status);
    }

    if (url.pathname.startsWith('/admin/')) {
      if (!originOk(origin)) return json({ ok: false }, origin, 403);
      // защита от подбора пароля: 5 ошибок с одного IP за 15 минут — вход закрыт на 15 минут, дальше дольше (до суток)
      const ah = await hashIp(req.headers.get('CF-Connecting-IP') || 'local');
      const lk = await (await reportsDO(env).fetch('https://reports/af?op=check&h=' + ah)).json();
      if (lk.wait > 0) return json({ ok: false, error: 'locked', wait: lk.wait }, origin, 429);
      if (!(await passOk(req, env))) {
        const f = await (await reportsDO(env).fetch('https://reports/af?op=fail&h=' + ah)).json();
        await new Promise((r) => setTimeout(r, 700));
        return f.wait > 0 ? json({ ok: false, error: 'locked', wait: f.wait }, origin, 429) : json({ ok: false, error: 'password' }, origin, 401);
      }
      if (lk.n) await reportsDO(env).fetch('https://reports/af?op=ok&h=' + ah);
      const out = await reportsDO(env).fetch('https://reports' + url.pathname.slice(6) + url.search, { method: req.method, body: req.method === 'POST' ? await req.text() : undefined });
      return json(await out.json(), origin, out.status);
    }
    return new Response('VArt Chat', { headers: cors(origin) });
  },

  async scheduled(ev, env, ctx) {
    ctx.waitUntil(reportsDO(env).fetch('https://reports/daily', { method: 'POST' }));
  },
};

/* ===================== Room ===================== */
export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  people() { return this.ctx.getWebSockets().map((ws) => ({ ws, a: ws.deserializeAttachment() })).filter((p) => p.a && !p.a.gone); }
  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch (e) {} }
  refuse(code) {
    const [client, server] = Object.values(new WebSocketPair());
    server.accept(); server.send(JSON.stringify({ t: 'error', code })); server.close(4003, code);
    return new Response(null, { status: 101, webSocket: client });
  }

  // неудачные входы в админку по хешу IP
  adminFail(op, h) {
    const now = Date.now(), WIN = 15 * 60 * 1000, MAXF = 5;
    this.sql('DELETE FROM afails WHERE until < ? AND first < ?', now - 24 * 3600 * 1000, now - 24 * 3600 * 1000);
    let r = this.sql('SELECT n, first, until, locks FROM afails WHERE h = ?', h)[0];
    if (op === 'ok') { if (r) this.sql('DELETE FROM afails WHERE h = ?', h); return Response.json({ ok: true }); }
    if (r && r.until > now) return Response.json({ wait: Math.ceil((r.until - now) / 1000), n: r.n });
    if (op === 'check') return Response.json({ wait: 0, n: r ? r.n : 0 });
    // op === 'fail'
    if (!r || now - r.first > WIN) r = { n: 0, first: now, until: 0, locks: r ? r.locks : 0 };
    r.n++;
    if (r.n >= MAXF) { r.locks++; r.until = now + Math.min(WIN * 2 ** (r.locks - 1), 24 * 3600 * 1000); r.n = 0; r.first = now; }
    this.sql('INSERT OR REPLACE INTO afails (h, n, first, until, locks) VALUES (?, ?, ?, ?, ?)', h, r.n, r.first, r.until, r.locks);
    return Response.json({ wait: r.until > now ? Math.ceil((r.until - now) / 1000) : 0, n: r.n });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/who') {
      const p = this.people().find((x) => x.a.id === url.searchParams.get('id'));
      return Response.json(p ? { id: p.a.id, nick: p.a.nick, h: p.a.h } : null);
    }
    const h = req.headers.get('X-Vc-Hash') || 'local';
    const st = this.ctx.storage;
    if (await st.get('ban:' + h)) return this.refuse('banned');
    try { const g = await reportsDO(this.env).fetch('https://reports/banned?h=' + h); if ((await g.json()).banned) return this.refuse('banned'); } catch (e) {}
    const list = this.people();
    if (list.length >= MAX_PEOPLE) return this.refuse('full');

    let full = !!(await st.get('full'));
    if (!list.length && !full && url.searchParams.get('full') === '1') { await st.put('full', 1); full = true; } // full-erase room: anyone's 🚨 wipes the whole room for everyone
    let priv = !!(await st.get('private'));
    if (!list.length && !priv && url.searchParams.get('private') === '1') { await st.put('private', 1); priv = true; }
    else if (priv) {
      const rt = (url.searchParams.get('rt') || '').replace(/[^a-z0-9]/g, '');
      const inv = (url.searchParams.get('inv') || '').replace(/[^a-z0-9]/g, '');
      let ok = false;
      if (rt.length >= 16 && (await st.get('rt:' + rt))) ok = true;
      else if (inv.length >= 12) { const t = await st.get('inv:' + inv); if (t) { await st.delete('inv:' + inv); ok = Date.now() - t < INVITE_TTL; } }
      if (!ok) return this.refuse('invite');
    }

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const me = { id: rid(8), nick: cleanNick(url.searchParams.get('nick')), owner: !list.some((p) => p.a.owner), h, at: Date.now(), rt: '' };
    if (priv) { me.rt = rid(24); await st.put('rt:' + me.rt, 1); }
    server.serializeAttachment(me);
    this.send(server, { t: 'welcome', id: me.id, owner: me.owner, priv, full, rt: me.rt || undefined, peers: list.map((p) => ({ id: p.a.id, nick: p.a.nick, owner: !!p.a.owner })) });
    for (const p of list) this.send(p.ws, { t: 'join', id: me.id, nick: me.nick, owner: me.owner });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    const me = ws.deserializeAttachment();
    if (!me || me.gone) return;
    let msg; try { msg = JSON.parse(raw); } catch (e) { return; }
    if (msg.t === 'to' && typeof msg.to === 'string') {
      const target = this.people().find((p) => p.a.id === msg.to);
      if (target) this.send(target.ws, { t: 'from', from: me.id, d: msg.d });
    } else if (msg.t === 'kick' && me.owner && typeof msg.id === 'string') {
      const target = this.people().find((p) => p.a.id === msg.id);
      if (!target || target.a.id === me.id) return;
      await this.ctx.storage.put('ban:' + target.a.h, 1);
      if (target.a.rt) await this.ctx.storage.delete('rt:' + target.a.rt);
      this.send(target.ws, { t: 'error', code: 'kicked' });
      this.drop(target.ws, 4003, 'kicked');
    } else if (msg.t === 'invite' && me.owner && (await this.ctx.storage.get('private'))) {
      const tok = rid(20);
      await this.ctx.storage.put('inv:' + tok, Date.now());
      this.send(ws, { t: 'invite', tok });
    }
  }

  drop(ws, code, reason) {
    const a = ws.deserializeAttachment();
    if (!a || a.gone) return;
    a.gone = true; ws.serializeAttachment(a);
    try { ws.close(code || 1000, reason || 'bye'); } catch (e) {}
    const rest = this.people();
    for (const p of rest) this.send(p.ws, { t: 'leave', id: a.id });
    if (a.owner && rest.length) {
      const next = rest.sort((x, y) => x.a.at - y.a.at)[0];
      next.a.owner = true; next.ws.serializeAttachment(next.a);
      for (const p of rest) this.send(p.ws, { t: 'owner', id: next.a.id });
    }
    if (!rest.length) this.ctx.storage.deleteAll();
  }
  async webSocketClose(ws) { this.drop(ws, 1000, 'closed'); }
  async webSocketError(ws) { this.drop(ws, 1011, 'error'); }
}

/* ===================== Reports + free checker ===================== */
const CATS = [
  { k: 'child', n: 'Дети', w: 10, re: /(ребён|ребен|детск|дети|школьни|малолет|несовершеннолет|педо|\bcp\b|child|kid|minor|underage|loli|pedo|ילד|ילדה|קטין|קטינה)/i },
  { k: 'threat', n: 'Угрозы и насилие', w: 8, re: /(убь|убью|убить|зарежу|застрел|взорв|бомб|теракт|оружи|изнасил|kill|shoot|bomb|stab|rape|weapon|terror|אהרוג|לרצוח|פצצה|נשק|לאנוס)/i },
  { k: 'selfharm', n: 'Самоповреждение', w: 8, re: /(суицид|покончить с собой|убить себя|самоубий|suicide|kill myself|self.?harm|להתאבד|התאבדות)/i },
  { k: 'scam', n: 'Мошенничество', w: 5, re: /(номер карты|cvv|переведи|предоплат|крипт|биткоин|usdt|пароль|код из смс|scam|bitcoin|crypto|wallet|password|bank transfer|paypal|הונאה|כרטיס אשראי|ביטקוין|סיסמה)/i },
  { k: 'drugs', n: 'Наркотики', w: 5, re: /(наркот|закладк|мефедр|героин|кокаин|гашиш|cocaine|heroin|meth|drugs|סמים|קוקאין)/i },
  { k: 'harass', n: 'Оскорбления, травля', w: 3, re: /(сука|бляд|пидор|урод|шлюх|тварь|сдохни|fuck|bitch|whore|slut|זונה|מניאק|בן זונה)/i },
  { k: 'spam', n: 'Спам', w: 2, re: /(https?:\/\/|t\.me\/|подпиш|заработ|казино|casino|subscribe|promo|earn money|קזינו)/i },
];
const REASONS = ['threat', 'child', 'scam', 'spam', 'harass', 'selfharm', 'drugs', 'other'];

function analyse(rep, repeats) {
  const them = [rep.note, ...rep.evidence.filter((e) => e.from === 'them').map((e) => e.text)].join('\n');
  const all = rep.evidence.map((e) => e.text).join('\n');
  const found = [];
  let score = 0;
  for (const c of CATS) {
    const inThem = c.re.test(them);
    if (inThem || rep.reason === c.k) { found.push(c.n); score += c.w * (inThem ? 1 : 0.6); }
    else if (c.re.test(all)) score += c.w * 0.2;
  }
  if (rep.reason === 'child') score = Math.max(score, 10);
  if (rep.reason === 'threat' || rep.reason === 'selfharm') score = Math.max(score, 8);
  score += Math.min(6, repeats * 2);
  return { score: Math.round(score * 10) / 10, level: score >= 8 ? 'urgent' : score >= 4 ? 'high' : 'normal', cats: [...new Set(found)], repeats };
}

export class Reports {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, at INTEGER, room TEXT, nick TEXT, th TEXT, by TEXT, reason TEXT, note TEXT, evidence TEXT, score REAL, level TEXT, cats TEXT, repeats INTEGER, mailed INTEGER DEFAULT 0)`);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS bans (h TEXT PRIMARY KEY, until INTEGER, nick TEXT)`);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS afails (h TEXT PRIMARY KEY, n INTEGER, first INTEGER, until INTEGER, locks INTEGER DEFAULT 0)`);
  }
  sql(q, ...a) { return this.ctx.storage.sql.exec(q, ...a).toArray(); }
  clean() {
    const now = Date.now();
    this.sql('DELETE FROM reports WHERE at < ?', now - REPORT_TTL);
    this.sql('DELETE FROM bans WHERE until < ?', now);
  }

  // неудачные входы в админку по хешу IP
  adminFail(op, h) {
    const now = Date.now(), WIN = 15 * 60 * 1000, MAXF = 5;
    this.sql('DELETE FROM afails WHERE until < ? AND first < ?', now - 24 * 3600 * 1000, now - 24 * 3600 * 1000);
    let r = this.sql('SELECT n, first, until, locks FROM afails WHERE h = ?', h)[0];
    if (op === 'ok') { if (r) this.sql('DELETE FROM afails WHERE h = ?', h); return Response.json({ ok: true }); }
    if (r && r.until > now) return Response.json({ wait: Math.ceil((r.until - now) / 1000), n: r.n });
    if (op === 'check') return Response.json({ wait: 0, n: r ? r.n : 0 });
    // op === 'fail'
    if (!r || now - r.first > WIN) r = { n: 0, first: now, until: 0, locks: r ? r.locks : 0 };
    r.n++;
    if (r.n >= MAXF) { r.locks++; r.until = now + Math.min(WIN * 2 ** (r.locks - 1), 24 * 3600 * 1000); r.n = 0; r.first = now; }
    this.sql('INSERT OR REPLACE INTO afails (h, n, first, until, locks) VALUES (?, ?, ?, ?, ?)', h, r.n, r.first, r.until, r.locks);
    return Response.json({ wait: r.until > now ? Math.ceil((r.until - now) / 1000) : 0, n: r.n });
  }

  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p === '/banned') {
      const r = this.sql('SELECT until FROM bans WHERE h = ?', url.searchParams.get('h') || '');
      return Response.json({ banned: !!(r[0] && r[0].until > Date.now()) });
    }
    if (p === '/af') return this.adminFail(url.searchParams.get('op'), url.searchParams.get('h') || '');
    if (p === '/add') return this.add(await req.json());
    if (p === '/daily') { this.clean(); await this.digest(); return Response.json({ ok: true }); }
    if (p === '/list') {
      this.clean();
      const rows = this.sql("SELECT * FROM reports ORDER BY CASE level WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, at DESC LIMIT 200");
      for (const r of rows) { r.evidence = JSON.parse(r.evidence || '[]'); r.cats = JSON.parse(r.cats || '[]'); r.canBan = !!r.th; delete r.th; delete r.by; }
      const bans = this.sql('SELECT h, until, nick FROM bans ORDER BY until DESC');
      return Response.json({ ok: true, reports: rows, bans, mail: !!(this.env.RESEND_API_KEY && this.env.ALERT_EMAIL) });
    }
    if (p === '/action' && req.method === 'POST') {
      const b = await req.json();
      if (b.action === 'unban') { this.sql('DELETE FROM bans WHERE h = ?', String(b.h || '')); return Response.json({ ok: true }); }
      if (b.action === 'test-mail') return Response.json({ ok: await this.mail('VArt Chat: проверка писем', 'Если ты читаешь это письмо, оповещения о жалобах работают.') });
      const r = this.sql('SELECT * FROM reports WHERE id = ?', String(b.id || ''))[0];
      if (!r) return Response.json({ ok: false, error: 'not found' }, { status: 404 });
      if (b.action === 'ban') {
        if (r.th) this.sql('INSERT OR REPLACE INTO bans (h, until, nick) VALUES (?, ?, ?)', r.th, Date.now() + BAN_TTL, r.nick);
        if (r.th) this.sql('DELETE FROM reports WHERE th = ?', r.th);
        this.sql('DELETE FROM reports WHERE id = ?', r.id);
      } else if (b.action === 'done') {
        this.sql('DELETE FROM reports WHERE id = ?', r.id); // reviewed: erased with its evidence
      }
      return Response.json({ ok: true });
    }
    return Response.json({ ok: false }, { status: 404 });
  }

  async add({ b, room, target, by }) {
    this.clean();
    if (this.sql('SELECT COUNT(*) AS n FROM reports WHERE by = ? AND at > ?', by, Date.now() - 3600 * 1000)[0].n >= 10) return Response.json({ ok: false, error: 'limit' }, { status: 429 });
    const nick = cleanNick(target ? target.nick : b.nick);
    const th = target ? target.h : '';
    const ev = (Array.isArray(b.evidence) ? b.evidence : []).slice(-20).map((e) => ({ who: cleanNick(e.who), from: ['them', 'me'].includes(e.from) ? e.from : 'other', text: cleanText(e.text, 1000), ts: +e.ts || 0, img: !!e.img }));
    const rep = { reason: REASONS.includes(b.reason) ? b.reason : 'other', note: cleanText(b.note, 1000), evidence: ev };
    const repeats = th ? this.sql('SELECT COUNT(DISTINCT by) AS n FROM reports WHERE th = ? AND by != ?', th, by)[0].n : 0;
    const an = analyse(rep, repeats);
    const id = rid(10);
    this.sql('INSERT INTO reports (id, at, room, nick, th, by, reason, note, evidence, score, level, cats, repeats) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id, Date.now(), room, nick, th, by, rep.reason, rep.note, JSON.stringify(ev), an.score, an.level, JSON.stringify(an.cats), an.repeats);
    if (an.level === 'urgent') {
      const lines = ['Срочная жалоба в VArt Chat (оценка ' + an.score + ').', 'Ник: ' + nick, 'Комната: ' + room, 'Причина: ' + rep.reason,
        an.cats.length ? 'Помощник нашёл: ' + an.cats.join(', ') : '', repeats ? 'Другие жалобы на этого человека: ' + repeats : '', rep.note ? 'Комментарий: ' + rep.note : '', '', 'Админка: https://org-va.com/chat/admin.html'];
      if (await this.mail('🚨 VArt Chat: срочная жалоба', lines.filter(Boolean).join('\n'))) this.sql('UPDATE reports SET mailed = 1 WHERE id = ?', id);
    }
    return Response.json({ ok: true, level: an.level });
  }

  async digest() {
    const rows = this.sql('SELECT nick, room, level, cats FROM reports WHERE mailed = 0 ORDER BY at DESC');
    if (!rows.length) return;
    const body = ['Новых жалоб за день: ' + rows.length + '.', '', ...rows.slice(0, 30).map((r) => '• ' + r.nick + ' (комната ' + r.room + ') — ' + (r.level === 'high' ? 'важная' : 'обычная') + (JSON.parse(r.cats || '[]').length ? ': ' + JSON.parse(r.cats).join(', ') : '')), '', 'Админка: https://org-va.com/chat/admin.html'].join('\n');
    if (await this.mail('VArt Chat: жалобы за день', body)) this.sql('UPDATE reports SET mailed = 1 WHERE mailed = 0');
  }

  async mail(subject, text) {
    if (!this.env.RESEND_API_KEY || !this.env.ALERT_EMAIL) return false;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: 'Bearer ' + this.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: MAIL_FROM, to: [this.env.ALERT_EMAIL], subject, text }),
      });
      return r.ok;
    } catch (e) { return false; }
  }
}
