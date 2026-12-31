package com.orgva.browser;

import java.util.HashMap;
import java.util.Locale;

/** Тексты интерфейса на трёх языках: ru, en, he. */
final class L {
    static String lang = "ru";
    private static final HashMap<String, String[]> T = new HashMap<>();
    private static void p(String k, String ru, String en, String he) { T.put(k, new String[]{ru, en, he}); }
    static {
        p("apk_title", "Скачан APK", "APK downloaded", "קובץ APK הורד");
        p("apk_ask", "Файл «%s» скачан. Установить приложение?", "“%s” is downloaded. Install the app?", "הקובץ „%s” הורד. להתקין את האפליקציה?");
        p("apk_install", "Установить", "Install", "התקנה");
        p("apk_prep", "Готовлю установку…", "Preparing to install…", "מכין התקנה…");
        p("apk_fail", "Не удалось установить файл", "Couldn't install the file", "ההתקנה נכשלה");
        p("apk_broken", "Файл повреждён (%d байт). Скачайте его заново.", "The file is damaged (%d bytes). Download it again.", "הקובץ פגום (%d בתים). הורידו שוב.");
        p("shortcut", "На главный экран", "Add to home screen", "הוספה למסך הבית");
        p("shortcut_name", "Название ярлыка", "Shortcut name", "שם הקיצור");
        p("shortcut_add", "Добавить", "Add", "הוספה");
        p("shortcut_no", "Этот экран не принимает ярлыки", "This launcher doesn't accept shortcuts", "המסך הזה לא מקבל קיצורים");
        p("shortcut_done", "Ярлык добавлен", "Shortcut added", "הקיצור נוסף");
        p("tv_send", "Открыть на ТВ", "Open on TV", "פתיחה בטלוויזיה");
        p("tv_send_hint", "Введите код с телевизора. На ТВ: VArt Browser → Меню → «Код для телефона». Код запомнится.", "Enter the code from the TV. On the TV: VArt Browser → Menu → “Code for phone”. The code is remembered.", "הקלידו את הקוד מהטלוויזיה. בטלוויזיה: VArt Browser ← תפריט ← „קוד לטלפון”. הקוד נשמר.");
        p("tv_send_go", "Отправить", "Send", "שליחה");
        p("tv_bad_code", "Нужен код из 6 цифр", "The code has 6 digits", "הקוד בן 6 ספרות");
        p("tv_code", "Код для телефона", "Code for phone", "קוד לטלפון");
        p("tv_code_text", "Код этого ТВ: %s\n\nНа телефоне в VArt Browser откройте страницу → Меню → «Открыть на ТВ» и введите код. Страница откроется здесь, после вашего «Открыть».", "This TV's code: %s\n\nOn the phone in VArt Browser open a page → Menu → “Open on TV” and enter the code. The page opens here after you tap “Open”.", "הקוד של הטלוויזיה: %s\n\nבטלפון ב-VArt Browser פתחו דף ← תפריט ← „פתיחה בטלוויזיה” והקלידו את הקוד.");
        p("tv_listen_off_text", "Приём страниц с телефона выключен.", "Receiving pages from the phone is off.", "קבלת דפים מהטלפון כבויה.");
        p("tv_listen_stop", "Выключить приём", "Turn off", "כיבוי");
        p("tv_listen_start", "Включить приём", "Turn on", "הפעלה");
        p("tv_sent", "Отправлено на ТВ", "Sent to the TV", "נשלח לטלוויזיה");
        p("tv_none", "ТВ не найден. Откройте VArt Browser на телевизоре и проверьте код.", "TV not found. Open VArt Browser on the TV and check the code.", "הטלוויזיה לא נמצאה. פתחו את VArt Browser בטלוויזיה ובדקו את הקוד.");
        p("tv_net", "Нет связи с сервером. Проверьте интернет.", "Can't reach the server. Check the internet.", "אין חיבור לשרת. בדקו את האינטרנט.");
        p("tv_ack", "ТВ получил страницу ✓", "The TV got the page ✓", "הטלוויזיה קיבלה את הדף ✓");
        p("tv_got", "Страница с телефона", "Page from the phone", "דף מהטלפון");
        p("tv_open", "Открыть", "Open", "פתיחה");
        p("sleep", "Таймер сна", "Sleep timer", "טיימר שינה");
        p("sleep_left", "осталось %d мин", "%d min left", "נותרו %d דק׳");
        p("sleep_off", "Выключен", "Off", "כבוי");
        p("sleep_min", "Через %d мин", "In %d min", "בעוד %d דק׳");
        p("sleep_set", "Видео остановится через %d мин", "Video will stop in %d min", "הווידאו ייעצר בעוד %d דק׳");
        p("sleep_done", "Время вышло — видео остановлено. Спокойной ночи!", "Time's up — the video is stopped. Good night!", "הזמן נגמר — הווידאו נעצר. לילה טוב!");
        p("kids", "Детский режим", "Kids mode", "מצב ילדים");
        p("kids_closed", "Этот сайт закрыт в детском режиме", "This site is closed in kids mode", "האתר הזה סגור במצב ילדים");
        p("kids_sites", "Разрешённые сайты (по одному в строке):", "Allowed sites (one per line):", "אתרים מותרים (אחד בכל שורה):");
        p("kids_pin", "PIN для выхода (от 4 цифр):", "PIN to exit (4+ digits):", "קוד ליציאה (4 ספרות לפחות):");
        p("kids_about", "Ребёнок сможет открывать только эти сайты. Инкогнито и настройки скрыты.", "The child can open only these sites. Incognito and settings are hidden.", "הילד יוכל לפתוח רק את האתרים האלה. גלישה בסתר והגדרות מוסתרות.");
        p("kids_start", "Включить", "Turn on", "הפעלה");
        p("kids_pin_short", "PIN — минимум 4 цифры", "The PIN needs 4+ digits", "הקוד צריך 4 ספרות לפחות");
        p("kids_need_site", "Добавьте хотя бы один сайт", "Add at least one site", "הוסיפו לפחות אתר אחד");
        p("kids_on", "Детский режим включён", "Kids mode is on", "מצב ילדים פעיל");
        p("kids_exit", "Выйти из детского режима", "Exit kids mode", "יציאה ממצב ילדים");
        p("kids_pin_enter", "Введите PIN", "Enter the PIN", "הקלידו את הקוד");
        p("kids_pin_wrong", "Неверный PIN", "Wrong PIN", "קוד שגוי");
        p("kids_off", "Детский режим выключен", "Kids mode is off", "מצב ילדים כבוי");
        p("hint", "Поиск или адрес сайта", "Search or type a web address", "חיפוש או כתובת אתר");
        p("back", "Назад", "Back", "אחורה");
        p("fwd", "Вперёд", "Forward", "קדימה");
        p("reload", "Обновить", "Reload", "רענון");
        p("stop", "Стоп", "Stop", "עצור");
        p("home", "Домой", "Home", "בית");
        p("star", "Закладка", "Bookmark", "סימנייה");
        p("menu", "Меню", "Menu", "תפריט");
        p("shield", "Блокировка рекламы", "Ad blocking", "חסימת פרסומות");
        p("bookmarks", "Закладки", "Bookmarks", "סימניות");
        p("history", "История", "History", "היסטוריה");
        p("clear_history", "Очистить историю", "Clear history", "ניקוי היסטוריה");
        p("add_bm", "Добавить в закладки", "Add bookmark", "הוספה לסימניות");
        p("del_bm", "Убрать из закладок", "Remove bookmark", "הסרה מהסימניות");
        p("bm_added", "Добавлено в закладки", "Bookmark added", "נוסף לסימניות");
        p("bm_removed", "Убрано из закладок", "Bookmark removed", "הוסר מהסימניות");
        p("desktop_on", "Версия для ПК: включена", "Desktop site: on", "גרסת מחשב: פועל");
        p("desktop_off", "Версия для ПК: выключена", "Desktop site: off", "גרסת מחשב: כבוי");
        p("ads_on", "Блокировка рекламы: включена", "Ad blocking: on", "חסימת פרסומות: פועל");
        p("ads_off", "Блокировка рекламы: выключена", "Ad blocking: off", "חסימת פרסומות: כבוי");
        p("site_allow", "Не блокировать на этом сайте", "Allow ads on this site", "לא לחסום באתר הזה");
        p("site_block", "Снова блокировать на этом сайте", "Block ads on this site again", "לחסום שוב באתר הזה");
        p("cursor_on", "Курсор для пульта: включён", "Remote cursor: on", "סמן לשלט: פועל");
        p("cursor_off", "Курсор для пульта: выключен", "Remote cursor: off", "סמן לשלט: כבוי");
        p("engine", "Поисковик", "Search engine", "מנוע חיפוש");
        p("language", "Язык / Language / שפה", "Language / Язык / שפה", "שפה / Language / Язык");
        p("text_size", "Размер текста", "Text size", "גודל טקסט");
        p("update_list", "Обновить список блокировки", "Update block list", "עדכון רשימת החסימה");
        p("list_updating", "Обновляю список…", "Updating the list…", "מעדכן את הרשימה…");
        p("list_ok", "Список обновлён: %d адресов", "List updated: %d addresses", "הרשימה עודכנה: %d כתובות");
        p("list_fail", "Не удалось обновить список, работает старый", "Could not update, the old list still works", "העדכון נכשל, הרשימה הקודמת פועלת");
        p("clear_data", "Очистить cookies и кэш", "Clear cookies and cache", "ניקוי עוגיות ומטמון");
        p("cleared", "Готово, данные сайтов удалены", "Done, site data cleared", "בוצע, נתוני האתרים נמחקו");
        p("about", "О браузере", "About", "אודות");
        p("about_text", "VArt Browser 1.0\nБраузер без рекламы для телевизора и телефона.\n\nБлокирует рекламу, всплывающие окна и слежку. Список адресов: StevenBlack/hosts (лицензия MIT), обновляется раз в неделю.\n\norg-va.com",
                "VArt Browser 1.0\nAd-free browser for TV and phone.\n\nBlocks ads, pop-ups and trackers. Block list: StevenBlack/hosts (MIT license), updated weekly.\n\norg-va.com",
                "VArt Browser 1.0\nדפדפן ללא פרסומות לטלוויזיה ולטלפון.\n\nחוסם פרסומות, חלונות קופצים ומעקב. רשימת כתובות: StevenBlack/hosts (רישיון MIT), מתעדכנת פעם בשבוע.\n\norg-va.com");
        p("blocked_page", "На этой странице заблокировано: %d", "Blocked on this page: %d", "נחסמו בדף הזה: %d");
        p("blocked_total", "Всего заблокировано: %d", "Blocked in total: %d", "נחסמו בסך הכול: %d");
        p("list_size", "Адресов в списке: %d", "Addresses in the list: %d", "כתובות ברשימה: %d");
        p("exit", "Нажмите «Назад» ещё раз, чтобы выйти", "Press Back again to exit", "לחצו שוב על 'אחורה' כדי לצאת");
        p("download", "Скачиваю: %s", "Downloading: %s", "מוריד: %s");
        p("download_fail", "Этот файл нельзя скачать", "This file can't be downloaded", "אי אפשר להוריד את הקובץ הזה");
        p("no_app", "Нет приложения, чтобы открыть это", "No app can open this", "אין אפליקציה שיכולה לפתוח את זה");
        p("popup", "Всплывающее окно заблокировано", "Pop-up blocked", "חלון קופץ נחסם");
        p("close", "Закрыть", "Close", "סגירה");
        p("ok", "Готово", "OK", "אישור");
        p("cancel", "Отмена", "Cancel", "ביטול");
        p("empty", "Пока пусто", "Nothing here yet", "עדיין ריק");
        p("add_site", "Добавить сайт", "Add a site", "הוספת אתר");
        p("site_name", "Название", "Name", "שם");
        p("site_url", "Адрес, например ynet.co.il", "Address, e.g. ynet.co.il", "כתובת, למשל ynet.co.il");
        p("share", "Поделиться ссылкой", "Share link", "שיתוף קישור");
        p("tabs", "Вкладки", "Tabs", "כרטיסיות");
        p("new_tab", "Новая вкладка", "New tab", "כרטיסייה חדשה");
        p("new_incog", "Инкогнито", "Incognito", "גלישה בסתר");
        p("close_tab", "Закрыть вкладку", "Close tab", "סגירת כרטיסייה");
        p("close_all", "Закрыть все вкладки", "Close all tabs", "סגירת כל הכרטיסיות");
        p("tabs_max", "Открыто максимум вкладок", "Too many tabs open", "יותר מדי כרטיסיות פתוחות");
        p("incog_note", "Инкогнито: история и поиск не сохраняются", "Incognito: history and searches are not saved", "בסתר: ההיסטוריה והחיפושים לא נשמרים");
        p("voice", "Голосовой поиск", "Voice search", "חיפוש קולי");
        p("voice_none", "На этом устройстве нет голосового ввода", "No voice input on this device", "אין קלט קולי במכשיר הזה");
        p("reader", "Режим чтения", "Reading mode", "מצב קריאה");
        p("reader_none", "На этой странице не нашёл текст статьи", "No article text found on this page", "לא נמצא טקסט של כתבה בדף הזה");
        p("speed", "Скорость видео", "Video speed", "מהירות וידאו");
        p("night_on", "Ночной режим сайтов: включён", "Night mode for sites: on", "מצב לילה לאתרים: פועל");
        p("night_off", "Ночной режим сайтов: выключен", "Night mode for sites: off", "מצב לילה לאתרים: כבוי");
        p("qr", "Открыть на телефоне (QR-код)", "Open on phone (QR code)", "פתיחה בטלפון (קוד QR)");
        p("qr_hint", "Наведите камеру телефона на код", "Point your phone camera at the code", "כוונו את מצלמת הטלפון לקוד");
        p("translate", "Перевести страницу", "Translate page", "תרגום הדף");
        p("downloads", "Загрузки", "Downloads", "הורדות");
        p("home", "Домой", "Home", "בית");
        p("open_new_tab", "Открыть в новой вкладке", "Open in new tab", "פתיחה בכרטיסייה חדשה");
        p("open_incog", "Открыть в инкогнито", "Open in incognito", "פתיחה בגלישה בסתר");
        p("copy_link", "Копировать ссылку", "Copy link", "העתקת קישור");
        p("copied", "Скопировано", "Copied", "הועתק");
        p("save_image", "Скачать картинку", "Download image", "הורדת תמונה");
        p("open_image", "Открыть картинку", "Open image", "פתיחת תמונה");
        p("find", "Найти на странице", "Find on page", "חיפוש בדף");
    }
    static void init(String saved) {
        if (saved != null && !saved.isEmpty()) { lang = saved; return; }
        String sys = Locale.getDefault().getLanguage();
        if ("iw".equals(sys) || "he".equals(sys)) lang = "he";
        else if ("en".equals(sys)) lang = "en";
        else lang = "ru";
    }
    static int idx() { return "en".equals(lang) ? 1 : "he".equals(lang) ? 2 : 0; }
    static String t(String k) { String[] v = T.get(k); return v == null ? k : v[idx()]; }
    static String f(String k, Object... a) { return String.format(Locale.US, t(k), a); }
    static boolean rtl() { return "he".equals(lang); }
}
