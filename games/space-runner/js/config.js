// Все настройки игры. Числа перенесены из Unity-версии (01_Unity).
// Координаты здесь и в sim.js — как в Unity: x вправо, y вверх, z вперёд.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  SR.config = {
    track: { side: 1.4, color: 0xbf0808 },
    ball: { radius: 0.5, groundY: 1.2 },
    // Выше и дольше, чем в Unity; shape > 2 — шар дольше «висит» наверху.
    // buffer: тап перед самым приземлением не теряется.
    jump: { height: 1.7, duration: 0.8, shape: 2.6, buffer: 0.2 },
    bounce: { height: 0.18, duration: 0.16 },
    rotation: { duration: 0.25 },
    speed: { base: 6, step: 1.5, interval: 6, max: 18 },
    spawn: {
      interval: 1.5,
      z: 40,
      despawnZ: -14,
      dangerousFaceBias: 0.45,
      ringChance: 0.15,
      // Препятствия меняются не дальше этого расстояния от шара, чтобы это было видно.
      viewZ: 13,
    },
    // CSS-пиксели. Палец не сдвинулся на tapSlop за tapDelay мс — прыжок, не дожидаясь отпускания.
    input: { swipeThreshold: 30, tapSlop: 10, tapDelay: 90 },
    // Кристаллы: цепочки между препятствиями.
    gems: {
      chance: 0.65, // появится ли цепочка в очередном промежутке
      count: 3,
      spacing: 1.3,
      radius: 0.35,
      dangerousFaceBias: 0.4, // доля цепочек на грани с шаром
      highChance: 0.3, // доля «высоких», за которыми нужно прыгнуть
      highLift: 1.3,
      color: 0x5dffe0,
    },
    // Обучение: препятствие подъезжает с расстояния spawnZ и замирает в waitZ до жеста.
    tutorial: { spawnZ: 10, waitZ: { jump: 2.2, rotate: 2.8 }, passedZ: -3, doneTime: 1.4, firstZ: 20 },
    // Реклама: первый полноэкранный показ — после firstRun забегов, пауза между показами в секундах.
    ads: { firstRun: 3, pause: 120, shopGems: 20 },
    over: { showDelay: 0.7, keyRestartDelay: 0.8 },
    camera: {
      position: [9.86, 11.51, -3.69],
      euler: [28.64, 313.61, 357.52],
      halfHeight: 8,
      // Пропорция кадра (ширина / высота), под которую настроен ракурс.
      // На более узких экранах ширина кадра сохраняется, сверху и снизу добавляется космос.
      aspect: 447 / 528,
    },
    background: 0x030309,
  };
})(typeof window !== "undefined" ? window : globalThis);
