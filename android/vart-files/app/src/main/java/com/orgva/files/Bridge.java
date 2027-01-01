package com.orgva.files;

import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.util.Log;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Методы, которые вызывает страница (window.VFA). Долгие операции идут в фоне и сообщают прогресс через VF.ev(). */
final class Bridge {
    private final MainActivity a;
    private final Map<String, Fs.Op> ops = new ConcurrentHashMap<>();
    private Net net;
    private int seq;

    Bridge(MainActivity a) { this.a = a; }

    private final Fs.Emit emit = new Fs.Emit() { public void emit(JSONObject o) { a.emit(o); } };

    private static String err(String e) {
        try { return new JSONObject().put("ok", false).put("error", e).toString(); } catch (Exception x) { return "{\"ok\":false}"; }
    }

    private static List<File> files(String json) throws Exception {
        JSONArray arr = new JSONArray(json);
        List<File> l = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) l.add(new File(arr.getString(i)));
        return l;
    }

    // ------------------------------------------------------------------ состояние
    @JavascriptInterface
    public String info() {
        try {
            JSONObject o = new JSONObject();
            o.put("tv", a.isTv());
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("lang", Locale.getDefault().getLanguage());
            o.put("model", Build.MODEL);
            o.put("ver", a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionName);
            o.put("perm", hasPerm());
            o.put("allFiles", Build.VERSION.SDK_INT >= 30 && Environment.isExternalStorageManager());
            o.put("allFilesScreen", Build.VERSION.SDK_INT >= 30 && allFilesIntent() != null);
            o.put("canInstall", Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls());
            o.put("home", Environment.getExternalStorageDirectory().getAbsolutePath());
            o.put("download", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).getAbsolutePath());
            o.put("incoming", a.incoming.size());
            o.put("voice", a.getPackageManager().queryIntentActivities(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH), 0).size() > 0);
            o.put("net", net != null && net.running ? net.url : JSONObject.NULL);
            Intent it = a.getIntent();
            if (a instanceof PickActivity && it != null) {
                JSONObject pk = new JSONObject();
                pk.put("multi", it.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false));
                pk.put("mime", it.getType() == null ? "*/*" : it.getType());
                o.put("pick", pk);
            }
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    boolean hasPerm() {
        if (Build.VERSION.SDK_INT >= 30 && Environment.isExternalStorageManager()) return true;
        if (Build.VERSION.SDK_INT >= 33) {
            if (a.checkSelfPermission(android.Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED
                    && a.checkSelfPermission(android.Manifest.permission.READ_MEDIA_VIDEO) != PackageManager.PERMISSION_GRANTED) return false;
        } else if (Build.VERSION.SDK_INT >= 23 && a.checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
                && a.checkSelfPermission(android.Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) return false;
        File[] l = Environment.getExternalStorageDirectory().listFiles();
        return l != null;
    }

    @JavascriptInterface public void askPerm() { a.ui.post(new Runnable() { public void run() { a.askPerm(); } }); }

    Intent allFilesIntent() {
        if (Build.VERSION.SDK_INT < 30) return null;
        PackageManager pm = a.getPackageManager();
        Intent i = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + a.getPackageName()));
        if (i.resolveActivity(pm) != null) return i;
        i = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
        if (i.resolveActivity(pm) != null) return i;
        return null;
    }

    @JavascriptInterface
    public boolean openAllFiles() {
        Intent i = allFilesIntent();
        if (i == null) return openAppSettings();
        try { a.startActivity(i); return true; } catch (Exception e) { return openAppSettings(); }
    }

    @JavascriptInterface
    public boolean openAppSettings() {
        try {
            a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName())));
            return true;
        } catch (Exception e) {
            try { a.startActivity(new Intent(Settings.ACTION_SETTINGS)); return true; } catch (Exception x) { return false; }
        }
    }

    @JavascriptInterface
    public boolean openInstallSettings() {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
                return true;
            } catch (Exception ignored) { }
        }
        try { a.startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)); return true; } catch (Exception ignored) { }
        try { a.startActivity(new Intent(Settings.ACTION_SETTINGS)); return true; } catch (Exception e) { return false; }
    }

    @JavascriptInterface public String volumes() { return Fs.volumes(a).toString(); }

    // ------------------------------------------------------------------ папки и файлы
    @JavascriptInterface
    public String list(String path, boolean hidden) {
        try { return Fs.list(new File(path), hidden).toString(); } catch (Exception e) { return err("list"); }
    }

    @JavascriptInterface
    public String mkdir(String dir, String name) {
        name = Fs.cleanName(name);
        if (name.isEmpty()) return err("name");
        File f = new File(dir, name);
        if (f.exists()) return err("exists");
        return f.mkdirs() ? ok(f) : err("write");
    }

    @JavascriptInterface
    public String newFile(String dir, String name) {
        name = Fs.cleanName(name);
        if (name.isEmpty()) return err("name");
        File f = new File(dir, name);
        if (f.exists()) return err("exists");
        try { return f.createNewFile() ? ok(f) : err("write"); } catch (Exception e) { return err("write"); }
    }

    @JavascriptInterface
    public String rename(String path, String name) {
        name = Fs.cleanName(name);
        File f = new File(path);
        if (name.isEmpty()) return err("name");
        File t = new File(f.getParentFile(), name);
        if (t.exists() && !t.getAbsolutePath().equalsIgnoreCase(f.getAbsolutePath())) return err("exists");
        if (t.getAbsolutePath().equals(f.getAbsolutePath())) return ok(f);
        return f.renameTo(t) ? ok(t) : err("write");
    }

    private static String ok(File f) {
        try { return new JSONObject().put("ok", true).put("path", f.getAbsolutePath()).toString(); } catch (Exception e) { return "{\"ok\":true}"; }
    }

    @JavascriptInterface
    public String props(String path) {
        try {
            File f = new File(path);
            JSONObject o = Fs.item(f, true);
            o.put("write", f.canWrite());
            o.put("mime", f.isDirectory() ? "folder" : Fs.mime(f.getName()));
            if (!f.isDirectory() && Fs.cat(f.getName()).equals("img")) {
                BitmapFactory.Options op = new BitmapFactory.Options();
                op.inJustDecodeBounds = true;
                BitmapFactory.decodeFile(path, op);
                if (op.outWidth > 0) { o.put("w", op.outWidth); o.put("h", op.outHeight); }
            }
            return o.toString();
        } catch (Exception e) { return err("props"); }
    }

    @JavascriptInterface
    public String text(String path) {
        File f = new File(path);
        String s = Fs.read(f, 2 * 1024 * 1024);
        try {
            return new JSONObject().put("ok", s != null).put("text", s == null ? "" : s).put("big", f.length() > 2 * 1024 * 1024).put("write", f.canWrite()).toString();
        } catch (Exception e) { return err("read"); }
    }

    @JavascriptInterface public boolean save(String path, String text) { return Fs.write(new File(path), text); }

    @JavascriptInterface
    public String trashList() {
        try { return Fs.trashList(a).toString(); } catch (Exception e) { return "[]"; }
    }

    @JavascriptInterface
    public String zipList(String path) {
        try { return Fs.zipList(new File(path), 500).toString(); } catch (Exception e) { return "[]"; }
    }

    // ------------------------------------------------------------------ фоновые операции
    @JavascriptInterface
    public String op(final String spec) {
        final String id = "op" + (++seq);
        final Fs.Op op = new Fs.Op(id, emit);
        ops.put(id, op);
        new Thread(new Runnable() { public void run() {
            try {
                JSONObject s = new JSONObject(spec);
                String t = s.getString("type");
                Object result = null;
                switch (t) {
                    case "copy": case "move":
                        result = Fs.copy(op, files(s.getString("src")), new File(s.getString("dst")), t.equals("move")); break;
                    case "delete": Fs.delete(op, files(s.getString("src"))); break;
                    case "trash": Fs.trash(a, op, files(s.getString("src"))); break;
                    case "restore": Fs.restore(op, files(s.getString("src"))); break;
                    case "purgeSlots": Fs.delete(op, files(s.getString("src"))); break;
                    case "emptyTrash": Fs.purge(a, op, 0); break;
                    case "zip": {
                        List<File> src = files(s.getString("src"));
                        File dst = new File(s.getString("dst"));
                        String name = Fs.cleanName(s.optString("name", "archive.zip"));
                        if (!name.toLowerCase(Locale.ROOT).endsWith(".zip")) name += ".zip";
                        result = Fs.zip(op, src, Fs.unique(dst, name)).getAbsolutePath();
                        break;
                    }
                    case "unzip": result = Fs.unzip(op, new File(s.getString("src")), new File(s.getString("dst"))).getAbsolutePath(); break;
                    case "size": {
                        long sz = 0;
                        for (File f : files(s.getString("src"))) sz += Fs.sizeOf(f, op);
                        result = new JSONObject().put("size", sz).put("files", op.files);
                        break;
                    }
                    case "search":
                        Fs.search(op, new File(s.getString("root")), s.optString("q", ""), s.optString("cat", ""), s.optBoolean("hidden", false));
                        ops.remove(id);
                        return;
                    case "scan": result = Fs.scan(op, new File(s.getString("root"))); break;
                    case "incoming": result = saveIncoming(op, new File(s.getString("dst"))); break;
                    default: throw new Exception("unknown op " + t);
                }
                op.end(op.cancel ? "cancelled" : "done", null, result);
            } catch (Throwable e) {
                Log.w(MainActivity.TAG, "op failed", e);
                op.end(op.cancel ? "cancelled" : "error", String.valueOf(e.getMessage()), null);
            } finally {
                ops.remove(id);
            }
        }}, id).start();
        return id;
    }

    @JavascriptInterface
    public void cancel(String id) {
        Fs.Op o = ops.get(id);
        if (o != null) o.cancel = true;
    }

    /** Сохраняет файлы, присланные через «Поделиться», в папку dst. */
    private JSONArray saveIncoming(Fs.Op op, File dst) throws Exception {
        ContentResolver cr = a.getContentResolver();
        List<Uri> list = new ArrayList<>(a.incoming);
        JSONArray made = new JSONArray();
        for (Uri u : list) {
            op.check();
            String name = "file";
            long size = -1;
            try (Cursor c = cr.query(u, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = c.getColumnIndex(OpenableColumns.SIZE);
                    if (ni >= 0 && c.getString(ni) != null) name = c.getString(ni);
                    if (si >= 0) size = c.getLong(si);
                }
            } catch (Exception ignored) { }
            if ("file".equals(u.getScheme()) && u.getLastPathSegment() != null) name = u.getLastPathSegment();
            if (size > 0) op.total += size;
            File t = Fs.unique(dst, Fs.cleanName(name).isEmpty() ? "file" : Fs.cleanName(name));
            op.cur = t.getName();
            boolean ok = false;
            try (InputStream in = cr.openInputStream(u); OutputStream o = new FileOutputStream(t)) {
                if (in == null) throw new Exception("open");
                byte[] b = new byte[256 * 1024]; int r;
                while ((r = in.read(b)) > 0) { op.check(); o.write(b, 0, r); op.done += r; op.progress(false); }
                ok = true;
            } finally { if (!ok) t.delete(); }
            op.count++;
            made.put(t.getAbsolutePath());
        }
        a.incoming.clear();
        return made;
    }

    // ------------------------------------------------------------------ открыть, поделиться, установить
    @JavascriptInterface
    public String open(String path, boolean chooser) {
        File f = new File(path);
        String mime = Fs.mime(f.getName());
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(FProvider.uriFor(f), mime);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        List<android.content.pm.ResolveInfo> l = a.getPackageManager().queryIntentActivities(i, 0);
        if (l.isEmpty()) {
            Intent any = new Intent(Intent.ACTION_VIEW);
            any.setDataAndType(FProvider.uriFor(f), mime.substring(0, mime.indexOf('/') + 1) + "*");
            any.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (a.getPackageManager().queryIntentActivities(any, 0).isEmpty()) return "none";
            i = any;
        }
        try {
            a.startActivity(chooser ? Intent.createChooser(i, f.getName()) : i);
            return "ok";
        } catch (Exception e) { return "none"; }
    }

    @JavascriptInterface
    public boolean share(String json) {
        try {
            List<File> l = files(json);
            if (l.isEmpty()) return false;
            Intent i;
            if (l.size() == 1) {
                i = new Intent(Intent.ACTION_SEND);
                i.setType(Fs.mime(l.get(0).getName()));
                i.putExtra(Intent.EXTRA_STREAM, FProvider.uriFor(l.get(0)));
            } else {
                i = new Intent(Intent.ACTION_SEND_MULTIPLE);
                i.setType("*/*");
                ArrayList<Uri> us = new ArrayList<>();
                for (File f : l) us.add(FProvider.uriFor(f));
                i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, us);
            }
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            a.startActivity(Intent.createChooser(i, null));
            return true;
        } catch (Exception e) { return false; }
    }

    @JavascriptInterface
    public String apk(String path) {
        try {
            PackageManager pm = a.getPackageManager();
            PackageInfo pi = pm.getPackageArchiveInfo(path, 0);
            JSONObject o = new JSONObject();
            File f = new File(path);
            o.put("size", f.length());
            if (pi == null || pi.applicationInfo == null) { o.put("ok", false); return o.toString(); }
            ApplicationInfo ai = pi.applicationInfo;
            ai.sourceDir = path; ai.publicSourceDir = path;
            o.put("ok", true);
            o.put("pkg", pi.packageName);
            o.put("label", String.valueOf(ai.loadLabel(pm)));
            o.put("ver", pi.versionName == null ? "" : pi.versionName);
            o.put("code", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
            if (Build.VERSION.SDK_INT >= 24) o.put("minSdk", ai.minSdkVersion);
            try {
                PackageInfo in = pm.getPackageInfo(pi.packageName, 0);
                o.put("installed", true);
                o.put("iver", in.versionName == null ? "" : in.versionName);
                o.put("icode", Build.VERSION.SDK_INT >= 28 ? in.getLongVersionCode() : in.versionCode);
            } catch (PackageManager.NameNotFoundException e) { o.put("installed", false); }
            o.put("self", pi.packageName.equals(a.getPackageName()));
            return o.toString();
        } catch (Exception e) { return err("apk"); }
    }

    /** Ставит APK через системный установщик. "perm" — сначала нужно разрешить установку из VArt Files. */
    @JavascriptInterface
    public String install(final String path) {
        return Installer.install(a, path, new Installer.Fail() { public void run() { a.js("VF.toast&&VF.toast(VF.t('installFail'))"); } });
    }

    @JavascriptInterface
    public void uninstall(String pkg) {
        try {
            Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + pkg));
            a.startActivity(i);
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public boolean launch(String pkg) {
        PackageManager pm = a.getPackageManager();
        Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (i == null) i = pm.getLaunchIntentForPackage(pkg);
        if (i == null) return false;
        try { a.startActivity(i); return true; } catch (Exception e) { return false; }
    }

    /** Режим выбора файла для другого приложения (VArt Send, браузер и т.п.): вернуть выбранные файлы. */
    @JavascriptInterface
    public void pick(final String json) {
        a.ui.post(new Runnable() { public void run() {
            try {
                List<File> l = files(json);
                Intent r = new Intent();
                if (!l.isEmpty()) {
                    r.setData(FProvider.uriFor(l.get(0)));
                    if (l.size() > 1) {
                        android.content.ClipData cd = android.content.ClipData.newRawUri(l.get(0).getName(), FProvider.uriFor(l.get(0)));
                        for (int i = 1; i < l.size(); i++) cd.addItem(new android.content.ClipData.Item(FProvider.uriFor(l.get(i))));
                        r.setClipData(cd);
                    }
                    r.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    a.setResult(android.app.Activity.RESULT_OK, r);
                } else a.setResult(android.app.Activity.RESULT_CANCELED);
            } catch (Exception e) { a.setResult(android.app.Activity.RESULT_CANCELED); }
            a.finish();
        }});
    }

    // ------------------------------------------------------------------ голос, экран, выход
    @JavascriptInterface
    public void voice(final String lang) { a.ui.post(new Runnable() { public void run() { a.voice(lang); } }); }

    @JavascriptInterface public void keepScreen(boolean on) { a.keepScreen(on); }

    @JavascriptInterface public void toast(String s) { a.toast(s); }

    @JavascriptInterface public void ime() { a.showIme(); }

    @JavascriptInterface public void clearIncoming() { a.incoming.clear(); }

    @JavascriptInterface
    public void exit() { a.ui.post(new Runnable() { public void run() { a.finish(); } }); }

    // ------------------------------------------------------------------ доступ по Wi-Fi
    @JavascriptInterface
    public String netStart() {
        try {
            if (net == null) net = new Net(a, new Net.Listener() {
                public void onUpload(String path) { a.js("VF.onNetUpload&&VF.onNetUpload(" + JSONObject.quote(path) + ")"); }
            });
            String url = net.start();
            a.keepScreen(true);
            return new JSONObject().put("ok", true).put("url", url).put("ip", Net.ip() == null ? JSONObject.NULL : Net.ip()).toString();
        } catch (Exception e) { return err(String.valueOf(e.getMessage())); }
    }

    @JavascriptInterface
    public void netStop() {
        if (net != null) net.stop();
        a.keepScreen(false);
    }

    // ------------------------------------------------------------------ VArt Send
    /** mode "receive": принять файлы в папку dir. mode "send": отправить файлы из списка. */
    @JavascriptInterface
    public void send(final String mode, final String dir, final String json) {
        a.ui.post(new Runnable() { public void run() {
            Intent i = new Intent(a, SendActivity.class);
            i.putExtra("mode", mode);
            i.putExtra("dir", dir);
            if (json != null) i.putExtra("files", json);
            i.putExtra("lang", Locale.getDefault().getLanguage());
            a.startActivityForResult(i, MainActivity.RQ_SEND);
        }});
    }

    void shutdown() {
        for (Fs.Op o : ops.values()) o.cancel = true;
        if (net != null) net.stop();
    }
}
