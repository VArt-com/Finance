# 3D anatomy attribution (test page)

Same model as ../app (BodyParts3D, © The Database Center for Life Science, CC BY 4.0 —
https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html). Change in this copy: skinning weights
recomputed so every muscle, bone and tendon follows its own limb (forearm and hand muscles were bound
to the thighs/torso); several lower-leg muscles relabeled from "bone"/"forearm" to "muscle"/"calf".
Also in this copy: closed-fist hand geometry (fingers curled) and figure3d.js patched locally so the barbell and
dumbbells are placed in the fists every frame (app/figure3d.js unchanged).

Hands: the anatomical one-piece hands are collapsed in this copy and replaced by a jointed procedural hand (palm, 3-segment fingers, thumb) built in figure3d.js, closed around the bar/handle; palm direction set per exercise.

## Продукты дневника питания / מאגר המזון
מאגר התזונה הלאומי («צמרת»), משרד הבריאות — data.gov.il/dataset/nutrition-database (открытые данные правительства Израиля). Загружается прямо с data.gov.il на телефон пользователя (food.js).
