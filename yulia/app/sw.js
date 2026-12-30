/* Yulia Fit — service worker: работа без интернета.
   Всё своё берётся свежим с сервера (с проверкой), кэш — только без интернета.
   Менять VERSION при обновлении сайта больше не нужно (только если меняется этот файл). */
const VERSION='yfit-v24';
const CORE=['./','index.html','app.css?v=21','app.js?v=22','food.js?v=22','food-ru.js?v=22','../voice.js?v=23','figure.js','musclemap.js','breath.js','../textsize.js','../legal.html','data.js?v=21','fix3d.js?v=17','figure3d.js?v=17','manifest.webmanifest',
 'icons/favicon.svg','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','../img/hero.jpg','../img/about.jpg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('yfit-')&&x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  /* страницы: сначала сеть (свежая версия), при отсутствии сети — кэш */
  if(r.mode==='navigate'){
    e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(!res.ok)return res;const cp=res.clone(),lg=/legal/.test(u.pathname);caches.open(VERSION).then(c=>c.put(lg?'../legal.html':'index.html',cp));return res}).catch(()=>caches.match(/legal/.test(u.pathname)?'../legal.html':'index.html')));
    return;
  }
  /* свои файлы: сначала сеть (свежие), без интернета — из кэша; шрифты Google — из кэша */
  const fonts=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(u.origin!==location.origin&&!fonts)return;
  if(r.headers.has('range')||r.destination==='audio'||r.destination==='video')return;
  const save=res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res};
  if(fonts){e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(save)));return;}
  e.respondWith(fetch(r,{cache:'no-cache'}).then(save).catch(()=>caches.match(r).then(hit=>hit||caches.match(r,{ignoreSearch:true})).then(hit=>hit||Response.error())));
});
