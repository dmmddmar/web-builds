import { CUISINE } from './cuisines.js';
import { UPGRADES } from './upgrades.js';
export const VERSION = '0.5.4';
export const BUILD = 1;

export const BALANCE = {
  startCoins: 22,
  stoves: 3,
  maxStoves: 15,
  storage: 30,
  queueLen: 3,
  tables: 2,
  seats: 3,
  taps: 5,
  plantInterval: 6,
  helperSpeed: 2.6,
  helperTapInterval: 0.4,
  helperWork: 25,
  helperRest: 12,
  autoInterval: 30,
  guestSpawn: 2.2,
  guestWander: 15,
  serveTime: 4,
  boostTime: 180,
  waterCooldown: 180,
  rewardedTime: 6,
  freeCoinsMin: 100,
  freeCoinsWindow: 120,
};

export const DISHES = {
  d1: { grow: 32,  price: 9,    yield: 3 },
  d2: { grow: 108, price: 59,   yield: 3 },
  d3: { grow: 216, price: 252,  yield: 3 },
  d4: { grow: 270, price: 815,  yield: 3 },
  d5: { grow: 432, price: 3368, yield: 3 },
};
export const DISH_ORDER = ['d1', 'd2', 'd3', 'd4', 'd5'];
DISH_ORDER.forEach((d, i) => Object.assign(DISHES[d], CUISINE.dishes[i]));
UPGRADES.forEach(u => {
  const [kind, d, n] = u.icon.split(':');
  const D = DISHES[d];
  if (!D) return;
  if (kind === 'dish') u.title = D.recipe;
  else if (kind === 'focus') u.title = D.focus;
  else if (kind === 'yield') u.title = D.perks[n - 1] ?? u.title;
});

export const BRANCHES = {
  menu:     { zone: 'kitchen', title: 'Меню',          tile: 'tile_menu', desc: 'Новое блюдо' },
  stoves:   { zone: 'kitchen', title: 'Плиты',         tile: 'tile_stoves', desc: 'Дополнительная плита' },
  orders:   { zone: 'kitchen', title: 'Заказы',        tile: 'tile_orders', desc: 'Заказы быстрее' },
  cooking:  { zone: 'kitchen', title: 'Готовка',       tile: 'tile_cooking', desc: 'Быстрая готовка' },
  portions: { zone: 'kitchen', title: 'Порции',        tile: 'tile_portions', desc: 'Больше порций' },
  serving:  { zone: 'kitchen', title: 'Подача',        tile: 'tile_serving', desc: 'Быстрая подача' },
  counter:  { zone: 'hall',    title: 'Раздача',       tile: 'tile_counter', desc: 'Вместительная раздача' },
  tables:   { zone: 'hall',    title: 'Столики',       tile: 'tile_tables', desc: 'Дополнительный столик' },
  seats:    { zone: 'hall',    title: 'Места',         tile: 'tile_seats', desc: 'Дополнительные места' },
  service:  { zone: 'hall',    title: 'Обслуживание',  tile: 'tab_sell_speed', desc: 'Быстрое обслуживание' },
  price:    { zone: 'hall',    title: 'Цена',          tile: 'tab_income', desc: 'Дороже блюда' },
};

export function plural(n, forms) {
  const f = forms.split('|');
  if (f.length < 3) return f[0].replace('{n}', fmt(n));
  const a = Math.abs(n) % 100, b = a % 10;
  const i = a > 10 && a < 20 ? 2 : b === 1 ? 0 : b >= 2 && b <= 4 ? 1 : 2;
  return f[i].replace('{n}', fmt(n));
}

export function fmt(n) {
  n = Math.floor(n);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export const T = {
  'tab.kitchen': 'Кухня', 'tab.hall': 'Зал', 'tab.upgrades': 'Улучшения',
  'upgrades.title': 'Улучшения', 'upgrades.close': 'Закрыть', 'upgrades.maxed': 'Всё куплено!',
  'upgrades.locked': 'Пока закрыто', 'upgrades.max': 'МАКС',
  'effect.beds': '+{n} плита|+{n} плиты|+{n} плит',
  'effect.growth': 'Скорость готовки +{n}%',
  'effect.planting': 'Скорость приёма заказов +{n}%',
  'effect.unlock': 'Открывает: {crop}',
  'effect.focus': 'Готовить только: {crop}',
  'effect.yield': '+{n} к порции: {crop}',
  'effect.taps': '−{n} тап на подачу|−{n} тапа на подачу|−{n} тапов на подачу',
  'effect.tapArea': 'Тап задевает {n} плиту|Тап задевает {n} плиты|Тап задевает {n} плит',
  'effect.drones': '+{n} помощник|+{n} помощника|+{n} помощников',
  'effect.droneSpeed': 'Скорость ходьбы помощника +{n}%',
  'effect.droneHarvestSpeed': 'Скорость подачи помощником +{n}%',
  'effect.droneRefuelSpeed': 'Скорость отдыха помощника +{n}%',
  'effect.stalls': '+{n} столик|+{n} столика|+{n} столиков',
  'effect.slots': '+{n} место за столом|+{n} места за столом|+{n} мест за столом',
  'effect.crateUnload': 'Вся раздача за один тап',
  'effect.autosell': 'Официанты разносят сами',
  'effect.autosellSpeed': 'Скорость разноса +{n}%',
  'effect.sellSpeed': 'Скорость обслуживания +{n}%',
  'effect.price': 'Цена блюд +{n}%',
  'effect.storage': 'Вместимость раздачи +{n}',
  'notEnough.title': 'Не хватает монет',
  'notEnough.message': 'Нужно ещё {n} монета.|Нужно ещё {n} монеты.|Нужно ещё {n} монет.',
  'notEnough.get': 'Получить {n}', 'notEnough.toShop': 'В магазин',
  'shop.title': 'Магазин',
  'offer.freeCoins': 'Бесплатные монеты', 'offer.freeCoins.desc': '+{n} монета|+{n} монеты|+{n} монет',
  'offer.boost': 'Двойной доход', 'offer.boost.desc': '3 минуты',
  'offer.water': 'Разогреть плиты', 'offer.water.desc': 'Всё приготовится сразу',
  'button.free': 'Даром', 'button.boost.duration': '3 мин',
  'ad.stub': 'ЗАГЛУШКА РЕКЛАМЫ · ТЕСТ', 'ad.rewarded': 'РЕКЛАМА ЗА НАГРАДУ',
  'ad.interstitial': 'МЕЖЭКРАННАЯ РЕКЛАМА', 'ad.placement': 'место: {id}',
  'ad.rewardIn': 'Награда через {n} с.', 'ad.closeNoReward': 'Закроешь сейчас — без награды.',
  'ad.rewardEarned': 'Награда получена!', 'ad.tapToContinue': 'Нажми ✕, чтобы продолжить',
  'ad.unavailable': 'Реклама недоступна. Попробуй позже.',
  'settings.title': 'Настройки', 'settings.sound': 'Звук', 'settings.music': 'Музыка',
  'settings.ambience': 'Фон', 'settings.vibration': 'Вибрация', 'settings.language': 'Язык',
  'settings.languageName': 'Русский', 'settings.on': 'ВКЛ', 'settings.off': 'ВЫКЛ',
  'settings.restore': 'Восстановить покупки', 'settings.privacy': 'Конфиденциальность',
  'settings.quit': 'Выйти из игры', 'settings.noPurchases': 'Нет покупок для восстановления',
  'settings.privacySoon': 'Политика конфиденциальности скоро появится здесь.',
  'tutorial.gotIt': 'Понятно',
  'float.storageFull': 'Раздача полна', 'float.countersFull': 'Столики заняты',
  'hud.full': 'ПОЛНО', 'market.new': 'НОВОЕ',
  'newCrop.title': 'НОВОЕ БЛЮДО!', 'newCrop.sellsFor': 'Стоит', 'newCrop.great': 'Отлично!',
  'loading': 'Загрузка…',
  'tut.cook': 'Тапай по готовому блюду',
  'tut.goHall': 'Отнеси еду в зал',
  'tut.serve': 'Тапни по раздаче, чтобы подать еду гостям',
  'tut.sellingTakesTime': 'Гости едят, подожди немного',
  'tut.upgrade': 'Купи новую плиту',
  'hint.storageFull': 'Раздача полна! Отнеси блюда в зал.',
  'hint.stallsBusy': 'Все столики заняты. Новые столики — в улучшениях.',
};

export function t(key, vars = {}) {
  let s = T[key] ?? key;
  if (vars.n !== undefined && s.includes('|')) s = plural(vars.n, s);
  for (const k in vars) s = s.split('{' + k + '}').join(k === 'n' ? fmt(vars[k]) : vars[k]);
  return s;
}
