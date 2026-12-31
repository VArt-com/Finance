package com.orgva.files;

import android.content.Context;
import android.content.res.AssetManager;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * «Доступ по Wi-Fi»: маленький веб-сервер в домашней сети. С телефона или компьютера открываешь адрес
 * (или сканируешь QR) — видишь папки устройства, скачиваешь и загружаешь файлы. Без интернета и без облака.
 * Вход только по секретному коду в адресе; работает, пока включён на экране.
 */
final class Net {
    interface Listener { void onUpload(String path); }

    private final Context ctx;
    private final Listener listener;
    private ServerSocket ss;
    private ExecutorService pool;
    volatile boolean running;
    String token, url;
    int port;

    Net(Context c, Listener l) { ctx = c.getApplicationContext(); listener = l; }

    synchronized String start() throws IOException {
        if (running) return url;
        SecureRandom r = new SecureRandom();
        String abc = "abcdefghjkmnpqrstuvwxyz23456789";
        StringBuilder t = new StringBuilder();
        for (int i = 0; i < 8; i++) t.append(abc.charAt(r.nextInt(abc.length())));
        token = t.toString();
        IOException last = null;
        for (port = 8833; port < 8843; port++) {
            try { ss = new ServerSocket(port); last = null; break; } catch (IOException e) { last = e; }
        }
        if (last != null) throw last;
        String ip = ip();
        url = "http://" + (ip == null ? "127.0.0.1" : ip) + ":" + port + "/?k=" + token;
        running = true;
        pool = Executors.newFixedThreadPool(6);
        Thread th = new Thread(new Runnable() { public void run() { loop(); } }, "vf-net");
        th.setDaemon(true);
        th.start();
        return url;
    }

    synchronized void stop() {
        running = false;
        try { if (ss != null) ss.close(); } catch (IOException ignored) { }
        if (pool != null) pool.shutdownNow();
        ss = null;
    }

    static String ip() {
        String fallback = null;
        try {
            List<NetworkInterface> l = Collections.list(NetworkInterface.getNetworkInterfaces());
            for (NetworkInterface ni : l) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String n = ni.getName().toLowerCase(Locale.ROOT);
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    String s = a.getHostAddress();
                    if (n.startsWith("wlan") || n.startsWith("eth") || n.startsWith("ap") || n.startsWith("swlan")) return s;
                    if (fallback == null && a.isSiteLocalAddress()) fallback = s;
                }
            }
        } catch (Exception ignored) { }
        return fallback;
    }

    private void loop() {
        while (running) {
            try {
                final Socket s = ss.accept();
                pool.execute(new Runnable() { public void run() { handle(s); } });
            } catch (Exception e) {
                if (!running) break;
            }
        }
    }

    // ------------------------------------------------------------------ HTTP
    private void handle(Socket s) {
        try {
            s.setSoTimeout(60000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            String line = readLine(in);
            if (line == null) { s.close(); return; }
            String[] rq = line.split(" ");
            if (rq.length < 2) { s.close(); return; }
            String method = rq[0], target = rq[1];
            Map<String, String> h = new HashMap<>();
            String hl;
            while ((hl = readLine(in)) != null && !hl.isEmpty()) {
                int c = hl.indexOf(':');
                if (c > 0) h.put(hl.substring(0, c).trim().toLowerCase(Locale.ROOT), hl.substring(c + 1).trim());
            }
            String path = target, query = "";
            int q = target.indexOf('?');
            if (q >= 0) { path = target.substring(0, q); query = target.substring(q + 1); }
            Map<String, String> qs = parseQuery(query);
            String cookie = h.get("cookie");
            boolean authed = token.equals(qs.get("k")) || (cookie != null && cookie.contains("vfk=" + token));
            if (!authed) {
                send(out, 403, "text/html; charset=utf-8", page403().getBytes("UTF-8"), null);
                s.close();
                return;
            }
            route(method, path, qs, h, in, out);
            out.flush();
            s.close();
        } catch (Exception e) {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    private void route(String method, String path, Map<String, String> qs, Map<String, String> h, InputStream in, OutputStream out) throws Exception {
        if (path.equals("/") || path.equals("/index.html")) {
            byte[] b = asset("share.html");
            send(out, 200, "text/html; charset=utf-8", b, "Set-Cookie: vfk=" + token + "; Path=/; HttpOnly; SameSite=Strict\r\nCache-Control: no-store\r\n");
            return;
        }
        if (path.equals("/qrcode.js")) { send(out, 200, "application/javascript", asset("qrcode.js"), null); return; }
        if (path.equals("/api/roots")) { json(out, new JSONObject().put("roots", Fs.volumes(ctx)).put("device", android.os.Build.MODEL)); return; }
        if (path.equals("/api/list")) {
            File d = allowed(qs.get("p"));
            if (d == null || !d.isDirectory()) { send(out, 404, "text/plain", "no".getBytes(), null); return; }
            json(out, Fs.list(d, false));
            return;
        }
        if (path.equals("/dl")) {
            File f = allowed(qs.get("p"));
            if (f == null || !f.isFile()) { send(out, 404, "text/plain", "no".getBytes(), null); return; }
            streamFile(out, f, h.get("range"), "1".equals(qs.get("v")));
            return;
        }
        if (path.equals("/up") && (method.equals("PUT") || method.equals("POST"))) {
            File d = allowed(qs.get("d"));
            String name = Fs.cleanName(qs.get("n"));
            long len = -1;
            try { len = Long.parseLong(h.get("content-length")); } catch (Exception ignored) { }
            if (d == null || !d.isDirectory() || name.isEmpty() || len < 0) { send(out, 400, "text/plain", "bad".getBytes(), null); return; }
            File t = Fs.unique(d, name);
            boolean ok = false;
            try (OutputStream o = new FileOutputStream(t)) {
                byte[] b = new byte[256 * 1024];
                long left = len;
                while (left > 0) {
                    int r = in.read(b, 0, (int) Math.min(b.length, left));
                    if (r < 0) break;
                    o.write(b, 0, r);
                    left -= r;
                }
                ok = left == 0;
            } catch (IOException e) { ok = false; }
            if (!ok) { t.delete(); send(out, 500, "text/plain", "fail".getBytes(), null); return; }
            if (listener != null) listener.onUpload(t.getAbsolutePath());
            json(out, new JSONObject().put("ok", true).put("path", t.getAbsolutePath()).put("name", t.getName()));
            return;
        }
        if (path.equals("/mkdir") && method.equals("POST")) {
            File d = allowed(qs.get("d"));
            String name = Fs.cleanName(qs.get("n"));
            if (d == null || name.isEmpty()) { send(out, 400, "text/plain", "bad".getBytes(), null); return; }
            File t = new File(d, name);
            boolean ok = t.isDirectory() || t.mkdirs();
            json(out, new JSONObject().put("ok", ok));
            return;
        }
        send(out, 404, "text/plain", "not found".getBytes(), null);
    }

    /** Путь разрешён, только если он внутри одного из томов (память, флешка, SD). */
    private File allowed(String p) {
        if (p == null || p.isEmpty()) return null;
        try {
            File f = new File(p).getCanonicalFile();
            for (File r : Fs.roots(ctx)) {
                String rp = r.getCanonicalPath();
                String fp = f.getPath();
                if (fp.equals(rp) || fp.startsWith(rp + "/")) {
                    if (fp.contains("/" + Fs.TRASH)) return null;
                    return f;
                }
            }
        } catch (IOException ignored) { }
        return null;
    }

    private void streamFile(OutputStream out, File f, String range, boolean inline) throws IOException {
        long len = f.length(), from = 0, to = len - 1;
        boolean partial = false;
        if (range != null && range.startsWith("bytes=")) {
            try {
                String[] p = range.substring(6).split("-", 2);
                if (!p[0].isEmpty()) from = Long.parseLong(p[0]);
                if (p.length > 1 && !p[1].isEmpty()) to = Long.parseLong(p[1]);
                if (from <= to && to < len) partial = true; else { from = 0; to = len - 1; }
            } catch (Exception ignored) { from = 0; to = len - 1; }
        }
        long n = len == 0 ? 0 : to - from + 1;
        StringBuilder hd = new StringBuilder();
        hd.append("HTTP/1.1 ").append(partial ? "206 Partial Content" : "200 OK").append("\r\n");
        hd.append("Content-Type: ").append(Fs.mime(f.getName())).append("\r\n");
        hd.append("Content-Length: ").append(n).append("\r\n");
        hd.append("Accept-Ranges: bytes\r\n");
        if (partial) hd.append("Content-Range: bytes ").append(from).append('-').append(to).append('/').append(len).append("\r\n");
        String enc = URLEncoder.encode(f.getName(), "UTF-8").replace("+", "%20");
        hd.append("Content-Disposition: ").append(inline ? "inline" : "attachment").append("; filename*=UTF-8''").append(enc).append("\r\n");
        hd.append("Connection: close\r\n\r\n");
        out.write(hd.toString().getBytes("UTF-8"));
        try (InputStream in = new FileInputStream(f)) {
            long sk = from;
            while (sk > 0) { long k = in.skip(sk); if (k <= 0) break; sk -= k; }
            byte[] b = new byte[256 * 1024];
            long left = n;
            while (left > 0) {
                int r = in.read(b, 0, (int) Math.min(b.length, left));
                if (r < 0) break;
                out.write(b, 0, r);
                left -= r;
            }
        }
    }

    private void json(OutputStream out, JSONObject o) throws IOException {
        send(out, 200, "application/json; charset=utf-8", o.toString().getBytes("UTF-8"), "Cache-Control: no-store\r\n");
    }

    private static void send(OutputStream out, int code, String type, byte[] body, String extra) throws IOException {
        String st = code == 200 ? "OK" : code == 403 ? "Forbidden" : code == 404 ? "Not Found" : code == 400 ? "Bad Request" : "Error";
        String hd = "HTTP/1.1 " + code + " " + st + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\n"
                + (extra == null ? "" : extra) + "Connection: close\r\n\r\n";
        out.write(hd.getBytes("UTF-8"));
        out.write(body);
    }

    private byte[] asset(String name) throws IOException {
        AssetManager am = ctx.getAssets();
        try (InputStream in = am.open(name)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384]; int r;
            while ((r = in.read(b)) > 0) o.write(b, 0, r);
            return o.toByteArray();
        }
    }

    private static String page403() {
        return "<!doctype html><meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:24px;background:#F3ECE0'>"
                + "<h2>VArt Files</h2><p>Нужен адрес с кодом. Откройте «Доступ по Wi-Fi» на устройстве и отсканируйте QR.</p>"
                + "<p>Need the address with the code. Open “Wi-Fi access” on the device and scan the QR.</p></body>";
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) >= 0) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 16384) return null;
        }
        if (c < 0 && b.size() == 0) return null;
        return b.toString("UTF-8");
    }

    private static Map<String, String> parseQuery(String q) {
        Map<String, String> m = new HashMap<>();
        if (q == null || q.isEmpty()) return m;
        for (String p : q.split("&")) {
            int e = p.indexOf('=');
            try {
                if (e > 0) m.put(URLDecoder.decode(p.substring(0, e), "UTF-8"), URLDecoder.decode(p.substring(e + 1), "UTF-8"));
                else m.put(URLDecoder.decode(p, "UTF-8"), "");
            } catch (Exception ignored) { }
        }
        return m;
    }
}
