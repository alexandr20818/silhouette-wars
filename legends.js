import { read, save, t, fx } from './sound.js';
import { legend, shape, names, skills } from './words.js';
import { FREE_PENTAHEXES, CLASS_META } from './classifier.js';
import { mini } from './board.js';
import { trials, daily, forms, puzzle } from './puzzles.js';
const $ = (id) => document.getElementById(id);
const classes = Object.keys(CLASS_META);
const print = (cl) => '<i aria-hidden="true" class="spirit ' + cl + '"></i>';
const rewards = [
  [
    t('Celestial dragon', 'Небесный дракон'),
    t('Break two defenses in a battle.', 'Сломай две защиты за бой.'),
    'SPEAR',
    (h, p) => h.reduce((a, x) => a + (x.broken?.[p] || 0), 0) >= 2,
  ],
  [
    t('Immovable mountain', 'Несокрушимая гора'),
    t('Hold the crown three turns in a row.', 'Удержи корону три хода подряд.'),
    'SHIELD',
    (h, p) => h.some((_, i) => i >= 2 && h.slice(i - 2, i + 1).every((x) => x.crown === p)),
  ],
  [
    t('Crescent moon', 'Лунный серп'),
    t('Envelop an enemy.', 'Охвати вражескую клетку.'),
    'PINCER',
    (h, p) => h.some((x) => x['envelop' + p]),
  ],
  [
    t('Golden seam', 'Золотой шов'),
    t('Repair three golden seams in one battle.', 'Восстанови три золотые клетки за бой.'),
    'SHIELD',
    (h, p) => h.flatMap((x) => x.art[p]).filter((v) => v === 'gold').length >= 3,
  ],
  [
    t('Perfect void', 'Совершенная пустота'),
    t('Enclose a single empty cell.', 'Окружи одну пустую клетку.'),
    'PINCER',
    (h, p) => h.some((x) => x.art[p].includes('ma')),
  ],
  [
    t('Changing tide', 'Перелом'),
    t('Shift and win the clash.', 'Сделай сдвиг и выиграй схватку.'),
    'SPEAR',
    (h, p) => h.some((x) => x.shifted?.[p] && x.clashWinner === p),
  ],
];
const stats = read('codex-v1', { marks: [], forms: [], solved: [], days: [], battles: 0 });
export function register(s, p) {
  if (s.config.lesson) return [];
  const news = [];
  if (s.config.trial) {
    if (s.winner === p) {
      if (!stats.solved.includes(s.config.trial)) {
        stats.solved.push(s.config.trial);
        if (s.config.trial === 'form2') news.push(t('Three forms', 'Три формы'));
      }
      if (s.config.daily && !stats.days.includes(s.config.daily)) stats.days.push(s.config.daily);
    }
  } else {
    stats.battles++;
    for (const h of s.history) {
      let code = h['shapeName' + p];
      if (!stats.forms.includes(code) && FREE_PENTAHEXES.some((x) => x.code === code)) stats.forms.push(code);
    }
    rewards.forEach(([title, , , fn], i) => {
      if (!stats.marks.includes(i) && fn(s.history, p)) {
        stats.marks.push(i);
        news.push(title);
      }
    });
  }
  save('codex-v1', stats);
  return news;
}
export const nextForm = () => forms.find(f => !stats.solved.includes(f.id)) || forms[0];
export const firstVisit = () => !stats.battles && !read('trained', false);
export const inviteVoid = () => stats.battles === 1 && !stats.solved.includes('void');
export function archive(popup) {
  const deck = classes
    .map(
      (c) =>
        '<div class="sheet">' +
        print(c) +
        '<b>' +
        legend[c] +
        ' · ' +
        shape(c) +
        '</b><small>' +
        t('Beats ', 'Сильнее, чем ') +
        shape(CLASS_META[c].beats).toLowerCase() +
        '</small></div>',
    )
    .join('');
  const rows = rewards
    .map(
      ([name, desc, cl], i) =>
        '<div class="award ' +
        (stats.marks.includes(i) ? 'won' : '') +
        '">' +
        print(cl) +
        '<div><b>' +
        name +
        '</b><small>' +
        desc +
        '</small></div><b>' +
        (stats.marks.includes(i) ? '✓' : '◇') +
        '</b></div>',
    )
    .join('');
  const gallery = FREE_PENTAHEXES.map(
    (x) =>
      '<div title="' +
      shape(x.shapeClass) +
      '" class="glyph ' +
      (stats.forms.includes(x.code) ? 'won' : '') +
      '">' +
      mini(x.sample) +
      '<small>' +
      x.code +
      '</small></div>',
  ).join('');
  popup(
    t('Clan scroll', 'Свиток клана'),
    '<h3>' + t('One line, three forms', 'Один строй, три формы') + '</h3>' +
      '<div class="imprints">' + forms.map((f,i) =>
        '<span class="' + (stats.solved.includes(f.id) ? 'earned' : '') + '">' +
        mini(puzzle(f.id).answer) + shape(classes[i]) + '</span>').join('') + '</div>' +
      '<div class="sheets">' +
      deck +
      '</div><h3>' +
      t('Battle honors', 'Знаки отличия') +
      ' · ' +
      stats.marks.length +
      ' / ' +
      rewards.length +
      '</h3>' +
      rows +
      '<h3>' +
      t('Formations', 'Начертания') +
      ' · ' +
      stats.forms.length +
      ' / ' +
      FREE_PENTAHEXES.length +
      '</h3><p>' +
      t(
        'Complete a Classic or Blitz duel to record your formations. Honors are cosmetic.',
        'Заверши дуэль в классике или блице, чтобы сохранить начертания. Награды не влияют на силу.',
      ) +
      '</p><div class="glyphs">' +
      gallery +
      '</div>',
  );
}
export function tasks(popup, start) {
  const d = daily(),
    row = (x, i) =>
      '<button class="quest" data-task="' +
      x.id +
      '"><b>' +
      (stats.solved.includes(x.id) ? '✓' : i + 1) +
      '</b><span>' +
      t(...x.name) +
      '<small>' +
      t(...x.goal) +
      '</small></span>›</button>';
  popup(
    t('Trials', 'Задачи'),
    '<button id="today" class="brush">' +
      t('Daily challenge', 'Задача дня') +
      ' · ' +
      new Date().toLocaleDateString(t('en-GB', 'ru-RU'), { day: 'numeric', month: 'short' }) +
      (stats.days.includes(d.n) ? ' ✓' : '') +
      '</button><p>' +
      t(
        'The red move is fixed. Find a winning reply without a timer.',
        'Красный ход известен. Найди ответ без таймера.',
      ) +
      '</p>' +
      '<button class="quest" id="three-forms"><b>◆</b><span>' + t(...forms[0].name) +
      '<small>' + forms.filter(f => stats.solved.includes(f.id)).length +
      t(' / 3 · Change only the fifth hex', ' / 3 · Меняй только пятую клетку') + '</small></span>›</button>' +
      trials.map(row).join(''),
  );
  $('three-forms').onclick = () => start(nextForm().id);
  $('today').onclick = () => start(d.id, d);
  document.querySelectorAll('[data-task]').forEach((b) => (b.onclick = () => start(b.dataset.task)));
}
let previous = '',
  stop;
export function clearSpirits() {
  previous = '';
  clearTimeout(stop);
  $('duel-fx').replaceChildren();
  $('duel-fx').className = '';
  $('game-stage').classList.remove('impact');
}
export function spirits(s, p, phase, cl, enemy) {
  const h = s.history.at(-1),
    box = $('duel-fx');
  let end = phase === 'end',
    showdown = phase === 'reveal' || end;
  let a = showdown ? h?.classA : p === 'A' ? cl : enemy,
    b = showdown ? h?.classB : p === 'A' ? enemy : cl;
  if (phase === 'replay' || (!a && !b)) {
    clearSpirits();
    return;
  }
  let key = [phase, s.turn, a, b].join('-');
  if (key === previous) return;
  clearSpirits();
  previous = key;
  let clash = showdown && h.overlapCount;
  const render = (cls, k) =>
    cls
      ? '<div class="echo ' +
        k +
        ' ' +
        (h?.clashWinner === k ? 'victor' : '') +
        '">' +
        print(cls) +
        '<span>' +
        shape(cls) + ' · ' + legend[cls] +
        '</span></div>'
      : '';
  box.className = clash ? 'duelling' : showdown ? 'marching' : 'forming';
  box.innerHTML = render(a, 'A') + render(b, 'B');
  if (clash) {
    $('game-stage').classList.add('impact');
    stop = setTimeout(() => fx('clang'), 330);
  } else if (cl) fx(cl);
}
export function saveBanner(s, p, popup) {
  const h = s.history,
    best = h.reduce((a, b) => (a.vpGained[p] >= b.vpGained[p] ? a : b)),
    cl = best['class' + p];
  const title =
    rewards
      .slice()
      .reverse()
      .find((x) => x[3](h, p))?.[0] || legend[cl];
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d'),
    colors = { A: '#224e69', B: '#a1321e' };
  const line = (str, y, size, color = '#29211c', font = 'Golos') => {
    ctx.font = '700 ' + size + 'px ' + font;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(str, 540, y, 950);
  };
  const poly = (x, y, r, fill, edge) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++)
      ctx.lineTo(x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  };
  const image = new Image();
  image.src = globalThis.offlineAssets?.['field.png'] || './assets/field.png';
  const creatures = new Image();
  creatures.src = globalThis.offlineAssets?.['spirits.png'] || './assets/spirits.png';
  popup(
    t('Battle scroll', 'Свиток битвы'),
    '<div id="canvas-slot"></div><button id="download" class="brush" disabled>' +
      t('Save PNG', 'Сохранить PNG') +
      '</button>',
  );
  const dl = $('download');
  $('canvas-slot').append(canvas);
  Promise.allSettled([image.decode(), creatures.decode(), document.fonts.ready]).then(() => {
    ctx.fillStyle = '#ffecd1';
    ctx.fillRect(0, 0, 1080, 1320);
    ctx.globalAlpha = 0.68;
    if (image.naturalWidth) ctx.drawImage(image, 0, 0, 1080, 1320);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#896543';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 1028, 1268);
    line('SILHOUETTE WARS', 117, 81, '#241d17', 'Protest');
    line(
      (s.winner === p
        ? t('Victory', 'Победа')
        : s.winner === 'DRAW'
          ? t('Draw', 'Ничья')
          : t('Defeat', 'Поражение')) +
        '   ·   ' +
        title,
      185,
      44,
      colors[p],
    );
    line(
      names[s.config.generalA] + '   ' + s.vp.A + '    /    ' + s.vp.B + '   ' + names[s.config.generalB],
      250,
      40,
    );
    const r = s.config.blitz ? 54 : 35;
    for (const c of s.cells) {
      if (c.terrain === 'outside') continue;
      let x = 540 + r * Math.sqrt(3) * (c.q + c.r / 2),
        y = 573 + r * 1.5 * c.r;
      poly(
        x,
        y,
        r - 2,
        colors[c.owner] || (c.blocked || c.crater ? '#95846e' : c.point || c.gold ? '#e1ae53' : '#fbeac9'),
        '#735432',
      );
      const text =
        c.point?.type === 'CROWN'
          ? '♛'
          : c.point
            ? '◆'
            : Math.abs(c.r) === 5 && Math.abs(c.q) > 0 && Math.abs(c.q) < 5
              ? '♜'
              : c.crater
                ? '×'
                : '';
      ctx.fillStyle = c.owner ? '#ffebc1' : '#573820';
      ctx.font = 'bold 30px Georgia';
      ctx.fillText(text, x, y + 10);
    }
    ctx.fillStyle = '#ffeed6e8';
    ctx.fillRect(52, 901, 976, 358);
    ctx.globalCompositeOperation = 'multiply';
    const dw = creatures.naturalWidth / 3;
    if (dw) ctx.drawImage(creatures, dw * classes.indexOf(cl), 0, dw, creatures.naturalHeight, 63, 930, 212, 212);
    ctx.globalCompositeOperation = 'source-over';
    line(
      t('Best turn ', 'Лучший ход ') + best.turn + '   ·   ' + shape(cl) + '  +' + best.vpGained[p],
      979,
      35,
      colors[p],
    );
    const m = best['move' + p],
      xs = m.map((c) => c.q + c.r / 2),
      ys = m.map((c) => c.r);
    m.forEach((c, i) =>
      poly(
        540 + 31 * (xs[i] - (Math.max(...xs) + Math.min(...xs)) / 2),
        1078 + 26 * (ys[i] - (Math.max(...ys) + Math.min(...ys)) / 2),
        16,
        colors[p],
        '#ffe7bf',
      ),
    );
    const orders = h.map((x) => skills[x.skills[p]]).filter(Boolean);
    line(
      t('Shifts', 'Сдвиги') +
        '  ' +
        h.filter((x) => x.shifted?.[p]).length +
        '    ·    ' +
        t('Clashes won', 'Победы в схватках') +
        '  ' +
        h.filter((x) => x.clashWinner === p).length,
      1191,
      29,
    );
    line(
      (s.config.blitz ? 'BLITZ' : 'CLASSIC') +
        '   ·   ' +
        names[s.config['general' + p]] +
        '   ·   ' +
        (orders.join(' / ') || t('No orders used', 'Без приказов')),
      1236,
      27,
    );
    dl.disabled = false;
    dl.onclick = () => {
      const a = document.createElement('a');
      a.download = 'Silhouette-Wars-' + Date.now() + '.png';
      a.href = canvas.toDataURL();
      a.click();
    };
  });
}
