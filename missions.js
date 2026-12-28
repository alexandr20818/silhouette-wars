export const lessons = [
  {
    text: '1 / 3 · Проложите копьё от базы к короне по пяти меткам.',
    cells: [
      [-2, 4],
      [-1, 3],
      [0, 2],
      [0, 1],
      [0, 0],
    ],
  },
  {
    text: '2 / 3 · Укрепите корону щитом. Соберите плотную группу.',
    cells: [
      [0, 0],
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 0],
    ],
  },
  {
    text: '3 / 3 · Соберите клещи вокруг короны. Третий класс даст +1 очка.',
    cells: [
      [-1, 0],
      [-1, 1],
      [0, 1],
      [1, 0],
      [1, -1],
    ],
  },
];
export const provinces = [
  { name: 'Рисовые поля', map: 'valley', level: 'easy', vpToWin: 7, turnTimerSec: 30, generalB: 'akira' },
  { name: 'Каменные врата', map: 'pass', level: 'easy', vpToWin: 8, turnTimerSec: 20, generalB: 'tomoe' },
  { name: 'Речной рубеж', map: 'river', level: 'tactical', vpToWin: 9, turnTimerSec: 18, generalB: 'ren' },
  {
    name: 'Облачный пик',
    map: 'peak',
    level: 'tactical',
    vpToWin: 10,
    turnTimerSec: 15,
    fog: true,
    generalB: 'akira',
  },
  {
    name: 'Бумажная столица',
    map: 'palace',
    level: 'tactical',
    vpToWin: 11,
    turnTimerSec: 12,
    generalB: 'tomoe',
  },
];
