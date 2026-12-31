package com.orgva.browser;

import android.content.Context;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/** Блокировка рекламы и слежки по списку адресов (StevenBlack/hosts, MIT). */
final class AdBlock {
    static final String LIST_URL = "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts";
    private static volatile Set<String> hosts = Collections.emptySet();

    static int size() { return hosts.size(); }

    /** Загружает список в фоне: сначала обновлённый (если есть), иначе встроенный. */
    static void load(final Context c) {
        new Thread(new Runnable() { public void run() {
            HashSet<String> s = new HashSet<>(110000);
            File f = new File(c.getFilesDir(), "hosts.txt");
            boolean ok = false;
            if (f.exists()) {
                try { readDomains(new FileInputStream(f), s); ok = s.size() > 20000; } catch (Exception ignored) { }
            }
            if (!ok) {
                s.clear();
                try { readDomains(c.getAssets().open("hosts.txt"), s); } catch (Exception ignored) { }
            }
            try { readDomains(c.getAssets().open("extra.txt"), s); } catch (Exception ignored) { }
            hosts = s;
        }}, "adblock-load").start();
    }

    private static void readDomains(InputStream in, Set<String> out) throws Exception {
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"), 65536);
        String line;
        while ((line = r.readLine()) != null) {
            String d = parse(line);
            if (d != null) out.add(d);
        }
        r.close();
    }

    /** Понимает строки «0.0.0.0 домен», «127.0.0.1 домен» и просто «домен». */
    static String parse(String line) {
        int h = line.indexOf('#');
        if (h >= 0) line = line.substring(0, h);
        line = line.trim();
        if (line.isEmpty()) return null;
        String[] p = line.split("\\s+");
        String d;
        if (p.length >= 2 && (p[0].equals("0.0.0.0") || p[0].equals("127.0.0.1"))) d = p[1];
        else if (p.length == 1) d = p[0];
        else return null;
        d = d.toLowerCase();
        if (d.indexOf('.') < 0 || d.equals("0.0.0.0") || d.endsWith(".localdomain") || d.equals("local")) return null;
        return d;
    }

    /** true, если адрес или любой его родительский домен есть в списке. */
    static boolean blocked(String host) {
        if (host == null) return false;
        Set<String> s = hosts;
        if (s.isEmpty()) return false;
        String x = host.toLowerCase();
        while (true) {
            if (s.contains(x)) return true;
            int i = x.indexOf('.');
            if (i < 0) return false;
            x = x.substring(i + 1);
            if (x.indexOf('.') < 0) return false; // не блокируем целую зону вроде «com»
        }
    }

    /** Скачивает свежий список. Возвращает число адресов или -1. Вызывать не в главном потоке. */
    static int update(Context c) {
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(LIST_URL).openConnection();
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            if (con.getResponseCode() != 200) return -1;
            HashSet<String> s = new HashSet<>(110000);
            readDomains(con.getInputStream(), s);
            if (s.size() < 20000) return -1;
            File tmp = new File(c.getFilesDir(), "hosts.tmp");
            Writer w = new OutputStreamWriter(new FileOutputStream(tmp), "UTF-8");
            for (String d : s) { w.write(d); w.write('\n'); }
            w.close();
            File f = new File(c.getFilesDir(), "hosts.txt");
            if (!tmp.renameTo(f)) return -1;
            try { readDomains(c.getAssets().open("extra.txt"), s); } catch (Exception ignored) { }
            hosts = s;
            return s.size();
        } catch (Exception e) {
            return -1;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    /** Прячет рекламные блоки, которые идут с того же сайта. */
    static final String CSS =
            ".adsbygoogle,ins.adsbygoogle,[id^=\"google_ads_iframe\"],[id^=\"div-gpt-ad\"],[id^=\"gpt-ad\"],[data-google-query-id],"
            + "iframe[src*=\"doubleclick.net\"],iframe[src*=\"googlesyndication.com\"],iframe[id^=\"google_ads_\"],"
            + "[id^=\"taboola-\"],.trc_rbox_container,.OUTBRAIN,.ob-widget,[data-ad-slot],[data-ad-unit],[data-adunit],"
            + ".ad-container,.ad-wrapper,.ad-banner,.ad-slot,.adslot,.adbox,.ad-box,.advertisement,.advertising,.sponsored-ad,"
            + "#tads,#tadsb,#bottomads,[aria-label=\"Advertisement\"],[aria-label=\"Реклама\"],[aria-label=\"פרסומת\"],"
            + ".yandex-adv,[id^=\"yandex_rtb\"],[id^=\"adfox_\"],"
            + "ytd-ad-slot-renderer,ytd-promoted-sparkles-web-renderer,ytd-in-feed-ad-layout-renderer,ytm-promoted-sparkles-web-renderer,"
            + "ad-slot-renderer,ytm-companion-ad-renderer,#player-ads,.ytp-ad-overlay-container"
            + "{display:none!important}";

    static final String CSS_JS = "(function(){try{if(document.getElementById('vartb-css'))return;var s=document.createElement('style');"
            + "s.id='vartb-css';s.textContent=" + jsString(CSS) + ";(document.head||document.documentElement).appendChild(s);}catch(e){}})();";

    static String jsString(String s) {
        StringBuilder b = new StringBuilder("'");
        for (char ch : s.toCharArray()) {
            if (ch == '\'' || ch == '\\') b.append('\\');
            b.append(ch);
        }
        return b.append('\'').toString();
    }
}
