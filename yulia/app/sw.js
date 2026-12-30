/* Yulia Fit — service worker: работа без интернета. Меняйте VERSION при обновлении файлов. */
const VERSION='yfit-v22';
const CORE=['./','index.html','app.css?v=21','app.js?v=22','food.js?v=22','food-ru.js?v=22','../voice.js?v=22','figure.js','musclemap.js','breath.js','../textsize.js','../legal.html','data.js?v=21','fix3d.js?v=17','figure3d.js?v=17','manifest.webmanifest',
 'icons/favicon.svg','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','../img/hero.jpg','../img/about.jpg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  /* страницы: сначала сеть (свежая версия), при отсутствии сети — кэш */
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{const cp=res.clone(),lg=/legal/.test(u.pathname);caches.open(VERSION).then(c=>c.put(lg?'../legal.html':'index.html',cp));return res}).catch(()=>caches.match(/legal/.test(u.pathname)?'../legal.html':'index.html')));
    return;
  }
  /* свои файлы и шрифты: из кэша, обновляем в фоне */
  const own=u.origin===location.origin||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(!own)return;
  e.respondWith(caches.match(r).then(hit=>{
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res}).catch(()=>hit);
    return hit||net;
  }));
});
