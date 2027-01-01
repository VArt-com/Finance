package com.orgva.files;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** VArt Files: интерфейс — страница в WebView (assets/app.html), работа с файлами — в Java (Bridge). */
public class MainActivity extends Activity {
    static final String TAG = "VArtF";
    static final String HOST = "app.vart";
    static final String BASE = "https://" + HOST + "/";
    static final int RQ_PERM = 11, RQ_VOICE = 12, RQ_SEND = 13;
    static MainActivity live;

    WebView web;
    Bridge bridge;
    final Handler ui = new Handler(Looper.getMainLooper());
    final List<Uri> incoming = new ArrayList<>();
    private BroadcastReceiver mountRx;
    private boolean pageReady;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        live = this;
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 21) {
            w.setStatusBarColor(0xFFF3ECE0);
            w.setNavigationBarColor(0xFFF3ECE0);
        }
        if (Build.VERSION.SDK_INT >= 23) w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F3ECE0"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "VFA");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                if (m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR || m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.WARNING)
                    Log.w(TAG, "console: " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                try { return serve(u, r.getRequestHeaders()); } catch (Exception e) { Log.w(TAG, "serve " + u, e); return text(500, "error"); }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                pageReady = true;
                runTestHook(getIntent());
            }
        });
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        takeIncoming(getIntent());
        web.loadUrl(BASE + "app.html");
        web.requestFocus();

        mountRx = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { js("VF.onVolumes&&VF.onVolumes()"); }
        };
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_MEDIA_MOUNTED);
        f.addAction(Intent.ACTION_MEDIA_UNMOUNTED);
        f.addAction(Intent.ACTION_MEDIA_REMOVED);
        f.addAction(Intent.ACTION_MEDIA_EJECT);
        f.addAction(Intent.ACTION_MEDIA_BAD_REMOVAL);
        f.addDataScheme("file");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(mountRx, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(mountRx, f);
        // корзина: удалённое больше 30 дней назад стирается само
        new Thread(new Runnable() { public void run() {
            try { Fs.purge(MainActivity.this, null, 30L * 24 * 3600 * 1000); } catch (Exception ignored) { }
        }}, "purge").start();
    }

    boolean isTv() {
        UiModeManager m = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature("android.software.leanback") && !pm.hasSystemFeature("android.hardware.touchscreen");
    }

    // ------------------------------------------------------------------ отдача страниц, миниатюр и файлов в WebView
    private WebResourceResponse serve(Uri u, Map<String, String> reqH) throws IOException {
        String p = u.getPath() == null ? "/" : u.getPath();
        if (p.equals("/thumb")) {
            String fp = u.getQueryParameter("p");
            int px = 256;
            try { px = Integer.parseInt(u.getQueryParameter("s")); } catch (Exception ignored) { }
            if (fp == null) return text(404, "no");
            Object[] t = Thumbs.get(this, new File(fp), px);
            if (t == null) return text(404, "no");
            WebResourceResponse r = new WebResourceResponse((String) t[1], null, new ByteArrayInputStream((byte[]) t[0]));
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "max-age=600");
            r.setResponseHeaders(h);
            return r;
        }
        if (p.equals("/raw")) {
            String fp = u.getQueryParameter("p");
            if (fp == null) return text(404, "no");
            return file(new File(fp), reqH);
        }
        String name = p.substring(1);
        if (name.isEmpty()) name = "app.html";
        if (name.contains("..")) return text(404, "no");
        String mime = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "application/javascript"
                : name.endsWith(".css") ? "text/css" : name.endsWith(".png") ? "image/png" : name.endsWith(".svg") ? "image/svg+xml"
                : name.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
        try {
            InputStream in = getAssets().open(name);
            return new WebResourceResponse(mime, mime.startsWith("text") || mime.contains("javascript") ? "utf-8" : null, in);
        } catch (IOException e) {
            return text(404, "not found");
        }
    }

    /** Файл с поддержкой Range: видео и музыку можно перематывать. */
    private WebResourceResponse file(File f, Map<String, String> reqH) throws IOException {
        if (!f.isFile()) return text(404, "no");
        long len = f.length(), from = 0, to = len - 1;
        String range = null;
        if (reqH != null) for (Map.Entry<String, String> e : reqH.entrySet()) if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
        boolean partial = false;
        if (range != null && range.startsWith("bytes=") && len > 0) {
            try {
                String[] a = range.substring(6).split("-", 2);
                if (!a[0].isEmpty()) from = Long.parseLong(a[0]);
                if (a.length > 1 && !a[1].isEmpty()) to = Math.min(len - 1, Long.parseLong(a[1]));
                partial = from <= to;
                if (!partial) { from = 0; to = len - 1; }
            } catch (Exception ignored) { from = 0; to = len - 1; }
        }
        final long count = len == 0 ? 0 : to - from + 1;
        final FileInputStream fin = new FileInputStream(f);
        long sk = from;
        while (sk > 0) { long k = fin.skip(sk); if (k <= 0) break; sk -= k; }
        InputStream in = new InputStream() {
            long left = count;
            @Override public int read() throws IOException { if (left <= 0) return -1; int c = fin.read(); if (c >= 0) left--; return c; }
            @Override public int read(byte[] b, int o, int n) throws IOException {
                if (left <= 0) return -1;
                int r = fin.read(b, o, (int) Math.min(n, left));
                if (r > 0) left -= r;
                return r;
            }
            @Override public void close() throws IOException { fin.close(); }
        };
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        h.put("Content-Length", String.valueOf(count));
        if (partial) h.put("Content-Range", "bytes " + from + "-" + to + "/" + len);
        String mime = Fs.mime(f.getName());
        if (mime.equals("video/x-matroska")) mime = "video/webm";
        return new WebResourceResponse(mime, null, partial ? 206 : 200, partial ? "Partial Content" : "OK", h, in);
    }

    private static WebResourceResponse text(int code, String s) {
        Map<String, String> h = new HashMap<>();
        return new WebResourceResponse("text/plain", "utf-8", code, code == 200 ? "OK" : "Error", h, new ByteArrayInputStream(s.getBytes()));
    }

    // ------------------------------------------------------------------ связь со страницей
    void js(final String code) {
        ui.post(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    void emit(JSONObject o) { js("VF.ev(" + o.toString() + ")"); }

    void toast(final String s) {
        ui.post(new Runnable() { public void run() { Toast.makeText(MainActivity.this, s, Toast.LENGTH_LONG).show(); } });
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_BACK) {
            if (e.getAction() == KeyEvent.ACTION_UP) {
                web.evaluateJavascript("VF.back()", new ValueCallback<String>() {
                    @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
                });
            }
            return true;
        }
        String name = null;
        switch (k) {
            case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_SETTINGS: name = "menu"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY: case KeyEvent.KEYCODE_MEDIA_PAUSE: name = "playpause"; break;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: name = "ff"; break;
            case KeyEvent.KEYCODE_MEDIA_REWIND: name = "rew"; break;
            case KeyEvent.KEYCODE_MEDIA_NEXT: name = "next"; break;
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS: name = "prev"; break;
            case KeyEvent.KEYCODE_SEARCH: name = "search"; break;
            case KeyEvent.KEYCODE_PROG_RED: name = "red"; break;
            case KeyEvent.KEYCODE_INFO: name = "info"; break;
        }
        if (name != null) {
            if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) js("VF.key('" + name + "')");
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pageReady) js("VF.onResume&&VF.onResume()");
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (takeIncoming(i)) js("VF.onIncoming&&VF.onIncoming()");
        runTestHook(i);
    }

    /** Файлы, которыми поделились из другого приложения («Поделиться → VArt Files»). */
    private boolean takeIncoming(Intent i) {
        if (i == null) return false;
        String a = i.getAction();
        if (Intent.ACTION_SEND.equals(a)) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) { incoming.clear(); incoming.add(u); return true; }
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) {
            ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (l != null && !l.isEmpty()) { incoming.clear(); incoming.addAll(l); return true; }
        }
        return false;
    }

    /** Только для автотестов в эмуляторе: команда страницы из adb. В обычной установке выключено. */
    private void runTestHook(Intent i) {
        if (i == null || !pageReady) return;
        String code = i.getStringExtra("js");
        String jf = i.getStringExtra("jsfile");
        if (code == null && jf == null) return;
        i.removeExtra("js");
        i.removeExtra("jsfile");
        if (!"1".equals(android.provider.Settings.Global.getString(getContentResolver(), "vartfiles_test"))) return;
        if (code == null) code = Fs.read(new File(jf), 200000);
        if (code == null) return;
        Log.i(TAG, "test js: " + code);
        web.evaluateJavascript(code, new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { Log.i(TAG, "test js result: " + v); }
        });
    }

    void askPerm() {
        if (Build.VERSION.SDK_INT >= 30) {
            // Android 11+: полный доступ только через экран «Доступ ко всем файлам»
            Intent i = bridge.allFilesIntent();
            if (i != null) { try { startActivity(i); return; } catch (Exception ignored) { } }
            // нет такого экрана (бывает на старых ТВ): хотя бы фото, видео и музыка
            requestPermissions(Build.VERSION.SDK_INT >= 33
                    ? new String[]{Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO, Manifest.permission.READ_MEDIA_AUDIO}
                    : new String[]{Manifest.permission.READ_EXTERNAL_STORAGE}, RQ_PERM);
            return;
        }
        if (Build.VERSION.SDK_INT >= 23) {
            requestPermissions(new String[]{Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE}, RQ_PERM);
        }
    }

    @Override
    public void onRequestPermissionsResult(int rq, String[] p, int[] g) {
        super.onRequestPermissionsResult(rq, p, g);
        boolean denied = false;
        for (int x : g) if (x != PackageManager.PERMISSION_GRANTED) denied = true;
        boolean never = denied && Build.VERSION.SDK_INT >= 23 && p.length > 0 && !shouldShowRequestPermissionRationale(p[0]);
        js("VF.onPerm&&VF.onPerm(" + (denied ? (never ? "'never'" : "'denied'") : "'ok'") + ")");
    }

    void voice(String lang) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        try { startActivityForResult(i, RQ_VOICE); } catch (Exception e) { js("VF.onVoice(null)"); }
    }

    @Override
    protected void onActivityResult(int rq, int res, Intent data) {
        super.onActivityResult(rq, res, data);
        if (rq == RQ_VOICE) {
            String t = null;
            if (res == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null && !r.isEmpty()) t = r.get(0);
            }
            js("VF.onVoice(" + (t == null ? "null" : JSONObject.quote(t)) + ")");
        } else if (rq == RQ_SEND) {
            String dir = data == null ? null : data.getStringExtra("dir");
            int got = data == null ? 0 : data.getIntExtra("got", 0);
            js("VF.onSendBack&&VF.onSendBack(" + (dir == null ? "null" : JSONObject.quote(dir)) + "," + got + ")");
        }
    }

    void showIme() {
        ui.postDelayed(new Runnable() { public void run() {
            android.view.inputmethod.InputMethodManager im = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (im != null && web != null) { web.requestFocus(); im.showSoftInput(web, 0); }
        }}, 80);
    }

    void keepScreen(final boolean on) {
        ui.post(new Runnable() { public void run() {
            if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }});
    }

    @Override
    protected void onDestroy() {
        if (live == this) live = null;
        try { unregisterReceiver(mountRx); } catch (Exception ignored) { }
        bridge.shutdown();
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
