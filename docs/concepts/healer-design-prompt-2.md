# «Лекарь»: промты для недостающих рисунков

Лучше всего продолжить **тот же чат**, где нарисован первый набор. Если чат новый, приложите к первому сообщению `01_key_art.png`,
`03_helpers.png` и `08_town.png`, а перед промтом добавьте строку:

```
The attached sheets are the approved art of my game. Match them exactly: same brushwork, palette, proportions and camera.
```

Одно сообщение — одна картинка. Скачивайте PNG в полном размере, не скриншотом.
Порядок — по важности: промты 1–4 закрывают всё, что сейчас видно в игре как чужое. 5 и 6 улучшают вид, 7 и 8 по желанию.

**Прозрачность.** В прошлый раз на двух больших листах фон оказался нарисованным. Поэтому здесь на листе мало предметов.
Если фон всё же не прозрачный (видна клетка), отправьте: `Same image. Replace the background with one flat solid colour #FF00FF, no checkerboard, no gradient, no glow on it.` Такой фон я сниму чисто.

## 1. Потерянные вещи → `10_lost_things.png`

```
Same style and light as the approved sheets. Five small objects in one row, landscape 3:2,
transparent background, equal cells, wide empty gaps, one object per cell:
1) old garden knife with a curved blade and a worn wooden handle;
2) small pink music box with an open lid, a brass crank and a tiny brass star inside;
3) thick old brown recipe book with a leather strap and a cloth bookmark;
4) iron ring with three brass keys of different sizes;
5) simple wooden shepherd's flute with finger holes and a red thread.
Each one chunky and readable at 32 pixels, lying at a slight angle, seen from the front and
slightly above. No cast shadows, no glow, no letters on the book, no text.
```

## 2. Грядки → `11_garden_states.png`

```
Same style and camera. The same wooden garden box as in the approved herb sheet, drawn six
times, 3 columns by 2 rows, transparent background, equal cells, wide gaps. The box has
exactly the same size, angle and position in every cell; only the plants differ:
row 1: empty box with dark soil and a few tiny green sprouts; mint half picked; orange
St John's wort half picked;
row 2: violet lavender half picked; grey-green willow shoots half picked; white-and-yellow
wormwood half picked.
"Half picked" means two plants stand and two cut stumps show between them in the soil.
No cast shadows, no text.
```

## 3. Лечебница без креста → `12_infirmary.png`

```
Same style, camera and scale as the approved town sheet. Two drawings of one building side by
side, landscape, transparent background, wide gap: the town infirmary restored and the same
infirmary in ruins, same size and same angle.
Restored: cream stone walls, red tiled roof, chimney, arched wooden door, warm lit windows,
two wall lanterns, green bushes. On the gable a round cream sign with a green leaf and a
small round potion bottle.
In ruins: broken roof beams, ivy, dark empty windows, rubble, the same round sign cracked.
No cross of any kind anywhere, no letters, no cast shadows, no glow around the lanterns.
```

## 4. Кот → `13_cat.png`

```
Same style. The small black cat from the approved portrait sheet: yellow eyes, pink inner
ears, red collar with a gold bell. Four full-body poses in one row, landscape, transparent
background, same scale, wide gaps, all in side view facing right:
1) walking, front paw forward; 2) walking, the other front paw forward; 3) sitting with the
tail around its paws; 4) curled up asleep.
Chunky storybook proportions, big head, short legs. No cast shadows, no ground, no text.
```

## 5. Ужин → `14_supper.png`

```
Same style and camera. One object centred, landscape 3:2, transparent background: a long
wooden table laid for supper outdoors, seen from the front and slightly from above. Cream
tablecloth, bread, a big pot of soup, pears, clay cups, two lit candles, a small vase of
lavender. Eight wooden chairs: four behind the table, three in front and one at the right
end; seven are plain brown, the one at the right end is painted crimson and clearly different.
Nobody at the table. No cast shadow on the ground, no glow around the candles, no text.
```

## 6. Земля и пол → `15_…` – `20_…`

Шесть **отдельных** картинок, квадрат 1:1. Отправляйте по одной, меняя последнюю строку. Идеальная бесшовность не нужна, стыки сведу я сам.

```
Same style as the approved key art. One square texture, seen straight from above, filling the
whole image to the edges, no frame, no border, no vignette. Even flat light, very low
contrast, soft muted colours, so that characters stand out on it. Pattern of even scale and
density everywhere, no single detail that catches the eye, no plants, no objects, no text.
Texture: warm hospital floor of worn cream-beige stone slabs, about 6 slabs across.
```

Последняя строка для остальных пяти:

```
Texture: cold abandoned floor of dusty blue-violet stone slabs, a few hairline cracks, about 6 slabs across.
```
```
Texture: short dark green grass at dusk, soft tufts, base colour #3B5A50.
```
```
Texture: night town cobblestones, blue-violet, base colour #454554, about 9 stones across.
```
```
Texture: trodden warm-grey dirt path with small flat stones pressed into it, base colour #77706A.
```
```
Texture: calm dark blue river water with soft horizontal ripples, base colour #24566E.
```

Имена по порядку: `15_floor_warm`, `16_floor_cold`, `17_grass`, `18_cobbles`, `19_path`, `20_water`.

## 7. По желанию: ещё жители → `21_people_more.png`

```
Same style, scale and proportions as the approved townspeople sheet. Four new people, each
drawn twice, 4 columns by 2 rows, transparent background, wide gaps, three-quarter view
facing right, full body. Top row ill: wrapped up, slouching, droopy eyes, mildly comic.
Bottom row the SAME four people healthy: same face, hair and main clothes, upright, smiling.
1) tall thin baker, dark brown skin, flour on his apron; 2) red-haired washerwoman, freckles,
rolled sleeves; 3) olive-skinned fisherman with a black beard and a knitted cap;
4) elderly lady with dark skin, white short hair and a yellow shawl.
No cast shadows, no text.
```

## 8. По желанию: шаги лекаря → `22_healer_walk.png`

```
Same style. Walk cycle of the approved healer, side view facing right, four frames in one row,
landscape, transparent background, equal cells. The character is identical in every frame:
same height, hat, mask, coat and face; only the boots, the hem of the coat and the arms move.
1) left boot forward; 2) legs passing, body slightly higher; 3) right boot forward;
4) legs passing, body slightly higher. The hat stays at the same place in every cell.
No cast shadows, no text.
```

Этот лист самый капризный: если лекарь в кадрах заметно разный, не тратьте попытки, игра обойдётся покачиванием.
