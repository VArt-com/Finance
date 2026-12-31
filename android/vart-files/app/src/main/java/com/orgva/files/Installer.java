package com.orgva.files;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** Установка APK через системный установщик (сессия PackageInstaller, как в Chrome). */
final class Installer {
    interface Fail { void run(); }

    /** "ok" | "perm" (нужно разрешить установку из этого приложения) | "bad" (файл не APK или повреждён). */
    static String install(final Context c, String path, final Fail onFail) {
        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) return "perm";
        final File f = new File(path);
        final PackageInfo pi = c.getPackageManager().getPackageArchiveInfo(path, 0);
        if (pi == null) return "bad";
        new Thread(new Runnable() { public void run() {
            try {
                PackageInstaller inst = c.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(pi.packageName);
                p.setSize(f.length());
                int sid = inst.createSession(p);
                PackageInstaller.Session s = inst.openSession(sid);
                try (InputStream in = new FileInputStream(f); OutputStream os = s.openWrite("app.apk", 0, f.length())) {
                    byte[] b = new byte[256 * 1024]; int r;
                    while ((r = in.read(b)) > 0) os.write(b, 0, r);
                    s.fsync(os);
                }
                Intent cb = new Intent(c, InstallReceiver.class);
                int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                s.commit(PendingIntent.getBroadcast(c, sid, cb, fl).getIntentSender());
                s.close();
                Log.i(MainActivity.TAG, "install session " + sid + " " + pi.packageName);
            } catch (Exception e) {
                Log.w(MainActivity.TAG, "install failed", e);
                if (onFail != null) onFail.run();
            }
        }}, "install").start();
        return "ok";
    }
}
