// Проверка VArt Send на живом сайте: телефон отправляет APK ~1,2 МБ на «телевизор».
// Режим "lying": телефон сообщает размер 0 (как бывает с файлами из других приложений) — файл всё равно должен дойти целиком.
import { chromium } from 'playwright';
import fs from 'node:fs'; import crypto from 'node:crypto';
const B = 'https://org-va.com/send/?t=' + Date.now();
const mode = process.argv[2] || 'normal';
const ok = (c, t) => { console.log((c ? 'OK   ' : 'FAIL ') + '[' + mode + '] ' + t); if (!c) process.exitCode = 1; };
const file = 'test-app.apk';
if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(1203717));
const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const br = await chromium.launch();
const mk = async (n, vp, ua, init) => {
  const c = await br.newContext({ viewport: vp, userAgent: ua });
  if (mode === 'relay') await c.addInitScript(() => { const O = window.RTCPeerConnection; window.RTCPeerConnection = function (cfg) { const p = new O({ iceServers: [] }); p.addIceCandidate = async () => {}; Object.defineProperty(p, 'onicecandidate', { set() {}, get() { return null; } }); return p; }; });
  if (init) await c.addInitScript(init);
  const p = await c.newPage(); p.on('pageerror', (e) => console.log(n, 'PAGEERR', e.message)); return p;
};
const lie = () => { const d = Object.getOwnPropertyDescriptor(Blob.prototype, 'size'); Object.defineProperty(File.prototype, 'size', { get() { return /\.apk$/.test(this.name) ? 0 : d.get.call(this); } }); };
const TV = await mk('TV', { width: 1280, height: 720 }, 'Mozilla/5.0 (Linux; Android 14; MiTV-MOOR2 Build/UTT3.240625.001) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
const PH = await mk('PH', { width: 390, height: 800 }, 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36', mode === 'lying' ? lie : null);
await TV.goto(B);
await TV.waitForFunction(() => !document.querySelector('#pairBox').hidden, null, { timeout: 30000 });
const code = await TV.evaluate(() => code); ok(/^\d{6}$/.test(code), 'TV shows code');
await PH.goto(B);
if (mode === 'lying') ok(await PH.evaluate(() => { const f = new File([new Uint8Array(10)], 'x.apk'); return f.size === 0; }), 'phone reports size 0 for .apk (simulated)');
await PH.click('#bSend');
for (const d of code) await PH.click(`#pad button:text-is("${d}")`);
await PH.waitForFunction(() => !document.querySelector('#xfer').hidden, null, { timeout: 40000 });
await TV.waitForFunction(() => !document.querySelector('#xfer').hidden, null, { timeout: 40000 });
ok(true, 'linked via ' + await PH.evaluate(() => relayMode ? 'relay' : 'direct'));
await PH.setInputFiles('#file', [file]);
await TV.waitForFunction(() => files.some((f) => f.dir === 'in' && ['received', 'empty', 'failed'].includes(f.state)), null, { timeout: 120000 });
const got = await TV.evaluate(async () => { const o = files.find((f) => f.dir === 'in'); if (!o.url) return { state: o.state, size: o.size }; const b = await (await fetch(o.url)).arrayBuffer(); const d = await crypto.subtle.digest('SHA-256', b); return { state: o.state, size: b.byteLength, sha: [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join(''), shown: o.el.querySelector('.sz').textContent }; });
console.log(JSON.stringify(got));
ok(got.state === 'received', 'TV received the file');
ok(got.size === 1203717, 'size on TV = 1203717 bytes');
ok(got.sha === sha, 'file identical (sha256)');
await TV.screenshot({ path: 'tv-' + mode + '.png' });
await br.close();
