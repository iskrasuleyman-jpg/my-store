// Товары и кошелёк. Без графики и DOM (поэтому проверяется в Node).
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  // Редкость задаёт цену и рамку карточки.
  SR.rarities = {
    common: { name: "Обычный", price: 40, color: "#b8c0d4" },
    rare: { name: "Редкий", price: 100, color: "#4aa8ff" },
    epic: { name: "Эпический", price: 250, color: "#c46bff" },
    legend: { name: "Легендарный", price: 500, color: "#ffb52e" },
  };

  // Первый товар в каждом разделе бесплатный и выбран сразу.
  // Шар: kind — узор (skins.js) или живой материал (looks.js). Трасса: pattern — рисунок из looks.js.
  // След: shape — форма частиц. goal — не продаётся, открывается за достижение.
  const priced = (item) => Object.assign({ price: item.goal ? 0 : SR.rarities[item.rarity].price }, item);
  SR.catalog = {
    ball: [
      { id: "classic", name: "Классика", rarity: "common", price: 0, kind: "plain", colors: ["#ffffff"] },
      { id: "beach", name: "Пляжный", rarity: "common", kind: "slices", colors: ["#ff5a5a", "#ffffff", "#3aa0ff", "#ffffff", "#ffd23a", "#ffffff"] },
      { id: "stripes", name: "Полосатый", rarity: "common", kind: "stripes", colors: ["#ff8a3d", "#2a1a40"] },
      { id: "basket", name: "Баскетбол", rarity: "common", kind: "basket", colors: ["#e0702a", "#20120c"] },
      { id: "melon", name: "Арбуз", rarity: "rare", kind: "melon", colors: ["#2f9e44", "#0f4d22", "#8fd66a"] },
      { id: "planet", name: "Планета", rarity: "rare", kind: "planet", colors: ["#2f6bd8", "#5fc7e8", "#3fae6b", "#e8f4ff"] },
      { id: "eye", name: "Глаз", rarity: "rare", kind: "eye", colors: ["#f4f1ec", "#2aa7d8", "#0b3550"] },
      { id: "ice", name: "Лёд", rarity: "rare", kind: "ice", colors: ["#9fdcff"] },
      { id: "lava", name: "Лава", rarity: "epic", kind: "lava", colors: ["#1a0b0b", "#ff6a00", "#ffd000"] },
      { id: "grid", name: "Неоновый", rarity: "epic", kind: "grid", colors: ["#39e6ff"] },
      { id: "disco", name: "Диско", rarity: "epic", kind: "disco", colors: ["#dfe4f5"] },
      { id: "gold", name: "Золото", rarity: "legend", kind: "gold", colors: ["#ffcf40", "#fff1a8"] },
      { id: "plasma", name: "Плазма", rarity: "legend", kind: "plasma", colors: ["#c46bff"] },
      { id: "galaxy", name: "Галактика", rarity: "legend", kind: "galaxy", colors: ["#8fa8ff"] },
      { id: "diamond", name: "Алмаз", rarity: "epic", kind: "diamond", colors: ["#8ff5f0"], goal: { stat: "gems", value: 500 } },
      { id: "hole", name: "Чёрная дыра", rarity: "legend", kind: "hole", colors: ["#ff9a3d"], goal: { stat: "best", value: 1500 } },
    ].map(priced),
    track: [
      { id: "red", name: "Красная", rarity: "common", price: 0, color: 0xbf0808 },
      { id: "blue", name: "Синяя", rarity: "common", color: 0x1238a8 },
      { id: "violet", name: "Фиолетовая", rarity: "common", color: 0x52149e },
      { id: "green", name: "Изумрудная", rarity: "common", color: 0x07704a },
      { id: "steel", name: "Стальная", rarity: "common", color: 0x485066 },
      { id: "amber", name: "Янтарная", rarity: "rare", color: 0xa86208 },
      { id: "road", name: "Шоссе", rarity: "rare", color: 0xe8b92a, pattern: "road" },
      { id: "ice", name: "Ледяная", rarity: "rare", color: 0x5fc0f0, pattern: "ice" },
      { id: "circuit", name: "Микросхема", rarity: "epic", color: 0x1fe08a, pattern: "circuit" },
      { id: "grid", name: "Неон-сити", rarity: "epic", color: 0x22c8ff, pattern: "grid" },
      { id: "lava", name: "Лавовая", rarity: "legend", color: 0xff5a10, pattern: "lava" },
      { id: "rainbow", name: "Радужная", rarity: "legend", color: 0xbf0808, pattern: "rainbow", cycle: true },
    ].map(priced),
    trail: [
      { id: "none", name: "Без следа", rarity: "common", price: 0, colors: [] },
      { id: "neon", name: "Неон", rarity: "common", colors: ["#3df5ff"] },
      { id: "bubbles", name: "Пузыри", rarity: "common", shape: "bubble", size: 0.8, colors: ["#9fe8ff", "#ffffff"] },
      { id: "fire", name: "Огонь", rarity: "rare", colors: ["#ffd23a", "#ff7a1a", "#ff3b1a"] },
      { id: "pixels", name: "Пиксели", rarity: "rare", shape: "pixel", size: 0.55, colors: ["#4dff7a", "#3dd5ff", "#ffe53d"] },
      { id: "stardust", name: "Звёздная пыль", rarity: "rare", shape: "star", size: 0.9, colors: ["#ffffff", "#b9a6ff", "#8fd0ff"] },
      { id: "hearts", name: "Сердца", rarity: "epic", shape: "heart", size: 1, colors: ["#ff4d7a", "#ff8fb0"] },
      { id: "rainbow", name: "Радуга", rarity: "epic", colors: ["#ff4d4d", "#ffa53d", "#ffe53d", "#4dff7a", "#3dd5ff", "#b36bff"] },
      { id: "comet", name: "Комета", rarity: "legend", size: 1.5, life: 0.8, glow: 0.2, colors: ["#ffffff", "#7fc4ff", "#3a6bff"] },
    ].map(priced),
    // back — верх и низ неба, nebula — пары цветов туманностей.
    sky: [
      { id: "deep", name: "Глубокий космос", rarity: "common", price: 0 },
      { id: "emerald", name: "Изумрудная бездна", rarity: "rare", back: [[0.006, 0.030, 0.030], [0.010, 0.024, 0.040]],
        nebula: [[[0.02, 0.30, 0.20], [0.08, 0.42, 0.40]], [[0.05, 0.36, 0.16], [0.34, 0.44, 0.10]], [[0.02, 0.22, 0.32], [0.06, 0.46, 0.30]]] },
      { id: "crimson", name: "Алый рассвет", rarity: "rare", back: [[0.034, 0.010, 0.022], [0.050, 0.014, 0.018]],
        nebula: [[[0.40, 0.05, 0.08], [0.55, 0.22, 0.06]], [[0.42, 0.06, 0.20], [0.52, 0.14, 0.10]], [[0.26, 0.05, 0.26], [0.55, 0.12, 0.14]]] },
      { id: "candy", name: "Сахарная вата", rarity: "epic", back: [[0.034, 0.016, 0.062], [0.018, 0.026, 0.068]],
        nebula: [[[0.50, 0.14, 0.42], [0.22, 0.42, 0.60]], [[0.58, 0.22, 0.40], [0.40, 0.18, 0.60]], [[0.14, 0.42, 0.56], [0.56, 0.24, 0.50]]] },
      { id: "gold", name: "Золотая пыль", rarity: "legend", back: [[0.030, 0.020, 0.010], [0.020, 0.014, 0.026]],
        nebula: [[[0.42, 0.24, 0.05], [0.62, 0.44, 0.14]], [[0.30, 0.12, 0.05], [0.58, 0.36, 0.08]], [[0.18, 0.10, 0.24], [0.60, 0.38, 0.12]]] },
    ].map(priced),
  };

  SR.continuePrice = 30;

  const KEYS = {
    gems: "SpaceRunner.Crystals",
    total: "SpaceRunner.CrystalsTotal",
    best: "SpaceRunner.BestDistance",
    owned: "SpaceRunner.Owned",
    ball: "SpaceRunner.Ball",
    track: "SpaceRunner.Track",
    trail: "SpaceRunner.Trail",
    sky: "SpaceRunner.Sky",
  };

  // store: { read(key) -> строка или null, write(key, строка) }.
  SR.createShop = function (store) {
    const catalog = SR.catalog;
    const kinds = Object.keys(catalog);
    const find = (kind, id) => catalog[kind].find((item) => item.id === id);

    const saved = Number(store.read(KEYS.gems));
    let balance = Number.isFinite(saved) && saved > 0 ? Math.floor(saved) : 0;

    // Для достижений: сколько кристаллов собрано за всё время и лучший забег.
    const stats = { gems: Math.max(balance, Number(store.read(KEYS.total)) || 0), best: Number(store.read(KEYS.best)) || 0 };
    let tryAll = false;

    let list = [];
    try {
      const parsed = JSON.parse(store.read(KEYS.owned));
      if (Array.isArray(parsed)) list = parsed;
    } catch (e) {}
    const owned = new Set(list);
    for (const kind of kinds) owned.add(kind + ":" + catalog[kind][0].id);

    const owns = (kind, id) => {
      const item = find(kind, id);
      if (!item) return false;
      return tryAll || owned.has(kind + ":" + id) || (!!item.goal && stats[item.goal.stat] >= item.goal.value);
    };

    const selected = {};
    function loadSelected() {
      for (const kind of kinds) {
        const id = store.read(KEYS[kind]);
        selected[kind] = owns(kind, id) ? id : catalog[kind][0].id;
      }
    }
    loadSelected();

    const shop = {
      get balance() {
        return balance;
      },
      add(count) {
        balance += count;
        store.write(KEYS.gems, String(balance));
      },
      spend(price) {
        if (balance < price) return false;
        shop.add(-price);
        return true;
      },
      // Кристалл, собранный на трассе.
      collect(count) {
        stats.gems += count;
        store.write(KEYS.total, String(stats.gems));
        shop.add(count);
      },
      reach(distance) {
        stats.best = Math.max(stats.best, distance);
      },
      progress: (goal) => Math.min(goal.value, stats[goal.stat]),
      // Примерка: всё открыто до перезагрузки, покупки и кристаллы не меняются.
      get tryAll() {
        return tryAll;
      },
      set tryAll(on) {
        tryAll = on;
        loadSelected();
      },
      owns: owns,
      selected: (kind) => find(kind, selected[kind]),
      select(kind, id) {
        if (!shop.owns(kind, id)) return false;
        selected[kind] = id;
        if (!tryAll) store.write(KEYS[kind], id);
        return true;
      },
      // Купленное сразу надевается.
      buy(kind, id) {
        const item = find(kind, id);
        if (!item || item.goal || shop.owns(kind, id) || !shop.spend(item.price)) return false;
        owned.add(kind + ":" + id);
        store.write(KEYS.owned, JSON.stringify([...owned]));
        return shop.select(kind, id);
      },
    };
    return shop;
  };
})(typeof window !== "undefined" ? window : globalThis);
