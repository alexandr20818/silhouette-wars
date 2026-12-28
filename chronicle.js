import { ru } from './sound.js';
export const cast = i => globalThis.offlineAssets?.['cast-'+(i+1)+'.jpg'] || './assets/cast-'+(i+1)+'.jpg';
const russian=[
  {
    "title": "Рисовые поля",
    "tag": "Земля",
    "field": "Открытые террасы, мельница у левого маяка и два свободных пути к короне.",
    "intro": "На рассвете мельница в родной деревне всё ещё вертится. Слышно, как стучит колесо. Но за мостом теперь белая бумага, и никто из дозорных не помнит, куда ведёт дорога. У тебя в кармане ключ от дома. На зубцах осталась мука.",
    "people": [
      [
        "Тома",
        "Мельник",
        "Он возит мешки к мосту каждое утро. Кому их отдавать, забыл. На каждом мешке знак из пяти точек. Узнав твой ключ, Тома согласится показать дорогу к заставе.",
        "Тянет копьё к короне. Научи его бояться клещей."
      ],
      [
        "Мио",
        "Звонница",
        "Каждое утро она звонит по одному разу за каждый дом в долине. Сегодня верёвка остановилась у неё в руке на полпути.",
        "Ходит щитом. После победы звон Мио отменит первую жатву Каэдэ."
      ],
      [
        "Гэн",
        "Смотритель амбаров",
        "В его книге на сорок семей больше, чем в приказе столицы. Гэн запер амбары, пока не найдёт пропавших.",
        "Занимает маяки. После победы даст одну печать к началу боя с Каэдэ."
      ],
      [
        "Каэдэ",
        "Госпожа жатвы",
        "Во время голода Каэдэ открыла княжеские склады и спасла долину. Теперь ей обещают вечный урожай, если она подпишет новую карту.",
        "Тактик. Перекрывает ближайший к жатве подход."
      ]
    ],
    "quote": "«На этой земле хватит риса для всех. Почему же у меня каждый вечер остаётся сорок лишних чашек?»",
    "power": "Жатва",
    "rule": "На 2-м, 4-м, 6-м и 8-м ходах созревает один маяк. Если Каэдэ удерживает его после боя, она получает ещё одно очко. Золотой контур обозначает цель за ход до жатвы.",
    "counter": "Оставь ей центр на один ход и сдвинь строй к отмеченному маяку. Достаточно лишить его хозяйки, даже если на месте останется кратер.",
    "ending": "Каэдэ раскрывает книгу Гэна. Золотые линии нового межевания проходят прямо по именам сорока семей. Каэдэ отдаёт первую часть дорожной карты. На краю листа процарапана крошечная точка."
  },
  {
    "title": "Каменные врата",
    "tag": "Камень",
    "field": "Два ущелья сходятся у короны. Позади каждого есть обходная тропа к маяку.",
    "intro": "На перевале из скалы тёсаным камнем выступает половина моста. Вторая половина осталась нарисованной на листе Каэдэ. Кто-то решает, какие дороги имеют право существовать.",
    "people": [
      [
        "Дайго",
        "Каменотёс",
        "Он высек имена строителей на каждой плите. Вчера с камня пропало имя его брата. Молотом он проверяет, не стало ли внутри пусто.",
        "Блокирует центр щитом и чинит собственные дома."
      ],
      [
        "Сидзу",
        "Хранительница колокола",
        "По звону определяет, где в горе трещина. Уже три ночи она слышит, как камень срастается над старой тропой.",
        "Атакует с фланга. После победы первый заслон Горо простоит только один ход."
      ],
      [
        "Сора",
        "Гонец над пропастью",
        "Он один проходит по подвесному мосту с закрытыми глазами. В последнем письме вместо адреса была нарисована скала.",
        "Пытается перерезать снабжение. Покажет безопасный обход и даст одну печать к бою с Горо."
      ],
      [
        "Горо",
        "Смотритель врат",
        "Он обрушил старую дорогу, чтобы остановить армию. С тех пор каждый день кладёт по камню за тех, кто остался с той стороны.",
        "Тактик. Строит щиты у открытого прохода и атакует растянутые цепочки."
      ]
    ],
    "quote": "«Если ты откроешь ворота, кто поручится, что за тобой не придёт война?»",
    "power": "Каменный затвор",
    "rule": "В конце 2-го и 6-го ходов Горо пытается закрыть две отмеченные нейтральные клетки перевала на два хода. Занятая клетка остаётся открытой. Дома, цели и последний проход защищены от обвала.",
    "counter": "Заранее протяни копьё через одну из меток. При сдвиге сохрани эту клетку или уходи в обход по другой стороне.",
    "ending": "Горо поднимает ворота. Изнутри на створке кто-то детской рукой вырезал план деревни у мельницы. Вторая точка на его листе совпадает с колодцем."
  },
  {
    "title": "Речной рубеж",
    "tag": "Вода",
    "field": "Река с тремя переправами. За боковыми мостами стоят маяки, на среднем лежит корона.",
    "intro": "На воде видны крыши домов, которых нет на берегу. В отражённом окне мельницы кто-то зажигает лампу. Нами разворачивает лодку и предупреждает, что до рассвета окно погаснет.",
    "people": [
      [
        "Нами",
        "Перевозчица",
        "Она каждый день перевозит на другой берег полную лодку пустых сандалий. Каждый вечер одна пара возвращается мокрой.",
        "Ведёт копьё по боковому мосту, затем резко меняет фланг."
      ],
      [
        "Исао",
        "Рыбак со свай",
        "Вместо рыбы ему всё чаще попадаются таблички с названиями улиц. Из них он сколотил новый причал.",
        "Замыкает клещи у реки. Его сети отменят первую высадку Удзу."
      ],
      [
        "Рику",
        "Капитан вольных лодок",
        "Он перехватил корабль с чистыми листами. Но стоило брызнуть на них водой, как проступили тысячи обращений о помощи.",
        "Бьёт по слабо защищённым домам. Доставит подкрепление в виде одной печати к бою с Удзу."
      ],
      [
        "Удзу",
        "Адмирал плавучего замка",
        "Она годами вывозила семьи из затопленных деревень. По новому приказу лодки должны спасать только тех, чей дом отмечен на карте.",
        "Стратег. Меняет направление атаки и охотится за переправами."
      ]
    ],
    "quote": "«Я считала пассажиров по списку. А надо было считать по голосам.»",
    "power": "Ночная высадка",
    "rule": "На 3-м, 6-м и 9-м ходах у одной боковой переправы появляется лодка. Если к концу хода Удзу контролирует этот мост, её десант занимает одну заранее отмеченную пустую клетку на твоём берегу. Отряд не может высадиться на дом или точку.",
    "counter": "Отбери мост или встань на место высадки. Если десант прошёл, отрежь его от берега, чтобы сработала изоляция.",
    "ending": "Удзу смачивает третий лист. Третья точка ложится на причал. Под печатью столицы проступает имя твоей наставницы Аи. Именно она учила тебя двигать одну точку, когда для целого строя не хватает места."
  },
  {
    "title": "Облачный пик",
    "tag": "Воздух",
    "field": "Снежные гребни разделяют центр и два открытых карниза. Туман скрывает дальние подходы, но метки босса видны всегда.",
    "intro": "В монастыре под облаками хранятся отвергнутые варианты будущего. На каждом из них столица уцелела, а вокруг стало совсем бело. В одном из свитков тебе знаком почерк на полях. Он твой.",
    "people": [
      [
        "Фую",
        "Зимняя почтальонка",
        "Последнее письмо Фую адресовано ей самой. В нём она просит не вручать следующий приказ. Печать на конверте ещё тёплая.",
        "Ложным выпадом вытягивает отряд к одному из маяков."
      ],
      [
        "Хару",
        "Ученик архива",
        "Хару узнал твою подпись на первом чертеже Аи. Он прячет этот лист, потому что на обороте сохранилась его родная улица.",
        "Запоминает последний класс. Отдаст страницу, которая отменит первое эхо Касуми."
      ],
      [
        "Юки",
        "Лисица у ворот",
        "Каждую зиму она оставляет в снегу два следа. Один ведёт к храму, другой к домам беглецов. Сегодня оба ведут к тебе.",
        "Показывает копьё и перестраивается при раскрытии. Передаст одну печать перед боем с Касуми."
      ],
      [
        "Касуми",
        "Слепая провидица",
        "Она завязала глаза, когда увидела, как легко принять чистый лист за мирную страну. Теперь узнаёт своих учеников по звуку кисти.",
        "Стратег. Учитывает историю твоих классов и прикрывает точки в тумане."
      ]
    ],
    "quote": "«Помнишь свой первый урок? Тебе велели провести кратчайшую дорогу. Ты не спросил, через чей дом.»",
    "power": "Эхо кисти",
    "rule": "Со второго хода Касуми заранее показывает знак твоего прошлого итогового класса. Если ты опять закончишь ход этим классом, после боя две её удержанные клетки со снабжением получат броню на следующий ход. Приоритет у точек. Знак виден даже в тумане.",
    "counter": "Оставь четыре клетки и смени класс пятой. Так ты погасишь эхо и заработаешь броню за «Живой строй». Если повтор необходим, на следующем ходу пробивай броню копьём.",
    "ending": "Четвёртая метка на листе Касуми указывает на мост. Она разворачивает твой ученический этюд. Четыре точки вокруг пятой, идеальный чертёж столицы. Ая наложила его на всю страну. По краям проступили слова, которые она тогда зачеркнула. «А если здесь кто-то живёт?»"
  },
  {
    "title": "Бумажная столица",
    "tag": "Тушь",
    "field": "Кольцевая стена с четырьмя разрывами, два дворцовых сада у маяков и открытый двор у короны.",
    "intro": "С колокольни видно, как впервые за сто лет в стране нет ни одного боя. Нет и дорог к деревням. Ая стоит над картой с ножом для бумаги. До последнего разреза осталась одна линия.",
    "people": [
      [
        "Карасу",
        "Ворон городской стражи",
        "Он поклялся не впускать в столицу оружие. Кисти он стал отнимать после того, как с карты за ночь исчез целый полк.",
        "Закрывает ворота щитом и идёт на прорыв домов."
      ],
      [
        "Тиё",
        "Хранительница имён",
        "У Тиё есть вторая книга под половицей. Туда она переписывает имена тех, кого велено вычеркнуть из первой.",
        "Собирает печати и удерживает маяки. После боя первая попытка Аи скопировать строй пропадёт."
      ],
      [
        "Садатоси",
        "Дворцовый садовник",
        "Он оставил одно кривое дерево посреди безупречного сада. На его коре вырезаны отметки роста маленькой Аи.",
        "Ловит проходы клещами. Даст одну печать, чтобы ты раньше применил приказ против Аи."
      ],
      [
        "Ая",
        "Первая картографка",
        "На войне Ая потеряла дом и обоих братьев. Она решила навсегда закрепить границы по самому простому чертежу своего любимого ученика. Все, кто оказался за чертой, постепенно исчезают.",
        "Стратег. Рассматривает твои возможные сдвиги и прорывы. Твой закрытый план ей недоступен."
      ]
    ],
    "quote": "«Я провела одну линию, и война кончилась. Покажи мне, где её провести, чтобы все вернулись.»",
    "power": "Безупречная копия",
    "rule": "Раз в три хода, начиная с 3-го, Ая обводит твою прошлую пятёрку. Если после сдвига она совпадает с новой по силуэту даже при повороте или отражении, Ая получает одно очко. Как только кто-то наберёт 7 очков, её копия начнёт срабатывать каждый ход и узнавать весь прошлый класс. В этой фазе очко приносит повтор класса, силуэт больше не важен.",
    "counter": "Пока Ая читает силуэт, достаточно согнуть линию. Во второй фазе сохрани четыре клетки прошлого строя и смени класс, чтобы разорвать кальку и отключить её до конца боя. Дополнительная VI в сравнении не участвует.",
    "ending": "На последнем листе нет точки. В бумаге отверстие, и сквозь него видна твоя ладонь. Ты совмещаешь четыре отметки с дорогами на карте. Пятую можно поставить куда угодно."
  }
];
const english=[
 {
  title:'Rice Fields',tag:'Earth',field:'Open terraces and two routes to the crown.',
  intro:'The mill at home still turns. Beyond the bridge lies blank paper and no guard remembers where the road led. There is flour in the teeth of your house key.',
  people:[
   ['Toma','Miller','Every morning he takes sacks to the bridge. He has forgotten who collects them. Each sack bears five dots.','Toma sends a spear towards the crown. Try a pincer.'],
   ['Mio','Bell ringer','She rings once for each home in the valley. Today the rope stopped halfway down.','Favors shields. Her bell cancels the first harvest.'],
   ['Gen','Keeper of grain','He counted forty more families in his ledger than the capital will acknowledge. He locked the stores until he finds them.','Seeks beacons. Gives you one command seal against Kaede.'],
   ['Kaede','Lady of the harvest','Kaede opened the granaries during a famine. The court now offers endless harvests if she signs a new map.','Guards the next ripe beacon.']
  ],quote:'“If there is enough rice for everyone, why are there forty bowls left over each evening?”',
  power:'Harvest',rule:'On turns 2, 4, 6 and 8, Kaede scores one extra point if she holds the marked beacon. Look for the golden rim one turn ahead.',
  counter:'Deny the marked beacon, even if you leave a crater. The crown can wait a turn.',
  ending:'Gold survey lines cross forty names in the ledger. Kaede hands you a corner of the map with a tiny dot scratched into it.'
 },
 {
  title:'Stone Gate',tag:'Stone',field:'Two passes and a flank path to each beacon.',
  intro:'Half a bridge grows from the warm rock. Its other half is drawn on Kaede’s paper. Someone has been deciding which roads deserve to exist.',
  people:[
   ['Daigo','Stonecutter','He carved the builders’ names into every slab. Yesterday his brother’s name vanished. He taps the rock to hear how hollow it is.','A shield holds the centre and protects his keeps.'],
   ['Shizu','Bell keeper','She can hear a crack in a mountain by the sound of her bell. For three nights, the rock has been healing over the path.','Attacks from the flank. Shortens the first barrier to one turn.'],
   ['Sora','Courier','He crosses the hanging bridge with his eyes closed. The last letter he carried showed a cliff in place of an address.','Cuts supply. Gives you one command seal against Goro.'],
   ['Goro','Gatekeeper','He broke the road to keep out an army. Every day he lays a stone for those stranded on the far side.','Shields the pass and attacks thin lines.']
  ],quote:'“If I open these gates, who will promise that war will not follow you?”',
  power:'Stone shutter',rule:'At the end of turns 2 and 6, Goro blocks two marked neutral spaces for two turns. Occupied cells, keeps, objectives and the last crossing are safe.',
  counter:'Occupy a marked cell with your spear. Keep it when you shift or take the other pass.',
  ending:'Inside the gate a child has carved a plan of the mill village. The second dot marks the well.'
 },
 {
  title:'River Watch',tag:'Water',field:'Three bridges, beacons on opposite banks and a crown on the middle bridge.',
  intro:'The water reflects roofs that are gone from the shore. A mill window lights up in the reflection. Nami turns the boat around. By dawn the light will be gone.',
  people:[
   ['Nami','Ferry keeper','She takes empty sandals across the river. Every evening one pair comes back wet.','Leads a spear to one crossing, then changes flanks.'],
   ['Isao','Fisherman','Street signs keep turning up in his net. He used them to build a pier.','Favors pincers. His nets cancel the first landing.'],
   ['Riku','Free captain','He caught a ship carrying blank pages. A splash of water revealed thousands of pleas for help.','Targets vulnerable keeps. Gives you one command seal against Uzu.'],
   ['Uzu','Admiral of the floating castle','She rescued families for years. Her orders now allow only people whose homes are marked on the map.','Hunts for crossings.']
  ],quote:'“I counted names on a list. I should have counted voices.”',
  power:'Night landing',rule:'On turns 3, 6 and 9, if Uzu holds the marked bridge, she lands on a marked empty space on your bank. Keeps and objectives are safe.',
  counter:'Deny the bridge or occupy the landing site. Cut off any troops that get through.',
  ending:'Uzu wets the third sheet. The dot sits on the pier. The signature of Aya, your teacher, appears under the seal.'
 },
 {
  title:'Cloud Peak',tag:'Air',field:'Snow ridges divide the approaches. The forecast remains visible in fog.',
  intro:'The monastery files discarded futures. In each one the capital stands intact, surrounded by blank space. You recognize your handwriting on one scroll.',
  people:[
   ['Fuyu','Winter courier','Her final letter is addressed to herself. It begs her to withhold the next order. The wax is still warm.','Draws you towards a beacon.'],
   ['Haru','Archive apprentice','He found your signature on Aya’s first drawing. He hid it because his street still exists on the back.','Reads your last class. Cancels the first echo.'],
   ['Yuki','Fox at the gate','Every winter she leaves two trails in the snow. One leads to the shrine, the other to the refugees. Today both lead to you.','Favors spears. Gives you one command seal against Kasumi.'],
   ['Kasumi','Blind seer','She covered her eyes after seeing how easily blank paper passed for peace. She knows her students by the sound of their brushes.','Reads your past classes and guards the objectives.']
  ],quote:'“Your first lesson was to draw the shortest road. You never asked whose house it crossed.”',
  power:'Brush echo',rule:'From turn 2, repeating your previous final class gives two supplied enemy cells armor for the next turn. Objectives come first.',
  counter:'Keep four cells and switch class with the fifth to earn Living Shape. A spear can break armor.',
  ending:'The fourth mark is the bridge. Aya used your school drawing as a plan for the whole country. In the margin a question returns. “What if someone lives here?”'
 },
 {
  title:'Paper Capital',tag:'Ink',field:'A ring wall with four gates, two palace gardens and an open courtyard.',
  intro:'From the bell tower you can see a country without war for the first time in a century. The roads to the villages are gone too. Aya stands above the map, one cut away from finishing it.',
  people:[
   ['Karasu','City guard','He seizes every brush at the gate. The last one erased an entire regiment.','Closes the gates with a shield and attacks keeps.'],
   ['Chiyo','Keeper of names','She keeps a second register beneath a floorboard, copying the names she is ordered to strike out.','Favors seals. Cancels the first copy.'],
   ['Sadatoshi','Gardener','He left a single crooked tree in a perfect garden. Young Aya’s height is carved in its bark.','Favors pincers. Gives you one command seal against Aya.'],
   ['Aya','First cartographer','She lost her home and both brothers to war. She fixed the borders using her favorite pupil’s simplest drawing. Everyone outside it is disappearing.','Anticipates shifts and breaches without seeing your hidden plan.']
  ],quote:'“I drew one line and the war ended. Show me where it goes if everyone is to come home.”',
  power:'Perfect copy',rule:'Every third turn Aya gains one point if you repeat the previous five-cell shape, even rotated or reflected. Once either score reaches seven, she checks the entire class every turn instead.',
  counter:'Change silhouette initially. In phase two keep four cells and change class to break the copy for good. Cell VI does not count.',
  ending:'A hole in the last sheet shows your palm. The first four marks align with the roads. The fifth can go anywhere.'
 }
];
export const data=ru?russian:english;
export const prologue=ru?
 '<blockquote>«Если на карте не хватает места для дома, что ты сдвинешь — дом или линию?»</blockquote><p>В этой стране местность повторяет рисунок придворного картографа. Одним движением кисти можно спасти деревню от наводнения или стереть её из памяти всей страны.</p><p>Твоя наставница Ая заперлась во дворце. За пять ночей нужно вернуть дорогу к дому. Право исправить карту решает поединок на свитке.</p><p>Победи на заставе и выбери дорогу. На верхней получишь помощь против способности босса, на нижней начнёшь бой с одной печатью приказа. Поможет первый побеждённый на развилке. Вторая дорога останется доступной.</p><p>Коснись земли, чтобы найти тайную печать с фрагментом истории. Золотые искры отмечают предметы, которые можно оживить.</p>':
 '<blockquote>“If a house will not fit on the map, will you move the house or the line?”</blockquote><p>Here the land follows the royal cartographer’s brush. A stroke can save a village or erase it from memory. Your teacher Aya has locked herself in the palace. You have five nights to restore the road home.</p><p>Win at the outpost, then choose a road. The high road weakens a boss power. The low road grants one command seal. Only the first ally helps. You can still fight the other opponent.</p><p>Touch land to find a hidden story seal. Gold sparks mark objects you can activate.</p>';
export const endings=ru?[
 ['У мельницы','Дорога домой','Ты ставишь точку у моста. Все четыре дороги сгибаются, огибая дома. Вода снова крутит колесо. Тома, не поднимая головы, просит тебя придержать мешок. Ты вдруг понимаешь, как давно никто не просил тебя о такой мелочи. Ая отдаёт тебе печать картографа. На рассвете у мельницы уже ждут люди со своими картами.'],
 ['На открытой ладони','Тысяча карт','Ты прижимаешь палец к отверстию в бумаге. Тушь проступает на ладонях у всех, кто держал эти листы. Мио рисует тропу к звоннице. Горо дорисовывает мост. Нами ставит у воды сорок пар сандалий. Вскоре за ними приходят. Ая впервые за много лет складывает кисти в футляр. «Проводишь? Я не знаю этой дороги».']
]:[
 ['By the mill','The road home','You mark the bridge. The roads bend around the houses. Water turns the wheel. Without looking up Toma asks you to hold a sack. You had forgotten how it feels to be asked for something so small. Aya gives you her seal. By dawn people are waiting with maps of their own.'],
 ['On your palm','A thousand maps','You press your finger through the paper. Ink appears on every hand that held these sheets. Mio draws a path to the bell, Goro restores a bridge. Nami leaves forty pairs of sandals at the water’s edge. Their owners come to collect them. Aya puts away her brushes. “Walk with me? I do not know this road.”']
];
