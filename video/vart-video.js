/* VArt Tools — видео-объяснение всех продуктов для главной org-va.com.
   Как это работает:
   - на главной в каждом языке стоит <div data-vart-video-poster></div> — сюда рисуется обложка с кнопкой «Смотреть»;
   - любая кнопка с атрибутом data-vart-video открывает ролик;
   - ссылка org-va.com/#video сразу открывает ролик (удобно для Instagram);
   - ролик — анимация на HTML/CSS (лёгкая, чёткая, на 3 языках), картинки лежат в /video/shots/.
   Чтобы добавить или убрать продукт — поправьте список PRODUCTS ниже. */
(function(){
'use strict';
if(window.__vartVideo)return;window.__vartVideo=1;

var SHOTS='/video/shots/';
var COLORS=[['#ff4b2b','#fff8ea'],['#ffd23f','#141414'],['#2f4bff','#fff8ea'],['#3ddc97','#141414'],['#ff9ec4','#141414'],['#b9a6ff','#141414']];

var CHAPTERS={
  work:{ru:'Работа и дела',en:'Work & life',he:'עבודה וחיים'},
  tv:{ru:'Телефон и ТВ',en:'Phone & TV',he:'טלפון וטלוויזיה'},
  play:{ru:'Игры и учёба',en:'Games & learning',he:'משחקים ולמידה'}
};

/* [ссылка, картинка, раздел, {язык:[название, одна строка, [3 наклейки]]}] */
var PRODUCTS=[
 ['/work-tracker.html','tracker','work',{
  ru:['Трекер рабочих часов','Считает смены, сверхурочные 125% и 150% и зарплату по закону Израиля',['Таймер смены','Шаббат и праздники','Итоги за месяц']],
  en:['Work Hours Tracker','Counts shifts, 125% and 150% overtime and pay under Israeli law',['Shift timer','Shabbat & holidays','Monthly totals']],
  he:['מעקב שעות עבודה','סופר משמרות, שעות נוספות של 125% ו-150% ושכר לפי החוק בישראל',['טיימר משמרת','שבת וחגים','סיכום חודשי']]}],
 ['/jobsil.html','jobs','work',{
  ru:['Работа в Израиле','Все сайты вакансий в одном месте: выбери профессию и сразу ищи',['6 сайтов','10 профессий','Советы']],
  en:['Jobs in Israel','All Israeli job sites in one place: pick a field and search',['6 sites','10 fields','Tips']],
  he:['עבודה בישראל','כל אתרי הדרושים במקום אחד: בוחרים תחום ומחפשים',['6 אתרים','10 תחומים','טיפים']]}],
 ['/vartpage/','vartpage','work',{
  ru:['VArt Page','Страница для мастера: услуги, свободные окна и запись в WhatsApp',['4 языка','Сторис в 1 клик','QR-плакат']],
  en:['VArt Page','A page for your business: services, free slots and WhatsApp booking',['4 languages','1-tap stories','QR poster']],
  he:['VArt Page','דף לעסק שלכם: שירותים, תורים פנויים והזמנה בוואטסאפ',['4 שפות','סטורי בלחיצה','פוסטר QR']]}],
 ['/pdf-editor.html','pdf','work',{
  ru:['Редактор документов','Правь, подписывай и отмечай PDF, Word и Excel прямо в браузере',['Подпись','Штампы','PDF в Word']],
  en:['Document Editor','Edit, sign and mark up PDF, Word and Excel right in your browser',['Signature','Stamps','PDF to Word']],
  he:['עורך מסמכים','עורכים, חותמים ומסמנים PDF, Word ו-Excel ישר בדפדפן',['חתימה','חותמות','PDF ל-Word']]}],
 ['/chance.html','chance','work',{
  ru:['Лотерея Шанс','Статистика карт Мифаль ха-Пайс: горячие и холодные карты и генератор',['Статистика','Генератор','История']],
  en:['Chance Lottery','Card stats for the Mifal HaPais Chance: hot and cold cards and a generator',['Stats','Generator','History']],
  he:["צ'אנס",'סטטיסטיקת קלפים של מפעל הפיס: קלפים חמים וקרים ומחולל',['סטטיסטיקה','מחולל','היסטוריה']]}],

 ['/chat/','chat','tv',{
  ru:['VArt Chat','Анонимный чат без регистрации. Закрыл страницу — всё стёрлось',['Звонки и видео','Фото','Встряхни — и стёрто']],
  en:['VArt Chat','Anonymous chat with no sign-up. Close the page and it’s all gone',['Calls & video','Photos','Shake to wipe']],
  he:['VArt Chat','צ׳אט אנונימי בלי הרשמה. סוגרים את הדף והכל נמחק',['שיחות ווידאו','תמונות','מנערים ונמחק']]}],
 ['/send/','send','tv',{
  ru:['VArt Send','Файлы с телефона на телевизор и обратно: код на экране — и всё летит',['Без рекламы','QR-код','Фото, видео, APK']],
  en:['VArt Send','Files from your phone to your TV and back: a code on screen and off they go',['No ads','QR code','Photos, videos, APK']],
  he:['VArt Send','קבצים מהטלפון לטלוויזיה ובחזרה: קוד על המסך והכל עובר',['בלי פרסומות','קוד QR','תמונות, סרטונים, APK']]}],
 ['/browser/','browser','tv',{
  ru:['VArt Browser','Браузер для Android-телефона и телевизора без рекламы и всплывающих окон',['Пульт','Голос','Детский режим']],
  en:['VArt Browser','A browser for Android phones and TVs with no ads or pop-ups',['TV remote','Voice','Kids mode']],
  he:['VArt Browser','דפדפן לטלפון ולטלוויזיה עם אנדרואיד, בלי פרסומות וחלונות קופצים',['שלט','קול','מצב ילדים']]}],
 ['/files/','files','tv',{
  ru:['VArt Files','Файл-менеджер для телефона и телевизора: флешки, ZIP, APK и Wi‑Fi',['Флешки','Корзина','Доступ по Wi‑Fi']],
  en:['VArt Files','A file manager for phones and TVs: USB drives, ZIP, APK and Wi‑Fi',['USB drives','Trash','Wi‑Fi access']],
  he:['VArt Files','מנהל קבצים לטלפון ולטלוויזיה: כונני USB, ZIP, APK ו-Wi‑Fi',['כונני USB','סל מחזור','גישה ב-Wi‑Fi']]}],
 ['/programi/iptv/','iptv','tv',{
  ru:['IPTV-плеер','Смотри свои M3U-плейлисты прямо в браузере: файл или ссылка',['Избранное','Проверка каналов','Без установки']],
  en:['IPTV Player','Watch your own M3U playlists right in the browser: file or link',['Favorites','Channel check','Nothing to install']],
  he:['נגן IPTV','צפו ברשימות ה-M3U שלכם ישר בדפדפן: קובץ או קישור',['מועדפים','בדיקת ערוצים','בלי התקנה']]}],
 ['/kino/','kino','tv',{
  ru:['VArt Kino','Бесплатное кино и мультфильмы без регистрации',['Бесплатно','Мультфильмы','Русский и иврит']],
  en:['VArt Kino','Free movies and cartoons, no sign-up',['Free','Cartoons','Russian & Hebrew']],
  he:['VArt Kino','סרטים וסרטים מצוירים בחינם, בלי הרשמה',['חינם','סרטים מצוירים','רוסית ועברית']]}],
 ['/radio.html','radio','tv',{
  ru:['Онлайн-радио','Израильские, русские, украинские и американские станции в браузере',['80 станций','Поиск','Без приложений']],
  en:['Online Radio','Israeli, Russian, Ukrainian and US stations in your browser',['80 stations','Search','No app needed']],
  he:['רדיו אונליין','תחנות ישראליות, רוסיות, אוקראיניות ואמריקאיות בדפדפן',['80 תחנות','חיפוש','בלי אפליקציה']]}],

 ['/igri/buddy/','buddy','play',{
  ru:['VArt Buddy','Друг-питомец учит русскому, английскому, ивриту и арабскому',['Говорит вслух','Растёт','Новые наряды']],
  en:['VArt Buddy','A pet friend who teaches Russian, English, Hebrew and Arabic',['Talks out loud','Grows up','New outfits']],
  he:['VArt Buddy','חבר-חיית מחמד שמלמד רוסית, אנגלית, עברית וערבית',['מדבר בקול','גדל','בגדים חדשים']]}],
 ['/timemachine/','timemachine','play',{
  ru:['Машина времени','9 эпох и их жители, которые отвечают голосом: Египет, Рим, Луна',['9 эпох','Голос','Паспорт путешественника']],
  en:['Time Machine','9 eras and their people, who answer out loud: Egypt, Rome, the Moon',['9 eras','Voice','Traveller’s passport']],
  he:['מכונת הזמן','9 תקופות והאנשים שחיו בהן, שעונים בקול: מצרים, רומא, הירח',['9 תקופות','קול','דרכון נוסע']]}],
 ['/game/','game','play',{
  ru:['Anime World','Аниме RPG с открытым миром: герои, боссы, арена и питомцы',['3D','Питомцы','Свой дом']],
  en:['Anime World','Open-world anime RPG: heroes, bosses, an arena and pets',['3D','Pets','Your own home']],
  he:['Anime World','משחק תפקידים אנימה בעולם פתוח: גיבורים, בוסים, זירה וחיות מחמד',['תלת-ממד','חיות מחמד','בית משלכם']]}],
 ['/legends/','legends','play',{
  ru:['Anime World: Легенды','Экшен в реальном времени: 3 класса, умения и редкое снаряжение',['3 класса','Боссы','Автобой']],
  en:['Anime World: Legends','Real-time action: 3 classes, skills and rare gear',['3 classes','Bosses','Auto battle']],
  he:['Anime World: Legends','אקשן בזמן אמת: 3 מחלקות, יכולות וציוד נדיר',['3 מחלקות','בוסים','קרב אוטומטי']]}],
 ['/puzzle/','puzzle','play',{
  ru:['Puzzle Hub','14 головоломок: судоку, 2048, сапёр, память и загадки',['Для детей','Для взрослых','Рекорды']],
  en:['Puzzle Hub','14 puzzles: sudoku, 2048, minesweeper, memory and riddles',['For kids','For adults','Records']],
  he:['Puzzle Hub','14 חידות: סודוקו, 2048, שולה מוקשים, זיכרון וחידות',['לילדים','למבוגרים','שיאים']]}],
 ['/draw/','draw','play',{
  ru:['VArt Draw','Рисуй в браузере: кисти, симметрия, раскраски и своя галерея',['12 инструментов','Калейдоскоп','Фото в раскраску']],
  en:['VArt Draw','Draw in your browser: brushes, symmetry, coloring pages and a gallery',['12 tools','Kaleidoscope','Photo to coloring page']],
  he:['VArt Draw','מציירים בדפדפן: מברשות, סימטריה, דפי צביעה וגלריה',['12 כלים','קלידוסקופ','תמונה לדף צביעה']]}]
];

var UI={
 ru:{watch:'СМОТРЕТЬ ВИДЕО ✦ ',kick:'Видео',title:'Что умеет VArt Tools',sub:'Все {n} продуктов за минуту. Нажми и смотри',
     i1:'{n} продуктов.',i2:'Один сайт.',isub:'Для жизни в Израиле: работа, дом, телевизор, игры и учёба',
     hint:'Нажми справа — дальше, слева — назад. Держи — пауза',part:'Часть {a} из {b}',open:'Открыть',
     pay:'Всё это — одна подписка',m:'в месяц',y:'в год',free7:'7 дней бесплатно',kino:'Kino всегда бесплатно',
     go:'Попробовать бесплатно',again:'Смотреть ещё раз',fr:'Всё это — бесплатно',frs:'Без регистрации, на трёх языках',frgo:'К инструментам',
     pause:'Пауза',play:'Смотреть',close:'Закрыть',dlg:'Видео о продуктах VArt Tools'},
 en:{watch:'WATCH THE VIDEO ✦ ',kick:'Video',title:'What VArt Tools can do',sub:'All {n} tools in about a minute. Tap to watch',
     i1:'{n} tools.',i2:'One site.',isub:'For life in Israel: work, home, TV, games and learning',
     hint:'Tap right for next, left to go back. Hold to pause',part:'Part {a} of {b}',open:'Open',
     pay:'All of it — one subscription',m:'a month',y:'a year',free7:'7 days free',kino:'Kino is always free',
     go:'Try it free',again:'Watch again',fr:'All of it is free',frs:'No sign-up, in three languages',frgo:'See the tools',
     pause:'Pause',play:'Play',close:'Close',dlg:'Video about VArt Tools'},
 he:{watch:'צפו בסרטון ✦ ',kick:'וידאו',title:'מה VArt Tools יודע לעשות',sub:'כל {n} הכלים בדקה אחת. לוחצים וצופים',
     i1:'{n} כלים.',i2:'אתר אחד.',isub:'לחיים בישראל: עבודה, בית, טלוויזיה, משחקים ולמידה',
     hint:'לוחצים משמאל — הבא, מימין — אחורה. לחיצה ארוכה — עצירה',part:'חלק {a} מתוך {b}',open:'לפתוח',
     pay:'הכל במנוי אחד',m:'לחודש',y:'לשנה',free7:'7 ימים חינם',kino:'Kino תמיד בחינם',
     go:'לנסות בחינם',again:'לצפות שוב',fr:'הכל בחינם',frs:'בלי הרשמה, בשלוש שפות',frgo:'לכלים',
     pause:'עצירה',play:'הפעלה',close:'סגירה',dlg:'סרטון על VArt Tools'}
};

var DUR={intro:4200,chapter:1600,product:3300,outro:8000};
var ORDER=['work','tv','play'];

function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function fmt(s,o){return s.replace(/\{(\w)\}/g,function(_,k){return o[k]})}
function langNow(){var l=(document.documentElement.lang||'ru').slice(0,2);return UI[l]?l:'ru'}
function paid(){return document.documentElement.classList.contains('vp-on')}
function reduced(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches}

function buildScenes(){
  var s=[{k:'intro',dur:DUR.intro}],n=0;
  ORDER.forEach(function(ch,ci){
    s.push({k:'chapter',ch:ch,ci:ci,dur:DUR.chapter});
    PRODUCTS.forEach(function(p){if(p[2]===ch){s.push({k:'product',p:p,n:++n,dur:DUR.product})}});
  });
  s.push({k:'outro',dur:DUR.outro});
  return s;
}
function totalSec(){var t=0;buildScenes().forEach(function(x){t+=x.dur});return Math.round(t/1000)}
function mmss(s){return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}

/* ---------- СТИЛИ ---------- */
var CSS=[
'.vv-poster{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:1fr;width:100%;max-width:640px;margin:22px 0 4px;background:#141414;color:#fff8ea;border:3px solid #141414;border-radius:22px;box-shadow:7px 7px 0 #ff4b2b;transform:rotate(-1deg);overflow:hidden;transition:transform .15s,box-shadow .15s;-webkit-tap-highlight-color:transparent}',
'.vv-poster:hover{transform:rotate(0) translate(-2px,-2px);box-shadow:9px 9px 0 #ff4b2b}',
'.vv-poster:active{transform:rotate(0) translate(3px,3px);box-shadow:3px 3px 0 #ff4b2b}',
'.vv-poster:focus-visible{outline:3px solid #2f4bff;outline-offset:4px}',
'.vv-p-screen{position:relative;height:196px;overflow:hidden;background:#ffd23f;border-bottom:3px solid #141414}',
'.vv-p-screen::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(-45deg,transparent 0 22px,rgba(20,20,20,.07) 22px 44px)}',
'.vv-p-ph{position:absolute;bottom:-46px;width:96px;height:190px;border:3px solid #141414;border-radius:18px;background:#141414;padding:4px;box-shadow:5px 5px 0 #141414;animation:vv-bob 3.2s ease-in-out infinite}',
'.vv-p-ph img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:12px;background:#333}',
'.vv-p-ph:nth-child(1){left:6%;transform:rotate(-12deg);--rr:-12deg}',
'.vv-p-ph:nth-child(2){left:calc(50% - 50px);bottom:-30px;transform:rotate(3deg);--rr:3deg;animation-delay:-1.1s;z-index:1}',
'.vv-p-ph:nth-child(3){right:6%;transform:rotate(13deg);--rr:13deg;animation-delay:-2.1s}',
'@keyframes vv-bob{0%,100%{transform:translateY(0) rotate(var(--rr))}50%{transform:translateY(-10px) rotate(var(--rr))}}',
'.vv-p-play{position:absolute;left:50%;top:44%;width:112px;height:112px;margin:-56px 0 0 -56px;z-index:3}',
'.vv-p-play svg.vv-ring{position:absolute;inset:0;width:100%;height:100%;animation:vv-spin 14s linear infinite}',
'.vv-p-play i{position:absolute;inset:22px;border-radius:50%;background:#ff4b2b;border:3px solid #141414;box-shadow:4px 4px 0 #141414;display:grid;place-items:center;transition:transform .2s}',
'.vv-poster:hover .vv-p-play i{transform:scale(1.08)}',
'.vv-p-play i svg{width:30px;height:30px;margin-left:5px;fill:#fff8ea}',
'@keyframes vv-spin{to{transform:rotate(360deg)}}',
'.vv-p-dur{position:absolute;top:12px;left:12px;z-index:3;font:700 12px/1 "Golos Text",Rubik,system-ui,sans-serif;background:#141414;color:#ffd23f;padding:6px 9px;border-radius:999px;display:flex;align-items:center;gap:6px}',
'.vv-p-dur b{width:8px;height:8px;border-radius:50%;background:#ff4b2b;animation:vv-blink 1.2s steps(2) infinite}',
'@keyframes vv-blink{50%{opacity:.2}}',
'[dir="rtl"] .vv-p-dur{left:auto;right:12px}',
'.vv-p-txt{display:block;padding:15px 18px 17px}',
'.vv-p-kick{display:block;font:700 11px/1 "Golos Text",Rubik,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#ffd23f}',
'.vv-p-title{display:block;margin:8px 0 7px;font:400 24px/1.05 "Dela Gothic One",Rubik,system-ui,sans-serif;text-transform:uppercase}',
'[dir="rtl"] .vv-p-title{font-family:Rubik,system-ui,sans-serif;font-weight:900}',
'.vv-p-sub{display:block;font:500 14px/1.4 "Golos Text",Rubik,system-ui,sans-serif;color:#e9e1d2}',
'@media (min-width:760px){.vv-poster{grid-template-columns:1.15fr 1fr}.vv-p-screen{height:210px;border-bottom:0;border-right:3px solid #141414}[dir="rtl"] .vv-p-screen{border-right:0;border-left:3px solid #141414}.vv-p-txt{align-self:center;padding:18px 22px}.vv-p-title{font-size:27px}}',

/* окно */
'.vv-ov{position:fixed!important;inset:0;z-index:2147483640!important;display:flex;align-items:center;justify-content:center;background:rgba(20,20,20,.88);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:vv-fade .25s ease both}',
'@keyframes vv-fade{from{opacity:0}}',
'.vv-stage{position:relative;width:100vw;height:100vh;height:100dvh;overflow:hidden;background:#141414;color:#141414;container-type:size;font-family:"Golos Text",Rubik,system-ui,sans-serif;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}',
'.vv-stage[dir="rtl"]{font-family:Rubik,system-ui,sans-serif}',
'@media (min-width:700px) and (min-height:560px){.vv-stage{height:min(92vh,900px);width:calc(min(92vh,900px)*9/16);border:3px solid #141414;border-radius:26px;box-shadow:12px 12px 0 #ff4b2b;animation:vv-pop .35s cubic-bezier(.2,1.3,.4,1) both}}',
'@keyframes vv-pop{from{transform:scale(.9) rotate(-2deg);opacity:0}}',
'.vv-stage *{box-sizing:border-box}',
'html.vv-lock .vart-inst,html.vv-lock .vpg-p{display:none!important}',
'.vv-disp{font-family:"Dela Gothic One",Rubik,system-ui,sans-serif;font-weight:400;text-transform:uppercase;letter-spacing:-.01em}',
'.vv-stage[dir="rtl"] .vv-disp{font-family:Rubik,system-ui,sans-serif;font-weight:900;letter-spacing:0}',
'.vv-paused *{animation-play-state:paused!important}',

/* верхняя панель */
'.vv-top{position:absolute;z-index:20;left:0;right:0;top:0;padding:10px 12px 0;padding-top:max(10px,env(safe-area-inset-top));pointer-events:none}',
'.vv-bars{display:flex;gap:3px;direction:ltr}',
'.vv-stage[dir="rtl"] .vv-bars{direction:rtl}',
'.vv-bars span{flex:1;height:4px;border-radius:9px;background:rgba(20,20,20,.22);overflow:hidden;box-shadow:0 0 0 1px rgba(255,248,234,.35)}',
'.vv-bars span i{display:block;height:100%;width:0;background:#141414}',
'.vv-bars span.vv-dark{background:rgba(255,248,234,.3)}.vv-bars span.vv-dark i{background:#fff8ea}',
'.vv-ctl{display:flex;justify-content:flex-end;gap:8px;margin-top:9px}',
'.vv-btn{pointer-events:auto;all:unset;pointer-events:auto;box-sizing:border-box;cursor:pointer;width:40px;height:40px;border-radius:50%;background:#141414;color:#fff8ea;border:2px solid #fff8ea;display:grid;place-items:center;font:700 18px/1 system-ui,sans-serif;box-shadow:2px 2px 0 rgba(20,20,20,.5)}',
'.vv-btn svg{width:18px;height:18px;fill:currentColor}',
'.vv-btn:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}',

/* сцены */
'.vv-scene{position:absolute;inset:0;overflow:hidden;background:var(--bg);color:var(--fg);animation:vv-wipe .55s cubic-bezier(.7,0,.2,1) both}',
'@keyframes vv-wipe{from{clip-path:circle(0% at 88% 12%)}to{clip-path:circle(150% at 88% 12%)}}',
'.vv-stage[dir="rtl"] .vv-scene{animation-name:vv-wipe-r}',
'@keyframes vv-wipe-r{from{clip-path:circle(0% at 12% 12%)}to{clip-path:circle(150% at 12% 12%)}}',
'.vv-scene.vv-back{animation-name:vv-wipe-b}',
'@keyframes vv-wipe-b{from{clip-path:circle(0% at 12% 50%)}to{clip-path:circle(150% at 12% 50%)}}',
'.vv-scene::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(-45deg,transparent 0 3.2cqw,rgba(20,20,20,.05) 3.2cqw 6.4cqw);pointer-events:none}',
'.vv-in{animation:vv-up .6s cubic-bezier(.2,1.2,.4,1) both;animation-delay:var(--d,0s)}',
'@keyframes vv-up{from{opacity:0;transform:translateY(5cqh) rotate(var(--r0,0deg))}}',
'.vv-pop{animation:vv-sticker .5s cubic-bezier(.2,1.6,.4,1) both;animation-delay:var(--d,0s)}',
'@keyframes vv-sticker{from{opacity:0;transform:scale(.2) rotate(-25deg)}}',

/* сцена продукта */
'.vv-num{position:absolute;right:-3cqw;top:9cqh;font-size:56cqw;line-height:.8;color:transparent;-webkit-text-stroke:3px var(--fg);opacity:.3;animation:vv-numin .8s ease both}',
'.vv-stage[dir="rtl"] .vv-num{right:auto;left:-3cqw;font-family:"Dela Gothic One",sans-serif;font-weight:400}',
'@keyframes vv-numin{from{opacity:0;transform:translateX(12cqw)}}',
'.vv-body{position:relative;z-index:2;padding:calc(13cqh + env(safe-area-inset-top)) 6cqw 0}',
'.vv-chip{display:inline-flex;align-items:center;gap:1.6cqw;font-weight:800;font-size:3.1cqw;letter-spacing:.08em;text-transform:uppercase;background:#141414;color:#fff8ea;padding:1.6cqw 2.6cqw;border-radius:99px;transform:rotate(-3deg)}',
'.vv-chip b{color:var(--acc)}',
'.vv-name{margin:3.2cqw 0 0;font-size:9.6cqw;line-height:1.14}',
'.vv-name span{background:#141414;color:var(--bg);padding:0 .13em;-webkit-box-decoration-break:clone;box-decoration-break:clone;box-shadow:.09em .09em 0 var(--acc)}',
'.vv-line{display:block;margin:4cqw 0 0;max-width:86cqw;background:#fff8ea;color:#141414;border:.7cqw solid #141414;border-radius:3.6cqw;padding:2.8cqw 3.4cqw;font-size:4.2cqw;line-height:1.32;font-weight:700;box-shadow:1.2cqw 1.2cqw 0 #141414;transform:rotate(-1.2deg)}',
'.vv-stage[dir="rtl"] .vv-line{transform:rotate(1.2deg)}',
'.vv-open{pointer-events:auto;display:inline-flex;align-items:center;gap:1.6cqw;margin-top:4.4cqw;font-weight:800;font-size:3.5cqw;text-transform:uppercase;letter-spacing:.06em;text-decoration:none;color:#141414;background:var(--acc2);border:.6cqw solid #141414;border-radius:99px;padding:2cqw 3.6cqw;box-shadow:.9cqw .9cqw 0 #141414}',
'.vv-open:active{transform:translate(.6cqw,.6cqw);box-shadow:.3cqw .3cqw 0 #141414}',
'.vv-phone{position:absolute;z-index:1;left:50%;bottom:-17cqh;height:56cqh;width:30cqh;max-width:64cqw;margin-left:-15cqh;background:#141414;border-radius:4.6cqh;padding:1.1cqh;box-shadow:2cqh 2cqh 0 rgba(20,20,20,.9);transform:rotate(5deg);animation:vv-phin .8s cubic-bezier(.2,1.25,.4,1) .15s both}',
'.vv-stage[dir="rtl"] .vv-phone{transform:rotate(-5deg);animation-name:vv-phin-r}',
'@keyframes vv-phin{from{transform:translateY(70cqh) rotate(18deg)}}',
'@keyframes vv-phin-r{from{transform:translateY(70cqh) rotate(-18deg)}}',
'.vv-phone::after{content:"";position:absolute;top:2cqh;left:50%;width:9cqh;height:1.8cqh;margin-left:-4.5cqh;border-radius:9px;background:#141414;z-index:2}',
'.vv-phone .vv-scr{width:100%;height:100%;border-radius:3.6cqh;overflow:hidden;background:#222}',
'.vv-phone img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0;animation:vv-ken 4.2s ease-in-out .6s both}',
'@keyframes vv-ken{to{transform:scale(1.07);object-position:50% 30%}}',
'.vv-st{position:absolute;z-index:3;font-weight:800;font-size:3.6cqw;line-height:1.15;padding:2cqw 3.2cqw;border:.6cqw solid #141414;border-radius:2.4cqw;box-shadow:.9cqw .9cqw 0 #141414;max-width:46cqw;text-align:center}',
'.vv-st1{left:4cqw;bottom:29cqh;background:#fff8ea;color:#141414;transform:rotate(-6deg)}',
'.vv-st2{right:4cqw;bottom:19cqh;background:#141414;color:#fff8ea;transform:rotate(5deg)}',
'.vv-st3{left:7cqw;bottom:8cqh;background:var(--acc2);color:#141414;transform:rotate(-3deg)}',
'.vv-stage[dir="rtl"] .vv-st1{left:auto;right:4cqw;transform:rotate(6deg)}',
'.vv-stage[dir="rtl"] .vv-st2{right:auto;left:4cqw;transform:rotate(-5deg)}',
'.vv-stage[dir="rtl"] .vv-st3{left:auto;right:7cqw;transform:rotate(3deg)}',

/* глава */
'.vv-chap{background:#141414;color:#fff8ea;display:flex;flex-direction:column;justify-content:center;padding:0 7cqw}',
'.vv-chap-lbl{font-weight:800;font-size:3.6cqw;letter-spacing:.14em;text-transform:uppercase;color:var(--acc)}',
'.vv-chap-t{margin:3cqw 0 0;font-size:13cqw;line-height:1.02}',
'.vv-chap-t span{display:inline-block;background:var(--acc);color:#141414;padding:0 .12em;box-shadow:.08em .08em 0 #fff8ea;animation:vv-drop .6s cubic-bezier(.2,1.4,.4,1) both;animation-delay:var(--d,0s)}',
'@keyframes vv-drop{from{opacity:0;transform:translateY(-14cqh) rotate(-8deg)}}',
'.vv-tick{position:absolute;left:0;right:0;bottom:12cqh;overflow:hidden;border-top:.6cqw solid #fff8ea;border-bottom:.6cqw solid #fff8ea;padding:2.4cqw 0;transform:rotate(-3deg) scale(1.1);background:var(--acc)}',
'.vv-tick div{display:inline-block;white-space:nowrap;color:#141414;font-size:5.4cqw;animation:vv-marq 5s linear infinite}',
'.vv-tick i{font-style:normal;margin:0 3cqw}',
'@keyframes vv-marq{to{transform:translateX(-50%)}}',
'.vv-stage[dir="rtl"] .vv-tick div{animation-name:vv-marq-r}',
'@keyframes vv-marq-r{to{transform:translateX(50%)}}',

/* начало */
'.vv-intro{--bg:#f3ece0;--fg:#141414}',
'.vv-logo{display:flex;align-items:center;gap:3cqw;font-size:6.6cqw;direction:ltr}',
'.vv-logo i{width:4.4cqw;height:4.4cqw;border-radius:50%;background:#ff4b2b;box-shadow:2.4cqw 0 0 #2f4bff;margin-right:2.4cqw}',
'.vv-stage[dir="rtl"] .vv-logo{justify-content:flex-end}',
'.vv-big{margin:6cqw 0 0;font-size:10.4cqw;line-height:1.14}',
'.vv-big span{display:inline-block}',
'.vv-big .vv-m{background:#ff4b2b;color:#fff8ea;padding:0 .12em;box-shadow:.08em .08em 0 #141414}',
'.vv-isub{margin:5cqw 0 0;font-size:4.6cqw;font-weight:700;line-height:1.35;max-width:84cqw}',
'.vv-fan{position:absolute;left:0;right:0;bottom:-6cqh;height:44cqh}',
'.vv-fan .vv-mini{position:absolute;bottom:0;width:20cqh;height:40cqh;background:#141414;border-radius:3cqh;padding:.8cqh;box-shadow:1.2cqh 1.2cqh 0 rgba(20,20,20,.85)}',
'.vv-fan .vv-mini img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:2.3cqh;display:block}',
'.vv-hint{position:absolute;z-index:4;left:6cqw;right:6cqw;bottom:4cqh;padding-bottom:env(safe-area-inset-bottom);text-align:center}',
'.vv-hint span{display:inline-block;background:#141414;color:#fff8ea;font-weight:700;font-size:3.5cqw;padding:2.2cqw 3.6cqw;border-radius:99px;box-shadow:.8cqw .8cqw 0 #ff4b2b}',
'.vv-stk{position:absolute;right:4cqw;top:calc(9cqh + env(safe-area-inset-top));width:21cqw;height:21cqw;z-index:3}',
'.vv-stage[dir="rtl"] .vv-stk{right:auto;left:5cqw}',
'.vv-stk svg{width:100%;height:100%;animation:vv-spin 12s linear infinite}',

/* конец */
'.vv-outro{--bg:#ffd23f;--fg:#141414}',
'.vv-prices{display:flex;gap:4cqw;margin:6cqw 0 0}',
'.vv-price{flex:1;background:#fff8ea;border:.7cqw solid #141414;border-radius:4cqw;box-shadow:1.4cqw 1.4cqw 0 #141414;padding:3.4cqw 3cqw;text-align:center}',
'.vv-price:nth-child(1){transform:rotate(-3deg)}.vv-price:nth-child(2){transform:rotate(2.5deg);background:#2f4bff;color:#fff8ea}',
'.vv-price b{display:block;font-size:13cqw;line-height:1;font-family:"Dela Gothic One",sans-serif;font-weight:400}',
'.vv-price span{display:block;margin-top:1.6cqw;font-weight:800;font-size:3.6cqw;text-transform:uppercase;letter-spacing:.06em}',
'.vv-free7{display:inline-block;margin:6cqw 0 0;background:#ff4b2b;color:#fff8ea;font-size:6cqw;padding:2cqw 3.6cqw;border:.7cqw solid #141414;border-radius:99px;box-shadow:1cqw 1cqw 0 #141414;transform:rotate(-4deg)}',
'.vv-kino{margin:4.6cqw 0 0;font-weight:700;font-size:3.9cqw}',
'.vv-acts{position:relative;margin:8cqw 0 0;padding-bottom:env(safe-area-inset-bottom);display:flex;flex-direction:column;gap:3.4cqw;z-index:5}',
'.vv-act{pointer-events:auto;all:unset;pointer-events:auto;box-sizing:border-box;cursor:pointer;text-align:center;font-weight:800;font-size:4.2cqw;text-transform:uppercase;letter-spacing:.05em;padding:4cqw;border:.7cqw solid #141414;border-radius:99px;background:#141414;color:#ffd23f;box-shadow:1.2cqw 1.2cqw 0 #ff4b2b}',
'.vv-act.vv-l{background:#fff8ea;color:#141414;box-shadow:1.2cqw 1.2cqw 0 #141414}',
'.vv-act:focus-visible{outline:3px solid #2f4bff;outline-offset:3px}',

'@media (prefers-reduced-motion:reduce){.vv-scene,.vv-in,.vv-pop,.vv-phone,.vv-num,.vv-chap-t span,.vv-stage,.vv-ov{animation:vv-fade .3s ease both!important}.vv-phone img,.vv-tick div,.vv-stk svg,.vv-p-play svg.vv-ring,.vv-p-ph,.vv-p-dur b{animation:none!important}}'
].join('\n');

function addCss(){if(document.getElementById('vv-css'))return;var s=document.createElement('style');s.id='vv-css';s.textContent=CSS;document.head.appendChild(s)}

function ringSvg(text,id,fs,color,lang){
  var he=lang==='he';
  return '<svg class="vv-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#ffd23f" stroke="#141414" stroke-width="2.5"/><defs><path id="'+id+'" d="M50,50 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0"/></defs>'+
    '<text font-family="'+(he?'Rubik':'Dela Gothic One')+'"'+(he?' font-weight="900"':'')+' font-size="'+fs+'" fill="'+color+'"><textPath href="#'+id+'" textLength="262" lengthAdjust="spacing">'+esc(text+text)+'</textPath></text></svg>';
}
var PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
var PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';

/* ---------- ОБЛОЖКА НА ГЛАВНОЙ ---------- */
function renderPosters(){
  var sec=totalSec();
  [].forEach.call(document.querySelectorAll('[data-vart-video-poster]'),function(el,k){
    if(el.firstChild)return;
    var host=el.closest('.lang-section');var lang=host&&host.id?host.id.replace('lang-',''):langNow();if(!UI[lang])lang='ru';
    var u=UI[lang],n=PRODUCTS.length;
    var imgs=['chat','game','send'].map(function(s){return '<span class="vv-p-ph"><img src="'+SHOTS+s+'.webp" alt="" loading="lazy" decoding="async"></span>'}).join('');
    el.innerHTML='<button type="button" class="vv-poster" data-vart-video aria-label="'+esc(u.title+'. '+fmt(u.sub,{n:n}))+'">'+
      '<span class="vv-p-screen">'+imgs+'<span class="vv-p-dur"><b></b>'+mmss(sec)+'</span>'+
      '<span class="vv-p-play">'+ringSvg(u.watch,'vvring'+k,lang==='he'?9.5:8.6,'#141414',lang)+'<i>'+PLAY+'</i></span></span>'+
      '<span class="vv-p-txt"><span class="vv-p-kick">▶ '+esc(u.kick)+' · '+mmss(sec)+'</span><span class="vv-p-title">'+esc(u.title)+'</span><span class="vv-p-sub">'+esc(fmt(u.sub,{n:n}))+'</span></span>'+
    '</button>';
  });
}

/* ---------- ПЛЕЕР ---------- */
var P=null;

function sceneHtml(sc,lang,idx,total){
  var u=UI[lang],n=PRODUCTS.length;
  if(sc.k==='intro'){
    var fan=['tracker','buddy','send','kino','draw'],fanH='';
    var pos=[[2,-16],[19,-7],[38,0],[57,8],[74,15]];
    fan.forEach(function(s,i){fanH+='<span class="vv-mini vv-in" style="left:'+pos[i][0]+'cqw;transform:rotate('+pos[i][1]+'deg);--r0:'+pos[i][1]+'deg;--d:'+(1+i*.12)+'s"><img src="'+SHOTS+s+'.webp" alt=""></span>'});
    var stk=paid()?'$1':'100%';
    return '<div class="vv-scene vv-intro" style="--bg:#f3ece0;--fg:#141414">'+
      '<div class="vv-stk vv-pop" style="--d:.9s"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="vvi" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"/></defs><circle cx="50" cy="50" r="49" fill="#ffd23f" stroke="#141414" stroke-width="2.5"/><text font-family="'+(lang==='he'?'Rubik':'Dela Gothic One')+'"'+(lang==='he'?' font-weight="900"':'')+' font-size="9.5" fill="#141414"><textPath href="#vvi" textLength="236" lengthAdjust="spacing">'+esc(((paid()?u.free7:u.fr)+' ✦ ').toUpperCase())+'</textPath></text><text x="50" y="58" text-anchor="middle" font-family="Dela Gothic One" font-size="'+(paid()?24:18)+'" fill="#ff4b2b">'+stk+'</text></svg></div>'+
      '<div class="vv-body">'+
        '<div class="vv-logo vv-disp vv-in"><i></i>VArt Tools</div>'+
        '<div class="vv-big vv-disp"><span class="vv-in" style="--d:.25s">'+esc(fmt(u.i1,{n:n}))+'</span><br><span class="vv-m vv-in" style="--d:.5s;--r0:-6deg">'+esc(u.i2)+'</span></div>'+
        '<p class="vv-isub vv-in" style="--d:.75s">'+esc(u.isub)+'</p>'+
      '</div>'+
      '<div class="vv-fan">'+fanH+'</div>'+
      '<div class="vv-hint vv-in" style="--d:1.9s"><span>'+esc(u.hint)+'</span></div>'+
    '</div>';
  }
  if(sc.k==='chapter'){
    var acc=['#ffd23f','#3ddc97','#ff9ec4'][sc.ci%3];
    var words=CHAPTERS[sc.ch][lang].split(' '),t='';
    words.forEach(function(w,i){t+='<span style="--d:'+(.15+i*.14)+'s">'+esc(w)+'</span> '});
    var names=PRODUCTS.filter(function(p){return p[2]===sc.ch}).map(function(p){return esc(p[3][lang][0])}).join('<i>✦</i>');
    return '<div class="vv-scene vv-chap" style="--bg:#141414;--fg:#fff8ea;--acc:'+acc+'">'+
      '<div class="vv-chap-lbl vv-in">'+esc(fmt(u.part,{a:sc.ci+1,b:ORDER.length}))+'</div>'+
      '<div class="vv-chap-t vv-disp">'+t+'</div>'+
      '<div class="vv-tick vv-disp" aria-hidden="true"><div>'+names+'<i>✦</i>'+names+'<i>✦</i></div></div>'+
    '</div>';
  }
  if(sc.k==='product'){
    var p=sc.p,tx=p[3][lang],c=COLORS[(sc.n-1)%COLORS.length];
    var acc=c[0]==='#ff4b2b'?'#ffd23f':'#ff4b2b';
    var acc2=c[0]==='#ffd23f'?'#3ddc97':'#ffd23f';
    var num=('0'+sc.n).slice(-2);
    return '<div class="vv-scene" style="--bg:'+c[0]+';--fg:'+c[1]+';--acc:'+acc+';--acc2:'+acc2+'">'+
      '<div class="vv-num vv-disp" aria-hidden="true">'+num+'</div>'+
      '<div class="vv-body">'+
        '<div class="vv-chip vv-in"><b>●</b>'+esc(CHAPTERS[p[2]][lang])+' · '+num+'/'+n+'</div>'+
        '<div class="vv-name vv-disp vv-in" style="--d:.12s"><span>'+esc(tx[0])+'</span></div>'+
        '<div class="vv-line vv-in" style="--d:.32s">'+esc(tx[1])+'</div>'+
        '<a class="vv-open vv-in" style="--d:.55s" href="'+esc(p[0])+'">'+esc(u.open)+' <span aria-hidden="true">'+(lang==='he'?'←':'→')+'</span></a>'+
      '</div>'+
      '<div class="vv-phone"><div class="vv-scr"><img src="'+SHOTS+p[1]+'.webp" alt="'+esc(tx[0])+'"></div></div>'+
      '<div class="vv-st vv-st1 vv-pop" style="--d:.95s">'+esc(tx[2][0])+'</div>'+
      '<div class="vv-st vv-st2 vv-pop" style="--d:1.25s">'+esc(tx[2][1])+'</div>'+
      '<div class="vv-st vv-st3 vv-pop" style="--d:1.55s">'+esc(tx[2][2])+'</div>'+
    '</div>';
  }
  /* outro */
  var isPaid=paid();
  var mid=isPaid?
    '<div class="vv-prices"><div class="vv-price vv-pop" style="--d:.35s"><b>$1</b><span>'+esc(u.m)+'</span></div><div class="vv-price vv-pop" style="--d:.55s"><b>$12</b><span>'+esc(u.y)+'</span></div></div>'+
    '<div class="vv-free7 vv-disp vv-pop" style="--d:.85s">'+esc(u.free7)+'</div>'+
    '<p class="vv-kino vv-in" style="--d:1.1s">'+esc(u.kino)+'</p>'
    :'<p class="vv-isub vv-in" style="--d:.35s">'+esc(u.frs)+'</p>';
  return '<div class="vv-scene vv-outro" style="--bg:#ffd23f;--fg:#141414">'+
    '<div class="vv-body">'+
      '<div class="vv-logo vv-disp vv-in"><i></i>VArt Tools</div>'+
      '<div class="vv-big vv-disp" style="font-size:9.6cqw"><span class="vv-in" style="--d:.15s">'+esc(isPaid?u.pay:u.fr)+'</span></div>'+
      mid+
    '<div class="vv-acts"><button type="button" class="vv-act vv-in" style="--d:1.3s" data-vv="go">'+esc(isPaid?u.go:u.frgo)+'</button><button type="button" class="vv-act vv-l vv-in" style="--d:1.45s" data-vv="again">'+esc(u.again)+'</button></div>'+
    '</div>'+
  '</div>';
}

function open(){
  if(P)return;
  addCss();
  var lang=langNow(),u=UI[lang],scenes=buildScenes();
  var ov=document.createElement('div');ov.className='vv-ov';
  ov.innerHTML='<div class="vv-stage" role="dialog" aria-modal="true" aria-label="'+esc(u.dlg)+'" dir="'+(lang==='he'?'rtl':'ltr')+'" lang="'+lang+'">'+
    '<div class="vv-top"><div class="vv-bars">'+scenes.map(function(){return '<span><i></i></span>'}).join('')+'</div>'+
    '<div class="vv-ctl"><button type="button" class="vv-btn" data-vv="pp" aria-label="'+esc(u.pause)+'">'+PAUSE+'</button><button type="button" class="vv-btn" data-vv="x" aria-label="'+esc(u.close)+'">✕</button></div></div>'+
  '</div>';
  document.body.appendChild(ov);
  var stage=ov.firstChild;
  P={ov:ov,stage:stage,lang:lang,scenes:scenes,i:-1,t:0,playing:true,last:0,raf:0,cur:null,bars:stage.querySelectorAll('.vv-bars span'),
     pushed:false,prevOverflow:document.documentElement.style.overflow,focus:document.activeElement,hold:0,held:false};
  document.documentElement.style.overflow='hidden';document.documentElement.classList.add('vv-lock');
  /* заранее загрузить все картинки */
  PRODUCTS.forEach(function(p){var im=new Image();im.src=SHOTS+p[1]+'.webp'});
  if(location.hash!=='#video'){try{history.pushState({vv:1},'','#video');P.pushed=true}catch(e){}}
  stage.addEventListener('pointerdown',onDown);
  stage.addEventListener('pointerup',onUp);
  stage.addEventListener('click',onClick);
  stage.addEventListener('pointercancel',function(){clearTimeout(P.hold);if(P.held){P.held=false;setPlay(true)}});
  stage.addEventListener('contextmenu',function(e){e.preventDefault()});
  ov.addEventListener('click',function(e){if(e.target===ov)close()});
  document.addEventListener('keydown',onKey);
  document.addEventListener('visibilitychange',onVis);
  go(0);
  P.last=performance.now();P.raf=requestAnimationFrame(tick);
  var x=stage.querySelector('[data-vv="x"]');x&&x.focus({preventScroll:true});
}

function go(i,back){
  if(!P)return;
  i=Math.max(0,Math.min(P.scenes.length-1,i));
  var old=P.cur;
  var wrap=document.createElement('div');wrap.innerHTML=sceneHtml(P.scenes[i],P.lang,i,P.scenes.length);
  var el=wrap.firstChild;if(back)el.classList.add('vv-back');
  P.stage.insertBefore(el,P.stage.querySelector('.vv-top'));
  P.cur=el;P.i=i;P.t=0;
  if(old)setTimeout(function(){old.remove()},600);
  var dark=P.scenes[i].k==='chapter'||(P.scenes[i].k==='product'&&/#2f4bff|#ff4b2b/.test(el.getAttribute('style')));
  [].forEach.call(P.bars,function(b,k){b.classList.toggle('vv-dark',dark);b.firstChild.style.width=k<i?'100%':'0'});
  if(!P.playing&&P.scenes[i].k!=='outro')setPlay(true);
}

function tick(now){
  if(!P)return;
  var dt=now-P.last;P.last=now;
  if(P.playing){
    P.t+=Math.min(dt,100);
    var sc=P.scenes[P.i],f=Math.min(1,P.t/sc.dur);
    P.bars[P.i].firstChild.style.width=(f*100)+'%';
    if(P.t>=sc.dur){
      if(P.i<P.scenes.length-1)go(P.i+1);else setPlay(false,true);
    }
  }
  P.raf=requestAnimationFrame(tick);
}

function setPlay(on,ended){
  if(!P)return;P.playing=on;
  P.stage.classList.toggle('vv-paused',!on&&!ended);
  var b=P.stage.querySelector('[data-vv="pp"]');var u=UI[P.lang];
  if(b){b.innerHTML=on?PAUSE:PLAY;b.setAttribute('aria-label',on?u.pause:u.play)}
}

function onDown(e){
  if(!P||e.button>0)return;
  if(e.target.closest('a,button'))return;
  P.held=false;clearTimeout(P.hold);
  P.hold=setTimeout(function(){if(P&&P.playing){P.held=true;setPlay(false)}},260);
}
function onUp(e){
  if(!P)return;clearTimeout(P.hold);
  if(P.held){P.held=false;setPlay(true);return}
  if(e.button>0||e.target.closest('a,button'))return; /* кнопки обрабатывает onClick */
  var r=P.stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
  if(P.lang==='he')x=1-x;
  if(x<0.32)go(P.i-1,true);else go(P.i+1);
}
function onClick(e){
  if(!P)return;
  var t=e.target.closest('[data-vv]');if(!t)return;
  var a=t.getAttribute('data-vv');
  if(a==='x'){close();return}
  if(a==='pp'){var sc=P.scenes[P.i];if(!P.playing&&P.i===P.scenes.length-1&&P.t>=sc.dur){go(0);setPlay(true)}else setPlay(!P.playing);return}
  if(a==='again'){go(0);setPlay(true);return}
  if(a==='go'){close(true);return}
}
function onKey(e){
  if(!P)return;
  if(e.key==='Escape'){e.preventDefault();close();}
  else if(e.key===' '||e.key==='k'){if(e.target.closest&&e.target.closest('a,button'))return;e.preventDefault();setPlay(!P.playing)}
  else if(e.key==='ArrowRight'){go(P.lang==='he'?P.i-1:P.i+1,P.lang==='he')}
  else if(e.key==='ArrowLeft'){go(P.lang==='he'?P.i+1:P.i-1,P.lang!=='he')}
  else if(e.key==='Tab'){ /* фокус не выходит из окна */
    var f=[].slice.call(P.stage.querySelectorAll('a[href],button'));if(!f.length)return;
    var a=f[0],z=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
  }
}
function onVis(){if(P&&document.hidden&&P.playing)setPlay(false)}

function teardown(toTools){
  if(!P)return;var p=P;P=null;
  cancelAnimationFrame(p.raf);clearTimeout(p.hold);
  document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',onVis);
  document.documentElement.style.overflow=p.prevOverflow||'';document.documentElement.classList.remove('vv-lock');
  p.ov.remove();
  if(toTools){
    setTimeout(function(){ /* после «назад» браузер сам возвращает прокрутку, поэтому чуть позже */
      var sec=document.querySelector('.lang-section.active .tools-grid')||document.querySelector('.tools-grid');
      if(sec){var y=sec.getBoundingClientRect().top+window.pageYOffset-90;window.scrollTo({top:y,behavior:reduced()?'auto':'smooth'})}
    },120);
  }else if(p.focus&&p.focus.focus){try{p.focus.focus({preventScroll:true})}catch(e){}}
}
function close(toTools){
  if(!P)return;
  var pushed=P.pushed;
  if(pushed&&location.hash==='#video'){P.closing=toTools?'tools':'x';history.back();return}
  teardown(toTools);
  if(location.hash==='#video'){try{history.replaceState(history.state,'',location.pathname+location.search)}catch(e){}}
}
window.addEventListener('popstate',function(){
  if(P&&location.hash!=='#video'){teardown(P.closing==='tools')}
  else if(!P&&location.hash==='#video'){open()}
});

document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-vart-video]');
  if(b){e.preventDefault();open()}
});

function init(){
  addCss();renderPosters();
  if(location.hash==='#video')open();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

window.VArtVideo={open:open,close:close};
})();
