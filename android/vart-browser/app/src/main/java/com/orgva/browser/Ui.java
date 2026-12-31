package com.orgva.browser;

import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;

/** Фоны кнопок в стиле «Яркий журнал»: бумага, толстая чёрная рамка, жёлтый фокус. */
final class Ui {
    static final int PAPER = 0xFFF3ECE0, PAPER2 = 0xFFFFFAF0, INK = 0xFF141414, RED = 0xFFFF4B2B,
            YELLOW = 0xFFFFD23F, BLUE = 0xFF2F4BFF, MINT = 0xFF3DDC97;

    static GradientDrawable box(int fill, int strokeColor, float strokeW, float radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(radius);
        if (strokeW > 0) g.setStroke(Math.round(strokeW), strokeColor);
        return g;
    }

    static Drawable button(float dp, int normalFill, float radius) {
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_pressed}, box(RED, INK, 2.5f * dp, radius));
        s.addState(new int[]{android.R.attr.state_focused}, box(YELLOW, BLUE, 4f * dp, radius));
        s.addState(new int[]{}, box(normalFill, INK, 2f * dp, radius));
        return s;
    }

    static Drawable field(float dp, float radius) {
        StateListDrawable s = new StateListDrawable();
        s.addState(new int[]{android.R.attr.state_focused}, box(0xFFFFFFFF, BLUE, 3.5f * dp, radius));
        s.addState(new int[]{}, box(0xFFFFFFFF, INK, 2f * dp, radius));
        return s;
    }
}
