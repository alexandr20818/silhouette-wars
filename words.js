import { t, ru } from './sound.js';
import { GENERALS } from './engine.js';
import { CLASS_META } from './classifier.js';
export const names = { akira: t('Akira', 'Акира'), tomoe: t('Tomoe', 'Томоэ'), ren: t('Ren', 'Рэн') };
export const skills = { akira: t('Assault', 'Штурм'), tomoe: t('Rampart', 'Оплот'), ren: t('Tribute', 'Дань') };
export const detail = (g) =>
  ru
    ? GENERALS[g].detail
    : {
        akira: 'Ignore armor and bastions this turn. Clashes still apply.',
        tomoe: 'Fortify the shape you hold and restore your keep’s defenses.',
        ren: 'Collect an extra point for each objective you control this turn.',
      }[g];
export const maps = { valley: t('Valley', 'Долина'), pass: t('Pass', 'Перевал'), river: t('River', 'Река') };
export const levels = {
  easy: t('Novice', 'Новичок'),
  tactical: t('Tactician', 'Тактик'),
  predictor: t('Strategist', 'Стратег'),
  master: t('Master', 'Мастер'),
};
export const difficulties = {
  easy: t('Easy','Легко'),
  normal: t('Normal','Средне'),
  hard: t('Hard','Сложно'),
};
export const titles = t(
  ['Rice Fields', 'Stone Gate', 'River Watch', 'Cloud Peak', 'The Capital'],
  ['Рисовые поля', 'Каменные врата', 'Речной рубеж', 'Облачный пик', 'Бумажная столица'],
);
export const shape = (c) =>
  !c ? '—' : ru ? CLASS_META[c].ru : { SPEAR: 'Spear', SHIELD: 'Shield', PINCER: 'Pincer' }[c];
export const legend = {
  SPEAR: t('Dragon', 'Дракон'),
  SHIELD: t('Turtle', 'Черепаха'),
  PINCER: t('Scorpion', 'Скорпион'),
};
export const stages = {
  plan: t('Draw', 'Рисуйте'),
  shift: t('Shift', 'Сдвиг'),
  reveal: t('Clash', 'Схватка'),
  end: t('Final', 'Итог'),
  replay: t('Replay', 'Повтор'),
};
export const events = {
  quake: t('Landslide', 'Обвал'),
  ebb: t('Low tide', 'Отлив'),
  flood: t('Flood', 'Паводок'),
  eclipse: t('Eclipse', 'Затмение'),
  fall: t('Rim collapse', 'Обрушение края'),
};
export const bonus = {
  gold: t('Kintsugi', 'Кинцуги'),
  living: t('Living shape', 'Живой строй'),
  pattern: t('Pattern', 'Узор'),
  raid: t('Raid', 'Налёт'),
  clash: t('Clash', 'Схватка'),
  combo: t('Combo +1', 'Серия +1'),
  encircle: t('Envelop', 'Охват'),
  mirror: t('Symmetry', 'Симметрия'),
  ma: t('Void +1', 'Пустота +1'),
  lane: t('Corridor', 'Коридор'),
  triangle: t('Triangle', 'Треугольник'),
  lantern: t('Lantern', 'Фонарь'),
};
export const guide = t(
  [
    'Draw five connected hexes touching your land. Tap to erase. Both armies usually plan in secret for 12 seconds. When the ink appears, lift one hex and set it elsewhere within 4 seconds, or keep your shape. Timeouts finish your plan or keep the original.',
    'Take two enemy keeps linked back to your own, or reach the score goal. A crown pays 2 per turn, each beacon 1. Hold all three for another point. After turn 10, score wins, then land, then sudden death.',
    'Shape decides contested hexes. A spear pierces one extra enemy at its tip on a clash win or two enemy hits. A shield armors and a pincer surrounds. Equal classes compare support. A deadlock can leave a crater.',
    '◆ Bastions absorb a hit. Two supplied neighbors break a bastion. ◇ Armor stops one non-spear attack. Isolated land fades after two turns. In fog, scout within two steps.',
    'Keep four hexes and change class next turn to armor your living shape. Hold at least four cells twice in a class to unlock its sixth hex once. The first five set the class. Three different classes in a row earn 1 point.',
    'Earn up to three seals for holding the pattern (any rotation or reflection), changing a living shape, winning a clash, hitting three enemies, symmetry across the board, repairing gold, enveloping a point or completing a combo. Spend all three on one command per battle.',
    'Surround empty space. One cell scores 1, a line joins your army, a triangle armors its rim, a larger pocket lights a beacon for two turns. Craters cool to gold. Repair with a shield for armor, pincers for a neighbor or a spear to extend and potentially bridge terrain.',
    'Watch the ! marks. A landslide or low tide comes on turn 4, a flood on 7, fog on 9. On turn 10 the unprotected outer rim disappears. Keeps and objectives survive.',
  ],
  [
    'Соедини пять клеток, касаясь своей земли. Повторный клик стирает клетку. Обычно на тайный план есть 12 секунд. После раскрытия убери одну клетку и поставь в другом месте за 4 секунды или оставь строй. По таймеру план достроится, а сдвиг отменится.',
    'Захвати два вражеских дома со снабжением от своей базы или набери нужные очки. Корона даёт 2 за ход, маяк 1, все три точки дают ещё 1. После десятого хода сравниваются очки, затем земли. При равенстве будет дополнительный ход.',
    'Спорные клетки получает сильнейшая фигура. Копьё захватывает ещё одну вражескую клетку у острия при победе в схватке или двух попаданиях. Щит укрепляет, клещи окружают. При одинаковых классах важна поддержка соседей. Ничья может оставить кратер.',
    '◆ Бастион выдерживает удар. Два соседа со снабжением ломают его. ◇ Броня защищает от свободного удара на следующий ход, кроме удара копьём. ◈ Панцирь остановит и его. ⊘ Отрезанная земля теряется через два хода. В тумане видно на две клетки.',
    'Сохрани четыре клетки и смени класс на следующем ходу, чтобы укрепить живой строй. Дважды удержи хотя бы четыре клетки одним классом, и сможешь один раз добавить шестую. Класс определяют первые пять. Три разных класса подряд дают 1 очко.',
    'Печати дают за удержанный узор с любым поворотом или отражением, живой строй, победу в схватке, три попадания, симметрию по оси поля, золото, охват точки или серию. Три печати активируют один приказ полководца за бой.',
    'Окружай пустоту. Одна клетка даёт 1 очко, линия переходит к тебе, треугольник укрепляет контур, а большая полость зажигает маяк на два хода. Кратеры остывают и становятся золотыми. Щит чинит их с бронёй, клещи захватывают соседа, копьё продвигается и может навести мост.',
    'Следи за метками ! На 4-м ходу обвал или отлив, на 7-м паводок, на 9-м туман. На 10-м ходу край поля обрушится. Дома и точки уцелеют.',
  ],
);
export const instructions = t(
  [
    'Follow the dots from your blue keep to the crown.',
    'Cover the crown with a compact shield.',
    'Draw the same shield. You will change it after the reveal.',
  ],
  [
    'Пройди по меткам от синего дома к короне.',
    'Накрой корону плотным щитом.',
    'Повтори щит. После раскрытия изменим его.',
  ],
);
export const asText = (h) =>
  shape(h.classA) + ' +' + h.vpGained.A + '   /   ' + shape(h.classB) + ' +' + h.vpGained.B;

export const powers = {
  SPEAR: t('Dragon · Aim through VI to pierce one enemy', 'Дракон · Прорыв за VI по прямой'),
  SHIELD: t('Turtle · VI stops even a free spear strike', 'Черепаха · VI выдержит даже свободный удар копья'),
  PINCER: t('Scorpion · One capture beside VI with 3 sides', 'Скорпион · Один охват у VI с трёх сторон'),
};
export const provinceTips = t([
  'Hold four hexes twice in one class to unlock VI.',
  'Cut a supply line for two turns to erase the isolated land.',
  'Repair gold with a spear to open a crossing.',
  'Scout within two hexes. A hidden core conceals the class.',
  'Bring two supplied neighbors to crack a bastion.',
], [
  'Дважды удержи 4 клетки одним классом, чтобы открыть VI.',
  'Прерви снабжение на два хода, чтобы отрезанная земля исчезла.',
  'Чини золотые трещины копьём, чтобы открыть переправу.',
  'Разведка на две клетки. Туман может скрыть класс врага.',
  'Подведи к бастиону двух соседей со снабжением, чтобы снять защиту.',
]);
export const beatsText = cls => shape(cls) + t(' beats ', cls === 'PINCER' ? ' бьют ' : ' бьёт ') +
  (ru ? shape(CLASS_META[cls].beats).toLowerCase() : shape(CLASS_META[cls].beats));
export function turnReport(h, p) {
  if (!h) return { clash: '', score: '', details: '' };
  const foe = p === 'A' ? 'B' : 'A';
  const result = h.clashWinner;
  let clash = '';
  if (result === 'MIRROR') {
    const value = c => h.points?.find(v => v.q === c.q && v.r === c.r)?.vp || 0;
    const c = h.clashes?.slice().sort((a,b) => value(b) - value(a))[0];
    if (c) {
      const name = value(c) === 2 ? t('Crown', 'Корона') : value(c) ? t('Beacon', 'Маяк') : t('Support', 'Поддержка');
      clash = name + ' · ' + c['support'+p] + ' ' + t('vs', 'против') + ' ' + c['support'+foe] +
        (c.winner === 'CRATER' ? t(' · Crater for one turn', ' · Кратер на ход') :
          c.winner === p ? t(' · You win the clash', ' · Выигран спор') : t(' · Rival wins the clash', ' · Враг выиграл спор'));
    } else clash = t('Equal classes', 'Одинаковые классы');
  } else if (result) {
    const win = h['class'+result];
    clash = beatsText(win);
  } else clash = t('No overlap', 'Без пересечения');
  const held = (h.points || []).filter(c => c.owner === p);
  const beacons = held.filter(c => c.vp === 1).length;
  const points = [
    held.some(c => c.vp === 2) && t('Crown +2','Корона +2'),
    beacons && (beacons === 1 ? t('Beacon +1','Маяк +1') : t('Beacons +2','Маяки +2')),
    h.domination?.[p] && t('All points +1','Все точки +1'),
    h.combo?.[p] && bonus.combo,
    h.tribute?.[p] && skills.ren + ' +' + h.tribute[p],
    h.lanterns?.[p] && t('Lantern +','Фонарь +') + h.lanterns[p],
    ...h.art[p].filter(x => x === 'ma').map(() => bonus.ma),
  ].filter(Boolean);
  const score = points.join(' · ') || (h.vpGained[p] ? '+' + h.vpGained[p] : t('No points', 'Без очков'));
  const details = [
    h.armor?.[p] && t('Armored ', 'Броня ×') + h.armor[p],
    h['pierce'+p] && t('Pierce','Прорыв'),
    h['envelop'+p] && t('Enveloped ', 'Охват ×') + h['envelop'+p],
    h['isolated'+p] && t('Isolated ', 'Отрезано ×') + h['isolated'+p],
    h['neutralized'+p] && t('Lost ', 'Потеряно ×') + h['neutralized'+p],
    h.siege?.[p]?.length && t('Siege','Осада'),
    skills[h.skills?.[p]],
    ...new Set(h.art[p].filter(x => !['combo','ma','clash','lantern'].includes(x)).map(x => bonus[x])),
  ].filter(Boolean).join(' · ');
  return { clash, score, details };
}
