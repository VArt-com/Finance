(function(){
const L=['he','ru','en','ar'];
// key: [he, ru, en] + арабский в AR ниже
const T={
heroT:['כל העסק שלך בקישור אחד','Весь ваш бизнес в одной ссылке','Your whole business in one link'],
heroS:['דף עסקי בארבע שפות, תורים פנויים בוואטסאפ, וסטורי מוכן לפרסום תוך שניות.','Страница на четырёх языках, свободные окна с записью в WhatsApp и готовая сторис за несколько секунд.','A page in four languages, free slots booked on WhatsApp, and a ready-to-post story in seconds.'],
start:['התחלה בחינם','Начать бесплатно','Start free'],
demo:['לצפייה בדף לדוגמה','Посмотреть пример','See an example'],
login:['כניסה','Войти','Log in'],
f1:['ארבע שפות','Четыре языка','Four languages'],
f1d:['עברית, ערבית, רוסית ואנגלית. הלקוח בוחר את השפה.','Иврит, арабский, русский и английский. Клиент выбирает язык.','Hebrew, Arabic, Russian and English. Your client picks.'],
f2:['סטורי בלחיצה','Сторис в один клик','One-tap stories'],
f2d:['תמונה לאינסטגרם ולטיקטוק עם התורים הפנויים או המחירון.','Картинка для Instagram и TikTok со свободными окнами или прайсом.','An Instagram and TikTok image with your free slots or price list.'],
f3:['הזמנה בוואטסאפ','Запись в WhatsApp','WhatsApp booking'],
f3d:['הלקוח לוחץ על שעה ונפתחת הודעה מוכנה.','Клиент нажимает на время и получает готовое сообщение.','Client taps a time and a message is ready to send.'],
f4:['פוסטר QR','QR-плакат','QR poster'],
f4d:['להדפסה ולתלייה בעסק.','Распечатайте и повесьте у себя.','Print it and hang it at your place.'],
profT:['מתאים להמון מקצועות','Подходит для многих профессий','Made for many professions'],
priceT:['מחירים','Тарифы','Pricing'],
trial:['7 ימי ניסיון חינם, בלי כרטיס אשראי','7 дней бесплатно, без карты','7-day free trial, no card needed'],
month:['חודשי','Помесячно','Monthly'],year:['שנתי','На год','Yearly'],
perMonth:['לחודש','в месяц','per month'],perYear:['לשנה','в год','per year'],
save:['חיסכון','Выгода','Save'],
email:['אימייל','Email','Email'],password:['סיסמה (8 תווים לפחות)','Пароль (от 8 символов)','Password (8+ characters)'],
signup:['הרשמה','Регистрация','Sign up'],logout:['יציאה','Выйти','Log out'],
confirmMail:['שלחנו קישור אימות לאימייל. אשרו והתחברו.','Мы отправили письмо. Подтвердите email и войдите.','Check your email, confirm, then log in.'],
demoMode:['מצב הדגמה: הנתונים נשמרים רק בדפדפן הזה.','Демо-режим: данные хранятся только в этом браузере.','Demo mode: data is stored only in this browser.'],
tabPage:['הדף שלי','Моя страница','My page'],tabSlots:['תורים פנויים','Свободные окна','Free slots'],tabStory:['סטורי ו-QR','Сторис и QR','Story & QR'],tabSub:['מנוי','Подписка','Subscription'],
prof:['מקצוע','Профессия','Profession'],
applyTpl:['למלא שירותים לדוגמה','Заполнить услуги по шаблону','Fill sample services'],
replaceQ:['להחליף את רשימת השירותים?','Заменить список услуг?','Replace your service list?'],
slug:['כתובת הדף (אותיות באנגלית, ספרות, מקף)','Адрес страницы (латиница, цифры, дефис)','Page address (a-z, 0-9, hyphen)'],
contentLang:['שפת התוכן לעריכה','Язык заполнения','Content language'],
name:['שם העסק','Название','Business name'],about:['תיאור קצר','Короткое описание','Short description'],
phone:['מספר וואטסאפ','Номер WhatsApp','WhatsApp number'],address:['כתובת','Адрес','Address'],
insta:['שם משתמש באינסטגרם','Ник в Instagram','Instagram username'],tiktok:['שם משתמש בטיקטוק','Ник в TikTok','TikTok username'],
color:['צבע','Цвет','Colour'],services:['שירותים ומחירים','Услуги и цены','Services & prices'],
service:['שירות','Услуга','Service'],price:['מחיר ₪','Цена ₪','Price ₪'],add:['הוספה','Добавить','Add'],
photos:['תמונות עבודות (עד 6)','Фото работ (до 6)','Work photos (up to 6)'],
logo:['לוגו או תמונה ראשית','Логотип или главное фото','Logo or main photo'],
save_:['שמירה','Сохранить','Save'],saved:['נשמר','Сохранено','Saved'],
viewPage:['לצפייה בדף','Открыть страницу','View page'],copy:['העתקת קישור','Скопировать ссылку','Copy link'],copied:['הועתק','Скопировано','Copied'],
date:['תאריך','Дата','Date'],time:['שעה','Время','Time'],
noSlots:['אין תורים פנויים כרגע','Свободных окон пока нет','No free slots yet'],
freeSlots:['תורים פנויים','Свободные окна','Free slots'],priceList:['מחירון','Прайс','Price list'],
makeStory:['יצירת תמונה','Создать картинку','Create image'],download:['הורדה','Скачать','Download'],share:['שיתוף','Поделиться','Share'],
bookLink:['להזמנה: הקישור בביו','Запись по ссылке в профиле','Book via the link in bio'],
poster:['פוסטר QR להדפסה','QR-плакат для печати','Printable QR poster'],scan:['סרקו להזמנת תור','Наведите камеру, чтобы записаться','Scan to book'],
book:['הזמנה בוואטסאפ','Записаться в WhatsApp','Book on WhatsApp'],
hello:['היי, אשמח לקבוע תור','Здравствуйте! Хочу записаться','Hi! I would like to book'],
waze:['ניווט ב-Waze','Маршрут в Waze','Open in Waze'],
notFound:['הדף לא נמצא או לא פעיל','Страница не найдена или не активна','Page not found or inactive'],
stTrial:['תקופת ניסיון עד','Пробный период до','Trial until'],stPaid:['המנוי פעיל עד','Подписка активна до','Subscription active until'],stOff:['המנוי הסתיים. הדף מוסתר.','Подписка закончилась. Страница скрыта.','Subscription ended. Your page is hidden.'],
payNote:['חשוב: בתשלום ב-Ko-fi השתמשו באותו אימייל כמו בחשבון. ההפעלה אוטומטית.','Важно: при оплате в Ko-fi укажите тот же email, что и в аккаунте. Подписка включится автоматически.','Important: pay on Ko-fi with the same email as your account. Activation is automatic.'],
pay:['לתשלום','Оплатить','Pay'],
cancelNote:['ביטול בכל עת דרך Ko-fi / PayPal.','Отменить можно в любой момент через Ko-fi или PayPal.','Cancel any time through Ko-fi or PayPal.'],
err:['משהו השתבש','Что-то пошло не так','Something went wrong'],
slugBad:['כתובת לא תקינה: 3 עד 30 תווים','Неверный адрес: от 3 до 30 символов','Invalid address: 3–30 characters'],
slugTaken:['הכתובת תפוסה','Этот адрес занят','Address is taken'],
tooBig:['יותר מדי תמונות, מחקו אחת','Слишком много фото, удалите одно','Too many photos, remove one']
};
const AR={"heroT": "عملك كله في رابط واحد", "heroS": "صفحة بعدة لغات، مواعيد شاغرة تُحجز عبر واتساب، وستوري جاهزة للنشر خلال ثوانٍ.", "start": "ابدأ مجاناً", "demo": "شاهد مثالاً", "login": "دخول", "f1": "أربع لغات", "f1d": "العربية والعبرية والروسية والإنجليزية. الزبون يختار لغته.", "f2": "ستوري بضغطة", "f2d": "صورة لإنستغرام وتيك توك بالمواعيد الشاغرة أو الأسعار أو العروض.", "f3": "حجز عبر واتساب", "f3d": "يضغط الزبون على الموعد فتُجهّز له رسالة.", "f4": "ملصق QR", "f4d": "اطبعه وعلّقه في محلك.", "profT": "مناسب لمهن كثيرة", "priceT": "الأسعار", "trial": "7 أيام تجريبية مجانية بدون بطاقة", "month": "شهري", "year": "سنوي", "perMonth": "في الشهر", "perYear": "في السنة", "save": "التوفير", "email": "البريد الإلكتروني", "password": "كلمة المرور (8 أحرف على الأقل)", "signup": "تسجيل", "logout": "خروج", "confirmMail": "أرسلنا رابط تأكيد إلى بريدك. أكّد ثم سجّل الدخول.", "demoMode": "وضع تجريبي: البيانات محفوظة في هذا المتصفح فقط.", "tabPage": "صفحتي", "tabSlots": "مواعيد شاغرة", "tabStory": "ستوري و QR", "tabSub": "الاشتراك", "prof": "المهنة", "applyTpl": "تعبئة خدمات نموذجية", "replaceQ": "هل تريد استبدال قائمة الخدمات؟", "slug": "عنوان الصفحة (أحرف إنجليزية وأرقام وشرطة)", "contentLang": "لغة المحتوى", "name": "اسم العمل", "about": "وصف قصير", "phone": "رقم واتساب", "address": "العنوان", "insta": "اسم المستخدم في إنستغرام", "tiktok": "اسم المستخدم في تيك توك", "color": "اللون", "services": "الخدمات والأسعار", "service": "الخدمة", "price": "السعر ₪", "add": "إضافة", "photos": "صور الأعمال (حتى 6)", "logo": "الشعار أو الصورة الرئيسية", "save_": "حفظ", "saved": "تم الحفظ", "viewPage": "عرض الصفحة", "copy": "نسخ الرابط", "copied": "تم النسخ", "date": "التاريخ", "time": "الساعة", "noSlots": "لا توجد مواعيد شاغرة حالياً", "freeSlots": "مواعيد شاغرة", "priceList": "قائمة الأسعار", "makeStory": "إنشاء صورة", "download": "تنزيل", "share": "مشاركة", "bookLink": "للحجز: الرابط في البايو", "poster": "ملصق QR للطباعة", "scan": "امسح الرمز للحجز", "book": "احجز عبر واتساب", "hello": "مرحباً، أريد حجز موعد", "waze": "الملاحة عبر Waze", "notFound": "الصفحة غير موجودة أو غير مفعّلة", "stTrial": "الفترة التجريبية حتى", "stPaid": "الاشتراك فعّال حتى", "stOff": "انتهى الاشتراك. صفحتك مخفية.", "payNote": "مهم: ادفع في Ko-fi بنفس البريد المستخدم في حسابك. التفعيل تلقائي.", "pay": "ادفع", "cancelNote": "يمكنك الإلغاء في أي وقت عبر Ko-fi أو PayPal.", "err": "حدث خطأ", "slugBad": "عنوان غير صالح: من 3 إلى 30 حرفاً", "slugTaken": "العنوان مستخدم", "tooBig": "الصور كثيرة، احذف واحدة"};
for(const k in T)T[k].push(AR[k]);
Object.assign(T,{allTools:['המנוי כולל את כל הכלים של VArt Tools באתר','Подписка открывает все инструменты VArt Tools на сайте','The subscription unlocks all VArt Tools on the site','الاشتراك يفتح كل أدوات VArt Tools في الموقع']});
Object.assign(T,{"tabTools": ["כלים", "Инструменты", "Tools", "أدوات"], "tabClients": ["לקוחות", "Клиенты", "Clients", "الزبائن"], "deal": ["מבצע חם", "Горящее предложение", "Hot deal", "عرض خاص"], "dealText": ["טקסט המבצע (ריק = בלי מבצע)", "Текст акции (пусто = без акции)", "Deal text (empty = no deal)", "نص العرض (فارغ = بلا عرض)"], "dealUntil": ["בתוקף עד", "Действует до", "Valid until", "ساري حتى"], "until": ["עד", "до", "until", "حتى"], "photoStory": ["עבודה חדשה (תמונה אחרונה)", "Новая работа (последнее фото)", "New work (latest photo)", "عمل جديد (آخر صورة)"], "newWork": ["עבודה חדשה", "Новая работа", "New work", "عمل جديد"], "captions": ["טקסט מוכן לפוסט", "Готовый текст к посту", "Ready post caption", "نص جاهز للمنشور"], "capSlots": ["התפנו תורים! להזמנה בקישור בביו.", "Освободились окна! Запись по ссылке в профиле.", "Slots just opened! Book via the link in bio.", "توفرت مواعيد! للحجز: الرابط في البايو."], "capWork": ["עוד עבודה שאהבתי. להזמנה בקישור בביו.", "Ещё одна любимая работа. Запись по ссылке в профиле.", "Another favourite of mine. Book via the link in bio.", "عمل جديد أعتز به. للحجز: الرابط في البايو."], "copyText": ["העתקת טקסט", "Скопировать текст", "Copy text", "نسخ النص"], "stats": ["כניסות ולחיצות, 30 ימים", "Визиты и нажатия за 30 дней", "Visits and taps, last 30 days", "الزيارات والضغطات خلال 30 يوماً"], "views": ["כניסות לדף", "Открытия страницы", "Page views", "زيارات الصفحة"], "waClicks": ["לחיצות על וואטסאפ", "Нажатия на WhatsApp", "WhatsApp taps", "ضغطات واتساب"], "saveContact": ["שמירה באנשי קשר", "Сохранить в контакты", "Save contact", "حفظ جهة الاتصال"], "cName": ["שם הלקוח", "Имя клиента", "Client name", "اسم الزبون"], "cPhone": ["טלפון", "Телефон", "Phone", "الهاتف"], "cLast": ["ביקור אחרון", "Последний визит", "Last visit", "آخر زيارة"], "cEvery": ["לחזור כל (ימים)", "Напоминать через (дней)", "Remind after (days)", "التذكير بعد (أيام)"], "cConsent": ["הלקוח הסכים לקבל הודעות", "Клиент согласен получать сообщения", "Client agreed to receive messages", "الزبون وافق على تلقي الرسائل"], "due": ["הגיע הזמן להזמין שוב", "Пора пригласить снова", "Due to invite back", "حان وقت دعوته مجدداً"], "allClients": ["כל הלקוחות", "Все клиенты", "All clients", "كل الزبائن"], "localNote": ["רשימת הלקוחות נשמרת רק במכשיר הזה ולא נשלחת לשרת. כדאי להוריד גיבוי.", "Список клиентов хранится только на этом устройстве и не отправляется на сервер. Делайте резервную копию.", "Your client list stays on this device only and is never sent to the server. Keep a backup.", "قائمة الزبائن محفوظة على هذا الجهاز فقط ولا تُرسل للخادم. احتفظ بنسخة احتياطية."], "backup": ["הורדת גיבוי", "Скачать копию", "Download backup", "تنزيل نسخة احتياطية"], "restore": ["שחזור מגיבוי", "Восстановить из копии", "Restore backup", "استعادة نسخة"], "invite": ["הזמנה לחזור", "Пригласить", "Invite back", "دعوة"], "remind": ["תזכורת", "Напомнить", "Reminder", "تذكير"], "review": ["בקשת משוב", "Попросить отзыв", "Ask for feedback", "طلب رأي"], "visited": ["ביקר היום", "Был сегодня", "Visited today", "زارنا اليوم"], "mInvite": ["היי {n}, מזמן לא התראינו! רוצה לקבוע תור? {u}", "Здравствуйте, {n}! Давно не виделись. Записать вас? {u}", "Hi {n}, it’s been a while! Would you like to book? {u}", "مرحباً {n}، اشتقنا لك! هل تريد حجز موعد؟ {u}"], "mRemind": ["היי {n}, תזכורת לתור שלנו. נתראה!", "Здравствуйте, {n}! Напоминаю о нашей записи. До встречи!", "Hi {n}, a reminder about our appointment. See you!", "مرحباً {n}، تذكير بموعدنا. نراك قريباً!"], "mReview": ["היי {n}, תודה שהגעת! איך היה? אשמח לשמוע.", "Здравствуйте, {n}! Спасибо за визит. Как вам? Буду рад отзыву.", "Hi {n}, thanks for coming! How was it? I’d love your feedback.", "مرحباً {n}، شكراً لزيارتك! كيف كانت التجربة؟ يسعدني رأيك."], "f5": ["לקוחות חוזרים", "Возврат клиентов", "Bring clients back", "إعادة الزبائن"], "f5d": ["רואים למי הגיע הזמן לחזור ושולחים הודעה מוכנה.", "Видно, кого пора пригласить снова, и сообщение уже готово.", "See who is due and send a ready message.", "اعرف من حان وقت دعوته وأرسل رسالة جاهزة."]});
Object.assign(T,{paySoon:['התשלום ייפתח בקרוב','Оплата скоро откроется','Payment opens soon','الدفع متاح قريباً'],terms:['תנאי שימוש','Условия','Terms','شروط الاستخدام'],privacy:['פרטיות','Конфиденциальность','Privacy','الخصوصية'],a11y:['נגישות','Доступность','Accessibility','إمكانية الوصول']});
Object.assign(T,{soonNote:['בקרוב! ההרשמה תיפתח בקרוב. בינתיים אפשר לצפות בדף לדוגמה.','Скоро открытие! Регистрация пока закрыта. Посмотрите пример страницы.','Coming soon! Sign-up is not open yet. Take a look at the example page.','قريباً! التسجيل غير متاح بعد. يمكنكم مشاهدة صفحة المثال.']});
Object.assign(T,{paidRefresh:['שילמתי, לרענן','Я оплатил — обновить','I paid, refresh','دفعت، تحديث']});
// кнопки регистрации скрыты до запуска; ?test=1 открывает их для проверки
window.signupOpen=()=>CFG.LAUNCHED||new URLSearchParams(location.search).get('test')==='1';
document.addEventListener('DOMContentLoaded',()=>{if(!signupOpen())document.querySelectorAll('[data-signup]').forEach(e=>e.hidden=true);document.querySelectorAll('[data-soon]').forEach(e=>e.hidden=!!CFG.LAUNCHED)});
const SA={"nails": ["أظافر", "طلاء جل;تركيب أظافر;باديكير"], "hair": ["تصفيف شعر", "قص شعر;صبغ;سشوار"], "barber": ["حلاق رجالي", "قص رجالي;تهذيب اللحية;قص أطفال"], "brows": ["حواجب ورموش", "تشقير ورسم الحواجب;رفع الرموش;تركيب رموش"], "makeup": ["مكياج", "مكياج سهرة;مكياج عروس;درس مكياج"], "cosmo": ["تجميل البشرة", "عناية بالوجه;تنظيف البشرة;إزالة الشعر بالشمع"], "massage": ["تدليك", "تدليك سويدي;تدليك عميق;تدليك الظهر"], "trainer": ["مدرب لياقة", "تمرين شخصي;تمرين ثنائي;برنامج تمارين"], "yoga": ["يوغا وبيلاتس", "درس جماعي;درس خاص;بطاقة دروس"], "tutor": ["مدرس خصوصي", "درس خاص;تحضير للامتحان;درس أونلاين"], "music": ["مدرس موسيقى", "درس عزف;تدريب صوت;درس تجريبي"], "driving": ["مدرب سياقة", "درس سياقة;امتحان;درس إنعاش"], "photo": ["مصور", "تصوير عائلي;تصوير مناسبات;تصوير شخصي"], "cakes": ["كيك وحلويات", "كيكة حسب الطلب;كب كيك;علبة حلويات"], "food": ["أكل بيتي", "طبق بيتي;صينية ضيافة;قائمة أسبوعية"], "flowers": ["ورود", "باقة ورد;تنسيق مناسبات;توصيل"], "clean": ["تنظيف", "تنظيف شقة;تنظيف شامل;تنظيف كنب"], "handy": ["صيانة منزلية", "تصليحات صغيرة;تركيب أثاث;تعليق وتركيب"], "paint": ["دهان وترميم", "دهان غرفة;ترميم قصارة;عرض سعر"], "tech": ["تصليح حواسيب", "تصليح حاسوب;تصليح هاتف;مساعدة عن بعد"], "move": ["نقل أثاث", "نقل صغير;نقل شقة;تغليف"], "pets": ["عناية بالكلاب", "استحمام;قص كامل;قص الأظافر"], "tattoo": ["وشم", "وشم صغير;تصميم خاص;استشارة"], "dj": ["دي جي وترفيه", "دي جي للمناسبات;فقرة للأطفال;تأجير معدات"], "other": ["عمل آخر", "خدمة 1;خدمة 2"]};
// профессии: id, значок, название he|ru|en, услуги he|ru|en через ;
const P=[
['nails','💅','מניקור|Маникюр|Nail artist','לק ג׳ל|Гель-лак|Gel polish;בניית ציפורניים|Наращивание|Nail extensions;פדיקור|Педикюр|Pedicure'],
['hair','💇','עיצוב שיער|Парикмахер|Hair stylist','תספורת|Стрижка|Haircut;צבע|Окрашивание|Colouring;פן|Укладка|Blow-dry'],
['barber','💈','ספר גברים|Барбер|Barber','תספורת גברים|Мужская стрижка|Men’s cut;עיצוב זקן|Борода|Beard trim;תספורת ילדים|Детская стрижка|Kids’ cut'],
['brows','👁️','גבות וריסים|Брови и ресницы|Brows & lashes','עיצוב גבות|Коррекция бровей|Brow shaping;הרמת ריסים|Ламинирование ресниц|Lash lift;הדבקת ריסים|Наращивание ресниц|Lash extensions'],
['makeup','💄','איפור|Визажист|Makeup artist','איפור ערב|Вечерний макияж|Evening makeup;איפור כלה|Свадебный макияж|Bridal makeup;שיעור איפור|Урок макияжа|Makeup lesson'],
['cosmo','🧴','קוסמטיקה|Косметолог|Beautician','טיפול פנים|Уход за лицом|Facial;ניקוי עור|Чистка лица|Deep cleanse;שעווה|Восковая депиляция|Waxing'],
['massage','💆','עיסוי|Массажист|Massage therapist','עיסוי שוודי|Классический массаж|Swedish massage;עיסוי עמוק|Глубокий массаж|Deep tissue;עיסוי גב|Массаж спины|Back massage'],
['trainer','🏋️','מאמן כושר|Фитнес-тренер|Fitness trainer','אימון אישי|Персональная тренировка|Personal session;אימון זוגי|Тренировка вдвоём|Duo session;תוכנית אימונים|Программа тренировок|Training plan'],
['yoga','🧘','יוגה ופילאטיס|Йога и пилатес|Yoga & Pilates','שיעור קבוצתי|Групповое занятие|Group class;שיעור פרטי|Индивидуальное занятие|Private class;כרטיסייה|Абонемент|Class pass'],
['tutor','📚','מורה פרטי|Репетитор|Private tutor','שיעור פרטי|Урок|Lesson;הכנה למבחן|Подготовка к экзамену|Exam prep;שיעור אונליין|Онлайн-урок|Online lesson'],
['music','🎸','מורה למוזיקה|Учитель музыки|Music teacher','שיעור נגינה|Урок игры|Instrument lesson;פיתוח קול|Вокал|Voice lesson;שיעור ניסיון|Пробный урок|Trial lesson'],
['driving','🚗','מורה לנהיגה|Инструктор по вождению|Driving instructor','שיעור נהיגה|Урок вождения|Driving lesson;טסט|Экзамен|Test day;שיעור ריענון|Восстановление навыков|Refresher'],
['photo','📷','צלם|Фотограф|Photographer','צילומי משפחה|Семейная съёмка|Family shoot;צילומי אירוע|Съёмка события|Event shoot;צילומי תדמית|Портретная съёмка|Portrait shoot'],
['cakes','🎂','עוגות וקינוחים|Кондитер|Cake maker','עוגה מעוצבת|Торт на заказ|Custom cake;קאפקייקס|Капкейки|Cupcakes;מארז מתוקים|Набор сладостей|Sweet box'],
['food','🍲','אוכל ביתי|Домашняя еда|Home cooking','מנה ביתית|Домашнее блюдо|Home-made dish;מגש אירוח|Праздничный сет|Party tray;תפריט שבועי|Меню на неделю|Weekly menu'],
['flowers','💐','פרחים|Флорист|Florist','זר פרחים|Букет|Bouquet;סידור לאירוע|Оформление события|Event flowers;משלוח|Доставка|Delivery'],
['clean','🧹','ניקיון|Уборка|Cleaning','ניקיון דירה|Уборка квартиры|Home cleaning;ניקיון יסודי|Генеральная уборка|Deep cleaning;ניקוי ספות|Чистка диванов|Sofa cleaning'],
['handy','🔧','הנדימן|Мастер на час|Handyman','תיקונים קטנים|Мелкий ремонт|Small repairs;הרכבת רהיטים|Сборка мебели|Furniture assembly;תלייה והתקנה|Монтаж и крепление|Mounting'],
['paint','🎨','צבע ושיפוצים|Ремонт и покраска|Painting & renovation','צביעת חדר|Покраска комнаты|Room painting;תיקוני טיח|Штукатурка|Plaster repair;הצעת מחיר|Расчёт стоимости|Quote'],
['tech','💻','טכנאי מחשבים|Ремонт техники|Tech repair','תיקון מחשב|Ремонт компьютера|Computer repair;תיקון טלפון|Ремонт телефона|Phone repair;עזרה מרחוק|Удалённая помощь|Remote help'],
['move','🚚','הובלות|Переезды|Moving','הובלה קטנה|Малый переезд|Small move;הובלת דירה|Квартирный переезд|Home move;אריזה|Упаковка|Packing'],
['pets','🐶','טיפוח כלבים|Груминг|Pet grooming','רחצה|Мытьё|Bath;תספורת מלאה|Полная стрижка|Full groom;גזיזת ציפורניים|Стрижка когтей|Nail trim'],
['tattoo','🖋️','קעקועים|Тату-мастер|Tattoo artist','קעקוע קטן|Маленькая татуировка|Small tattoo;סקיצה אישית|Эскиз|Custom design;ייעוץ|Консультация|Consultation'],
['dj','🎧','תקליטן והפעלות|Диджей и ведущий|DJ & events','תקליטן לאירוע|Диджей на праздник|Event DJ;הפעלה לילדים|Детская программа|Kids’ show;השכרת ציוד|Аренда аппаратуры|Gear rental'],
['other','⭐','עסק אחר|Другое|Other business','שירות 1|Услуга 1|Service 1;שירות 2|Услуга 2|Service 2']
];
const tri=s=>{const a=s.split('|');return{he:a[0],ru:a[1],en:a[2]}};
window.PROFS=P.map(p=>{const[an,as]=SA[p[0]],av=as.split(';');return{id:p[0],icon:p[1],name:{...tri(p[2]),ar:an},services:p[3].split(';').map((x,i)=>({...tri(x),ar:av[i]}))}});
const qs=new URLSearchParams(location.search);
let saved=null;try{saved=localStorage.getItem('vp_lang')}catch(e){}
let lang=[qs.get('lang'),saved,(navigator.language||'').slice(0,2).replace('iw','he'),'he'].find(x=>L.includes(x));
window.t=k=>(T[k]||[k,k,k])[L.indexOf(lang)];
window.getLang=()=>lang;window.LANGS=L;window.I18N=T;
window.setLang=l=>{lang=l;try{localStorage.setItem('vp_lang',l)}catch(e){}apply();document.dispatchEvent(new Event('lang'))};
function apply(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==='he'||lang==='ar'?'rtl':'ltr';
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 document.querySelectorAll('.langs button').forEach(b=>b.classList.toggle('on',b.dataset.l===lang));
}
document.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('.langs').forEach(box=>[['he','עב'],['ar','ع'],['ru','RU'],['en','EN']].forEach(([l,n])=>{
  const b=document.createElement('button');b.type='button';b.textContent=n;b.dataset.l=l;b.onclick=()=>setLang(l);box.append(b)}));
 apply();
});
})();
