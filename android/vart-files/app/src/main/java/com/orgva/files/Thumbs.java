package com.orgva.files;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadataRetriever;
import android.media.ThumbnailUtils;
import android.provider.MediaStore;
import android.util.LruCache;

import java.io.ByteArrayOutputStream;
import java.io.File;

/** Миниатюры: фото, кадр из видео, обложка песни, значок APK. Кэш в памяти. */
final class Thumbs {
    private static final LruCache<String, byte[]> CACHE = new LruCache<String, byte[]>(24 * 1024 * 1024) {
        @Override protected int sizeOf(String k, byte[] v) { return v.length; }
    };

    /** Возвращает {bytes, "image/jpeg"|"image/png"} или null. */
    static Object[] get(Context c, File f, int px) {
        String key = f.getAbsolutePath() + "|" + f.lastModified() + "|" + px;
        byte[] b = CACHE.get(key);
        String cat = Fs.cat(f.getName());
        String type = cat.equals("apk") ? "image/png" : "image/jpeg";
        if (b != null) return new Object[]{b, type};
        Bitmap bm = null;
        try {
            switch (cat) {
                case "img": bm = image(f, px); break;
                case "vid": bm = ThumbnailUtils.createVideoThumbnail(f.getAbsolutePath(), MediaStore.Images.Thumbnails.MINI_KIND); break;
                case "aud": bm = audio(f, px); break;
                case "apk": bm = apk(c, f, px); break;
                default: return null;
            }
        } catch (Throwable t) { bm = null; }
        if (bm == null) return null;
        bm = fit(bm, px);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        bm.compress(cat.equals("apk") ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 82, o);
        b = o.toByteArray();
        CACHE.put(key, b);
        return new Object[]{b, type};
    }

    private static Bitmap image(File f, int px) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        if (o.outWidth <= 0) return null;
        int s = 1;
        while (o.outWidth / (s * 2) >= px && o.outHeight / (s * 2) >= px) s *= 2;
        o = new BitmapFactory.Options();
        o.inSampleSize = s;
        o.inPreferredConfig = Bitmap.Config.RGB_565;
        Bitmap bm = BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        return bm == null ? null : rotate(bm, f);
    }

    private static Bitmap rotate(Bitmap bm, File f) {
        try {
            android.media.ExifInterface e = new android.media.ExifInterface(f.getAbsolutePath());
            int or = e.getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1);
            int deg = or == 6 ? 90 : or == 3 ? 180 : or == 8 ? 270 : 0;
            if (deg == 0) return bm;
            android.graphics.Matrix m = new android.graphics.Matrix();
            m.postRotate(deg);
            return Bitmap.createBitmap(bm, 0, 0, bm.getWidth(), bm.getHeight(), m, true);
        } catch (Throwable t) { return bm; }
    }

    private static Bitmap audio(File f, int px) {
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(f.getAbsolutePath());
            byte[] art = r.getEmbeddedPicture();
            if (art == null) return null;
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inSampleSize = 2;
            return BitmapFactory.decodeByteArray(art, 0, art.length, o);
        } catch (Throwable t) { return null; }
        finally { try { r.release(); } catch (Throwable ignored) { } }
    }

    static Bitmap apk(Context c, File f, int px) {
        PackageManager pm = c.getPackageManager();
        PackageInfo pi = pm.getPackageArchiveInfo(f.getAbsolutePath(), 0);
        if (pi == null || pi.applicationInfo == null) return null;
        ApplicationInfo ai = pi.applicationInfo;
        ai.sourceDir = f.getAbsolutePath();
        ai.publicSourceDir = f.getAbsolutePath();
        Drawable d = ai.loadIcon(pm);
        return draw(d, px);
    }

    static Bitmap draw(Drawable d, int px) {
        if (d == null) return null;
        if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) return ((BitmapDrawable) d).getBitmap();
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        d.setBounds(0, 0, px, px);
        d.draw(cv);
        return b;
    }

    private static Bitmap fit(Bitmap bm, int px) {
        int w = bm.getWidth(), h = bm.getHeight();
        if (w <= px * 1.5 && h <= px * 1.5) return bm;
        float k = Math.min(px * 1.5f / w, px * 1.5f / h);
        return Bitmap.createScaledBitmap(bm, Math.max(1, (int) (w * k)), Math.max(1, (int) (h * k)), true);
    }
}
