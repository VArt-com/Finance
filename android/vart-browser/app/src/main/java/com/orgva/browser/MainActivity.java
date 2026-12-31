package com.orgva.browser;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.SystemClock;
import android.text.InputType;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    static final String TAG = "VArtB";
    static final String HOME = "file:///android_asset/home.html";
    static final int REQ_FILE = 7, REQ_STORAGE = 8;

    Store st;
    float dp;
    boolean tv, wide;
    final Handler ui = new Handler(Looper.getMainLooper());

    FrameLayout root, webFrame, fullHolder;
    LinearLayout mainCol, bar, shieldBtn;
    WebView web;
    TextView addr; // EditText на телефоне, кнопка-строка на ТВ
    ImageButton bBack, bFwd, bReload, bHome, bStar, bMenu;
    TextView shieldCount;
    ProgressBar progress;
    CursorView cursor;
    View customView;
    WebChromeClient.CustomViewCallback customCb;
    Chrome chrome;

    volatile String topHost = "";
    volatile boolean adsOn = true;
    volatile Set<String> allow;
    volatile boolean typedNav;
    final AtomicInteger pageBlocked = new AtomicInteger();
    final AtomicLong totalBlocked = new AtomicLong();
    boolean badgePending, cssDone, loading;
    String mobileUA, desktopUA;
    ValueCallback<Uri[]> fileCb;
    long lastBack, touchDownTime;
    boolean touchDown;
    String[] pendingDl;

    // ------------------------------------------------------------------ запуск
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        st = new Store(this);
        Intent in0 = getIntent();
        if (in0 != null && in0.hasExtra("lang")) st.putS("lang", in0.getStringExtra("lang"));
        L.init(st.s("lang", ""));
        dp = getResources().getDisplayMetrics().density;
        Intent in = getIntent();
        if (in != null && in.hasExtra("force_tv")) st.putB("tv_force", in.getBooleanExtra("force_tv", false));
        tv = detectTv();
        wide = tv || getResources().getConfiguration().smallestScreenWidthDp >= 600;
        adsOn = st.b("ads", true);
        allow = st.allowSites();
        totalBlocked.set(st.l("blocked", 0));
        if (st.l("list_ts", 0) == 0) st.putL("list_ts", System.currentTimeMillis());
        AdBlock.load(this);
        buildUi();
        setupWeb();
        if (!openFromIntent(in)) web.loadUrl(HOME);
        web.requestFocus();
        autoUpdateList();
    }

    boolean detectTv() {
        if (st.b("tv_force", false)) return true;
        UiModeManager m = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        if (m != null && m.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK) || pm.hasSystemFeature("android.software.leanback_only");
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        openFromIntent(i);
    }

    boolean openFromIntent(Intent i) {
        if (i == null) return false;
        Uri d = i.getData();
        String u = null;
        if (d != null && ("http".equals(d.getScheme()) || "https".equals(d.getScheme()))) u = d.toString();
        else if (i.hasExtra("url")) u = i.getStringExtra("url");
        else if (Intent.ACTION_SEND.equals(i.getAction())) u = i.getStringExtra(Intent.EXTRA_TEXT);
        else if (Intent.ACTION_WEB_SEARCH.equals(i.getAction())) u = i.getStringExtra("query");
        if (u == null || u.trim().isEmpty()) return false;
        navigate(u, true);
        return true;
    }

    int px(float v) { return Math.round(v * dp); }

    // ------------------------------------------------------------------ интерфейс
    void buildUi() {
        getWindow().setStatusBarColor(Ui.PAPER);
        getWindow().setNavigationBarColor(Ui.PAPER);
        if (Build.VERSION.SDK_INT >= 23)
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);

        root = new FrameLayout(this);
        root.setBackgroundColor(Ui.PAPER);
        if (L.rtl()) root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        mainCol = new LinearLayout(this);
        mainCol.setOrientation(LinearLayout.VERTICAL);
        root.addView(mainCol, new FrameLayout.LayoutParams(-1, -1));

        // верхняя панель
        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        int pad = px(tv ? 10 : 6);
        bar.setPadding(pad, pad, pad, pad);
        bar.setBackgroundColor(Ui.PAPER);
        mainCol.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        View line = new View(this);
        line.setBackgroundColor(Ui.INK);
        mainCol.addView(line, new LinearLayout.LayoutParams(-1, px(3)));

        int sz = px(tv ? 52 : 42);
        bBack = iconBtn(R.drawable.ic_back, "back", sz);
        bFwd = iconBtn(R.drawable.ic_fwd, "fwd", sz);
        bReload = iconBtn(R.drawable.ic_reload, "reload", sz);
        bHome = iconBtn(R.drawable.ic_home, "home", sz);
        bStar = iconBtn(R.drawable.ic_star, "star", sz);
        bMenu = iconBtn(R.drawable.ic_menu, "menu", sz);

        if (tv) {
            TextView a = new TextView(this);
            a.setFocusable(true);
            a.setClickable(true);
            a.setSingleLine(true);
            a.setEllipsize(TextUtils.TruncateAt.MIDDLE);
            a.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { showUrlDialog(); } });
            addr = a;
        } else {
            final EditText e = new EditText(this);
            e.setSingleLine(true);
            e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
            e.setImeOptions(EditorInfo.IME_ACTION_GO | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
            e.setSelectAllOnFocus(true);
            e.setOnEditorActionListener(new TextView.OnEditorActionListener() {
                public boolean onEditorAction(TextView v, int id, KeyEvent ev) {
                    String s = v.getText().toString();
                    hideKeyboard(v);
                    navigate(s, true);
                    return true;
                }
            });
            e.setOnFocusChangeListener(new View.OnFocusChangeListener() {
                public void onFocusChange(View v, boolean f) {
                    if (f && !isHome()) e.setText(web.getUrl());
                    if (!f) setAddr(web.getUrl());
                }
            });
            addr = e;
        }
        addr.setHint(L.t("hint"));
        addr.setHintTextColor(0xFF7A746A);
        addr.setTextColor(Ui.INK);
        addr.setTextSize(TypedValue.COMPLEX_UNIT_SP, tv ? 20 : 16);
        addr.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        addr.setPadding(px(16), 0, px(16), 0);
        addr.setBackground(Ui.field(dp, sz / 2f));

        // значок блокировки с числом
        shieldBtn = new LinearLayout(this);
        shieldBtn.setOrientation(LinearLayout.HORIZONTAL);
        shieldBtn.setGravity(Gravity.CENTER);
        shieldBtn.setFocusable(true);
        shieldBtn.setClickable(true);
        shieldBtn.setContentDescription(L.t("shield"));
        shieldBtn.setBackground(Ui.button(dp, Ui.MINT, sz / 2f));
        shieldBtn.setPadding(px(10), 0, px(12), 0);
        ImageView si = new ImageView(this);
        si.setImageResource(R.drawable.ic_shield);
        shieldBtn.addView(si, new LinearLayout.LayoutParams(px(tv ? 26 : 22), px(tv ? 26 : 22)));
        shieldCount = new TextView(this);
        shieldCount.setTextColor(Ui.INK);
        shieldCount.setTextSize(TypedValue.COMPLEX_UNIT_SP, tv ? 18 : 15);
        shieldCount.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        shieldCount.setPadding(px(5), 0, 0, 0);
        shieldCount.setText("0");
        shieldBtn.addView(shieldCount);
        shieldBtn.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { showShield(); } });
        focusPop(shieldBtn);

        addBar(bBack, sz);
        if (wide) { addBar(bFwd, sz); addBar(bReload, sz); }
        addBar(bHome, sz);
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(0, sz, 1f);
        ap.setMarginStart(px(6));
        ap.setMarginEnd(px(6));
        bar.addView(addr, ap);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-2, sz);
        sp.setMarginEnd(px(6));
        bar.addView(shieldBtn, sp);
        if (wide) addBar(bStar, sz);
        addBar(bMenu, sz);

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(Ui.RED));
        progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Ui.PAPER));
        mainCol.addView(progress, new LinearLayout.LayoutParams(-1, px(4)));

        webFrame = new FrameLayout(this);
        mainCol.addView(webFrame, new LinearLayout.LayoutParams(-1, 0, 1f));
        web = new WebView(this);
        web.setId(View.generateViewId());
        webFrame.addView(web, new FrameLayout.LayoutParams(-1, -1));

        fullHolder = new FrameLayout(this);
        fullHolder.setBackgroundColor(0xFF000000);
        fullHolder.setVisibility(View.GONE);
        root.addView(fullHolder, new FrameLayout.LayoutParams(-1, -1));

        cursor = new CursorView(this);
        cursor.setVisibility(View.GONE);
        root.addView(cursor, new FrameLayout.LayoutParams(-1, -1));

        for (View v : new View[]{bBack, bFwd, bReload, bHome, addr, shieldBtn, bStar, bMenu}) v.setNextFocusDownId(web.getId());

        bBack.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goBack(); } });
        bFwd.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (web.canGoForward()) web.goForward(); } });
        bReload.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (loading) web.stopLoading(); else web.reload(); } });
        bHome.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goHome(); } });
        bStar.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { toggleBookmark(); } });
        bMenu.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { showMenu(); } });

        web.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            public void onFocusChange(View v, boolean f) {
                updateCursor();
                if (f && isHome()) web.evaluateJavascript("window.VB&&VB.focusFirst()", null);
            }
        });
        setContentView(root);
    }

    ImageButton iconBtn(int res, String label, int sz) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(res);
        b.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        int p = px(tv ? 13 : 10);
        b.setPadding(p, p, p, p);
        b.setBackground(Ui.button(dp, Ui.PAPER2, px(12)));
        b.setContentDescription(L.t(label));
        b.setFocusable(true);
        focusPop(b);
        return b;
    }

    void focusPop(View v) {
        v.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            public void onFocusChange(View x, boolean f) {
                x.animate().scaleX(f ? 1.1f : 1f).scaleY(f ? 1.1f : 1f).rotation(f ? -3f : 0f).setDuration(120).start();
            }
        });
    }

    void addBar(View v, int sz) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(sz, sz);
        p.setMarginEnd(px(6));
        bar.addView(v, p);
    }

    void hideKeyboard(View v) {
        InputMethodManager im = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (im != null) im.hideSoftInputFromWindow(v.getWindowToken(), 0);
        web.requestFocus();
    }

    // ------------------------------------------------------------------ WebView
    void setupWeb() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(st.i("zoom", 100));
        String ua = s.getUserAgentString();
        mobileUA = ua.replace("; wv", "").replaceAll(" Version/\\d+(\\.\\d+)*", "");
        Matcher m = Pattern.compile("Chrome/([\\d.]+)").matcher(ua);
        String cv = m.find() ? m.group(1) : "130.0.0.0";
        desktopUA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + cv + " Safari/537.36";
        applyUA();
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.setWebViewClient(new Client());
        chrome = new Chrome();
        web.setWebChromeClient(chrome);
        web.setDownloadListener(new android.webkit.DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) { download(url, ua, cd, mime); }
        });
    }

    void applyUA() {
        boolean d = st.b("desktop", false);
        web.getSettings().setUserAgentString(d ? desktopUA : mobileUA);
    }

    boolean isHome() {
        String u = web == null ? null : web.getUrl();
        return u != null && u.startsWith(HOME);
    }

    static String hostOf(String url) {
        if (url == null) return "";
        try { String h = Uri.parse(url).getHost(); return h == null ? "" : h.toLowerCase(); } catch (Exception e) { return ""; }
    }

    static String base(String h) {
        if (h.startsWith("www.")) return h.substring(4);
        if (h.startsWith("m.")) return h.substring(2);
        return h;
    }

    boolean sameSite(String h) {
        String top = topHost;
        if (top.isEmpty() || h == null) return false;
        h = h.toLowerCase();
        String b = base(top);
        return h.equals(top) || h.equals(b) || h.endsWith("." + b) || b.endsWith("." + base(h));
    }

    boolean siteAllowed() { return allow.contains(base(topHost)); }

    void countBlocked() {
        pageBlocked.incrementAndGet();
        totalBlocked.incrementAndGet();
        ui.post(new Runnable() { public void run() {
            if (badgePending) return;
            badgePending = true;
            ui.postDelayed(new Runnable() { public void run() { badgePending = false; updateBadge(); } }, 250);
        }});
    }

    void updateBadge() {
        int n = pageBlocked.get();
        shieldCount.setText(!adsOn ? "OFF" : siteAllowed() ? "—" : String.valueOf(n));
        shieldBtn.setAlpha(adsOn && !siteAllowed() ? 1f : 0.6f);
        st.putL("blocked", totalBlocked.get());
        Log.i(TAG, "blocked page=" + n + " total=" + totalBlocked.get() + " host=" + topHost);
    }

    void injectCss(WebView v) {
        if (cssDone || !adsOn || siteAllowed()) return;
        String u = v.getUrl();
        if (u == null || !u.startsWith("http")) return;
        cssDone = true;
        v.evaluateJavascript(AdBlock.CSS_JS, null);
    }

    /** Решает, пускать ли переход. true = не пускать (обработали сами). */
    boolean route(Uri uri, boolean gesture, boolean mainFrame, boolean redirect) {
        String sc = uri.getScheme();
        if (sc == null) return false;
        sc = sc.toLowerCase();
        if (sc.equals("vartb")) {
            if (isHome()) homeCmd(uri);
            return true;
        }
        if (sc.equals("http") || sc.equals("https")) {
            String h = uri.getHost();
            if (mainFrame && adsOn && !gesture && !redirect && !typedNav && !siteAllowed()
                    && AdBlock.blocked(h) && !sameSite(h)) {
                Log.i(TAG, "blocked navigation " + h);
                countBlocked();
                return true;
            }
            if (mainFrame) { topHost = h == null ? "" : h.toLowerCase(); }
            return false;
        }
        if (sc.equals("about") || sc.equals("data") || sc.equals("blob") || sc.equals("javascript")) return false;
        if (sc.equals("file") || sc.equals("content")) return true;
        if (sc.equals("intent")) {
            try {
                Intent it = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                String fb = it.getStringExtra("browser_fallback_url");
                if (gesture) {
                    it.addCategory(Intent.CATEGORY_BROWSABLE);
                    it.setComponent(null);
                    it.setSelector(null);
                    try { startActivity(it); return true; } catch (ActivityNotFoundException ignored) { }
                }
                if (fb != null && (fb.startsWith("https://") || fb.startsWith("http://"))) web.loadUrl(fb);
            } catch (Exception ignored) { }
            return true;
        }
        if (gesture) {
            try {
                Intent it = new Intent(Intent.ACTION_VIEW, uri);
                it.addCategory(Intent.CATEGORY_BROWSABLE);
                startActivity(it);
            } catch (Exception e) { toast(L.t("no_app")); }
        }
        return true;
    }

    class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            boolean redirect = Build.VERSION.SDK_INT >= 24 && r.isRedirect();
            return route(r.getUrl(), r.hasGesture(), r.isForMainFrame(), redirect);
        }

        @SuppressWarnings("deprecation")
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            return route(Uri.parse(url), true, true, true);
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if (!adsOn || r.isForMainFrame()) return null;
            Uri u = r.getUrl();
            String sc = u.getScheme();
            if (!"http".equals(sc) && !"https".equals(sc)) return null;
            String h = u.getHost();
            if (h == null || siteAllowed() || sameSite(h) || !AdBlock.blocked(h)) return null;
            countBlocked();
            return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onPageStarted(WebView v, String url, Bitmap fav) {
            loading = true;
            if (url != null && url.startsWith("http")) topHost = hostOf(url);
            else if (url != null && url.startsWith(HOME)) topHost = "";
            pageBlocked.set(0);
            cssDone = false;
            updateBadge();
            setAddr(url);
            updateNav();
            progress.setVisibility(View.VISIBLE);
            updateCursor();
        }

        @Override public void onPageCommitVisible(WebView v, String url) { injectCss(v); }

        @Override public void onPageFinished(WebView v, String url) {
            loading = false;
            typedNav = false;
            injectCss(v);
            progress.setVisibility(View.GONE);
            updateNav();
            setAddr(url);
            if (url != null && url.startsWith(HOME)) sendHomeData();
            else st.addHistory(v.getTitle(), url);
            updateCursor();
        }

        @Override public void doUpdateVisitedHistory(WebView v, String url, boolean reload) {
            if (url != null && url.startsWith("http")) topHost = hostOf(url);
            setAddr(url);
            updateNav();
        }
    }

    class Chrome extends WebChromeClient {
        @Override public void onProgressChanged(WebView v, int p) {
            progress.setProgress(p);
            if (p >= 40) injectCss(v);
        }

        @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean gesture, Message msg) {
            if (!gesture) {
                countBlocked();
                toast(L.t("popup"));
                return false;
            }
            final WebView tmp = new WebView(MainActivity.this);
            tmp.setWebViewClient(new WebViewClient() {
                boolean done;
                void go(final String u) {
                    if (done || u == null || u.equals("about:blank")) return;
                    done = true;
                    ui.post(new Runnable() { public void run() {
                        tmp.stopLoading();
                        tmp.destroy();
                        String h = hostOf(u);
                        if (adsOn && !siteAllowed() && AdBlock.blocked(h) && !sameSite(h)) {
                            countBlocked();
                            toast(L.t("popup"));
                        } else {
                            Uri uri = Uri.parse(u);
                            if (!route(uri, true, true, false)) web.loadUrl(u);
                        }
                    }});
                }
                @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { go(r.getUrl().toString()); return true; }
                @SuppressWarnings("deprecation")
                @Override public boolean shouldOverrideUrlLoading(WebView w, String u) { go(u); return true; }
                @Override public void onPageStarted(WebView w, String u, Bitmap f) { go(u); }
            });
            ((WebView.WebViewTransport) msg.obj).setWebView(tmp);
            msg.sendToTarget();
            return true;
        }

        @Override public void onShowCustomView(View v, CustomViewCallback cb) {
            if (customView != null) { cb.onCustomViewHidden(); return; }
            customView = v;
            customCb = cb;
            fullHolder.addView(v, new FrameLayout.LayoutParams(-1, -1));
            fullHolder.setVisibility(View.VISIBLE);
            mainCol.setVisibility(View.INVISIBLE);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
            updateCursor();
        }

        @Override public void onHideCustomView() {
            if (customView == null) return;
            fullHolder.removeView(customView);
            fullHolder.setVisibility(View.GONE);
            mainCol.setVisibility(View.VISIBLE);
            customView = null;
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            getWindow().getDecorView().setSystemUiVisibility(Build.VERSION.SDK_INT >= 23 ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0);
            if (customCb != null) customCb.onCustomViewHidden();
            customCb = null;
            web.requestFocus();
            updateCursor();
        }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = cb;
            try {
                startActivityForResult(p.createIntent(), REQ_FILE);
            } catch (Exception e) {
                fileCb = null;
                toast(L.t("no_app"));
                return false;
            }
            return true;
        }

        @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }

        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            cb.invoke(origin, false, false);
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    // ------------------------------------------------------------------ навигация
    String toUrl(String in) {
        if (in == null) return null;
        String s = in.trim();
        if (s.isEmpty()) return null;
        if (s.matches("(?i)^[a-z][a-z0-9+.-]*://.*") || s.startsWith("about:")) return s;
        if (!s.contains(" ") && (s.matches("(?i)^[^/]+\\.[a-z]{2,}(:\\d+)?(/.*)?$") || s.startsWith("localhost")))
            return "https://" + s;
        return searchUrl(s);
    }

    String searchUrl(String q) {
        String e;
        try { e = URLEncoder.encode(q, "UTF-8"); } catch (Exception x) { e = q; }
        String eng = st.s("engine", "google");
        if ("ddg".equals(eng)) return "https://duckduckgo.com/?q=" + e;
        if ("yandex".equals(eng)) return "https://yandex.ru/search/?text=" + e;
        if ("bing".equals(eng)) return "https://www.bing.com/search?q=" + e;
        return "https://www.google.com/search?q=" + e;
    }

    void navigate(String input, boolean typed) {
        String u = toUrl(input);
        if (u == null) return;
        typedNav = typed;
        if (u.startsWith("http")) topHost = hostOf(u);
        web.loadUrl(u);
        web.requestFocus();
    }

    void goHome() { web.loadUrl(HOME); web.requestFocus(); }

    void goBack() {
        if (web.canGoBack()) web.goBack();
        else if (!isHome()) goHome();
    }

    void setAddr(String url) {
        if (addr == null) return;
        if (!tv && addr.hasFocus()) return;
        if (url == null || url.startsWith(HOME) || url.startsWith("about:")) addr.setText("");
        else addr.setText(url);
    }

    void updateNav() {
        bBack.setAlpha(web.canGoBack() || !isHome() ? 1f : 0.45f);
        bFwd.setAlpha(web.canGoForward() ? 1f : 0.45f);
        bReload.setImageResource(loading ? R.drawable.ic_stop : R.drawable.ic_reload);
        bReload.setContentDescription(L.t(loading ? "stop" : "reload"));
        String u = web.getUrl();
        bStar.setImageResource(u != null && st.isBookmarked(u) ? R.drawable.ic_star_on : R.drawable.ic_star);
    }

    void toggleBookmark() {
        String u = web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        if (st.isBookmarked(u)) { st.removeBookmark(u); toast(L.t("bm_removed")); }
        else { st.addBookmark(web.getTitle(), u); toast(L.t("bm_added")); }
        updateNav();
    }

    // ------------------------------------------------------------------ главная страница
    void sendHomeData() {
        try {
            JSONObject o = new JSONObject();
            o.put("lang", L.lang);
            o.put("tv", tv);
            o.put("bm", st.bookmarks());
            JSONArray h = st.history(), h8 = new JSONArray();
            for (int i = 0; i < h.length() && i < 8; i++) h8.put(h.get(i));
            o.put("hist", h8);
            o.put("blocked", totalBlocked.get());
            o.put("list", AdBlock.size());
            o.put("ads", adsOn);
            web.evaluateJavascript("window.VB&&VB.init(" + o.toString() + ");" + (tv && web.hasFocus() ? "VB.focusFirst()" : ""), null);
        } catch (Exception e) { Log.w(TAG, "home data", e); }
    }

    void homeCmd(Uri u) {
        String c = u.getHost();
        if (c == null) return;
        switch (c) {
            case "go": navigate(u.getQueryParameter("u"), true); break;
            case "q": navigate(u.getQueryParameter("s"), true); break;
            case "del": st.removeBookmark(u.getQueryParameter("u")); sendHomeData(); break;
            case "add": showAddSite(); break;
            case "toolbar": focusToolbar(); break;
            case "menu": showMenu(); break;
            case "url": if (tv) showUrlDialog(); else { addr.requestFocus(); showKeyboard(addr); } break;
            case "clearhist": st.clearHistory(); sendHomeData(); break;
        }
    }

    void showKeyboard(View v) {
        InputMethodManager im = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (im != null) im.showSoftInput(v, InputMethodManager.SHOW_IMPLICIT);
    }

    void focusToolbar() {
        cursor.setVisibility(View.GONE);
        bBack.requestFocus();
    }

    // ------------------------------------------------------------------ пульт и курсор
    boolean cursorOn() { return st.b("cursor", tv); }

    View cursorTarget() { return customView != null ? fullHolder : web; }

    void updateCursor() {
        boolean show = cursorOn() && (customView != null || (web.hasFocus() && !isHome()));
        cursor.setVisibility(show ? View.VISIBLE : View.GONE);
        if (show) ensureCursor();
    }

    int[] offset() {
        int[] a = new int[2], b = new int[2];
        cursorTarget().getLocationInWindow(a);
        root.getLocationInWindow(b);
        return new int[]{a[0] - b[0], a[1] - b[1]};
    }

    void ensureCursor() {
        View t = cursorTarget();
        int[] o = offset();
        if (cursor.x < 0 || cursor.y < o[1] || cursor.y > o[1] + t.getHeight()) {
            cursor.x = o[0] + t.getWidth() / 2f;
            cursor.y = o[1] + t.getHeight() / 2f;
        }
        cursor.invalidate();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (k == KeyEvent.KEYCODE_MENU) {
            if (!down && e.getRepeatCount() == 0) showMenu();
            return true;
        }
        if (k == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || k == KeyEvent.KEYCODE_MEDIA_PLAY || k == KeyEvent.KEYCODE_MEDIA_PAUSE) {
            if (down) {
                String js = k == KeyEvent.KEYCODE_MEDIA_PLAY ? "v.play()" : k == KeyEvent.KEYCODE_MEDIA_PAUSE ? "v.pause()" : "(v.paused?v.play():v.pause())";
                web.evaluateJavascript("(function(){var v=document.querySelector('video');if(v)" + js + "})()", null);
            }
            return true;
        }
        boolean cursorCtx = cursorOn() && (customView != null || (web.hasFocus() && !isHome()));
        if (cursorCtx && cursorKey(e)) return true;
        if (down && web.hasFocus() && !isHome()) {
            if (k == KeyEvent.KEYCODE_PAGE_DOWN || k == KeyEvent.KEYCODE_CHANNEL_DOWN) { web.pageDown(false); return true; }
            if (k == KeyEvent.KEYCODE_PAGE_UP || k == KeyEvent.KEYCODE_CHANNEL_UP) { web.pageUp(false); return true; }
        }
        return super.dispatchKeyEvent(e);
    }

    boolean cursorKey(KeyEvent e) {
        int k = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        int dx = 0, dy = 0;
        switch (k) {
            case KeyEvent.KEYCODE_DPAD_UP: dy = -1; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: dy = 1; break;
            case KeyEvent.KEYCODE_DPAD_LEFT: dx = -1; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: dx = 1; break;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
                if (down) { if (e.getRepeatCount() == 0) touch(MotionEvent.ACTION_DOWN); }
                else touch(MotionEvent.ACTION_UP);
                return true;
            default: return false;
        }
        if (!down) return true;
        cursor.setVisibility(View.VISIBLE);
        ensureCursor();
        View t = cursorTarget();
        int[] o = offset();
        float step = dp * (9 + Math.min(e.getRepeatCount(), 25) * 2.4f);
        float m = dp * 12, left = o[0] + m, top = o[1] + m, right = o[0] + t.getWidth() - m, bottom = o[1] + t.getHeight() - m;
        float nx = cursor.x + dx * step, ny = cursor.y + dy * step;
        int sc = Math.round(step * 2.5f);
        boolean full = customView != null;
        if (dy < 0 && ny < top) {
            if (!full && web.canScrollVertically(-1)) scrollWeb(0, -sc);
            else if (!full && cursor.y <= top + 1) { focusToolbar(); return true; }
            ny = top;
        }
        if (dy > 0 && ny > bottom) { if (!full) scrollWeb(0, sc); ny = bottom; }
        if (dx < 0 && nx < left) { if (!full) scrollWeb(-sc, 0); nx = left; }
        if (dx > 0 && nx > right) { if (!full) scrollWeb(sc, 0); nx = right; }
        cursor.x = nx;
        cursor.y = ny;
        cursor.invalidate();
        if (touchDown) touch(MotionEvent.ACTION_MOVE);
        return true;
    }

    void scrollWeb(int dxPx, int dyPx) {
        float s = web.getScale();
        if (s <= 0) s = dp;
        int[] o = offset();
        float x = (cursor.x - o[0]) / s, y = (cursor.y - o[1]) / s;
        int dx = Math.round(dxPx / s), dy = Math.round(dyPx / s);
        web.evaluateJavascript("(function(x,y,dx,dy){var e=document.elementFromPoint(x,y);"
                + "while(e&&e!==document.body&&e!==document.documentElement){var s=getComputedStyle(e);"
                + "if((dy&&e.scrollHeight>e.clientHeight+2&&/(auto|scroll)/.test(s.overflowY))||(dx&&e.scrollWidth>e.clientWidth+2&&/(auto|scroll)/.test(s.overflowX)))"
                + "{var b=e.scrollTop,c=e.scrollLeft;e.scrollBy(dx,dy);if(e.scrollTop!==b||e.scrollLeft!==c)return;}e=e.parentElement}"
                + "window.scrollBy(dx,dy)})(" + x + "," + y + "," + dx + "," + dy + ")", null);
    }

    void touch(int action) {
        View t = cursorTarget();
        View target = customView != null ? customView : web;
        if (action == MotionEvent.ACTION_DOWN) {
            ensureCursor();
            touchDownTime = SystemClock.uptimeMillis();
            touchDown = true;
            cursor.pressed = true;
        }
        if (!touchDown) return;
        int[] o = offset();
        MotionEvent ev = MotionEvent.obtain(touchDownTime, SystemClock.uptimeMillis(), action, cursor.x - o[0], cursor.y - o[1], 0);
        ev.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        target.dispatchTouchEvent(ev);
        ev.recycle();
        if (action == MotionEvent.ACTION_UP) { touchDown = false; cursor.pressed = false; }
        cursor.invalidate();
    }

    @Override public void onBackPressed() {
        if (customView != null) { chrome.onHideCustomView(); return; }
        View f = getCurrentFocus();
        if (tv && f != null && f != web && f.getParent() == bar) { web.requestFocus(); return; }
        if (web.canGoBack()) { web.goBack(); return; }
        if (!isHome()) { goHome(); return; }
        long now = SystemClock.uptimeMillis();
        if (now - lastBack < 2500) { finish(); return; }
        lastBack = now;
        toast(L.t("exit"));
    }

    // ------------------------------------------------------------------ диалоги
    AlertDialog.Builder dlg() {
        return new AlertDialog.Builder(this, android.R.style.Theme_Material_Light_Dialog_Alert);
    }

    void showMenu() {
        final ArrayList<String> labels = new ArrayList<>();
        final ArrayList<Runnable> acts = new ArrayList<>();
        final String u = web.getUrl();
        final boolean page = u != null && u.startsWith("http");
        if (!wide) {
            if (web.canGoForward()) { labels.add("→ " + L.t("fwd")); acts.add(new Runnable() { public void run() { web.goForward(); } }); }
            labels.add("⟳ " + L.t("reload")); acts.add(new Runnable() { public void run() { web.reload(); } });
        }
        if (page) {
            labels.add((st.isBookmarked(u) ? "☆ " + L.t("del_bm") : "★ " + L.t("add_bm")));
            acts.add(new Runnable() { public void run() { toggleBookmark(); } });
        }
        labels.add("★ " + L.t("bookmarks")); acts.add(new Runnable() { public void run() { showBookmarks(); } });
        labels.add("🕘 " + L.t("history")); acts.add(new Runnable() { public void run() { showHistory(); } });
        if (page && !tv) {
            labels.add("↗ " + L.t("share"));
            acts.add(new Runnable() { public void run() {
                Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, u);
                try { startActivity(Intent.createChooser(s, L.t("share"))); } catch (Exception ignored) { }
            }});
        }
        if (page) {
            labels.add("🔍 " + L.t("find"));
            acts.add(new Runnable() { public void run() { showFind(); } });
        }
        labels.add("🖥 " + L.t(st.b("desktop", false) ? "desktop_on" : "desktop_off"));
        acts.add(new Runnable() { public void run() { st.putB("desktop", !st.b("desktop", false)); applyUA(); web.reload(); } });
        if (page) {
            final String b = base(topHost);
            labels.add("🛡 " + L.t(allow.contains(b) ? "site_block" : "site_allow"));
            acts.add(new Runnable() { public void run() { toggleSite(b); } });
        }
        labels.add("🛡 " + L.t(adsOn ? "ads_on" : "ads_off"));
        acts.add(new Runnable() { public void run() { adsOn = !adsOn; st.putB("ads", adsOn); updateBadge(); web.reload(); } });
        labels.add("🎮 " + L.t(cursorOn() ? "cursor_on" : "cursor_off"));
        acts.add(new Runnable() { public void run() { st.putB("cursor", !cursorOn()); updateCursor(); } });
        labels.add("🔎 " + L.t("engine")); acts.add(new Runnable() { public void run() { showEngines(); } });
        labels.add("Aa " + L.t("text_size") + ": " + st.i("zoom", 100) + "%"); acts.add(new Runnable() { public void run() { showZoom(); } });
        labels.add("🌐 " + L.t("language")); acts.add(new Runnable() { public void run() { showLang(); } });
        labels.add("⬇ " + L.t("update_list")); acts.add(new Runnable() { public void run() { updateListNow(); } });
        labels.add("🧹 " + L.t("clear_data")); acts.add(new Runnable() { public void run() { clearData(); } });
        labels.add("ⓘ " + L.t("about")); acts.add(new Runnable() { public void run() { dlg().setTitle("VArt Browser").setMessage(L.t("about_text")).setPositiveButton(L.t("ok"), null).show(); } });
        dlg().setTitle(L.t("menu")).setItems(labels.toArray(new String[0]), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int which) { acts.get(which).run(); }
        }).show();
    }

    void toggleSite(String b) {
        st.setAllowed(b, !allow.contains(b));
        allow = st.allowSites();
        updateBadge();
        web.reload();
    }

    void showShield() {
        final String u = web.getUrl();
        final boolean page = u != null && u.startsWith("http");
        String msg = L.f("blocked_page", pageBlocked.get()) + "\n" + L.f("blocked_total", totalBlocked.get()) + "\n" + L.f("list_size", AdBlock.size());
        AlertDialog.Builder d = dlg().setTitle(L.t(adsOn ? "ads_on" : "ads_off")).setMessage(msg)
                .setNegativeButton(L.t("close"), null);
        if (page && adsOn) {
            final String b = base(topHost);
            d.setPositiveButton(L.t(allow.contains(b) ? "site_block" : "site_allow"), new DialogInterface.OnClickListener() {
                public void onClick(DialogInterface x, int w) { toggleSite(b); }
            });
        }
        d.setNeutralButton(L.t(adsOn ? "ads_off" : "ads_on").replaceFirst(":.*", "") + (adsOn ? " ✕" : " ✓"), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface x, int w) { adsOn = !adsOn; st.putB("ads", adsOn); updateBadge(); web.reload(); }
        });
        d.show();
    }

    void showList(String title, final JSONArray a, final boolean withClear) {
        final ArrayList<String> items = new ArrayList<>();
        final ArrayList<String> urls = new ArrayList<>();
        if (withClear && a.length() > 0) { items.add("🧹 " + L.t("clear_history")); urls.add(null); }
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            String t = o.optString("t"), u = o.optString("u");
            items.add((t.isEmpty() ? Store.hostOf(u) : t) + "\n" + Store.hostOf(u));
            urls.add(u);
        }
        AlertDialog.Builder d = dlg().setTitle(title).setNegativeButton(L.t("close"), null);
        if (items.isEmpty()) d.setMessage(L.t("empty"));
        else d.setItems(items.toArray(new String[0]), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface x, int w) {
                String u = urls.get(w);
                if (u == null) { st.clearHistory(); if (isHome()) sendHomeData(); }
                else navigate(u, true);
            }
        });
        d.show();
    }

    void showBookmarks() { showList(L.t("bookmarks"), st.bookmarks(), false); }

    void showHistory() { showList(L.t("history"), st.history(), true); }

    void showEngines() {
        final String[] ids = {"google", "ddg", "yandex", "bing"};
        String[] names = {"Google", "DuckDuckGo", "Яндекс / Yandex", "Bing"};
        int cur = 0;
        for (int i = 0; i < ids.length; i++) if (ids[i].equals(st.s("engine", "google"))) cur = i;
        dlg().setTitle(L.t("engine")).setSingleChoiceItems(names, cur, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) { st.putS("engine", ids[w]); d.dismiss(); }
        }).show();
    }

    void showZoom() {
        final int[] z = {80, 90, 100, 115, 130, 150, 175, 200};
        String[] n = new String[z.length];
        int cur = 2;
        for (int i = 0; i < z.length; i++) { n[i] = z[i] + "%"; if (z[i] == st.i("zoom", 100)) cur = i; }
        dlg().setTitle(L.t("text_size")).setSingleChoiceItems(n, cur, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) { st.putI("zoom", z[w]); web.getSettings().setTextZoom(z[w]); d.dismiss(); }
        }).show();
    }

    void showLang() {
        final String[] ids = {"ru", "en", "he"};
        String[] names = {"Русский", "English", "עברית"};
        int cur = L.idx();
        dlg().setTitle(L.t("language")).setSingleChoiceItems(names, cur, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) {
                d.dismiss();
                if (ids[w].equals(L.lang)) return;
                st.putS("lang", ids[w]);
                recreate();
            }
        }).show();
    }

    void showUrlDialog() {
        final EditText e = new EditText(this);
        e.setSingleLine(true);
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        e.setImeOptions(EditorInfo.IME_ACTION_GO);
        e.setHint(L.t("hint"));
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        String u = web.getUrl();
        if (u != null && u.startsWith("http")) e.setText(u);
        e.setSelectAllOnFocus(true);
        FrameLayout box = new FrameLayout(this);
        box.setPadding(px(24), px(8), px(24), 0);
        box.addView(e);
        final AlertDialog d = dlg().setTitle(L.t("hint")).setView(box)
                .setPositiveButton("→", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface x, int w) { navigate(e.getText().toString(), true); }
                }).setNegativeButton(L.t("cancel"), null).create();
        e.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            public boolean onEditorAction(TextView v, int id, KeyEvent ev) {
                d.dismiss();
                navigate(e.getText().toString(), true);
                return true;
            }
        });
        d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        d.show();
        e.requestFocus();
    }

    void showAddSite() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(px(24), px(8), px(24), 0);
        final EditText url = new EditText(this);
        url.setSingleLine(true);
        url.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        url.setHint(L.t("site_url"));
        final EditText name = new EditText(this);
        name.setSingleLine(true);
        name.setHint(L.t("site_name"));
        col.addView(url);
        col.addView(name);
        AlertDialog d = dlg().setTitle(L.t("add_site")).setView(col)
                .setPositiveButton(L.t("ok"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface x, int w) {
                        String u = toUrl(url.getText().toString());
                        if (u == null || !u.startsWith("http")) return;
                        String n = name.getText().toString().trim();
                        st.addBookmark(n.isEmpty() ? Store.hostOf(u) : n, u);
                        if (isHome()) sendHomeData();
                    }
                }).setNegativeButton(L.t("cancel"), null).create();
        d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        d.show();
        url.requestFocus();
    }

    void showFind() {
        final EditText e = new EditText(this);
        e.setSingleLine(true);
        FrameLayout box = new FrameLayout(this);
        box.setPadding(px(24), px(8), px(24), 0);
        box.addView(e);
        AlertDialog d = dlg().setTitle(L.t("find")).setView(box)
                .setPositiveButton("↓", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface x, int w) {
                        String q = e.getText().toString();
                        if (!q.isEmpty()) web.findAllAsync(q);
                    }
                }).setNegativeButton(L.t("close"), new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface x, int w) { web.clearMatches(); }
                }).create();
        d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        d.show();
        e.requestFocus();
    }

    void clearData() {
        CookieManager.getInstance().removeAllCookies(null);
        CookieManager.getInstance().flush();
        WebStorage.getInstance().deleteAllData();
        web.clearCache(true);
        web.clearFormData();
        toast(L.t("cleared"));
    }

    // ------------------------------------------------------------------ список блокировки
    void autoUpdateList() {
        long week = 7L * 24 * 3600 * 1000;
        if (System.currentTimeMillis() - st.l("list_ts", 0) < week) return;
        new Thread(new Runnable() { public void run() {
            int n = AdBlock.update(MainActivity.this);
            if (n > 0) st.putL("list_ts", System.currentTimeMillis());
        }}, "list-update").start();
    }

    void updateListNow() {
        toast(L.t("list_updating"));
        new Thread(new Runnable() { public void run() {
            final int n = AdBlock.update(MainActivity.this);
            if (n > 0) st.putL("list_ts", System.currentTimeMillis());
            ui.post(new Runnable() { public void run() {
                toast(n > 0 ? L.f("list_ok", n) : L.t("list_fail"));
                if (isHome()) sendHomeData();
            }});
        }}, "list-update").start();
    }

    // ------------------------------------------------------------------ скачивание файлов
    void download(String url, String ua, String cd, String mime) {
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) { toast(L.t("download_fail")); return; }
        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT < 29
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingDl = new String[]{url, ua, cd, mime};
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE);
            return;
        }
        try {
            String name = URLUtil.guessFileName(url, cd, mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            String c = CookieManager.getInstance().getCookie(url);
            if (c != null) r.addRequestHeader("Cookie", c);
            if (ua != null) r.addRequestHeader("User-Agent", ua);
            if (mime != null) r.setMimeType(mime);
            r.setTitle(name);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            dm.enqueue(r);
            toast(L.f("download", name));
        } catch (Exception e) {
            toast(L.t("download_fail"));
        }
    }

    @Override public void onRequestPermissionsResult(int req, String[] p, int[] res) {
        if (req == REQ_STORAGE && pendingDl != null) {
            String[] d = pendingDl;
            pendingDl = null;
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) download(d[0], d[1], d[2], d[3]);
            else toast(L.t("download_fail"));
        }
    }

    // ------------------------------------------------------------------ прочее
    void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    @Override protected void onPause() {
        super.onPause();
        web.onPause();
        st.putL("blocked", totalBlocked.get());
        CookieManager.getInstance().flush();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }
}
