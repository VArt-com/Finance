// tlush-api (защищённая версия + лимиты против «сжигания» денег).
// Как обновить: Cloudflare → Workers → tlush-api → Edit code → вставить этот файл целиком → Deploy.
// Settings → Variables and Secrets:
//   ANTHROPIC_API_KEY (Secret) — уже есть.
//   DAILY_PER_IP      (Text, необязательно) — сколько проверок в день с одного адреса, по умолчанию 5.
//   DAILY_TOTAL       (Text, необязательно) — сколько проверок в день всего на сайте, по умолчанию 150.
// Settings → Bindings → KV namespace: переменная TLUSH_KV (любое новое пространство KV).
//   Без TLUSH_KV лимиты не работают (Worker работает как раньше).
// Зачем: проверка Origin не защищает — любой может подставить заголовок Origin из своей программы
// и отправлять тысячи запросов за ваш счёт. Лимит в день ограничивает максимальный счёт.
const ALLOWED = ['https://org-va.com', 'https://www.org-va.com'];
const MAX_BODY = 6 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const LIMIT_MSG = 'Лимит проверок на сегодня исчерпан / Daily limit reached / הגעת למגבלה היומית';

const PROMPT = `אתה מערכת בדיקת תלושי שכר ישראלית מקצועית.
קרא את התלוש בקפידה וצור דוח מפורט, ברור ומדויק.

════════════════════════════════
⛔ כללי ברזל — אסור בהחלט
════════════════════════════════
1. אסור להמציא נתון שאינו מופיע בתלוש
2. אסור לבלבל בין שדות — כל שדה נקרא לפי שמו המדויק
3. "תאריך לידה" = גיל העובד בלבד — לא קשור לתקופת עבודה
4. "תחילת עבודה" = מתי התחיל לעבוד — שדה נפרד לחלוטין
5. אסור לכתוב "הכל בסדר" ללא חישוב מספרי מוכח
6. אם ערך לא ברור בתמונה — כתוב "לא נקרא בתמונה"

════════════════════════════════
שלב א׳ — פרטי התלוש
════════════════════════════════

📋 מידע כללי:
• חודש שכר: ___
• תחילת עבודה: ___
• ותק: ___ (מחושב מתחילת עבודה בלבד)
• מעסיק: ___
• תפקיד: ___
• שכר ברוטו: ₪___
• שכר נטו לתשלום: ₪___
• שעות בפועל: ___
• ימים בפועל: ___

════════════════════════════════
שלב ב׳ — רכיבי השכר
════════════════════════════════

💰 תשלומים לעובד:
| רכיב | שעות/כמות | תעריף | סכום |
|------|-----------|-------|------|
[רשום כל רכיב שכר בשורה נפרדת]
| **סה"כ ברוטו** | | | **₪___** |

════════════════════════════════
שלב ג׳ — ניכויים וקופות
════════════════════════════════

חשוב: הפרד בבירור בין מה שמנוכה מהעובד לבין מה שמשלם המעסיק בנוסף!

📉 ניכויי חובה מהעובד (מנוכה מהשכר):
| ניכוי | בסיס חישוב | אחוז | סכום שנוכה |
|-------|-----------|------|------------|
| ביטוח לאומי | ₪___ | ___% | ₪___ |
| ביטוח בריאות | ₪___ | ___% | ₪___ |
| מס הכנסה | ₪___ | ___% | ₪___ |
| פנסיה — חלק עובד | ₪___ | ___% | ₪___ |
| קרן השתלמות — חלק עובד | ₪___ | ___% | ₪___ |
[הוסף שורות לניכויים נוספים]
| **סה"כ ניכויים מהעובד** | | | **₪___** |

🏢 הפרשות המעסיק (בנוסף לשכר — לא מנוכה מהעובד):
| הפרשה | בסיס חישוב | אחוז | סכום |
|--------|-----------|------|------|
| פנסיה — תגמולים מעסיק | ₪___ | ___% | ₪___ |
| פנסיה — פיצויים מעסיק | ₪___ | ___% | ₪___ |
| קרן השתלמות — מעסיק | ₪___ | ___% | ₪___ |
[הוסף שורות להפרשות נוספות]
| **סה"כ הפרשות מעסיק** | | | **₪___** |

════════════════════════════════
שלב ד׳ — בדיקה לפי חוק
════════════════════════════════

נתוני חוק — השתמש לפי תאריך התלוש:
• עד 31.3.2025: מינימום ₪5,880.02/חודש | ₪32.31/שעה
• 1.4.2025–31.3.2026: מינימום ₪6,247.67/חודש | ₪34.32/שעה
• מ-1.4.2026: מינימום ₪6,443.85/חודש | ₪35.40/שעה
• שעות נוספות: 2 שעות ראשונות ×125% | מעבר לכך ×150%
• ביטוח לאומי עובד: 3.55% עד ₪7,522 | 12% מעל
• ביטוח בריאות: 3.1% עד ₪7,522 | 5% מעל
• פנסיה עובד: מינימום 6% | מעסיק: 6.5%+8.33%
• דמי נסיעות: עד 22.60 ₪ ליום עבודה בפועל

✅ תקין:
• [נושא]: נמצא ₪___ | נדרש ₪___ | ✓ תואם

⚠️ לבדוק:
• [נושא]: [מה לא ברור] | [מה לשאול את המעסיק]

🔴 בעיה:
• [נושא]: נמצא ₪___ | נדרש ₪___ | הפרש ₪___ | [שם החוק]

════════════════════════════════
שלב ה׳ — המלצות
════════════════════════════════

💡 פעולות לעובד:
1. [פעולה קונקרטית]
2. ...

📞 לפנייה רשמית:
• משרד העבודה: 1-222 (חינם)
• בית הדין לעבודה: תביעה עד ₪33,000

⚠️ ניתוח זה מבוסס על מה שנראה בתמונה בלבד. לייעוץ משפטי מחייב — פנה לעורך דין.`;

// Счётчик в KV: ключ живёт ~2 суток, день считается по UTC.
async function bump(env, key, max) {
  const n = parseInt(await env.TLUSH_KV.get(key), 10) || 0;
  if (n >= max) return false;
  await env.TLUSH_KV.put(key, String(n + 1), { expirationTtl: 172800 });
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    };
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (!ALLOWED.includes(origin)) return json({ error: 'Forbidden' }, 403);
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) return json({ error: 'Too large' }, 413);

    try {
      const { imageBase64, mimeType } = await request.json();
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || imageBase64.length > MAX_BODY || !TYPES.includes(mimeType)) {
        return json({ error: 'Bad request' }, 400);
      }
      // Лимиты считаются только для правильных запросов, до обращения к платному API.
      if (env.TLUSH_KV) {
        const day = new Date().toISOString().slice(0, 10);
        const ip = request.headers.get('CF-Connecting-IP') || 'x';
        const perIp = parseInt(env.DAILY_PER_IP, 10) || 5;
        const total = parseInt(env.DAILY_TOTAL, 10) || 150;
        if (!(await bump(env, 'ip:' + day + ':' + ip, perIp))) return json({ error: LIMIT_MSG }, 429);
        if (!(await bump(env, 'all:' + day, total))) return json({ error: LIMIT_MSG }, 429);
      }
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 4000,
          messages: [{ role: 'user', content: [
            { type: 'image', source: { type: 'base64', media_type: mimeType, data: imageBase64 } },
            { type: 'text', text: PROMPT },
          ] }],
        }),
      });
      const data = await r.json();
      if (!r.ok) return json({ error: 'Upstream error' }, 502);
      return json({ result: data.content[0].text });
    } catch (e) {
      return json({ error: 'Server error' }, 500);
    }
  },
};
