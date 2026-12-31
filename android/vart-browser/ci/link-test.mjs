// Проверка «Открыть на ТВ»: играет роль второго устройства через тот же сервер связи.
// node link-test.mjs push <code> <url>   — как телефон: шлёт страницу браузеру, который слушает код
// node link-test.mjs listen <code>       — как ТВ: ждёт страницу от браузера и отвечает «получил»
import WebSocket from 'ws';
const [mode, code, url] = process.argv.slice(2);
const ws = new WebSocket('wss://vart-chat.artur32-1985.workers.dev/room/vb' + code + '?nick=ci', { origin: 'https://org-va.com' });
const end = (m, c) => { console.log(m); try { ws.close(); } catch (e) {} setTimeout(() => process.exit(c), 300); };
setTimeout(() => end('LINKTEST TIMEOUT', 1), 90000);
ws.on('message', (raw) => {
  const s = raw.toString(); if (s === 'pong') return;
  let m; try { m = JSON.parse(s); } catch (e) { return; }
  if (m.t === 'welcome') {
    console.log('LINKTEST welcome peers=' + (m.peers || []).length);
    if (mode === 'push') {
      if (!m.peers.length) return end('LINKTEST no peers', 1);
      for (const p of m.peers) ws.send(JSON.stringify({ t: 'to', to: p.id, d: { k: 'vb-open', u: url } }));
    }
  } else if (m.t === 'from' && m.d && m.d.k === 'vb-ok' && mode === 'push') end('LINKTEST PUSH OK', 0);
  else if (m.t === 'from' && m.d && m.d.k === 'vb-open' && mode === 'listen') {
    ws.send(JSON.stringify({ t: 'to', to: m.from, d: { k: 'vb-ok' } }));
    end('LINKTEST GOT ' + m.d.u, 0);
  }
});
ws.on('error', (e) => end('LINKTEST error ' + e.message, 1));
