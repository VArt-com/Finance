# VArt Tools · дизайн-набор «Яркий журнал»

Общий стиль для всех проектов org-va.com. Главная страница уже сделана в нём (с 29 декабря 2026).
Цель: чтобы каждый инструмент выглядел как часть одного яркого журнала, а не как скучная форма.

## Как подключить

В `<head>`:

```html
<meta name="theme-color" content="#f3ece0">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Golos+Text:wght@400;500;600;700;800&family=Rubik:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/vart-kit/vart-magazine.css">
```

И класс на `<body>`:

```html
<body class="vm">
```

## Цвета

| Переменная | Цвет | Для чего |
|---|---|---|
| `--vm-paper` | #f3ece0 | фон страницы (бумага) |
| `--vm-paper-2` | #fffaf0 | карточки, поля |
| `--vm-ink` | #141414 | текст, рамки, тени |
| `--vm-red` | #ff4b2b | главный акцент, номера разделов |
| `--vm-yellow` | #ffd23f | наклейки, бегущая строка, блок «о проекте» |
| `--vm-blue` | #2f4bff | главные кнопки, крупные цифры |
| `--vm-mint` | #3ddc97 | карточки |
| `--vm-pink` | #ff9ec4 | карточки |
| `--vm-lilac` | #b9a6ff | карточки |

Правило: фон всегда бумажный, яркие цвета только блоками, всё обведено толстой чёрной рамкой с жёсткой тенью.

## Шрифты

- **Dela Gothic One** (`--vm-display`): заголовки, номера, кнопки. Всегда ЗАГЛАВНЫМИ.
- **Golos Text** (`--vm-body`): обычный текст.
- **Rubik** для иврита: подключается сам на страницах с `dir="rtl"` или `lang="he"`. Заголовкам на иврите ставьте `font-weight:900`.

## Готовые детали

```html
<!-- Заголовок с выделением -->
<h1 class="vm-h1">Бесплатные инструменты для <span class="vm-mark">жизни в Израиле</span></h1>
<h2 class="vm-h2">Подзаголовок <span class="vm-hl">с маркером</span></h2>

<!-- Кнопки -->
<a class="vm-btn" href="#">Открыть →</a>
<a class="vm-btn vm-btn--light" href="#">Светлая</a>
<a class="vm-btn vm-btn--dark" href="#">Тёмная</a>
<a class="vm-btn vm-btn--red" href="#">Красная</a>

<!-- Метки -->
<span class="vm-chip">Израиль</span>
<span class="vm-sticker">NEW</span>

<!-- Цветная карточка с наклоном -->
<a class="vm-card vm-card--yellow" style="--vm-tilt:-1.5deg" href="#">
  <span class="vm-icon"><!-- svg-иконка --></span>
  <h3 class="vm-h3">Название</h3>
  <p>Описание</p>
</a>
<!-- цвета: vm-card--red, --yellow, --blue, --mint, --pink, --lilac, --dark -->

<!-- Рамка для текста или формы -->
<div class="vm-box">…</div>

<!-- Цифры -->
<div class="vm-stats">
  <div><b style="color:var(--vm-red)">15</b><span class="vm-label">инструментов</span></div>
  <div><b style="color:var(--vm-blue)">3</b><span class="vm-label">языка</span></div>
</div>

<!-- Раздел с номером -->
<div class="vm-section"><span class="vm-section__no">01</span><h2 class="vm-h2">Все инструменты</h2></div>

<!-- Бегущая строка: текст повторить два раза -->
<div class="vm-ticker" aria-hidden="true"><div>Радио<i>✦</i>Кино<i>✦</i>Радио<i>✦</i>Кино<i>✦</i></div></div>
```

Круглую крутящуюся наклейку с текстом по кругу смотрите в `/index.html` (скрипт рисует её в блоке `.hero`).

## Иконки

Только линейные иконки Lucide (lucide.dev), без эмодзи в заголовках и кнопках. SVG вставляется прямо в страницу,
`stroke="currentColor"`, толщина линии 2–2.2. В карточке иконка стоит в чёрном круге `.vm-icon`.

## Правила, чтобы не было скучно

1. Один яркий цвет на блок, соседние блоки разного цвета.
2. Карточки слегка наклонены (от -1.6° до 1.6°), при нажатии выпрямляются и «вдавливаются».
3. Большие номера (01, 02…) у разделов и карточек.
4. Рамка 2.5–3 px и жёсткая тень 5px 5px без размытия. Мягких теней и градиентов нет.
5. Анимации спокойные и отключаются при `prefers-reduced-motion`.
6. Сначала телефон (ширина 390 px), потом компьютер.

## Файлы

- `vart-magazine.css`: сам набор.
- `/index-backup-2026-12-29.html`: старая тёмная главная (до перехода на этот стиль), закрыта от поисковиков.
- `/design-preview/`: страница, где сравнивались четыре стиля.
