'use strict';
// Romanian dictionary for «Числовой забег» (Cursa numerelor). Keys are the Russian source strings.
I18n.add({ ro: {
  // ── Page & header ──
  'Числовой забег': 'Cursa numerelor',
  'Аркада-забег: веди толпу через ворота с числами, умножай её, обходи пилы и стены и разбей армию врага на финише.':
    'Arcadă de alergare: condu mulțimea prin porți cu numere, înmulțește-o, ocolește fierăstraiele și zidurile și învinge armata dușmană la final.',
  'Трасса: веди толпу влево и вправо': 'Traseul: condu mulțimea la stânga și la dreapta',

  // ── HUD ──
  'Уровень 1': 'Nivelul 1',
  'Уровень {n}': 'Nivelul {n}',
  'Бойцы': 'Luptători',
  'Оружие': 'Armă',
  'Пройдено': 'Parcurs',
  'Меню': 'Meniu',
  'Пауза': 'Pauză',
  'Продолжить': 'Continuă',
  'Заново': 'De la capăt',
  'Звук: вкл': 'Sunet: pornit',
  'Звук: выкл': 'Sunet: oprit',

  // ── Menu ──
  'Веди толпу через ворота с числами, умножай её, обходи пилы и стены и разбей армию врага на финише.':
    'Condu mulțimea prin porți cu numere, înmulțește-o, ocolește fierăstraiele și zidurile și învinge armata dușmană la final.',
  'Играть': 'Joacă',
  'Играть: уровень {n}': 'Joacă: nivelul {n}',
  'Магазин': 'Magazin',
  'Уровни': 'Niveluri',
  'Как играть': 'Cum se joacă',
  'Толпа бежит сама. Веди её пальцем или мышью влево и вправо, на клавиатуре':
    'Mulțimea aleargă singură. Condu-o cu degetul sau cu mouse-ul la stânga și la dreapta, iar de la tastatură cu',
  'Ворота меняют число бойцов: зелёные прибавляют и умножают, красные отнимают и делят.':
    'Porțile schimbă numărul luptătorilor: cele verzi adună și înmulțesc, cele roșii scad și împart.',
  'Ворота «Оружие» повышают силу каждого бойца на 1.': 'Porțile „Armă” cresc puterea fiecărui luptător cu 1.',
  'Пилы и стены отнимают бойцов, с движущейся платформы можно упасть.':
    'Fierăstraiele și zidurile iau din luptători, iar de pe platforma mobilă se poate cădea.',
  'На финише сила толпы (бойцы × оружие) должна превысить силу армии врага. Каждый 5-й уровень — ещё и босс.':
    'La final puterea mulțimii (luptători × armă) trebuie să întreacă puterea armatei dușmane. La fiecare al 5-lea nivel vine și un șef.',
  'Монеты за забег тратятся в магазине на улучшения.': 'Monedele câștigate se cheltuie în magazin pe îmbunătățiri.',
  'Зелёные новобранцы присоединяются, если пробежать рядом с ними.':
    'Recruții verzi se alătură dacă treci pe lângă ei.',
  'Звёзды: сравни силу на финише с автопилотом на тех же улучшениях. Три звезды — не хуже автопилота.':
    'Stele: puterea de la final se compară cu pilotul automat cu aceleași îmbunătățiri. Trei stele — nu mai slab decât pilotul automat.',
  'Пауза —': 'Pauză —',
  'или': 'sau',
  ', заново —': ', de la capăt —',

  // ── Shop ──
  'Назад': 'Înapoi',
  'Старт': 'Start',
  'Щит': 'Scut',
  'Доход': 'Venit',
  '+{n} бойца в начале забега': '+{n} luptători la începutul cursei',
  '+{n} к оружию в начале забега': '+{n} la armă la începutul cursei',
  '−{n}% потерь от пил, стен, пушек и падений': '−{n}% pierderi din fierăstraie, ziduri, tunuri și căderi',
  '+{n}% монет за забег': '+{n}% monede pe cursă',
  'Уровень {n} из {max}': 'Nivelul {n} din {max}',
  'Макс.': 'Max.',
  'Купить «{name}» за {price}': 'Cumpără „{name}” cu {price}',

  // ── Level select ──
  'Пройдено: {n}': 'Trecute: {n}',
  'босс': 'șef',
  'Уровень {n} закрыт': 'Nivelul {n} e blocat',
  'Уровень {n}, пройден': 'Nivelul {n}, trecut',
  'Уровень {n}, пройден, звёзд: {s} из 3': 'Nivelul {n}, trecut, stele: {s} din 3',
  'Звёзды: {n} из {max}': 'Stele: {n} din {max}',

  // ── Tips and the track ──
  'Веди толпу пальцем или ←/→ через ворота с большим числом': 'Condu mulțimea cu degetul sau ←/→ prin porțile cu numărul mai mare',
  'Обходи стены и пилы: они отнимают бойцов': 'Ocolește zidurile și fierăstraiele: ele iau din luptători',
  'Ворота «Оружие» усиливают каждого бойца. На платформе держись середины':
    'Porțile „Armă” întăresc fiecare luptător. Pe platformă ține-te de mijloc',
  'Подбирай новобранцев: проведи толпу рядом с ними': 'Adună recruții: condu mulțimea pe lângă ei',
  'Эта пила ездит по трассе: проходи там, где её не будет': 'Acest fierăstrău se mișcă: treci pe unde nu va fi el',
  'Красный отряд охраняет ворота: пробейся, если за ним выгодное число':
    'Un detașament roșu păzește poarta: luptă-te, dacă în spatele lui e un număr bun',
  'Число на этих воротах растёт, пока ты бежишь на их стороне': 'Numărul de pe această poartă crește cât timp alergi pe partea ei',
  'Пушка бьёт туда, где ты сейчас: увидел метку — сдвинься': 'Tunul trage unde ești acum: când vezi ținta, mută-te',
  'Развилка: выбирай дорожку целиком — посчитай все ворота до конца': 'Bifurcație: alege culoarul întreg — socotește toate porțile până la capăt',
  'ОРУЖИЕ': 'ARMĂ',
  'Босс': 'Șef',

  // ── Result ──
  'Победа!': 'Victorie!',
  'Поражение': 'Înfrângere',
  'Толпа не добежала до финиша': 'Mulțimea n-a ajuns la final',
  'Армия врага оказалась сильнее': 'Armata dușmană a fost mai puternică',
  'Босс оказался сильнее': 'Șeful a fost mai puternic',
  'Выжило бойцов: {n}': 'Luptători rămași: {n}',
  'Звёзд: {n} из 3': 'Stele: {n} din 3',
  'Для трёх звёзд нужна сила {p}, у тебя {s}': 'Pentru trei stele e nevoie de puterea {p}, tu ai {s}',
  'Сила толпы {s} против {e}': 'Puterea mulțimii {s} contra {e}',
  'Монет всего: {n}': 'Monede în total: {n}',
  'В магазине можно купить улучшения': 'În magazin poți cumpăra îmbunătățiri',
  'Ещё раз': 'Încă o dată',
  'Дальше': 'Mai departe',
  'Дальше: уровень {n}': 'Mai departe: nivelul {n}',
} });
