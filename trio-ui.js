import { t, ru, fx, music, musicControl } from './sound.js';
import { shape } from './words.js';
import { endpoint, inviteURL } from './network.js';
document.querySelector('#guide .dialog-heading').insertAdjacentHTML('afterend', musicControl());
const translations = {
  'Три клана': 'Three clans',
  'Главное меню': 'Main menu',
  'Повторите силуэт хода, захватите его целиком и получите два дополнительных очка.':
    'Match the silhouette and hold all five hexes to earn two extra points.',
  'Втроём на одном устройстве': 'Pass & play',
  'Против двух ботов': 'Face two bots',
  'Код комнаты': 'Room code',
  Код: 'Code',
  'Создать комнату': 'Create room',
  'Для игры по сети создайте комнату или введите код друга.': 'Create a room or enter a friend’s code.',
  'Как играть': 'How to play',
  Выйти: 'Leave',
  Правила: 'Rules',
  'Удержите всю фигуру': 'Hold all 5 hexes',
  'после боя за +2 очка': 'to earn +2 points',
  'Показать вариант': 'Show hint',
  'Поле трёх кланов': 'Three clans board',
  Сбросить: 'Clear',
  Подтвердить: 'Lock in',
  Синие: 'Blue',
  Красные: 'Red',
  Зелёные: 'Jade',
  'Бой окончен': 'Final',
  'Ход ': 'Turn ',
  ' с': ' s',
  'Убрать подсказку': 'Hide hint',
  'До 15 очков · Корона +2, маяк +1. Повторите образец в любом повороте или отражении.':
    'First to 15 · Crown +2, beacon +1. Rotate or mirror the pattern.',
  'Передайте устройство · ': 'Pass the device · ',
  'Общая победа · ': 'Shared victory · ',
  'Победа · ': 'Victory · ',
  'Ход принят. Ждём остальных…': 'Locked. Waiting for the others…',
  'Я готов': 'Ready',
  'Ещё бой': 'Rematch',
  'Нет места для образца. Выберите другую фигуру.': 'No room for this pattern. Try a different shape.',
  'Войти в комнату': 'Join room',
  'Подключение…': 'Connecting…',
  'Нет соединения с сервером.': 'Server unavailable. Configure the WebSocket server in Duel settings.',
  'Код комнаты ': 'Room code ',
  ' · Игроков ': ' · Players ',
  '/3. Передайте код друзьям. ': '/3. Share this code. ',
  Отменить: 'Cancel',
  'Вы вышли из комнаты.': 'You left the room.',
  'Выберите пять доступных клеток': 'Choose five available hexes',
  'Соедините клетки сторонами': 'Connect all the hexes',
  'Коснитесь своей территории': 'Touch your territory',
  'Комната не найдена или уже заполнена.': 'Room not found or full.',
  'Игрок вышел. Комната закрыта.': 'Player left. The room closed.',
};
function i18n(v) {
  return ru ? v : translations[v] || v;
}
if (!ru) {
  document.title = 'Shape Up · Three clans';
  const paragraphs = [
    'Choose five connected hexes touching your land. Tap again to remove a hex. All three shapes resolve together.',
    'SHAPE UP · Match the shared pattern in any rotation or reflection and hold all five cells after the clash for 2 extra points. Other shapes are legal.',
    'A spear beats a shield, a shield beats pincers, and pincers beat a spear. Matching classes compare adjacent support before the turn. Ties and three-way class clashes leave a crater for one turn.',
    'The crown pays 2 and each of the three beacons pays 1 per turn. Four home hexes per clan are safe. Commanders, sieges and duel passives are disabled.',
    'Play to 15 points or 10 turns. Score breaks ties, then territory. A perfect tie shares the victory.',
    'Pass the device behind the privacy screen. Online turns last 30 seconds. A bot completes missed moves. Reading the rules keeps the timer running.',
  ];
  document.querySelectorAll('#guide p').forEach((el, i) => (el.textContent = paragraphs[i]));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode,
      v = node.data.trim().replace(/^← /, '');
    if (translations[v]) node.data = node.data.replace(v, translations[v]);
  }
  document.querySelectorAll('[aria-label]').forEach((e) => (e.ariaLabel = i18n(e.ariaLabel)));
  document.querySelector('#code').placeholder = 'Code';
}
import { sides, homes, points, startTrio, inspect, target, suggest, resolveTrio } from './trio.js';
import { BOARD_HEXES } from './engine.js';
import { CLASS_META } from './classifier.js';

const $ = (id) => document.getElementById(id);
const labels = { A: i18n('Синие'), B: i18n('Красные'), C: i18n('Зелёные') };
const xy = ({ q, r }) => [32 * Math.sqrt(3) * (q + r / 2), 48 * r];
const hex = (radius) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI * (2 * i - 1)) / 6;
    return [radius * Math.cos(a), radius * Math.sin(a)].join(',');
  }).join(' ');
const nodes = BOARD_HEXES.map((c) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  node.setAttribute('transform', 'translate(' + xy(c) + ')');
  node.dataset.id = c.idx;
  node.innerHTML =
    '<polygon class="depth" transform="translate(0 2)" points="' +
    hex(30) +
    '"/><polygon class="hex-poly" points="' +
    hex(30) +
    '"/><polygon class="hex-inner" points="' +
    hex(25) +
    '"/><text class="hex-text"></text>';
  $('board').append(node);
  return node;
});
let s, p, mode, ws, deadline, clock, room, drag;
let moves = {},
  picked = [],
  example = [],
  locked = [],
  cover = false;
let shownTurn = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const done = () => s.winners.length > 0;
const editable = () => s && !cover && !done() && !locked.includes(p);
function updateTime() {
  $('turn').textContent = done()
    ? i18n('Бой окончен')
    : i18n('Ход ') +
      s.turn +
      ' / 10' +
      (deadline ? ' · ' + room + ' · ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + i18n(' с') : '');
}
function paint() {
  $('match').classList.toggle('cover', cover);
  $('match').className = (cover ? 'cover ' : '') + p;
  $('match').style.setProperty('--mine', getComputedStyle($('match')).getPropertyValue('--team'));
  updateTime();
  document.querySelector('.scores').innerHTML = sides
    .map(
      (side) =>
        '<span class="' +
        side +
        (side === p ? ' active' : '') +
        '">' +
        labels[side] +
        ' · ' +
        s.score[side] +
        '/15' +
        (locked.includes(side) ? ' ✓' : '') +
        '</span>',
    )
    .join('');
  const aim = target(s);
  const coords = aim.sample.map(xy);
  const mid = (axis) => (Math.min(...coords.map((x) => x[axis])) + Math.max(...coords.map((x) => x[axis]))) / 2;
  $('pattern').innerHTML = coords
    .map(
      ([x, y]) =>
        '<polygon points="' + hex(29) + '" transform="translate(' + (x - mid(0)) + ',' + (y - mid(1)) + ')"/>',
    )
    .join('');
  $('pattern').setAttribute('viewBox', '-147 -133 294 266');
  $('name').textContent = shape(aim.shapeClass) + ' · +2';
  $('hint').disabled = !editable();
  $('hint').textContent = example.length ? i18n('Убрать подсказку') : i18n('Показать вариант');
  const last = s.last;
  $('summary').textContent = last
    ? i18n('Ход ') +
      last.turn +
      ' · ' +
      sides
        .map((side) => labels[side] + ' +' + last.gain[side] + (last.bonus.includes(side) ? ' ★' : ''))
        .join(' / ')
    : i18n('До 15 очков · Корона +2, маяк +1. Повторите образец в любом повороте или отражении.');
  const recent = new Set(last ? Object.values(last.moves).flat() : []);
  const reveal = !cover && last && last.turn !== shownTurn;
  if(!cover) shownTurn=last?.turn || 0;
  nodes.forEach((g, i) => {
    const owner = s.board[i],
      crater = s.craters.includes(i);
    g.setAttribute(
      'class',
      [
        'hex-cell',
        owner,
        owner && 'held',
        homes[i] && 'base',
        points[i] && 'objective',
        crater && 'crater',
        recent.has(i) && 'recent',
        picked.includes(i) && 'draft',
        example.includes(i) && !picked.includes(i) && 'example',
      ]
        .filter(Boolean)
        .join(' '),
    );
    if(reveal && recent.has(i) && !reduced.matches) {
      const clash=sides.filter(k=>last.moves[k].includes(i)).length>1;
      const rim=g.querySelector('.hex-inner');
      rim.animate([
        {transform:'scale(.25)',opacity:0},
        {transform:'scale(1)',stroke:'#fff4bd',strokeWidth:5,opacity:1,offset:.28},
        {transform:clash?'scale(1.7)':'scale(1.17)',stroke:crater?'#63211a':'#ffba48',opacity:0}
      ],{duration:clash?820:570,delay:35*(i%5),easing:'ease-out'});
    }
    g.lastChild.textContent = crater ? '×' : homes[i] ? '♜' : points[i] === 2 ? '♛' : points[i] ? '◆' : '';
  });
  const check = inspect(s, p, picked);
  $('message').textContent = cover
    ? i18n('Передайте устройство · ') + labels[p]
    : done()
      ? (s.winners.length > 1 ? i18n('Общая победа · ') : i18n('Победа · ')) +
        s.winners.map((k) => labels[k]).join(', ')
      : !editable()
        ? i18n('Ход принят. Ждём остальных…')
        : labels[p] +
          ' · ' +
          picked.length +
          '/5 · ' +
          (i18n(check.error) || shape(check.shapeClass) + (check.match ? ' · SHAPE UP!' : ''));
  $('reset').hidden = !editable();
  $('submit').hidden = done() && mode === 'online' && p !== 'A';
  $('submit').disabled = !cover && !done() && (!editable() || !!check.error);
  $('submit').textContent = cover ? i18n('Я готов') : done() ? i18n('Ещё бой') : i18n('Подтвердить');
}
function show(state, side) {
  if (state.winners.length) music(state.winners.includes(side) || mode === 'local' ? 'win' : 'loss');
  else if (state.turn === 1) music('battle');
  if (s && s.turn !== state.turn) fx('stamp');
  s = state;
  p = side;
  example = [];
  picked = [];
  drag = null;
  $('lobby').hidden = true;
  $('match').hidden = false;
  paint();
}
function begin(type) {
  mode = type;
  moves = {};
  locked = [];
  cover = false;
  deadline = null;
  show(startTrio(), 'A');
}
$('local').onclick = () => begin('local');
$('bots').onclick = () => begin('bots');
$('reset').onclick = () => {
  picked = [];
  paint();
};
$('hint').onclick = () => {
  example = example.length ? [] : suggest(s, p, true) || [];
  paint();
  if (!example.length && !suggest(s, p, true))
    $('message').textContent = i18n('Нет места для образца. Выберите другую фигуру.');
};
$('submit').onclick = () => {
  if (cover) {
    cover = false;
    paint();
    return;
  }
  if (done()) {
    if (mode === 'online') ws.send(JSON.stringify({ type: 'TRIO_AGAIN' }));
    else begin(mode);
    return;
  }
  if (!editable() || inspect(s, p, picked).error) return;
  if (mode === 'online') {
    ws.send(JSON.stringify({ type: 'TRIO_MOVE', turn: s.turn, move: picked }));
    locked.push(p);
    paint();
    return;
  }
  moves[p] = picked;
  if (mode === 'bots') for (const side of ['B', 'C']) moves[side] = suggest(s, side);
  if (!moves.C) {
    cover = true;
    show(s, p === 'A' ? 'B' : 'C');
    return;
  }
  const next = resolveTrio(s, moves);
  moves = {};
  cover = mode === 'local' && !next.winners.length;
  show(next, 'A');
};
function touch(i) {
  if (!editable() || !Number.isInteger(i) || s.craters.includes(i) || (homes[i] && homes[i] !== p)) return;
  if (!picked.includes(i) && picked.length < 5) fx('brush');
  if (drag === 'erase') picked = picked.filter((k) => k !== i);
  else if (picked.length < 5 && !picked.includes(i)) picked.push(i);
  paint();
}
$('board').onpointerdown = (e) => {
  const i = Number(e.target.closest('[data-id]')?.dataset.id);
  if (!Number.isInteger(i)) return;
  e.preventDefault();
  drag = picked.includes(i) ? 'erase' : 'draw';
  touch(i);
};
$('board').onpointermove = (e) => {
  if (drag) touch(Number(document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-id]')?.dataset.id));
};
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointercancel', () => (drag = null));
$('help').onclick = $('rules').onclick = () => $('guide').showModal();
$('code').oninput = () =>
  ($('online').textContent = $('code').value.trim() ? i18n('Войти в комнату') : i18n('Создать комнату'));
function disconnected(reason) {
  music('menu');
  clearInterval(clock);
  ws?.close();
  ws = null;
  s = null;
  locked = [];
  drag = null;
  $('match').hidden = true;
  $('lobby').hidden = false;
  $('local').disabled = $('bots').disabled = $('online').disabled = $('code').disabled = false;
  $('note').textContent = reason;
}
$('online').onclick = () => {
  mode = 'online';
  let socket;
  try {
    socket = ws = new WebSocket(endpoint());
  } catch {
    return disconnected(i18n('Нет соединения с сервером.'));
  }
  $('note').textContent = i18n('Подключение…');
  $('local').disabled = $('bots').disabled = $('online').disabled = $('code').disabled = true;
  socket.onopen = () => socket.send(JSON.stringify({ type: 'TRIO_JOIN', code: $('code').value.trim() }));
  socket.onclose = () => {
    if (ws === socket) disconnected(i18n('Нет соединения с сервером.'));
  };
  socket.onmessage = (e) => {
    if (socket !== ws) return;
    const msg = JSON.parse(e.data);
    if (msg.error) return disconnected(i18n(msg.error));
    room = msg.code;
    if (!msg.state) {
      $('note').textContent =
        i18n('Код комнаты ') + room + i18n(' · Игроков ') + msg.count + i18n('/3. Передайте код друзьям. ');
      const cancel = document.createElement('button');
      cancel.textContent = i18n('Отменить');
      cancel.onclick = () => disconnected(i18n('Вы вышли из комнаты.'));
      $('note').append(cancel);
      const link = inviteURL(room, true);
      if (link) {
        const copy = document.createElement('button');
        copy.textContent = t('Copy link', 'Ссылка друзьям');
        copy.onclick = async () => {
          try {
            await navigator.clipboard.writeText(link);
            copy.textContent = '✓';
          } catch {
            copy.textContent = link;
          }
        };
        $('note').append(copy);
      }
      return;
    }
    deadline = msg.deadline;
    locked = msg.locked;
    if (!s || s.turn !== msg.state.turn || msg.state.winners.length || done()) show(msg.state, msg.player);
    else paint();
    clearInterval(clock);
    if (deadline) clock = setInterval(updateTime, 300);
  };
};

const invite = new URLSearchParams(location.search).get('room');
if (invite && /^[A-Z2-9]{4}$/i.test(invite)) {
  $('code').value = invite;
  $('online').click();
}
