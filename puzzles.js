import { createInitialState, getCell, resolveTurn } from './engine.js';
import { shared } from './arts.js';

const thrust = [
  [-2, 4],
  [-1, 3],
  [0, 2],
  [0, 1],
  [0, 0],
];
const guard = [[-1, 1], ...thrust.slice(1)];
const claw = [
  [0, 0],
  [1, -1],
  [1, -2],
  [0, -2],
  [-1, -1],
];
const south = [
    [-2, 4],
    [-1, 3],
    [0, 2],
  ],
  north = [
    [2, -4],
    [1, -3],
  ];
const away = [
  [1, -5],
  [2, -5],
  [3, -5],
  [2, -4],
  [1, -4],
];
// All puzzles use real turn resolution. The reference line doubles as an optional final hint.
export const trials = [
  {
    id: 'counter',
    name: ['The last stroke', 'Последний штрих'],
    goal: ['Turn the spear into a shield and take the crown.', 'Преврати копьё в щит и забери корону.'],
    a: south,
    b: north,
    rival: claw,
    start: thrust,
    answer: guard,
    test: (s, h) => h.classA === 'SHIELD' && h.clashWinner === 'A' && h.crown === 'A',
  },
  {
    id: 'crown',
    name: ['The regent', 'Регент'],
    goal: ['Break the shield. Take the crown with a spear.', 'Пробей щит и захвати корону копьём.'],
    a: [],
    b: north,
    rival: [
      [0, 0],
      [1, -1],
      [0, -1],
      [1, -2],
      [0, -2],
    ],
    answer: thrust,
    test: (s, h) => h.classA === 'SPEAR' && h.crown === 'A' && h.clashWinner === 'A',
  },
  {
    id: 'keep',
    name: ['Night siege', 'Ночная осада'],
    goal: [
      'Defend all four cracked keeps. Counter the spear.',
      'Сохрани все четыре дома без брони. Отрази копьё.',
    ],
    a: [],
    b: [
      [0, 1],
      [0, 0],
      [0, -1],
      [0, -2],
      [0, -3],
      [1, -4],
    ],
    rival: [
      [-2, 5],
      [-2, 4],
      [-1, 3],
      [0, 2],
      [0, 1],
    ],
    answer: [
      [-2, 5],
      [-1, 4],
      [-1, 3],
      [-2, 3],
      [-3, 4],
    ],
    test: (s, h) =>
      h.clashWinner === 'A' &&
      s.cells.filter((c) => c.r === 5 && c.owner === 'A' && c.q >= -4 && c.q <= -1).length === 4,
  },
  {
    id: 'trap',
    name: ['Crescent', 'Полумесяц'],
    goal: [
      'Envelop the enemy on the crown without drawing on it.',
      'Охвати врага на короне, не занимая её своим ходом.',
    ],
    a: south,
    b: [[0, 0]],
    rival: away,
    answer: [
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 0],
      [1, -1],
    ],
    test: (s, h) => h.crown === 'A' && h.envelopA > 0 && !h.moveA.some((c) => !c.q && !c.r),
  },
  {
    id: 'void',
    name: ['Silent circle', 'Тихий круг'],
    goal: ['Surround one empty hex. Leave the crown empty.', 'Окружи одну пустую клетку. Оставь корону пустой.'],
    a: [...south, [0, -1], [-1, 0], [1, -1]],
    b: [],
    rival: away,
    answer: [
      [-1, 1],
      [0, 1],
      [1, 0],
      [0, 2],
      [1, 1],
    ],
    test: (s, h) => h.art.A.includes('ma') && !h.crown,
  },
  {
    id: 'gold',
    name: ['Golden thread', 'Золотая нить'],
    goal: ['Repair all three seams with a single shield.', 'Восстанови три золотые трещины одним щитом.'],
    a: south,
    b: [],
    gold: [
      [-1, 0],
      [0, 0],
      [0, 1],
    ],
    rival: away,
    answer: [
      [0, 0],
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 0],
    ],
    test: (s, h) => h.classA === 'SHIELD' && h.art.A.filter((k) => k === 'gold').length === 3,
  },
];
// Three independent positions, with a shared four-hex spine.
const spine = [[-1, 3], [0, 2], [0, 1], [0, 0]];
const tips = [[-2, 4], [-1, 1], [-1, 0]];
export const forms = ['SPEAR', 'SHIELD', 'PINCER'].map((cls, i) => ({
  id: 'form' + i,
  step: i,
  name: ['One line, three forms', 'Один строй, три формы'],
  goal: [
    ['Add one hex to pierce the shield.', 'Добавь клетку и пробей щит копьём.'],
    ['Close a triangle to stop the pincers.', 'Замкни треугольник и отрази клещи щитом.'],
    ['Hook the spear with open pincers.', 'Поймай копьё клещами без треугольника.'],
  ][i],
  a: south.slice(0, 2),
  b: north,
  fixed: spine,
  answer: [...spine, tips[i]],
  rival: [...spine, tips[(i + 1) % 3]].map(([q,r]) => [-q, -r]),
  test: (s, h) => h.classA === cls && h.clashWinner === 'A' && h.crown === 'A' &&
    shared(h.moveA, puzzle(s.config.trial, s.config.mirror).fixed) === 4,
}));
export function puzzle(id, mirror = false) {
  const x = [...trials, ...forms].find((x) => x.id === id);
  if (!x) return;
  const cells = (arr) => (arr || []).map(([q, r]) => ({ q: mirror ? -q - r : q, r }));
  return {
    ...x,
    mirror,
    fixed: cells(x.fixed),
    a: cells(x.a),
    b: cells(x.b),
    gold: cells(x.gold),
    answer: cells(x.answer),
    rival: cells(x.rival),
    start: cells(x.start),
  };
}
export function initial(config) {
  const s = createInitialState(config);
  if (!config.trial) return s;
  const x = puzzle(config.trial, config.mirror);
  for (const c of s.cells) {
    if (shared(x.a, [c])) c.owner = 'A';
    if (shared(x.b, [c])) c.owner = 'B';
    if (shared(x.gold, [c])) c.gold = true;
    if (x.id === 'keep' && c.owner === 'A') c.bastion = false;
  }
  return s;
}
export function outcome(s) {
  const x = puzzle(s.config.trial, s.config.mirror);
  return x.test(s, s.history.at(-1));
}
export function daily(date = new Date()) {
  const n = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return { n, id: trials[n % trials.length].id, mirror: Math.floor(n / trials.length) % 2 === 1 };
}
