package com.orgva.send;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

/** Ответ системного установщика: показать окно подтверждения или результат. */
public class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        android.util.Log.i("VArtSend", "install status " + st + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { c.startActivity(confirm); } catch (Exception e) {
                    Toast.makeText(c, "Откройте файл через файловый менеджер: Загрузки → VArt Send.", Toast.LENGTH_LONG).show();
                }
            }
        } else if (st == PackageInstaller.STATUS_SUCCESS) {
            Toast.makeText(c, "Приложение установлено ✓", Toast.LENGTH_LONG).show();
        } else if (st == PackageInstaller.STATUS_FAILURE_CONFLICT || st == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE) {
            Toast.makeText(c, "Не установлено: на устройстве уже стоит версия с другой подписью или оно не подходит. Удалите старую версию и повторите.", Toast.LENGTH_LONG).show();
        } else if (st == PackageInstaller.STATUS_FAILURE_ABORTED) {
            // пользователь нажал «Отмена»
        } else {
            String m = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            Toast.makeText(c, "Не установлено" + (m == null ? "" : ": " + m), Toast.LENGTH_LONG).show();
        }
    }
}
