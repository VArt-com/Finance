/*! Yulia Fit © 2025-2026 VArt Tools, org-va.com. Дневник питания. Данные о продуктах: מאגר התזונה הלאומי (משרד הבריאות), data.gov.il */
/* Дневник питания и баланс калорий.
   Всё хранится только на телефоне человека (localStorage), на сервер ничего не уходит.
   База продуктов «צמרת» загружается один раз прямо с data.gov.il и сохраняется на телефоне. */
(function(){
'use strict';
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=(s,r=document)=>r.querySelector(s);
const R=x=>Math.round(x||0), R1=x=>Math.round((x||0)*10)/10;

/* ───── источник данных ───── */
const API='https://data.gov.il/api/3/action/datastore_search';
const RID_FOODS='c3cb0630-0650-46c1-a068-82d575c094b2';     // продукты, на 100 г
const RID_WEIGHTS='755d28c0-75f7-40e1-9c8c-ecdd106f9b2d';   // вес порций по продуктам
const RID_UNITS='98fb46fe-e8de-4067-94d2-b0a8ea4269da';     // названия порций
const FIELDS='Code,shmmitzrach,english_name,food_energy,protein,total_fat,carbohydrates,total_dietary_fiber';
const DB_KEY='yfit_fdb',DB_V=1,DB_DAYS=90;

/* ───── тексты ───── */
const TX={ru:{
 tab:'Питание',title:'Дневник питания',today:'Сегодня',yest:'Вчера',
 eaten:'Съедено',spent:'Потрачено',bal:'Баланс',surplus:'Профицит',deficit:'Дефицит',even:'Ровно',
 balSur:'Ты съел(а) больше, чем потратил(а) тело',balDef:'Тело потратило больше, чем ты съел(а)',balEven:'Съедено примерно столько, сколько потрачено',
 goalLine:(g,k)=>`Для цели «${g}» — около <b>${k}</b> ккал в день.`,left:k=>`Осталось ${k} ккал.`,over:k=>`Больше цели на ${k} ккал.`,
 g1:'Похудение',g2:'Поддержание',g3:'Набор массы',
 prot:'Белки',fat:'Жиры',carb:'Углеводы',kcal:'ккал',g:'г',min:'мин',
 meals:['Завтрак','Обед','Ужин','Перекус'],
 add:'Добавить продукт',search:'Найди продукт: курица, хумус, пита…',searchHe:'Можно писать или сказать голосом 🎤, по-русски или на иврите',
 dbLoading:'Загружаю израильскую базу продуктов (один раз, ~1 МБ)…',dbErr:'Базу продуктов не удалось загрузить. Проверь интернет и нажми «Повторить». Пока можно добавить свой продукт.',retry:'Повторить',
 dbOk:n=>`База продуктов Минздрава Израиля: ${n} продуктов. Значения на 100 г.`,
 nothing:'Ничего не нашлось. Попробуй другое слово или добавь свой продукт.',recent:'Недавние',my:'Мои продукты',
 per100:'на 100 г',grams:'Сколько грамм',meal:'Приём пищи',addBtn:'Добавить в дневник',cancel:'Отмена',portion:'Порции',
 own:'Свой продукт',ownT:'Свой продукт (по этикетке, на 100 г)',ownName:'Название',save:'Сохранить',
 empty:'Пока ничего не записано.',del:'Удалить',
 act:'Активность за день',actWork:'Тренировки в приложении',actAdd:'Добавить активность',actNone:'Тренировок за этот день нет.',
 acts:[['walk','Ходьба',3.5],['fastwalk','Быстрая ходьба',4.8],['run','Бег',9],['bike','Велосипед',7],['swim','Плавание',6],['gym','Тренировка в зале',5],['dance','Танцы',5],['yoga','Йога, растяжка',2.5],['house','Уборка, работа по дому',3]],
 how:'Как считается расход',bmr:'Основной обмен (тело в покое)',life:'Обычные дела за день',work:'Тренировки и активность',
 prof:'Мои данные',profT:'Мои данные для расчёта',sex:'Пол',f:'Женщина',m:'Мужчина',age:'Возраст',h:'Рост, см',w:'Вес, кг',
 lifeL:'Образ жизни (без тренировок)',lifes:['Сидячий: офис, мало хожу','Умеренный: много хожу пешком','Подвижный: работа на ногах'],goal:'Цель',
 profNeed:'Чтобы посчитать, сколько тратит твоё тело, заполни свои данные. Они хранятся только на этом телефоне.',
 fill:'Заполни возраст, рост и вес',saved:'Сохранено',added:'Добавлено в дневник',
 privacy:'Дневник хранится только на этом телефоне. На сервер ничего не отправляется.',
 src:'Продукты: מאגר התזונה הלאומי «צמרת», Министерство здравоохранения Израиля (data.gov.il, открытые данные).',
 disc:'Расчёты приблизительные (формула Миффлина — Сан Жеора и средние нормы расхода для упражнений). Это не медицинская рекомендация. При болезнях, беременности или проблемах с питанием — только вместе с врачом или диетологом.',
 floor:'Цель поднята до безопасного минимума.',
 edit:'Изменить',kcalShort:'ккал',fiber:'Клетчатка'
},he:{
 tab:'תזונה',title:'יומן תזונה',today:'היום',yest:'אתמול',
 eaten:'נאכל',spent:'נשרף',bal:'מאזן',surplus:'עודף',deficit:'גירעון',even:'מאוזן',
 balSur:'אכלת יותר ממה שהגוף שרף',balDef:'הגוף שרף יותר ממה שאכלת',balEven:'אכלת בערך כמו שהגוף שרף',
 goalLine:(g,k)=>`למטרה «${g}» — כ־<b>${k}</b> קלוריות ביום.`,left:k=>`נשארו ${k} קלוריות.`,over:k=>`מעל המטרה ב־${k} קלוריות.`,
 g1:'ירידה במשקל',g2:'שמירה',g3:'עלייה במסה',
 prot:'חלבון',fat:'שומן',carb:'פחמימות',kcal:'קק״ל',g:'גר׳',min:'דק׳',
 meals:['ארוחת בוקר','ארוחת צהריים','ארוחת ערב','נשנוש'],
 add:'הוספת מזון',search:'חפשו מזון: עוף, חומוס, פיתה…',searchHe:'אפשר לכתוב או לומר בקול 🎤, בעברית או ברוסית',
 dbLoading:'טוענת את מאגר המזון הישראלי (פעם אחת, כ־1 MB)…',dbErr:'לא הצלחנו לטעון את מאגר המזון. בדקו את האינטרנט ולחצו «שוב». בינתיים אפשר להוסיף מזון משלכם.',retry:'שוב',
 dbOk:n=>`מאגר המזון של משרד הבריאות: ${n} מזונות. ערכים ל־100 גרם.`,
 nothing:'לא נמצא. נסו מילה אחרת או הוסיפו מזון משלכם.',recent:'אחרונים',my:'המזונות שלי',
 per100:'ל־100 גר׳',grams:'כמה גרם',meal:'ארוחה',addBtn:'הוספה ליומן',cancel:'ביטול',portion:'מנות',
 own:'מזון משלי',ownT:'מזון משלי (לפי התווית, ל־100 גר׳)',ownName:'שם',save:'שמירה',
 empty:'עדיין לא נרשם כלום.',del:'מחיקה',
 act:'פעילות ביום',actWork:'אימונים באפליקציה',actAdd:'הוספת פעילות',actNone:'אין אימונים ביום הזה.',
 acts:[['walk','הליכה',3.5],['fastwalk','הליכה מהירה',4.8],['run','ריצה',9],['bike','אופניים',7],['swim','שחייה',6],['gym','אימון בחדר כושר',5],['dance','ריקוד',5],['yoga','יוגה, מתיחות',2.5],['house','ניקיון, עבודות בית',3]],
 how:'איך מחושב השריפה',bmr:'חילוף חומרים בסיסי (במנוחה)',life:'פעילות יומיומית רגילה',work:'אימונים ופעילות',
 prof:'הנתונים שלי',profT:'הנתונים שלי לחישוב',sex:'מין',f:'אישה',m:'גבר',age:'גיל',h:'גובה, ס״מ',w:'משקל, ק״ג',
 lifeL:'אורח חיים (בלי אימונים)',lifes:['יושבני: משרד, מעט הליכה','בינוני: הרבה הליכה','פעיל: עבודה על הרגליים'],goal:'מטרה',
 profNeed:'כדי לחשב כמה הגוף שלך שורף, מלאו את הנתונים. הם נשמרים רק בטלפון הזה.',
 fill:'מלאו גיל, גובה ומשקל',saved:'נשמר',added:'נוסף ליומן',
 privacy:'היומן נשמר רק בטלפון הזה. שום דבר לא נשלח לשרת.',
 src:'מזונות: מאגר התזונה הלאומי «צמרת», משרד הבריאות (data.gov.il, מידע פתוח).',
 disc:'החישובים משוערים (נוסחת מיפלין–סנט ג׳אור וערכי שריפה ממוצעים לפעילות). זו אינה המלצה רפואית. במחלות, בהריון או בבעיות אכילה — רק יחד עם רופא/ה או דיאטנית.',
 floor:'המטרה הועלתה למינימום בטוח.',
 edit:'עריכה',kcalShort:'קק״ל',fiber:'סיבים'
}};
const LIFE=[1.2,1.35,1.5],GOALS=[-.18,0,.1];

/* ───── русские слова → иврит (для поиска по-русски) ───── */
const RU={
 'хлеб':['לחם'],'батон':['לחם'],'пита':['פיתה'],'питы':['פיתה'],'лаваш':['לאפה','לאפות'],'лафа':['לאפה'],'багет':['באגט'],'хала':['חלה'],'булк':['לחמניה','לחמנייה'],'тост':['טוסט'],'бублик':['בייגל'],'бейгл':['בייגל'],'круассан':['קרואסון'],'бурекас':['בורקס'],'пицц':['פיצה'],'шакшук':['שקשוקה'],'фалафел':['פלאפל'],'хумус':['חומוס'],'тхин':['טחינה'],'кхин':['טחינה'],'шаурм':['שווארמה','שוורמה'],'шницел':['שניצל'],'сабих':['סביח'],'кубэ':['קובה'],'кубе':['קובה'],'маца':['מצה'],'мацa':['מצה'],
 'рис':['אורז'],'гречк':['כוסמת'],'овсян':['שיבולת שועל'],'геркулес':['שיבולת שועל'],'овес':['שיבולת שועל'],'макарон':['פסטה','מקרוני','אטריות'],'паст':['פסטה'],'спагетти':['ספגטי'],'лапш':['אטריות'],'кускус':['קוסקוס'],'булгур':['בורגול'],'птитим':['פתיתים'],'киноа':['קינואה'],'кукуруз':['תירס'],'перлов':['גריסים'],'хлопь':['פתיתי','קורנפלקס'],'мюсли':['מוזלי','גרנולה'],'гранол':['גרנולה'],'мука':['קמח'],'муки':['קמח'],
 'картош':['תפוח אדמה','תפוחי אדמה'],'картоф':['תפוח אדמה','תפוחי אדמה'],'батат':['בטטה'],'пюре':['פירה'],'фри':['צ\'יפס','ציפס'],'чипс':['צ\'יפס','ציפס'],
 'курин':['עוף'],'куриц':['עוף'],'курочк':['עוף'],'грудк':['חזה'],'бедр':['ירך','שוק'],'индейк':['הודו'],'индюш':['הודו'],'говяд':['בקר'],'говяж':['בקר'],'телят':['עגל'],'бараньи':['כבש'],'баранин':['כבש'],'ягнят':['טלה'],'фарш':['טחון'],'котлет':['קציצ'],'печень':['כבד'],'печёнк':['כבד'],'колбас':['נקניק'],'сосиск':['נקניקיה','נקניקייה'],'ветчин':['נקניק'],'мясо':['בשר'],'мяса':['בשר'],'стейк':['סטייק','אנטריקוט'],
 'рыб':['דג'],'лосос':['סלמון'],'семг':['סלמון'],'сёмг':['סלמון'],'тунец':['טונה'],'тунц':['טונה'],'треск':['בקלה'],'тилапи':['אמנון'],'амнон':['אמנון'],'сардин':['סרדין'],'селёдк':['הרינג','מליח'],'селедк':['הרינג','מליח'],'скумбри':['מקרל'],'карп':['קרפיון'],'дорад':['דניס'],'креветк':['שרימפס'],
 'яйц':['ביצה','ביצים'],'яиц':['ביצה','ביצים'],'яйко':['ביצה'],'омлет':['חביתה'],'желток':['חלמון'],'белок':['חלבון'],
 'молок':['חלב'],'кефир':['קפיר'],'йогурт':['יוגורט','יוגורט'],'творог':['גבינה לבנה','קוטג'],'коттедж':['קוטג'],'котедж':['קוטג'],'сыр':['גבינה'],'сметан':['שמנת חמוצה'],'сливк':['שמנת'],'сливочн':['חמאה'],'лабан':['לבן'],'лэбэн':['לבן'],'лабане':['לבנה'],'мотсарел':['מוצרלה'],'моцарел':['מוצרלה'],'пармезан':['פרמזן'],'фет':['פטה','בולגרית'],'брынз':['בולגרית','פטה'],'бульгар':['בולגרית'],'цфатит':['צפתית'],'эмек':['עמק'],'гауд':['גאודה'],'пудинг':['פודינג','מעדן'],'мааден':['מעדן'],'протеин':['חלבון'],
 'масло':['שמן'],'оливков':['זית'],'маслин':['זית'],'оливк':['זית'],'майонез':['מיונז'],'кетчуп':['קטשופ'],'горчиц':['חרדל'],'соус':['רוטב'],'маргарин':['מרגרינה'],
 'помидор':['עגבני'],'томат':['עגבני'],'огур':['מלפפון'],'перец':['פלפל'],'перц':['פלפל'],'лук':['בצל'],'чеснок':['שום'],'морков':['גזר'],'капуст':['כרוב'],'брокколи':['ברוקולי'],'цветн':['כרובית'],'кабачк':['קישוא'],'цукини':['קישוא'],'баклажан':['חציל'],'салат':['סלט','חסה'],'шпинат':['תרד'],'свекл':['סלק'],'свёкл':['סלק'],'тыкв':['דלעת'],'грибы':['פטריות'],'гриб':['פטרי'],'шампиньон':['פטריות'],'редис':['צנונית'],'сельдер':['סלרי'],'петрушк':['פטרוזיליה'],'укроп':['שמיר'],'кинз':['כוסברה'],'горох':['אפונה'],'горош':['אפונה'],'фасол':['שעועית'],'чечевиц':['עדשים'],'нут':['חומוס'],'соя':['סויה'],'сои':['סויה'],'тофу':['טופו'],'авокадо':['אבוקדו'],'зелень':['עלים'],
 'яблок':['תפוח עץ','תפוח'],'банан':['בננה'],'апельсин':['תפוז'],'мандарин':['קלמנטינה','מנדרינה'],'грейпфрут':['אשכולית'],'лимон':['לימון'],'виноград':['ענבים'],'арбуз':['אבטיח'],'дын':['מלון'],'клубник':['תות'],'черешн':['דובדבן'],'вишн':['דובדבן'],'персик':['אפרסק'],'нектарин':['נקטרינה'],'абрикос':['משמש'],'слив':['שזיף'],'груш':['אגס'],'манго':['מנגו'],'ананас':['אננס'],'киви':['קיווי'],'гранат':['רימון'],'инжир':['תאנה','תאנים'],'финик':['תמר'],'хурм':['אפרסמון'],'черник':['אוכמניות'],'изюм':['צימוקים'],'сухофрукт':['מיובש'],'фрукт':['פרי'],'овощ':['ירק'],
 'орех':['אגוז'],'грецк':['אגוזי מלך','אגוז מלך'],'миндал':['שקד'],'арахис':['בוטנים'],'кешью':['קשיו'],'фисташк':['פיסטוק'],'фундук':['לוז'],'семечк':['גרעינים'],'кунжут':['שומשום'],'чиа':['צ\'יה','ציה'],'лён':['פשתן'],'льнян':['פשתן'],'арахисов':['חמאת בוטנים'],
 'сахар':['סוכר'],'мёд':['דבש'],'мед':['דבש'],'варень':['ריבה'],'джем':['ריבה'],'шоколад':['שוקולד'],'конфет':['סוכריה','ממתק'],'печенье':['עוגיות','עוגיה'],'торт':['עוגה'],'пирог':['עוגה','פשטידה'],'пирож':['עוגה'],'вафл':['ופל'],'мороженое':['גלידה'],'морожен':['גלידה'],'халв':['חלבה'],'бамба':['במבה'],'бисли':['ביסלי'],'попкорн':['פופקורן'],'крекер':['קרקר'],'хлебц':['פריכית','פריכיות'],'сухар':['קרקר','צנים'],
 'сок':['מיץ'],'кофе':['קפה'],'чай':['תה'],'какао':['קקאו'],'кола':['קולה'],'пиво':['בירה'],'вино':['יין'],'вода':['מים'],'лимонад':['לימונדה'],'смузи':['שייק'],'коктейл':['שייק'],
 'суп':['מרק'],'бульон':['מרק'],'борщ':['בורשט','מרק סלק'],'запеканк':['פשטידה'],'кугл':['קוגל'],'вареник':['כיסונים'],'пельмен':['כיסונים'],'блин':['פנקייק','בלינצ\'ס'],'оладь':['לביבות','לביבה'],'драник':['לביבות'],'сырник':['לביבות גבינה'],'каша':['דייסה'],'каши':['דייסה'],'манк':['סולת'],
 'варен':['מבושל'],'жарен':['מטוגן'],'запечен':['אפוי'],'запечён':['אפוי'],'гриль':['צלוי'],'свеж':['טרי'],'консерв':['משומר'],'сух':['יבש'],'обезжир':['דל שומן'],'нежир':['דל שומן'],'цельн':['מלא']
};
const NIQ=/[\u0591-\u05C7]/g;
const norm=s=>String(s||'').toLowerCase().replace(NIQ,'').replace(/[׳״"'`’]/g,'').replace(/ё/g,'е').replace(/[(),.%\-–/]+/g,' ').replace(/\s+/g,' ').trim();
const RU_KEYS=Object.keys(RU).map(k=>[norm(k),RU[k].map(norm)]);
function altsFor(tok){
  if(!/[а-я]/.test(tok))return [tok];
  const out=new Set();
  if(tok.length<3)return [tok];
  let best=null;
  for(const [k,v] of RU_KEYS){if(k.startsWith(tok))v.forEach(x=>out.add(x));else if(tok.startsWith(k)&&(!best||k.length>best[0].length))best=[k,v]}
  if(best&&!out.size)best[1].forEach(x=>out.add(x));
  return out.size?[...out]:[tok];
}

/* ───── состояние ───── */
let cx=null;          // контекст приложения
const F={date:null,q:'',pick:null,own:false,actOpen:false,profOpen:false,meal:null};
let db=null,dbState='idle',dbErrTxt='';  // db: {f:[[code,he,en,kcal,p,f,c,fib]], n:[норм.имя]}
let units=null;const portions={};

const tt=k=>{const L=TX[cx.lang]||TX.ru;return L[k]!==undefined?L[k]:TX.ru[k]};
const dkey=d=>{const z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())};
const today=()=>dkey(new Date());
const prof=()=>LS.get('yfit_prof',null);
const days=()=>LS.get('yfit_food',{});
const dayOf=k=>{const d=days()[k]||{};return {e:d.e||[],a:d.a||[]}};
function saveDay(k,d){const all=days();if(!d.e.length&&!d.a.length)delete all[k];else all[k]=d;
  const ks=Object.keys(all).sort();while(ks.length>180)delete all[ks.shift()];LS.set('yfit_food',all)}

/* ───── база продуктов ───── */
const ruName=he=>window.YFoodRU?YFoodRU.ru(he):null;
function dbFromRows(rows){return {f:rows,n:rows.map(r=>norm(r[1]+' '+(r[2]||'')+' '+(ruName(r[1])||'')))}}
/* имя продукта на языке интерфейса: по-русски — перевод по словарю, если его нет — английское, иначе иврит */
function nm(r){if(cx.lang!=='ru')return {t:r[1],s:''};const x=ruName(r[1])||r[2]||'';return x?{t:x,s:r[1]}:{t:r[1],s:''}}
function nmE(n){if(cx.lang!=='ru')return n;return ruName(n)||n}
function dbCached(){const c=LS.get(DB_KEY,null);if(c&&c.v===DB_V&&Array.isArray(c.f)&&c.f.length>500)return c;return null}
async function fetchJSON(url,ms){
  const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),ms||30000);
  try{const r=await fetch(url,{signal:ctl.signal});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(!j||!j.success)throw new Error('API');return j.result}
  finally{clearTimeout(to)}
}
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:null};
function rowFrom(r){
  const he=String(r.shmmitzrach||'').trim(),k=num(r.food_energy);if(!he||k===null)return null;
  const code=String(r.Code==null?'':r.Code).trim();
  return [code,he,String(r.english_name||'').trim(),R(k),R1(num(r.protein)),R1(num(r.total_fat)),R1(num(r.carbohydrates)),R1(num(r.total_dietary_fiber))];
}
async function loadDB(force){
  if(dbState==='loading')return;
  if(!force){const c=dbCached();if(c){db=dbFromRows(c.f);dbState='ok';
    if(Date.now()-c.ts>DB_DAYS*864e5&&navigator.onLine)refreshDB();return}}
  dbState='loading';drawResults();
  try{
    let rows=[],off=0,total=Infinity;
    while(rows.length<total&&off<20000){
      const res=await fetchJSON(`${API}?resource_id=${RID_FOODS}&limit=5000&offset=${off}&fields=${FIELDS}`,45000);
      total=+res.total||0;const recs=res.records||[];if(!recs.length)break;
      recs.forEach(r=>{const x=rowFrom(r);if(x)rows.push(x)});off+=recs.length;
    }
    if(rows.length<100)throw new Error('empty');
    LS.set(DB_KEY,{v:DB_V,ts:Date.now(),f:rows});
    db=dbFromRows(rows);dbState='ok';
  }catch(e){dbState=db?'ok':'err';dbErrTxt=String(e&&e.message||e)}
  drawResults();
}
async function refreshDB(){const keep=db;try{db=null;dbState='idle';await loadDB(true)}finally{if(!db){db=keep;dbState=keep?'ok':'err'}}}
async function loadPortions(code){
  if(!code||/^my/.test(code)||portions[code])return;
  portions[code]='…';
  try{
    if(!units){const u=await fetchJSON(`${API}?resource_id=${RID_UNITS}&limit=2000`,20000);units={};(u.records||[]).forEach(r=>{const id=String(r.smlmida==null?'':r.smlmida).trim();if(id)units[id]=String(r.shmmida||'').trim()})}
    const flt=encodeURIComponent(JSON.stringify({mmitzrach:isNaN(+code)?code:+code}));
    const w=await fetchJSON(`${API}?resource_id=${RID_WEIGHTS}&limit=50&filters=${flt}`,20000);
    const seen={};portions[code]=(w.records||[]).map(r=>{const m=String(r.mida==null?'':r.mida).trim(),g=num(r.mishkal);return units[m]&&g>0?[units[m],R1(g)]:null})
      .filter(x=>x&&!seen[x[0]]&&(seen[x[0]]=1)).slice(0,6);
  }catch(e){portions[code]=[]}
  if(F.pick&&F.pick.r[0]===code)drawPick();
}

/* ───── поиск ───── */
function myFoods(){return LS.get('yfit_myfoods',[])}
function recent(){return LS.get('yfit_recent',[])}
function search(q){
  const toks=norm(q).split(' ').filter(Boolean);if(!toks.length)return [];
  const alts=toks.map(altsFor);
  const pool=[];
  myFoods().forEach(r=>pool.push([r,norm(r[1]),3]));
  recent().forEach(r=>pool.push([r,norm(r[1]+' '+(r[2]||'')+' '+(ruName(r[1])||'')),2]));
  if(db)db.f.forEach((r,i)=>pool.push([r,db.n[i],0]));
  const seen={},out=[];
  for(const [r,n,bonus] of pool){
    const id=r[0]+'|'+r[1];if(seen[id])continue;
    let ok=true,score=bonus;
    for(let i=0;i<alts.length&&ok;i++){
      let hit=false;
      for(const a of alts[i]){const p=n.indexOf(a);if(p>=0){hit=true;if(p===0)score+=i===0?6:2;else if(n[p-1]===' ')score+=i===0?3:1;break}}
      ok=hit;
    }
    if(!ok)continue;seen[id]=1;
    score-=n.length/60;out.push([score,r]);
  }
  return out.sort((a,b)=>b[0]-a[0]).slice(0,40).map(x=>x[1]);
}

/* ───── расчёты ───── */
function bmrOf(p){return 10*p.w+6.25*p.h-5*p.age+(p.sex==='m'?5:-161)}
function workoutsOf(k){
  const h=cx.hist();
  return h.filter(x=>dkey(new Date(x.ts))===k).map(x=>{
    const mins=Math.min(150,Math.max(0,+x.mins||0)),cardio=(x.ex||[]).some(e=>e.id==='cardio');
    return {name:cx.lang==='he'?(x.dn&&x.dn[1]):(x.dn&&x.dn[0]),mins,met:cardio?6.5:5};
  });
}
function calcDay(k){
  const p=prof(),d=dayOf(k);
  const eat={k:0,p:0,f:0,c:0};d.e.forEach(e=>{eat.k+=e.k;eat.p+=e.p;eat.f+=e.f;eat.c+=e.c});
  if(!p)return {eat,d};
  const bmr=bmrOf(p),life=bmr*(LIFE[p.life]||1.2)-bmr;
  const wk=workoutsOf(k),acts=tt('acts');
  let work=0;
  wk.forEach(w=>{w.kc=(w.met-1)*p.w*w.mins/60;work+=w.kc});
  d.a.forEach(a=>{const m=acts.find(x=>x[0]===a.k);a.kc=m?(m[2]-1)*p.w*a.min/60:0;work+=a.kc});
  const spent=bmr+life+work,bal=eat.k-spent;
  const g=GOALS[p.goal==null?1:p.goal];let target=spent*(1+g),floor=false;const fl=p.sex==='m'?1500:1200;if(target<fl){target=fl;floor=true}
  const protT=p.w*(g<0?2.1:g>0?1.9:1.8);
  return {eat,d,p,bmr,life,work,wk,spent,bal,target,floor,protT,fatT:p.w*(g<0?.8:.9),carbT:Math.max(0,(target-protT*4-p.w*(g<0?.8:.9)*9)/4)};
}

/* ───── вид ───── */
function dayLabel(k){
  if(k===today())return tt('today');
  const y=new Date();y.setDate(y.getDate()-1);if(k===dkey(y))return tt('yest');
  const [Y,M,D]=k.split('-').map(Number);return new Date(Y,M-1,D).toLocaleDateString(cx.lang==='he'?'he-IL':'ru-RU',{weekday:'short',day:'numeric',month:'short'});
}
function shiftDate(n){const [Y,M,D]=F.date.split('-').map(Number);const d=new Date(Y,M-1,D+n);const k=dkey(d);if(k>today())return;F.date=k;F.pick=null;draw()}
function view(c){
  cx=c;if(!F.date)F.date=today();
  if(!db&&dbState==='idle'){const cc=dbCached();if(cc){db=dbFromRows(cc.f);dbState='ok'}}
  return `<section class="view food" id="foodRoot">${body()}</section>`;
}
function body(){
  const p=prof();
  const head=`<div class="sec"><h2>${tt('title')}</h2><button data-fa="prof">${esc(tt('prof'))}</button></div>
  <div class="fdate"><button class="ibtn" data-fa="prev" aria-label="‹">${cx.lang==='he'?'›':'‹'}</button><b>${esc(dayLabel(F.date))}</b><button class="ibtn" data-fa="next" aria-label="›" ${F.date>=today()?'disabled':''}>${cx.lang==='he'?'‹':'›'}</button></div>`;
  if(!p||F.profOpen)return head+profForm(p)+foot();
  const c=calcDay(F.date);
  return head+balCard(c)+macros(c)+addBox()+mealsList(c)+actBox(c)+howBox(c)+foot();
}
function foot(){return `<p class="fsrc">${esc(tt('privacy'))}</p><p class="fsrc">${esc(tt('src'))}</p><p class="disc">${esc(tt('disc'))}</p>`}
function profForm(p){
  p=p||{sex:'f',age:'',h:'',w:'',life:0,goal:1};
  const sel=(id,arr,v)=>`<select class="search fin" id="${id}">${arr.map((x,i)=>`<option value="${i}" ${+v===i?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
  return `<div class="card fcard"><h3>${esc(tt('profT'))}</h3>${prof()?'':`<p class="muted">${esc(tt('profNeed'))}</p>`}
  <div class="fl"><span>${esc(tt('sex'))}</span><div class="seg" id="fSex"><button type="button" data-fsex="f" class="${p.sex!=='m'?'on':''}">${esc(tt('f'))}</button><button type="button" data-fsex="m" class="${p.sex==='m'?'on':''}">${esc(tt('m'))}</button></div></div>
  <div class="frow3"><label>${esc(tt('age'))}<input class="search fin" id="fAge" type="number" inputmode="numeric" min="14" max="90" value="${esc(p.age)}"/></label>
  <label>${esc(tt('h'))}<input class="search fin" id="fH" type="number" inputmode="numeric" min="120" max="220" value="${esc(p.h)}"/></label>
  <label>${esc(tt('w'))}<input class="search fin" id="fW" type="number" inputmode="decimal" min="35" max="250" step="0.1" value="${esc(p.w)}"/></label></div>
  <label class="fl2">${esc(tt('lifeL'))}${sel('fLife',tt('lifes'),p.life)}</label>
  <label class="fl2">${esc(tt('goal'))}${sel('fGoal',[tt('g1'),tt('g2'),tt('g3')],p.goal==null?1:p.goal)}</label>
  <div class="fbtns"><button class="btn gold" data-fa="profSave">${esc(tt('save'))}</button>${prof()?`<button class="btn" data-fa="profCancel">${esc(tt('cancel'))}</button>`:''}</div></div>`;
}
function balCard(c){
  const b=R(c.bal),abs=Math.abs(b),even=abs<50;
  const kind=even?'even':b>0?'sur':'def';
  const lbl=even?tt('even'):b>0?tt('surplus'):tt('deficit');
  const pct=Math.min(100,c.spent?c.eat.k/c.spent*100:0),tgt=Math.min(100,c.spent?c.target/c.spent*100:0);
  const gName=[tt('g1'),tt('g2'),tt('g3')][c.p.goal==null?1:c.p.goal],left=R(c.target-c.eat.k);
  return `<div class="card fbal ${kind}">
   <div class="fbtop"><div><span>${esc(tt('eaten'))}</span><b>${R(c.eat.k)}</b></div><div class="fbmid"><span>${esc(tt('bal'))}</span><b>${even?'±0':(b>0?'+':'−')+abs}</b><em>${esc(lbl)}</em></div><div><span>${esc(tt('spent'))}</span><b>${R(c.spent)}</b></div></div>
   <div class="fbar" role="img" aria-label="${esc(tt('eaten'))} ${R(c.eat.k)} / ${esc(tt('spent'))} ${R(c.spent)} ${esc(tt('kcal'))}"><i style="width:${pct.toFixed(1)}%"></i><s style="inset-inline-start:${tgt.toFixed(1)}%"></s></div>
   <p class="fbtx">${esc(even?tt('balEven'):b>0?tt('balSur'):tt('balDef'))}. ${tt('goalLine')(esc(gName),R(c.target))} ${left>=0?esc(tt('left')(left)):esc(tt('over')(-left))}${c.floor?' '+esc(tt('floor')):''}</p></div>`;
}
function macros(c){
  const m=(n,v,t)=>`<div class="stat"><b>${R(v)}<small>/${R(t)}</small></b><span>${esc(n)}, ${esc(tt('g'))}</span><i class="fmb"><i style="width:${Math.min(100,t?v/t*100:0).toFixed(0)}%"></i></i></div>`;
  return `<div class="stats fmac">${m(tt('prot'),c.eat.p,c.protT)}${m(tt('fat'),c.eat.f,c.fatT)}${m(tt('carb'),c.eat.c,c.carbT)}</div>`;
}
function addBox(){
  return `<div class="sec"><h2>${esc(tt('add'))}</h2><button data-fa="own">+ ${esc(tt('own'))}</button></div>
  <input class="search" id="fq" data-voice type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(tt('search'))}" value="${esc(F.q)}" aria-label="${esc(tt('search'))}"/>
  <div id="fOwn">${F.own?ownForm():''}</div><div id="fPick"></div><div id="fRes"></div>`;
}
function ownForm(){
  return `<div class="card fcard"><h3>${esc(tt('ownT'))}</h3>
  <label class="fl2">${esc(tt('ownName'))}<input class="search fin" id="oN" data-voice maxlength="60"/></label>
  <div class="frow4"><label>${esc(tt('kcal'))}<input class="search fin" id="oK" type="number" inputmode="decimal" min="0"/></label><label>${esc(tt('prot'))}<input class="search fin" id="oP" type="number" inputmode="decimal" min="0" step="0.1"/></label><label>${esc(tt('fat'))}<input class="search fin" id="oF" type="number" inputmode="decimal" min="0" step="0.1"/></label><label>${esc(tt('carb'))}<input class="search fin" id="oC" type="number" inputmode="decimal" min="0" step="0.1"/></label></div>
  <div class="fbtns"><button class="btn gold" data-fa="ownSave">${esc(tt('save'))}</button><button class="btn" data-fa="ownCancel">${esc(tt('cancel'))}</button></div></div>`;
}
function resRow(r,i){
  const x=nm(r);
  return `<button class="frow" data-fpick="${i}"><span class="fn"><b>${esc(x.t)}</b>${x.s?`<small lang="he" dir="rtl">${esc(x.s)}</small>`:''}</span><span class="fk"><b>${R(r[3])}</b><small>${esc(tt('kcalShort'))}/100${esc(tt('g'))}</small></span></button>`;
}
let shown=[];
function drawResults(){
  const box=$('#fRes');if(!box)return;
  const q=F.q.trim();let html='';
  if(!q){
    const rc=recent().slice(0,8),my=myFoods();shown=rc.concat(my);
    if(rc.length)html+=`<h4 class="fh">${esc(tt('recent'))}</h4><div class="flist">${rc.map((r,i)=>resRow(r,i)).join('')}</div>`;
    if(my.length)html+=`<h4 class="fh">${esc(tt('my'))}</h4><div class="flist">${my.map((r,i)=>resRow(r,rc.length+i)).join('')}</div>`;
    if(!html)html=`<p class="fsrc">${esc(tt('searchHe'))}</p>`;
  }else{
    if(!db&&dbState!=='loading'&&dbState!=='err')loadDB();
    shown=search(q);
    html=shown.length?`<div class="flist">${shown.map(resRow).join('')}</div>`:'';
    if(dbState==='loading')html=`<p class="fload"><i></i>${esc(tt('dbLoading'))}</p>`+html;
    else if(dbState==='err')html=`<div class="card ferr"><p>${esc(tt('dbErr'))}</p><button class="btn" data-fa="retry">${esc(tt('retry'))}</button></div>`+html;
    else if(!shown.length)html=`<p class="muted">${esc(tt('nothing'))}</p>`;
    if(db&&dbState==='ok')html+=`<p class="fsrc">${esc(tt('dbOk')(db.f.length))}</p>`;
  }
  box.innerHTML=html;
}
function drawPick(){
  const box=$('#fPick');if(!box)return;
  if(!F.pick){box.innerHTML='';return}
  const r=F.pick.r,g=F.pick.g,k=g/100;
  const ps=Array.isArray(portions[r[0]])?portions[r[0]]:[];
  const meals=tt('meals');
  const x=nm(r);
  box.innerHTML=`<div class="card fcard fpick"><h3>${esc(x.t)}</h3>${x.s?`<p class="muted" lang="he" dir="rtl">${esc(x.s)}</p>`:''}
   <p class="fsrc">${esc(tt('per100'))}: ${R(r[3])} ${esc(tt('kcal'))} · ${esc(tt('prot'))} ${R1(r[4])} · ${esc(tt('fat'))} ${R1(r[5])} · ${esc(tt('carb'))} ${R1(r[6])}</p>
   ${ps.length?`<div class="chips fpor">${ps.map(x=>`<button class="chip" data-fg="${x[1]}">${esc(x[0])} · ${x[1]} ${esc(tt('g'))}</button>`).join('')}</div>`:''}
   <div class="frow2"><label>${esc(tt('grams'))}<input class="search fin" id="pG" type="number" inputmode="decimal" min="1" max="3000" value="${g}"/></label>
   <label>${esc(tt('meal'))}<select class="search fin" id="pM">${meals.map((m,i)=>`<option value="${i}" ${i===F.pick.m?'selected':''}>${esc(m)}</option>`).join('')}</select></label></div>
   <div class="stats fpk"><div class="stat"><b>${R(r[3]*k)}</b><span>${esc(tt('kcal'))}</span></div><div class="stat"><b>${R1(r[4]*k)}</b><span>${esc(tt('prot'))}</span></div><div class="stat"><b>${R1(r[5]*k)}</b><span>${esc(tt('fat'))}</span></div><div class="stat"><b>${R1(r[6]*k)}</b><span>${esc(tt('carb'))}</span></div></div>
   <div class="fbtns"><button class="btn gold" data-fa="pickAdd">${esc(tt('addBtn'))}</button><button class="btn" data-fa="pickCancel">${esc(tt('cancel'))}</button></div></div>`;
}
function mealsList(c){
  const meals=tt('meals');
  if(!c.d.e.length)return `<div class="sec"><h2>${esc(tt('eaten'))}</h2></div><div class="card muted">${esc(tt('empty'))}</div>`;
  return `<div class="sec"><h2>${esc(tt('eaten'))}</h2><span class="muted">${R(c.eat.k)} ${esc(tt('kcal'))}</span></div>`+meals.map((mn,mi)=>{
    const items=c.d.e.map((e,i)=>[e,i]).filter(([e])=>(e.m||0)===mi);if(!items.length)return '';
    const sum=items.reduce((a,[e])=>a+e.k,0);
    return `<div class="card fmeal"><div class="fmh"><b>${esc(mn)}</b><span>${R(sum)} ${esc(tt('kcal'))}</span></div>${items.map(([e,i])=>`<div class="fent"><span class="fn"><b>${esc(nmE(e.n))}</b><small>${R(e.g)} ${esc(tt('g'))} · ${esc(tt('prot'))} ${R1(e.p)} · ${esc(tt('fat'))} ${R1(e.f)} · ${esc(tt('carb'))} ${R1(e.c)}</small></span><span class="fk"><b>${R(e.k)}</b></span><button class="fx" data-fdel="${i}" aria-label="${esc(tt('del'))}: ${esc(nmE(e.n))}">×</button></div>`).join('')}</div>`;
  }).join('');
}
function actBox(c){
  const acts=tt('acts');
  const wk=c.wk.map(w=>`<div class="fent"><span class="fn"><b>🏋️ ${esc(w.name||'')}</b><small>${R(w.mins)} ${esc(tt('min'))} · ${esc(tt('actWork'))}</small></span><span class="fk"><b>${R(w.kc)}</b></span></div>`).join('');
  const ma=c.d.a.map((a,i)=>{const m=acts.find(x=>x[0]===a.k);return `<div class="fent"><span class="fn"><b>${esc(m?m[1]:a.k)}</b><small>${R(a.min)} ${esc(tt('min'))}</small></span><span class="fk"><b>${R(a.kc)}</b></span><button class="fx" data-fadel="${i}" aria-label="${esc(tt('del'))}">×</button></div>`}).join('');
  return `<div class="sec"><h2>${esc(tt('act'))}</h2><button data-fa="actOpen">+ ${esc(tt('actAdd'))}</button></div>
  <div class="card fmeal">${wk||ma?wk+ma:`<p class="muted">${esc(tt('actNone'))}</p>`}
  ${F.actOpen?`<div class="frow2 fact"><label>${esc(tt('actAdd'))}<select class="search fin" id="aK">${acts.map(a=>`<option value="${a[0]}">${esc(a[1])}</option>`).join('')}</select></label><label>${esc(tt('min'))}<input class="search fin" id="aM" type="number" inputmode="numeric" min="1" max="600" value="30"/></label></div><div class="fbtns"><button class="btn gold" data-fa="actSave">${esc(tt('save'))}</button><button class="btn" data-fa="actCancel">${esc(tt('cancel'))}</button></div>`:''}</div>`;
}
function howBox(c){
  return `<details class="card fhow"><summary>${esc(tt('how'))}</summary>
  <div class="fent"><span class="fn">${esc(tt('bmr'))}</span><span class="fk"><b>${R(c.bmr)}</b></span></div>
  <div class="fent"><span class="fn">${esc(tt('life'))}</span><span class="fk"><b>${R(c.life)}</b></span></div>
  <div class="fent"><span class="fn">${esc(tt('work'))}</span><span class="fk"><b>${R(c.work)}</b></span></div>
  <div class="fent tot"><span class="fn"><b>${esc(tt('spent'))}</b></span><span class="fk"><b>${R(c.spent)}</b></span></div></details>`;
}
function draw(){const root=$('#foodRoot');if(!root)return;root.innerHTML=body();bindInner()}
function bindInner(){
  const q=$('#fq');
  if(q){q.addEventListener('input',()=>{F.q=q.value;F.pick=null;drawPick();drawResults()});}
  drawResults();drawPick();
}

/* ───── действия ───── */
function pickRow(r){
  const m=new Date().getHours();
  F.pick={r,g:100,m:F.pick?F.pick.m:(m<11?0:m<16?1:m<21?2:3)};
  loadPortions(r[0]);drawPick();
  const b=$('#fPick');if(b)b.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function addPicked(){
  const g=num($('#pG').value),m=+$('#pM').value;if(!(g>0)){$('#pG').focus();return}
  const r=F.pick.r,k=g/100;
  const d=dayOf(F.date);d.e.push({id:r[0],n:r[1],g:R1(g),m,k:R1(r[3]*k),p:R1(r[4]*k),f:R1(r[5]*k),c:R1(r[6]*k)});saveDay(F.date,d);
  const rc=recent().filter(x=>!(x[0]===r[0]&&x[1]===r[1]));rc.unshift(r.slice(0,8));LS.set('yfit_recent',rc.slice(0,20));
  F.pick=null;F.q='';cx.toast(tt('added'));draw();
}
function onClick(ev){
  if(!$('#foodRoot'))return;
  const el=ev.target.closest('[data-fa],[data-fpick],[data-fdel],[data-fadel],[data-fsex],[data-fg]');if(!el||!$('#foodRoot').contains(el))return;
  if(el.dataset.fpick!==undefined){const r=shown[+el.dataset.fpick];if(r)pickRow(r);return}
  if(el.dataset.fdel!==undefined){const d=dayOf(F.date);d.e.splice(+el.dataset.fdel,1);saveDay(F.date,d);draw();return}
  if(el.dataset.fadel!==undefined){const d=dayOf(F.date);d.a.splice(+el.dataset.fadel,1);saveDay(F.date,d);draw();return}
  if(el.dataset.fsex){el.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===el));return}
  if(el.dataset.fg){F.pick.g=+el.dataset.fg;F.pick.m=+$('#pM').value;drawPick();return}
  switch(el.dataset.fa){
    case 'prev':shiftDate(-1);break;
    case 'next':shiftDate(1);break;
    case 'prof':F.profOpen=!F.profOpen;draw();break;
    case 'profCancel':F.profOpen=false;draw();break;
    case 'profSave':{
      const age=num($('#fAge').value),h=num($('#fH').value),w=num($('#fW').value);
      if(!(age>=14&&age<=100&&h>=120&&h<=230&&w>=35&&w<=300)){cx.toast(tt('fill'));return}
      const sex=$('#fSex .on')?$('#fSex .on').dataset.fsex:'f';
      LS.set('yfit_prof',{sex,age:R(age),h:R(h),w:R1(w),life:+$('#fLife').value,goal:+$('#fGoal').value,ts:Date.now()});
      F.profOpen=false;cx.toast(tt('saved'));draw();window.scrollTo(0,0);break}
    case 'own':F.own=!F.own;F.pick=null;draw();if(F.own){const n=$('#oN');if(n)n.focus()}break;
    case 'ownCancel':F.own=false;draw();break;
    case 'ownSave':{
      const n=$('#oN').value.trim(),k=num($('#oK').value);if(!n||!(k>=0)){(!n?$('#oN'):$('#oK')).focus();return}
      const r=['my'+Date.now().toString(36),n.slice(0,60),'',R(k),R1(num($('#oP').value)),R1(num($('#oF').value)),R1(num($('#oC').value)),0];
      const my=myFoods();my.unshift(r);LS.set('yfit_myfoods',my.slice(0,100));F.own=false;draw();pickRow(r);break}
    case 'pickAdd':addPicked();break;
    case 'pickCancel':F.pick=null;drawPick();break;
    case 'retry':dbState='idle';loadDB(true);break;
    case 'actOpen':F.actOpen=!F.actOpen;draw();break;
    case 'actCancel':F.actOpen=false;draw();break;
    case 'actSave':{const m=num($('#aM').value);if(!(m>0)){$('#aM').focus();return}
      const d=dayOf(F.date);d.a.push({k:$('#aK').value,min:Math.min(600,R(m))});saveDay(F.date,d);F.actOpen=false;draw();break}
  }
}
function onInput(ev){
  if(!F.pick||!ev.target||ev.target.id!=='pG')return;
  const g=num(ev.target.value);if(!(g>0))return;F.pick.g=g;F.pick.m=+$('#pM').value;
  const r=F.pick.r,k=g/100,s=$('#fPick .fpk');if(!s)return;
  const b=s.querySelectorAll('b');b[0].textContent=R(r[3]*k);b[1].textContent=R1(r[4]*k);b[2].textContent=R1(r[5]*k);b[3].textContent=R1(r[6]*k);
}
document.addEventListener('click',onClick);
document.addEventListener('input',onInput);
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target&&ev.target.id==='pG'){ev.preventDefault();addPicked()}});

window.YFood={view,bind(c){cx=c;bindInner()},label:l=>(TX[l]||TX.ru).tab,_t:{search,norm,altsFor,calcDay,rowFrom,F,setDB:rows=>{db=dbFromRows(rows);dbState='ok'}}};
})();
