// Yulia Fit: Юля сама добавляет видео и фото техники упражнений (страница org-va.com/yulia/admin/).
// Пароль и ключи Cloudinary лежат в Secrets проекта vart-page, не в коде:
//   YULIA_ADMIN_PASSWORD, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
// Чтение списка — публичное (таблица yulia_media, RLS select). Запись — только здесь, по паролю.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const FOLDER = "Yulia/Exercises";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k) || "";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sha(alg: string, s: string) {
  const b = await crypto.subtle.digest(alg, new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function passOk(p: unknown) {
  const want = env("YULIA_ADMIN_PASSWORD");
  if (!want || typeof p !== "string" || !p) return false;
  const [a, b] = await Promise.all([sha("SHA-256", p), sha("SHA-256", want)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function db(path: string, init: RequestInit = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return fetch(env("SUPABASE_URL") + "/rest/v1/" + path, {
    ...init,
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
  });
}
const EX_RE = /^[A-Za-z0-9_]{1,40}$/;
const cloudCfg = () => ({ cloud: env("CLOUDINARY_CLOUD_NAME"), key: env("CLOUDINARY_API_KEY"), secret: env("CLOUDINARY_API_SECRET") });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const action = String(b.action || "");

  if (!env("YULIA_ADMIN_PASSWORD")) return json({ error: "no_password_set" }, 503);
  if (!(await passOk(b.pass))) { await sleep(900); return json({ error: "wrong_password" }, 401); }

  const c = cloudCfg();
  if (action === "check") return json({ ok: true, cloudinary: !!(c.cloud && c.key && c.secret) });

  if (action === "sign") {
    if (!c.cloud || !c.key || !c.secret) return json({ error: "cloudinary_not_configured" }, 503);
    const ex = String(b.ex || "");
    if (!EX_RE.test(ex)) return json({ error: "bad_exercise" }, 400);
    const timestamp = Math.floor(Date.now() / 1000);
    const public_id = `${FOLDER}/${ex}_${timestamp}`; // папка — часть имени файла
    const signature = await sha("SHA-1", `public_id=${public_id}&timestamp=${timestamp}` + c.secret);
    return json({ cloud: c.cloud, api_key: c.key, timestamp, public_id, signature });
  }

  if (action === "save") {
    const ex = String(b.ex || ""), kind = String(b.kind || ""), note = b.note ? String(b.note).slice(0, 190) : null;
    if (!EX_RE.test(ex)) return json({ error: "bad_exercise" }, 400);
    let url = "", thumb: string | null = null, public_id: string | null = null;
    if (kind === "link") {
      url = String(b.url || "").trim();
      if (!/^https:\/\/[^\s"'<>]{4,580}$/.test(url)) return json({ error: "bad_url" }, 400);
    } else if (kind === "video" || kind === "image") {
      public_id = String(b.public_id || "");
      if (!c.cloud) return json({ error: "cloudinary_not_configured" }, 503);
      if (!public_id.startsWith(FOLDER + "/" + ex + "_") || !/^[A-Za-z0-9_\/-]{3,200}$/.test(public_id)) return json({ error: "bad_public_id" }, 400);
      const base = `https://res.cloudinary.com/${c.cloud}/${kind}/upload`;
      if (kind === "video") { url = `${base}/q_auto,w_720/${public_id}.mp4`; thumb = `${base}/so_1,q_auto,w_480/${public_id}.jpg`; }
      else { url = `${base}/q_auto,f_auto,w_1000/${public_id}`; thumb = `${base}/q_auto,f_auto,w_480/${public_id}`; }
    } else return json({ error: "bad_kind" }, 400);
    const r = await db("yulia_media", { method: "POST", body: JSON.stringify({ ex, kind, url, thumb, public_id, note }) });
    if (!r.ok) return json({ error: "db_" + r.status }, 500);
    const [row] = await r.json();
    return json({ ok: true, item: row });
  }

  if (action === "delete") {
    const id = Number(b.id);
    if (!Number.isInteger(id) || id <= 0) return json({ error: "bad_id" }, 400);
    const r = await db(`yulia_media?id=eq.${id}`, { method: "DELETE" });
    if (!r.ok) return json({ error: "db_" + r.status }, 500);
    const rows = await r.json();
    const row = rows && rows[0];
    let removed = false;
    if (row && row.public_id && c.cloud && c.key && c.secret) {
      try {
        const ts = Math.floor(Date.now() / 1000);
        const sig = await sha("SHA-1", `public_id=${row.public_id}&timestamp=${ts}` + c.secret);
        const f = new FormData();
        f.append("public_id", row.public_id); f.append("timestamp", String(ts)); f.append("api_key", c.key); f.append("signature", sig);
        const d = await fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/${row.kind}/destroy`, { method: "POST", body: f });
        removed = d.ok;
      } catch { /* файл в Cloudinary останется, запись уже удалена */ }
    }
    return json({ ok: true, deleted: rows.length, file_removed: removed });
  }

  return json({ error: "bad_action" }, 400);
});
