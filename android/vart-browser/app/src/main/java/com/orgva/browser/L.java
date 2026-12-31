package com.orgva.browser;

import java.util.HashMap;
import java.util.Locale;

/** Тексты интерфейса на трёх языках: ru, en, he. */
final class L {
    static String lang = "ru";
    private static final HashMap<String, String[]> T = new HashMap<>();
    private static void p(String k, String ru, String en, String he) { T.put(k, new String[]{ru, en, he}); }
    static {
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
