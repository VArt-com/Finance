package com.orgva.browser;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.PictureInPictureParams;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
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
import android.speech.RecognizerIntent;
import android.text.InputType;
import android.text.TextUtils;
import android.util.Log;
import android.util.Rational;
import android.util.TypedValue;
import android.view.ContextMenu;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MenuItem;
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
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.ProfileStore;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    static final String TAG = "VArtB";
    static final String HOME = "file:///android_asset/home.html";
    static final String INCOG_PROFILE = "vart_incognito";
    static final int REQ_FILE = 7, REQ_STORAGE = 8, REQ_VOICE = 9, MAX_TABS = 12;

    /** Одна вкладка: своё окно сайта и свои счётчики. */
    final class Tab {
        WebView web;
        final boolean incog;
        volatile String topHost = "";
        volatile boolean typedNav;
        final AtomicInteger blocked = new AtomicInteger();
        boolean cssDone, nightDone, loading, reader;
        Bitmap icon;
        String pendingUrl;
        final Set<String> visited = Collections.synchronizedSet(new HashSet<String>());
        Tab(boolean incog) { this.incog = incog; }
        String title() {
            String u = web.getUrl();
            if (u == null && pendingUrl != null) u = pendingUrl;
            if (u == null || u.startsWith(HOME)) return L.t("home");
            String t = web.getTitle();
            return t == null || t.isEmpty() || t.startsWith("http") ? Store.hostOf(u) : t;
        }
    }

    Store st;
    float dp;
    boolean tv, wide, profiles;
    final Handler ui = new Handler(Looper.getMainLooper());

    FrameLayout root, webFrame, fullHolder;
    LinearLayout mainCol, bar, shieldBtn;
    final ArrayList<Tab> tabs = new ArrayList<>();
    Tab cur;
    WebView web; // окно текущей вкладки
    TextView addr, tabCount;
    ImageButton bBack, bFwd, bReload, bHome, bStar, bMenu;
    TextView shieldCount;
    ProgressBar progress;
    CursorView cursor;
    View customView;
    WebChromeClient.CustomViewCallback customCb;
    Chrome customChrome;

    volatile boolean adsOn = true;
    volatile Set<String> allow;
    final AtomicLong totalBlocked = new AtomicLong();
    boolean badgePending, night;
    float speed = 1f;
    String mobileUA, desktopUA;
    ValueCallback<Uri[]> fileCb;
    long lastBack, touchDownTime;
    boolean touchDown;
    String[] pendingDl;
    Extra ex;

    boolean kids() { return ex != null && ex.kidsOn(); }

    // ------------------------------------------------------------------ запуск
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        st = new Store(this);
        ex = new Extra(this);
        Intent in = getIntent();
        if (in != null && in.hasExtra("lang")) st.putS("lang", in.getStringExtra("lang"));
        if (in != null && in.hasExtra("force_tv")) st.putB("tv_force", in.getBooleanExtra("force_tv", false));
        L.init(st.s("lang", ""));
        dp = getResources().getDisplayMetrics().density;
        tv = detectTv();
        wide = tv || getResources().getConfiguration().smallestScreenWidthDp >= 600;
        adsOn = st.b("ads", true);
        night = st.b("night", false);
        allow = st.allowSites();
        totalBlocked.set(st.l("blocked", 0));
        if (st.l("list_ts", 0) == 0) st.putL("list_ts", System.currentTimeMillis());
        try { profiles = WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE); } catch (Throwable t) { profiles = false; }
        if (profiles) { try { ProfileStore.getInstance().deleteProfile(INCOG_PROFILE); } catch (Throwable ignored) { } }
        Log.i(TAG, "start tv=" + tv + " profiles=" + profiles);
        AdBlock.load(this);
        buildUi();
        restoreTabs();
        openFromIntent(in);
        web.requestFocus();
        autoUpdateList();
        ex.registerDownloads();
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
        String cmd = i.getStringExtra("cmd");
        if (cmd != null) { runCmd(cmd); testCmd(cmd, i); return true; }
        Uri d = i.getData();
        String u = null;
        if (d != null && ("http".equals(d.getScheme()) || "https".equals(d.getScheme()))) u = d.toString();
        else if (i.hasExtra("url")) u = i.getStringExtra("url");
        else if (Intent.ACTION_SEND.equals(i.getAction())) u = i.getStringExtra(Intent.EXTRA_TEXT);
        else if (Intent.ACTION_WEB_SEARCH.equals(i.getAction())) u = i.getStringExtra("query");
        if (u == null || u.trim().isEmpty()) return false;
        if (isHome() && !cur.incog) navigate(u, true);
        else openInNewTab(toUrl(u), false);
        return true;
    }

    /** Команды для автопроверки новых функций (adb shell am start ... --es cmd ...). */
    void testCmd(String c, Intent i) {
        switch (c) {
            case "pin": ex.pinShortcut(web.getUrl(), "VArt test", cur.icon); break;
            case "tvcode": ex.showTvCode(); break;
            case "listen": st.putS("tv_code", i.getStringExtra("code")); st.putB("tv_listen", true); ex.startListening(); break;
            case "tvsend": ex.sendToTv(i.getStringExtra("code"), i.getStringExtra("url")); break;
            case "sleep": ex.setSleep(i.getIntExtra("ms", 5000)); break;
            case "kids_on": ex.enableKids(i.getStringExtra("sites"), "1234"); break;
            case "kids_off": st.putB("kids", false); break;
            case "voice": Log.i(TAG, "voice result " + c + " -> " + ex.voiceCommand(i.getStringExtra("text"))); break;
        }
    }

    /** Команды для автопроверки (adb shell am start ... --es cmd ...). */
    void runCmd(String c) {
        switch (c) {
            case "tabs": showTabs(); break;
            case "incog": newTab(HOME, true); break;
            case "reader": toggleReader(); break;
            case "night": toggleNight(); break;
            case "qr": showQr(); break;
            case "menu": showMenu(); break;
            case "translate": translatePage(); break;
            case "speed": showSpeed(); break;
        }
    }

    void exitFullscreen() { if (customView != null && customChrome != null) customChrome.onHideCustomView(); }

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
        addr.setHintTextColor(0xFF7A746A);
        addr.setTextColor(Ui.INK);
        addr.setTextSize(TypedValue.COMPLEX_UNIT_SP, tv ? 20 : 16);
        addr.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        addr.setPadding(px(16), 0, px(16), 0);
        addr.setBackground(Ui.field(dp, sz / 2f));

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

        tabCount = new TextView(this);
        tabCount.setFocusable(true);
        tabCount.setClickable(true);
        tabCount.setGravity(Gravity.CENTER);
        tabCount.setTextColor(Ui.INK);
        tabCount.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        tabCount.setTextSize(TypedValue.COMPLEX_UNIT_SP, tv ? 19 : 16);
        tabCount.setBackground(Ui.button(dp, Ui.YELLOW, px(10)));
        tabCount.setContentDescription(L.t("tabs"));
        tabCount.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { showTabs(); } });
        focusPop(tabCount);

        addBar(bBack, sz);
        if (wide) { addBar(bFwd, sz); addBar(bReload, sz); addBar(bHome, sz); }
        LinearLayout.LayoutParams ap = new LinearLayout.LayoutParams(0, sz, 1f);
        ap.setMarginStart(px(wide ? 6 : 2));
        ap.setMarginEnd(px(6));
        bar.addView(addr, ap);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-2, sz);
        sp.setMarginEnd(px(6));
        bar.addView(shieldBtn, sp);
        if (wide) addBar(bStar, sz);
        addBar(tabCount, sz);
        addBar(bMenu, sz);

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(Ui.RED));
        progress.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Ui.PAPER));
        mainCol.addView(progress, new LinearLayout.LayoutParams(-1, px(4)));

        webFrame = new FrameLayout(this);
        mainCol.addView(webFrame, new LinearLayout.LayoutParams(-1, 0, 1f));

        fullHolder = new FrameLayout(this);
        fullHolder.setBackgroundColor(0xFF000000);
        fullHolder.setVisibility(View.GONE);
        root.addView(fullHolder, new FrameLayout.LayoutParams(-1, -1));

        cursor = new CursorView(this);
        cursor.setVisibility(View.GONE);
        root.addView(cursor, new FrameLayout.LayoutParams(-1, -1));

        bBack.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goBack(); } });
        bFwd.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (web.canGoForward()) web.goForward(); } });
        bReload.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (cur.loading) web.stopLoading(); else web.reload(); } });
        bHome.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { goHome(); } });
        bStar.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { toggleBookmark(); } });
        bMenu.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { showMenu(); } });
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

    /** Вид панели: в инкогнито она тёмная. */
    void styleForTab() {
        boolean dark = cur != null && cur.incog;
        int bg = dark ? 0xFF262338 : Ui.PAPER;
        bar.setBackgroundColor(bg);
        getWindow().setStatusBarColor(bg);
        if (Build.VERSION.SDK_INT >= 23)
            getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        addr.setHint((dark ? "🕶 " : "") + L.t("hint"));
        tabCount.setText(String.valueOf(tabs.size()));
    }

    // ------------------------------------------------------------------ вкладки
    Tab createTab(boolean incog) {
        final Tab t = new Tab(incog);
        WebView w = new WebView(this);
        t.web = w;
        if (incog && profiles) {
            try {
                ProfileStore.getInstance().getOrCreateProfile(INCOG_PROFILE);
                WebViewCompat.setProfile(w, INCOG_PROFILE);
            } catch (Throwable e) { Log.w(TAG, "profile", e); }
        }
        w.setId(View.generateViewId());
        setupWeb(t);
        w.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            public void onFocusChange(View v, boolean f) {
                if (t != cur) return;
                updateCursor();
                if (f && isHome()) web.evaluateJavascript("window.VB&&VB.focusFirst()", null);
            }
        });
        registerForContextMenu(w);
        tabs.add(t);
        return t;
    }

    void switchTo(Tab t) {
        if (t == null) return;
        if (cur != null && cur != t) cur.web.onPause();
        cur = t;
        web = t.web;
        webFrame.removeAllViews();
        webFrame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.onResume();
        for (View v : new View[]{bBack, bFwd, bReload, bHome, addr, shieldBtn, bStar, tabCount, bMenu}) v.setNextFocusDownId(web.getId());
        if (t.pendingUrl != null) { String u = t.pendingUrl; t.pendingUrl = null; web.loadUrl(u); }
        styleForTab();
        setAddr(web.getUrl());
        updateNav();
        updateBadge();
        progress.setVisibility(t.loading ? View.VISIBLE : View.GONE);
        web.requestFocus();
        updateCursor();
        if (isHome()) sendHomeData();
    }

    Tab newTab(String url, boolean incog) {
        if (kids()) incog = false;
        if (tabs.size() >= MAX_TABS) { toast(L.t("tabs_max")); return null; }
        Tab t = createTab(incog);
        switchTo(t);
        web.loadUrl(url == null ? HOME : url);
        return t;
    }

    void openInNewTab(String url, boolean incog) {
        if (url == null) return;
        if (kids()) incog = false;
        if (url.startsWith("http")) {
            if (tabs.size() >= MAX_TABS) { toast(L.t("tabs_max")); return; }
            Tab t = createTab(incog);
            t.typedNav = true;
            t.topHost = hostOf(url);
            switchTo(t);
            web.loadUrl(url);
        } else newTab(url, incog);
    }

    void closeTab(Tab t) {
        int i = tabs.indexOf(t);
        if (i < 0) return;
        tabs.remove(i);
        if (t.incog) forgetIncog(t);
        unregisterForContextMenu(t.web);
        webFrame.removeView(t.web);
        t.web.stopLoading();
        t.web.destroy();
        if (tabs.isEmpty()) { cur = null; newTab(HOME, false); }
        else if (t == cur) { cur = null; switchTo(tabs.get(Math.max(0, i - 1))); }
        else styleForTab();
        cleanIncogProfile();
    }

    /** Удаляет cookies сайтов из вкладки инкогнито, если отдельного профиля нет. */
    void forgetIncog(Tab t) {
        if (profiles) return;
        CookieManager cm = CookieManager.getInstance();
        for (String u : new ArrayList<>(t.visited)) {
            String c = cm.getCookie(u);
            if (c == null) continue;
            String host = hostOf(u);
            for (String part : c.split(";")) {
                String name = part.split("=", 2)[0].trim();
                if (name.isEmpty()) continue;
                String exp = name + "=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/";
                cm.setCookie(u, exp);
                cm.setCookie(u, exp + "; Domain=" + host);
                cm.setCookie(u, exp + "; Domain=." + base(host));
            }
        }
        cm.flush();
    }

    void cleanIncogProfile() {
        if (!profiles) return;
        for (Tab x : tabs) if (x.incog) return;
        ui.postDelayed(new Runnable() { public void run() {
            for (Tab x : tabs) if (x.incog) return;
            try { ProfileStore.getInstance().deleteProfile(INCOG_PROFILE); } catch (Throwable ignored) { }
        }}, 1500);
    }

    void restoreTabs() {
        JSONArray a = st.arr("tabs");
        int sel = st.i("tab_sel", 0);
        for (int i = 0; i < a.length() && i < MAX_TABS; i++) {
            String u = a.optString(i);
            if (u == null || !u.startsWith("http")) continue;
            Tab t = createTab(false);
            t.pendingUrl = u;
        }
        if (tabs.isEmpty()) { Tab t = createTab(false); t.pendingUrl = HOME; sel = 0; }
        switchTo(tabs.get(Math.min(Math.max(sel, 0), tabs.size() - 1)));
    }

    void saveTabs() {
        JSONArray a = new JSONArray();
        int sel = 0;
        for (Tab t : tabs) {
            if (t.incog) continue;
            String u = t.web.getUrl();
            if (u == null) u = t.pendingUrl;
            if (u == null || !u.startsWith("http")) continue;
            if (t == cur) sel = a.length();
            a.put(u);
        }
        st.putS("tabs", a.toString());
        st.putI("tab_sel", sel);
    }

    void showTabs() {
        final AlertDialog[] dh = new AlertDialog[1];
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(px(16), px(8), px(16), px(8));
        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        Button nb = pill("＋ " + L.t("new_tab"), Ui.YELLOW, Ui.INK);
        Button ni = pill("🕶 " + L.t("new_incog"), 0xFF262338, 0xFFFFFFFF);
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(0, -2, 1f);
        hp.setMarginEnd(px(8));
        top.addView(nb, hp);
        top.addView(ni, new LinearLayout.LayoutParams(0, -2, 1f));
        col.addView(top);
        nb.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { dh[0].dismiss(); newTab(HOME, false); } });
        ni.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { dh[0].dismiss(); newTab(HOME, true); } });
        Button first = null;
        for (final Tab t : new ArrayList<>(tabs)) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setPadding(0, px(8), 0, 0);
            String u0 = t.web.getUrl() == null ? t.pendingUrl : t.web.getUrl();
            String host = u0 == null || !u0.startsWith("http") ? "" : Store.hostOf(u0);
            Button open = pill((t.incog ? "🕶 " : "") + (t == cur ? "● " : "") + t.title()
                    + (host.isEmpty() ? "" : "\n" + host), t == cur ? Ui.MINT : Ui.PAPER2, Ui.INK);
            open.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
            open.setMaxLines(2);
            open.setEllipsize(TextUtils.TruncateAt.END);
            Button x = pill("✕", Ui.PAPER2, Ui.INK);
            x.setContentDescription(L.t("close_tab"));
            LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(0, -2, 1f);
            op.setMarginEnd(px(8));
            row.addView(open, op);
            row.addView(x, new LinearLayout.LayoutParams(px(tv ? 64 : 52), -1));
            col.addView(row);
            if (t == cur) first = open;
            open.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { dh[0].dismiss(); switchTo(t); } });
            x.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { dh[0].dismiss(); closeTab(t); showTabs(); } });
        }
        Button all = pill(L.t("close_all"), Ui.PAPER2, Ui.RED);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = px(14);
        col.addView(all, lp);
        all.setOnClickListener(new View.OnClickListener() { public void onClick(View v) {
            dh[0].dismiss();
            for (Tab t : new ArrayList<>(tabs)) closeTab(t);
        }});
        ScrollView sv = new ScrollView(this);
        sv.addView(col);
        dh[0] = dlg().setTitle(L.t("tabs") + " · " + tabs.size()).setView(sv).setNegativeButton(L.t("close"), null).create();
        dh[0].show();
        if (first != null) first.requestFocus();
    }

    Button pill(String text, int fill, int textColor) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(textColor);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, tv ? 18 : 15);
        b.setBackground(Ui.button(dp, fill, px(14)));
        b.setPadding(px(14), px(10), px(14), px(10));
        b.setStateListAnimator(null);
        return b;
    }

    // ------------------------------------------------------------------ окно сайта
    void setupWeb(Tab t) {
        WebView w = t.web;
        WebSettings s = w.getSettings();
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
        if (t.incog && !profiles) s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (mobileUA == null) {
            String ua = s.getUserAgentString();
            mobileUA = ua.replace("; wv", "").replaceAll(" Version/\\d+(\\.\\d+)*", "");
            Matcher m = Pattern.compile("Chrome/([\\d.]+)").matcher(ua);
            String cv = m.find() ? m.group(1) : "130.0.0.0";
            desktopUA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + cv + " Safari/537.36";
        }
        s.setUserAgentString(st.b("desktop", false) ? desktopUA : mobileUA);
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST))
                WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, Collections.<String>emptySet());
        } catch (Throwable ignored) { }
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, false);
        w.setFocusable(true);
        w.setFocusableInTouchMode(true);
        w.setWebViewClient(new Client(t));
        w.setWebChromeClient(new Chrome(t));
        w.setDownloadListener(new android.webkit.DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) { download(url, ua, cd, mime); }
        });
    }

    void applyUA() {
        for (Tab t : tabs) t.web.getSettings().setUserAgentString(st.b("desktop", false) ? desktopUA : mobileUA);
    }

    boolean isHome() {
        String u = web == null ? null : web.getUrl();
        if (u == null && cur != null && cur.pendingUrl != null) u = cur.pendingUrl;
        return u == null || u.startsWith(HOME);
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

    static boolean sameSite(Tab t, String h) {
        String top = t.topHost;
        if (top.isEmpty() || h == null) return false;
        h = h.toLowerCase();
        String b = base(top);
        return h.equals(top) || h.equals(b) || h.endsWith("." + b) || b.endsWith("." + base(h));
    }

    boolean siteAllowed(Tab t) { return allow.contains(base(t.topHost)); }

    void countBlocked(final Tab t) {
        t.blocked.incrementAndGet();
        totalBlocked.incrementAndGet();
        ui.post(new Runnable() { public void run() {
            if (t != cur || badgePending) return;
            badgePending = true;
            ui.postDelayed(new Runnable() { public void run() { badgePending = false; updateBadge(); } }, 250);
        }});
    }

    void updateBadge() {
        int n = cur.blocked.get();
        shieldCount.setText(!adsOn ? "OFF" : siteAllowed(cur) ? "—" : String.valueOf(n));
        shieldBtn.setAlpha(adsOn && !siteAllowed(cur) ? 1f : 0.6f);
        st.putL("blocked", totalBlocked.get());
        Log.i(TAG, "blocked page=" + n + " total=" + totalBlocked.get() + " host=" + cur.topHost);
    }

    static final String NIGHT_CSS = "html{filter:invert(.92) hue-rotate(180deg)!important;background:#fff!important}"
            + "img,video,picture,canvas,iframe,svg image,[style*=\"background-image\"]{filter:invert(1) hue-rotate(180deg)!important}";

    void injectPageScripts(Tab t) {
        String u = t.web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        if (!t.cssDone && adsOn && !siteAllowed(t)) { t.cssDone = true; t.web.evaluateJavascript(AdBlock.CSS_JS, null); }
        if (!t.nightDone && night) { t.nightDone = true; t.web.evaluateJavascript(nightJs(true), null); }
        if (speed != 1f) t.web.evaluateJavascript(speedJs(), null);
    }

    static String nightJs(boolean on) {
        return "(function(){var s=document.getElementById('vartb-night');" + (on
                ? "if(s)return;s=document.createElement('style');s.id='vartb-night';s.textContent=" + AdBlock.jsString(NIGHT_CSS) + ";(document.head||document.documentElement).appendChild(s);"
                : "if(s)s.remove();") + "})()";
    }

    String speedJs() {
        return "(function(r){window.__vbRate=r;function a(){var l=document.querySelectorAll('video,audio');for(var i=0;i<l.length;i++)"
                + "if(l[i].playbackRate!==window.__vbRate)l[i].playbackRate=window.__vbRate}a();"
                + "if(!window.__vbRateT)window.__vbRateT=setInterval(a,1000)})(" + speed + ")";
    }

    /** Решает, пускать ли переход. true = не пускать (обработали сами). */
    boolean route(Tab t, Uri uri, boolean gesture, boolean mainFrame, boolean redirect) {
        String sc = uri.getScheme();
        if (sc == null) return false;
        sc = sc.toLowerCase();
        if (sc.equals("vartb")) {
            if (t == cur && isHome()) homeCmd(uri);
            return true;
        }
        if (sc.equals("http") || sc.equals("https")) {
            String h = uri.getHost();
            if (mainFrame && adsOn && !gesture && !redirect && !t.typedNav && !siteAllowed(t)
                    && AdBlock.blocked(h) && !sameSite(t, h)) {
                Log.i(TAG, "blocked navigation " + h);
                countBlocked(t);
                return true;
            }
            if (mainFrame) t.topHost = h == null ? "" : h.toLowerCase();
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
                if (fb != null && (fb.startsWith("https://") || fb.startsWith("http://"))) t.web.loadUrl(fb);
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
        final Tab t;
        Client(Tab t) { this.t = t; }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            boolean redirect = Build.VERSION.SDK_INT >= 24 && r.isRedirect();
            return route(t, r.getUrl(), r.hasGesture(), r.isForMainFrame(), redirect);
        }

        @SuppressWarnings("deprecation")
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            return route(t, Uri.parse(url), true, true, true);
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (r.isForMainFrame()) {
                if (ex.kidsBlocks(u)) { Log.i(TAG, "kids blocked " + u.getHost()); return ex.kidsPage(u.getHost()); }
                return null;
            }
            if (!adsOn) return null;
            String sc = u.getScheme();
            if (!"http".equals(sc) && !"https".equals(sc)) return null;
            String h = u.getHost();
            if (h == null || siteAllowed(t) || sameSite(t, h) || !AdBlock.blocked(h)) return null;
            countBlocked(t);
            return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onPageStarted(WebView v, String url, Bitmap fav) {
            t.loading = true;
            t.reader = false;
            if (url != null && url.startsWith("http")) { t.topHost = hostOf(url); if (t.incog) t.visited.add(url); }
            else if (url != null && url.startsWith(HOME)) t.topHost = "";
            t.blocked.set(0);
            t.cssDone = false;
            t.nightDone = false;
            if (t != cur) return;
            updateBadge();
            setAddr(url);
            updateNav();
            progress.setVisibility(View.VISIBLE);
            updateCursor();
        }

        @Override public void onPageCommitVisible(WebView v, String url) { injectPageScripts(t); }

        @Override public void onPageFinished(WebView v, String url) {
            t.loading = false;
            t.typedNav = false;
            injectPageScripts(t);
            if (url != null && url.startsWith(HOME)) { if (t == cur) sendHomeData(); }
            else if (!t.incog) st.addHistory(v.getTitle(), url);
            if (t != cur) return;
            progress.setVisibility(View.GONE);
            updateNav();
            setAddr(url);
            updateCursor();
        }

        @Override public void doUpdateVisitedHistory(WebView v, String url, boolean reload) {
            if (url != null && url.startsWith("http")) { t.topHost = hostOf(url); if (t.incog) t.visited.add(url); }
            if (t != cur) return;
            setAddr(url);
            updateNav();
        }
    }

    class Chrome extends WebChromeClient {
        final Tab t;
        Chrome(Tab t) { this.t = t; }

        @Override public void onReceivedIcon(WebView v, Bitmap icon) { t.icon = icon; }

        @Override public void onProgressChanged(WebView v, int p) {
            if (t == cur) progress.setProgress(p);
            if (p >= 40) injectPageScripts(t);
        }

        @Override public boolean onCreateWindow(WebView view, boolean isDialog, boolean gesture, Message msg) {
            if (!gesture) {
                countBlocked(t);
                if (t == cur) toast(L.t("popup"));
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
                        if (adsOn && !siteAllowed(t) && AdBlock.blocked(h) && !sameSite(t, h)) {
                            countBlocked(t);
                            toast(L.t("popup"));
                        } else if (u.startsWith("http")) {
                            openInNewTab(u, t.incog);
                        } else {
                            route(t, Uri.parse(u), true, true, false);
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
            if (customView != null || t != cur) { cb.onCustomViewHidden(); return; }
            customView = v;
            customCb = cb;
            customChrome = this;
            fullHolder.addView(v, new FrameLayout.LayoutParams(-1, -1));
            fullHolder.setVisibility(View.VISIBLE);
            mainCol.setVisibility(View.INVISIBLE);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
            updateCursor();
            // после раскладки полноэкранного окна ставим стрелку в центр (иначе она уходит в угол)
            fullHolder.post(new Runnable() { public void run() {
                if (customView == null) return;
                cursor.x = -1;
                updateCursor();
                Log.i(TAG, "fullscreen cursor at " + Math.round(cursor.x) + "," + Math.round(cursor.y) + " of " + fullHolder.getWidth() + "x" + fullHolder.getHeight());
            }});
        }

        @Override public void onHideCustomView() {
            if (customView == null) return;
            fullHolder.removeView(customView);
            fullHolder.setVisibility(View.GONE);
            mainCol.setVisibility(View.VISIBLE);
            customView = null;
            customChrome = null;
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            styleForTab();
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
        if (req == REQ_VOICE) {
            if (res == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null && !r.isEmpty() && !ex.voiceCommand(r.get(0))) navigate(r.get(0), true);
            }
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
        cur.typedNav = typed;
        if (u.startsWith("http")) cur.topHost = hostOf(u);
        web.loadUrl(u);
        web.requestFocus();
    }

    void goHome() { web.loadUrl(HOME); web.requestFocus(); }

    void goBack() {
        if (cur.reader) { toggleReader(); return; }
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
        bReload.setImageResource(cur.loading ? R.drawable.ic_stop : R.drawable.ic_reload);
        bReload.setContentDescription(L.t(cur.loading ? "stop" : "reload"));
        String u = web.getUrl();
        bStar.setImageResource(u != null && st.isBookmarked(u) ? R.drawable.ic_star_on : R.drawable.ic_star);
        tabCount.setText(String.valueOf(tabs.size()));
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
            o.put("incog", cur.incog);
            o.put("bm", st.bookmarks());
            JSONArray h8 = new JSONArray();
            if (!cur.incog) {
                JSONArray h = st.history();
                for (int i = 0; i < h.length() && i < 8; i++) h8.put(h.get(i));
            }
            o.put("hist", h8);
            o.put("blocked", totalBlocked.get());
            o.put("list", AdBlock.size());
            o.put("ads", adsOn);
            o.put("voice", hasVoice());
            o.put("tabs", tabs.size());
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
            case "voice": startVoice(); break;
            case "tabs": showTabs(); break;
            case "incog": newTab(HOME, true); break;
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

    // ------------------------------------------------------------------ голос, чтение, видео, QR, перевод
    Intent voiceIntent() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "he".equals(L.lang) ? "he-IL" : "en".equals(L.lang) ? "en-US" : "ru-RU");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, L.t("voice"));
        return i;
    }

    boolean hasVoice() {
        try { return !getPackageManager().queryIntentActivities(voiceIntent(), 0).isEmpty(); } catch (Exception e) { return false; }
    }

    void startVoice() {
        try { startActivityForResult(voiceIntent(), REQ_VOICE); }
        catch (Exception e) { toast(L.t("voice_none")); }
    }

    static final String READER_JS = "(function(){var o=document.getElementById('vb-read');if(o){o.remove();return 'off'}"
            + "var best=null,bs=0,all=document.querySelectorAll('article,main,section,div,td');"
            + "for(var i=0;i<all.length;i++){var e=all[i],s=0;for(var j=0;j<e.children.length;j++){var c=e.children[j];"
            + "if(c.tagName==='P'){var t=(c.innerText||'').trim();if(t.length>40)s+=t.length}}if(s>bs){bs=s;best=e}}"
            + "if(!best||bs<300)return 'none';"
            + "var h1=document.querySelector('h1');var title=(h1&&h1.innerText.trim())||document.title;"
            + "o=document.createElement('div');o.id='vb-read';o.setAttribute('dir','auto');"
            + "o.innerHTML='<style>#vb-read{position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#f3ece0;color:#141414;"
            + "font:21px/1.7 Georgia,\"Noto Serif\",serif;-webkit-text-size-adjust:100%}#vb-read .w{max-width:760px;margin:0 auto;padding:28px 22px 80px}"
            + "#vb-read .k{display:inline-block;font:800 13px/1 system-ui,sans-serif;letter-spacing:.08em;background:#ffd23f;border:2px solid #141414;"
            + "border-radius:999px;padding:6px 12px;margin-bottom:14px}#vb-read h1{font:900 32px/1.2 system-ui,sans-serif;margin:0 0 22px}"
            + "#vb-read h2,#vb-read h3{font:800 24px/1.3 system-ui,sans-serif;margin:26px 0 10px}#vb-read p{margin:0 0 18px}"
            + "#vb-read img{max-width:100%;height:auto;border:3px solid #141414;border-radius:14px;margin:8px 0 18px}"
            + "#vb-read blockquote{border-inline-start:6px solid #ff4b2b;margin:0 0 18px;padding-inline-start:16px;font-style:italic}</style>"
            + "<div class=\"w\"><div class=\"k\">VART · READ</div><h1></h1><div class=\"c\"></div></div>';"
            + "o.querySelector('h1').textContent=title;var box=o.querySelector('.c');"
            + "var ns=best.querySelectorAll('p,h2,h3,blockquote,img');for(var k=0;k<ns.length;k++){var n=ns[k];"
            + "if(n.tagName==='IMG'){var src=n.currentSrc||n.src;if(src&&(n.naturalWidth||n.width)>200){var im=document.createElement('img');im.src=src;box.appendChild(im)}continue}"
            + "if(n.closest('blockquote')&&n.tagName!=='BLOCKQUOTE')continue;var tx=(n.innerText||'').trim();if(tx.length<2)continue;"
            + "var x=document.createElement(n.tagName);x.textContent=tx;x.setAttribute('dir','auto');box.appendChild(x)}"
            + "document.body.appendChild(o);o.scrollTop=0;return 'on'})()";

    void toggleReader() {
        final Tab t = cur;
        web.evaluateJavascript(READER_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (v == null) return;
                if (v.contains("none")) { toast(L.t("reader_none")); t.reader = false; }
                else t.reader = v.contains("on");
            }
        });
    }

    void showSpeed() {
        final float[] r = {0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f};
        String[] n = new String[r.length];
        int c = 2;
        for (int i = 0; i < r.length; i++) { n[i] = r[i] + "×"; if (r[i] == speed) c = i; }
        dlg().setTitle(L.t("speed")).setSingleChoiceItems(n, c, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) {
                speed = r[w];
                for (Tab t : tabs) t.web.evaluateJavascript(speedJs(), null);
                d.dismiss();
                toast(L.t("speed") + ": " + speed + "×");
            }
        }).show();
    }

    void seekVideo(int sec) {
        web.evaluateJavascript("(function(){var v=document.querySelector('video');if(v)v.currentTime=Math.max(0,v.currentTime+(" + sec + "))})()", null);
    }

    void toggleNight() {
        night = !night;
        st.putB("night", night);
        for (Tab t : tabs) { t.nightDone = night; t.web.evaluateJavascript(nightJs(night), null); }
        toast(L.t(night ? "night_on" : "night_off"));
    }

    void showQr() {
        String u = web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        final WebView q = new WebView(this);
        q.getSettings().setJavaScriptEnabled(true);
        q.setBackgroundColor(0xFFFFFFFF);
        q.loadUrl("file:///android_asset/qr.html#" + Uri.encode(u));
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(px(16), px(8), px(16), 0);
        col.addView(q, new LinearLayout.LayoutParams(px(tv ? 300 : 260), px(tv ? 300 : 260)));
        TextView tx = new TextView(this);
        tx.setText(L.t("qr_hint") + "\n" + Store.hostOf(u));
        tx.setGravity(Gravity.CENTER);
        tx.setTextColor(Ui.INK);
        tx.setPadding(0, px(10), 0, 0);
        col.addView(tx);
        dlg().setTitle(L.t("qr")).setView(col).setNegativeButton(L.t("close"), null)
                .setOnDismissListener(new DialogInterface.OnDismissListener() { public void onDismiss(DialogInterface d) { q.destroy(); } })
                .show();
    }

    void translatePage() {
        String u = web.getUrl();
        if (u == null || !u.startsWith("http")) return;
        String tl = "he".equals(L.lang) ? "iw" : L.lang;
        String e;
        try { e = URLEncoder.encode(u, "UTF-8"); } catch (Exception x) { e = u; }
        navigate("https://translate.google.com/translate?sl=auto&tl=" + tl + "&hl=" + tl + "&u=" + e, true);
    }

    // ------------------------------------------------------------------ долгое нажатие на ссылку/картинку
    @Override public void onCreateContextMenu(ContextMenu menu, View v, ContextMenu.ContextMenuInfo info) {
        if (!(v instanceof WebView)) return;
        WebView.HitTestResult r = ((WebView) v).getHitTestResult();
        final String extra = r.getExtra();
        if (extra == null || !(extra.startsWith("http://") || extra.startsWith("https://"))) return;
        int type = r.getType();
        final boolean incog = cur.incog;
        menu.setHeaderTitle(extra.length() > 80 ? extra.substring(0, 80) + "…" : extra);
        if (type == WebView.HitTestResult.SRC_ANCHOR_TYPE) {
            item(menu, L.t("open_new_tab"), new Runnable() { public void run() { openInNewTab(extra, incog); } });
            item(menu, L.t("open_incog"), new Runnable() { public void run() { openInNewTab(extra, true); } });
            item(menu, L.t("copy_link"), new Runnable() { public void run() { copy(extra); } });
        } else if (type == WebView.HitTestResult.IMAGE_TYPE || type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE) {
            item(menu, L.t("open_image"), new Runnable() { public void run() { openInNewTab(extra, incog); } });
            item(menu, L.t("save_image"), new Runnable() { public void run() { download(extra, mobileUA, null, null); } });
            item(menu, L.t("copy_link"), new Runnable() { public void run() { copy(extra); } });
        }
    }

    void item(ContextMenu m, String title, final Runnable r) {
        m.add(title).setOnMenuItemClickListener(new MenuItem.OnMenuItemClickListener() {
            public boolean onMenuItemClick(MenuItem i) { r.run(); return true; }
        });
    }

    void copy(String s) {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) { cm.setPrimaryClip(ClipData.newPlainText("link", s)); toast(L.t("copied")); }
    }

    // ------------------------------------------------------------------ пульт и курсор
    boolean cursorOn() { return st.b("cursor", tv); }

    View cursorTarget() { return customView != null ? fullHolder : web; }

    void updateCursor() {
        boolean show = cursorOn() && (customView != null || (web.hasFocus() && !isHome()));
        cursor.setVisibility(show ? View.VISIBLE : View.GONE);
        if (show) ensureCursor();
        scheduleCursorHide();
    }

    int[] offset() {
        int[] a = new int[2], b = new int[2];
        cursorTarget().getLocationInWindow(a);
        root.getLocationInWindow(b);
        return new int[]{a[0] - b[0], a[1] - b[1]};
    }

    void ensureCursor() {
        View t = cursorTarget();
        if (t.getWidth() == 0 || t.getHeight() == 0) return; // ещё не разложено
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
        if (k == KeyEvent.KEYCODE_SEARCH) {
            if (!down) { if (tv) showUrlDialog(); else { addr.requestFocus(); showKeyboard(addr); } }
            return true;
        }
        if (k == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || k == KeyEvent.KEYCODE_MEDIA_PLAY || k == KeyEvent.KEYCODE_MEDIA_PAUSE) {
            if (down) {
                String js = k == KeyEvent.KEYCODE_MEDIA_PLAY ? "v.play()" : k == KeyEvent.KEYCODE_MEDIA_PAUSE ? "v.pause()" : "(v.paused?v.play():v.pause())";
                web.evaluateJavascript("(function(){var v=document.querySelector('video');if(v)" + js + "})()", null);
            }
            return true;
        }
        if (k == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD || k == KeyEvent.KEYCODE_MEDIA_REWIND) {
            if (down) seekVideo(k == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD ? 10 : -10);
            return true;
        }
        if (tv && down && customView == null && getCurrentFocus() == null && !isHome()) web.requestFocus();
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
                showCursorNow();
                if (down) {
                    if (e.getRepeatCount() == 0) { okDown = true; okDragged = false; okLong = false; okDownAt = SystemClock.uptimeMillis(); }
                    else okLong = true; // кнопку держат
                } else if (okDown) {
                    okDown = false;
                    if (okDragged) touch(MotionEvent.ACTION_UP);          // конец перетаскивания (ОК + стрелки)
                    else if (!okLong && SystemClock.uptimeMillis() - okDownAt < LONG_OK) tap();   // обычное нажатие
                    else longPress();                                       // удержание: меню ссылки, без перехода
                }
                return true;
            default: return false;
        }
        if (!down) return true;
        boolean wasHidden = cursor.getVisibility() != View.VISIBLE;
        showCursorNow();
        ensureCursor();
        if (wasHidden && customView != null) return true; // в полноэкранном видео первое нажатие только показывает стрелку
        if (okDown && !okDragged) { okDragged = true; touch(MotionEvent.ACTION_DOWN); } // ОК зажат + стрелка = перетаскивание
        View t = cursorTarget();
        int[] o = offset();
        float step = dp * (9 + Math.min(e.getRepeatCount(), 25) * 2.4f);
        float m = dp * 12, left = o[0] + m, top = o[1] + m, right = o[0] + t.getWidth() - m, bottom = o[1] + t.getHeight() - m;
        float nx = cursor.x + dx * step, ny = cursor.y + dy * step;
        int sc = Math.round(step * 2.5f);
        boolean full = customView != null;
        if (dy < 0 && ny < top) {
            if (!full && (web.canScrollVertically(-1) || cur.reader)) scrollWeb(0, -sc);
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

    static final long LONG_OK = 600;
    boolean okDown, okDragged, okLong;
    long okDownAt;

    /** Короткое нажатие ОК: касание целиком на месте стрелки. */
    void tap() {
        touch(MotionEvent.ACTION_DOWN);
        touch(MotionEvent.ACTION_UP);
    }

    /** Удержание ОК: долгое касание для меню ссылки, затем отмена, чтобы сайт не принял его за клик. */
    void longPress() {
        touch(MotionEvent.ACTION_DOWN);
        final long t0 = touchDownTime;
        Log.i(TAG, "ok long press");
        ui.postDelayed(new Runnable() { public void run() { if (touchDownTime == t0) cancelTouch(); } }, 700);
    }

    void cancelTouch() {
        if (!touchDown) return;
        touch(MotionEvent.ACTION_CANCEL);
        touchDown = false;
        cursor.pressed = false;
        cursor.invalidate();
    }

    // ---- стрелка прячется в полноэкранном видео, если пульт не трогают
    static final long HIDE_FULL = 3000;
    final Runnable hideCursorRun = new Runnable() { public void run() {
        if (customView != null && !touchDown && !okDown && cursor.getVisibility() == View.VISIBLE) { cursor.setVisibility(View.GONE); Log.i(TAG, "cursor hidden in fullscreen"); }
    }};

    void showCursorNow() {
        if (cursor.getVisibility() != View.VISIBLE && cursorOn()) { cursor.setVisibility(View.VISIBLE); if (customView != null) Log.i(TAG, "cursor shown in fullscreen"); }
        scheduleCursorHide();
    }

    void scheduleCursorHide() {
        ui.removeCallbacks(hideCursorRun);
        if (customView != null) ui.postDelayed(hideCursorRun, HIDE_FULL);
    }

    @Override public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (!has) { okDown = false; cancelTouch(); }
    }

    void touch(int action) {
        View target = customView != null ? customView : web;
        if (action == MotionEvent.ACTION_DOWN) {
            if (touchDown) cancelTouch();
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
        if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) { touchDown = false; cursor.pressed = false; }
        cursor.invalidate();
    }

    @Override public void onBackPressed() {
        if (customView != null) { customChrome.onHideCustomView(); return; }
        if (cur.reader) { toggleReader(); return; }
        View f = getCurrentFocus();
        if (tv && f != null && f != web && f.getParent() == bar) { web.requestFocus(); return; }
        if (web.canGoBack()) { web.goBack(); return; }
        if (!isHome()) { goHome(); return; }
        if (tabs.size() > 1) { closeTab(cur); return; }
        long now = SystemClock.uptimeMillis();
        if (now - lastBack < 2500) { finish(); return; }
        lastBack = now;
        toast(L.t("exit"));
    }

    @Override protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (customView != null && Build.VERSION.SDK_INT >= 26 && !tv) {
            try {
                enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(16, 9)).build());
            } catch (Exception ignored) { }
        }
    }

    // ------------------------------------------------------------------ меню и диалоги
    AlertDialog.Builder dlg() {
        return new AlertDialog.Builder(this, android.R.style.Theme_Material_Light_Dialog_Alert);
    }

    void showKidsMenu() {
        final ArrayList<String> labels = new ArrayList<>();
        final ArrayList<Runnable> acts = new ArrayList<>();
        labels.add("＋ " + L.t("new_tab")); acts.add(new Runnable() { public void run() { newTab(HOME, false); } });
        labels.add("⌂ " + L.t("home")); acts.add(new Runnable() { public void run() { goHome(); } });
        if (hasVoice()) { labels.add("🎤 " + L.t("voice")); acts.add(new Runnable() { public void run() { startVoice(); } }); }
        labels.add("★ " + L.t("bookmarks")); acts.add(new Runnable() { public void run() { showBookmarks(); } });
        labels.add("⏰ " + ex.sleepLabel()); acts.add(new Runnable() { public void run() { ex.showSleep(); } });
        labels.add("Aa " + L.t("text_size") + ": " + st.i("zoom", 100) + "%"); acts.add(new Runnable() { public void run() { showZoom(); } });
        labels.add("🔓 " + L.t("kids_exit")); acts.add(new Runnable() { public void run() { ex.showKidsExit(); } });
        dlg().setTitle("🧒 " + L.t("kids")).setItems(labels.toArray(new String[0]), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int which) { acts.get(which).run(); }
        }).show();
    }

    void showMenu() {
        if (kids()) { showKidsMenu(); return; }
        final ArrayList<String> labels = new ArrayList<>();
        final ArrayList<Runnable> acts = new ArrayList<>();
        final String u = web.getUrl();
        final boolean page = u != null && u.startsWith("http");
        labels.add("＋ " + L.t("new_tab")); acts.add(new Runnable() { public void run() { newTab(HOME, false); } });
        labels.add("🕶 " + L.t("new_incog")); acts.add(new Runnable() { public void run() { newTab(HOME, true); } });
        if (!wide) {
            labels.add("⌂ " + L.t("home")); acts.add(new Runnable() { public void run() { goHome(); } });
            if (web.canGoForward()) { labels.add("→ " + L.t("fwd")); acts.add(new Runnable() { public void run() { web.goForward(); } }); }
            labels.add("⟳ " + L.t("reload")); acts.add(new Runnable() { public void run() { web.reload(); } });
        }
        if (hasVoice()) { labels.add("🎤 " + L.t("voice")); acts.add(new Runnable() { public void run() { startVoice(); } }); }
        if (page) {
            labels.add((st.isBookmarked(u) ? "☆ " + L.t("del_bm") : "★ " + L.t("add_bm")));
            acts.add(new Runnable() { public void run() { toggleBookmark(); } });
            labels.add("📖 " + L.t("reader")); acts.add(new Runnable() { public void run() { toggleReader(); } });
            labels.add("🈯 " + L.t("translate")); acts.add(new Runnable() { public void run() { translatePage(); } });
            labels.add("▦ " + L.t("qr")); acts.add(new Runnable() { public void run() { showQr(); } });
        }
        labels.add("⏩ " + L.t("speed") + ": " + speed + "×"); acts.add(new Runnable() { public void run() { showSpeed(); } });
        labels.add("🌙 " + L.t(night ? "night_on" : "night_off")); acts.add(new Runnable() { public void run() { toggleNight(); } });
        labels.add("★ " + L.t("bookmarks")); acts.add(new Runnable() { public void run() { showBookmarks(); } });
        labels.add("🕘 " + L.t("history")); acts.add(new Runnable() { public void run() { showHistory(); } });
        labels.add("⬇ " + L.t("downloads")); acts.add(new Runnable() { public void run() {
            try { startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS)); } catch (Exception e) { toast(L.t("no_app")); }
        }});
        if (page && !tv) {
            labels.add("↗ " + L.t("share"));
            acts.add(new Runnable() { public void run() {
                Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, u);
                try { startActivity(Intent.createChooser(s, L.t("share"))); } catch (Exception ignored) { }
            }});
        }
        if (page) { labels.add("🔍 " + L.t("find")); acts.add(new Runnable() { public void run() { showFind(); } }); }
        if (page && !tv && ex.canPin()) { labels.add("📌 " + L.t("shortcut")); acts.add(new Runnable() { public void run() { ex.addShortcut(); } }); }
        if (page && !tv) { labels.add("📺 " + L.t("tv_send")); acts.add(new Runnable() { public void run() { ex.showSendToTv(); } }); }
        if (tv || ex.listenOn()) { labels.add("📺 " + L.t("tv_code")); acts.add(new Runnable() { public void run() { ex.showTvCode(); } }); }
        labels.add("⏰ " + ex.sleepLabel()); acts.add(new Runnable() { public void run() { ex.showSleep(); } });
        labels.add("🧒 " + L.t("kids")); acts.add(new Runnable() { public void run() { ex.showKidsSetup(); } });
        labels.add("🖥 " + L.t(st.b("desktop", false) ? "desktop_on" : "desktop_off"));
        acts.add(new Runnable() { public void run() { st.putB("desktop", !st.b("desktop", false)); applyUA(); web.reload(); } });
        if (page) {
            final String b = base(cur.topHost);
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
        String msg = L.f("blocked_page", cur.blocked.get()) + "\n" + L.f("blocked_total", totalBlocked.get()) + "\n" + L.f("list_size", AdBlock.size());
        AlertDialog.Builder d = dlg().setTitle(L.t(adsOn ? "ads_on" : "ads_off")).setMessage(msg)
                .setNegativeButton(L.t("close"), null);
        if (page && adsOn) {
            final String b = base(cur.topHost);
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
        int c = 0;
        for (int i = 0; i < ids.length; i++) if (ids[i].equals(st.s("engine", "google"))) c = i;
        dlg().setTitle(L.t("engine")).setSingleChoiceItems(names, c, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) { st.putS("engine", ids[w]); d.dismiss(); }
        }).show();
    }

    void showZoom() {
        final int[] z = {80, 90, 100, 115, 130, 150, 175, 200};
        String[] n = new String[z.length];
        int c = 2;
        for (int i = 0; i < z.length; i++) { n[i] = z[i] + "%"; if (z[i] == st.i("zoom", 100)) c = i; }
        dlg().setTitle(L.t("text_size")).setSingleChoiceItems(n, c, new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) {
                st.putI("zoom", z[w]);
                for (Tab t : tabs) t.web.getSettings().setTextZoom(z[w]);
                d.dismiss();
            }
        }).show();
    }

    void showLang() {
        final String[] ids = {"ru", "en", "he"};
        String[] names = {"Русский", "English", "עברית"};
        dlg().setTitle(L.t("language")).setSingleChoiceItems(names, L.idx(), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface d, int w) {
                d.dismiss();
                if (ids[w].equals(L.lang)) return;
                st.putS("lang", ids[w]);
                saveTabs();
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
        AlertDialog.Builder b = dlg().setTitle(L.t("hint")).setView(box)
                .setPositiveButton("→", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface x, int w) { navigate(e.getText().toString(), true); }
                }).setNegativeButton(L.t("cancel"), null);
        if (hasVoice()) b.setNeutralButton("🎤 " + L.t("voice"), new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface x, int w) { startVoice(); }
        });
        final AlertDialog d = b.create();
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
        for (Tab t : tabs) { t.web.clearCache(true); t.web.clearFormData(); }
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
            if (!cur.incog) {
                String c = CookieManager.getInstance().getCookie(url);
                if (c != null) r.addRequestHeader("Cookie", c);
            }
            if (ua != null) r.addRequestHeader("User-Agent", ua);
            if (mime != null) r.setMimeType(mime);
            r.setTitle(name);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            long id = dm.enqueue(r);
            ex.onEnqueued(id, name, mime);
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

    boolean isInPip() { return Build.VERSION.SDK_INT >= 24 && isInPictureInPictureMode(); }

    @Override protected void onPause() {
        super.onPause();
        if (!isInPip()) { web.onPause(); ex.stopListening(); }
        okDown = false;
        cancelTouch();
        st.putL("blocked", totalBlocked.get());
        saveTabs();
        CookieManager.getInstance().flush();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        ex.startListening();
    }

    @Override protected void onDestroy() {
        ex.destroy();
        saveTabs();
        for (Tab t : tabs) {
            if (t.incog) forgetIncog(t);
            ViewGroup p = (ViewGroup) t.web.getParent();
            if (p != null) p.removeView(t.web);
            t.web.destroy();
        }
        tabs.clear();
        super.onDestroy();
    }
}
