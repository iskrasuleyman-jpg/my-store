// The platform file loaded before this one (web/js/platform.js, or platforms/*.js in the
// store builds) may set window.RUSHTIME_HOST: ads, saves, language, pause events.
function startRushTime() {
  'use strict';

  const host = window.RUSHTIME_HOST || {};
  const store = host.store || window.localStorage;
  const ads = host.ads || null;

  // ---------- DOM ----------
  const gameRoot = document.getElementById('game-root');
  const canvas = document.getElementById('game-canvas');
  let ctx = canvas.getContext('2d'); // swapped briefly to paint shop previews
  const scoreEl = document.getElementById('score');
  const subStatsEl = document.getElementById('sub-stats');
  const pauseBtn = document.getElementById('pause-btn');
  const soundBtn = document.getElementById('sound-btn');
  const soundIconOn = document.getElementById('sound-icon-on');
  const soundIconOff = document.getElementById('sound-icon-off');

  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');

  const startBtn = document.getElementById('start-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const restartFromPauseBtn = document.getElementById('restart-from-pause-btn');
  const restartBtn = document.getElementById('restart-btn');

  const finalScoreEl = document.getElementById('final-score');
  const bestStartEl = document.getElementById('best-start');
  const bestGameOverEl = document.getElementById('best-gameover');
  const markersToggleStart = document.getElementById('markers-toggle-start');
  const markersTogglePause = document.getElementById('markers-toggle-pause');
  const diamondCountEl = document.getElementById('diamond-count');

  const continueBtn = document.getElementById('continue-btn');
  const adBonusBtn = document.getElementById('ad-bonus-btn');
  const adBonusLabelEl = document.getElementById('ad-bonus-label');
  const adDailyBox = document.getElementById('ad-daily');
  const adDailyBtn = document.getElementById('ad-daily-btn');
  const missReasonEl = document.getElementById('miss-reason');
  const langButtons = document.querySelectorAll('.lang-btn');

  const overlayShop = document.getElementById('overlay-shop');
  const shopBtnStart = document.getElementById('shop-btn-start');
  const shopBtnPause = document.getElementById('shop-btn-pause');
  const shopCloseBtn = document.getElementById('shop-close-btn');
  const shopDiamondCountEl = document.getElementById('shop-diamond-count');
  const shopBodyEl = document.getElementById('shop-body');
  const shopTabsEl = document.getElementById('shop-tabs');
  let shopTab = 'powerups';
  let lookTab = 'dials';
  const lookTabsEl = document.getElementById('look-tabs');
  let pendingBuy = ''; // item waiting for the second, confirming tap
  const shieldCounterEl = document.getElementById('shield-counter');
  const shieldCountEl = document.getElementById('shield-count');

  // ---------- constants / tuning ----------
  const BG_CHANGE_START_LEVEL = 3; // background starts drifting to other hues from here
  const BG_CHAOS_LEVEL = 7; // from here transitions can also snap instantly instead of fading
  const FACE_COLOR = '#FFFFFF'; // stays fixed across themes so hand/zone colors keep reading the same

  // shop themes only reskin the background/rim/ticks/pivot — hand and zone hues stay
  // fully random regardless of theme, since that randomness is the core mechanic
  const THEMES = [
    { id: 'classic', price: 0, nameKey: 'themeClassic', bgHue: 28, bgSat: 72, bgLight: 68, rim: '#2B2B2B', tick: '#3A3A3A', pivot: '#2B2B2B' },
    { id: 'mint', price: 60, nameKey: 'themeMint', bgHue: 150, bgSat: 50, bgLight: 66, rim: '#1F3D34', tick: '#2E5A4C', pivot: '#1F3D34' },
    { id: 'lavender', price: 60, nameKey: 'themeLavender', bgHue: 265, bgSat: 42, bgLight: 74, rim: '#33265A', tick: '#4A3A78', pivot: '#33265A' },
    { id: 'coral', price: 80, nameKey: 'themeCoral', bgHue: 350, bgSat: 62, bgLight: 70, rim: '#4A1F2E', tick: '#6B2E44', pivot: '#4A1F2E' },
    { id: 'sky', price: 80, nameKey: 'themeSky', bgHue: 200, bgSat: 55, bgLight: 72, rim: '#1B3A4A', tick: '#285A70', pivot: '#1B3A4A' },
    { id: 'dots', price: 90, nameKey: 'themeDots', bgHue: 32, bgSat: 85, bgLight: 66, rim: '#3A2A1A', tick: '#3A2A1A', pivot: '#3A2A1A', pattern: { type: 'dots' } },
    { id: 'waves', price: 110, nameKey: 'themeWaves', bgHue: 192, bgSat: 60, bgLight: 62, rim: '#12384A', tick: '#12384A', pivot: '#12384A', pattern: { type: 'waves' } },
    { id: 'confetti', price: 120, nameKey: 'themeConfetti', bgHue: 275, bgSat: 50, bgLight: 72, rim: '#33265A', tick: '#33265A', pivot: '#33265A', pattern: { type: 'confetti' } },
    { id: 'hearts', price: 130, nameKey: 'themeHearts', bgHue: 340, bgSat: 75, bgLight: 78, rim: '#5A1F35', tick: '#5A1F35', pivot: '#5A1F35', pattern: { type: 'emoji', set: ['💗', '💕'] } },
    { id: 'fruits', price: 140, nameKey: 'themeFruits', bgHue: 95, bgSat: 55, bgLight: 72, rim: '#2F4A1C', tick: '#2F4A1C', pivot: '#2F4A1C', pattern: { type: 'emoji', set: ['🍓', '🍋', '🍉', '🍒'] } },
    { id: 'cats', price: 140, nameKey: 'themeCats', bgHue: 40, bgSat: 80, bgLight: 76, rim: '#4A3418', tick: '#4A3418', pivot: '#4A3418', pattern: { type: 'emoji', set: ['🐱', '🐾'] } },
    { id: 'space', dark: true, price: 160, nameKey: 'themeSpace', bgHue: 232, bgSat: 42, bgLight: 46, rim: '#10142E', tick: '#10142E', pivot: '#10142E', pattern: { type: 'emoji', set: ['🚀', '🪐', '⭐', '🌙'] } },
    { id: 'sport', price: 160, nameKey: 'themeSport', bgHue: 140, bgSat: 45, bgLight: 58, rim: '#143A24', tick: '#143A24', pivot: '#143A24', pattern: { type: 'emoji', set: ['⚽', '🏀', '🎾', '🏈'] } },
    { id: 'neon', rarity: 'rare', price: 420, nameKey: 'themeNeon', bgHue: 285, bgSat: 70, bgLight: 22, rim: '#2A0A4A', tick: '#2A0A4A', pivot: '#2A0A4A', dark: true, art: 'neon' },
    { id: 'starfall', rarity: 'rare', price: 480, nameKey: 'themeStarfall', bgHue: 260, bgSat: 55, bgLight: 18, rim: '#1B1442', tick: '#1B1442', pivot: '#1B1442', dark: true, art: 'starfall' },
    { id: 'aurora', rarity: 'legendary', price: 1000, nameKey: 'themeAurora', bgHue: 200, bgSat: 60, bgLight: 16, rim: '#0B2A3C', tick: '#0B2A3C', pivot: '#0B2A3C', dark: true, art: 'aurora' },
    { id: 'gold', rarity: 'legendary', price: 1200, nameKey: 'themeGold', bgHue: 43, bgSat: 78, bgLight: 58, rim: '#4A3405', tick: '#4A3405', pivot: '#4A3405', art: 'gold' },
    { id: 'lava', rarity: 'legendary', mission: { stat: 'games', goal: 50, key: 'missionGames' }, nameKey: 'themeLava', bgHue: 12, bgSat: 70, bgLight: 18, rim: '#3A0E06', tick: '#3A0E06', pivot: '#3A0E06', dark: true, art: 'lava' },
    { id: 'abyss', rarity: 'legendary', mission: { stat: 'gems', goal: 500, key: 'missionGems' }, nameKey: 'themeAbyss', bgHue: 200, bgSat: 70, bgLight: 16, rim: '#062033', tick: '#062033', pivot: '#062033', dark: true, art: 'abyss' },
  ];

  // dial faces reskin the artwork drawn inside the clock face itself, under the zones
  // and hands — kept pale/low-contrast so the color-matching gameplay stays readable
  const DIALS = [
    { id: 'classic', price: 0, nameKey: 'dialClassic', draw: () => {} },
    { id: 'grid', price: 50, nameKey: 'dialGrid', draw: (faceR) => drawDialGrid(faceR) },
    { id: 'aquarium', price: 80, nameKey: 'dialAquarium', draw: (faceR) => drawDialAquarium(faceR) },
    { id: 'cheese', price: 80, nameKey: 'dialCheese', draw: (faceR) => drawDialCheese(faceR) },
    { id: 'spiral', price: 110, nameKey: 'dialSpiral', draw: (faceR) => drawDialSpiral(faceR) },
    { id: 'radioactive', price: 110, nameKey: 'dialRadioactive', draw: (faceR) => drawDialRadioactive(faceR) },
    { id: 'pearl', rarity: 'rare', price: 360, nameKey: 'dialPearl', draw: (faceR) => drawDialPearl(faceR) },
    { id: 'sakura', rarity: 'rare', price: 420, nameKey: 'dialSakura', draw: (faceR) => drawDialSakura(faceR) },
    { id: 'galaxy', rarity: 'legendary', price: 950, nameKey: 'dialGalaxy', tick: '#E8E6FF', draw: (faceR) => drawDialGalaxy(faceR) },
    { id: 'royal', rarity: 'legendary', price: 1100, nameKey: 'dialRoyal', tick: '#7A5200', draw: (faceR) => drawDialRoyal(faceR) },
    { id: 'gears', rarity: 'legendary', mission: { stat: 'score', goal: 50, key: 'missionScore' }, nameKey: 'dialGears', tick: '#4A3418', draw: (faceR) => drawDialGears(faceR) },
    { id: 'plasma', rarity: 'legendary', mission: { stat: 'combos', goal: 30, key: 'missionCombos' }, nameKey: 'dialPlasma', tick: '#EBDDFF', draw: (faceR) => drawDialPlasma(faceR) },
  ];

  // clock hands: only the silhouette and trim change, the colour stays the hand's own.
  // shape(b, L) traces the outline (b = half width, L = length, tip points up),
  // trim(b, L) paints details on top.
  const HAND_SKINS = [
    { id: 'classic', price: 0, nameKey: 'handClassic', shape: (b, L) => traceClassicHand(b, L) },
    { id: 'arrow', price: 80, nameKey: 'handArrow', shape: (b, L) => tracePoly([[-0.5 * b, b], [-0.5 * b, -L + 3 * b], [-2 * b, -L + 3.4 * b], [0, -L - b], [2 * b, -L + 3.4 * b], [0.5 * b, -L + 3 * b], [0.5 * b, b]]) },
    { id: 'vintage', price: 110, nameKey: 'handVintage', shape: (b, L) => traceVintageHand(b, L) },
    { id: 'pencil', price: 130, nameKey: 'handPencil', shape: (b, L) => tracePoly([[-1.1 * b, b], [-1.1 * b, -L + 3 * b], [0, -L - b], [1.1 * b, -L + 3 * b], [1.1 * b, b]]), trim: (b, L) => trimPencil(b, L) },
    { id: 'sword', rarity: 'rare', price: 420, nameKey: 'handSword', shape: (b, L) => tracePoly([[-1.1 * b, 0], [-1.1 * b, -L + 2.5 * b], [0, -L - b], [1.1 * b, -L + 2.5 * b], [1.1 * b, 0]]), trim: (b, L) => trimSword(b, L) },
    { id: 'bolt', rarity: 'rare', price: 460, nameKey: 'handBolt', shape: (b, L) => tracePoly([[b, 0], [1.9 * b, -0.42 * L], [0.5 * b, -0.38 * L], [1.7 * b, -0.74 * L], [0.5 * b, -0.7 * L], [0, -L - b], [-1.6 * b, -0.6 * L], [-0.3 * b, -0.63 * L], [-1.7 * b, -0.27 * L], [-0.4 * b, -0.31 * L], [-b, 0]]) },
    { id: 'crystal', rarity: 'legendary', price: 1000, nameKey: 'handCrystal', shape: (b, L) => tracePoly([[-0.6 * b, 0], [-1.9 * b, -0.5 * L], [-1.3 * b, -0.82 * L], [0, -L - b], [1.3 * b, -0.82 * L], [1.9 * b, -0.5 * L], [0.6 * b, 0]]), trim: (b, L) => trimCrystal(b, L) },
    { id: 'crown', rarity: 'legendary', mission: host.duels === false ? { stat: 'games', goal: 150, key: 'missionGames' } : { stat: 'wins', goal: 5, key: 'missionWins' }, nameKey: 'handCrown', shape: (b, L) => tracePoly([[-b, b], [-0.7 * b, -L + 3 * b], [0.7 * b, -L + 3 * b], [b, b]]), trim: (b, L) => trimCrown(b, L) },
  ];

  // what bursts out on a hit; add(minSpeed, maxSpeed, seconds, look) throws one piece
  const EFFECTS = [
    { id: 'classic', price: 0, nameKey: 'fxClassic', spawn(add, n, color) {
      for (let i = 0; i < n * 2; i++) {
        if (i % 3 === 0) add(80, 320, 0.6, { star: true, color: '#FFF3C4', size: randRange(6, 11) });
        else add(80, 320, 0.6, { color, size: randRange(2.5, 5) });
      }
    } },
    { id: 'confetti', price: 90, nameKey: 'fxConfetti', spawn(add, n) {
      for (let i = 0; i < n * 2.4; i++) add(120, 380, 0.95, { rect: true, color: `hsl(${randRange(0, 360)}, 88%, 60%)`, size: randRange(5, 9), g: 520, rot: randRange(0, 6), spin: randRange(-12, 12) });
    } },
    { id: 'hearts', price: 110, nameKey: 'fxHearts', spawn(add, n) {
      for (let i = 0; i < n; i++) add(90, 270, 0.9, { glyph: i % 2 ? '💗' : '💖', size: randRange(14, 22), g: -160 });
    } },
    { id: 'bubbles', price: 110, nameKey: 'fxBubbles', spawn(add, n) {
      for (let i = 0; i < n * 1.4; i++) add(60, 240, 1, { bubble: true, color: `hsl(${randRange(180, 215)}, 90%, 72%)`, size: randRange(5, 13), g: -260 });
    } },
    { id: 'notes', price: 130, nameKey: 'fxNotes', spawn(add, n) {
      for (let i = 0; i < n; i++) add(90, 280, 0.95, { glyph: ['🎵', '🎶', '🎼'][i % 3], size: randRange(15, 22), g: -120, rot: randRange(-0.4, 0.4), spin: randRange(-1, 1) });
    } },
    { id: 'fire', rarity: 'rare', price: 420, nameKey: 'fxFire', spawn(add, n) {
      for (let i = 0; i < n * 3; i++) add(40, 300, 0.75, { color: `hsl(${randRange(8, 50)}, 100%, ${randRange(50, 66)}%)`, size: randRange(4, 10), g: -420 });
      for (let i = 0; i < 4; i++) add(90, 200, 0.8, { glyph: '🔥', size: 22, g: -300 });
    } },
    { id: 'frost', rarity: 'rare', price: 450, nameKey: 'fxFrost', spawn(add, n) {
      for (let i = 0; i < n * 1.5; i++) add(80, 330, 0.85, { star: true, color: i % 2 ? '#BDEBFF' : '#FFFFFF', size: randRange(7, 14) });
      for (let i = 0; i < 6; i++) add(110, 240, 1, { glyph: '❄️', size: randRange(14, 22), g: 120, spin: randRange(-3, 3) });
    } },
    { id: 'fireworks', rarity: 'legendary', price: 1100, nameKey: 'fxFireworks', spawn(add, n) {
      const hue = randRange(0, 360);
      [150, 290, 440].forEach((speed, ring) => {
        for (let i = 0; i < 14; i++) {
          const dir = (i + ring / 2) / 14 * Math.PI * 2;
          add(speed, speed, 1.05, { dir, star: true, color: `hsl(${hue + ring * 75}, 100%, 68%)`, size: 11, g: 110 });
          add(speed * 0.82, speed * 0.82, 0.8, { dir, color: `hsl(${hue + ring * 75}, 100%, 80%)`, size: 3.5, g: 110 });
        }
      });
    } },
    { id: 'rainbow', rarity: 'legendary', mission: { stat: 'gifts', goal: 7, key: 'missionGifts' }, nameKey: 'fxRainbow', spawn(add) {
      for (let arm = 0; arm < 7; arm++) {
        for (let s = 0; s < 8; s++) {
          add(70 + s * 48, 70 + s * 48, 0.95, { dir: arm * Math.PI * 2 / 7 + s * 0.17, color: `hsl(${arm * 51}, 95%, 62%)`, size: 8 - s * 0.6 });
        }
      }
    } },
  ];

  // one-run boosts (solo only): bought into stock, switched on before a run
  const SHIELDS_PER_RUN = 2;
  const SLOW_FACTOR = 0.8, WIDE_FACTOR = 1.25;
  const POWERUPS = [
    { id: 'shield', price: 20, icon: 'shield', tint: 'green' },
    { id: 'extraContinue', price: 35, icon: 'life', tint: 'red' },
    { id: 'slow', price: 25, icon: 'slow', tint: 'blue', boost: true },
    { id: 'wide', price: 20, icon: 'wide', tint: 'violet', boost: true },
    { id: 'double', price: 20, icon: 'double', tint: 'gold', boost: true },
  ];

  // permanent upgrades; prices has one entry per level
  const UPGRADES = [
    { id: 'luck', icon: 'luck', tint: 'blue', prices: [60, 120, 220, 360, 550], value: (n) => `${Math.round((DIAMOND_CHANCE + n * LUCK_STEP) * 100)}%` },
    { id: 'combo', icon: 'combo', tint: 'violet', prices: [80, 200, 400], value: (n) => `+${COMBO_DIAMOND_BONUS[2] + n} 💎` },
    { id: 'finish', icon: 'flag', tint: 'gold', prices: [150, 350, 700], value: (n) => `+${LEVEL_REWARD + n} 💎` },
    { id: 'armor', icon: 'shield', tint: 'green', prices: [1500], value: null },
  ];
  const LUCK_STEP = 0.05;
  const LEVEL_REWARD = 2; // diamonds for every level passed in a run
  const RECORD_REWARD = 10;
  const RECORD_MIN_SCORE = 10;
  const DUEL_REWARD = 10, DUEL_WIN_REWARD = 15; // win comes on top; the server counts duels

  // daily gift grows for a week of visits in a row, then starts over
  const GIFTS = [10, 15, 20, 25, 30, 40, 100];
  // one task from each row every day
  const TASKS = [
    { reward: 10, pool: [{ stat: 'games', goal: 3 }, { stat: 'gems', goal: 10 }, { stat: 'top', goal: 10 }] },
    { reward: 20, pool: [{ stat: 'points', goal: 50 }, { stat: 'gems', goal: 25 }, { stat: 'top', goal: 18 }] },
    { reward: 40, pool: [{ stat: 'points', goal: 120 }, { stat: 'combos', goal: 4 }, { stat: 'top', goal: 28 }] },
  ];

  const MAX_HANDS = 3;
  const SPEED_CAP = 190; // deg/sec
  const RANDOM_DIRECTION_FROM_LEVEL = 4; // hands can start spinning counter-clockwise from this level on
  const ZONE_WIDTH_ABS_MIN = 8; // degrees — razor thin, barely wider than the hand itself
  const ZONE_WIDTH_ABS_MAX = 150; // degrees — huge, easy sector
  const DIAMOND_CHANCE = 0.35; // odds a freshly spawned zone carries a collectible diamond
  const COMBO_DIAMOND_BONUS = { 2: 1, 3: 2 }; // extra guaranteed diamonds for landing 2 or 3 hands at once
  const DIAMOND_HUE = 195; // cyan
  const AD_REWARD_MIN = 10, AD_REWARD_MAX = 40; // game-over ad: doubles what the run earned, within these limits
  const AD_DAILY_REWARD = 10, AD_DAILY_LIMIT = 5; // ads offered in the rewards window
  const HIT_GRACE_SECONDS = 0.045; // forgiveness window for input/render lag, scaled by hand speed

  const SAT_HAND = 76, LIGHT_HAND = 54;
  const SAT_ZONE = 62, LIGHT_ZONE = 78;
  const MIN_HUE_SEP = 46; // keep simultaneous hand colors visually distinct
  const ZONE_COLOR_DECOUPLE_LEVEL = 9; // from here the zone's own color can drift away from its hand's color
  const AMBIENT_COLOR_SHIFT_LEVEL = 12; // from here colors can also flip spontaneously mid-flight, not just on tap
  const AMBIENT_COLOR_MIN_INTERVAL = 1.2; // seconds
  const AMBIENT_COLOR_MAX_INTERVAL = 3.2; // seconds

  // ---------- i18n ----------
  const TRANSLATIONS = {
    ru: {
      shopLooksTitle: 'Внешний вид',
      shopUpgradesTitle: 'Прокачка',
      shopHandsTitle: 'Стрелки',
      shopEffectsTitle: 'Эффекты',
      shopMax: 'Максимум',
      shopBoostNote: 'Действуют один забег. В дуэлях не работают, там всё честно.',
      shopUpgradeNote: 'Покупаются один раз и остаются навсегда.',
      shieldName: 'Щит',
      shieldDesc: 'Прощает касание чужой зоны. До 2 за забег',
      extraContinueName: 'Доп. попытка',
      extraContinueDesc: 'Ещё одно продолжение после проигрыша. 1 за забег',
      slowName: 'Замедление',
      slowShort: 'Медленно',
      slowDesc: 'Стрелки весь забег крутятся на 20% медленнее',
      wideName: 'Широкие зоны',
      wideShort: 'Шире',
      wideDesc: 'Все зоны на 25% шире',
      doubleName: 'Двойные алмазы',
      doubleShort: 'Алмазы ×2',
      doubleDesc: 'Удваивает алмазы за попадания и уровни',
      luckName: 'Удача',
      luckDesc: 'Как часто в зоне лежит алмаз:',
      comboName: 'Мастер комбо',
      comboDesc: 'За две стрелки одним тапом:',
      finishName: 'Щедрые уровни',
      finishDesc: 'За каждый пройденный уровень:',
      armorName: 'Стартовый щит',
      armorDesc: 'Каждый обычный забег начинается с бесплатным щитом',
      boostTitle: 'На следующий забег:',
      runGems: 'сбор {n}',
      runLevels: 'уровни {n}',
      runRecord: 'рекорд {n}',
      nextGoal: '«{name}»: осталось {n} 💎',
      continueStockBtn: 'Доп. попытка (есть {n})',
      menuShort: 'Меню',
      rewardsBtn: 'Награды',
      rewardsTitle: 'Награды',
      giftTitle: 'Подарок дня',
      giftHint: 'Заходи каждый день: пропустишь, и счёт начнётся заново',
      giftDay: 'День {n}',
      giftTake: 'Забрать {n} 💎',
      giftTomorrow: 'Следующий подарок завтра',
      tasksTitle: 'Задания дня',
      taskTake: 'Забрать',
      task_games: 'Сыграй забеги: {n}',
      task_points: 'Набери {n} очков за день',
      task_gems: 'Собери {n} алмазов в игре',
      task_combos: 'Поймай комбо: {n}',
      task_top: 'Набери {n} очков за один забег',
      tasksOwed: 'За вчерашние задания: +{n} 💎',
      duelReward: 'За дуэль: +{n} 💎',
      duelWinReward: '🏆 Победа в дуэли: +{n} 💎',
      missionWins: 'Победы в дуэлях: {n}',
      missionGifts: 'Забери подарков дня: {n}',
      handClassic: 'Классика',
      handArrow: 'Указатель',
      handVintage: 'Винтаж',
      handPencil: 'Карандаш',
      handSword: 'Меч',
      handBolt: 'Молния',
      handCrystal: 'Кристалл',
      handCrown: 'Корона',
      fxClassic: 'Классика',
      fxConfetti: 'Конфетти',
      fxHearts: 'Сердечки',
      fxBubbles: 'Пузыри',
      fxNotes: 'Ноты',
      fxFire: 'Огонь',
      fxFrost: 'Мороз',
      fxFireworks: 'Салют',
      fxRainbow: 'Радуга',
      scoreLabel: 'Очки: {n}',
      subStats: 'Уровень {level} · Рекорд {best}',
      startDesc: 'Тапни по экрану, когда стрелка внутри своей цветной зоны',
      playBtn: 'Играть',
      bestLabel: 'Рекорд: {n}',
      markersLabel: 'Маркеры для дальтоников',
      musicLabel: 'Музыка',
      pauseTitle: 'Пауза',
      resumeBtn: 'Продолжить',
      restartOverBtn: 'Начать заново',
      gameOverTitle: 'Игра окончена',
      restartAgainBtn: 'Начать сначала',
      continueBtn: 'Продолжить',
      adBonusBtn: 'Смотреть рекламу за {n} 💎',
      adBonusClaimed: 'Получено +{n} 💎',
      adUnavailable: 'Реклама пока недоступна',
      adContinueBtn: 'Реклама — и продолжить',
      adDailyTitle: 'Алмазы за рекламу',
      adDailyBtn: 'Смотреть рекламу: +{n} 💎',
      adDailyLeft: 'Сегодня осталось: {n}',
      adDailyDone: 'На сегодня всё, приходи завтра',
      shopBoostNoteSolo: 'Действуют один забег.',
      levelBanner: 'Уровень {n}',
      foulBanner: 'Задета чужая зона!',
      missTotal: 'Ни одна стрелка не попала — не хватило {deg}°',
      missForeignZone: 'Стрелка попала в чужую цветную зону — это проигрыш',
      shieldSavedBanner: 'Щит спас от проигрыша!',
      shopBtn: 'Магазин',
      shopTitle: 'Магазин',
      shopThemesTitle: 'Темы',
      shopDialsTitle: 'Циферблаты',
      shopPowerupsTitle: 'Бонусы',
      shopCloseBtn: 'Закрыть',
      shopEquip: 'Выбрать',
      shopConfirm: 'Купить за {n}?',
      shopEquipped: 'Выбрано',
      themeClassic: 'Классика',
      themeMint: 'Мята',
      themeLavender: 'Лаванда',
      themeCoral: 'Коралл',
      themeSky: 'Небо',
      themeLava: 'Вулкан',
      themeAbyss: 'Бездна',
      dialGears: 'Механизм',
      dialPlasma: 'Плазма',
      missionScore: 'Набери {n} очков за забег',
      missionCombos: 'Поймай 2+ стрелки разом {n} раз',
      missionGames: 'Сыграй {n} забегов',
      missionGems: 'Собери {n} алмазов в игре',
      rewardUnlocked: '🏆 Награда открыта: {name}',
      rarityRare: 'Редкий',
      rarityLegendary: 'Легендарный',
      dialPearl: 'Перламутр',
      dialSakura: 'Сакура',
      dialGalaxy: 'Галактика',
      dialRoyal: 'Золото',
      themeNeon: 'Неон',
      themeStarfall: 'Звездопад',
      themeAurora: 'Сияние',
      themeGold: 'Слиток',
      themeDots: 'Горошек',
      themeWaves: 'Волны',
      themeConfetti: 'Конфетти',
      themeHearts: 'Сердечки',
      themeFruits: 'Фрукты',
      themeCats: 'Котики',
      themeSpace: 'Космос',
      themeSport: 'Спорт',
      dialClassic: 'Классика',
      dialGrid: 'Офис',
      dialAquarium: 'Аквариум',
      dialCheese: 'Сыр',
      dialSpiral: 'Гипноз',
      dialRadioactive: 'Радиация',
      duelBtn: 'Дуэль с другом',
      duelAcceptBtn: 'Принять вызов',
      duelSoloBtn: 'Обычная игра',
      duelIncoming: '{name} вызывает тебя! Нужно побить {score}',
      duelHud: 'Дуэль · побить {score}',
      duelHudNew: 'Дуэль · задай планку',
      duelSendBtn: 'Отправить вызов',
      duelReplyBtn: 'Отправить ответ',
      duelMenuBtn: 'В меню',
      duelWin: 'Победа! {mine} против {score} у {name}',
      duelLose: 'Проигрыш: {mine} против {score} у {name}',
      duelDraw: 'Ничья: по {score}',
      duelShareNew: 'Я набрал {mine} в Rush Time. Побьёшь?',
      duelShareReply: 'Мой результат в дуэли: {mine}, у тебя {score}. Реванш?',
      duelCopied: 'Ссылка скопирована',
      duelCopyFail: 'Не удалось скопировать',
      friend: 'Друг',
      topBtn: 'Рейтинг',
      topTitle: 'Рейтинг друзей',
      topLoading: 'Загрузка…',
      topEmpty: 'Сыграй дуэль с другом, и он появится здесь',
      duelInvite: 'Тебя зовут на дуэль!',
      duelPlayed: 'Эту дуэль ты уже сыграл',
      duelOffline: 'Нет связи с сервером',
      duelSending: 'Отправляю результат…',
      duelSendFail: 'Результат не отправился',
      duelRetryBtn: 'Повторить отправку',
    },
    en: {
      shopLooksTitle: 'Looks',
      shopUpgradesTitle: 'Upgrades',
      shopHandsTitle: 'Hands',
      shopEffectsTitle: 'Effects',
      shopMax: 'Maxed',
      shopBoostNote: 'Last for one run. They are off in duels, which stay fair.',
      shopUpgradeNote: 'Bought once, yours forever.',
      shieldName: 'Shield',
      shieldDesc: 'Forgives touching a foreign zone. Up to 2 per run',
      extraContinueName: 'Extra try',
      extraContinueDesc: 'One more continue after losing. 1 per run',
      slowName: 'Slow motion',
      slowShort: 'Slow',
      slowDesc: 'Hands turn 20% slower for the whole run',
      wideName: 'Wide zones',
      wideShort: 'Wide',
      wideDesc: 'All zones are 25% wider',
      doubleName: 'Double diamonds',
      doubleShort: 'Gems ×2',
      doubleDesc: 'Doubles diamonds for hits and levels',
      luckName: 'Luck',
      luckDesc: 'How often a zone holds a diamond:',
      comboName: 'Combo master',
      comboDesc: 'For two hands in one tap:',
      finishName: 'Generous levels',
      finishDesc: 'For every level you pass:',
      armorName: 'Starting shield',
      armorDesc: 'Every regular run starts with a free shield',
      boostTitle: 'For the next run:',
      runGems: 'collected {n}',
      runLevels: 'levels {n}',
      runRecord: 'record {n}',
      nextGoal: '{name}: {n} 💎 to go',
      continueStockBtn: 'Extra try (you have {n})',
      menuShort: 'Menu',
      rewardsBtn: 'Rewards',
      rewardsTitle: 'Rewards',
      giftTitle: 'Daily gift',
      giftHint: 'Come back every day: miss one and the count starts over',
      giftDay: 'Day {n}',
      giftTake: 'Take {n} 💎',
      giftTomorrow: 'Next gift tomorrow',
      tasksTitle: "Today's tasks",
      taskTake: 'Take',
      task_games: 'Play runs: {n}',
      task_points: 'Score {n} points today',
      task_gems: 'Collect {n} diamonds in play',
      task_combos: 'Land combos: {n}',
      task_top: 'Score {n} in one run',
      tasksOwed: "Yesterday's tasks: +{n} 💎",
      duelReward: 'Duel: +{n} 💎',
      duelWinReward: '🏆 Duel won: +{n} 💎',
      missionWins: 'Win duels: {n}',
      missionGifts: 'Take daily gifts: {n}',
      handClassic: 'Classic',
      handArrow: 'Pointer',
      handVintage: 'Vintage',
      handPencil: 'Pencil',
      handSword: 'Sword',
      handBolt: 'Lightning',
      handCrystal: 'Crystal',
      handCrown: 'Crown',
      fxClassic: 'Classic',
      fxConfetti: 'Confetti',
      fxHearts: 'Hearts',
      fxBubbles: 'Bubbles',
      fxNotes: 'Notes',
      fxFire: 'Fire',
      fxFrost: 'Frost',
      fxFireworks: 'Fireworks',
      fxRainbow: 'Rainbow',
      scoreLabel: 'Score: {n}',
      subStats: 'Level {level} · Best {best}',
      startDesc: 'Tap the screen when the hand is inside its own colored zone',
      playBtn: 'Play',
      bestLabel: 'Best: {n}',
      markersLabel: 'Colorblind markers',
      musicLabel: 'Music',
      pauseTitle: 'Paused',
      resumeBtn: 'Resume',
      restartOverBtn: 'Start Over',
      gameOverTitle: 'Game Over',
      restartAgainBtn: 'Start Over',
      continueBtn: 'Continue',
      adBonusBtn: 'Watch ad for {n} 💎',
      adBonusClaimed: '+{n} 💎 claimed',
      adUnavailable: 'Ad not available yet',
      adContinueBtn: 'Watch ad to continue',
      adDailyTitle: 'Diamonds for ads',
      adDailyBtn: 'Watch ad: +{n} 💎',
      adDailyLeft: 'Left today: {n}',
      adDailyDone: 'That is all for today, come back tomorrow',
      shopBoostNoteSolo: 'Each one lasts for a single run.',
      levelBanner: 'Level {n}',
      foulBanner: 'Landed in the wrong zone!',
      missTotal: 'No hand landed — missed by {deg}°',
      missForeignZone: 'A hand landed in another zone — that\'s a loss',
      shieldSavedBanner: 'Shield saved you!',
      shopBtn: 'Shop',
      shopTitle: 'Shop',
      shopThemesTitle: 'Themes',
      shopDialsTitle: 'Dial faces',
      shopPowerupsTitle: 'Power-ups',
      shopCloseBtn: 'Close',
      shopEquip: 'Equip',
      shopConfirm: 'Buy for {n}?',
      shopEquipped: 'Equipped',
      themeClassic: 'Classic',
      themeMint: 'Mint',
      themeLavender: 'Lavender',
      themeCoral: 'Coral',
      themeSky: 'Sky',
      themeLava: 'Volcano',
      themeAbyss: 'Abyss',
      dialGears: 'Clockwork',
      dialPlasma: 'Plasma',
      missionScore: 'Score {n} in one run',
      missionCombos: 'Catch 2+ hands at once {n} times',
      missionGames: 'Play {n} runs',
      missionGems: 'Collect {n} diamonds in play',
      rewardUnlocked: '🏆 Reward unlocked: {name}',
      rarityRare: 'Rare',
      rarityLegendary: 'Legendary',
      dialPearl: 'Pearl',
      dialSakura: 'Sakura',
      dialGalaxy: 'Galaxy',
      dialRoyal: 'Gold',
      themeNeon: 'Neon',
      themeStarfall: 'Starfall',
      themeAurora: 'Aurora',
      themeGold: 'Bullion',
      themeDots: 'Polka dots',
      themeWaves: 'Waves',
      themeConfetti: 'Confetti',
      themeHearts: 'Hearts',
      themeFruits: 'Fruits',
      themeCats: 'Cats',
      themeSpace: 'Space',
      themeSport: 'Sport',
      dialClassic: 'Classic',
      dialGrid: 'Office',
      dialAquarium: 'Aquarium',
      dialCheese: 'Cheese',
      dialSpiral: 'Hypno',
      dialRadioactive: 'Radioactive',
      duelBtn: 'Duel a friend',
      duelAcceptBtn: 'Accept challenge',
      duelSoloBtn: 'Solo game',
      duelIncoming: '{name} challenges you! Beat {score}',
      duelHud: 'Duel · beat {score}',
      duelHudNew: 'Duel · set the bar',
      duelSendBtn: 'Send challenge',
      duelReplyBtn: 'Send reply',
      duelMenuBtn: 'Menu',
      duelWin: 'You win! {mine} vs {name}\'s {score}',
      duelLose: 'You lose: {mine} vs {name}\'s {score}',
      duelDraw: 'Draw: {score} each',
      duelShareNew: 'I scored {mine} in Rush Time. Can you beat it?',
      duelShareReply: 'My duel result: {mine}, yours {score}. Rematch?',
      duelCopied: 'Link copied',
      duelCopyFail: 'Could not copy',
      friend: 'Friend',
      topBtn: 'Leaderboard',
      topTitle: 'Friends',
      topLoading: 'Loading…',
      topEmpty: 'Play a duel with a friend and they will show up here',
      duelInvite: 'You are invited to a duel!',
      duelPlayed: 'You have already played this duel',
      duelOffline: 'No connection to the server',
      duelSending: 'Sending your result…',
      duelSendFail: 'Could not send the result',
      duelRetryBtn: 'Try again',
    },
    uz: {
      shopLooksTitle: "Ko'rinish",
      shopUpgradesTitle: 'Kuchaytirish',
      shopHandsTitle: 'Millar',
      shopEffectsTitle: 'Effektlar',
      shopMax: 'Maksimum',
      shopBoostNote: "Bitta o'yin davomida ishlaydi. Duelda ishlamaydi, u yerda hammasi halol.",
      shopUpgradeNote: 'Bir marta olinadi va abadiy qoladi.',
      shieldName: 'Qalqon',
      shieldDesc: "Begona zonaga tegishni kechiradi. Bir o'yinda 2 tagacha",
      extraContinueName: "Qo'shimcha urinish",
      extraContinueDesc: "Yutqazgandan keyin yana bir davom. Bir o'yinda 1 ta",
      slowName: 'Sekinlashtirish',
      slowShort: 'Sekin',
      slowDesc: "Millar butun o'yin 20% sekinroq aylanadi",
      wideName: 'Keng zonalar',
      wideShort: 'Keng',
      wideDesc: 'Barcha zonalar 25% kengroq',
      doubleName: 'Ikki karra olmos',
      doubleShort: 'Olmos ×2',
      doubleDesc: 'Zarba va darajalar uchun olmosni ikki baravar qiladi',
      luckName: 'Omad',
      luckDesc: 'Zonada olmos chiqish ehtimoli:',
      comboName: 'Kombo ustasi',
      comboDesc: 'Bir bosishda ikki mil uchun:',
      finishName: 'Saxiy darajalar',
      finishDesc: "Har bir o'tilgan daraja uchun:",
      armorName: "Boshlang'ich qalqon",
      armorDesc: "Har bir oddiy o'yin bepul qalqon bilan boshlanadi",
      boostTitle: "Keyingi o'yin uchun:",
      runGems: "yig'ildi {n}",
      runLevels: 'darajalar {n}',
      runRecord: 'rekord {n}',
      nextGoal: '{name}: yana {n} 💎 kerak',
      continueStockBtn: "Qo'shimcha urinish ({n} ta bor)",
      menuShort: 'Menyu',
      rewardsBtn: 'Sovrinlar',
      rewardsTitle: 'Sovrinlar',
      giftTitle: "Kun sovg'asi",
      giftHint: "Har kuni kiring: bir kun o'tkazsangiz, hisob qaytadan boshlanadi",
      giftDay: '{n}-kun',
      giftTake: '{n} 💎 olish',
      giftTomorrow: "Keyingi sovg'a ertaga",
      tasksTitle: 'Kun vazifalari',
      taskTake: 'Olish',
      task_games: "O'yin o'ynang: {n}",
      task_points: "Bir kunda {n} ball to'plang",
      task_gems: "O'yinda {n} ta olmos yig'ing",
      task_combos: 'Kombo qiling: {n}',
      task_top: "Bir o'yinda {n} ball to'plang",
      tasksOwed: 'Kechagi vazifalar uchun: +{n} 💎',
      duelReward: 'Duel uchun: +{n} 💎',
      duelWinReward: "🏆 Duelda g'alaba: +{n} 💎",
      missionWins: "Dueldagi g'alabalar: {n}",
      missionGifts: "Kun sovg'alarini oling: {n}",
      handClassic: 'Klassika',
      handArrow: "Ko'rsatkich",
      handVintage: 'Vintaj',
      handPencil: 'Qalam',
      handSword: 'Qilich',
      handBolt: 'Chaqmoq',
      handCrystal: 'Kristall',
      handCrown: 'Toj',
      fxClassic: 'Klassika',
      fxConfetti: 'Konfetti',
      fxHearts: 'Yurakchalar',
      fxBubbles: 'Pufakchalar',
      fxNotes: 'Notalar',
      fxFire: 'Olov',
      fxFrost: 'Ayoz',
      fxFireworks: 'Mushak',
      fxRainbow: 'Kamalak',
      scoreLabel: 'Ball: {n}',
      subStats: 'Daraja {level} · Rekord {best}',
      startDesc: "Soat mili o'zining rangli zonasida bo'lganda, ekranga bosing",
      playBtn: "O'ynash",
      bestLabel: 'Rekord: {n}',
      markersLabel: "Rang ko'rmaslar uchun belgilar",
      musicLabel: 'Musiqa',
      pauseTitle: 'Pauza',
      resumeBtn: 'Davom etish',
      restartOverBtn: 'Qaytadan boshlash',
      gameOverTitle: "O'yin tugadi",
      restartAgainBtn: "Boshidan boshlash",
      continueBtn: 'Davom etish',
      adBonusBtn: "{n} 💎 uchun reklama ko'rish",
      adBonusClaimed: "+{n} 💎 olindi",
      adUnavailable: "Reklama hozircha mavjud emas",
      adContinueBtn: "Reklama ko'rib davom etish",
      adDailyTitle: 'Reklama uchun olmoslar',
      adDailyBtn: "Reklama ko'rish: +{n} 💎",
      adDailyLeft: 'Bugun qoldi: {n}',
      adDailyDone: "Bugunga yetarli, ertaga qayting",
      shopBoostNoteSolo: 'Har biri bitta oʻyin davomida ishlaydi.',
      levelBanner: 'Daraja {n}',
      foulBanner: "Begona zonaga tegdi!",
      missTotal: "Birorta mil tegmadi — {deg}° yetmadi",
      missForeignZone: "Mil begona rangli zonaga tegdi — bu yutqizish",
      shieldSavedBanner: "Qalqon sizni saqladi!",
      shopBtn: "Do'kon",
      shopTitle: "Do'kon",
      shopThemesTitle: 'Mavzular',
      shopDialsTitle: 'Ciferblatlar',
      shopPowerupsTitle: 'Bonuslar',
      shopCloseBtn: 'Yopish',
      shopEquip: 'Tanlash',
      shopConfirm: '{n} ga olinsinmi?',
      shopEquipped: 'Tanlangan',
      themeClassic: 'Klassik',
      themeMint: 'Yalpiz',
      themeLavender: 'Lavanda',
      themeCoral: 'Marjon',
      themeSky: 'Osmon',
      themeLava: 'Vulqon',
      themeAbyss: 'Tubsizlik',
      dialGears: 'Mexanizm',
      dialPlasma: 'Plazma',
      missionScore: 'Bir o\'yinda {n} ball to\'plang',
      missionCombos: '2+ milni birdan {n} marta tuting',
      missionGames: '{n} marta o\'ynang',
      missionGems: 'O\'yinda {n} ta olmos yig\'ing',
      rewardUnlocked: '🏆 Mukofot ochildi: {name}',
      rarityRare: 'Noyob',
      rarityLegendary: 'Afsonaviy',
      dialPearl: 'Sadaf',
      dialSakura: 'Sakura',
      dialGalaxy: 'Galaktika',
      dialRoyal: 'Oltin',
      themeNeon: 'Neon',
      themeStarfall: 'Yulduz yomg\'iri',
      themeAurora: 'Shimol yog\'dusi',
      themeGold: 'Quyma oltin',
      themeDots: 'Nuqtalar',
      themeWaves: 'To\'lqinlar',
      themeConfetti: 'Konfetti',
      themeHearts: 'Yurakchalar',
      themeFruits: 'Mevalar',
      themeCats: 'Mushuklar',
      themeSpace: 'Koinot',
      themeSport: 'Sport',
      dialClassic: 'Klassik',
      dialGrid: 'Ofis',
      dialAquarium: 'Akvarium',
      dialCheese: 'Pishloq',
      dialSpiral: 'Gipnoz',
      dialRadioactive: 'Radiatsiya',
      duelBtn: 'Do\'st bilan duel',
      duelAcceptBtn: 'Chaqiruvni qabul qilish',
      duelSoloBtn: 'Oddiy o\'yin',
      duelIncoming: '{name} sizni chaqiryapti! {score} dan oshiring',
      duelHud: 'Duel · {score} dan oshiring',
      duelHudNew: 'Duel · marrani qo\'ying',
      duelSendBtn: 'Chaqiruv yuborish',
      duelReplyBtn: 'Javob yuborish',
      duelMenuBtn: 'Menyu',
      duelWin: 'G\'alaba! {mine} — {name}: {score}',
      duelLose: 'Mag\'lubiyat: {mine} — {name}: {score}',
      duelDraw: 'Durang: {score}',
      duelShareNew: 'Rush Time\'da {mine} ball to\'pladim. O\'ta olasizmi?',
      duelShareReply: 'Duel natijam: {mine}, sizniki {score}. Revansh?',
      duelCopied: 'Havola nusxalandi',
      duelCopyFail: 'Nusxalab bo\'lmadi',
      friend: 'Do\'st',
      topBtn: 'Reyting',
      topTitle: 'Do\'stlar reytingi',
      topLoading: 'Yuklanmoqda…',
      topEmpty: 'Do\'stingiz bilan duel o\'ynang, u shu yerda ko\'rinadi',
      duelInvite: 'Sizni duelga chaqirishyapti!',
      duelPlayed: 'Bu duelni allaqachon o\'ynagansiz',
      duelOffline: 'Server bilan aloqa yo\'q',
      duelSending: 'Natija yuborilmoqda…',
      duelSendFail: 'Natija yuborilmadi',
      duelRetryBtn: 'Qayta yuborish',
    },
  };

  let lang = store.getItem('rushtime_lang') || host.lang || 'ru';

  function t(key, params) {
    let str = (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.ru[key] || key;
    if (params) {
      Object.keys(params).forEach((k) => { str = str.replace(`{${k}}`, params[k]); });
    }
    return str;
  }

  function applyLanguage() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    langButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.lang === lang));
    updateScoreUI();
    bestStartEl.textContent = best > 0 ? t('bestLabel', { n: best }) : '';
    if (state === 'gameover') bestGameOverEl.textContent = t('bestLabel', { n: best });
    refreshAdButton();
    renderShop();
    renderBoosts();
    refreshRewards();
    refreshDuelUI();
  }

  function setLanguage(next) {
    lang = next;
    store.setItem('rushtime_lang', lang);
    applyLanguage();
  }

  // shape only (length/thickness) — color is random per hand, re-rolled on every hit
  const HAND_SHAPES = [
    { lengthFrac: 0.44, width: 10 },
    { lengthFrac: 0.58, width: 7 },
    { lengthFrac: 0.72, width: 5 },
    { lengthFrac: 0.66, width: 6 },
    { lengthFrac: 0.50, width: 8 },
  ];

  // ---------- state ----------
  let width = 0, height = 0, dpr = 1;
  let cx = 0, cy = 0, radius = 0;

  let state = 'start'; // start | playing | paused | missed | gameover
  let score = 0;
  let level = 1;
  let hands = [];
  let lastTime = 0;
  let best = Number(store.getItem('rushtime_best') || 0);
  let diamonds = Number(store.getItem('rushtime_diamonds') || 0);
  let continueAvailable = true;
  let lastMissReason = '';

  // ---------- shop state ----------
  function readJSON(key, fallback) {
    try { return JSON.parse(store.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  const cosmetic = (items, ownedKey, currentKey) => {
    const owned = new Set(['classic', ...readJSON(ownedKey, [])]);
    const saved = store.getItem(currentKey);
    return { items, ownedKey, currentKey, owned, current: owned.has(saved) ? saved : 'classic' };
  };
  const LOOKS = {
    dials: cosmetic(DIALS, 'rushtime_owned_dials', 'rushtime_dial'),
    themes: cosmetic(THEMES, 'rushtime_owned_themes', 'rushtime_theme'),
    hands: cosmetic(HAND_SKINS, 'rushtime_owned_hands', 'rushtime_hand'),
    effects: cosmetic(EFFECTS, 'rushtime_owned_effects', 'rushtime_effect'),
  };
  const currentLook = (kind) => LOOKS[kind].items.find((x) => x.id === LOOKS[kind].current) || LOOKS[kind].items[0];
  let theme = currentLook('themes');
  let dial = currentLook('dials');
  let handSkin = currentLook('hands');
  let hitEffect = currentLook('effects');

  let shieldStock = Number(store.getItem('rushtime_shield_stock') || 0);
  let extraContinueStock = Number(store.getItem('rushtime_extra_continue_stock') || 0);
  const boostStock = Object.assign({ slow: 0, wide: 0, double: 0 }, readJSON('rushtime_boosts', {}));
  const upgrades = Object.assign({ luck: 0, combo: 0, finish: 0, armor: 0 }, readJSON('rushtime_upgrades', {}));
  const armed = new Set(); // boosts switched on for the next run
  let shopReturnOverlay = null;

  // everything that belongs to a single run
  const newRun = (boosts) => ({ boosts, gems: 0, paidLevels: 0, recordPaid: false, adUsed: false, freeShield: !duel && upgrades.armor > 0, shields: SHIELDS_PER_RUN, extras: 1 });

  // lifetime counters behind the missions
  const stats = { games: 0, combos: 0, gems: 0, wins: 0, gifts: 0 };
  Object.assign(stats, readJSON('rushtime_stats', {}));
  const rewardEl = document.getElementById('reward-toast');

  // daily gift and tasks; days are counted in the player's own time zone
  const freshCounters = () => ({ games: 0, points: 0, gems: 0, combos: 0, top: 0 });
  let daily = Object.assign({ giftDay: 0, streak: 0, day: 0, n: freshCounters(), paid: [false, false, false], ads: 0 }, readJSON('rushtime_daily', {}));
  const overlayRewards = document.getElementById('overlay-rewards');
  const giftRowEl = document.getElementById('gift-row');
  const giftBtn = document.getElementById('gift-btn');
  const taskListEl = document.getElementById('task-list');
  const runRewardEl = document.getElementById('run-reward');
  const nextGoalEl = document.getElementById('next-goal');
  const quickRowEl = document.getElementById('quick-row');
  const activeBoostsEl = document.getElementById('active-boosts');
  let rewardsReturnOverlay = null;

  // ---------- duel state ----------
  let duel = null; // the run in progress: { seed, score (to beat, or null), name }
  let incoming = null; // challenge received through the link
  const duelBtn = document.getElementById('duel-btn');
  const duelShareBtn = document.getElementById('duel-share-btn');
  const duelIncomingEl = document.getElementById('duel-incoming');
  const duelResultEl = document.getElementById('duel-result');
  const topBtn = document.getElementById('top-btn');
  const overlayTop = document.getElementById('overlay-top');
  const topListEl = document.getElementById('top-list');
  const topCloseBtn = document.getElementById('top-close-btn');

  let run = newRun({});
  let particles = [];
  let floatingTexts = [];
  let shake = { time: 0, duration: 0, magnitude: 0 };
  let missFlash = 0;
  let levelUpBanner = { timer: 0, text: '' };
  let bg = { hue: theme.bgHue, fromHue: theme.bgHue, toHue: theme.bgHue, t: 0, duration: 0, timer: 6 };

  // ---------- helpers ----------
  function norm360(a) {
    a = a % 360;
    return a < 0 ? a + 360 : a;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  // shortest-path hue interpolation so a transition never spins the "long way" around the wheel
  function lerpHue(from, to, t) {
    const diff = ((to - from + 540) % 360) - 180;
    return norm360(from + diff * t);
  }

  function difficultyForLevel(lvl) {
    const handCount = Math.min(MAX_HANDS, 1 + Math.floor((lvl - 1) / 2));
    const baseSpeed = Math.min(SPEED_CAP, 62 + (lvl - 1) * 8); // deg/sec
    // zone width is rolled per-zone from this range, not a fixed value — the range
    // widens with level so zones swing between razor-thin and huge, unpredictably.
    // Once 3 hands are live, a wide zone belonging to one hand is very likely to sweep
    // over a totally uninvolved second hand at any given instant, turning a perfectly
    // timed tap into a "foreign zone" foul by pure chance rather than a real mistake —
    // simulation showed ~30-50% of otherwise-perfect taps failing this way with the
    // single-hand range reused at 3 hands. So 3-hand levels get their own, much
    // narrower range instead, keeping that risk down around a steadier ~18-20%.
    // The same overlap risk already showed up at 2 hands too: simulating a full run
    // from level 1 with otherwise-perfect timing found only ~12% of runs ever survived
    // long enough to even reach 3-hand levels — most died to a stray level-3/4 foul
    // first, so the whole foul mechanic (and the shop's Shield/combo-bonus answers to
    // it) went mostly unseen. Narrowing the 2-hand range the same way lifts that to
    // ~47% while keeping a comfortable ~0.28s reaction window, well above what the
    // single-hand curve already demands at its own high end.
    // Keep the min/max spread wide even though the average is small — a narrow min-max
    // gap makes every zone roll out at nearly the same width, which reads as a visual
    // bug ("why are all the zones identical?"). Widening the spread while holding the
    // mean steady keeps the same foul-rate balance but brings back real size variety.
    // Bumped the whole range up again afterwards (mean ~17°→~28°) since these still
    // read as too small to hit comfortably — that trades up to a higher foul rate
    // (~7% at 2 hands, ~26% at 3) but stays well under the original ~45% this section
    // started from, and the bigger, more varied zones are worth that trade.
    let zoneMin, zoneMax;
    if (handCount >= 3) {
      zoneMin = Math.max(10, 20 - (lvl - 5) * 0.4);
      zoneMax = Math.min(50, 36 + (lvl - 5) * 0.7);
    } else if (handCount === 2) {
      zoneMin = Math.max(12, 20 - (lvl - 3) * 0.8);
      zoneMax = Math.min(48, 36 + (lvl - 3) * 1.5);
    } else {
      zoneMin = Math.max(ZONE_WIDTH_ABS_MIN, 38 - (lvl - 1) * 1.8);
      zoneMax = Math.min(ZONE_WIDTH_ABS_MAX, 60 + (lvl - 1) * 6);
    }
    // speed variance widens with level so hand speeds get more unpredictable over time
    const varLow = Math.max(0.6, 0.85 - lvl * 0.012);
    const varHigh = Math.min(1.8, 1.2 + lvl * 0.035);
    // chance a hand spins counter-clockwise instead of clockwise, ramps up then caps at a coin flip
    const ccwChance = lvl < RANDOM_DIRECTION_FROM_LEVEL ? 0 : Math.min(0.5, (lvl - RANDOM_DIRECTION_FROM_LEVEL + 1) * 0.08);
    return { handCount, baseSpeed, zoneMin, zoneMax, varLow, varHigh, ccwChance };
  }

  // small seeded PRNG (mulberry32) used for duels
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rollDirection(ccwChance, rng) {
    return rng() < ccwChance ? -1 : 1;
  }

  function rollHandKinetics(h, lvl) {
    const { baseSpeed, varLow, varHigh, zoneMin, zoneMax } = difficultyForLevel(lvl);
    h.speed = baseSpeed * (varLow + h.rng() * (varHigh - varLow)) * (run.boosts.slow ? SLOW_FACTOR : 1);
    h.zoneWidth = (zoneMin + h.rng() * (zoneMax - zoneMin)) * (run.boosts.wide ? WIDE_FACTOR : 1);
  }

  // level 1: the hand flips direction on every tap (a predictable "tandem" intro to
  // direction changes) — from level 2 on direction is picked per the level's ccwChance instead
  function rollHandDirectionOnHit(h, lvl) {
    if (lvl <= 1) {
      h.direction *= -1;
    } else {
      h.direction = rollDirection(difficultyForLevel(lvl).ccwChance, h.rng);
    }
  }

  // level 1: the hand swaps to the next shape in a fixed, predictable order on every tap
  // (a gentle "tandem" intro to hand-swapping) — from level 2 on it's a random pick instead
  function rollHandShape(h, lvl) {
    h.shapeIndex = lvl <= 1
      ? (h.shapeIndex + 1) % HAND_SHAPES.length
      : Math.floor(h.rng() * HAND_SHAPES.length);
    h.shape = HAND_SHAPES[h.shapeIndex];
  }

  function hueDist(a, b) {
    const d = Math.abs(a - b) % 360;
    return Math.min(d, 360 - d);
  }

  function randomHue(excludeHues) {
    let hue;
    let tries = 0;
    do {
      hue = randRange(0, 360);
      tries++;
    } while (tries < 30 && excludeHues.some((h) => hueDist(hue, h) < MIN_HUE_SEP));
    return hue;
  }

  // below ZONE_COLOR_DECOUPLE_LEVEL the zone always mirrors its hand's color (the
  // classic "find the matching color" read); from that level on it's free to drift
  // to its own random hue instead. It is NOT steered away from the hand's own hue —
  // that would make a color match permanently impossible — so sooner or later, purely
  // by chance, the zone drifts back onto (or near) its hand's color again
  function rollZoneHue(h, lvl) {
    if (lvl < ZONE_COLOR_DECOUPLE_LEVEL) {
      h.zoneHue = h.hue;
      return;
    }
    const otherZoneHues = hands.filter((o) => o !== h).map((o) => o.zoneHue);
    h.zoneHue = randomHue(otherZoneHues);
  }

  function computeLevel(totalScore) {
    let lvl = 1;
    let remaining = totalScore;
    let need = 6;
    while (remaining >= need) {
      remaining -= need;
      lvl++;
      need = 6 + Math.floor((lvl - 1) * 1.4);
    }
    return lvl;
  }

  // zone start at least 45° away from the hand; relative to it, so in a duel both
  // players get the same travel distance whenever they happen to tap
  function randomZoneStart(excludeAngle, rng) {
    return norm360(excludeAngle + 45 + rng() * 270);
  }

  function rollHasDiamond(rng) {
    return rng() < DIAMOND_CHANCE + upgrades.luck * LUCK_STEP; // one roll either way, so duels stay in step
  }

  function makeHand(index, lvl) {
    const shapeIndex = index % HAND_SHAPES.length;
    const rng = duel ? seededRandom(duel.seed + index * 0x9E3779B9) : Math.random;
    const angle = rng() * 360;
    const h = {
      rng,
      shapeIndex,
      shape: HAND_SHAPES[shapeIndex],
      hue: randomHue(hands.map((h) => h.hue)),
      zoneHue: 0,
      colorTimer: randRange(AMBIENT_COLOR_MIN_INTERVAL, AMBIENT_COLOR_MAX_INTERVAL),
      angle,
      speed: 0,
      direction: 1,
      zoneWidth: 0,
      zoneStart: randomZoneStart(angle, rng),
      hasDiamond: rollHasDiamond(rng),
      syncOutcome: null,
      flash: 0,
      widthJitter: randRange(0.9, 1.15),
      lengthJitter: randRange(0.94, 1.06),
    };
    h.zoneHue = h.hue;
    h.direction = rollDirection(difficultyForLevel(lvl).ccwChance, rng);
    rollHandKinetics(h, lvl);
    return h;
  }

  function refreshDifficulty() {
    const { handCount } = difficultyForLevel(level);
    // add hands if we leveled up into needing more
    while (hands.length < handCount) {
      hands.push(makeHand(hands.length, level));
    }
    // re-roll speed/zone width for existing hands to match the new level's range
    hands.forEach((h) => rollHandKinetics(h, level));
  }

  function resetGame(boosts = {}) {
    run = newRun(boosts);
    score = 0;
    level = 1;
    hands = [];
    particles = [];
    floatingTexts = [];
    shake = { time: 0, duration: 0, magnitude: 0 };
    missFlash = 0;
    levelUpBanner = { timer: 0, text: '' };
    bg = { hue: theme.bgHue, fromHue: theme.bgHue, toHue: theme.bgHue, t: 0, duration: 0, timer: randRange(5, 9) };
    continueAvailable = true;
    refreshDifficulty();
    updateScoreUI();
    updateShieldUI();
  }

  let shownScore = 0;
  function updateScoreUI() {
    scoreEl.textContent = t('scoreLabel', { n: score });
    if (score > shownScore && scoreEl.animate) {
      scoreEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    }
    shownScore = score;
    subStatsEl.textContent = !duel ? t('subStats', { level, best })
      : duel.score === null ? t('duelHudNew') : t('duelHud', { score: duel.score });
  }

  function updateDiamondUI() {
    diamondCountEl.textContent = String(diamonds);
    shopDiamondCountEl.textContent = String(diamonds);
  }

  function addDiamonds(n) {
    diamonds += n;
    store.setItem('rushtime_diamonds', String(diamonds));
    updateDiamondUI();
  }

  function vibrate(pattern) {
    if (host.vibrate === false) return;
    // inside Telegram, its own HapticFeedback API is the reliable path — many Telegram
    // WebViews ignore navigator.vibrate entirely
    if (tg && tg.HapticFeedback) {
      try { tg.HapticFeedback.impactOccurred(Array.isArray(pattern) ? 'medium' : 'light'); } catch (e) { /* ignore */ }
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) { /* unsupported, ignore */ }
    }
  }

  // ---------- shop ----------
  function shieldsLeft() { // usable in this run
    return duel ? 0 : (run.freeShield ? 1 : 0) + Math.min(shieldStock, run.shields);
  }

  function updateShieldUI() {
    const left = shieldsLeft();
    shieldCounterEl.style.display = left > 0 ? '' : 'none';
    shieldCountEl.textContent = String(left);
  }

  function saveStocks() {
    store.setItem('rushtime_shield_stock', String(shieldStock));
    store.setItem('rushtime_extra_continue_stock', String(extraContinueStock));
    store.setItem('rushtime_boosts', JSON.stringify(boostStock));
    store.setItem('rushtime_upgrades', JSON.stringify(upgrades));
  }

  function saveOwned(kind) {
    store.setItem(LOOKS[kind].ownedKey, JSON.stringify(Array.from(LOOKS[kind].owned)));
  }

  function equip(kind, id) {
    const look = LOOKS[kind];
    if (!look.owned.has(id) || !look.items.some((x) => x.id === id)) return;
    look.current = id;
    store.setItem(look.currentKey, id);
    const item = currentLook(kind);
    if (kind === 'dials') dial = item;
    else if (kind === 'hands') handSkin = item;
    else if (kind === 'effects') hitEffect = item;
    else {
      theme = item;
      bg.hue = bg.fromHue = bg.toHue = item.bgHue;
      bg.duration = 0;
      bg.t = 0;
    }
  }

  const stockOf = (id) => (id === 'shield' ? shieldStock : id === 'extraContinue' ? extraContinueStock : boostStock[id]);
  const upgradePrice = (u) => u.prices[upgrades[u.id]]; // undefined once maxed

  // the item behind a shop card: what it costs now and what buying it does
  function offer(id) {
    if (shopTab === 'powerups') {
      return {
        price: POWERUPS.find((p) => p.id === id).price,
        give() {
          if (id === 'shield') shieldStock++;
          else if (id === 'extraContinue') extraContinueStock++;
          else { boostStock[id]++; armed.add(id); } // bought to be used: on for the next run
          saveStocks();
          updateShieldUI();
        },
      };
    }
    if (shopTab === 'upgrades') {
      return {
        price: upgradePrice(UPGRADES.find((u) => u.id === id)),
        give() { upgrades[id]++; saveStocks(); },
      };
    }
    const look = LOOKS[lookTab];
    return {
      price: look.items.find((x) => x.id === id).price, // undefined for mission rewards
      give() { look.owned.add(id); saveOwned(lookTab); equip(lookTab, id); },
    };
  }

  // dials and hands are shown on a plain backdrop so the item itself stands out
  const DIAL_STAGE = { bgHue: 34, bgSat: 36, bgLight: 91, rim: '#2B2B2B', tick: '#3A3A3A', pivot: '#2B2B2B' };
  const FX_STAGE = { bgHue: 255, bgSat: 32, bgLight: 30, rim: '#2B2B2B', tick: '#3A3A3A', pivot: '#2B2B2B' };
  const PREVIEW_HANDS = [
    { angle: 300, hue: 205, shape: HAND_SHAPES[1] },
    { angle: 40, hue: 275, shape: HAND_SHAPES[2] },
  ].map((h) => ({ ...h, flash: 0, widthJitter: 1, lengthJitter: 1.1 }));

  // paints a shop thumbnail with the game's own painters
  function drawPreview(target, stage, paint) {
    const keep = { ctx, cx, cy, radius, theme, dial, handSkin };
    const w = 150, h = 120, scale = Math.min(window.devicePixelRatio || 1, 2.5);
    target.width = Math.round(w * scale);
    target.height = Math.round(h * scale);
    ctx = target.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    cx = w / 2;
    cy = h / 2;
    radius = h * 0.46;
    theme = stage;
    paintBackground(theme, theme.bgHue, 0, 0, w, h, 0.36);
    if (paint) paint();
    ({ ctx, cx, cy, radius, theme, dial, handSkin } = keep);
  }

  function drawPreviewClock(previewDial, previewHand) {
    dial = previewDial;
    const faceR = drawClockFace();
    drawFaceDepth(faceR);
    drawTicks(faceR);
    if (previewHand) {
      handSkin = previewHand;
      PREVIEW_HANDS.forEach((h) => drawHand(h, faceR));
    }
    drawPivot(5);
    drawGlass(faceR);
  }

  function drawLook(target, item, dt) {
    if (lookTab === 'themes') drawPreview(target, item);
    else if (lookTab === 'dials') drawPreview(target, DIAL_STAGE, () => drawPreviewClock(item));
    else if (lookTab === 'hands') drawPreview(target, DIAL_STAGE, () => drawPreviewClock(DIALS[0], item));
    else {
      drawPreview(target, FX_STAGE, () => {
        if (!target.burst || !target.burst.length) {
          target.burst = hitBurst(item, cx, cy, 'hsl(275, 80%, 66%)', 10, 0.6);
          dt = 0.16; // skip the first instant, when everything is still one dot
        }
        for (let left = dt; left > 0; left -= 1 / 60) target.burst.forEach((p) => stepParticle(p, Math.min(left, 1 / 60)));
        target.burst = target.burst.filter((p) => p.life > 0);
        drawParticles(target.burst);
      });
    }
  }

  function priceState(key, price) {
    const gem = '<span class="ico ico-diamond"></span>';
    if (diamonds < price) return `<span class="shop-state locked" style="--have:${Math.floor(diamonds / price * 100)}%">${gem}${diamonds} / ${price}</span>`;
    if (pendingBuy === key) return `<span class="shop-state confirm">${t('shopConfirm', { n: price })}</span>`;
    return `<span class="shop-state">${price}${gem}</span>`;
  }

  function missionState(mission) {
    const done = Math.min(mission.goal, missionValue(mission.stat));
    return `<span class="shop-mission"><span class="shop-desc">${t(mission.key, { n: mission.goal })}</span>
      <span class="shop-bar"><span style="width:${Math.round(done / mission.goal * 100)}%"></span></span>
      <span class="shop-count">${done} / ${mission.goal}</span></span>`;
  }

  const rowCard = (item, name, extra, desc, status) => `<button class="shop-card shop-power" data-id="${item.id}">
      <span class="shop-power-art tint-${item.tint}"><span class="ico ico-${item.icon}"></span></span>
      <span class="shop-name">${name}${extra}</span>
      <span class="shop-desc">${desc}</span>
      ${status}
    </button>`;

  function renderShop() {
    shopDiamondCountEl.textContent = String(diamonds);
    shopTabsEl.querySelectorAll('.shop-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === shopTab)));
    lookTabsEl.style.display = shopTab === 'looks' ? '' : 'none';
    lookTabsEl.querySelectorAll('.look-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.look === lookTab)));
    const scroll = shopBodyEl.scrollTop;

    if (shopTab === 'powerups') {
      shopBodyEl.innerHTML = `<p class="shop-note">${t(host.duels === false ? 'shopBoostNoteSolo' : 'shopBoostNote')}</p>` + POWERUPS.map((p) => {
        const stock = stockOf(p.id);
        return rowCard(p, t(`${p.id}Name`), stock > 0 ? `<span class="shop-stock">×${stock}</span>` : '', t(`${p.id}Desc`), priceState(p.id, p.price));
      }).join('');
    } else if (shopTab === 'upgrades') {
      shopBodyEl.innerHTML = `<p class="shop-note">${t('shopUpgradeNote')}</p>` + UPGRADES.map((u) => {
        const lvl = upgrades[u.id], price = upgradePrice(u);
        const pips = `<span class="pips">${u.prices.map((_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
        const change = u.value ? ` <b>${u.value(lvl)}${price ? ` → ${u.value(lvl + 1)}` : ''}</b>` : '';
        return rowCard(u, t(`${u.id}Name`), pips, t(`${u.id}Desc`) + change,
          price ? priceState(u.id, price) : `<span class="shop-state on"><span class="ico ico-check"></span>${t('shopMax')}</span>`);
      }).join('');
    } else {
      const look = LOOKS[lookTab];
      shopBodyEl.innerHTML = `<div class="shop-grid">${look.items.map((item) => {
        const on = look.current === item.id;
        let status;
        if (on) status = `<span class="shop-state on"><span class="ico ico-check"></span>${t('shopEquipped')}</span>`;
        else if (look.owned.has(item.id)) status = `<span class="shop-state owned">${t('shopEquip')}</span>`;
        else status = item.mission ? missionState(item.mission) : priceState(item.id, item.price);
        const badge = item.rarity ? `<span class="shop-badge">${t(item.rarity === 'legendary' ? 'rarityLegendary' : 'rarityRare')}</span>` : '';
        return `<button class="shop-card ${item.rarity || ''}${on ? ' equipped' : ''}" data-id="${item.id}">
          <canvas></canvas>
          ${badge}<span class="shop-name">${t(item.nameKey)}</span>
          ${status}
        </button>`;
      }).join('')}</div>`;
      shopBodyEl.querySelectorAll('canvas').forEach((c, i) => drawLook(c, look.items[i], 0));
    }
    shopBodyEl.scrollTop = scroll;
  }

  function tapShopItem(id) {
    const look = shopTab === 'looks' ? LOOKS[lookTab] : null;
    if (look && look.owned.has(id)) {
      pendingBuy = '';
      equip(lookTab, id);
    } else {
      const { price, give } = offer(id);
      if (!price || diamonds < price) return;
      if (pendingBuy !== id) {
        pendingBuy = id; // first tap only asks
      } else {
        pendingBuy = '';
        addDiamonds(-price);
        give();
        playDiamond();
      }
    }
    renderShop();
  }

  function openShop(returnOverlay) {
    shopReturnOverlay = returnOverlay;
    shopTab = 'powerups';
    pendingBuy = '';
    shopBodyEl.scrollTop = 0;
    renderShop();
    showOverlay(overlayShop);
  }

  function closeShop() {
    renderBoosts();
    refreshGameOver();
    showOverlay(shopReturnOverlay);
    saveToServer();
  }

  // ---------- boosts before a run ----------
  function renderBoosts() {
    const have = POWERUPS.filter((p) => p.boost && boostStock[p.id] > 0);
    const hide = !have.length || (duel && state === 'gameover');
    document.querySelectorAll('.boost-row').forEach((row) => {
      row.style.display = hide ? 'none' : '';
      row.innerHTML = `<span class="boost-title">${t('boostTitle')}</span>` + have.map((p) =>
        `<button class="boost-chip" data-boost="${p.id}" aria-pressed="${armed.has(p.id)}"><span class="ico ico-${p.icon}"></span>${t(`${p.id}Short`)} ×${boostStock[p.id]}</button>`).join('');
    });
  }

  function spendArmedBoosts() {
    const active = {};
    if (!duel) {
      armed.forEach((id) => {
        if (boostStock[id] < 1) return;
        boostStock[id]--;
        active[id] = true;
      });
      armed.clear();
      saveStocks();
      renderBoosts();
    }
    activeBoostsEl.innerHTML = POWERUPS.filter((p) => active[p.id]).map((p) => `<span class="ico ico-${p.icon}"></span>`).join('');
    return active;
  }

  // ---------- end of a run ----------
  // pays for levels and a new record; a continued run is only paid for what is new
  function payRun(isRecord) {
    const factor = run.boosts.double ? 2 : 1;
    const levels = (level - 1 - run.paidLevels) * (LEVEL_REWARD + upgrades.finish) * factor;
    run.paidLevels = level - 1;
    let record = 0;
    if (isRecord && !run.recordPaid && score >= RECORD_MIN_SCORE) {
      run.recordPaid = true;
      record = RECORD_REWARD;
    }
    if (levels + record > 0) addDiamonds(levels + record);
    run.levelGems = (run.levelGems || 0) + levels;
    run.recordGems = (run.recordGems || 0) + record;
  }

  // the cheapest thing that is still out of reach: something to save for
  function nextGoal() {
    const all = UPGRADES.map((u) => ({ name: t(`${u.id}Name`), price: upgradePrice(u) }));
    Object.values(LOOKS).forEach((look) => look.items.forEach((x) => {
      if (!look.owned.has(x.id)) all.push({ name: t(x.nameKey), price: x.price });
    }));
    return all.filter((x) => x.price > diamonds).sort((a, b) => a.price - b.price)[0] || null;
  }

  function refreshGameOver() {
    if (state !== 'gameover') return;
    const total = run.gems + run.levelGems + run.recordGems;
    const parts = [[run.gems, 'runGems'], [run.levelGems, 'runLevels'], [run.recordGems, 'runRecord']].filter(([n]) => n > 0);
    runRewardEl.style.display = total ? '' : 'none';
    runRewardEl.innerHTML = `<b>+${total}<span class="ico ico-diamond"></span></b><span>${parts.map(([n, key]) => t(key, { n })).join(' · ')}</span>`;
    const goal = nextGoal();
    nextGoalEl.style.display = goal ? '' : 'none';
    if (goal) {
      nextGoalEl.innerHTML = `<span>${t('nextGoal', { name: goal.name, n: goal.price - diamonds })}</span>
        <span class="shop-bar"><span style="width:${Math.floor(diamonds / goal.price * 100)}%"></span></span>`;
    }
    const free = freeContinueNow(), stock = extraContinueStock > 0 && run.extras > 0;
    continueBtn.style.display = !duel && (free || stock) ? '' : 'none';
    continueBtn.textContent = free ? t('continueBtn') : t('continueStockBtn', { n: extraContinueStock });
    quickRowEl.style.display = duel ? 'none' : '';
    refreshAdButton();
    renderBoosts();
  }

  // ---------- daily gift and tasks ----------
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const giftReady = () => today() > daily.giftDay;
  // the day of the week-long streak that the next gift belongs to, 1..7
  const nextGift = () => (daily.streak && today() <= daily.giftDay + 1 ? daily.streak % GIFTS.length + 1 : 1);

  function todaysTasks() {
    const rnd = seededRandom(daily.day * 7919);
    const used = [];
    return TASKS.map(({ pool, reward }, i) => {
      const options = pool.filter((x) => !used.includes(x.stat));
      const task = options[Math.floor(rnd() * options.length)];
      used.push(task.stat);
      const done = Math.min(task.goal, daily.n[task.stat]);
      return { ...task, reward, done, ready: done >= task.goal && !daily.paid[i], paid: daily.paid[i] };
    });
  }

  function saveDaily() {
    store.setItem('rushtime_daily', JSON.stringify(daily));
  }

  // new day: finished tasks that were never collected are paid, then all start over
  function startNewDay() {
    if (today() <= daily.day) return;
    const owed = daily.day ? todaysTasks().reduce((sum, x) => sum + (x.ready ? x.reward : 0), 0) : 0;
    daily.day = today();
    daily.n = freshCounters();
    daily.paid = [false, false, false];
    daily.ads = 0;
    saveDaily();
    if (owed) {
      addDiamonds(owed);
      showToast(t('tasksOwed', { n: owed }));
    }
  }

  function countDaily(changes) {
    Object.keys(changes).forEach((k) => { daily.n[k] += changes[k]; });
    daily.n.top = Math.max(daily.n.top, score);
    saveDaily();
  }

  function refreshRewards() {
    startNewDay();
    const ready = giftReady(), next = nextGift(), tasks = todaysTasks();
    document.querySelectorAll('.rewards-open').forEach((b) => b.classList.toggle('has-dot', ready || tasks.some((x) => x.ready)));
    giftRowEl.innerHTML = GIFTS.map((n, i) => {
      const got = ready ? i + 1 < next : i + 1 <= daily.streak;
      return `<span class="gift${got ? ' got' : ''}${ready && i + 1 === next ? ' now' : ''}${i === 6 ? ' big' : ''}">
        <small>${t('giftDay', { n: i + 1 })}</small><span class="ico ico-${got ? 'check' : i === 6 ? 'gift' : 'diamond'}"></span><b>${n}</b></span>`;
    }).join('');
    const adsLeft = AD_DAILY_LIMIT - daily.ads;
    adDailyBox.style.display = canReward() ? '' : 'none';
    adDailyBtn.disabled = adBusy || adsLeft <= 0;
    adDailyBtn.textContent = adsLeft > 0 ? t('adDailyBtn', { n: AD_DAILY_REWARD }) : t('adDailyDone');
    document.getElementById('ad-daily-left').textContent = adsLeft > 0 ? t('adDailyLeft', { n: adsLeft }) : '';
    giftBtn.disabled = !ready;
    giftBtn.textContent = ready ? t('giftTake', { n: GIFTS[next - 1] }) : t('giftTomorrow');
    taskListEl.innerHTML = tasks.map((x, i) => `<div class="task${x.paid ? ' paid' : ''}">
        <span class="task-text">${t(`task_${x.stat}`, { n: x.goal })}</span>
        <button class="task-btn" data-task="${i}" ${x.ready ? '' : 'disabled'}>${x.paid ? '<span class="ico ico-check"></span>' : `${x.ready ? t('taskTake') : ''} +${x.reward}<span class="ico ico-diamond"></span>`}</button>
        <span class="shop-bar"><span style="width:${Math.round(x.done / x.goal * 100)}%"></span></span>
        <span class="shop-count">${x.done} / ${x.goal}</span>
      </div>`).join('');
  }

  function takeGift() {
    if (!giftReady()) return;
    daily.streak = nextGift();
    daily.giftDay = today();
    saveDaily();
    stats.gifts++;
    saveStats();
    addDiamonds(GIFTS[daily.streak - 1]);
    playDiamond();
    refreshRewards();
    checkMissions();
    saveToServer();
  }

  function takeTask(i) {
    const task = todaysTasks()[i];
    if (!task || !task.ready) return;
    daily.paid[i] = true;
    saveDaily();
    addDiamonds(task.reward);
    playDiamond();
    refreshRewards();
    saveToServer();
  }

  function openRewards(returnOverlay) {
    rewardsReturnOverlay = returnOverlay;
    refreshRewards();
    showOverlay(overlayRewards);
  }

  // the server decides which finished duels are owed a reward, each only once
  async function claimDuels() {
    if (!online) return;
    let owed;
    try { owed = await callServer('claimDuels'); } catch (e) { return; }
    const sum = owed.played * DUEL_REWARD + owed.won * DUEL_WIN_REWARD;
    if (!sum) return;
    stats.wins += owed.won;
    saveStats();
    addDiamonds(sum);
    showToast(t(owed.won ? 'duelWinReward' : 'duelReward', { n: sum }));
    checkMissions();
    refreshGameOver();
    saveToServer();
  }

  // ---------- canvas sizing ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    // measure the actual #game-root box, not the browser window — on wide desktop
    // windows CSS caps its width to keep a sane long:short ratio, letterboxing the
    // sides, so the canvas buffer must match that, not the full viewport
    width = gameRoot.clientWidth;
    height = gameRoot.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cx = width / 2;
    cy = height * 0.47;
    radius = Math.min(width * 0.42, height * 0.27);
  }
  window.addEventListener('resize', resize);
  resize();

  // While anything holds the game — the platform's pause, an ad on screen — nothing
  // runs and nothing sounds.
  const holds = new Set();
  const pageHidden = () => !host.ownPause && document.hidden;

  function hold(why) {
    holds.add(why);
    if (state === 'playing') pauseGame();
    if (audioCtx && audioCtx.state === 'running') audioCtx.suspend();
    syncMusic();
  }

  function release(why) {
    if (!holds.delete(why) || holds.size) return;
    if (audioCtx) audioCtx.resume().catch(() => {}); // refused without a tap: the next one retries
    syncMusic();
    wasActive = null; // report the real state to the platform again
    lastTime = 0;
    if (!ticking) requestTick();
    refreshRewards(); // it may be a new day by now
  }

  // Yandex Games requirement 1.3: sound must stop when the game loses focus (tab
  // switch, minimize, app switch). The pause flow freezes the hands; syncMusic stops
  // the music on every screen. YouTube forbids this API and sends its own pause.
  if (!host.ownPause) document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') pauseGame();
    syncMusic();
    if (!document.hidden) refreshRewards(); // it may be a new day by now
  });

  // Yandex Games requirement 1.6.1.8 / 1.6.2.7: long-press or click-drag on the
  // game field must never select text or open a context menu.
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- sfx (synthesized, no external assets) ----------
  let audioCtx = null;
  let masterGain = null;
  let musicGain = null;
  let muted = host.soundButton !== false && store.getItem('rushtime_muted') === '1';
  let soundAllowed = true; // the platform's own sound switch (YouTube)
  // off by default; the v2 key means older builds that auto-saved "on" are ignored
  let markersEnabled = store.getItem('rushtime_markers_v2') === '1';

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state !== 'running' && !holds.size) audioCtx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted || !soundAllowed ? 0 : 1;
    masterGain.connect(audioCtx.destination);
    musicGain = audioCtx.createGain();
    musicGain.gain.value = musicLevel();
    musicGain.connect(masterGain);
  }

  function playTone({ freq, dur = 0.12, type = 'sine', gain = 0.22, freqEnd = null, delay = 0 }) {
    if (!audioCtx || !masterGain || holds.size) return; // a suspended context would play it later
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playHit(comboIndex) {
    playTone({ freq: 520 + comboIndex * 90, dur: 0.1, type: 'triangle', gain: 0.22 });
  }

  function playMiss() {
    playTone({ freq: 220, freqEnd: 80, dur: 0.32, type: 'sawtooth', gain: 0.22 });
  }

  function playLevelUp() {
    [523, 659, 784].forEach((f, i) => {
      playTone({ freq: f, dur: 0.14, type: 'sine', gain: 0.18, delay: i * 0.09 });
    });
  }

  function playClick() {
    playTone({ freq: 600, dur: 0.05, type: 'sine', gain: 0.12 });
  }

  function playDiamond() {
    playTone({ freq: 900, dur: 0.09, type: 'sine', gain: 0.18 });
    playTone({ freq: 1300, dur: 0.12, type: 'sine', gain: 0.15, delay: 0.06 });
  }

  // ---------- background music ----------
  // One looping track for the menu and the game. It goes through musicGain because
  // iPhones ignore the volume property of an <audio> element, and it is downloaded
  // whole first so looping doesn't depend on the host supporting partial requests.
  const MUSIC_URL = 'assets/music.mp3';
  const storedVolume = parseInt(store.getItem('rushtime_music_volume'), 10);
  let musicVolume = storedVolume >= 0 && storedVolume <= 100 ? storedVolume : 50;
  let musicEl = null;
  let musicLoading = false;
  let musicConnected = false;

  // squared, so the slider feels even to the ear
  const musicLevel = () => (musicVolume / 100) ** 2;

  async function loadMusic() {
    if (musicEl || musicLoading) return;
    musicLoading = true;
    try {
      const res = await fetch(MUSIC_URL);
      if (!res.ok) throw new Error('music ' + res.status);
      musicEl = new Audio(URL.createObjectURL(await res.blob()));
      musicEl.loop = true;
      // a platform may forbid blob: media — then stream the file itself
      musicEl.addEventListener('error', () => { musicEl.src = MUSIC_URL; syncMusic(); }, { once: true });
      syncMusic();
    } catch (e) {
      // the game is fine without music; the next tap tries again
    }
    musicLoading = false;
  }

  function syncMusic() {
    if (!musicEl || !audioCtx) return;
    if (!musicConnected) {
      audioCtx.createMediaElementSource(musicEl).connect(musicGain);
      musicConnected = true;
    }
    const wanted = !pageHidden() && !holds.size && !muted && soundAllowed && musicVolume > 0;
    if (!wanted) musicEl.pause();
    else if (musicEl.paused) musicEl.play().catch(() => {}); // refused before a tap: the next one retries
  }

  function setMusicVolume(next) {
    musicVolume = next;
    store.setItem('rushtime_music_volume', String(next));
    ensureAudio();
    if (musicGain) musicGain.gain.setTargetAtTime(musicLevel(), audioCtx.currentTime, 0.03);
    if (muted && next > 0) setMuted(false);
    syncMusic();
    showMusicVolume();
  }

  function showMusicVolume() {
    document.querySelectorAll('.music-slider').forEach((el) => {
      el.value = musicVolume;
      el.style.setProperty('--fill', musicVolume + '%');
    });
    document.querySelectorAll('.music-value').forEach((el) => { el.textContent = musicVolume + '%'; });
  }

  // browsers allow sound only after a tap, so the first one anywhere starts the music
  ['pointerup', 'click', 'keydown'].forEach((type) => window.addEventListener(type, () => {
    ensureAudio();
    loadMusic();
    syncMusic();
  }, true));

  function setMuted(next) {
    muted = next;
    store.setItem('rushtime_muted', muted ? '1' : '0');
    if (masterGain) masterGain.gain.value = muted || !soundAllowed ? 0 : 1;
    // SVG elements don't reliably reflect the `hidden` IDL property to the DOM
    // attribute in every engine, so drive visibility directly via inline style instead
    soundIconOn.style.display = muted ? 'none' : '';
    soundIconOff.style.display = muted ? '' : 'none';
    syncMusic();
  }

  function setMarkersEnabled(next) {
    markersEnabled = next;
    store.setItem('rushtime_markers_v2', markersEnabled ? '1' : '0');
    markersToggleStart.checked = markersEnabled;
    markersTogglePause.checked = markersEnabled;
  }

  // ---------- particles / floating text / juice ----------
  // the pieces an effect throws from one spot; k scales it down for shop thumbnails
  function hitBurst(effect, x, y, color, count, k) {
    const list = [{ x, y, vx: 0, vy: 0, life: 0.45, maxLife: 0.45, color, size: 66 * k, ring: true }];
    effect.spawn((lo, hi, seconds, look) => {
      const dir = look.dir === undefined ? randRange(0, Math.PI * 2) : look.dir;
      const speed = randRange(lo, hi) * k;
      const life = seconds * randRange(0.75, 1.1);
      list.push({ rot: 0, spin: 0, ...look, x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, g: (look.g || 0) * k, size: look.size * Math.max(k, 0.6), life, maxLife: life });
    }, count, color);
    return list;
  }

  function spawnHitParticles(x, y, hand, count) {
    particles.push(...hitBurst(hitEffect, x, y, hslHand(hand), count, 1));
  }

  function stepParticle(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = 0.94 ** (dt * 60);
    p.vx *= drag;
    p.vy = p.vy * drag + (p.g || 0) * dt;
    p.rot += (p.spin || 0) * dt;
    p.life -= dt;
  }

  function spawnDiamondParticles(x, y) {
    for (let i = 0; i < 10; i++) {
      const ang = randRange(0, Math.PI * 2);
      const speed = randRange(70, 200);
      particles.push({
        x, y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: randRange(0.4, 0.65),
        maxLife: 0.65,
        color: `hsl(${DIAMOND_HUE}, 75%, 62%)`,
        size: randRange(2, 4),
      });
    }
  }

  function spawnFloatingText(x, y, text, color, size, gem) {
    floatingTexts.push({ x, y, vy: -42, life: 0.9, maxLife: 0.9, text, color, size, gem });
  }

  function triggerShake(magnitude, duration) {
    shake = { time: duration, duration, magnitude };
  }

  function updateJuice(dt) {
    particles.forEach((p) => stepParticle(p, dt));
    particles = particles.filter((p) => p.life > 0);

    floatingTexts.forEach((t) => {
      t.y += t.vy * dt;
      t.life -= dt;
    });
    floatingTexts = floatingTexts.filter((t) => t.life > 0);

    if (shake.time > 0) shake.time = Math.max(0, shake.time - dt);
    if (missFlash > 0) missFlash = Math.max(0, missFlash - dt * 2.5);
    if (levelUpBanner.timer > 0) levelUpBanner.timer = Math.max(0, levelUpBanner.timer - dt);
  }

  // from AMBIENT_COLOR_SHIFT_LEVEL on, hand/zone colors can also flip on their own
  // mid-flight, at random intervals — not just as a reward for a successful tap
  function updateAmbientColors(dt) {
    if (level < AMBIENT_COLOR_SHIFT_LEVEL) return;
    hands.forEach((h) => {
      h.colorTimer -= dt;
      if (h.colorTimer <= 0) {
        h.hue = randomHue(hands.filter((o) => o !== h).map((o) => o.hue));
        rollZoneHue(h, level);
        h.colorTimer = randRange(AMBIENT_COLOR_MIN_INTERVAL, AMBIENT_COLOR_MAX_INTERVAL);
      }
    });
  }

  function bgIntervalRange(lvl) {
    const min = Math.max(2.5, 8 - (lvl - BG_CHANGE_START_LEVEL) * 0.4);
    const max = Math.max(4.5, 12 - (lvl - BG_CHANGE_START_LEVEL) * 0.5);
    return [min, max];
  }

  // background starts drifting from BG_CHANGE_START_LEVEL; from BG_CHAOS_LEVEL each
  // transition is either an instant snap or a slow fade, picked at random, and the
  // gap between changes keeps shrinking so it gets properly unpredictable over time
  function updateBackground(dt) {
    if (state !== 'playing' || level < BG_CHANGE_START_LEVEL) return;
    bg.timer -= dt;
    if (bg.timer <= 0) {
      const chaosActive = level >= BG_CHAOS_LEVEL;
      const instant = chaosActive && Math.random() < 0.5;
      bg.fromHue = bg.hue;
      let nextHue;
      do { nextHue = randRange(0, 360); } while (hueDist(nextHue, bg.hue) < 70);
      bg.toHue = nextHue;
      bg.duration = instant ? 0.12 : randRange(1.8, 4.0);
      bg.t = 0;
      const [imin, imax] = bgIntervalRange(level);
      bg.timer = randRange(imin, imax);
    }
    if (bg.duration > 0) {
      bg.t = Math.min(bg.duration, bg.t + dt);
      const p = bg.t / bg.duration;
      const eased = p * p * (3 - 2 * p);
      bg.hue = lerpHue(bg.fromHue, bg.toHue, eased);
      if (p >= 1) bg.duration = 0;
    } else {
      bg.hue = bg.toHue;
    }
  }

  // ---------- rare and legendary art (animated) ----------
  const stillArt = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const artTime = () => (stillArt ? 3 : performance.now() / 1000);
  // fixed pseudo-random points in 0..1, so stars and petals stay put between frames
  const SPECKS = (() => {
    const rnd = seededRandom(11);
    return Array.from({ length: 60 }, () => ({ x: rnd(), y: rnd(), r: rnd(), p: rnd() }));
  })();

  function sparkle(x, y, r, alpha, color) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
    ctx.restore();
  }

  function linear(x0, y0, x1, y1, stops) {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => grad.addColorStop(at, color));
    return grad;
  }

  const THEME_ART = {
    // curtains of light waving across a night sky
    aurora(x, y, w, h, shift, time) {
      ctx.fillStyle = linear(x, y, x, y + h, [[0, '#070B24'], [1, '#10243F']]);
      ctx.fillRect(x, y, w, h);
      [[150, 0.16, 0.5], [185, 0.34, 0.37], [280, 0.62, 0.29], [160, 0.82, 0.43]].forEach(([hue, at, speed], i) => {
        const base = y + h * at;
        const wave = (px) => Math.sin(px / w * 5 + time * speed + i * 2) * h * 0.045
          + Math.sin(px / w * 11 - time * speed * 1.7) * h * 0.018;
        ctx.beginPath();
        for (let k = 0; k <= 20; k++) {
          const px = x + w * k / 20;
          if (k) ctx.lineTo(px, base + wave(px)); else ctx.moveTo(px, base + wave(px));
        }
        for (let k = 20; k >= 0; k--) {
          const px = x + w * k / 20;
          ctx.lineTo(px, base + wave(px) + h * 0.17);
        }
        const c = (a) => `hsla(${norm360(hue + shift)}, 90%, 62%, ${a})`;
        ctx.fillStyle = linear(x, base - h * 0.04, x, base + h * 0.2, [[0, c(0)], [0.3, c(0.5)], [1, c(0)]]);
        ctx.fill();
      });
      SPECKS.slice(0, 30).forEach((s) => {
        sparkle(x + s.x * w, y + s.y * h, 1.5 + s.r * 2, 0.35 + 0.35 * Math.sin(time * (1 + s.p) + s.p * 9), '#fff');
      });
    },
    // twinkling sky with a shooting star now and then
    starfall(x, y, w, h, shift, time) {
      ctx.fillStyle = linear(x, y, x + w, y + h, [[0, `hsl(${norm360(250 + shift)}, 55%, 13%)`], [1, `hsl(${norm360(285 + shift)}, 50%, 24%)`]]);
      ctx.fillRect(x, y, w, h);
      SPECKS.forEach((s) => {
        sparkle(x + s.x * w, y + s.y * h, 1.5 + s.r * s.r * 6, 0.3 + 0.7 * Math.abs(Math.sin(time * (0.5 + s.p) + s.r * 7)), s.r > 0.75 ? '#FFE9A8' : '#fff');
      });
      for (let i = 0; i < 3; i++) {
        const phase = (time * 0.33 + i / 3) % 1;
        if (phase > 0.45) continue;
        const k = phase / 0.45;
        const px = x + w * (0.35 + i * 0.3 - k * 0.5), py = y + h * (0.05 + i * 0.3 + k * 0.22);
        const len = Math.min(w, h) * 0.22;
        ctx.strokeStyle = linear(px, py, px + len, py - len * 0.5, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + len, py - len * 0.5);
        ctx.stroke();
      }
    },
    // retro sunset over a grid that rushes towards the player
    neon(x, y, w, h, shift, time) {
      const horizon = y + h * 0.7;
      ctx.fillStyle = linear(x, y, x, horizon, [[0, '#12062B'], [0.65, `hsl(${norm360(285 + shift)}, 70%, 22%)`], [1, `hsl(${norm360(330 + shift)}, 85%, 45%)`]]);
      ctx.fillRect(x, y, w, horizon - y);
      ctx.fillStyle = '#12062B';
      ctx.fillRect(x, horizon, w, y + h - horizon);
      ctx.strokeStyle = `hsl(${norm360(185 + shift)}, 100%, 62%)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = -8; i <= 8; i++) {
        ctx.moveTo(x + w / 2 + i * w * 0.04, horizon);
        ctx.lineTo(x + w / 2 + i * w * 0.2, y + h);
      }
      for (let i = 0; i < 7; i++) {
        const k = ((i + time * 0.7) % 7) / 7;
        const py = horizon + k * k * (y + h - horizon);
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
      }
      ctx.stroke();
    },
    // polished gold with a band of light sweeping over it
    gold(x, y, w, h, shift, time) {
      const g = (l) => `hsl(${norm360(43 + shift * 0.15)}, 78%, ${l}%)`;
      ctx.fillStyle = linear(x, y, x + w, y + h, [[0, g(48)], [0.3, g(70)], [0.55, g(52)], [0.8, g(68)], [1, g(44)]]);
      ctx.fillRect(x, y, w, h);
      const sweep = x - w + ((time * 0.22) % 1) * w * 3;
      ctx.fillStyle = linear(sweep, y, sweep + w * 0.5, y + h * 0.25, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.5)'], [1, 'rgba(255,255,255,0)']]);
      ctx.fillRect(x, y, w, h);
      SPECKS.slice(0, 18).forEach((s) => {
        sparkle(x + s.x * w, y + s.y * h, 3 + s.r * 6, Math.max(0, Math.sin(time * (1 + s.p) + s.r * 9)), '#fff');
      });
    },
  };

  // dials stay inside the face circle; the caller has already clipped to it
  function drawDialPearl(faceR) {
    const turn = artTime() * 0.25;
    ctx.fillStyle = '#FBF7FF';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    if (ctx.createConicGradient) {
      const grad = ctx.createConicGradient(turn, cx, cy);
      ['hsl(330,80%,86%)', 'hsl(200,80%,85%)', 'hsl(150,60%,86%)', 'hsl(50,85%,85%)', 'hsl(280,70%,87%)', 'hsl(330,80%,86%)']
        .forEach((c, i) => grad.addColorStop(i / 5, c));
      ctx.fillStyle = grad;
      ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    }
    const shine = ctx.createRadialGradient(cx - faceR * 0.3, cy - faceR * 0.35, 0, cx, cy, faceR);
    shine.addColorStop(0, 'rgba(255,255,255,0.85)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
  }

  function drawDialSakura(faceR) {
    const time = artTime();
    ctx.fillStyle = '#FFF0F4';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    SPECKS.slice(0, 16).forEach((s) => {
      const fall = (s.y + time * (0.04 + s.r * 0.04)) % 1;
      const px = cx + (s.x * 2 - 1) * faceR + Math.sin(time * 0.9 + s.p * 7) * faceR * 0.08;
      ctx.save();
      ctx.translate(px, cy - faceR + fall * faceR * 2);
      ctx.rotate(time * (s.p - 0.5) * 1.5 + s.r * 6);
      ctx.fillStyle = `hsla(${338 + s.p * 14}, 75%, ${74 + s.r * 8}%, 0.8)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, faceR * (0.05 + s.r * 0.025), faceR * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawDialGalaxy(faceR) {
    const time = artTime();
    ctx.fillStyle = '#0E1030';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    [[-0.35, -0.2, 'rgba(160,80,255,0.55)'], [0.4, 0.3, 'rgba(40,170,255,0.45)'], [0.1, -0.5, 'rgba(255,90,170,0.35)']].forEach(([dx, dy, color], i) => {
      const x = cx + (dx + Math.sin(time * 0.2 + i * 2) * 0.1) * faceR, y = cy + (dy + Math.cos(time * 0.17 + i) * 0.1) * faceR;
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, faceR * 0.75);
      cloud.addColorStop(0, color);
      cloud.addColorStop(1, 'rgba(14,16,48,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    });
    SPECKS.forEach((s) => {
      // the whole star field turns very slowly
      const a = s.x * Math.PI * 2 + time * 0.04, d = Math.sqrt(s.y) * faceR;
      sparkle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, faceR * (0.01 + s.r * 0.025), 0.35 + 0.65 * Math.abs(Math.sin(time * (0.6 + s.p) + s.r * 8)), '#fff');
    });
  }

  function drawDialRoyal(faceR) {
    const time = artTime();
    const base = ctx.createRadialGradient(cx, cy, 0, cx, cy, faceR);
    base.addColorStop(0, '#FFF6CF');
    base.addColorStop(1, '#E9C45A');
    ctx.fillStyle = base;
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let i = 0; i < 18; i++) {
      ctx.rotate(Math.PI / 9);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, faceR, -0.07, 0.07);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,110,20,0.4)';
    ctx.lineWidth = Math.max(1, faceR * 0.012);
    [0.34, 0.64, 0.74].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, faceR * r, 0, Math.PI * 2);
      ctx.stroke();
    });
    SPECKS.slice(0, 10).forEach((s) => {
      sparkle(cx + (s.x * 1.4 - 0.7) * faceR, cy + (s.y * 1.4 - 0.7) * faceR, faceR * 0.06, Math.max(0, Math.sin(time * 1.5 + s.p * 12)), '#fff');
    });
  }

  // ---------- mission rewards ----------
  function drawGear(x, y, r, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2, d = i % 4 < 2 ? r : r * 0.82;
      if (i) ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); else ctx.moveTo(d, 0);
    }
    ctx.closePath();
    ctx.moveTo(r * 0.55, 0);
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2, true); // hollow centre, crossed by spokes
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(-Math.cos(a) * r * 0.62, -Math.sin(a) * r * 0.62);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDialGears(faceR) {
    const time = artTime();
    ctx.fillStyle = '#F4EBDD';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    // meshed gears turn opposite ways, smaller ones faster
    drawGear(cx - faceR * 0.27, cy - faceR * 0.2, faceR * 0.48, 16, time * 0.35, 'rgba(176,128,52,0.55)');
    drawGear(cx + faceR * 0.36, cy + faceR * 0.12, faceR * 0.32, 11, -time * 0.51, 'rgba(120,130,145,0.55)');
    drawGear(cx - faceR * 0.08, cy + faceR * 0.52, faceR * 0.27, 9, -time * 0.62, 'rgba(190,105,60,0.5)');
    drawGear(cx + faceR * 0.34, cy - faceR * 0.52, faceR * 0.2, 8, time * 0.8, 'rgba(176,128,52,0.45)');
  }

  function drawDialPlasma(faceR) {
    const time = artTime();
    ctx.fillStyle = '#12061F';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, faceR * (0.55 + 0.08 * Math.sin(time * 3)));
    core.addColorStop(0, 'rgba(190,120,255,0.75)');
    core.addColorStop(1, 'rgba(90,30,180,0)');
    ctx.fillStyle = core;
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const base = i * Math.PI / 3 + time * 0.25;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let k = 1; k <= 8; k++) {
        const d = faceR * k / 8, a = base + Math.sin(time * 5 + i * 2.3 + k * 1.7) * 0.16;
        ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      ctx.strokeStyle = 'rgba(150,90,255,0.35)';
      ctx.lineWidth = faceR * 0.045;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225,205,255,0.8)';
      ctx.lineWidth = faceR * 0.01;
      ctx.stroke();
    }
  }

  function glow(x, y, r, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); // same colour, fully transparent
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  Object.assign(THEME_ART, {
    // molten blobs rising, with embers flying up
    lava(x, y, w, h, shift, time) {
      ctx.fillStyle = linear(x, y, x, y + h, [[0, '#1A0505'], [0.6, '#3C0B06'], [1, '#8A2204']]);
      ctx.fillRect(x, y, w, h);
      SPECKS.slice(0, 9).forEach((s) => {
        const rise = (s.y + time * (0.025 + s.r * 0.03)) % 1;
        glow(x + s.x * w + Math.sin(time * 0.6 + s.p * 7) * w * 0.05, y + h * (1.15 - rise * 1.3),
          Math.min(w, h) * (0.14 + s.r * 0.16), `hsla(${norm360(14 + s.p * 28 + shift)}, 100%, 52%, 0.55)`);
      });
      SPECKS.slice(10, 45).forEach((s) => {
        const rise = (s.y + time * (0.07 + s.r * 0.1)) % 1;
        sparkle(x + s.x * w + Math.sin(time * 2 + s.p * 9) * 6, y + h * (1 - rise), 2 + s.r * 3, 1 - rise, '#FFC15A');
      });
    },
    // the deep sea: jellyfish drifting up through bubbles
    abyss(x, y, w, h, shift, time) {
      ctx.fillStyle = linear(x, y, x, y + h, [[0, '#0A4A63'], [0.5, '#06263F'], [1, '#020B18']]);
      ctx.fillRect(x, y, w, h);
      const unit = Math.min(w, h);
      SPECKS.slice(0, 6).forEach((s, i) => {
        const rise = (s.y + time * (0.012 + s.r * 0.014)) % 1;
        const px = x + ((i + 0.2 + s.x * 0.6) / 6) * w, py = y + h * (1.15 - rise * 1.3);
        const r = unit * (0.045 + s.r * 0.04), pulse = 1 + 0.12 * Math.sin(time * 2.4 + s.p * 9);
        const hue = norm360(170 + s.p * 150 + shift);
        glow(px, py, r * 2.6, `hsla(${hue}, 100%, 65%, 0.35)`);
        ctx.fillStyle = `hsla(${hue}, 90%, 74%, 0.8)`;
        ctx.beginPath();
        ctx.ellipse(px, py, r * pulse, r * 0.85 / pulse, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `hsla(${hue}, 90%, 74%, 0.6)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = -2; k <= 2; k++) {
          const tx = px + k * r * 0.36 * pulse;
          ctx.moveTo(tx, py);
          ctx.quadraticCurveTo(tx + Math.sin(time * 3 + k + s.p * 5) * r * 0.5, py + r, tx, py + r * 1.9);
        }
        ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(190,235,255,0.45)';
      ctx.lineWidth = 1;
      SPECKS.slice(12, 36).forEach((s) => {
        const rise = (s.y + time * (0.04 + s.r * 0.05)) % 1;
        ctx.beginPath();
        ctx.arc(x + s.x * w + Math.sin(time + s.p * 8) * 5, y + h * (1 - rise), 1.5 + s.r * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      });
    },
  });

  // ---------- missions ----------
  function missionValue(stat) {
    return stat === 'score' ? Math.max(best, score) : stats[stat];
  }

  function saveStats() {
    store.setItem('rushtime_stats', JSON.stringify(stats));
  }

  const toasts = []; // shown one after another
  function showToast(text) {
    toasts.push(text);
    if (toasts.length === 1) nextToast();
  }

  function nextToast() {
    rewardEl.textContent = toasts[0];
    rewardEl.classList.add('show');
    setTimeout(() => rewardEl.classList.remove('show'), 3000);
    setTimeout(() => {
      toasts.shift();
      if (toasts.length) nextToast();
    }, 3300);
  }

  function checkMissions() {
    const won = [];
    Object.entries(LOOKS).forEach(([kind, look]) => {
      look.items.forEach((item) => {
        if (!item.mission || look.owned.has(item.id) || missionValue(item.mission.stat) < item.mission.goal) return;
        look.owned.add(item.id);
        saveOwned(kind);
        won.push(t(item.nameKey));
      });
    });
    if (!won.length) return;
    showToast(t('rewardUnlocked', { name: won.join(', ') }));
    playLevelUp();
    renderShop();
  }

  // keeps the thumbnails of animated items moving while the shop is open
  let artRedrawAt = 0;
  function animatePreviews(now) {
    if (now < artRedrawAt || stillArt || shopTab !== 'looks' || overlayShop.classList.contains('hidden')) return;
    const fx = lookTab === 'effects';
    const step = fx ? 33 : 80;
    artRedrawAt = now + step;
    shopBodyEl.querySelectorAll('canvas').forEach((c, i) => {
      const item = LOOKS[lookTab].items[i];
      if (fx || item.rarity) drawLook(c, item, step / 1000);
    });
  }

  // ---------- rendering ----------
  // background patterns are painted once into a tile and then repeated
  const TILE = 160;
  const tiles = new Map();

  function makeTile(pattern) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = TILE * 2; // 2x so it stays sharp on phones
    const g = tile.getContext('2d');
    g.scale(2, 2);
    if (pattern.type === 'dots') {
      g.fillStyle = 'rgba(255,255,255,0.45)';
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          g.beginPath();
          g.arc(col * 40 + (row % 2 ? 30 : 10), row * 40 + 20, 7, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (pattern.type === 'waves') {
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let row = 0; row < 4; row++) {
        g.beginPath();
        for (let x = -4; x <= TILE + 4; x += 4) {
          const y = row * 40 + 20 + Math.sin((x / TILE) * Math.PI * 4) * 7;
          if (x === -4) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    } else if (pattern.type === 'confetti') {
      const rnd = seededRandom(7);
      const colors = ['#FF6B6B', '#FFD93D', '#4ECDC4', '#FFFFFF', '#5B8DEF'];
      for (let i = 0; i < 26; i++) {
        g.save();
        g.translate(10 + rnd() * (TILE - 20), 10 + rnd() * (TILE - 20));
        g.rotate(rnd() * Math.PI);
        g.fillStyle = colors[i % colors.length];
        g.fillRect(-5, -2.5, 10, 5);
        g.restore();
      }
    } else {
      g.font = '26px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalAlpha = 0.6;
      [[32, 30, -0.25], [112, 46, 0.2], [60, 108, 0.15], [132, 130, -0.2]].forEach(([x, y, turn], i) => {
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        g.fillText(pattern.set[i % pattern.set.length], 0, 0);
        g.restore();
      });
    }
    return tile;
  }

  function paintBackground(th, hue, x, y, w, h, zoom = 0.5) {
    ctx.fillStyle = `hsl(${hue}, ${th.bgSat}%, ${th.bgLight}%)`;
    ctx.fillRect(x, y, w, h);
    if (th.art) {
      // the level-based colour drift still applies, as a shift of the art's palette
      THEME_ART[th.art](x, y, w, h, hue - th.bgHue, artTime());
      return;
    }
    if (!th.pattern) return;
    if (!tiles.has(th.id)) tiles.set(th.id, makeTile(th.pattern));
    const fill = ctx.createPattern(tiles.get(th.id), 'repeat');
    fill.setTransform(new DOMMatrix().scale(zoom));
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function hslHand(h) {
    return `hsl(${h.hue}, ${SAT_HAND}%, ${LIGHT_HAND}%)`;
  }
  function hslHandFlash(h, flash) {
    const l = Math.min(92, LIGHT_HAND + flash * 28);
    return `hsl(${h.hue}, ${SAT_HAND}%, ${l}%)`;
  }
  function hslZone(h, alpha) {
    return `hsla(${h.zoneHue}, ${SAT_ZONE}%, ${LIGHT_ZONE}%, ${alpha})`;
  }

  // lighter (amount > 0) or darker (amount < 0) version of a #rrggbb colour
  function shade(hex, amount) {
    const target = amount > 0 ? 255 : 0, k = Math.abs(amount);
    const part = (i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + target * k);
    return `rgb(${part(1)}, ${part(3)}, ${part(5)})`;
  }

  function disc(r, fill) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawClockFace() {
    // soft drop shadow (a gradient: canvas blur does not work in Safari)
    const sy = cy + radius * 0.1;
    const shadow = ctx.createRadialGradient(cx, sy, radius * 0.8, cx, sy, radius * 1.2);
    shadow.addColorStop(0, 'rgba(0,0,0,0.38)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(cx - radius * 1.2, sy - radius * 1.2, radius * 2.4, radius * 2.4);

    // metal bezel: a lit outer ring and a counter-lit inner lip
    const rim = theme.rim;
    let metal;
    if (ctx.createConicGradient) {
      metal = ctx.createConicGradient(-Math.PI * 0.75, cx, cy);
      [[0, 0.62], [0.12, 0.2], [0.3, -0.1], [0.5, 0.32], [0.62, 0], [0.82, 0.12], [1, 0.62]]
        .forEach(([at, amount]) => metal.addColorStop(at, shade(rim, amount)));
    } else {
      metal = linear(cx - radius, cy - radius, cx + radius, cy + radius, [[0, shade(rim, 0.55)], [0.5, rim], [1, shade(rim, 0.25)]]);
    }
    disc(radius, metal);
    disc(radius * 0.965, linear(cx, cy - radius, cx, cy + radius, [[0, shade(rim, -0.25)], [1, shade(rim, 0.22)]]));
    disc(radius * 0.915, shade(rim, -0.45));

    const faceR = radius * 0.90;
    const paper = ctx.createRadialGradient(cx, cy - faceR * 0.3, 0, cx, cy, faceR);
    paper.addColorStop(0, FACE_COLOR);
    paper.addColorStop(1, '#EFEBE6');
    disc(faceR, paper);

    // dial artwork, clipped to the face circle so it can't spill onto the rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
    ctx.clip();
    dial.draw(faceR);
    ctx.restore();
    return faceR;
  }

  // depth on top of the zones: the bezel's shadow on the face
  function drawFaceDepth(faceR) {
    const depth = ctx.createRadialGradient(cx, cy + faceR * 0.05, faceR * 0.8, cx, cy + faceR * 0.03, faceR * 1.03);
    depth.addColorStop(0, 'rgba(0,0,0,0)');
    depth.addColorStop(1, 'rgba(0,0,0,0.3)');
    disc(faceR, depth);
  }

  // a faint reflection, kept near the top edge so it never hides a hand
  function drawGlass(faceR) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, faceR * 0.97, 0, Math.PI * 2);
    ctx.arc(cx + faceR * 0.1, cy + faceR * 0.22, faceR * 1.02, 0, Math.PI * 2, true);
    ctx.clip('evenodd');
    ctx.beginPath();
    ctx.arc(cx, cy, faceR * 0.97, 0, Math.PI * 2);
    ctx.fillStyle = linear(cx - faceR * 0.6, cy - faceR, cx + faceR * 0.2, cy - faceR * 0.2, [[0, 'rgba(255,255,255,0.42)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fill();
    ctx.restore();
  }

  function drawPivot(r) {
    const color = dial.tick || theme.pivot;
    const sy = cy + r * 0.35;
    const shadow = ctx.createRadialGradient(cx, sy, r * 0.6, cx, sy, r * 1.6);
    shadow.addColorStop(0, 'rgba(0,0,0,0.4)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    disc(r * 2, shadow);
    disc(r, linear(cx - r, cy - r, cx + r, cy + r, [[0, shade(color, 0.6)], [0.5, color], [1, shade(color, -0.35)]]));
    disc(r * 0.62, linear(cx - r, cy - r, cx + r, cy + r, [[0, shade(color, -0.3)], [1, shade(color, 0.4)]]));
  }

  // ---------- dial artwork (purchasable face designs, drawn under zones/hands) ----------
  function drawDialGrid(faceR) {
    ctx.fillStyle = '#FAFAF8';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    ctx.strokeStyle = 'rgba(43,43,43,0.10)';
    ctx.lineWidth = 1;
    const step = faceR / 5;
    for (let x = -faceR; x <= faceR; x += step) {
      ctx.beginPath();
      ctx.moveTo(cx + x, cy - faceR);
      ctx.lineTo(cx + x, cy + faceR);
      ctx.stroke();
    }
    for (let y = -faceR; y <= faceR; y += step) {
      ctx.beginPath();
      ctx.moveTo(cx - faceR, cy + y);
      ctx.lineTo(cx + faceR, cy + y);
      ctx.stroke();
    }
  }

  function drawDialAquarium(faceR) {
    const grad = ctx.createRadialGradient(cx, cy, faceR * 0.1, cx, cy, faceR);
    grad.addColorStop(0, 'hsl(200,60%,92%)');
    grad.addColorStop(1, 'hsl(202,55%,80%)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);

    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    [[-0.45, -0.55, 0.045], [-0.3, -0.72, 0.03], [0.5, -0.42, 0.035]].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.arc(cx + dx * faceR, cy + dy * faceR, r * faceR, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.save();
    ctx.translate(cx - faceR * 0.35, cy + faceR * 0.45);
    ctx.rotate(-0.15);
    ctx.fillStyle = 'hsla(205,45%,45%,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0, faceR * 0.22, faceR * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-faceR * 0.2, 0);
    ctx.lineTo(-faceR * 0.34, -faceR * 0.09);
    ctx.lineTo(-faceR * 0.34, faceR * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawDialCheese(faceR) {
    ctx.fillStyle = 'hsl(48,65%,87%)';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    const holes = [[-0.4, -0.35, 0.16], [0.35, -0.5, 0.11], [0.5, 0.25, 0.14], [-0.15, 0.5, 0.10], [-0.55, 0.15, 0.09]];
    holes.forEach(([dx, dy, r]) => {
      const x = cx + dx * faceR, y = cy + dy * faceR, rad = r * faceR;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = 'hsla(45,40%,68%,0.55)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - rad * 0.25, y - rad * 0.25, rad * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = 'hsl(48,65%,87%)';
      ctx.fill();
    });
  }

  function drawDialSpiral(faceR) {
    ctx.fillStyle = '#FFF8F9';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    ctx.strokeStyle = 'hsla(345,55%,60%,0.4)';
    ctx.lineWidth = faceR * 0.05;
    ctx.beginPath();
    const turns = 3.2, steps = 200;
    for (let i = 0; i <= steps; i++) {
      const tt = i / steps;
      const angle = tt * turns * Math.PI * 2;
      const r = tt * faceR * 0.95;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawDialRadioactive(faceR) {
    ctx.fillStyle = 'hsl(50,70%,88%)';
    ctx.fillRect(cx - faceR, cy - faceR, faceR * 2, faceR * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.55;
    const outerR = faceR * 0.85, innerR = faceR * 0.22;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(i * (Math.PI * 2 / 3));
      ctx.beginPath();
      ctx.arc(0, 0, outerR, -Math.PI / 6, Math.PI / 6);
      ctx.arc(0, 0, innerR, Math.PI / 6, -Math.PI / 6, true);
      ctx.closePath();
      ctx.fillStyle = '#2B2B2B';
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#2B2B2B';
    ctx.fill();
    ctx.restore();
  }

  function drawZones(faceR) {
    hands.forEach((h) => {
      const a0 = (h.zoneStart - 90) * Math.PI / 180;
      const a1 = (h.zoneStart + h.zoneWidth - 90) * Math.PI / 180;
      const lift = h.flash > 0 ? 8 * h.flash : 0;
      const tone = (l, alpha) => `hsla(${h.zoneHue}, ${SAT_ZONE + 8}%, ${l + lift}%, ${alpha})`;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, faceR, a0, a1);
      ctx.closePath();
      const body = ctx.createRadialGradient(cx, cy, 0, cx, cy, faceR);
      body.addColorStop(0, tone(86, 0.7));
      body.addColorStop(0.55, tone(LIGHT_ZONE, 0.86));
      body.addColorStop(1, tone(68, 0.95));
      ctx.fillStyle = body;
      ctx.fill();

      const outcome = h.syncOutcome === 'ok' ? 'rgba(60,190,90,0.95)'
        : h.syncOutcome === 'fail' ? 'rgba(220,50,50,0.95)' : null;
      ctx.lineJoin = 'round';
      ctx.lineWidth = outcome ? 5 : 1.5 + h.flash * 2;
      ctx.strokeStyle = outcome || 'rgba(255,255,255,0.75)';
      ctx.stroke();

      // saturated band along the rim: the zone's colour at a glance
      ctx.beginPath();
      ctx.arc(cx, cy, faceR * 0.972, a0, a1);
      ctx.lineWidth = faceR * 0.055;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = outcome || tone(52, 1);
      ctx.stroke();
    });
  }

  function drawDiamond(x, y, size) {
    const p = [[-0.55, -0.72], [0.55, -0.72], [1, -0.18], [0, 1], [-1, -0.18], [-0.38, -0.18], [0.38, -0.18]]
      .map(([px, py]) => [x + px * size, y + py * size]);
    const facet = (points, l) => {
      ctx.beginPath();
      points.forEach((i, k) => (k ? ctx.lineTo(...p[i]) : ctx.moveTo(...p[i])));
      ctx.closePath();
      ctx.fillStyle = `hsl(${DIAMOND_HUE}, 85%, ${l}%)`;
      ctx.fill();
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    [0, 1, 2, 3, 4].forEach((i, k) => (k ? ctx.lineTo(...p[i]) : ctx.moveTo(...p[i])));
    ctx.closePath();
    ctx.strokeStyle = '#0E4A60';
    ctx.lineWidth = Math.max(1.5, size * 0.22);
    ctx.stroke();
    facet([0, 5, 4], 72);
    facet([0, 1, 6, 5], 90);
    facet([1, 2, 6], 66);
    facet([4, 5, 3], 60);
    facet([5, 6, 3], 74);
    facet([6, 2, 3], 46);
    ctx.restore();
  }

  function drawDiamondPickups(faceR) {
    const time = artTime();
    hands.forEach((h, i) => {
      if (!h.hasDiamond) return;
      const midAngle = h.zoneStart + h.zoneWidth / 2;
      const r = faceR * 0.46;
      const a = (midAngle - 90) * Math.PI / 180;
      const size = Math.max(7, faceR * 0.062) * (1 + 0.07 * Math.sin(time * 4 + i));
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      glow(x, y, size * 2.4, 'rgba(255,255,255,0.75)');
      drawDiamond(x, y, size);
      sparkle(x + size * 0.6, y - size * 0.7, size * 0.6, Math.max(0, Math.sin(time * 3 + i * 2)), '#fff');
    });
  }

  function drawTicks(faceR) {
    const color = dial.tick || theme.tick;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    const tick = (minute, from, to, w) => {
      const a = (minute * 6 - 90) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * faceR * from, cy + Math.sin(a) * faceR * from);
      ctx.lineTo(cx + Math.cos(a) * faceR * to, cy + Math.sin(a) * faceR * to);
      ctx.lineWidth = w;
      ctx.stroke();
    };
    if (faceR > 70) { // too busy on small shop previews
      ctx.globalAlpha = 0.4;
      for (let m = 0; m < 60; m++) if (m % 5) tick(m, 0.875, 0.9, Math.max(1.2, faceR * 0.012));
      ctx.globalAlpha = 1;
    }
    for (let m = 0; m < 60; m += 5) {
      const quarter = m % 15 === 0;
      tick(m, quarter ? 0.74 : 0.81, 0.895, Math.max(2, faceR * (quarter ? 0.046 : 0.03)));
    }
    ctx.restore();
  }

  function handTip(h, faceR) {
    const ang = (h.angle - 90) * Math.PI / 180;
    const len = faceR * h.shape.lengthFrac * h.lengthJitter;
    return { x: cx + Math.cos(ang) * len, y: cy + Math.sin(ang) * len };
  }

  // ---------- hand skins ----------
  function tracePoly(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  function traceClassicHand(b, L) {
    const tip = b * 0.6;
    ctx.beginPath();
    ctx.moveTo(-b, 0);
    ctx.lineTo(-tip, -L);
    ctx.arc(0, -L, tip, Math.PI, 0);
    ctx.lineTo(b, 0);
    ctx.arc(0, 0, b, 0, Math.PI);
    ctx.closePath();
  }

  // thin old-watch hand with an open ring near the tip
  function traceVintageHand(b, L) {
    const w = b * 0.55, y = -L * 0.7, r = b * 2;
    const a = Math.asin(w / r);
    ctx.beginPath();
    ctx.moveTo(-w, b);
    ctx.lineTo(-w, y + r * Math.cos(a));
    ctx.arc(0, y, r, Math.PI / 2 + a, Math.PI * 1.5 - a);
    ctx.lineTo(0, -L - b);
    ctx.lineTo(w, y - r * Math.cos(a));
    ctx.arc(0, y, r, -Math.PI / 2 + a, Math.PI / 2 - a);
    ctx.lineTo(w, b);
    ctx.closePath();
    ctx.moveTo(r * 0.5, y);
    ctx.arc(0, y, r * 0.5, 0, Math.PI * 2, true);
  }

  function trimPencil(b, L) {
    ctx.fillStyle = '#F4D3A0';
    tracePoly([[-1.1 * b, -L + 3 * b], [0, -L - b], [1.1 * b, -L + 3 * b]]);
    ctx.fill();
    ctx.fillStyle = '#3A3A3A';
    tracePoly([[-0.42 * b, -L + 0.55 * b], [0, -L - b], [0.42 * b, -L + 0.55 * b]]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-0.35 * b, -L + 3 * b, 0.7 * b, L - 3 * b);
  }

  function trimSword(b, L) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    tracePoly([[-0.2 * b, -L * 0.3], [0, -L + b], [0.2 * b, -L * 0.3]]);
    ctx.fill();
    ctx.fillStyle = '#E8B53A';
    ctx.strokeStyle = '#8A5F00';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(-3 * b, -L * 0.28, 6 * b, 1.3 * b);
    ctx.fill();
    ctx.stroke();
  }

  function trimCrystal(b, L) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    tracePoly([[-1.9 * b, -0.5 * L], [-1.3 * b, -0.82 * L], [0, -L - b], [-0.3 * b, -0.5 * L]]);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    tracePoly([[1.9 * b, -0.5 * L], [0.6 * b, 0], [0, 0], [-0.3 * b, -0.5 * L]]);
    ctx.fill();
    const beat = artTime() * 0.7 % 1;
    sparkle(0, -L * (0.3 + 0.65 * beat), b * 3, Math.sin(beat * Math.PI), '#fff');
  }

  function trimCrown(b, L) {
    const w = 2.6 * b, y = -L + 3.6 * b, top = -L - b;
    ctx.fillStyle = linear(0, y, 0, top, [[0, '#D99A00'], [1, '#FFE27A']]);
    ctx.strokeStyle = '#7A5200';
    ctx.lineWidth = 1;
    tracePoly([[-w, y], [-w, top + b], [-w * 0.45, y - 2 * b], [0, top], [w * 0.45, y - 2 * b], [w, top + b], [w, y]]);
    ctx.fill();
    ctx.stroke();
  }

  function drawHand(h, faceR) {
    const len = faceR * h.shape.lengthFrac * h.lengthJitter;
    const base = h.shape.width * h.widthJitter * (1 + h.flash * 0.35) * 0.76;
    ctx.save();
    ctx.translate(cx + 2, cy + 5);
    ctx.rotate(h.angle * Math.PI / 180);
    handSkin.shape(base, len);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(h.angle * Math.PI / 180);
    handSkin.shape(base, len);
    // the pale outline keeps a hand readable on dark and golden dials
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    const l = Math.min(92, LIGHT_HAND + h.flash * 28);
    const tone = (d) => `hsl(${h.hue}, ${SAT_HAND + 6}%, ${Math.max(20, Math.min(95, l + d))}%)`;
    ctx.fillStyle = linear(-base, 0, base, 0, [[0, tone(10)], [0.49, tone(4)], [0.51, tone(-6)], [1, tone(-12)]]);
    ctx.fill();
    if (handSkin.trim) handSkin.trim(base, len);
    ctx.restore();
  }

  function drawHands(faceR) {
    hands.forEach((h) => drawHand(h, faceR));
    drawPivot(Math.max(9, radius * 0.065));
  }

  // colorblind-friendly pairing: each hand keeps a fixed marker shape (by its stable
  // array slot, independent of its random hue/shape) drawn both on itself and inside
  // its own zone, so hand<->zone matching doesn't rely on color alone
  function drawMarker(x, y, index, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(43,43,43,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (index === 0) {
      ctx.arc(0, 0, size, 0, Math.PI * 2);
    } else if (index === 1) {
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.87, size * 0.5);
      ctx.lineTo(-size * 0.87, size * 0.5);
      ctx.closePath();
    } else {
      ctx.rect(-size * 0.8, -size * 0.8, size * 1.6, size * 1.6);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawIdentityMarkers(faceR) {
    const markerSize = Math.max(7, faceR * 0.055);
    // once zone colors can drift away from their hand's own color, a coincidentally
    // similar-looking OTHER zone can look like a match when it isn't — so once that's
    // possible, spell out the real pairing with an explicit line, not just the shape
    const showLinks = level >= ZONE_COLOR_DECOUPLE_LEVEL;

    hands.forEach((h, i) => {
      const zoneMidAngle = h.zoneStart + h.zoneWidth / 2;
      const zr = faceR * 0.72;
      const za = (zoneMidAngle - 90) * Math.PI / 180;
      const zonePt = { x: cx + Math.cos(za) * zr, y: cy + Math.sin(za) * zr };

      const handR = Math.min(faceR * h.shape.lengthFrac * h.lengthJitter + faceR * 0.07, faceR * 0.95);
      const ha = (h.angle - 90) * Math.PI / 180;
      const handPt = { x: cx + Math.cos(ha) * handR, y: cy + Math.sin(ha) * handR };

      if (showLinks) {
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = 'rgba(43,43,43,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(handPt.x, handPt.y);
        ctx.lineTo(zonePt.x, zonePt.y);
        ctx.stroke();
        ctx.restore();
      }

      drawMarker(zonePt.x, zonePt.y, i, markerSize);
      drawMarker(handPt.x, handPt.y, i, markerSize);
    });
  }

  function whiteDot(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }

  function drawParticles(list) {
    list.forEach((p) => {
      const k = Math.max(0, p.life / p.maxLife);
      if (p.ring) {
        ctx.globalAlpha = k * 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k * k), 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1 + 5 * k;
        ctx.stroke();
      } else if (p.star) {
        sparkle(p.x, p.y, p.size * (0.5 + k), k, p.color);
      } else if (p.rect || p.glyph) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.rect) {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.font = `${p.size}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fff';
          ctx.fillText(p.glyph, 0, 0);
        }
        ctx.restore();
      } else if (p.bubble) {
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        whiteDot(p.x - p.size * 0.35, p.y - p.size * 0.35, p.size * 0.2);
      } else {
        ctx.globalAlpha = k;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawFloatingTexts() {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    floatingTexts.forEach((t) => {
      const age = t.maxLife - t.life;
      const size = t.size * (age < 0.12 ? 0.6 + age / 0.12 * 0.6 : Math.max(1, 1.2 - (age - 0.12) * 2));
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life / t.maxLife * 1.6));
      ctx.font = `900 ${size}px ui-rounded, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = size * 0.24;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      if (t.gem) drawDiamond(t.x + ctx.measureText(t.text).width / 2 + size * 0.7, t.y - size * 0.34, size * 0.45);
    });
    ctx.restore();
  }

  function drawLevelBanner() {
    if (levelUpBanner.timer <= 0) return;
    const age = 1.4 - levelUpBanner.timer;
    const pop = age < 0.18 ? 0.5 + age / 0.18 * 0.62 : Math.max(1, 1.12 - (age - 0.18));
    ctx.save();
    ctx.globalAlpha = Math.min(1, levelUpBanner.timer / 0.6);
    ctx.translate(cx, Math.max(118, cy - radius - 34));
    ctx.scale(pop, pop);
    ctx.font = '900 34px ui-rounded, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#7A3208';
    ctx.lineWidth = 9;
    ctx.strokeText(levelUpBanner.text, 0, 0);
    ctx.fillStyle = linear(0, -26, 0, 4, [[0, '#FFF6D0'], [1, '#FFC23D']]);
    ctx.fillText(levelUpBanner.text, 0, 0);
    ctx.restore();
  }

  // light behind the clock, drifting bokeh and darker corners; animated themes
  // bring their own atmosphere and only get the corners
  function drawAmbience() {
    ctx.save();
    // overlay blending keeps the theme's colour rich instead of greying it out
    ctx.globalCompositeOperation = 'overlay';
    if (!theme.art) {
      glow(cx, cy, radius * 2.2, 'rgba(255,255,255,0.75)');
      const time = artTime();
      if (!theme.pattern) {
        SPECKS.slice(0, 12).forEach((s) => {
          const rise = (s.y + time * (0.008 + s.r * 0.012)) % 1;
          ctx.beginPath();
          ctx.arc(s.x * width + Math.sin(time * 0.3 + s.p * 7) * 14, height * (1.1 - rise * 1.2), 10 + s.r * 34, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${0.12 + s.p * 0.2})`;
          ctx.fill();
        });
      }
    }
    const far = Math.hypot(width, height) / 2;
    const corners = ctx.createRadialGradient(cx, height / 2, far * 0.55, cx, height / 2, far * 1.05);
    corners.addColorStop(0, 'rgba(0,0,0,0)');
    corners.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = corners;
    ctx.fillRect(-20, -20, width + 40, height + 40);
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shake.time > 0) {
      const progress = shake.time / shake.duration;
      const offX = (Math.random() * 2 - 1) * shake.magnitude * progress;
      const offY = (Math.random() * 2 - 1) * shake.magnitude * progress;
      ctx.translate(offX, offY);
    }

    ctx.clearRect(-20, -20, width + 40, height + 40);
    gameRoot.classList.toggle('dark-bg', !!theme.dark);
    paintBackground(theme, bg.hue, -20, -20, width + 40, height + 40);
    drawAmbience();

    const faceR = drawClockFace();
    drawZones(faceR);
    drawFaceDepth(faceR);
    drawTicks(faceR);
    drawDiamondPickups(faceR);
    drawHands(faceR);
    drawGlass(faceR);
    if (markersEnabled) drawIdentityMarkers(faceR);
    drawParticles(particles);
    drawFloatingTexts();
    drawLevelBanner();

    ctx.restore();

    if (missFlash > 0) {
      const far = Math.hypot(width, height) / 2;
      const alarm = ctx.createRadialGradient(cx, height / 2, far * 0.2, cx, height / 2, far);
      alarm.addColorStop(0, `rgba(225,40,40,${missFlash * 0.5})`);
      alarm.addColorStop(1, `rgba(200,20,20,${Math.min(1, missFlash * 1.6)})`);
      ctx.fillStyle = alarm;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // ---------- game loop ----------
  // shortest angular distance from a hand's current angle to its own zone (0 = inside)
  function angleDistanceToZone(h) {
    const diff = norm360(h.angle - h.zoneStart);
    if (diff <= h.zoneWidth) return 0;
    return Math.min(diff - h.zoneWidth, 360 - diff);
  }

  // a tap is judged a hit with a small forgiving margin, not the bare instantaneous
  // angle: there's real-world lag between what the player sees/reacts to and when the
  // tap is actually processed, and that gap grows with how fast the hand is moving —
  // so the margin scales with speed instead of being a fixed number of degrees
  function angleInZone(h) {
    const tolerance = Math.min(14, h.speed * HIT_GRACE_SECONDS);
    const diff = norm360(h.angle - h.zoneStart);
    return diff <= h.zoneWidth + tolerance || diff >= 360 - tolerance;
  }

  let ticking = false;
  let wasActive = false;
  function requestTick() {
    ticking = true;
    requestAnimationFrame(tick);
  }

  function tick(now) {
    const active = state === 'playing' && !holds.size;
    if (active !== wasActive) {
      wasActive = active;
      if (host.gameplay) host.gameplay(active);
    }
    ticking = false;
    if (holds.has('host')) return; // release() starts the loop again
    requestTick();
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state === 'playing') {
      hands.forEach((h) => {
        h.angle = norm360(h.angle + h.direction * h.speed * dt);
        if (h.flash > 0) h.flash = Math.max(0, h.flash - dt * 3);
      });
      updateAmbientColors(dt);
    } else if (state === 'start' && !stillArt) {
      // the clock behind the menu is alive; a new run rebuilds the hands anyway
      hands.forEach((h) => { h.angle = norm360(h.angle + 30 * dt); });
    }

    updateBackground(dt);
    updateJuice(dt);
    render();
    animatePreviews(now);
  }
  requestTick();

  // true if hand h is currently sitting inside a DIFFERENT hand's zone (not its own) —
  // landing on someone else's color is a foul, not a neutral miss
  function inForeignZone(h) {
    return hands.some((other) => {
      if (other === h) return false;
      const diff = norm360(h.angle - other.zoneStart);
      return diff <= other.zoneWidth;
    });
  }

  // ---------- input ----------
  function handleTap() {
    if (state !== 'playing') return;
    ensureAudio();

    const faceR = radius * 0.90;
    const hits = hands.filter(angleInZone);
    const foulHands = hands.filter((h) => !hits.includes(h) && inForeignZone(h));
    // only one hand needs to land in its own zone to score — but if any OTHER hand is
    // sitting inside a zone that isn't its own, that's a foul and fails the whole tap
    const success = hits.length > 0 && foulHands.length === 0;

    if (success) {
      score += hits.length;
      let diamondsWon = 0;
      hits.forEach((h) => {
        h.flash = 1;
        h.syncOutcome = null;
        const tip = handTip(h, faceR);
        spawnHitParticles(tip.x, tip.y, h, 8 + hits.length * 2);
        if (h.hasDiamond) {
          diamondsWon++;
          spawnDiamondParticles(tip.x, tip.y);
        }
        h.zoneStart = randomZoneStart(h.angle, h.rng);
        h.hasDiamond = rollHasDiamond(h.rng);
        h.hue = randomHue(hands.filter((other) => other !== h).map((other) => other.hue));
        rollZoneHue(h, level);
        rollHandKinetics(h, level);
        rollHandDirectionOnHit(h, level);
        rollHandShape(h, level);
      });
      const combo = hits.length > 1 ? 1 : 0;
      if (combo) diamondsWon += COMBO_DIAMOND_BONUS[hits.length] + upgrades.combo;
      if (run.boosts.double) diamondsWon *= 2;
      run.gems += diamondsWon;
      stats.combos += combo;
      stats.gems += diamondsWon;
      saveStats();
      countDaily({ points: hits.length, combos: combo, gems: diamondsWon });

      const primaryTip = handTip(hits[0], faceR);
      const comboColor = hits.length > 1 ? '#FFB020' : '#2B2B2B';
      spawnFloatingText(primaryTip.x, primaryTip.y - 10, `+${hits.length}`, comboColor, hits.length > 1 ? 26 : 20);
      playHit(hits.length - 1);
      vibrate(hits.length > 1 ? [15, 25, 15] : 18);

      if (diamondsWon > 0) {
        addDiamonds(diamondsWon);
        spawnFloatingText(primaryTip.x, primaryTip.y - 34, `+${diamondsWon}`, `hsl(${DIAMOND_HUE}, 75%, 30%)`, 18, true);
        playDiamond();
      }

      const newLevel = computeLevel(score);
      if (newLevel !== level) {
        level = newLevel;
        refreshDifficulty();
        levelUpBanner = { timer: 1.4, text: t('levelBanner', { n: level }) };
        playLevelUp();
      }
      updateScoreUI();
      checkMissions();
    } else if (foulHands.length > 0 && shieldsLeft() > 0) {
      // a shield forgives exactly one foreign-zone foul: the tap is treated
      // as a harmless miss instead of a loss, and the charge is spent
      if (run.freeShield) {
        run.freeShield = false;
      } else {
        shieldStock--;
        run.shields--;
        saveStocks();
      }
      updateShieldUI();
      hands.forEach((h) => { h.syncOutcome = hits.includes(h) ? 'ok' : null; });
      spawnFloatingText(cx, cy - radius - 60, t('shieldSavedBanner'), '#5BC8E8', 22);
      playClick();
    } else {
      // a foul (wrong-zone hand) needs to read clearly: mark it red, mark any real hit
      // green, and give the player a beat longer to see what happened
      hands.forEach((h) => {
        h.syncOutcome = hits.includes(h) ? 'ok' : (foulHands.includes(h) ? 'fail' : null);
      });
      if (foulHands.length > 0) {
        lastMissReason = t('missForeignZone', { n: foulHands.length });
      } else {
        const closest = Math.min(...hands.map(angleDistanceToZone));
        lastMissReason = t('missTotal', { deg: Math.round(closest) });
      }
      state = 'missed';
      triggerShake(10, 0.35);
      missFlash = 0.5;
      playMiss();
      vibrate([40, 30, 70]);
      if (foulHands.length > 0) {
        spawnFloatingText(cx, cy - radius - 60, t('foulBanner'), '#D8342A', 22);
      }
      const missDelay = foulHands.length > 0 ? 700 : 260;
      setTimeout(() => {
        if (state === 'missed') gameOver();
      }, missDelay);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handleTap();
  });

  // ---------- state transitions ----------
  function showOverlay(el) {
    [overlayStart, overlayPause, overlayGameOver, overlayShop, overlayTop, overlayRewards].forEach((o) => o.classList.add('hidden'));
    if (el) el.classList.remove('hidden');
    syncMusic();
  }

  function startGame() {
    ensureAudio();
    startNewDay();
    resetGame(spendArmedBoosts());
    refreshDuelUI();
    stats.games++;
    saveStats();
    countDaily({ games: 1 });
    state = 'playing';
    showOverlay(null);
    checkMissions();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    showOverlay(overlayPause);
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    lastTime = 0;
    showOverlay(null);
  }

  function gameOver() {
    state = 'gameover';
    const isRecord = score > best;
    if (isRecord) {
      best = score;
      store.setItem('rushtime_best', String(best));
      if (host.score) host.score(best);
    }
    finalScoreEl.textContent = String(score);
    bestGameOverEl.textContent = t('bestLabel', { n: best });
    missReasonEl.textContent = lastMissReason;
    payRun(isRecord);
    refreshGameOver();
    refreshRewards();
    runsSinceAd++;
    refreshDuelUI();
    showOverlay(overlayGameOver);
    // the last hasty taps of a run must not press a button (or an ad behind it)
    overlayGameOver.classList.add('locked');
    setTimeout(() => overlayGameOver.classList.remove('locked'), 450);
    if (duel && duel.id) submitDuel(duel, score);
    saveToServer();
  }

  // ---------- Telegram Mini App SDK (loads only when actually running inside Telegram;
  // every other environment falls back cleanly since tg just stays null) ----------
  let tg = null;

  function initTelegramSDK() {
    if (typeof Telegram === 'undefined' || !Telegram.WebApp) return;
    try {
      tg = Telegram.WebApp;
      tg.ready();
      tg.expand();
      // the game is entirely tap-driven — a vertical swipe on the canvas must stay
      // ours, not get read as Telegram's own "swipe down to close" gesture
      tg.disableVerticalSwipes?.();
      tg.setHeaderColor?.('#F5A868');
      tg.setBackgroundColor?.('#F5A868');
      // only auto-pick the platform's language on a first visit — never override a
      // language the player already chose themselves
      if (!store.getItem('rushtime_lang')) {
        const tgLang = tg.initDataUnsafe?.user?.language_code;
        if (tgLang) {
          lang = ['ru', 'uz'].find((x) => tgLang.startsWith(x)) || 'en';
          applyLanguage();
        }
      }
      tg.onEvent('viewportChanged', resize);
    } catch (e) { /* SDK present but not actually inside Telegram — keep playing standalone */ }
  }

  // ---------- duels ----------
  // Two flavours. With the Serverless backend the link carries a duel id (s_…) and
  // the server keeps attempts and scores. Without it the whole challenge travels in
  // the link (d_…), so scores are taken on trust.
  let online = false; // true once the server has answered
  let busy = false;
  let notice = ''; // key of a message for the start screen
  let finishedStandings = null; // shown when this duel was already played

  function callServer(name, input) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 8000);
      try {
        tg.Serverless.call(name, input || {}, (err, result) => {
          clearTimeout(timer);
          if (err) reject(err);
          else resolve(result);
        });
      } catch (e) {
        clearTimeout(timer);
        reject(e);
      }
    });
  }

  function encodeDuel(seed, points, name) {
    const bytes = new TextEncoder().encode(name);
    const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `d_${seed.toString(36)}_${points}_${b64}`;
  }

  function decodeDuel(param) {
    const m = /^d_([0-9a-z]{1,7})_(\d{1,5})_([A-Za-z0-9_-]{0,120})$/.exec(param || '');
    if (!m) return null; // base64url may itself contain "_", hence the greedy tail
    let name = '';
    try {
      const bin = atob(m[3].replace(/-/g, '+').replace(/_/g, '/'));
      name = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))).slice(0, 24);
    } catch (e) { /* broken name, keep the challenge */ }
    return { seed: parseInt(m[1], 36) >>> 0, score: Number(m[2]), name };
  }

  function startParam() {
    const query = new URLSearchParams(location.search);
    return (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param)
      || query.get('tgWebAppStartParam') || query.get('duel') || '';
  }

  function myUser() {
    return (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;
  }

  function myName() {
    const user = myUser();
    return Array.from((user && user.first_name) || '').slice(0, 24).join('');
  }

  // the best result among the other players
  function rivalOf(rows) {
    const me = myUser();
    return rows.find((r) => !me || r.userId !== me.id) || null;
  }

  function standingsText(rows) {
    return rows.slice(0, 5).map((r, i) => `${i + 1}. ${r.name} — ${r.score}`).join('\n');
  }

  async function loadIncoming() {
    const id = /^s_([a-z0-9]{12})$/.exec(startParam());
    if (!id) return;
    if (!online) { notice = 'duelOffline'; return; }
    try {
      const info = await callServer('duelInfo', { duelId: id[1] });
      if (info.played) { finishedStandings = info.standings; return; }
      const rival = rivalOf(info.standings);
      incoming = { id: id[1], score: rival ? rival.score : null, name: rival ? rival.name : '' };
    } catch (e) {
      notice = 'duelOffline';
    }
  }

  // starts a run for a duel that lives on the server (spends the only attempt)
  async function startServerDuel(id) {
    const run = await callServer('startDuel', { duelId: id });
    incoming = null;
    if (run.alreadyPlayed) {
      finishedStandings = run.standings;
      refreshDuelUI();
      return;
    }
    const rival = rivalOf(run.standings);
    duel = { id, seed: run.seed, score: rival ? rival.score : null, name: rival ? rival.name : '' };
    startGame();
  }

  // runs a network action behind the start-screen buttons, one at a time
  async function withServer(action) {
    if (busy) return;
    busy = true;
    notice = '';
    startBtn.disabled = duelBtn.disabled = true;
    try {
      await action();
    } catch (e) {
      notice = 'duelOffline';
      refreshDuelUI();
    }
    busy = false;
    startBtn.disabled = duelBtn.disabled = false;
  }

  function acceptOrPlay() {
    finishedStandings = null;
    notice = '';
    if (incoming && incoming.id) {
      ensureAudio();
      withServer(() => startServerDuel(incoming.id));
      return;
    }
    // with a link challenge on screen the main button accepts it
    duel = incoming ? Object.assign({}, incoming) : null;
    startGame();
  }

  function duelOrSolo() {
    playClick();
    if (busy) return;
    finishedStandings = null;
    notice = '';
    if (incoming) { incoming = null; duel = null; startGame(); return; } // "Solo game"
    if (online) {
      ensureAudio(); // must happen inside the tap, before any waiting
      withServer(async () => startServerDuel((await callServer('createDuel')).duelId));
      return;
    }
    duel = { seed: crypto.getRandomValues(new Uint32Array(1))[0], score: null, name: '' };
    startGame();
  }

  async function submitDuel(target, points) {
    target.sending = true;
    target.failed = false;
    target.standings = null;
    refreshDuelUI();
    try {
      target.standings = (await callServer('submitScore', { duelId: target.id, score: points })).standings;
      claimDuels();
    } catch (e) {
      target.failed = true;
    }
    target.sending = false;
    if (duel === target && state === 'gameover') refreshDuelUI();
  }

  function duelLink() {
    const param = duel.id ? `s_${duel.id}` : encodeDuel(duel.seed, score, myName());
    const cfg = window.RUSHTIME_TG || {};
    if (cfg.botUsername) {
      const app = cfg.appName ? `/${cfg.appName}` : '';
      return `https://t.me/${cfg.botUsername}${app}?startapp=${param}`;
    }
    return `${location.origin}${location.pathname}?duel=${param}`; // local testing
  }

  function shareDuel() {
    if (duel.failed) { submitDuel(duel, score); return; }
    const link = duelLink();
    const text = duel.score === null
      ? t('duelShareNew', { mine: score })
      : t('duelShareReply', { mine: score, score: duel.score });
    const cfg = window.RUSHTIME_TG || {};
    if (cfg.botUsername && tg && tg.openTelegramLink) {
      tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`);
      return;
    }
    const done = (key) => { duelShareBtn.textContent = t(key); };
    if (!navigator.clipboard) { done('duelCopyFail'); return; }
    navigator.clipboard.writeText(`${text} ${link}`).then(() => done('duelCopied'), () => done('duelCopyFail'));
  }

  function duelResultText() {
    if (duel.sending) return t('duelSending');
    if (duel.failed) return t('duelSendFail');
    let line = '';
    if (duel.score !== null) {
      const key = score > duel.score ? 'duelWin' : score < duel.score ? 'duelLose' : 'duelDraw';
      // name goes in last so that braces inside it are never treated as placeholders
      line = t(key, { mine: score, score: duel.score, name: duel.name || t('friend') });
    }
    if (duel.standings && duel.standings.length > 1) line += `\n${standingsText(duel.standings)}`;
    return line.trim();
  }

  function refreshDuelUI() {
    let note = '';
    if (incoming) {
      note = incoming.score === null ? t('duelInvite')
        : t('duelIncoming', { score: incoming.score, name: incoming.name || t('friend') });
    } else if (finishedStandings) {
      note = `${t('duelPlayed')}\n${standingsText(finishedStandings)}`.trim();
    } else if (notice) {
      note = t(notice);
    }
    duelIncomingEl.style.display = note ? '' : 'none';
    duelIncomingEl.textContent = note;
    startBtn.textContent = t(incoming ? 'duelAcceptBtn' : 'playBtn');
    duelBtn.textContent = t(incoming ? 'duelSoloBtn' : 'duelBtn');
    startBtn.dataset.icon = incoming ? 'swords' : 'play';
    duelBtn.dataset.icon = incoming ? 'play' : 'swords';
    restartBtn.dataset.icon = duel ? 'home' : 'retry';
    topBtn.style.display = online ? '' : 'none';
    restartFromPauseBtn.style.display = duel ? 'none' : ''; // no retries on the same seed
    restartBtn.textContent = t(duel ? 'duelMenuBtn' : 'restartAgainBtn');
    const result = duel && state === 'gameover' ? duelResultText() : '';
    duelResultEl.style.display = result ? '' : 'none';
    duelResultEl.textContent = result;
    duelShareBtn.style.display = duel ? '' : 'none';
    duelShareBtn.disabled = !!(duel && duel.sending);
    duelShareBtn.textContent = t(duel && duel.failed ? 'duelRetryBtn'
      : duel && duel.score !== null ? 'duelReplyBtn' : 'duelSendBtn');
  }

  function toMenu() {
    state = 'start';
    resetGame();
    bestStartEl.textContent = best > 0 ? t('bestLabel', { n: best }) : '';
    refreshDuelUI();
    renderBoosts();
    refreshRewards();
    showOverlay(overlayStart);
  }

  // ---------- server: profile and leaderboard ----------
  function progressSnapshot() {
    const snap = {
      diamonds,
      shield: shieldStock,
      extra: extraContinueStock,
      boosts: { ...boostStock },
      upgrades: { ...upgrades },
      stats: { ...stats },
      daily,
      owned: {},
      current: {},
    };
    Object.entries(LOOKS).forEach(([kind, look]) => {
      snap.owned[kind] = Array.from(look.owned).sort();
      snap.current[kind] = look.current;
    });
    return snap;
  }

  function applyProgress(p) {
    const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
    const obj = (v) => (v && typeof v === 'object' ? v : {});
    diamonds = count(p.diamonds);
    shieldStock = count(p.shield);
    extraContinueStock = count(p.extra);
    Object.keys(boostStock).forEach((k) => { boostStock[k] = count(obj(p.boosts)[k]); });
    UPGRADES.forEach((u) => { upgrades[u.id] = Math.min(u.prices.length, count(obj(p.upgrades)[u.id])); });
    Object.keys(stats).forEach((k) => { stats[k] = Math.max(stats[k], count(obj(p.stats)[k])); });
    const d = obj(p.daily);
    daily = { giftDay: count(d.giftDay), streak: count(d.streak), day: count(d.day), n: freshCounters(), paid: [0, 1, 2].map((i) => !!(d.paid && d.paid[i])), ads: count(d.ads) };
    Object.keys(daily.n).forEach((k) => { daily.n[k] = count(obj(d.n)[k]); });
    saveDaily();
    saveStats();
    saveStocks();
    store.setItem('rushtime_diamonds', String(diamonds));
    Object.entries(LOOKS).forEach(([kind, look]) => {
      const list = obj(p.owned)[kind];
      look.owned = new Set(['classic', ...(Array.isArray(list) ? list : [])]);
      saveOwned(kind);
      const id = obj(p.current)[kind];
      equip(kind, look.owned.has(id) ? id : 'classic');
    });
    updateDiamondUI();
    updateShieldUI();
    renderBoosts();
    renderShop();
  }

  // 'rushtime_synced' is the last state the server confirmed: anything different on
  // this device is a change that still has to be uploaded
  function saveToServer() {
    if (!online) return;
    const progress = progressSnapshot();
    const json = JSON.stringify(progress);
    callServer('sync', { best, progress })
      .then(() => store.setItem('rushtime_synced', json), () => {});
  }

  async function connectServer() {
    if (!tg || !tg.initData || !tg.Serverless || !tg.Serverless.call) return;
    const before = JSON.stringify(progressSnapshot());
    const synced = store.getItem('rushtime_synced');
    let profile;
    try {
      profile = await callServer('sync', {});
    } catch (e) {
      return; // no backend behind this page: stay with link duels
    }
    online = true;
    if (profile.best > best) {
      best = profile.best;
      store.setItem('rushtime_best', String(best));
    }
    const unsaved = (synced !== null && synced !== before) || before !== JSON.stringify(progressSnapshot());
    if (profile.progress && !unsaved) {
      applyProgress(profile.progress);
      store.setItem('rushtime_synced', JSON.stringify(progressSnapshot()));
    } else {
      saveToServer();
    }
    bestStartEl.textContent = best > 0 ? t('bestLabel', { n: best }) : '';
    updateScoreUI();
    checkMissions();
    refreshRewards();
    claimDuels();
  }

  async function showTop() {
    playClick();
    topListEl.textContent = t('topLoading');
    showOverlay(overlayTop);
    try {
      const { rows } = await callServer('leaderboard');
      topListEl.textContent = rows.map((r, i) => `${i + 1}. ${r.name} — ${r.best}${r.me ? ' ←' : ''}`).join('\n');
      if (rows.length < 2) topListEl.textContent += `\n\n${t('topEmpty')}`;
    } catch (e) {
      topListEl.textContent = t('duelOffline');
    }
  }

  // ---------- continue after game over ----------
  // Yandex and YouTube both forbid holding back normal play until an ad is watched, so
  // there the run's one built-in continue is free and an ad only ever adds diamonds.
  // Android app (host.adContinue): no free continue — one rewarded ad buys exactly one
  // continue per run. The shop's "extra continue" works everywhere.
  function freeContinueNow() {
    return host.adContinue ? false : continueAvailable;
  }

  function continueAfterRun() {
    if (!freeContinueNow() && (extraContinueStock <= 0 || run.extras <= 0)) return;
    if (freeContinueNow()) {
      continueAvailable = false;
    } else {
      extraContinueStock--;
      run.extras--;
      saveStocks();
    }
    resumeRunAfterGameOver();
  }

  // shared by the free/stock continue and the rewarded-ad continue
  function resumeRunAfterGameOver() {
    showOverlay(null);
    state = 'playing';
    lastTime = 0;
    missFlash = 0;
    shake = { time: 0, duration: 0, magnitude: 0 };
    hands.forEach((h) => {
      h.syncOutcome = null;
      h.zoneStart = randomZoneStart(h.angle, h.rng);
      h.hasDiamond = rollHasDiamond(h.rng);
      rollHandKinetics(h, level);
      rollHandDirectionOnHit(h, level);
    });
  }

  // ---------- ads ----------
  // host.ads: rewarded(id) -> 'done' | 'skipped' | 'none', interstitial() -> was it shown,
  // canReward() -> is one ready, gap / everyRuns -> how often a break may carry an ad.
  let adBusy = false;
  let lastAdAt = Date.now(); // so the first minutes of a visit are free of ads
  let runsSinceAd = 0;

  function canReward() {
    return !!(ads && ads.rewarded && (!ads.canReward || ads.canReward()));
  }

  async function playAd(show) {
    adBusy = true;
    gameRoot.classList.add('ad-busy'); // nothing under the ad can be pressed
    hold('ad');
    let result = null;
    try { result = await show(); } catch (e) { /* no ad this time */ }
    adBusy = false;
    gameRoot.classList.remove('ad-busy');
    release('ad');
    return result;
  }

  async function watchAd(id) {
    const result = await playAd(() => ads.rewarded(id));
    if (result === 'done') { lastAdAt = Date.now(); runsSinceAd = 0; }
    return result || 'none';
  }

  // an ad between two runs, then on with whatever the player asked for
  async function adBreak(next) {
    if (adBusy) return;
    const due = ads && ads.interstitial && !duel && stats.games > 2
      && runsSinceAd >= (ads.everyRuns || 2) && Date.now() - lastAdAt >= (ads.gap || 0) * 1000;
    if (due && await playAd(() => ads.interstitial())) {
      lastAdAt = Date.now();
      runsSinceAd = 0;
    }
    next();
  }

  const adReward = () => Math.min(AD_REWARD_MAX, Math.max(AD_REWARD_MIN, run.gems + run.levelGems + run.recordGems));

  function refreshAdButton() {
    if (state !== 'gameover') return;
    const show = !duel && (run.adPaid || (canReward() && !run.adUsed));
    adBonusBtn.style.display = show ? '' : 'none';
    adBonusBtn.disabled = adBusy || run.adUsed;
    adBonusLabelEl.textContent = run.adPaid ? t('adBonusClaimed', { n: run.adPaid })
      : host.adContinue ? t('adContinueBtn') : t('adBonusBtn', { n: adReward() });
  }

  async function watchAdAfterRun() {
    if (adBusy || run.adUsed || !canReward()) return;
    const result = await watchAd(host.adContinue ? 'continue' : 'run-diamonds');
    if (result === 'done') {
      run.adUsed = true;
      if (host.adContinue) {
        resumeRunAfterGameOver();
        return;
      }
      run.adPaid = adReward();
      addDiamonds(run.adPaid);
      playDiamond();
      refreshGameOver();
      saveToServer();
      return;
    }
    refreshAdButton();
    if (result === 'none') {
      adBonusLabelEl.textContent = t('adUnavailable');
      setTimeout(refreshAdButton, 2500);
    }
  }

  async function watchDailyAd() {
    if (adBusy || daily.ads >= AD_DAILY_LIMIT || !canReward()) return;
    const result = await watchAd('daily-diamonds');
    if (result === 'done') {
      startNewDay(); // midnight may have passed during the ad
      daily.ads++;
      saveDaily();
      addDiamonds(AD_DAILY_REWARD);
      playDiamond();
      saveToServer();
    } else if (result === 'none') {
      showToast(t('adUnavailable'));
    }
    refreshRewards();
  }

  // ---------- UI wiring ----------
  startBtn.addEventListener('click', acceptOrPlay);
  duelBtn.addEventListener('click', duelOrSolo);
  topBtn.addEventListener('click', showTop);
  topCloseBtn.addEventListener('click', () => { playClick(); showOverlay(overlayStart); });
  duelShareBtn.addEventListener('click', () => { playClick(); shareDuel(); });
  restartBtn.addEventListener('click', () => {
    playClick();
    if (!duel) { adBreak(startGame); return; }
    duel = null;
    incoming = null;
    finishedStandings = null;
    toMenu();
  });
  restartFromPauseBtn.addEventListener('click', () => { playClick(); startGame(); });
  resumeBtn.addEventListener('click', () => { playClick(); resumeGame(); });

  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    playClick();
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
  });

  soundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ensureAudio();
    setMuted(!muted);
    if (!muted) playClick();
  });
  setMuted(muted);
  document.querySelectorAll('.music-slider').forEach((el) => {
    el.addEventListener('input', () => setMusicVolume(Number(el.value)));
  });
  showMusicVolume();
  loadMusic();

  markersToggleStart.addEventListener('change', (e) => setMarkersEnabled(e.target.checked));
  markersTogglePause.addEventListener('change', (e) => setMarkersEnabled(e.target.checked));
  // reflect the stored choice in the toggles without writing it back — only a real
  // tap on the toggle should ever save a preference
  markersToggleStart.checked = markersEnabled;
  markersTogglePause.checked = markersEnabled;

  continueBtn.addEventListener('click', () => { playClick(); continueAfterRun(); });
  adBonusBtn.addEventListener('click', () => { playClick(); watchAdAfterRun(); });
  adDailyBtn.addEventListener('click', () => { playClick(); watchDailyAd(); });

  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => { playClick(); setLanguage(btn.dataset.lang); });
  });

  shopBtnStart.addEventListener('click', () => { playClick(); openShop(overlayStart); });
  shopBtnPause.addEventListener('click', () => { playClick(); openShop(overlayPause); });
  shopCloseBtn.addEventListener('click', () => { playClick(); closeShop(); });

  document.getElementById('shop-btn-over').addEventListener('click', () => { playClick(); openShop(overlayGameOver); });
  document.getElementById('menu-btn-over').addEventListener('click', () => { playClick(); adBreak(toMenu); });
  document.getElementById('rewards-btn').addEventListener('click', () => { playClick(); openRewards(overlayStart); });
  document.getElementById('rewards-btn-over').addEventListener('click', () => { playClick(); openRewards(overlayGameOver); });
  document.getElementById('rewards-close-btn').addEventListener('click', () => {
    playClick();
    refreshGameOver();
    showOverlay(rewardsReturnOverlay);
  });
  giftBtn.addEventListener('click', takeGift);
  taskListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-task]');
    if (btn) takeTask(Number(btn.dataset.task));
  });
  document.querySelectorAll('.boost-row').forEach((row) => row.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-boost]');
    if (!chip) return;
    playClick();
    const id = chip.dataset.boost;
    if (!armed.delete(id)) armed.add(id);
    renderBoosts();
  }));
  lookTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-look]');
    if (!tab) return;
    playClick();
    lookTab = tab.dataset.look;
    pendingBuy = '';
    shopBodyEl.scrollTop = 0;
    renderShop();
  });

  shopTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    playClick();
    shopTab = tab.dataset.tab;
    pendingBuy = '';
    shopBodyEl.scrollTop = 0;
    renderShop();
  });
  shopBodyEl.addEventListener('click', (e) => {
    const card = e.target.closest('[data-id]');
    if (card) { playClick(); tapShopItem(card.dataset.id); }
  });

  // keyboard: Space plays, Esc closes the window on top or pauses
  window.addEventListener('keydown', (e) => {
    if (adBusy || holds.size) return;
    if (e.code === 'Space' && state === 'playing') {
      e.preventDefault();
      if (!e.repeat) handleTap();
    } else if (e.key === 'Escape') {
      const close = [[overlayShop, shopCloseBtn], [overlayRewards, document.getElementById('rewards-close-btn')], [overlayTop, topCloseBtn]]
        .find(([overlay]) => !overlay.classList.contains('hidden'));
      if (close) close[1].click();
      else if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
    }
  });

  if (host.duels === false) duelBtn.style.display = 'none';
  if (host.soundButton === false) soundBtn.style.display = 'none';
  if (host.connect) {
    host.connect({
      pause: () => hold('host'),
      resume: () => release('host'),
      sound: (on) => { soundAllowed = on; setMuted(muted); },
      ads: () => { refreshAdButton(); refreshRewards(); },
    });
  }

  updateDiamondUI();
  updateShieldUI();
  applyLanguage();

  // initial idle clock for the start screen
  resetGame();
  initTelegramSDK();
  checkMissions(); // past results count too
  incoming = decodeDuel(startParam());
  refreshDuelUI();
  withServer(async () => {
    await connectServer();
    await loadIncoming();
    refreshDuelUI();
  });

  // the menu is on screen and works: drop the splash and tell the platform
  const boot = document.getElementById('boot');
  setTimeout(() => {
    if (boot) {
      boot.classList.add('gone');
      setTimeout(() => boot.remove(), 500);
    }
    if (host.ready) host.ready();
  }, host.splashMs || 0);
}

Promise.resolve(window.RUSHTIME_HOST && window.RUSHTIME_HOST.load && window.RUSHTIME_HOST.load())
  .catch(() => {}) // a platform that fails to answer must not stop the game
  .then(startRushTime);
