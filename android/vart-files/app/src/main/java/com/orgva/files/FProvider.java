package com.orgva.files;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Отдаёт файл другому приложению (плеер, установщик, «Поделиться») по content://, только на чтение. */
public class FProvider extends ContentProvider {
    static final String AUTH = "com.orgva.files.fp";

    static Uri uriFor(File f) {
        return new Uri.Builder().scheme("content").authority(AUTH).appendPath("f").appendQueryParameter("p", f.getAbsolutePath()).build();
    }

    private static File fileOf(Uri u) throws FileNotFoundException {
        String p = u.getQueryParameter("p");
        if (p == null) throw new FileNotFoundException();
        File f = new File(p);
        if (!f.isFile()) throw new FileNotFoundException(p);
        return f;
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public String getType(Uri uri) {
        try { return Fs.mime(fileOf(uri).getName()); } catch (Exception e) { return "application/octet-stream"; }
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (mode != null && mode.contains("w")) throw new FileNotFoundException("read only");
        return ParcelFileDescriptor.open(fileOf(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri uri, String[] proj, String sel, String[] args, String sort) {
        File f;
        try { f = fileOf(uri); } catch (Exception e) { return null; }
        if (proj == null) proj = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(proj, 1);
        Object[] row = new Object[proj.length];
        for (int i = 0; i < proj.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(proj[i])) row[i] = f.getName();
            else if (OpenableColumns.SIZE.equals(proj[i])) row[i] = f.length();
            else if ("_data".equals(proj[i])) row[i] = f.getAbsolutePath();
            else if ("mime_type".equals(proj[i])) row[i] = Fs.mime(f.getName());
        }
        c.addRow(row);
        return c;
    }

    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }

}
