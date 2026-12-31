package com.orgva.browser;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;

/** Курсор-стрелка для управления сайтами с пульта. */
final class CursorView extends View {
    float x = -1, y = -1;
    boolean pressed;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), stroke = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path arrow = new Path();
    private final float d;

    CursorView(Context c) {
        super(c);
        d = c.getResources().getDisplayMetrics().density;
        fill.setColor(0xFFFFFFFF);
        stroke.setColor(0xFF141414);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2.5f * d);
        stroke.setStrokeJoin(Paint.Join.ROUND);
        ring.setColor(0xCCFFD23F);
        // классическая стрелка, острие в точке (0,0)
        float s = d * 1.35f;
        arrow.moveTo(0, 0);
        arrow.lineTo(0, 20 * s);
        arrow.lineTo(5 * s, 15.5f * s);
        arrow.lineTo(8.5f * s, 23 * s);
        arrow.lineTo(11.5f * s, 21.6f * s);
        arrow.lineTo(8f * s, 14.3f * s);
        arrow.lineTo(14.5f * s, 14.3f * s);
        arrow.close();
        setWillNotDraw(false);
    }

    @Override protected void onDraw(Canvas c) {
        if (x < 0) return;
        c.save();
        c.translate(x, y);
        c.drawCircle(0, 0, (pressed ? 18 : 11) * d, ring);
        c.drawPath(arrow, fill);
        c.drawPath(arrow, stroke);
        c.restore();
    }
}
