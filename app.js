import { makeAtlas } from './atlas.js';
import { restoreJourney, award, encounter, forecast, unlocked } from './campaign.js';
import { data as chapters, cast } from './chronicle.js';
import { initial, puzzle } from './puzzles.js';
import { register, archive, tasks, firstVisit, inviteVoid, spirits, clearSpirits, saveBanner } from './legends.js';
import { createInitialState, validateMove, resolveTurn, getOpponent, getCell, countOwnedTiles, previewVoids, satisfiesAnchorRule, countLocalSupport, getHomeBaseOwner } from './engine.js';
import { shared, canEvolve, objective, weather } from './arts.js';
import { CLASS_META } from './classifier.js';
import { connect, endpoint, inviteURL } from './network.js';
import { Duel, lessonMove, shiftOK, defaults, soloRules, counters, completions, previousDraft } from './match.js';
import { draw, input, mini } from './board.js';
import { t, ru, fx, read, save, music, musicControl, toggle } from './sound.js';
import {
  levels, difficulties,
  names,
  skills,
  detail,
  maps,
  stages,
  shape,
  legend,
  events,
  guide,
  bonus,
  instructions,
  asText, powers, turnReport, beatsText,
} from './words.js';
const $ = (id) => document.getElementById(id),
  one = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const label = (e, v) => {
  if (typeof e === 'string') e = $(e);
  if (e.lastChild?.nodeType === 3) e.lastChild.textContent = v;
  else e.append(v);
};
const txt = (id, v) => ($(id).textContent = v),
  show = (id, yes) => ($(id).hidden = !yes),
  bind = (id, fn) => ($(id).onclick = fn);
const button = (id, name, css = '') => '<button id="' + id + '" class="' + css + '">' + name + '</button>';
const modal = $('modal'),
  code = $('input-room-code'),
  stage = $('game-stage');
let pref = {
  campaignUntimed: true,
  general: 'akira',
  map: 'valley',
  fog: false,
  untimed: false,
  generals: true,
  siege: true,
  combos: true,
  shifting: true,
  ...read('pref', {}),
};
const savedBot = read('bot','tactical');
const savedDifficulty = read('campaignDifficulty','hard');
let mode = 'campaign',
  difficulty = Object.hasOwn(difficulties,savedDifficulty) ? savedDifficulty : 'hard',
  bot = Object.hasOwn(levels,savedBot) ? savedBot : 'tactical',
  net =
    location.protocol === 'file:'
      ? 'broadcast'
      : /itch\.zone$/.test(location.host) && endpoint().includes(location.host)
        ? 'broadcast'
        : 'ws',
  cleared = Math.min(5, Number(read('cleared', 0)) || 0),
  journey = restoreJourney(read('fifthPoint',{}),cleared);
let atlas, returnTimer;
function saveJourney(){
  save('fifthPoint',journey);
}
function openAtlas(result) {
  disconnect();
  phase = ''; s = null; replaying = false; mode = 'campaign';
  show('game-stage',false);show('start-screen',false);
  music('menu');
  atlas ??= makeAtlas($('campaign-map'),journey,{
    save:saveJourney, leave:menu, settings:()=>({difficulty,general:pref.general,untimed:pref.campaignUntimed}),
    options:refreshPanel=>{
      modal.addEventListener('close',refreshPanel,{once:true});
      setup();
    },
    fight:id=>{ if(unlocked(journey,id)) solo(false,false,id); }
  });
  atlas(result);
}
function backToMap(){
  openAtlas(phase==='end' && s?.winner!==p?'loss':'');
}
let phase = '',
  s,
  p,
  side,
  move = [],
  original = [],
  other = [],
  visibleClass = null,
  replies = [],
  locked = false,
  skill = false,
  lesson = false,
  duel,
  conn,
  record = read('film', null),
  deadline,
  seconds,
  prevTick,
  auto,
  frames,
  index,
  replaying = false;
let blitz = read('blitz', false),
  task = null,
  hint = false,
  searchTimer,
  searching = false,
  won = [],
  botFallback = false;
let paint = 'add',
  lift = -1,
  notice = '';
const press = (attr, v) =>
  all('[data-' + attr + ']').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === v)));
const localize = () => {
  if (ru) {
    txt('lang', 'EN');
    txt('credits', 'Авторы');
    return;
  }
  for (const [id, v] of Object.entries({
    'btn-play-ai': 'Start battle',
    'btn-menu': 'Menu',
    learn: 'Tutorial',
    'btn-quick-match': 'Quick match',
    march: 'Story campaign',
    'btn-rematch': 'Rematch',
    'next-stage': 'Continue',
    'btn-clear': 'Clear',
    'btn-lock-in': 'Lock in',
  }))
    label(id, v);
  for (const b of all('[data-mode]'))
    label(b, { solo: 'Solo', duo: 'Duel', campaign: '‹ Story campaign' }[b.dataset.mode]);
  for (const b of all('[data-bot]')) label(b, levels[b.dataset.bot]);
  for (const b of all('[data-net]')) label(b, b.dataset.net === 'ws' ? 'Online' : 'Two tabs');
  for (const b of all('[data-review]')) label(b, b.closest('footer') ? 'Replay' : 'Last battle');
  label(one('.trio-link'), 'Trio');
  label(one('.menu-links [data-help]'), 'How to play');
  const aria = [
    'Main menu',
    'Game mode',
    'Difficulty',
    'Connection',
    'Room code',
    'How to play',
    'Settings and log',
    'Board of 91 hexes, 11 across',
  ];
  all('[aria-label]')
    .filter((b) => /[А-Яа-я]/.test(b.ariaLabel))
    .forEach((b, i) => (b.ariaLabel = aria[i] || ''));
  code.placeholder = 'Code';
  $('btn-clear').title = 'Clear (Esc)';
  $('btn-lock-in').title = 'Confirm (Enter)';
};
localize();
function popup(title, body) {
  txt('heading', title);
  $('content').innerHTML = body;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
bind('close', () => modal.close());
bind('lang', () => {
  save('language', ru ? 'en' : 'ru');
  location.reload();
});
bind('credits', () =>
  popup(
    t('Credits', 'Авторы'),
    '<h2>Silhouette Wars</h2><p>AI Browser Game Jam 6 · SHAPE UP</p><p>' +
      t('Developed by', 'Разработчики') + '<br><strong>Kr1ater · alexandr20818</strong></p><p>' +
      t(
        'Design and programming with OpenAI ChatGPT and Codex. Artwork with OpenAI ImageGen. Original score with OpenAI Sound. Effects synthesized with Web Audio.',
        'Дизайн и код с OpenAI ChatGPT и Codex. Графика с OpenAI ImageGen. Оригинальная музыка с OpenAI Sound. Эффекты на Web Audio.',
      ) +
      '</p><p><a target="_blank" rel="noopener" href="./assets/golos-OFL.txt">Golos Text</a> · <a target="_blank" rel="noopener" href="./assets/protest-OFL.txt">Protest Revolution</a> · SIL OFL 1.1</p>',
  ),
);
function blitzHelp() {
  return t(
    'Five turns. Draw five connected cells in 8 seconds, then move one in 3. The crown pays 2 and each beacon 1. Hold all three for +1 more. Most points wins, then most land. No siege, orders or evolution.',
    'Пять ходов. Собери пять связанных клеток за 8 секунд и сдвинь одну за 3. Корона даёт 2 очка, маяки по 1. Все три точки дают ещё +1. Побеждает лидер по очкам, затем по территории. Без осады, приказов и эволюции.',
  );
}
function help() {
  const examples = Object.keys(CLASS_META)
    .map(
      (cl, i) =>
        '<div>' + mini(lessonMove(i)) + '<b>' + shape(cl) + '</b><br> ↘ ' + shape(CLASS_META[cl].beats) + '</div>',
    )
    .join('');
  const fast = s?.config.blitz ?? (blitz && mode !== 'campaign');
  const soloClassic = s ? s.config.forwardStart : mode === 'solo' && !blitz;
  const onRoute = s ? s.config.encounter!=null : mode==='campaign';
  const intro = onRoute ? t(
    'Campaign · Win at the outpost, choose one ally and defeat the boss. The gold outline marks a boss target. Select the power above the board for its rules.',
    'Кампания · Победи на заставе, выбери одного союзника и одолей босса. Золотой контур отмечает цель босса. Нажми на название приёма над полем, чтобы прочитать правила.'
  ) : soloClassic ? t(
    'Solo · 9 points or two supplied enemy keeps. In your first battle turn 1 is untimed, turn 2 gives 18 + 6 seconds. Use Recall to edit the previous formation.',
    'Против ИИ · 9 очков или два вражеских дома со снабжением. В первом бою первый ход без таймера, второй — 18 + 6 секунд. «Вернуть строй» подставляет прошлую пятёрку для правки.',
  ) : '';
  popup(
    t('Field manual', 'Правила боя'),
    (intro ? '<p><b>' + intro + '</b></p>' : '') + '<p>' +
      (fast ? blitzHelp() : onRoute ? t(
        'Join five hexes touching your land. After the reveal, keep the shape or move one hex. Toggle the clock in Commander on the map.',
        'Соедини пять клеток у своей земли. После раскрытия оставь строй или передвинь одну клетку. Таймер можно включить на карте в меню «Полководец».'
      ) : guide[0]) +
      '</p><div class="examples">' +
      examples +
      '</div><p>' +
      guide[2] +
      '</p><p>' +
      t('The fifth hex picks the class. A spear spans four hex steps. A shield has a triangle of three touching cells. The remaining open shapes are pincers. Gold marks a counter to the current enemy plan. They can still shift.',
        'Класс задаёт пятёрка. У копья крайние клетки отстоят на четыре шага. В щите есть треугольник из трёх взаимно соседних клеток. Остальные формы — клещи. Золото показывает ответ на открытый план. Противник тоже может перестроиться.') +
      '</p><p>' + t('Equal classes compare nearby owned cells from before the turn. A tie creates a crater for one turn. Free attacks hit armor first. A spear ignores it. Pincers need four friendly neighbors, including three in this formation.',
      'При равных классах считаются соседи до хода. При равной поддержке возникает кратер на ход. Броня защищает от свободного удара, копьё её пробивает. Для охвата нужны четыре своих соседа, из них три в фигуре.') +
      (fast ? '</p>' : '</p><p>' + guide[1] +
      '</p><p>' +
      guide[3] +
      '</p><h3>Shape up</h3>' +
      guide
        .slice(4,onRoute?7:undefined)
        .map((x) => '<p>' + x + '</p>')
        .join('') +
      '<p>' +
      t(
        'Storm a bastion by including it, two neighboring non-home cells and a supplied tile in one shape.',
        'Для штурма бастиона включи в фигуру сам бастион, две соседние клетки вне баз и свою клетку со снабжением.',
      ) +
      '</p><h3>' + t('Sixth hex', 'Шестая клетка') + '</h3><p>' +
      Object.values(powers).join('<br>') + '</p>'),
  );
}
all('[data-help]').forEach((b) => (b.onclick = help));
const offerLesson = () => mode === 'solo' && !blitz && firstVisit();
function challengeControls() {
  const heading = t('Difficulty','Сложность');
  return '<div class="challenge-title">'+heading+'</div><div class="choices difficulty" role="group" aria-label="'+heading+'">'+
    Object.entries(difficulties).map(([id,name]) =>
      '<button data-difficulty="'+id+'"><i></i>'+name+'</button>').join('')+'</div>';
}
$('challenge').innerHTML = challengeControls();
function bindDifficulty(root) {
  for(const b of root.querySelectorAll('[data-difficulty]')) b.onclick = () => {
    difficulty = b.dataset.difficulty;
    save('campaignDifficulty', difficulty);
    refresh();
  };
}
bindDifficulty($('challenge'));
function refresh() {
  show('return-story',mode!=='campaign');
  const anchor = $(mode==='campaign'?'campaign-options':'ruleset');
  if(anchor.nextElementSibling!==$('setup-open')) anchor.after($('setup-open'));
  press('difficulty',difficulty);
  $('difficulty-note') && txt('difficulty-note',{
    easy:t('Opponents give you time to advance in the first chapters.','В первых главах соперники дают время на наступление.'),
    normal:t('Rivals contest objectives from the start and get stronger each chapter.','Соперники сразу борются за точки и становятся сильнее по ходу кампании.'),
    hard:t('Masters simulate replies and compare shifts before committing.','Мастера просчитывают ответы и сравнивают варианты сдвига.')
  }[difficulty]);
  label('btn-play-ai', offerLesson() ? t('First clash', 'Первая схватка') : t('Start battle', 'Начать бой'));
  label('learn', offerLesson() ? t('Skip tutorial', 'Пропустить урок') : t('Tutorial', 'Обучение'));
  one('.subtitle').textContent = t('SHAPE UP · SHIFT ONE HEX', 'SHAPE UP · СДВИГ ОДНОЙ КЛЕТКИ');
  show('ruleset', mode !== 'campaign');
  press('rule', blitz ? 'blitz' : 'classic');
  one('[data-rule=classic]').textContent = t('Classic', 'Классика');
  one('[data-rule=blitz]').textContent = t('Blitz', 'Блиц') + ' · 60 ' + t('s', 'с');
  for (const m of ['solo', 'campaign', 'duo']) show(m + '-options', mode === m);
  press('mode', mode);
  press('bot', bot);
  press('net', net);
  const province = Math.floor(journey.cursor/4);
  const a = encounter(journey.cursor,journey.allies[province],difficulty);
  txt(
    'setup-text',
    [
      names[pref.general],
      mode==='campaign'?t('The Fifth Point','Пятая точка'):maps[pref.map],
      ((mode === 'solo' && pref.untimed)||(mode==='campaign' && pref.campaignUntimed)) ? '∞' : (mode === 'campaign' ? a.turnTimerSec : 12) + ' + 4 ' + t('s', 'с'),
    ].join(' · '),
  );
  if (mode === 'solo' && !blitz) {
    const clock = pref.untimed ? '∞' : !read('soloDone', false) ? t('Turn 1 ∞', 'Ход 1 ∞') : t('12 + 4 s','12 + 4 с');
    txt('setup-text', [names[pref.general], maps[pref.map], t('9 pts', '9 очк.'), clock].join(' · '));
  }
  if (blitz && mode !== 'campaign')
    txt(
      'setup-text',
      t('5 rounds · 7 wide · ', '5 ходов · 7 в ширину · ') +
        (pref.untimed && mode === 'solo' ? '∞' : '8 + 3 ' + t('s', 'с')),
    );
  txt('province-open', t('Chapter ', 'Глава ') + (province + 1) + ' / 5   ·   ' + chapters[province].title + '  ›');
  show('btn-quick-match', net === 'ws');
  one('.replay-link').hidden = !record;
  txt(
    'net-mode-hint',
    net === 'ws'
      ? t('Share the room code with a friend.', 'Сообщи другу код комнаты.')
      : t('Open this game twice in one browser.', 'Открой игру в двух вкладках одного браузера.'),
  );
  txt('btn-room-join', code.value.trim() ? t('Join room', 'Войти') : t('Create room', 'Создать комнату'));
}
for (const b of all('[data-mode],[data-net],[data-bot]'))
  b.onclick = () => {
    mode = b.dataset.mode || mode;
    if (b.dataset.bot) save('bot', bot = b.dataset.bot);
    net = b.dataset.net || net;
    refresh();
  };
code.oninput = refresh;
code.onkeydown = (e) => {
  if (e.key === 'Enter') $('btn-room-join').click();
};
bind('province-open', () => openAtlas());
for (const b of all('[data-rule]'))
  b.onclick = () => {
    blitz = b.dataset.rule === 'blitz';
    save('blitz', blitz);
    refresh();
  };
function setup() {
  const fast = blitz && mode !== 'campaign';
  const opts =
    mode === 'solo'
      ? {
          untimed: t('No timer', 'Без таймера'),
          generals: t('Commanders', 'Полководцы'),
          combos: t('Combos', 'Серии'),
          siege: t('Siege', 'Осада'),
          shifting: t('Changing terrain', 'События поля'),
        }
      : {};
  if(mode==='campaign') opts.campaignUntimed=t('No timer','Без таймера');
  if (fast) for (const k of Object.keys(opts)) if (k !== 'untimed') delete opts[k];
  if (!fast && mode !== 'campaign') opts.fog = t('Fog', 'Туман');
  popup(
    t('Battle settings', 'Настройки боя'),
    '<div class="generals">' +
      Object.entries(names)
        .map(([k, v]) => '<button data-general="' + k + '"><i class="face ' + k + '"></i>' + v + '</button>')
        .join('') +
      '</div><p id="ability"></p>' +
      (mode === 'campaign'
        ? challengeControls()+'<p id="difficulty-note"></p>'
        : '<div class="choices">' +
          Object.entries(maps)
            .map(([k, v]) => '<button data-map="' + k + '">' + v + '</button>')
            .join('') +
          '</div>') +
      '<div class="checks">' +
      Object.entries(opts)
        .map(
          ([k, v]) =>
            '<label><input id="' + k + '" type="checkbox" ' + (pref[k] ? 'checked' : '') + '> ' + v + '</label>',
        )
        .join('') +
      '</div>' +
      (mode === 'duo'
        ? '<label>' + t('Online server', 'Сетевой сервер') + '<input id="host" placeholder="wss://…/ws"></label>'
        : '') +
      musicControl() +
      button('done', t('Done', 'Готово'), 'brush'),
  );
  const update = () => {
    press('general', pref.general);
    press('map', pref.map);
    txt('ability', fast ? blitzHelp() : skills[pref.general] + ' · ' + detail(pref.general));
    if (fast) {
      one('#content .generals').hidden = true;
      one('#content .choices').hidden = true;
    }
    save('pref', pref);
    refresh();
  };
  bindDifficulty(modal);
  for (const b of all('[data-general],[data-map]'))
    b.onclick = () => {
      Object.assign(pref, b.dataset);
      update();
    };
  for (const k of Object.keys(opts))
    $(k).onchange = () => {
      pref[k] = $(k).checked;
      update();
    };
  if ($('host')) $('host').value = endpoint();
  update();
  bind('done', () => {
    if ($('host')) {
      const v = $('host').value.trim();
      if (v && !/^wss?:\/\/[^\s]+\/ws$/.test(v)) {
        txt('ability', t('Enter ws:// or wss:// ending in /ws', 'Укажи ws:// или wss:// с путём /ws'));
        return;
      }
      try {
        localStorage.setItem('sw-server', v);
      } catch {}
    }
    modal.close();
  });
}
bind('setup-open', setup);
one('[data-settings]').onclick = () => {
  popup(
    t('Battle log', 'Журнал боя'),
    button('mute', one('.audio').textContent) +
      musicControl() +
      '<p>' +
      names[s.config['general' + p]] +
      ' · ' +
      detail(s.config['general' + p]) +
      '</p>' +
      s.history.map((h) => '<p>' + h.turn + ' · ' + asText(h) + '<br>' + summarize(h, p) + '</p>').join(''),
  );
  bind('mute', () => {
    toggle();
    txt('mute', one('.audio').textContent);
  });
};
function stopSearch() {
  clearTimeout(searchTimer);
  searching = false;
}
function disconnect() {
  clearTimeout(returnTimer);
  stopSearch();
  clearSpirits();
  task = null;
  hint = false;
  botFallback = false;
  won = [];
  clearInterval(auto);
  duel?.stop();
  conn?.close();
  duel = null;
  conn = null;
}
window.addEventListener('pagehide', disconnect);
function menu() {
  disconnect();
  phase = '';
  s = null;
  replaying = false;
  show('game-stage', false);
  show('start-screen', true);
  refresh();
  music('menu');
}
bind('btn-menu', () => duel && s?.config.encounter!=null ? backToMap() : menu());
function enter() {
  show('start-screen', false);
  show('game-stage', true);
  show('boss-alert',false);
  show('status-banner', false);
  stage.className = 'game-stage';
  show('victory', false);
  replaying = false;
  music('battle');
}
function solo(tutorial = false, fallback = false, id = journey.cursor) {
  disconnect();
  enter();
  lesson = tutorial;
  botFallback = fallback;
  const mission = mode === 'campaign' ? encounter(id,journey.allies[Math.floor(id/4)],difficulty) : {};
  const config = tutorial
    ? { lesson: true, trial: 'counter' }
    : {
        ...pref,
        blitz: mode !== 'campaign' && blitz,
        seed: Math.floor(Math.random() * 250),
        generalA: pref.general,
        generalB: pref.general === 'tomoe' ? 'ren' : 'tomoe',
        ...mission,
      };
  if (!tutorial && !fallback && mode === 'solo' && !blitz) {
    Object.assign(config, soloRules, { gentleStart: !read('soloDone', false) });
  }
  if (mode === 'campaign' && !tutorial) config.untimed=pref.campaignUntimed;
  if (fallback)
    Object.assign(config, { untimed: false, generals: true, siege: true, shifting: true, combos: true });
  if (tutorial) task = puzzle('counter');
  duel = new Duel(config, (_, m) => receive(m), mission.level || bot);
  duel.start();
}
txt('tasks', t('Trials', 'Задачи'));
txt('archive', t('Clan scroll', 'Свиток клана'));
txt('hint', t('Hint', 'Подсказка'));
txt('more-tasks', t('More trials', 'Все задачи'));
txt('banner', t('Save scroll', 'Свиток'));
function startTask(id, d = {}) {
  modal.close();
  disconnect();
  enter();
  lesson = false;
  task = puzzle(id, d.mirror);
  duel = new Duel({ trial: id, mirror: !!d.mirror, daily: d.n }, (_, m) => receive(m), 'easy');
  duel.start();
}
bind('tasks', () => tasks(popup, startTask));
bind('archive', () => archive(popup));
bind('hint', () => {
  hint = !hint;
  render();
});
bind('more-tasks', () => tasks(popup, startTask));
bind('banner', () => saveBanner(s, p, popup));
bind('learn', () => {
  if (!offerLesson()) return solo(true);
  save('trained', true);
  solo();
});
bind('btn-play-ai', () => solo(offerLesson()));
bind('follow-up', () => {
  if (lesson) {
    mode = 'solo';
    blitz = true;
    return solo();
  }
  startTask('void');
});
txt('recall', t('Recall', 'Вернуть строй'));
$('recall').title = t('Edit your last five hexes', 'Вернуть доступные клетки прошлого хода');
bind('recall', () => {
  if (!canEdit() || phase !== 'plan' || task) return;
  move = previousDraft(s, p);
  change();
  if (!satisfiesAnchorRule(s.cells, p, move)) {
    notice = t('Reconnect to your land', 'Восстанови связь со своей землёй');
    render();
  }
});
bind('march', () => openAtlas());
function wait(message) {
  stage.className = 'game-stage waiting';
  phase = 'wait';
  show('status-banner', true);
  txt('status-banner-text', message);
  txt('status-banner-actions', '');
  txt('timer-text', '');
  txt('turn-label', '');
  txt('phase-badge', '');
}
function fallbackNotice() {
  if (!searching) return;
  txt(
    'status-banner-text',
    t(
      'Searching for a rival. A bot will join after 12 seconds.',
      'Ищем соперника. Через 12 секунд начнётся матч с ботом.',
    ),
  );
  $('status-banner-actions').innerHTML = button('vsai', t('Play bot now', 'Играть с ботом'));
  bind('vsai', () => solo(false, true));
}
function online(quick = false) {
  disconnect();
  enter();
  lesson = false;
  s = null;
  const id = code.value.trim().toUpperCase();
  wait(t('Connecting…', 'Подключение…'));
  if (quick) {
    searching = true;
    searchTimer = setTimeout(() => {
      if (searching) solo(false, true);
    }, 12000);
    fallbackNotice();
  }
  try {
    conn = connect(
      net === 'broadcast',
      {
        type: quick ? 'QUICK_MATCH' : id ? 'JOIN_ROOM' : 'CREATE_ROOM',
        code: quick ? '' : id,
        blitz,
        general: pref.general,
        map: pref.map,
        fog: pref.fog,
      },
      receive,
    );
  } catch {
    if (searching) return fallbackNotice();
    wait(t('Server unavailable. Check your room settings.', 'Сервер недоступен. Проверь настройки комнаты.'));
  }
}
bind('btn-room-join', () => online());
bind('btn-quick-match', () => online(true));
function receive(m) {
  if (m.type === 'WAIT') {
    if (searching) return fallbackNotice();
    wait(t('Room ', 'Комната ') + m.code + t(' · Waiting for a rival', ' · Ждём соперника'));
    const url = new URL(location.href);
    url.searchParams.set('room', m.code);
    url.searchParams.set('net', net);
    $('status-banner-actions').innerHTML =
      button('copy', t('Copy code', 'Скопировать код')) +
      (net === 'broadcast'
        ? '<a href="' +
          url.href +
          '" rel="noopener" target="_blank">' +
          t('Open second tab', 'Открыть вторую вкладку') +
          '</a>'
        : '');
    if (net === 'ws') {
      const link = inviteURL(m.code);
      if (link) {
        const share = document.createElement('button');
        share.textContent = t('Copy link', 'Ссылка другу');
        share.onclick = async () => {
          try {
            await navigator.clipboard.writeText(link);
            share.textContent = '✓';
          } catch {
            share.textContent = link;
          }
        };
        $('status-banner-actions').append(share);
      }
    }
    bind('copy', async () => {
      try {
        await navigator.clipboard.writeText(m.code);
        txt('copy', '✓');
      } catch {
        txt('copy', m.code);
      }
    });
    return;
  }
  if (m.type === 'INVITE') {
    txt('btn-rematch', t('Accept rematch', 'Принять реванш'));
    return;
  }
  if (m.type === 'OPPONENT_LEFT' || m.type === 'MISSING') {
    if (searching) return fallbackNotice();
    if (phase === 'end' || phase === 'replay') {
      conn?.close();
      conn = null;
      show('btn-rematch', false);
      return;
    }
    disconnect();
    wait(
      m.type === 'MISSING'
        ? t('Room not found or full.', 'Комната занята или не найдена.')
        : s
          ? t('Connection lost or opponent left.', 'Связь потеряна или соперник вышел.')
          : t(
              'Server unavailable. Choose Two tabs or configure a WebSocket server in battle settings.',
              'Сервер недоступен. Выбери «Две вкладки» или укажи WebSocket-сервер в настройках боя.',
            ),
    );
    return;
  }
  if (m.type !== 'PHASE') return;
  stopSearch();
  if (m.phase === 'plan' && m.state.turn === 1) {
    won = [];
    if (modal.open) modal.close();
  }
  if (replaying || phase === 'wait' || phase === 'end') enter();
  clearInterval(auto);
  stage.className = 'game-stage';
  show('status-banner', false);
  phase = m.phase;
  s = m.state;
  p = m.side;
  side = getOpponent(p);
  locked = false;
  lift = -1;
  paint = null;
  notice = '';
  original = m.own || [];
  move = original.slice();
  other = m.other || [];
  visibleClass = m.otherClass || null;
  replies = phase === 'shift' && !task ? counters(s, p, original, other, visibleClass) : [];
  notice = '';
  if (phase === 'plan' || task) {
    skill = false;
    if (s.turn === 1) music('battle');
  }
  seconds = m.time;
  deadline = Date.now() + seconds * 1000;
  prevTick = null;
  if (phase === 'shift') fx('stamp');
  if (phase === 'reveal' || phase === 'end') fx('stamp');
  if (phase === 'end') {
    won = register(s, p);
    if (lesson) save('trained', true);
    if (s.config.forwardStart) save('soloDone', true);
    music(s.winner === side ? 'loss' : 'win');
    if (!task) {
      record = { config: s.config, history: s.history, p };
      save('film', record);
    }
    if (duel && s.config.encounter!=null && p===s.winner && award(journey,s.config.encounter)) {
      saveJourney();
      if (journey.arrival!=null) {
        cleared=Math.max(cleared,journey.arrival+1);
        save('cleared',cleared);
        const ended=duel;
        returnTimer=setTimeout(()=>{
          if (duel===ended && phase==='end' && !modal.open) backToMap();
        },2400);
      }
    }
  }
  render();
  tick();
}
function tick() {
  if (!s || !['plan', 'shift', 'reveal', 'end', 'replay'].includes(phase)) return;
  const left = Math.max(0, deadline - Date.now()),
    n = Math.ceil(left / 1000);
  const running = seconds > 0 && ['plan', 'shift'].includes(phase);
  txt('timer-text', running ? n + ' ' + t('s', 'с') : ['plan', 'shift'].includes(phase) ? '∞' : '');
  $('timer-fill').style.width = (running ? left / (seconds * 10) : 100) + '%';
  $('timer-fill').classList.toggle('low', running && n <= 3);
  if (running && n > 0 && n <= 3 && n !== prevTick && !locked) fx('tick');
  prevTick = n;
}
setInterval(tick, 90);
const canEdit = () => !!s && !locked && ['plan', 'shift'].includes(phase) && !modal.open;
const target = () => (task ? (lesson && phase === 'plan' ? task.start : task.answer) : []);
const ready = () =>
  validateMove(s, p, move).valid &&
  (!lesson || shared(move, target()) === 5) &&
  (phase !== 'shift' || shiftOK(original, move));
function send(type) {
  const m = { type, turn: s.turn, phase, move, skill };
  if (duel) duel.receive('A', m);
  else conn?.send(m);
}
function change() {
  notice = '';
  send('DRAFT');
  render();
}
input((c, kind) => {
  if (!canEdit()) return;
  const cell = getCell(s.cells, c.q, c.r);
  if (cell.blocked || cell.crater || shared(task?.fixed || [], [c])) return;
  if (lesson && phase === 'shift' && lift < 0 && shared(target(), [c])) return;
  if (lesson && !shared(target(), [c]) && !(phase === 'shift' && lift < 0)) return;
  const i = move.findIndex((n) => n.q === c.q && n.r === c.r);
  if (kind !== 'drag') paint = kind === 'erase' || i >= 0 ? 'erase' : 'add';
  if (phase === 'shift') {
    if (kind === 'drag' && lift < 0) return;
    if (lift < 0) {
      if (i < 0) return;
      const changed = move.findIndex((n) => !shared(original, [n]));
      if (changed >= 0 && i !== changed) {
        move = original.slice();
        lift = -1;
        change();
        return;
      }
      lift = i;
      move.splice(i, 1);
    } else {
      if (i >= 0 || kind === 'erase') return;
      const candidate = move.slice();
      candidate.splice(lift, 0, c);
      if (!shiftOK(original, candidate) || !validateMove(s, p, candidate).valid) {
        notice = t('Choose a connected hex', 'Нужна соседняя клетка');
        render();
        return;
      }
      move = candidate;
      lift = -1;
    }
  } else {
    if (paint === 'erase' && i >= 0) move.splice(i, 1);
    else if (paint === 'add' && i < 0 && (move.length < 5 || (move.length === 5 && canEvolve(s, p, move))))
      move.push(c);
    else return;
  }
  fx('brush');
  change();
});
function reset() {
  if (!canEdit()) return;
  move = original.slice();
  lift = -1;
  change();
}
function submit() {
  if (!canEdit() || !ready()) return;
  locked = true;
  fx('stamp');
  render();
  send('LOCK');
}
bind('btn-clear', reset);
bind('btn-lock-in', submit);
window.addEventListener('keydown', (e) => {
  if (e.repeat || !canEdit() || e.target.closest('input,select')) return;
  if (e.target.closest('button') && e.target.matches(':focus-visible') && e.code !== 'Escape') return;
  if (e.code === 'Escape') reset();
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    submit();
  }
});
bind('skill', () => {
  if (canEdit()) {
    skill = !skill;
    change();
  }
});
function summarize(h, p) {
  if (!h) return '';
  const {clash,score,details} = turnReport(h,p);
  const b=h.boss, power=b && chapters[Math.floor(b.id/4)].power+' · '+(b.cancelled?t('Ally','Союзник'):
    b.broken?t('Broken','Разрушена'):b.count===0?t('Prevented','Отбито'):
    b.id===3||b.id===19?t('Enemy +1','Враг +1'):'× '+b.count);
  return [clash,score,details,power].filter(Boolean).join(' · ');
}
const more = (cl) => shape(cl) + '  ›  ' + shape(CLASS_META[cl].beats);
function HUD(k) {
  const tag = k.toLowerCase(),
    panel = $('score-' + tag),
    goal = s.config.vpToWin,
    g = s.config['general' + k],
    art = s.art[k],
    last = s.history.at(-1);
  const crest=panel.querySelector('.crest'), id=s.config.encounter;
  const rival=k==='B' && id!=null;
  crest.className='crest face '+g;
  if (rival) {
    const url=cast(Math.floor(id/4));
    if (crest.dataset.id!==String(id)) {
      crest.dataset.id=id;
      crest.style.backgroundImage='url("'+url+'")';
      crest.style.backgroundSize='200% 200%';
      crest.style.backgroundPosition=(id%2?100:0)+'% '+(id%4>=2?100:0)+'%';
    }
  } else if (crest.dataset.id!=null) {
    delete crest.dataset.id; crest.removeAttribute('style');
  }
  txt('label-' + tag, rival ? chapters[Math.floor(id/4)].people[id%4][0] : names[g] + (p === k ? t(' · You', ' · Вы') : botFallback ? t(' · Bot', ' · Бот') : ''));
  txt('vp-' + tag, s.vp[k] + (task || s.config.blitz ? '' : ' / ' + goal));
  panel.querySelector('.progress').style.setProperty('--points', Math.min(100, (s.vp[k] / goal) * 100) + '%');
  txt(
    'tiles-' + tag,
    countOwnedTiles(s.cells, k) +
      t(' land', ' клеток') +
      (s.config.generals ? '  ·  ' + '◆'.repeat(art.seals) + '◇'.repeat(3 - art.seals) : ''),
  );
  txt('gain-' + tag, last ? shape(last['class' + k]) + '   +' + last.vpGained[k] : '');
  let box = panel.querySelector('.mastery');
  if (!box) {
    box = document.createElement('div');
    box.className = 'mastery';
    panel.append(box);
  }
  box.replaceChildren();
  box.hidden = !s.config.arts || !!task;
  for (const cl of Object.keys(art.xp)) {
    const row = document.createElement('div'),
      rank = art.xp[cl];
    row.textContent =
      (rank === 2 ? shape(cl) + ' · ' + legend[cl] : shape(cl)) +
      '  ' +
      (art.used[cl] ? '✓' : rank === 2 ? 'VI' : rank === 1 ? 'II' : 'I');
    if (rank === 2 && !art.used[cl]) row.className = 'evolved';
    box.append(row);
  }
}
function renderOmen(f,h,edit){
  const id=s.config.encounter, boss=id%4===3;
  show('boss-alert',boss);
  if(!boss)return;
  const chapter=chapters[Math.floor(id/4)];
  let detail=chapter.power;
  const e=h?.boss;
  if(!edit && e){
    detail+=' · '+(e.cancelled?t('Ally intervened','Союзник помог'):e.broken?t('Copy broken','Копия разрушена'):
      !e.count?t('Prevented','Отбито'):id===3||id===19?t('Enemy +1','Враг +1'):
      id===7?t('Blocked','Заслон')+' × '+e.count:id===11?t('Troops landed','Высадка'):t('Armor','Броня')+' × '+e.count);
  }else if(f){
    detail+=' · '+(f.cancelled?t('Ally cancels','Союзник отменит'):
      id===3?t('Beacon +1','Маяк +1'):id===7?t('Block × ','Заслон × ')+f.duration:
      id===11?t('Bridge → landing','Мост → десант'):id===19&&!f.advanced?t('Change shape','Смени силуэт'):
      t('Avoid ','Смени класс · ')+shape(f.match));
    if(f.due!==s.turn)detail+=' · '+t('T','Ход ')+f.due;
  }else if(id===19 && s.history.some(x=>x.boss?.broken)) detail+=' · '+t('Broken','Разрушена');
  txt('boss-alert',detail+'  ⓘ');
  $('boss-alert').onclick=()=>popup(chapter.people[3][0]+' · '+chapter.power,
    '<p>'+chapter.rule+'</p><p>'+chapter.counter+'</p>'+
    (s.config.ally?'<p>'+chapter.people[s.config.ally][0]+' · '+chapter.people[s.config.ally][3]+'</p>':''));
}
function render() {
  const edit = ['plan', 'shift'].includes(phase),
    shift = phase === 'shift',
    end = phase === 'end',
    film = phase === 'replay',
    h = s.history.at(-1);
  const info = validateMove(s, p, move),
    valid = edit && ready(),
    cl = info.classification?.shapeClass;
  const enemy = visibleClass;
  const report = turnReport(h,p);
  const advanced = cl && canEvolve(s, p, move),
    g = s.config['general' + p],
    a = s.art[p],
    pat = objective(s);
  const last = s.lastMove[p],
    live =
      s.config.arts &&
      last &&
      cl &&
      last.shapeClass !== cl &&
      shared(last.cells.slice(0, 5), move.slice(0, 5)) === 4;
  if ($('playbar')) show('playbar', film);
  stage.classList.toggle('finished', end || film);
  stage.classList.toggle('shifting', shift);
  stage.classList.toggle('tutorial', !!lesson);
  stage.dataset.side = p;
  txt('turn-label', t('Turn ', 'Ход ') + (edit ? s.turn : h?.turn || 0) + ' / ' + s.config.maxTurns);
  txt('phase-badge', stages[phase]);
  label('btn-menu',duel && s.config.encounter!=null?t('Map','Карта'):t('Menu','В меню'));
  const omen = edit ? forecast(s) : null;
  renderOmen(omen,h,edit);
  HUD('A');
  HUD('B');
  const targets = (lesson || hint) && edit ? target().filter((c) => !shared(move, [c])) : [];
  const options = edit && !locked && !lesson && (!shift || lift >= 0)
    ? completions(s, p, move, original, lift) : [];
  const best = replies.filter(x => x.lift === lift);
  for (const x of options) x.best = best.some(y => y.c.idx === x.c.idx);
  const lifts = shift && lift < 0 && !locked && shared(move, original) === original.length &&
    enemy && CLASS_META[cl]?.beats !== enemy ? replies.map(r => original[r.lift]) : [];
  const voids = edit && !lesson && !locked && (cl || options.length) && (!task || hint) ? c => {
    const plan = c && options.length ? options.find(x => shared([c], [x.c]))?.move : move;
    return plan ? previewVoids(s, p, plan, other, skill) : [];
  } : null;
  draw(s, p, move, other, targets, phase, cl, { options, lifts, live, voids, omen, fixed: task?.fixed });
  show('recall', !task && phase === 'plan' && !locked && !move.length && previousDraft(s,p).length > 0);
  spirits(s, p, phase, cl, enemy);
  stage.classList.toggle('compact', !!s.config.blitz);
  show('hint', edit && !!task && !lesson);
  txt('hint', hint ? t('Hide hint', 'Скрыть') : t('Hint', 'Подсказка'));
  if (task && (lesson || hint) && shift && edit && lift < 0)
    for (const c of move)
      if (!shared([c], target())) one('[data-q="' + c.q + '"][data-r="' + c.r + '"]').classList.add('liftme');
  show('pattern', edit && !lesson && s.config.generals && !s.spent[p]);
  show('skill', edit && s.config.generals && !lesson);
  $('pattern').innerHTML = mini(pat.sample) + t('Seal', 'Печать');
  $('pattern').classList.toggle('matched', info.classification?.shapeName === pat.code);
  $('skill').disabled = locked || a.seals < 3 || s.spent[p];
  $('skill').setAttribute('aria-pressed', String(skill));
  txt('skill', skills[g] + '  ' + (s.spent[p] ? '✓' : a.seals + '/3'));
  $('skill').title = detail(g);
  const next = weather(s, s.turn + 1),
    current = weather(s),
    chain = s.chain[p].map(shape).join(' + ');
  const tie = shared(move, other) > 0;
  txt(
    'chain',
    !edit
      ? h
        ? asText(h)
        : ''
      : lesson
        ? t('Spear › Shield › Pincer › Spear', 'Копьё › Щит › Клещи › Копьё')
        : shift
          ? enemy
            ? t('Rival · ', 'Враг · ') + shape(enemy)
            : t('Fog', 'Туман')
          : next
            ? t('Next · ', 'Далее · ') + events[next]
            : current
              ? events[current]
              : chain && s.config.combos
                ? chain
                : t('Keep 2 forts or score ', 'Два дома или ') + s.config.vpToWin + t(' points', ' очк.'),
  );
  let tip = t('Draw 5 touching your territory', 'Соедини 5 клеток у своей земли');
  if (shift)
    tip =
      lift >= 0
        ? t('Place the lifted hex', 'Поставь снятую клетку')
        : t('Move one hex or hold', 'Перенеси клетку или оставь строй');
  if (lesson && edit)
    tip = !shift
      ? t('Follow the five dots from blue to the crown.', 'Пройди по пяти меткам от синих домов до короны.')
      : lift < 0
        ? t('Pincers beat your spear. Lift the flashing hex.', 'Клещи бьют копьё. Сними мигающую клетку.')
        : t('Place the hex on the dotted mark to form a shield.', 'Поставь клетку на метку, чтобы собрать щит.');
  let readyText = t('Ready to lock in', 'Можно подтверждать');
  if (shift) {
    readyText = enemy ? t('No overlap', 'Без пересечения') : t('Class hidden by fog', 'Класс скрыт туманом');
    if (tie && cl && enemy) {
      const counter = CLASS_META[enemy].losesTo;
      if (cl === counter) readyText = beatsText(cl);
      else if (replies.length && shared(move,original) === original.length)
        readyText = t('Counter with ', 'Ответ — ') + shape(counter);
      else if (cl === enemy) {
        const contested = move.filter(c => shared([c],other)).map(c => getCell(s.cells,c.q,c.r))
          .sort((a,b) => (b.point?.vp || 0) - (a.point?.vp || 0))[0];
        const support = k => countLocalSupport(s.cells,k,contested.q,contested.r) +
          (s.config.homeBaseBastion && contested.owner === k && getHomeBaseOwner(contested.q,contested.r) === k ? 2 : 0);
        if (!s.config.fog && !s.eclipse) readyText = support(p) === support(side)
          ? t('Crater if both hold', 'Если оба останутся, будет кратер')
          : t('Support ', 'Поддержка ') + support(p) + ' / ' + support(side);
        else readyText = t('Support decides', 'Решает поддержка');
      } else readyText = shared(move, original) !== original.length
        ? t('Reset to try another shift','Верни строй для другого сдвига')
        : t('No counter on this target','На этой цели нет контрхода');
    }
    if (!lesson && lift >= 0 && best.length)
      tip = t('Gold marks a counter to the revealed plan', 'Золото отмечает ответ на открытый план');
  }
  let feedback = valid ? readyText : tip;
  if (lesson && edit && !valid)
    feedback = shift
      ? lift < 0
        ? t('Remove the bottom hex', 'Сними нижнюю клетку')
        : t('Close the triangle', 'Замкни треугольник')
      : t('Start at your blue line', 'Начни от синей линии');
  if (!info.valid && move.length >= 5)
    feedback =
      info.reason === 'NOT_ANCHORED'
        ? t('Touch your own land', 'Коснись своей земли')
        : t('Join all hexes', 'Соедини все клетки');
  if (lesson && valid)
    tip = shift
      ? t(
          'Shield beats pincers. Confirm to claim the crown!',
          'Щит побеждает клещи. Подтверди ход и забери корону!',
        )
      : t('Lock in your spear to reveal the rival.', 'Подтверди копьё, чтобы открыть ход соперника.');
  if (lesson && valid) feedback = t('Good. Confirm your choice.', 'Готово. Подтверди ход.');
  if (task && !lesson && edit && valid) feedback = t('Resolve this move', 'Проверить ход');
  if (task?.fixed.length && !valid) feedback = t('Pick a fifth hex', 'Выбери пятую клетку');
  if (!lesson && !task && options.length) feedback = best.length
    ? t('Gold marks a counter', 'Золото отмечает контрход')
    : t('Choose a marked hex', 'Выбери клетку со знаком');
  if (locked) feedback = t('Waiting for rival…', 'Ждём соперника…');
  txt('cell-count-badge', edit ? move.length + '/' + ((!shift && advanced) || original.length === 6 || move.length === 6 ? 6 : 5) : '✓');
  txt(
    'live-class-badge',
    edit
      ? cl
        ? move.length === 6
          ? shape(cl) + ' · ' + legend[cl]
          : shape(cl)
        : shift
          ? stages.shift
          : t('Formation', 'Строй')
      : shape(h?.['class' + p]),
  );
  txt(
    'triangle-hint',
    cl
      ? (ru ? 'Сильнее, чем ' + shape(CLASS_META[cl].beats).toLowerCase() : 'Beats ' + shape(CLASS_META[cl].beats))
      : edit
        ? t('Five linked hexes', 'Пять клеток')
        : stages[phase],
  );
  txt('validity-msg', edit ? notice || feedback : stages[phase]);
  const matches = info.classification?.shapeName === pat.code && s.config.arts;
  txt(
    'passive-preview-msg',
    !edit
      ? report.details || report.score
      : task?.fixed.length && !valid ? t('Four hexes are fixed', 'Четыре клетки закреплены')
      : !shift && advanced && move.length === 5
        ? t('Add a sixth hex · ', 'Добавь шестую · ') + legend[cl]
        : live
          ? bonus.living
          : matches && s.config.generals
            ? bonus.pattern + '  ◆'
            : shift && enemy && cl && shared(move, other)
              ? CLASS_META[cl].beats === enemy
                ? t('Favorable clash', 'Преимущество')
                : cl === enemy
                  ? t('Support decides', 'Решает поддержка')
                  : t('At risk', 'Угроза')
              : locked
                ? ''
                : t('Tap again to erase', 'Повторный клик стирает'),
  );
  let line = edit ? tip : [report.clash,report.score].filter(Boolean).join('  ·  ');
  if (!edit && h) txt('validity-msg', report.clash);
  if (!lesson && edit && !shift)
    line = next
      ? t('Next turn · ', 'Следующий ход · ') +
        events[next] +
        (next !== 'eclipse' ? t(' · Watch the ! marks', ' · Следи за метками !') : '')
      : t('Spear › Shield › Pincer › Spear', 'Копьё › Щит › Клещи › Копьё');
  if (!lesson && edit && !shift && !next && s.turn === 1)
    line = t(
      'Link five hexes to your land. Capture the crown for +2.',
      'Соедини пять клеток у своей земли. Корона даёт +2.',
    );
  if (!lesson && edit && !shift && !next && Object.keys(a.xp).some((c) => a.xp[c] === 2 && !a.used[c]))
    line =
      t('Sixth hex ready · ', 'Шестая клетка · ') +
      Object.keys(a.xp)
        .filter((c) => a.xp[c] === 2 && !a.used[c])
        .map(shape)
        .join(' / ');
  if (edit && !shift && s.config.encounter!=null && s.turn===1 && s.config.encounter%4!==3) {
    const id=s.config.encounter;
    line=chapters[Math.floor(id/4)].people[id%4][3];
  }
  if (!task && edit && cl && ((advanced && !shift) || move.length === 6)) line = powers[cl];
  if (!task && edit && !shift && move.length === 4)
    line = t('The symbols show what your fifth hex will form.', 'Знаки показывают класс после добавления пятой клетки.');
  if (!task && edit && shift && lift < 0 && lifts.length)
    line = t('Lift a gold-marked hex. Your rival may also shift.', 'Сними отмеченную клетку. Враг тоже может сдвинуть строй.');
  if (!task && edit && !shift && s.config.gentleStart && s.turn === 1 && move.length < 4)
    line = t('No rush. Draw five hexes from blue to the crown.', 'Без таймера. Проложи пять клеток от синей земли к короне.');
  if (end)
    line = lesson
      ? t('Training complete · Three classes, one living shape', 'Урок пройден · Три класса, один живой строй')
      : s.winReason === 'BASE_BREACH'
        ? t('Two keeps breached', 'Прорыв двух домов')
        : s.winReason?.endsWith('TILES')
          ? t('Decided by territory', 'Победа по территории')
          : t('Final score', 'Итог') + '  ' + s.vp.A + '  /  ' + s.vp.B;
  if (phase === 'replay' && !h) line = t('Starting position','Стартовая позиция');
  if (s.config.blitz && edit && !shift) txt('chain', t('Blitz · Most points wins', 'Блиц · Победа по очкам'));
  if (task) {
    if (edit) {
      txt(
        'chain',
        lesson
          ? t('Spear › Shield › Pincer › Spear', 'Копьё › Щит › Клещи › Копьё')
          : t(...task.name) + ' · ' + shape(enemy),
      );
      line = lesson ? tip : t(...task.goal);
    }
    if (end) {
      line = lesson
        ? t(
            'One hex changed the clash. Your shield holds the crown.',
            'Одна клетка изменила исход боя. Щит удержал корону.',
          )
        : s.winner === p
          ? t('Solved · ', 'Решено · ') + t(...task.name)
          : t(...task.goal);
    }
  }
  if (task?.fixed.length) {
    txt('chain', (task.step + 1) + ' / 3 · ' + t(...task.name) + (edit ? ' · ' + shape(enemy) : ''));
    if (end && s.winner === p) line = report.clash + ' · ' + (task.step === 2
      ? t('Three imprints in the clan scroll', 'Три отпечатка в свитке клана') : report.score);
  }
  if (end && !task && report.score) line += ' · ' + report.clash + ' · ' + report.score;
  if (!task && edit && !shift && s.config.gentleStart && s.turn === 2 && !s.config.untimed && move.length < 4)
    line = t('18 s to plan, 6 s to shift. Then 12 + 4.', '18 с на план, 6 с на сдвиг. Дальше 12 + 4.');
  if (end && won.length && !task?.fixed.length) line += ' · ' + t('Unlocked', 'Получено') + ' · ' + won.join(' / ');
  txt('reveal-text', line);
  $('reveal-text').classList.toggle('stamp', !edit && !!h?.art[p]?.length);
  show('btn-clear', edit);
  show('btn-lock-in', edit);
  $('btn-clear').disabled = locked;
  $('btn-lock-in').disabled = locked || !valid;
  txt('btn-clear', shift ? t('Reset', 'Вернуть') : t('Clear', 'Сбросить'));
  txt(
    'btn-lock-in',
    locked
      ? '✓'
      : shift
        ? shared(move, original) === original.length
          ? t('Hold', 'Оставить')
          : t('Shift', 'Сдвиг')
        : t('Lock in', 'Подтвердить'),
  );
  show('follow-up', end && (lesson || (!task && !conn && mode === 'solo' && inviteVoid())));
  txt('follow-up', lesson ? t('Blitz','Блиц') : t('Try Silent Circle', 'Тихий круг'));
  show('banner', end && !task);
  show('more-tasks', end && !!task && !lesson);
  show('btn-rematch', end);
  $('btn-rematch').disabled = false;
  txt(
    'btn-rematch',
    lesson ? t('Play solo', 'Сыграть самому') : task?.fixed.length && s.winner === p
      ? (task.step < 2 ? t('Next form','Дальше') : t('Clan scroll','Свиток клана')) : task ? t('Retry', 'Повторить') : t('Rematch', 'Ещё бой'),
  );
  show('next-stage', end && !!duel && s.config.encounter!=null);
  txt('next-stage',journey.arrival===4?t('Epilogue','Финал'):t('To map','К карте'));
  if(end && s.config.encounter!=null) {
    show('banner',false);
    show('btn-rematch',journey.arrival==null);
    if(s.winner!==p)txt('btn-rematch',t('Retry','Повторить'));
  }
  one('footer [data-review]').hidden = !end || !!task;
  show('victory', end);
  if (end)
    $('victory').innerHTML =
      '<svg><use href="#flag"/></svg><b>' +
      (lesson
        ? t('Trained', 'Успех')
        : task
          ? s.winner === p
            ? t('Solved', 'Решено')
            : t('Retry', 'Ещё раз')
          : s.winner === 'DRAW'
            ? t('Draw', 'Ничья')
            : s.winner === p
              ? t('Victory', 'Победа')
              : t('Defeat', 'Поражение')) +
      '</b>' + (s.lastMove[p] ? mini(s.lastMove[p].cells) : '');
  if (film) playback();
}
bind('pattern', () =>
  popup(
    t('Seal of the turn', 'Печать хода'),
    '<div class="large">' +
      mini(objective(s).sample) +
      '</div><p>' +
      more(objective(s).shapeClass) +
      '</p><p>' +
      guide[5] +
      '</p><p>' +
      guide[4] +
      '</p>',
  ),
);
bind('next-stage', backToMap);
bind('btn-rematch', () => {
  if (conn) {
    conn.send({ type: 'REMATCH' });
    $('btn-rematch').disabled = true;
    txt('btn-rematch', t('Waiting…', 'Ждём…'));
    return;
  }
  if (task?.fixed.length && s.winner === p) {
    if (task.step === 2) return archive(popup);
    return startTask('form' + (task.step + 1));
  }
  if (task && !lesson) return startTask(task.id, { mirror: task.mirror, n: s.config.daily });
  if (lesson) { mode = 'solo'; blitz = false; }
  solo(false, botFallback, s?.config.encounter);
});
function playback() {
  let controls = $('playbar');
  if (!controls) {
    controls = document.createElement('div');
    controls.id = 'playbar';
    one('footer .actions').append(controls);
    controls.innerHTML =
      button('backframe', '◀') +
      button('runfilm', '▷') +
      '<input id="frame" type="range" min="0" value="0">' +
      button('forwardframe', '▶') +
      button('exitfilm', t('Close', 'Закрыть'));
    bind('backframe', () => seek(index - 1));
    bind('forwardframe', () => seek(index + 1));
    $('frame').oninput = (e) => seek(+e.target.value);
    bind('runfilm', () => {
      if (auto) {
        clearInterval(auto);
        auto = null;
        txt('runfilm', '▷');
        return;
      }
      if (index === frames.length - 1) seek(0);
      txt('runfilm', 'Ⅱ');
      auto = setInterval(() => {
        if (index === frames.length - 1) {
          clearInterval(auto);
          auto = null;
          txt('runfilm', '▷');
        } else seek(index + 1);
      }, 1200);
    });
    bind('exitfilm', () => {
      if (conn || duel) {
        clearInterval(auto);
        replaying = false;
        controls.hidden = true;
        s = frames.at(-1);
        phase = 'end';
        render();
      } else menu();
    });
  }
  controls.hidden = false;
  $('frame').max = frames.length - 1;
  $('frame').value = index;
}
function seek(i) {
  index = Math.min(frames.length - 1, Math.max(0, i));
  s = frames[index];
  render();
  tick();
}
for (const b of all('[data-review]'))
  b.onclick = () => {
    if (!record) return;
    clearTimeout(returnTimer);
    clearSpirits();
    enter();
    replaying = true;
    phase = 'replay';
    p = record.p;
    side = getOpponent(p);
    lesson = record.config.lesson;
    move = [];
    original = [];
    other = [];
    visibleClass = null;
    auto = null;
    frames = [initial(record.config)];
    for (const h of record.history) {
      const frame = resolveTurn(frames.at(-1), h.moveA, h.moveB, { A: !!h.skills.A, B: !!h.skills.B }).nextState;
      frame.history.at(-1).shifted = h.shifted;
      frame.history.at(-1).traces = h.traces;
      frames.push(frame);
    }
    seek(0);
    txt('runfilm', '▷');
  };
const params = new URLSearchParams(location.search);
if (params.has('room')) {
  mode = 'duo';
  net = params.get('net') === 'broadcast' ? 'broadcast' : 'ws';
  code.value = params.get('room').slice(0, 4);
  refresh();
  online();
} else if(params.has('campaign')) {
  refresh();openAtlas();
} else refresh();
