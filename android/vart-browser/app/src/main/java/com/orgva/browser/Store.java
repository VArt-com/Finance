package com.orgva.browser;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/** Закладки, история и настройки (хранятся только на устройстве). */
final class Store {
    final SharedPreferences sp;

    Store(Context c) {
        sp = c.getSharedPreferences("vb", Context.MODE_PRIVATE);
        if (!sp.contains("bm")) {
            JSONArray a = new JSONArray();
            add(a, "Google", "https://www.google.com/");
            add(a, "YouTube", "https://m.youtube.com/");
            add(a, "VArt Tools", "https://org-va.com/");
            add(a, "VArt Kino", "https://org-va.com/kino/");
            add(a, "Wikipedia", "https://www.wikipedia.org/");
            add(a, "Ynet", "https://www.ynet.co.il/");
            sp.edit().putString("bm", a.toString()).apply();
        }
    }

    private static void add(JSONArray a, String t, String u) {
        try { a.put(new JSONObject().put("t", t).put("u", u)); } catch (Exception ignored) { }
    }

    JSONArray arr(String key) {
        try { return new JSONArray(sp.getString(key, "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    // ---- закладки ----
    JSONArray bookmarks() { return arr("bm"); }

    int bmIndex(String url) {
        if (url == null) return -1;
        JSONArray a = bookmarks();
        String n = norm(url);
        for (int i = 0; i < a.length(); i++) if (norm(a.optJSONObject(i).optString("u")).equals(n)) return i;
        return -1;
    }

    boolean isBookmarked(String url) { return bmIndex(url) >= 0; }

    void addBookmark(String title, String url) {
        if (url == null || isBookmarked(url)) return;
        JSONArray a = bookmarks();
        add(a, title == null || title.trim().isEmpty() ? hostOf(url) : title.trim(), url);
        sp.edit().putString("bm", a.toString()).apply();
    }

    void removeBookmark(String url) {
        int i = bmIndex(url);
        if (i < 0) return;
        JSONArray a = bookmarks(), b = new JSONArray();
        for (int k = 0; k < a.length(); k++) if (k != i) b.put(a.opt(k));
        sp.edit().putString("bm", b.toString()).apply();
    }

    // ---- история ----
    JSONArray history() { return arr("hist"); }

    void addHistory(String title, String url) {
        if (url == null || !url.startsWith("http")) return;
        JSONArray a = history(), b = new JSONArray();
        try {
            b.put(new JSONObject().put("t", title == null ? "" : title).put("u", url).put("ts", System.currentTimeMillis()));
        } catch (Exception ignored) { }
        String n = norm(url);
        for (int i = 0; i < a.length() && b.length() < 150; i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !norm(o.optString("u")).equals(n)) b.put(o);
        }
        sp.edit().putString("hist", b.toString()).apply();
    }

    void clearHistory() { sp.edit().putString("hist", "[]").apply(); }

    // ---- сайты-исключения для блокировки ----
    Set<String> allowSites() { return new HashSet<>(sp.getStringSet("allow", new HashSet<String>())); }

    void setAllowed(String host, boolean allowed) {
        Set<String> s = allowSites();
        if (allowed) s.add(host); else s.remove(host);
        sp.edit().putStringSet("allow", s).apply();
    }

    // ---- простые настройки ----
    boolean b(String k, boolean def) { return sp.getBoolean(k, def); }
    void putB(String k, boolean v) { sp.edit().putBoolean(k, v).apply(); }
    int i(String k, int def) { return sp.getInt(k, def); }
    void putI(String k, int v) { sp.edit().putInt(k, v).apply(); }
    long l(String k, long def) { return sp.getLong(k, def); }
    void putL(String k, long v) { sp.edit().putLong(k, v).apply(); }
    String s(String k, String def) { return sp.getString(k, def); }
    void putS(String k, String v) { sp.edit().putString(k, v).apply(); }

    static String norm(String u) {
        if (u == null) return "";
        String s = u.trim().toLowerCase();
        s = s.replaceFirst("^https?://", "").replaceFirst("^www\\.", "").replaceFirst("^m\\.", "");
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return s;
    }

    static String hostOf(String url) {
        try {
            String h = android.net.Uri.parse(url).getHost();
            return h == null ? url : h.replaceFirst("^www\\.", "");
        } catch (Exception e) { return url; }
    }
}
