// Перевод: ключ — русский текст. SR.t("Не хватает: {n}", { n: 5 }).
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  const EN = {
    "ДИСТАНЦИЯ": "DISTANCE",
    "РЕКОРД": "BEST",
    "РЕКОРД {n}": "BEST {n}",
    "Пауза": "Pause",
    "ПАУЗА": "PAUSED",
    "дистанция {n} м": "distance {n} m",
    "Пропустить": "Skip",
    "НАЖМИ, ЧТОБЫ НАЧАТЬ": "TAP TO START",
    "Как играть": "How to play",
    "Магазин": "Shop",
    "Продолжить": "Continue",
    "Заново": "Restart",
    "Звуки": "Sounds",
    "Музыка": "Music",
    "Звуки: включить или выключить": "Sounds on or off",
    "Музыка: включить или выключить": "Music on or off",
    "Громкость: звуки": "Sound volume",
    "Громкость: музыка": "Music volume",
    "НОВЫЙ РЕКОРД": "NEW RECORD",
    "СТОЛКНОВЕНИЕ": "CRASHED",
    "метров": "meters",
    "метров  •  рекорд {n}": "meters  •  best {n}",
    "+{n}  •  всего {total}": "+{n}  •  total {total}",
    "Для продолжения нужно": "To continue you need",
    "Продолжить за рекламу": "Watch an ad to continue",
    "Реклама: ×2": "Watch ad: ×2",
    "Реклама: +{n}": "Watch ad: +{n}",
    "Реклама недоступна": "No ad available",
    "ТАПНИ — ПРЫЖОК": "TAP TO JUMP",
    "Низкое препятствие можно перепрыгнуть": "Low obstacles can be jumped over",
    "на компьютере: пробел": "on a computer: Space",
    "СВАЙПНИ В СТОРОНУ": "SWIPE SIDEWAYS",
    "Труба повернётся. Высокую стену не перепрыгнуть": "The track turns. Tall walls can't be jumped",
    "на компьютере: A или D": "on a computer: A or D",
    "ОТЛИЧНО!": "GREAT!",
    "Поехали": "Let's go",
    "← Назад": "← Back",
    "Шар": "Ball",
    "Трасса": "Track",
    "След": "Trail",
    "Космос": "Space",
    "НАДЕТО": "EQUIPPED",
    "Надето": "On",
    "Есть": "Owned",
    "КУПИТЬ": "BUY",
    "Не хватает": "You need",
    "Пробегите {n} м · лучший {now}": "Run {n} m · best {now}",
    "Соберите кристаллы: {now} из {n}": "Collect crystals: {now} of {n}",
    "Обычный": "Common",
    "Редкий": "Rare",
    "Эпический": "Epic",
    "Легендарный": "Legendary",
    "Классика": "Classic",
    "Пляжный": "Beach ball",
    "Полосатый": "Striped",
    "Баскетбол": "Basketball",
    "Арбуз": "Watermelon",
    "Планета": "Planet",
    "Глаз": "Eyeball",
    "Лёд": "Ice",
    "Лава": "Lava",
    "Неоновый": "Neon",
    "Диско": "Disco",
    "Золото": "Gold",
    "Плазма": "Plasma",
    "Галактика": "Galaxy",
    "Алмаз": "Diamond",
    "Чёрная дыра": "Black hole",
    "Красная": "Red",
    "Синяя": "Blue",
    "Фиолетовая": "Violet",
    "Изумрудная": "Emerald",
    "Стальная": "Steel",
    "Янтарная": "Amber",
    "Шоссе": "Highway",
    "Ледяная": "Icy",
    "Микросхема": "Circuit",
    "Неон-сити": "Neon city",
    "Лавовая": "Lava flow",
    "Радужная": "Rainbow",
    "Без следа": "No trail",
    "Неон": "Neon",
    "Пузыри": "Bubbles",
    "Огонь": "Fire",
    "Пиксели": "Pixels",
    "Звёздная пыль": "Stardust",
    "Сердца": "Hearts",
    "Радуга": "Rainbow",
    "Комета": "Comet",
    "Глубокий космос": "Deep space",
    "Изумрудная бездна": "Emerald abyss",
    "Алый рассвет": "Crimson dawn",
    "Сахарная вата": "Cotton candy",
    "Золотая пыль": "Gold dust",
  };

  let english = false;

  SR.t = (text, values) =>
    ((english && EN[text]) || text).replace(/\{(\w+)\}/g, (all, name) => (values && name in values ? values[name] : all));

  // Русский — там, где его обычно понимают, остальным английский.
  SR.setLanguage = function (lang) {
    english = !["ru", "be", "kk", "uk", "uz"].includes(lang);
    if (!english) return;
    document.documentElement.lang = "en";
    const walker = document.createTreeWalker(document.getElementById("app"), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.nodeValue.trim();
      if (EN[text]) walker.currentNode.nodeValue = EN[text];
    }
    for (const element of document.querySelectorAll("[aria-label]")) {
      element.setAttribute("aria-label", SR.t(element.getAttribute("aria-label")));
    }
  };
  SR.translations = EN;
})(window);
