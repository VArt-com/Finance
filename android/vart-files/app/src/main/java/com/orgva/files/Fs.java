package com.orgva.files;

import android.content.Context;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.webkit.MimeTypeMap;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.PriorityQueue;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

/** Работа с файлами: список папки, тома, копирование/перенос/удаление/корзина/ZIP, поиск и анализ памяти. */
final class Fs {
    static final String TRASH = ".VArtTrash";

    interface Emit { void emit(JSONObject o); }

    // ---------------------------------------------------------------- типы файлов
    static String ext(String n) {
        int d = n.lastIndexOf('.');
        return d > 0 && d < n.length() - 1 ? n.substring(d + 1).toLowerCase(Locale.ROOT) : "";
    }

    static String mime(String n) {
        String e = ext(n);
        if (e.equals("apk")) return "application/vnd.android.package-archive";
        if (e.equals("mkv")) return "video/x-matroska";
        if (e.equals("m3u") || e.equals("m3u8")) return "audio/x-mpegurl";
        if (e.equals("srt")) return "text/plain";
        if (e.equals("flac")) return "audio/flac";
        if (e.equals("opus")) return "audio/ogg";
        String m = e.isEmpty() ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(e);
        return m == null ? "application/octet-stream" : m;
    }

    private static final Set<String> IMG = set("jpg", "jpeg", "png", "gif", "webp", "bmp", "heic", "heif", "avif");
    private static final Set<String> VID = set("mp4", "mkv", "webm", "avi", "mov", "3gp", "m4v", "ts", "flv", "wmv", "mpg", "mpeg");
    private static final Set<String> AUD = set("mp3", "m4a", "aac", "ogg", "opus", "flac", "wav", "wma", "amr", "mid", "midi");
    private static final Set<String> DOC = set("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "rtf", "epub", "fb2", "djvu", "csv");
    private static final Set<String> TXT = set("txt", "md", "log", "json", "xml", "html", "htm", "css", "js", "ini", "cfg", "conf", "srt", "sub", "vtt", "m3u", "m3u8", "csv", "yml", "yaml", "properties", "sh", "java", "py", "kt");
    private static final Set<String> ZIP = set("zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz", "jar", "obb");

    private static Set<String> set(String... a) { return new java.util.HashSet<>(Arrays.asList(a)); }

    /** img / vid / aud / doc / apk / zip / txt / other */
    static String cat(String n) {
        String e = ext(n);
        if (e.equals("apk") || e.equals("apks") || e.equals("xapk")) return "apk";
        if (IMG.contains(e)) return "img";
        if (VID.contains(e)) return "vid";
        if (AUD.contains(e)) return "aud";
        if (TXT.contains(e) && !e.equals("csv")) return "txt";
        if (DOC.contains(e)) return "doc";
        if (ZIP.contains(e)) return "zip";
        return "other";
    }

    // ---------------------------------------------------------------- тома (память, флешки, SD)
    static List<File> roots(Context c) {
        LinkedHashSet<File> out = new LinkedHashSet<>();
        out.add(Environment.getExternalStorageDirectory());
        try {
            StorageManager sm = (StorageManager) c.getSystemService(Context.STORAGE_SERVICE);
            if (Build.VERSION.SDK_INT >= 24 && sm != null) {
                for (StorageVolume v : sm.getStorageVolumes()) {
                    File d = volDir(v);
                    if (d != null && d.exists()) out.add(d);
                }
            }
        } catch (Throwable ignored) { }
        File[] st = new File("/storage").listFiles();
        if (st != null) for (File f : st) {
            String n = f.getName();
            if (n.equals("emulated") || n.equals("self") || n.equals("sdcard0")) continue;
            if (f.isDirectory() && f.canRead()) out.add(f);
        }
        File mnt = new File("/mnt/media_rw");
        File[] mm = mnt.listFiles();
        if (mm != null) for (File f : mm) if (f.isDirectory() && f.canRead()) out.add(f);
        return new ArrayList<>(out);
    }

    private static File volDir(StorageVolume v) {
        try {
            if (Build.VERSION.SDK_INT >= 30) return v.getDirectory();
            Object p = StorageVolume.class.getMethod("getPath").invoke(v);
            return p == null ? null : new File(p.toString());
        } catch (Throwable t) { return null; }
    }

    static JSONArray volumes(Context c) {
        JSONArray a = new JSONArray();
        File prim = Environment.getExternalStorageDirectory();
        StorageManager sm = (StorageManager) c.getSystemService(Context.STORAGE_SERVICE);
        for (File d : roots(c)) {
            try {
                JSONObject o = new JSONObject();
                boolean primary = d.equals(prim);
                String label = null;
                boolean removable = !primary;
                boolean usb = false;
                if (Build.VERSION.SDK_INT >= 24 && sm != null) {
                    try {
                        StorageVolume v = sm.getStorageVolume(d);
                        if (v != null) {
                            label = v.getDescription(c);
                            removable = v.isRemovable();
                            String s = String.valueOf(v.toString()).toLowerCase(Locale.ROOT);
                            usb = s.contains("usb");
                        }
                    } catch (Throwable ignored) { }
                }
                if (label != null && label.toLowerCase(Locale.ROOT).contains("usb")) usb = true;
                StatFs fs = new StatFs(d.getAbsolutePath());
                o.put("path", d.getAbsolutePath());
                o.put("label", label == null ? d.getName() : label);
                o.put("primary", primary);
                o.put("removable", removable);
                o.put("usb", usb);
                o.put("total", fs.getBlockCountLong() * fs.getBlockSizeLong());
                o.put("free", fs.getAvailableBlocksLong() * fs.getBlockSizeLong());
                o.put("write", canWriteDir(d));
                a.put(o);
            } catch (Throwable ignored) { }
        }
        return a;
    }

    static boolean canWriteDir(File d) {
        if (!d.canWrite()) return false;
        File t = new File(d, ".vf-w" + System.nanoTime());
        try {
            if (t.createNewFile()) { t.delete(); return true; }
        } catch (IOException ignored) { }
        return false;
    }

    static File rootOf(Context c, File f) {
        String p = f.getAbsolutePath();
        File best = null;
        for (File r : roots(c)) {
            String rp = r.getAbsolutePath();
            if ((p.equals(rp) || p.startsWith(rp + "/")) && (best == null || rp.length() > best.getAbsolutePath().length())) best = r;
        }
        return best;
    }

    // ---------------------------------------------------------------- список папки
    static JSONObject list(File dir, boolean hidden) throws Exception {
        JSONObject o = new JSONObject();
        o.put("path", dir.getAbsolutePath());
        File par = dir.getParentFile();
        o.put("parent", par == null ? JSONObject.NULL : par.getAbsolutePath());
        File[] fs = dir.listFiles();
        if (fs == null) { o.put("error", dir.exists() ? "denied" : "missing"); o.put("items", new JSONArray()); return o; }
        JSONArray a = new JSONArray();
        boolean counts = fs.length < 600;
        for (File f : fs) {
            String n = f.getName();
            boolean h = n.startsWith(".");
            if (h && !hidden) continue;
            if (n.equals(TRASH)) continue;
            a.put(item(f, counts));
        }
        o.put("items", a);
        o.put("write", dir.canWrite());
        return o;
    }

    static JSONObject item(File f, boolean count) throws Exception {
        JSONObject i = new JSONObject();
        boolean d = f.isDirectory();
        i.put("n", f.getName());
        i.put("p", f.getAbsolutePath());
        i.put("d", d);
        i.put("m", f.lastModified());
        if (d) {
            if (count) { String[] l = f.list(); i.put("k", l == null ? -1 : l.length); }
        } else {
            i.put("s", f.length());
            i.put("c", cat(f.getName()));
        }
        return i;
    }

    // ---------------------------------------------------------------- операции
    static final class Op {
        final String id; volatile boolean cancel;
        long total, done, lastEmit; int count, files; String cur = "";
        final Emit out;
        Op(String id, Emit out) { this.id = id; this.out = out; }
        void progress(boolean force) {
            long now = System.currentTimeMillis();
            if (!force && now - lastEmit < 200) return;
            lastEmit = now;
            try {
                JSONObject o = new JSONObject();
                o.put("id", id); o.put("state", "run"); o.put("total", total); o.put("done", done);
                o.put("files", files); o.put("count", count); o.put("cur", cur);
                out.emit(o);
            } catch (Exception ignored) { }
        }
        void end(String state, String err, Object result) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", id); o.put("state", state); o.put("total", total); o.put("done", done); o.put("files", files);
                if (err != null) o.put("error", err);
                if (result != null) o.put("result", result);
                out.emit(o);
            } catch (Exception ignored) { }
        }
        void check() throws IOException { if (cancel) throw new IOException("cancelled"); }
    }

    static File unique(File dir, String name) {
        File f = new File(dir, name);
        if (!f.exists()) return f;
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name, ex = dot > 0 ? name.substring(dot) : "";
        for (int i = 2; i < 10000; i++) {
            f = new File(dir, base + " (" + i + ")" + ex);
            if (!f.exists()) return f;
        }
        return new File(dir, base + " " + System.currentTimeMillis() + ex);
    }

    static long sizeOf(File f, Op op) {
        if (op != null && op.cancel) return 0;
        if (!f.isDirectory()) { if (op != null) op.files++; return f.length(); }
        long s = 0;
        File[] l = f.listFiles();
        if (l != null) for (File c : l) s += sizeOf(c, op);
        return s;
    }

    static boolean inside(File child, File parent) {
        String c = child.getAbsolutePath() + "/", p = parent.getAbsolutePath() + "/";
        return c.startsWith(p);
    }

    /** Копирование или перенос в папку dst. Возвращает новые пути. */
    static JSONArray copy(Op op, List<File> src, File dst, boolean move) throws IOException {
        JSONArray made = new JSONArray();
        if (!dst.isDirectory()) throw new IOException("no folder");
        for (File s : src) if (s.isDirectory() && inside(dst, s)) throw new IOException("into itself");
        for (File s : src) op.total += sizeOf(s, op);
        op.progress(true);
        for (File s : src) {
            op.check();
            File parent = s.getParentFile();
            if (move && parent != null && parent.equals(dst)) { made.put(s.getAbsolutePath()); continue; }
            File t = unique(dst, s.getName());
            if (move && s.renameTo(t)) {
                op.done += sizeOf(t, null);
                op.count++;
                op.progress(false);
                made.put(t.getAbsolutePath());
                continue;
            }
            copyRec(op, s, t);
            if (move) deleteRec(op, s, false);
            op.count++;
            made.put(t.getAbsolutePath());
        }
        return made;
    }

    private static void copyRec(Op op, File s, File t) throws IOException {
        op.check();
        if (s.isDirectory()) {
            if (!t.exists() && !t.mkdirs()) throw new IOException("mkdir " + t);
            File[] l = s.listFiles();
            if (l != null) for (File c : l) copyRec(op, c, new File(t, c.getName()));
            t.setLastModified(s.lastModified());
            return;
        }
        op.cur = s.getName();
        boolean ok = false;
        try (InputStream in = new FileInputStream(s); OutputStream out = new FileOutputStream(t)) {
            byte[] b = new byte[256 * 1024]; int r;
            while ((r = in.read(b)) > 0) {
                if (op.cancel) throw new IOException("cancelled");
                out.write(b, 0, r);
                op.done += r;
                op.progress(false);
            }
            ok = true;
        } finally {
            if (!ok) t.delete();
        }
        t.setLastModified(s.lastModified());
    }

    static void deleteRec(Op op, File f, boolean count) throws IOException {
        if (op != null) op.check();
        if (f.isDirectory()) {
            File[] l = f.listFiles();
            if (l != null) for (File c : l) deleteRec(op, c, false);
        } else if (op != null) { op.done += f.length(); op.cur = f.getName(); op.progress(false); }
        if (!f.delete() && f.exists()) throw new IOException("delete " + f.getName());
        if (count && op != null) op.count++;
    }

    static void delete(Op op, List<File> src) throws IOException {
        for (File s : src) op.total += sizeOf(s, op);
        for (File s : src) deleteRec(op, s, true);
    }

    // ---------------------------------------------------------------- корзина
    static File trashDir(Context c, File f) {
        File r = rootOf(c, f);
        if (r == null) r = Environment.getExternalStorageDirectory();
        return new File(r, TRASH);
    }

    static void trash(Context c, Op op, List<File> src) throws IOException {
        for (File s : src) op.total += sizeOf(s, op);
        for (File s : src) {
            op.check();
            File td = trashDir(c, s);
            File slot = new File(td, System.currentTimeMillis() + "-" + Integer.toHexString((int) (Math.random() * 0xFFFFFF)));
            if (!slot.mkdirs()) throw new IOException("trash");
            try (OutputStream o = new FileOutputStream(new File(slot, ".origin"))) { o.write(s.getAbsolutePath().getBytes("UTF-8")); }
            File t = new File(slot, s.getName());
            op.cur = s.getName();
            if (!s.renameTo(t)) {
                // другой раздел: копируем и удаляем
                copyRec(op, s, t);
                deleteRec(null, s, false);
            } else {
                op.done += sizeOf(t, null);
            }
            op.count++;
            op.progress(false);
        }
    }

    static JSONArray trashList(Context c) throws Exception {
        JSONArray a = new JSONArray();
        for (File r : roots(c)) {
            File td = new File(r, TRASH);
            File[] slots = td.listFiles();
            if (slots == null) continue;
            for (File slot : slots) {
                File[] in = slot.listFiles();
                if (in == null) continue;
                String origin = read(new File(slot, ".origin"), 4096);
                for (File f : in) {
                    if (f.getName().equals(".origin")) continue;
                    JSONObject i = item(f, true);
                    i.put("slot", slot.getAbsolutePath());
                    i.put("origin", origin == null ? "" : origin.trim());
                    long t = 0;
                    try { t = Long.parseLong(slot.getName().split("-")[0]); } catch (Exception ignored) { }
                    i.put("t", t);
                    if (f.isDirectory()) i.put("s", sizeOf(f, null));
                    a.put(i);
                }
            }
        }
        return a;
    }

    static void restore(Op op, List<File> slots) throws IOException {
        for (File slot : slots) {
            op.check();
            String origin = read(new File(slot, ".origin"), 4096);
            File[] in = slot.listFiles();
            if (origin == null || in == null) continue;
            File o = new File(origin.trim());
            File dir = o.getParentFile();
            if (dir != null && !dir.exists()) dir.mkdirs();
            for (File f : in) {
                if (f.getName().equals(".origin")) continue;
                File t = dir == null ? null : unique(dir, o.getName());
                if (t == null) continue;
                if (!f.renameTo(t)) { copyRec(op, f, t); deleteRec(null, f, false); }
                op.count++;
            }
            deleteRec(null, slot, false);
        }
    }

    /** Удаляет из корзины всё старше maxAgeMs (0 = всё). */
    static void purge(Context c, Op op, long maxAgeMs) throws IOException {
        long now = System.currentTimeMillis();
        for (File r : roots(c)) {
            File[] slots = new File(r, TRASH).listFiles();
            if (slots == null) continue;
            for (File slot : slots) {
                long t = 0;
                try { t = Long.parseLong(slot.getName().split("-")[0]); } catch (Exception ignored) { }
                if (maxAgeMs == 0 || now - t > maxAgeMs) { deleteRec(op, slot, false); if (op != null) op.count++; }
            }
        }
    }

    // ---------------------------------------------------------------- ZIP
    static File zip(Op op, List<File> src, File out) throws IOException {
        for (File s : src) op.total += sizeOf(s, op);
        boolean ok = false;
        try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(out)))) {
            for (File s : src) zipRec(op, z, s, s.getName());
            ok = true;
        } finally {
            if (!ok) out.delete();
        }
        return out;
    }

    private static void zipRec(Op op, ZipOutputStream z, File f, String name) throws IOException {
        op.check();
        if (f.isDirectory()) {
            z.putNextEntry(new ZipEntry(name + "/"));
            z.closeEntry();
            File[] l = f.listFiles();
            if (l != null) for (File c : l) zipRec(op, z, c, name + "/" + c.getName());
            return;
        }
        op.cur = f.getName();
        ZipEntry e = new ZipEntry(name);
        e.setTime(f.lastModified());
        z.putNextEntry(e);
        try (InputStream in = new BufferedInputStream(new FileInputStream(f))) {
            byte[] b = new byte[128 * 1024]; int r;
            while ((r = in.read(b)) > 0) { op.check(); z.write(b, 0, r); op.done += r; op.progress(false); }
        }
        z.closeEntry();
        op.count++;
    }

    static File unzip(Op op, File zf, File dstParent) throws IOException {
        String base = zf.getName();
        int d = base.lastIndexOf('.');
        if (d > 0) base = base.substring(0, d);
        File dst = unique(dstParent, base);
        if (!dst.mkdirs()) throw new IOException("mkdir");
        String root = dst.getCanonicalPath() + File.separator;
        boolean ok = false;
        try (ZipFile z = new ZipFile(zf)) {
            Enumeration<? extends ZipEntry> en = z.entries();
            while (en.hasMoreElements()) { ZipEntry e = en.nextElement(); if (e.getSize() > 0) op.total += e.getSize(); }
            en = z.entries();
            while (en.hasMoreElements()) {
                op.check();
                ZipEntry e = en.nextElement();
                File t = new File(dst, e.getName());
                if (!(t.getCanonicalPath() + (e.isDirectory() ? File.separator : "")).startsWith(root)) continue; // защита от «../»
                if (e.isDirectory()) { t.mkdirs(); continue; }
                File p = t.getParentFile();
                if (p != null) p.mkdirs();
                op.cur = t.getName();
                try (InputStream in = z.getInputStream(e); OutputStream o = new BufferedOutputStream(new FileOutputStream(t))) {
                    byte[] b = new byte[128 * 1024]; int r;
                    while ((r = in.read(b)) > 0) { op.check(); o.write(b, 0, r); op.done += r; op.progress(false); }
                }
                if (e.getTime() > 0) t.setLastModified(e.getTime());
                op.count++;
            }
            ok = true;
        } finally {
            if (!ok) deleteRec(null, dst, false);
        }
        return dst;
    }

    static JSONArray zipList(File zf, int max) throws IOException {
        JSONArray a = new JSONArray();
        try (ZipFile z = new ZipFile(zf)) {
            Enumeration<? extends ZipEntry> en = z.entries();
            while (en.hasMoreElements() && a.length() < max) {
                ZipEntry e = en.nextElement();
                try {
                    JSONObject o = new JSONObject();
                    o.put("n", e.getName()); o.put("s", e.getSize()); o.put("d", e.isDirectory());
                    a.put(o);
                } catch (Exception ignored) { }
            }
        }
        return a;
    }

    // ---------------------------------------------------------------- поиск
    static boolean skip(File d) {
        String p = d.getAbsolutePath();
        return p.endsWith("/Android/data") || p.endsWith("/Android/obb") || d.getName().equals(TRASH);
    }

    static void search(Op op, File root, String q, String cat, boolean hidden) throws Exception {
        String ql = q.toLowerCase(Locale.ROOT).trim();
        ArrayDeque<File> dq = new ArrayDeque<>();
        dq.add(root);
        JSONArray batch = new JSONArray();
        long last = System.currentTimeMillis();
        int found = 0;
        while (!dq.isEmpty() && found < 3000) {
            op.check();
            File d = dq.poll();
            File[] l = d.listFiles();
            if (l == null) continue;
            for (File f : l) {
                String n = f.getName();
                if (!hidden && n.startsWith(".")) continue;
                boolean dir = f.isDirectory();
                if (dir && !skip(f)) dq.add(f);
                boolean nameOk = ql.isEmpty() || n.toLowerCase(Locale.ROOT).contains(ql);
                boolean catOk = cat == null || cat.isEmpty() || (!dir && cat.equals(cat(n)));
                if (nameOk && catOk && !(ql.isEmpty() && dir)) {
                    batch.put(item(f, false));
                    found++;
                }
            }
            op.files++;
            long now = System.currentTimeMillis();
            if (batch.length() > 0 && (now - last > 300 || batch.length() >= 200)) {
                last = now;
                JSONObject o = new JSONObject();
                o.put("id", op.id); o.put("state", "run"); o.put("items", batch); o.put("dirs", op.files);
                op.out.emit(o);
                batch = new JSONArray();
            }
        }
        JSONObject o = new JSONObject();
        o.put("id", op.id); o.put("state", "done"); o.put("items", batch); o.put("dirs", op.files); o.put("limit", found >= 3000);
        op.out.emit(o);
    }

    // ---------------------------------------------------------------- анализ памяти
    static JSONObject scan(Op op, File root) throws Exception {
        final String[] cats = {"img", "vid", "aud", "doc", "apk", "zip", "txt", "other"};
        long[] size = new long[cats.length];
        int[] cnt = new int[cats.length];
        PriorityQueue<File> big = new PriorityQueue<>(40, new Comparator<File>() {
            public int compare(File a, File b) { return Long.compare(a.length(), b.length()); }
        });
        PriorityQueue<File> recent = new PriorityQueue<>(80, new Comparator<File>() {
            public int compare(File a, File b) { return Long.compare(a.lastModified(), b.lastModified()); }
        });
        List<File> apks = new ArrayList<>();
        ArrayDeque<File> dq = new ArrayDeque<>();
        dq.add(root);
        long dirs = 0;
        while (!dq.isEmpty()) {
            op.check();
            File d = dq.poll();
            File[] l = d.listFiles();
            if (l == null) continue;
            dirs++;
            boolean hiddenDir = d.getName().startsWith(".");
            for (File f : l) {
                if (f.isDirectory()) { if (!skip(f)) dq.add(f); continue; }
                String c = cat(f.getName());
                int i = Arrays.asList(cats).indexOf(c);
                long s = f.length();
                size[i] += s; cnt[i]++;
                boolean visible = !hiddenDir && !f.getName().startsWith(".") && !f.getAbsolutePath().contains("/.");
                if (visible) { big.add(f); if (big.size() > 30) big.poll(); }
                if (visible && !f.getAbsolutePath().contains("/Android/")) {
                    recent.add(f); if (recent.size() > 60) recent.poll();
                }
                if (c.equals("apk")) apks.add(f);
            }
            if (dirs % 50 == 0) { op.files = (int) dirs; op.progress(false); }
        }
        JSONObject o = new JSONObject();
        JSONObject cs = new JSONObject();
        for (int i = 0; i < cats.length; i++) { JSONObject x = new JSONObject(); x.put("s", size[i]); x.put("n", cnt[i]); cs.put(cats[i], x); }
        o.put("cats", cs);
        o.put("big", sorted(big, true, false));
        o.put("recent", sorted(recent, false, true));
        JSONArray ap = new JSONArray();
        Collections.sort(apks, new Comparator<File>() { public int compare(File a, File b) { return Long.compare(b.lastModified(), a.lastModified()); } });
        for (File f : apks) ap.put(item(f, false));
        o.put("apks", ap);
        o.put("root", root.getAbsolutePath());
        o.put("time", System.currentTimeMillis());
        return o;
    }

    private static JSONArray sorted(PriorityQueue<File> q, boolean bySize, boolean byTime) throws Exception {
        List<File> l = new ArrayList<>(q);
        Collections.sort(l, bySize ? new Comparator<File>() { public int compare(File a, File b) { return Long.compare(b.length(), a.length()); } }
                : new Comparator<File>() { public int compare(File a, File b) { return Long.compare(b.lastModified(), a.lastModified()); } });
        JSONArray a = new JSONArray();
        for (File f : l) a.put(item(f, false));
        return a;
    }

    // ---------------------------------------------------------------- текст
    static String read(File f, int max) {
        if (!f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) Math.min(max, Math.max(0, f.length()))];
            int n = 0, r;
            while (n < b.length && (r = in.read(b, n, b.length - n)) > 0) n += r;
            return new String(b, 0, n, "UTF-8");
        } catch (Exception e) { return null; }
    }

    static boolean write(File f, String s) {
        File tmp = new File(f.getParentFile(), "." + f.getName() + ".vf-tmp");
        try (OutputStream o = new FileOutputStream(tmp)) {
            o.write(s.getBytes("UTF-8"));
        } catch (Exception e) { tmp.delete(); return false; }
        if (f.exists() && !f.delete()) { tmp.delete(); return false; }
        return tmp.renameTo(f);
    }

    static String cleanName(String n) {
        if (n == null) return "";
        n = n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (n.equals(".") || n.equals("..")) return "";
        return n.length() > 200 ? n.substring(0, 200) : n;
    }
}
