package com.orgva.files;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * VArt Send внутри файл-менеджера: страница org-va.com/send, но принятые файлы сразу ложатся в выбранную папку,
 * а «Выбрать файлы» подставляет файлы, отмеченные в VArt Files.
 */
public class SendActivity extends Activity {
    private static final String HOME = "https://org-va.com/send/";
    private WebView web;
    private File dir;
    private final List<File> pending = new ArrayList<>();
    private ValueCallback<Uri[]> fileCb;
    private int got;
    private String lang = "ru";
    private TextView info;

    private String t(String ru, String en, String he) { return lang.equals("he") || lang.equals("iw") ? he : lang.equals("en") ? en : ru; }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(0xFFF3ECE0);
        Intent it = getIntent();
        String l = it.getStringExtra("lang");
        if (l != null) lang = l;
        String d = it.getStringExtra("dir");
        dir = new File(d == null ? android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS) + "/VArt Send" : d);
        if (!dir.exists()) dir.mkdirs();
        String files = it.getStringExtra("files");
        if (files != null) {
            try { JSONArray a = new JSONArray(files); for (int i = 0; i < a.length(); i++) pending.add(new File(a.getString(i))); } catch (Exception ignored) { }
        }

        float dp = getResources().getDisplayMetrics().density;
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFFF3ECE0);
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        int pad = (int) (10 * dp);
        bar.setPadding(pad, pad, pad, pad);
        Button back = new Button(this);
        back.setText(t("← К файлам", "← Back to files", "→ חזרה לקבצים"));
        back.setAllCaps(false);
        back.setTextColor(0xFF141414);
        back.setTypeface(Typeface.DEFAULT_BOLD);
        back.setBackground(btn(dp));
        back.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { done(); } });
        bar.addView(back, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, (int) (48 * dp)));
        info = new TextView(this);
        info.setTextColor(0xFF141414);
        info.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        info.setPadding(pad * 2, 0, pad, 0);
        updateInfo();
        bar.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        root.addView(bar);
        View line = new View(this);
        line.setBackgroundColor(0xFF141414);
        root.addView(line, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (int) (3 * dp)));

        web = new WebView(this);
        root.addView(web, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true); // страница читает копии выбранных файлов (file://)
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setUserAgentString(s.getUserAgentString() + " VArtFilesApp/1" + (tv() ? " AndroidTV" : ""));
        CookieManager.getInstance().setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= 21) CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setBackgroundColor(Color.parseColor("#f3ece0"));
        web.addJavascriptInterface(new App(), "VArtApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String h = u.getHost() == null ? "" : u.getHost();
                if (h.equals("org-va.com") || h.endsWith(".org-va.com") || h.endsWith("supabase.co")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = null;
                if (pending.isEmpty()) {
                    // своё окно выбора: VArt Files в режиме выбора
                    fileCb = cb;
                    Intent i = new Intent(SendActivity.this, PickActivity.class);
                    i.setAction(Intent.ACTION_GET_CONTENT);
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    try { startActivityForResult(i, 21); } catch (Exception e) { fileCb = null; cb.onReceiveValue(null); }
                    return true;
                }
                cb.onReceiveValue(copies(pending));
                pending.clear();
                updateInfo();
                return true;
            }
        });
        String u = HOME;
        if (tv()) u += "?tv=1";
        web.loadUrl(u);
    }

    private boolean tv() { return MainActivity.live != null && MainActivity.live.isTv(); }

    private void updateInfo() {
        String s = t("Принятое сохраняется в: ", "Received files go to: ", "קבצים שהתקבלו נשמרים ב: ") + dir.getName();
        if (got > 0) s += t(" · принято: ", " · received: ", " · התקבלו: ") + got;
        if (!pending.isEmpty()) s += "\n" + t("Нажмите «Выбрать файлы» в комнате — подставятся файлы: ", "Press “Choose files” in the room — these files are ready: ", "לחצו „בחירת קבצים” בחדר — יצורפו הקבצים: ") + pending.size();
        info.setText(s);
    }

    /** Копии файлов в кэше: так WebView точно прочитает их целиком (как в VArt Send 1.2). */
    private Uri[] copies(List<File> src) {
        File cache = new File(getCacheDir(), "pick");
        Fs.Op none = null;
        try { if (cache.exists()) Fs.deleteRec(none, cache, false); } catch (Exception ignored) { }
        cache.mkdirs();
        List<Uri> out = new ArrayList<>();
        for (File f : src) {
            if (!f.isFile()) continue;
            File t = new File(cache, f.getName());
            try (InputStream in = new FileInputStream(f); OutputStream o = new FileOutputStream(t)) {
                byte[] b = new byte[256 * 1024]; int r;
                while ((r = in.read(b)) > 0) o.write(b, 0, r);
                out.add(Uri.fromFile(t));
            } catch (Exception e) { Log.w(MainActivity.TAG, "copy for send", e); }
        }
        return out.toArray(new Uri[0]);
    }

    @Override
    protected void onActivityResult(int rq, int res, Intent data) {
        super.onActivityResult(rq, res, data);
        if (rq != 21 || fileCb == null) return;
        List<File> l = new ArrayList<>();
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) add(l, data.getClipData().getItemAt(i).getUri());
            } else add(l, data.getData());
        }
        fileCb.onReceiveValue(l.isEmpty() ? null : copies(l));
        fileCb = null;
    }

    private static void add(List<File> l, Uri u) {
        if (u == null) return;
        String p = FProvider.AUTH.equals(u.getAuthority()) ? u.getQueryParameter("p") : null;
        if (p != null) l.add(new File(p));
    }

    private GradientDrawable box(int fill, int stroke, float w, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill); g.setCornerRadius(r); g.setStroke(Math.round(w), stroke);
        return g;
    }

    private StateListDrawable btn(float dp) {
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_focused}, box(0xFFFFD23F, 0xFF2F4BFF, 4 * dp, 14 * dp));
        s.addState(new int[]{android.R.attr.state_pressed}, box(0xFFFF4B2B, 0xFF141414, 3 * dp, 14 * dp));
        s.addState(new int[]{}, box(0xFFFFFAF0, 0xFF141414, 2.5f * dp, 14 * dp));
        return s;
    }

    private void done() {
        Intent r = new Intent();
        r.putExtra("dir", dir.getAbsolutePath());
        r.putExtra("got", got);
        setResult(RESULT_OK, r);
        finish();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && e.getAction() == KeyEvent.ACTION_UP) {
            if (web != null && web.canGoBack()) web.goBack(); else done();
            return true;
        }
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK) return true;
        return super.dispatchKeyEvent(e);
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    private void toast(final String s) {
        runOnUiThread(new Runnable() { public void run() { Toast.makeText(SendActivity.this, s, Toast.LENGTH_LONG).show(); } });
    }

    /** То же API, что у приложения VArt Send: страница сама вызывает start/append/finish/open. */
    private class App {
        private final Map<String, OutputStream> outs = new HashMap<>();
        private final Map<String, File> paths = new HashMap<>();
        private final Map<String, Long> sizes = new HashMap<>();
        private int seq;

        @JavascriptInterface public boolean isTv() { return tv(); }
        @JavascriptInterface public int version() { return 1; }
        @JavascriptInterface public String appVersion() { return "files-1.0"; }

        @JavascriptInterface
        public synchronized String start(String name, String mime) {
            try {
                String n = Fs.cleanName(name);
                if (n.isEmpty()) n = "file";
                File f = Fs.unique(dir, n);
                String id = "f" + (++seq);
                outs.put(id, new FileOutputStream(f));
                paths.put(id, f);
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
            File f = paths.remove(id);
            Long n = sizes.remove(id);
            if (o == null || f == null) return "";
            try { o.close(); } catch (Exception e) { return ""; }
            if (n == null || n == 0) { f.delete(); return ""; }
            got++;
            runOnUiThread(new Runnable() { public void run() { updateInfo(); } });
            toast(t("Сохранено: ", "Saved: ", "נשמר: ") + dir.getName() + "/" + f.getName());
            return Uri.fromFile(f).toString();
        }

        @JavascriptInterface
        public void open(final String uri, final String mime) {
            runOnUiThread(new Runnable() { public void run() {
                Uri u = Uri.parse(uri);
                if (!"file".equals(u.getScheme()) || u.getPath() == null) return;
                File f = new File(u.getPath());
                if (f.getName().toLowerCase().endsWith(".apk")) {
                    String r = Installer.install(SendActivity.this, f.getAbsolutePath(), null);
                    if (r.equals("perm")) {
                        toast(t("Разрешите VArt Files устанавливать приложения и нажмите ещё раз.", "Allow VArt Files to install apps, then tap again.", "אפשרו ל-VArt Files להתקין אפליקציות ולחצו שוב."));
                        try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
                    }
                    return;
                }
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(FProvider.uriFor(f), Fs.mime(f.getName()));
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivity(i); } catch (Exception e) { toast(t("Файл в папке ", "The file is in ", "הקובץ בתיקייה ") + dir.getName()); }
            }});
        }
    }
}
