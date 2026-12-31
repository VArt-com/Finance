// VArt Send — Android / Android TV app. A thin shell around https://org-va.com/send/
// The page itself does all the work; the app adds: an icon on the TV, file picking,
// saving received files to Downloads and installing received APKs.
// © 2025-2026 VArt Tools (VArt-com). All rights reserved.
package com.orgva.send;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.StrictMode;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOME = "https://org-va.com/send/";
    private static final int REQ_FILES = 11;
    private WebView web;
    private FrameLayout root;
    private View fullView;
    private WebChromeClient.CustomViewCallback fullCb;
    private ValueCallback<Uri[]> fileCb;
    // страница для проверки выбора файла на эмуляторе (вызывается только командой adb с test_pick)
    private static final String PICK_TEST = "<!doctype html><meta name=viewport content='width=device-width'><body style='margin:0'>"
        + "<input id=f type=file style='position:fixed;inset:0;width:100%;height:100%;opacity:.3'>"
        + "<script>f.onchange=async()=>{const x=f.files[0];let b=0,h='';try{const a=new Uint8Array(await x.arrayBuffer());b=a.length;h=String.fromCharCode(a[0],a[1])}catch(e){h='ERR '+e}"
        + "console.log('PICKTEST name='+x.name+' size='+x.size+' read='+b+' head='+h)}</script>";

    private boolean isTv() {
        UiModeManager m = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature("android.software.leanback") || !pm.hasSystemFeature("android.hardware.touchscreen");
    }

    private String startUrl(Intent it) {
        String u = HOME;
        if (it != null && it.getData() != null && "org-va.com".equals(it.getData().getHost())) u = it.getData().toString();
        if (isTv() && !u.contains("tv=1")) u += (u.contains("?") ? "&" : "?") + "tv=1";
        return u;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        // allow file:// for the package installer on old Android (< 7 needs nothing, 7-9 needs this)
        StrictMode.setVmPolicy(new StrictMode.VmPolicy.Builder().build());
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(Color.parseColor("#f3ece0"));

        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true); // нужно, чтобы страница читала копии выбранных файлов (file://)
        s.setCacheMode(WebSettings.LOAD_NO_CACHE); // всегда свежая страница Send
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " VArtSendApp/1" + (isTv() ? " AndroidTV" : ""));
        CookieManager.getInstance().setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= 21) CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setBackgroundColor(Color.parseColor("#f3ece0"));
        web.addJavascriptInterface(new Bridge(), "VArtApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return route(r.getUrl());
            }
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return route(Uri.parse(url));
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, null), REQ_FILES);
                } catch (ActivityNotFoundException e) {
                    fileCb = null; cb.onReceiveValue(null);
                    toast("Нет программы для выбора файлов. Установите файловый менеджер.");
                }
                return true;
            }
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                if (m.message() != null && m.message().startsWith("PICKTEST")) android.util.Log.i("VArtSend", m.message());
                return false;
            }
            @Override
            public void onShowCustomView(View view, CustomViewCallback cb) {
                if (fullView != null) { cb.onCustomViewHidden(); return; }
                fullView = view; fullCb = cb;
                root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
            }
            @Override
            public void onHideCustomView() { exitFull(); }
        });

        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT <= 28
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 12);
        }

        if (b != null) web.restoreState(b); else web.loadUrl(startUrl(getIntent()));
    }

    private boolean route(Uri u) {
        String h = u.getHost();
        String sc = u.getScheme();
        if (("https".equals(sc) || "http".equals(sc)) && h != null && (h.equals("org-va.com") || h.endsWith(".org-va.com")
                || h.endsWith(".supabase.co") || h.endsWith(".workers.dev"))) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { toast("Не удалось открыть ссылку"); }
        return true;
    }

    private void exitFull() {
        if (fullView == null) return;
        root.removeView(fullView); fullView = null;
        web.setVisibility(View.VISIBLE);
        if (fullCb != null) { fullCb.onCustomViewHidden(); fullCb = null; }
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        String test = it == null ? null : it.getStringExtra("test_install");
        if (test != null) { installApk(Uri.fromFile(test.startsWith("cache:") ? new File(getCacheDir(), test.substring(6)) : new File(test))); return; }
        if (it != null && it.hasExtra("test_pick")) { web.loadDataWithBaseURL("https://org-va.com/send/pick-test", PICK_TEST, "text/html", "utf-8", null); return; }
        if (it != null && it.getData() != null) web.loadUrl(startUrl(it));
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_FILES || fileCb == null) return;
        final java.util.ArrayList<Uri> picked = new java.util.ArrayList<>();
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                for (int i = 0; i < n; i++) picked.add(data.getClipData().getItemAt(i).getUri());
            } else if (data.getData() != null) picked.add(data.getData());
        }
        if (picked.isEmpty()) { fileCb.onReceiveValue(null); fileCb = null; return; }
        deliverPicked(picked);
    }

    // Некоторые файловые менеджеры (особенно на Xiaomi) отдают файл так, что WebView видит 0 байт.
    // Поэтому сначала копируем каждый выбранный файл в приложение целиком и отдаём странице уже копию.
    private void deliverPicked(final java.util.List<Uri> picked) {
        final ValueCallback<Uri[]> cb = fileCb; fileCb = null;
        toast("Готовлю файл…");
        new Thread(new Runnable() { public void run() {
            final java.util.ArrayList<Uri> out = new java.util.ArrayList<>();
            File base = new File(getCacheDir(), "pick");
            deleteTree(base);
            String err = null;
            for (int i = 0; i < picked.size(); i++) {
                Uri u = picked.get(i);
                try {
                    File dir = new File(base, String.valueOf(i)); dir.mkdirs();
                    File f = new File(dir, safeName(nameOf(u), i));
                    long n = 0;
                    try (InputStream in = getContentResolver().openInputStream(u); OutputStream os = new FileOutputStream(f)) {
                        if (in == null) throw new java.io.IOException("no stream");
                        byte[] buf = new byte[256 * 1024]; int r;
                        while ((r = in.read(buf)) > 0) { os.write(buf, 0, r); n += r; }
                    }
                    android.util.Log.i("VArtSend", "picked " + f.getName() + " " + n + " bytes");
                    if (n == 0) { err = "Файл «" + f.getName() + "» пустой (0 байт)."; continue; }
                    out.add(Uri.fromFile(f));
                } catch (Throwable e) {
                    android.util.Log.w("VArtSend", "pick copy failed " + u, e);
                    err = "Не удалось прочитать выбранный файл. Попробуйте выбрать его через «Файлы».";
                }
            }
            final String msg = err;
            runOnUiThread(new Runnable() { public void run() {
                if (msg != null) toast(msg);
                cb.onReceiveValue(out.isEmpty() ? null : out.toArray(new Uri[0]));
            }});
        }}).start();
    }

    private String nameOf(Uri u) {
        String n = null;
        if ("content".equals(u.getScheme())) {
            try (android.database.Cursor c = getContentResolver().query(u, new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) n = c.getString(0);
            } catch (Throwable ignore) {}
        }
        if (n == null) n = u.getLastPathSegment();
        return n;
    }

    private static String safeName(String n, int i) {
        if (n == null || n.trim().isEmpty()) n = "file" + (i + 1);
        n = n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_");
        if (n.length() > 120) n = n.substring(n.length() - 120);
        return n;
    }

    private static void deleteTree(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File c : l) deleteTree(c);
        f.delete();
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) {
            if (fullView != null) { exitFull(); return true; }
            if (web.canGoBack()) { web.goBack(); return true; }
        }
        return super.onKeyDown(code, e);
    }

    @Override
    protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override
    protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }

    /** Ставит APK через системный установщик (сессия), а не через ссылку на файл: так работает на всех Android 5–15. */
    void installApk(final Uri src) {
        new Thread(new Runnable() { public void run() {
            File f = new File(getCacheDir(), "install.apk");
            long len = 0;
            try {
                InputStream in = getContentResolver().openInputStream(src);
                OutputStream out = new FileOutputStream(f);
                byte[] buf = new byte[65536];
                int r;
                while ((r = in.read(buf)) > 0) { out.write(buf, 0, r); len += r; }
                in.close();
                out.close();
            } catch (Exception e) {
                android.util.Log.w("VArtSend", "install: read failed " + src, e);
                toast("Не удалось прочитать файл. Откройте его через файловый менеджер: Загрузки → VArt Send.");
                return;
            }
            PackageInfo pi = getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            android.util.Log.i("VArtSend", "install: read " + len + " bytes, package=" + (pi == null ? "none" : pi.packageName));
            if (len == 0 || pi == null) {
                toast("Файл пришёл повреждённым (" + len + " байт). Отправьте его ещё раз.");
                return;
            }
            try {
                PackageInstaller pkgi = getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(pi.packageName);
                p.setSize(len);
                int sid = pkgi.createSession(p);
                PackageInstaller.Session s = pkgi.openSession(sid);
                OutputStream o = s.openWrite("app.apk", 0, len);
                InputStream in = new FileInputStream(f);
                byte[] buf = new byte[65536];
                int r;
                while ((r = in.read(buf)) > 0) o.write(buf, 0, r);
                in.close();
                s.fsync(o);
                o.close();
                Intent cb = new Intent(MainActivity.this, InstallReceiver.class);
                int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent pi2 = PendingIntent.getBroadcast(MainActivity.this, sid, cb, fl);
                s.commit(pi2.getIntentSender());
                android.util.Log.i("VArtSend", "install: session " + sid + " committed");
                s.close();
            } catch (Exception e) {
                android.util.Log.w("VArtSend", "install: session failed", e);
                // запасной путь: обычное открытие файла
                runOnUiThread(new Runnable() { public void run() {
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(src, "application/vnd.android.package-archive");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(i); } catch (Exception x) { toast("Файл сохранён в «Загрузки/VArt Send»."); }
                }});
            }
        }}, "install").start();
    }

    private void toast(final String s) { runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, s, Toast.LENGTH_LONG).show(); } }); }

    /* ---------- bridge for the page: save to Downloads, open / install ---------- */
    private class Bridge {
        private final Map<String, OutputStream> outs = new HashMap<>();
        private final Map<String, String> uris = new HashMap<>();
        private final Map<String, Long> sizes = new HashMap<>();
        private int seq = 0;

        @JavascriptInterface public boolean isTv() { return MainActivity.this.isTv(); }
        @JavascriptInterface public int version() { return 1; }
        @JavascriptInterface public String appVersion() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; } }

        @JavascriptInterface
        public synchronized String start(String name, String mime) {
            try {
                name = clean(name);
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                if (name.toLowerCase().endsWith(".apk")) mime = "application/vnd.android.package-archive";
                String id = "f" + (++seq);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VArt Send");
                    ContentResolver cr = getContentResolver();
                    Uri u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) return "";
                    outs.put(id, cr.openOutputStream(u));
                    uris.put(id, u.toString());
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "VArt Send");
                    if (!dir.exists()) dir.mkdirs();
                    File f = new File(dir, name);
                    int i = 1;
                    while (f.exists()) {
                        int dot = name.lastIndexOf('.');
                        String n2 = dot > 0 ? name.substring(0, dot) + " (" + i + ")" + name.substring(dot) : name + " (" + i + ")";
                        f = new File(dir, n2); i++;
                    }
                    outs.put(id, new FileOutputStream(f));
                    uris.put(id, Uri.fromFile(f).toString());
                }
                return id;
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public synchronized boolean append(String id, String b64) {
            OutputStream o = outs.get(id);
            if (o == null) return false;
            try {
                byte[] b = Base64.decode(b64, Base64.DEFAULT);
                o.write(b);
                Long n = sizes.get(id);
                sizes.put(id, (n == null ? 0 : n) + b.length);
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public synchronized String finish(String id) {
            OutputStream o = outs.remove(id);
            String u = uris.remove(id);
            Long n = sizes.remove(id);
            if (o == null) return "";
            try { o.close(); } catch (Exception e) { return ""; }
            if (u == null) return "";
            if (n == null || n == 0) {
                // пустой файл не оставляем в «Загрузках»
                try {
                    Uri x = Uri.parse(u);
                    if ("file".equals(x.getScheme())) new File(x.getPath()).delete();
                    else getContentResolver().delete(x, null, null);
                } catch (Exception ignored) { }
                return "";
            }
            return u;
        }

        @JavascriptInterface
        public void open(final String uri, final String mime) {
            runOnUiThread(new Runnable() {
                public void run() {
                    boolean apk = "application/vnd.android.package-archive".equals(mime);
                    if (apk && Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                        toast("Разрешите VArt Send устанавливать приложения, затем нажмите «Сохранить» ещё раз.");
                        try {
                            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                        } catch (Exception e) {
                            toast("Откройте файл через файловый менеджер: Загрузки → VArt Send.");
                        }
                        return;
                    }
                    if (apk) { installApk(Uri.parse(uri)); return; }
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(Uri.parse(uri), mime == null || mime.isEmpty() ? "*/*" : mime);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(i); } catch (Exception e) { toast("Файл сохранён в «Загрузки/VArt Send»."); }
                }
            });
        }

        private String clean(String n) {
            if (n == null) n = "file";
            n = n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
            if (n.isEmpty() || n.equals(".") || n.equals("..")) n = "file";
            return n.length() > 120 ? n.substring(n.length() - 120) : n;
        }
    }
}
