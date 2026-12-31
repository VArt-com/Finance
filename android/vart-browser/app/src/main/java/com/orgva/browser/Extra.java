package com.orgva.browser;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.text.InputType;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;

/** Особые функции VArt Browser: установка APK, ярлыки сайтов, «на ТВ», таймер сна, детский режим, голосовые команды. */
final class Extra {
    static final String TAG = MainActivity.TAG;
    final MainActivity a;
    Extra(MainActivity a) { this.a = a; }

    // ================================================================== установка скачанных APK
    final HashMap<Long, String> apkDownloads = new HashMap<>();
    BroadcastReceiver dlReceiver;

    static boolean isApk(String name, String mime) {
        return (name != null && name.toLowerCase(Locale.ROOT).endsWith(".apk"))
                || "application/vnd.android.package-archive".equals(mime);
    }

    void onEnqueued(long id, String name, String mime) {
        if (isApk(name, mime)) apkDownloads.put(id, name);
    }

    @SuppressLint("UnspecifiedRegisterReceiverFlag")
    void registerDownloads() {
        dlReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                long id = i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                final String name = apkDownloads.remove(id);
                if (name == null) return;
                DownloadManager dm = (DownloadManager) a.getSystemService(Context.DOWNLOAD_SERVICE);
                int status = -1;
                try (android.database.Cursor cur = dm.query(new DownloadManager.Query().setFilterById(id))) {
                    if (cur != null && cur.moveToFirst()) status = cur.getInt(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                } catch (Exception ignored) { }
                Log.i(TAG, "download done " + name + " status=" + status);
                if (status != DownloadManager.STATUS_SUCCESSFUL) return;
                askInstall(id, name);
            }
        };
        IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) a.registerReceiver(dlReceiver, f, Context.RECEIVER_EXPORTED);
        else a.registerReceiver(dlReceiver, f);
    }

    void unregister() {
        try { if (dlReceiver != null) a.unregisterReceiver(dlReceiver); } catch (Exception ignored) { }
        dlReceiver = null;
    }

    void askInstall(final long id, final String name) {
        a.dlg().setTitle(L.t("apk_title")).setMessage(L.f("apk_ask", name))
                .setPositiveButton(L.t("apk_install"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) { installDownload(id, name); }
                })
                .setNegativeButton(L.t("close"), null).show();
    }

    void installDownload(final long id, final String name) {
        a.toast(L.t("apk_prep"));
        new Thread(new Runnable() { public void run() {
            File f = new File(a.getCacheDir(), "install.apk");
            long n = 0;
            try {
                DownloadManager dm = (DownloadManager) a.getSystemService(Context.DOWNLOAD_SERVICE);
                ParcelFileDescriptor pfd = dm.openDownloadedFile(id);
                try (InputStream in = new FileInputStream(pfd.getFileDescriptor()); OutputStream os = new FileOutputStream(f)) {
                    byte[] b = new byte[256 * 1024]; int r;
                    while ((r = in.read(b)) > 0) { os.write(b, 0, r); n += r; }
                } finally { try { pfd.close(); } catch (Exception ignored) { } }
            } catch (Exception e) {
                Log.w(TAG, "apk copy failed", e);
                toastUi(L.t("apk_fail"));
                return;
            }
            installFile(f, n);
        }}, "apk-install").start();
    }

    /** Ставит APK через системный установщик (как Chrome). Android сам спросит разрешение «Установка неизвестных приложений». */
    void installFile(File f, long n) {
        PackageInfo pi = a.getPackageManager().getPackageArchiveInfo(f.getAbsolutePath(), 0);
        Log.i(TAG, "install: " + n + " bytes, package=" + (pi == null ? null : pi.packageName));
        if (pi == null) { toastUi(L.f("apk_broken", n)); return; }
        try {
            PackageInstaller inst = a.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(pi.packageName);
            p.setSize(n);
            int sid = inst.createSession(p);
            PackageInstaller.Session s = inst.openSession(sid);
            try (InputStream in = new FileInputStream(f); OutputStream os = s.openWrite("app.apk", 0, n)) {
                byte[] b = new byte[256 * 1024]; int r;
                while ((r = in.read(b)) > 0) os.write(b, 0, r);
                s.fsync(os);
            }
            Intent cb = new Intent(a, InstallReceiver.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(a, sid, cb, fl).getIntentSender());
            s.close();
            Log.i(TAG, "install: session " + sid + " committed");
        } catch (Exception e) {
            Log.w(TAG, "install session failed", e);
            toastUi(L.t("apk_fail"));
        }
    }

    void toastUi(final String s) { a.ui.post(new Runnable() { public void run() { a.toast(s); } }); }

    // ================================================================== ярлык сайта на главный экран
    boolean canPin() {
        if (Build.VERSION.SDK_INT >= 26) {
            ShortcutManager m = a.getSystemService(ShortcutManager.class);
            return m != null && m.isRequestPinShortcutSupported();
        }
        return !a.tv;
    }

    void addShortcut() {
        final String u = a.web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        String t = a.web.getTitle();
        if (t == null || t.isEmpty() || t.startsWith("http")) t = MainActivity.hostOf(u);
        final EditText e = new EditText(a);
        e.setSingleLine(true);
        e.setText(t.length() > 40 ? t.substring(0, 40) : t);
        e.setSelectAllOnFocus(true);
        a.dlg().setTitle(L.t("shortcut")).setMessage(L.t("shortcut_name")).setView(wrap(e))
                .setPositiveButton(L.t("shortcut_add"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        String name = e.getText().toString().trim();
                        pinShortcut(u, name.isEmpty() ? MainActivity.hostOf(u) : name, a.cur.icon);
                    }
                }).setNegativeButton(L.t("close"), null).show();
    }

    void pinShortcut(String url, String name, Bitmap fav) {
        Bitmap icon = siteIcon(MainActivity.hostOf(url), fav);
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setClass(a, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                ShortcutManager m = a.getSystemService(ShortcutManager.class);
                ShortcutInfo si = new ShortcutInfo.Builder(a, "site-" + Integer.toHexString(url.hashCode()))
                        .setShortLabel(name).setLongLabel(name).setIcon(Icon.createWithBitmap(icon)).setIntent(open).build();
                boolean ok = m.requestPinShortcut(si, null);
                Log.i(TAG, "pin shortcut " + url + " ok=" + ok);
                if (!ok) a.toast(L.t("shortcut_no"));
            } else {
                Intent add = new Intent("com.android.launcher.action.INSTALL_SHORTCUT");
                add.putExtra(Intent.EXTRA_SHORTCUT_INTENT, open);
                add.putExtra(Intent.EXTRA_SHORTCUT_NAME, name);
                add.putExtra(Intent.EXTRA_SHORTCUT_ICON, icon);
                a.sendBroadcast(add);
                a.toast(L.t("shortcut_done"));
            }
        } catch (Exception ex) {
            Log.w(TAG, "shortcut failed", ex);
            a.toast(L.t("shortcut_no"));
        }
    }

    /** Значок ярлыка: иконка сайта на бумажной плашке или первая буква сайта на цветном фоне. */
    Bitmap siteIcon(String host, Bitmap fav) {
        int s = 192;
        Bitmap b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        int[] cols = {Ui.RED, Ui.YELLOW, Ui.BLUE, Ui.MINT};
        int bg = fav != null && fav.getWidth() >= 24 ? Ui.PAPER2 : cols[Math.abs(host.hashCode()) % cols.length];
        RectF r = new RectF(8, 8, s - 8, s - 8);
        p.setColor(bg);
        c.drawRoundRect(r, 40, 40, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(10);
        p.setColor(Ui.INK);
        c.drawRoundRect(r, 40, 40, p);
        p.setStyle(Paint.Style.FILL);
        if (fav != null && fav.getWidth() >= 24) {
            c.drawBitmap(fav, null, new RectF(48, 48, s - 48, s - 48), new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));
        } else {
            String h = host.toLowerCase(Locale.ROOT).replaceFirst("^(www|m|mobile)\\.", "");
            if (h.matches("^[a-z]{2}\\.[^.]+\\.[^.]+$")) h = h.substring(3); // ru.wikipedia.org → wikipedia.org
            String ch = h.isEmpty() ? "V" : h.substring(0, 1).toUpperCase(Locale.ROOT);
            p.setColor(bg == Ui.YELLOW || bg == Ui.MINT ? Ui.INK : 0xFFFFFFFF);
            p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            p.setTextSize(104);
            p.setTextAlign(Paint.Align.CENTER);
            c.drawText(ch, s / 2f, s / 2f - (p.descent() + p.ascent()) / 2, p);
        }
        return b;
    }

    // ================================================================== «Открыть на ТВ» (связь телефона и телевизора)
    static final String SIG = "wss://vart-chat.artur32-1985.workers.dev";
    WebView link;
    String linkMode = "";

    static final String LINK_HTML = "<!doctype html><script>"
            + "var ws=null,code='',mode='',url='',pingT=null,rt=0,acked=false;"
            + "function go(c,m,u){stop();code=c;mode=m;url=u||'';acked=false;connect()}"
            + "function connect(){var s=new WebSocket('" + SIG + "/room/vb'+code+'?nick='+(mode==='tv'?'VArt TV':'VArt Phone'));ws=s;"
            + "s.onopen=function(){rt=0};"
            + "s.onmessage=function(e){if(e.data==='pong')return;var m;try{m=JSON.parse(e.data)}catch(x){return}"
            + "if(m.t==='welcome'){if(mode==='send'){var n=0;(m.peers||[]).forEach(function(p){s.send(JSON.stringify({t:'to',to:p.id,d:{k:'vb-open',u:url}}));n++});"
            + "VBLink.sent(n);setTimeout(function(){if(mode==='send'){if(!acked)VBLink.noack();stop()}},5000)}else VBLink.state('on')}"
            + "else if(m.t==='from'&&m.d&&m.d.k==='vb-open'&&mode==='tv'){s.send(JSON.stringify({t:'to',to:m.from,d:{k:'vb-ok'}}));VBLink.open(String(m.d.u||''))}"
            + "else if(m.t==='from'&&m.d&&m.d.k==='vb-ok'&&mode==='send'){acked=true;VBLink.ack();stop()}};"
            + "s.onerror=function(){if(s===ws&&mode==='send'){VBLink.sent(-1);stop()}};"
            + "s.onclose=function(){if(s!==ws)return;ws=null;clearInterval(pingT);if(mode==='tv'){VBLink.state('off');rt++;setTimeout(function(){if(!ws&&mode==='tv')connect()},Math.min(30000,2000*rt))}};"
            + "clearInterval(pingT);pingT=setInterval(function(){if(s.readyState===1)s.send('ping')},25000)}"
            + "function stop(){mode='';var s=ws;ws=null;clearInterval(pingT);if(s)try{s.close()}catch(e){}}"
            + "</script>";

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    void ensureLink(final Runnable then) {
        if (link != null) { then.run(); return; }
        link = new WebView(a);
        WebSettings s = link.getSettings();
        s.setJavaScriptEnabled(true);
        link.addJavascriptInterface(new LinkBridge(), "VBLink");
        link.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String u) { then.run(); }
        });
        a.root.addView(link, 0, new FrameLayout.LayoutParams(1, 1));
        link.loadDataWithBaseURL("https://org-va.com/vb-link", LINK_HTML, "text/html", "utf-8", null);
    }

    String tvCode() {
        String c = a.st.s("tv_code", "");
        if (c.length() != 6) {
            SecureRandom r = new SecureRandom();
            c = String.format(Locale.US, "%06d", r.nextInt(1000000));
            a.st.putS("tv_code", c);
        }
        return c;
    }

    boolean listenOn() { return a.st.b("tv_listen", a.tv); }

    void startListening() {
        if (!listenOn() || a.kids() || "send".equals(linkMode)) return;
        final String c = tvCode();
        ensureLink(new Runnable() { public void run() {
            linkMode = "tv";
            link.evaluateJavascript("go('" + c + "','tv','')", null);
            Log.i(TAG, "tv link listening");
        }});
    }

    void sendDone() {
        a.ui.post(new Runnable() { public void run() { if ("send".equals(linkMode)) { linkMode = ""; startListening(); } } });
    }

    void stopListening() {
        if (link != null && "tv".equals(linkMode)) { link.evaluateJavascript("stop()", null); linkMode = ""; }
    }

    void sendToTv(final String code, final String url) {
        a.st.putS("tv_target", code);
        ensureLink(new Runnable() { public void run() {
            linkMode = "send";
            link.evaluateJavascript("go('" + code + "','send'," + org.json.JSONObject.quote(url) + ")", null);
        }});
    }

    void showSendToTv() {
        final String u = a.web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        final EditText e = new EditText(a);
        e.setSingleLine(true);
        e.setInputType(InputType.TYPE_CLASS_NUMBER);
        e.setHint("123456");
        e.setText(a.st.s("tv_target", ""));
        a.dlg().setTitle(L.t("tv_send")).setMessage(L.t("tv_send_hint")).setView(wrap(e))
                .setPositiveButton(L.t("tv_send_go"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        String c = e.getText().toString().replaceAll("\\D", "");
                        if (c.length() != 6) { a.toast(L.t("tv_bad_code")); return; }
                        sendToTv(c, u);
                    }
                }).setNegativeButton(L.t("close"), null).show();
    }

    void showTvCode() {
        String c = tvCode();
        boolean on = listenOn();
        String msg = (on ? L.f("tv_code_text", c.substring(0, 3) + " " + c.substring(3)) : L.t("tv_listen_off_text"));
        a.dlg().setTitle(L.t("tv_code")).setMessage(msg)
                .setPositiveButton(L.t(on ? "tv_listen_stop" : "tv_listen_start"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        boolean n = !listenOn();
                        a.st.putB("tv_listen", n);
                        if (n) { startListening(); showTvCode(); } else stopListening();
                    }
                }).setNegativeButton(L.t("close"), null).show();
    }

    final class LinkBridge {
        @JavascriptInterface public void sent(final int n) {
            Log.i(TAG, "tv link sent to " + n);
            toastUi(n > 0 ? L.t("tv_sent") : n == 0 ? L.t("tv_none") : L.t("tv_net"));
            if (n <= 0) sendDone();
        }
        @JavascriptInterface public void ack() { Log.i(TAG, "tv link ack"); toastUi(L.t("tv_ack")); sendDone(); }
        @JavascriptInterface public void noack() { Log.i(TAG, "tv link no ack"); sendDone(); }
        @JavascriptInterface public void state(String s) { Log.i(TAG, "tv link " + s); }
        @JavascriptInterface public void open(final String u) {
            Log.i(TAG, "tv link got " + u);
            if (u == null || u.length() > 2000 || !(u.startsWith("https://") || u.startsWith("http://"))) return;
            a.ui.post(new Runnable() { public void run() {
                a.dlg().setTitle(L.t("tv_got")).setMessage(u)
                        .setPositiveButton(L.t("tv_open"), new DialogInterface.OnClickListener() {
                            public void onClick(DialogInterface d, int w) { a.openInNewTab(u, false); }
                        }).setNegativeButton(L.t("close"), null).show();
            }});
        }
    }

    // ================================================================== таймер сна
    long sleepAt;
    final Runnable sleepRun = new Runnable() { public void run() { sleepNow(); } };

    String sleepLabel() {
        if (sleepAt == 0) return L.t("sleep");
        long m = Math.max(1, (sleepAt - SystemClock.elapsedRealtime() + 59999) / 60000);
        return L.t("sleep") + ": " + L.f("sleep_left", m);
    }

    void showSleep() {
        final int[] mins = {0, 15, 30, 45, 60, 90, 120};
        String[] names = new String[mins.length];
        for (int i = 0; i < mins.length; i++) names[i] = mins[i] == 0 ? L.t("sleep_off") : L.f("sleep_min", mins[i]);
        a.dlg().setTitle(sleepLabel()).setItems(names, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) { setSleep(mins[w] * 60000L); }
        }).show();
    }

    void setSleep(long ms) {
        a.ui.removeCallbacks(sleepRun);
        if (ms <= 0) { sleepAt = 0; a.toast(L.t("sleep_off")); return; }
        sleepAt = SystemClock.elapsedRealtime() + ms;
        a.ui.postDelayed(sleepRun, ms);
        a.toast(L.f("sleep_set", Math.max(1, ms / 60000)));
        Log.i(TAG, "sleep timer " + ms);
    }

    void sleepNow() {
        sleepAt = 0;
        String js = "(function(){var n=0;document.querySelectorAll('video,audio').forEach(function(v){if(!v.paused){v.pause();n++}});return n})()";
        for (MainActivity.Tab t : a.tabs) t.web.evaluateJavascript(js, null);
        if (a.customView != null) a.exitFullscreen();
        Log.i(TAG, "sleep timer fired");
        a.dlg().setTitle(L.t("sleep")).setMessage(L.t("sleep_done")).setPositiveButton(L.t("ok"), null).show();
    }

    // ================================================================== детский режим
    boolean kidsOn() { return a.st.b("kids", false); }

    ArrayList<String> kidsSites() {
        ArrayList<String> out = new ArrayList<>();
        for (String s : a.st.s("kids_sites", "").split("[\\s,;]+")) {
            s = s.trim().toLowerCase(Locale.ROOT).replaceFirst("^https?://", "").replaceFirst("/.*$", "").replaceFirst("^www\\.", "");
            if (!s.isEmpty()) out.add(s);
        }
        return out;
    }

    /** true, если в детском режиме этот адрес закрыт. */
    boolean kidsBlocks(Uri u) {
        if (!kidsOn() || u == null) return false;
        String sc = u.getScheme();
        if (!"http".equals(sc) && !"https".equals(sc)) return false;
        String h = u.getHost();
        if (h == null) return true;
        h = h.toLowerCase(Locale.ROOT);
        for (String s : kidsSites()) if (h.equals(s) || h.endsWith("." + s)) return false;
        return true;
    }

    WebResourceResponse kidsPage(String host) {
        StringBuilder li = new StringBuilder();
        for (String s : kidsSites()) li.append("<a href='https://").append(s).append("'>").append(s).append("</a>");
        String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><body style='margin:0;background:#f3ece0;color:#141414;font:20px/1.5 sans-serif;"
                + "display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center'><div style='padding:24px;max-width:560px'>"
                + "<div style='font-size:64px'>🧒</div><h1 style='font-size:28px'>" + esc(L.t("kids_closed")) + "</h1><p>" + esc(host) + "</p>"
                + "<style>a{display:inline-block;margin:6px;padding:12px 18px;border:3px solid #141414;border-radius:14px;background:#ffd23f;color:#141414;text-decoration:none;font-weight:700}</style>"
                + li + "</div></body>";
        return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
    }

    static String esc(String s) { return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"); }

    static String hash(String pin) {
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] h = d.digest(("vart-kids:" + pin).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte x : h) sb.append(String.format(Locale.US, "%02x", x));
            return sb.toString();
        } catch (Exception e) { return pin; }
    }

    void showKidsSetup() {
        LinearLayout col = new LinearLayout(a);
        col.setOrientation(LinearLayout.VERTICAL);
        TextView t1 = new TextView(a); t1.setText(L.t("kids_sites")); t1.setTextColor(Ui.INK);
        final EditText sites = new EditText(a);
        sites.setMinLines(3);
        sites.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_VARIATION_URI);
        String saved = a.st.s("kids_sites", "");
        sites.setText(saved.isEmpty() ? "youtube.com\nwikipedia.org" : saved);
        TextView t2 = new TextView(a); t2.setText(L.t("kids_pin")); t2.setTextColor(Ui.INK);
        final EditText pin = new EditText(a);
        pin.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        col.addView(t1); col.addView(sites); col.addView(t2); col.addView(pin);
        a.dlg().setTitle(L.t("kids")).setMessage(L.t("kids_about")).setView(wrap(col))
                .setPositiveButton(L.t("kids_start"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        String p = pin.getText().toString().trim();
                        String s = sites.getText().toString().trim();
                        if (p.length() < 4) { a.toast(L.t("kids_pin_short")); return; }
                        if (s.isEmpty()) { a.toast(L.t("kids_need_site")); return; }
                        enableKids(s, p);
                    }
                }).setNegativeButton(L.t("close"), null).show();
    }

    void enableKids(String sites, String pin) {
        a.st.putS("kids_sites", sites);
        a.st.putS("kids_pin", hash(pin));
        a.st.putB("kids", true);
        stopListening();
        for (int i = a.tabs.size() - 1; i >= 0; i--) if (a.tabs.get(i).incog) a.closeTab(a.tabs.get(i));
        a.goHome();
        a.toast(L.t("kids_on"));
        Log.i(TAG, "kids on: " + kidsSites());
    }

    void showKidsExit() {
        final EditText pin = new EditText(a);
        pin.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        a.dlg().setTitle(L.t("kids_exit")).setMessage(L.t("kids_pin_enter")).setView(wrap(pin))
                .setPositiveButton(L.t("ok"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) {
                        if (hash(pin.getText().toString().trim()).equals(a.st.s("kids_pin", ""))) {
                            a.st.putB("kids", false);
                            a.toast(L.t("kids_off"));
                            startListening();
                            Log.i(TAG, "kids off");
                        } else a.toast(L.t("kids_pin_wrong"));
                    }
                }).setNegativeButton(L.t("close"), null).show();
    }

    // ================================================================== голосовые команды
    static String norm(String s) {
        return s.toLowerCase(Locale.ROOT).replace('ё', 'е').replaceAll("[.,!?«»\"']", " ").replaceAll("\\s+", " ").trim();
    }

    static boolean any(String s, String... w) {
        for (String x : w) if (s.equals(x)) return true;
        return false;
    }

    /** Возвращает true, если фраза — команда, а не поиск. */
    boolean voiceCommand(String raw) {
        String s = norm(raw);
        Log.i(TAG, "voice: " + s);
        String js = null;
        if (any(s, "назад", "вернись", "back", "go back", "אחורה", "חזור", "חזרה")) a.goBack();
        else if (any(s, "вперед", "forward", "קדימה")) { if (a.web.canGoForward()) a.web.goForward(); }
        else if (any(s, "домой", "главная", "на главную", "home", "go home", "הביתה", "בית", "דף הבית")) a.goHome();
        else if (any(s, "обнови", "обновить", "перезагрузи", "reload", "refresh", "רענן")) a.web.reload();
        else if (any(s, "громче", "погромче", "louder", "volume up", "תגביר", "יותר חזק")) volume(true);
        else if (any(s, "тише", "потише", "quieter", "volume down", "תנמיך", "יותר חלש")) volume(false);
        else if (any(s, "пауза", "стоп", "останови", "pause", "stop", "עצור", "הפסק")) js = "v.pause()";
        else if (any(s, "играй", "продолжи", "продолжай", "плей", "play", "resume", "נגן", "המשך")) js = "v.play()";
        else if (any(s, "вверх", "наверх", "выше", "up", "scroll up", "למעלה")) a.web.evaluateJavascript("window.scrollBy(0,-window.innerHeight*0.8)", null);
        else if (any(s, "вниз", "ниже", "down", "scroll down", "למטה")) a.web.evaluateJavascript("window.scrollBy(0,window.innerHeight*0.8)", null);
        else if (any(s, "новая вкладка", "new tab", "כרטיסייה חדשה", "לשונית חדשה")) a.newTab(MainActivity.HOME, false);
        else if (any(s, "закрой вкладку", "закрыть вкладку", "close tab", "סגור כרטיסייה", "סגור לשונית")) a.closeTab(a.cur);
        else if (any(s, "закладки", "bookmarks", "סימניות")) a.showBookmarks();
        else if (any(s, "история", "history", "היסטוריה")) a.showHistory();
        else if (any(s, "ночной режим", "night mode", "מצב לילה")) a.toggleNight();
        else if (any(s, "режим чтения", "читать", "reader", "reading mode", "מצב קריאה")) a.toggleReader();
        else if (any(s, "вперед 10", "перемотай", "перемотай вперед", "skip", "skip forward", "דלג")) a.seekVideo(10);
        else if (any(s, "назад 10", "перемотай назад", "rewind", "אחורה 10")) a.seekVideo(-10);
        else {
            String[] open = {"открой ", "открыть ", "зайди на ", "open ", "go to ", "פתח ", "תפתח "};
            for (String o : open) if (s.startsWith(o) && s.length() > o.length()) { a.navigate(raw.trim().substring(o.length()).trim(), true); return true; }
            return false;
        }
        if (js != null) a.web.evaluateJavascript("(function(){var v=document.querySelector('video');if(v)" + js + "})()", null);
        return true;
    }

    void volume(boolean up) {
        AudioManager am = (AudioManager) a.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        for (int i = 0; i < 2; i++)
            am.adjustStreamVolume(AudioManager.STREAM_MUSIC, up ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, i == 0 ? AudioManager.FLAG_SHOW_UI : 0);
    }

    // ================================================================== общее
    android.view.View wrap(android.view.View v) {
        FrameLayout f = new FrameLayout(a);
        int p = a.px(20);
        f.setPadding(p, a.px(8), p, 0);
        f.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return f;
    }

    void destroy() {
        unregister();
        a.ui.removeCallbacks(sleepRun);
        if (link != null) { link.evaluateJavascript("stop()", null); a.root.removeView(link); link.destroy(); link = null; }
    }
}
