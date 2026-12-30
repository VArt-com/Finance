/*! Yulia — голосовой ввод. © 2025-2026 VArt Tools, org-va.com */
/* Кнопка микрофона рядом с полем: можно писать или говорить.
   Распознавание — встроенное в браузер (Web Speech API), бесплатно. Язык = язык страницы (иврит или русский).
   Поле получает кнопку, если у него есть атрибут data-voice (или класс из списка AUTO). */
(function(){
'use strict';
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const AUTO='[data-voice]';
const TX={ru:{on:'Сказать голосом',stop:'Остановить запись',listen:'Говорите…',deny:'Нет доступа к микрофону. Разрешите его в настройках браузера.',none:'Не расслышал, попробуйте ещё раз.',err:'Голосовой ввод сейчас не работает.'},
          he:{on:'הקלטה קולית',stop:'עצירת ההקלטה',listen:'דברו…',deny:'אין גישה למיקרופון. אפשרו אותה בהגדרות הדפדפן.',none:'לא שמעתי, נסו שוב.',err:'הקלט הקולי לא עובד כרגע.'}};
const L=()=>(document.documentElement.lang||'ru').slice(0,2)==='he'?'he':'ru';
const t=k=>TX[L()][k];
const MIC='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/></svg>';

if(SR&&!document.getElementById('yvoice-css')){
  const st=document.createElement('style');st.id='yvoice-css';
  st.textContent=`.yv-wrap{position:relative;display:block}
.yv-wrap>input,.yv-wrap>textarea{padding-inline-end:52px!important;width:100%}
.yv-btn{position:absolute;inset-inline-end:6px;top:6px;width:40px;height:40px;border-radius:12px;border:1px solid rgba(210,174,85,.45);background:rgba(210,174,85,.12);color:#d2ae55;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;z-index:2;padding:0}
.yv-btn:hover,.yv-btn:focus-visible{background:rgba(210,174,85,.25)}
.yv-btn.on{background:#e0393a;border-color:#e0393a;color:#fff;animation:yvp 1.2s ease-in-out infinite}
@keyframes yvp{0%,100%{box-shadow:0 0 0 0 rgba(224,57,58,.5)}50%{box-shadow:0 0 0 8px rgba(224,57,58,0)}}
.yv-msg{display:block;font-size:12.5px;margin-top:4px;color:#c9bda5;min-height:0}
@media(prefers-reduced-motion:reduce){.yv-btn.on{animation:none}}`;
  document.head.appendChild(st);
}

let rec=null,cur=null;
function stop(){try{if(rec)rec.stop()}catch(e){}}
function say(el,msg){const m=el.closest('.yv-wrap').querySelector('.yv-msg');if(m){m.textContent=msg||'';}}
function start(el,btn){
  if(rec){const same=cur===el;stop();if(same)return}
  rec=new SR();cur=el;
  rec.lang=L()==='he'?'he-IL':'ru-RU';rec.interimResults=true;rec.maxAlternatives=1;rec.continuous=false;
  const multi=el.tagName==='TEXTAREA';
  const base=multi&&el.value.trim()?el.value.replace(/\s*$/,' '):'';
  let got=false;
  const set=v=>{el.value=base+v;el.dispatchEvent(new Event('input',{bubbles:true}))};
  rec.onstart=()=>{btn.classList.add('on');btn.setAttribute('aria-pressed','true');btn.setAttribute('aria-label',t('stop'));say(el,t('listen'))};
  rec.onresult=e=>{let s='';for(let i=0;i<e.results.length;i++)s+=e.results[i][0].transcript;s=s.trim();if(s){got=true;set(s)}};
  rec.onerror=e=>{say(el,e.error==='not-allowed'||e.error==='service-not-allowed'?t('deny'):e.error==='no-speech'?t('none'):e.error==='aborted'?'':t('err'))};
  rec.onend=()=>{btn.classList.remove('on');btn.setAttribute('aria-pressed','false');btn.setAttribute('aria-label',t('on'));
    const m=el.closest('.yv-wrap').querySelector('.yv-msg');if(m&&m.textContent===t('listen'))m.textContent=got?'':t('none');
    rec=null;cur=null;if(got){el.focus();el.dispatchEvent(new Event('change',{bubbles:true}))}};
  try{rec.start()}catch(e){rec=null;cur=null;say(el,t('err'))}
}
function attach(el){
  if(!SR||el.dataset.yv)return;el.dataset.yv='1';
  const w=document.createElement('span');w.className='yv-wrap';
  // поиск/поле с отступом снизу: переносим отступ на обёртку
  const cs=getComputedStyle(el);if(parseFloat(cs.marginBottom)){w.style.marginBottom=cs.marginBottom;el.style.marginBottom='0'}
  el.parentNode.insertBefore(w,el);w.appendChild(el);
  const b=document.createElement('button');b.type='button';b.className='yv-btn';b.innerHTML=MIC;b.setAttribute('aria-label',t('on'));b.setAttribute('aria-pressed','false');b.title=t('on');
  b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();start(el,b)});
  w.appendChild(b);
  const m=document.createElement('span');m.className='yv-msg';m.setAttribute('aria-live','polite');w.appendChild(m);
}
function scan(root){if(!SR)return;(root||document).querySelectorAll(AUTO).forEach(attach)}
window.YVoice={supported:!!SR,scan,attach,stop};
if(SR){
  const go=()=>{scan(document);new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.matches&&n.matches(AUTO))attach(n);else if(n.querySelector)scan(n)}}).observe(document.body,{childList:true,subtree:true})};
  if(document.body)go();else document.addEventListener('DOMContentLoaded',go);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
}
})();
