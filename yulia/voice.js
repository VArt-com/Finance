/*! Yulia — голосовой ввод. © 2025-2026 VArt Tools, org-va.com */
/* Кнопка микрофона рядом с полем: можно писать или говорить.
   Распознавание — встроенное в браузер (Web Speech API), бесплатно. Язык = язык страницы (иврит или русский).
   Поле получает кнопку, если у него есть атрибут data-voice (или класс из списка AUTO). */
(function(){
'use strict';
const UA=navigator.userAgent||'';
const IOS=/iP(hone|ad|od)/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1);
/* на iPhone распознавание есть только в Safari; в Chrome, Firefox и встроенных браузерах (Telegram, Instagram…) его нет */
const IOS_OTHER=IOS&&/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\/|Telegram|WhatsApp|YaBrowser/.test(UA);
const SR=IOS_OTHER?null:(window.SpeechRecognition||window.webkitSpeechRecognition);
const AUTO='[data-voice]';
const KB={ru:' Можно нажать микрофон на клавиатуре телефона — он тоже пишет голосом.',he:' אפשר ללחוץ על המיקרופון במקלדת של הטלפון — גם הוא כותב מהקול.'};
const KB2={ru:' нажмите микрофон на клавиатуре телефона — он тоже пишет голосом.',he:' לחצו על המיקרופון במקלדת של הטלפון — גם הוא כותב מהקול.'};
const TX={ru:{on:'Сказать голосом',stop:'Остановить запись',wait:'Включаю микрофон…',listen:'Говорите…',
  deny:'Нет доступа к микрофону. Разрешите микрофон для этого сайта в настройках браузера.',
  busy:'Микрофон занят или не найден. Если идёт звонок, попробуйте после него.',
  net:'Для распознавания голоса нужен интернет.',
  none:'Не расслышал, попробуйте ещё раз и говорите ближе к телефону.',
  nostart:'В этом браузере голос не запустился. Лучше открыть сайт в Chrome (Android) или Safari (iPhone).',
  nosup:'Этот браузер не умеет распознавать голос.',
  iosup:'В Chrome на iPhone распознавание голоса не работает. Откройте сайт в Safari или',
  siri:'На iPhone для голоса нужно включить Siri и Диктовку: Настройки → Siri, Настройки → Основные → Клавиатура → Диктовка.',
  err:'Голосовой ввод сейчас не сработал.'},
 he:{on:'הקלטה קולית',stop:'עצירת ההקלטה',wait:'מפעילה את המיקרופון…',listen:'דברו…',
  deny:'אין גישה למיקרופון. אפשרו את המיקרופון לאתר הזה בהגדרות הדפדפן.',
  busy:'המיקרופון תפוס או לא נמצא. אם יש שיחה פעילה, נסו אחריה.',
  net:'לזיהוי קול צריך אינטרנט.',
  none:'לא שמעתי, נסו שוב ודברו קרוב לטלפון.',
  nostart:'הקול לא הופעל בדפדפן הזה. עדיף לפתוח את האתר ב-Chrome (אנדרואיד) או ב-Safari (אייפון).',
  nosup:'הדפדפן הזה לא יודע לזהות קול.',
  iosup:'ב-Chrome באייפון זיהוי קול לא עובד. פתחו את האתר ב-Safari או',
  siri:'באייפון צריך להפעיל את Siri ואת ההכתבה: הגדרות ← Siri, הגדרות ← כללי ← מקלדת ← הכתבה.',
  err:'הקלט הקולי לא הצליח כרגע.'}};
const L=()=>(document.documentElement.lang||'ru').slice(0,2)==='he'?'he':'ru';
const t=k=>TX[L()][k];
const tk=k=>TX[L()][k]+KB[L()];
const MIC='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>';

if(!document.getElementById('yvoice-css')){
  const st=document.createElement('style');st.id='yvoice-css';
  st.textContent=`.yv-wrap{position:relative;display:block}
.yv-wrap>input,.yv-wrap>textarea{padding-inline-end:52px!important;width:100%}
.yv-btn{position:absolute;inset-inline-end:6px;top:6px;width:40px;height:40px;border-radius:12px;border:1px solid rgba(210,174,85,.45);background:rgba(210,174,85,.12);color:#d2ae55;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;z-index:2;padding:0}
.yv-btn:hover,.yv-btn:focus-visible{background:rgba(210,174,85,.25)}
.yv-btn.on{background:#e0393a;border-color:#e0393a;color:#fff;animation:yvp 1.2s ease-in-out infinite}
@keyframes yvp{0%,100%{box-shadow:0 0 0 0 rgba(224,57,58,.5)}50%{box-shadow:0 0 0 8px rgba(224,57,58,0)}}
.yv-msg{display:block;font-size:13px;line-height:1.45;margin-top:5px;color:#d9c79a}\n.yv-msg:empty{display:none}\n.yv-btn.off{opacity:.6}
@media(prefers-reduced-motion:reduce){.yv-btn.on{animation:none}}`;
  document.head.appendChild(st);
}

let rec=null,cur=null;
function stop(){try{if(rec)rec.stop()}catch(e){}}
function say(el,msg){const m=el.closest('.yv-wrap').querySelector('.yv-msg');if(m){m.textContent=msg||'';}}
let dog=null;
function start(el,btn){
  if(!SR){el.focus();say(el,IOS_OTHER?t('iosup')+KB2[L()]:tk('nosup'));return}
  if(rec){const same=cur===el;stop();if(same)return}
  try{rec=new SR()}catch(e){rec=null;say(el,tk('nostart'));el.focus();return}
  cur=el;let started=false;
  say(el,t('wait'));
  clearTimeout(dog);dog=setTimeout(()=>{if(!started&&cur===el){try{rec&&rec.abort()}catch(e){}rec=null;cur=null;btn.classList.remove('on');say(el,tk('nostart'));el.focus()}},5000);
  rec.lang=L()==='he'?'he-IL':'ru-RU';rec.interimResults=true;rec.maxAlternatives=1;rec.continuous=false;
  const multi=el.tagName==='TEXTAREA';
  const base=multi&&el.value.trim()?el.value.replace(/\s*$/,' '):'';
  let got=false;
  const set=v=>{el.value=base+v;el.dispatchEvent(new Event('input',{bubbles:true}))};
  rec.onstart=()=>{started=true;clearTimeout(dog);btn.classList.add('on');btn.setAttribute('aria-pressed','true');btn.setAttribute('aria-label',t('stop'));say(el,t('listen'))};
  rec.onresult=e=>{let s='';for(let i=0;i<e.results.length;i++)s+=e.results[i][0].transcript;s=s.trim();if(s){got=true;set(s)}};
  let failed=false;
  rec.onerror=e=>{failed=true;started=true;clearTimeout(dog);const c=e&&e.error;
    say(el,c==='not-allowed'?t('deny'):c==='service-not-allowed'?(IOS?tk('siri'):tk('nostart')):c==='audio-capture'?tk('busy'):c==='network'?t('net'):c==='no-speech'?t('none'):c==='aborted'?'':c==='language-not-supported'?tk('nostart'):tk('err'))};
  rec.onend=()=>{btn.classList.remove('on');btn.setAttribute('aria-pressed','false');btn.setAttribute('aria-label',t('on'));
    clearTimeout(dog);const m=el.closest('.yv-wrap').querySelector('.yv-msg');if(m&&!failed&&(m.textContent===t('listen')||m.textContent===t('wait')))m.textContent=got?'':t('none');
    rec=null;cur=null;if(got){el.focus();el.dispatchEvent(new Event('change',{bubbles:true}))}};
  try{rec.start()}catch(e){clearTimeout(dog);rec=null;cur=null;say(el,tk('nostart'))}
}
function attach(el){
  if(el.dataset.yv)return;el.dataset.yv='1';
  const w=document.createElement('span');w.className='yv-wrap';
  // поиск/поле с отступом снизу: переносим отступ на обёртку
  const cs=getComputedStyle(el);if(parseFloat(cs.marginBottom)){w.style.marginBottom=cs.marginBottom;el.style.marginBottom='0'}
  el.parentNode.insertBefore(w,el);w.appendChild(el);
  const b=document.createElement('button');b.type='button';b.className='yv-btn'+(SR?'':' off');b.innerHTML=MIC;b.setAttribute('aria-label',t('on'));b.setAttribute('aria-pressed','false');b.title=t('on');
  b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();start(el,b)});
  w.appendChild(b);
  const m=document.createElement('span');m.className='yv-msg';m.setAttribute('aria-live','polite');w.appendChild(m);
}
function scan(root){(root||document).querySelectorAll(AUTO).forEach(attach)}
window.YVoice={supported:!!SR,scan,attach,stop};
{
  const go=()=>{scan(document);new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.matches&&n.matches(AUTO))attach(n);else if(n.querySelector)scan(n)}}).observe(document.body,{childList:true,subtree:true})};
  if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
}
})();
