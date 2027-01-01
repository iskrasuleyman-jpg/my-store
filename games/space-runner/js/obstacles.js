// Виды препятствий. Новый вид = новая запись в этом списке: отрисовка и столкновения
// берутся из одних и тех же блоков.
//
//   weight       как часто вид выпадает среди открытых (кольцо — отдельным шансом, ring: true)
//   minDistance  на какой дистанции (в метрах) новинка впервые доезжает до шара
//   color        цвет светящихся контуров
//   boxes        блоки или function(dir, speed) -> блоки; dir = +1 / -1 выбирается случайно
//     face       на сколько граней блок смещён от основной грани препятствия
//     w, h, d    размеры (x — поперёк грани, y — от трубы, z — вдоль)
//     lift       высота низа над поверхностью трубы; x, z — смещения
//     solid      тонкая деталь: целиком светящаяся, без чёрного тела
//     ghost      полупрозрачный след; deco — не участвует в столкновениях
//     off        блок выключен (не виден и не бьёт)
//     sy         растяжение по высоте (для растущих блоков); color — свой цвет блока
//   update       (необязательно) function(obstacle, dt, game) — для движущихся препятствий
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});
  const SIDE = SR.config.track.side;

  const YELLOW = 0xffc814;
  const CYAN = 0x22e0ff;
  const PINK = 0xff3fd0;
  const GREEN = 0x4dff6a;
  const WHITE = 0xf4f8ff;
  const ORANGE = 0xff7a2a;
  const RED = 0xff3048;
  const VIOLET = 0xa970ff;

  // Новинка каждые STEP метров.
  const STEP = 75;

  const clamp = (t) => Math.max(0, Math.min(1, t));
  const smooth = (t) => t * t * (3 - 2 * t);

  // Сколько секунд прошло с начала превращения (-1 — ещё не началось).
  // Начинается за `at` секунд до шара, но на большой скорости — не раньше, чем препятствие в кадре.
  function since(o, dt, game, at) {
    if (o.since === undefined) {
      if (o.z / game.speed > Math.min(at, SR.config.spawn.viewZ / game.speed)) return -1;
      o.since = 0;
    } else {
      o.since += dt;
    }
    return o.since;
  }

  // Красная метка на грани: сюда сейчас что-то прилетит.
  const warning = () => ({ w: 1.3, h: 0.05, d: 1.3, solid: true, deco: true, color: RED });

  // Высокая стена: прыжком не взять.
  const tall = (face, z) => ({ face: face || 0, w: 1.3, h: 2.4, d: 0.6, z: z || 0 });

  // Бегунок прыгает на соседнюю грань: начинает за HOP_AT секунд до шара.
  const HOP_AT = 0.85;
  const HOP_TIME = 0.25;

  // Лазер горит LASER_ON секунд из LASER_PERIOD.
  const LASER_ON = 0.8;
  const LASER_PERIOD = 1.4;

  SR.obstacleTypes = [
    {
      id: "barrier", // низкий барьер: прыгнуть или повернуть
      weight: 3,
      minDistance: 0,
      color: CYAN,
      boxes: [{ w: 1.3, h: 0.5, d: 0.6 }],
    },
    {
      id: "wall", // высокая стена: только повернуть
      weight: 3,
      minDistance: 0,
      color: YELLOW,
      boxes: [tall()],
    },
    {
      id: "ring", // кольцо вокруг трубы: только прыгнуть
      ring: true,
      weight: 1,
      minDistance: 1 * STEP,
      color: CYAN,
      // Планка шире трубы на две своих высоты, чтобы углы кольца были закрыты.
      boxes: [0, 1, 2, 3].map((face) => ({ face: face, w: SIDE + 1.0, h: 0.5, d: 0.5 })),
    },
    {
      id: "corner", // стены на двух соседних гранях: повернуть в правильную сторону
      weight: 2,
      minDistance: 2 * STEP,
      color: YELLOW,
      boxes: (dir) => [tall(0), tall(dir)],
    },
    {
      id: "gate", // стены на двух противоположных гранях: быть сверху или снизу
      weight: 1.5,
      minDistance: 3 * STEP,
      color: YELLOW,
      boxes: [tall(0), tall(2)],
    },
    {
      id: "bar", // планка сверху: не прыгать
      weight: 1.5,
      minDistance: 4 * STEP,
      color: PINK,
      boxes: [
        { w: 1.5, h: 0.6, d: 0.4, lift: 1.3 },
        { w: 0.08, h: 1.3, d: 0.08, x: -0.62, solid: true },
        { w: 0.08, h: 1.3, d: 0.08, x: 0.62, solid: true },
      ],
    },
    {
      id: "runner", // бегунок: перескакивает на соседнюю грань
      weight: 1.5,
      minDistance: 5 * STEP,
      color: GREEN,
      boxes: (dir) => [
        { w: 0.8, h: 1.0, d: 0.6 },
        // чёрточки позади по ходу прыжка
        { w: 0.08, h: 0.7, d: 0.08, lift: 0.25, x: dir * 0.7, solid: true, deco: true },
        { w: 0.08, h: 0.4, d: 0.08, lift: 0.4, x: dir * 0.98, solid: true, deco: true },
      ],
      update: (o, dt, game) => {
        if (o.hopped) return;
        const time = since(o, dt, game, HOP_AT);
        if (time < 0) return;
        if (o.hopDir === undefined) {
          // Если шар на соседней грани — прыгает к нему.
          const toBall = (game.dangerousFace() - o.face + 4) % 4;
          o.hopDir = toBall === 1 ? 1 : toBall === 3 ? -1 : o.dir;
        }
        const t = clamp(time / HOP_TIME);
        o.turn = o.hopDir * 90 * smooth(t);
        if (t >= 1) {
          o.face = (o.face + o.hopDir + 4) % 4;
          o.turn = 0;
          o.hopped = true;
          for (const b of o.boxes) if (b.deco) b.off = true;
        }
      },
    },
    {
      id: "spiral", // три стены лесенкой по граням
      weight: 1.2,
      minDistance: 7 * STEP,
      color: YELLOW,
      // Расстояние между стенами — около 0,45 с полёта с запасом на разгон.
      boxes: (dir, speed) => {
        const gap = (speed + 3) * 0.45;
        return [tall(0, 0), tall(dir, gap), tall(2 * dir, 2 * gap)];
      },
    },
    {
      id: "laser", // мигающий луч: переждать, перепрыгнуть или повернуть
      weight: 1.5,
      minDistance: 9 * STEP,
      color: WHITE,
      boxes: [
        { w: 0.22, h: 0.75, d: 0.22, x: -0.75 },
        { w: 0.22, h: 0.75, d: 0.22, x: 0.75 },
        { w: 1.3, h: 0.1, d: 0.1, lift: 0.35, solid: true, beam: true },
        { w: 1.3, h: 0.04, d: 0.04, lift: 0.38, solid: true, ghost: true, deco: true },
      ],
      update: (o, dt) => {
        o.time = (o.time === undefined ? o.phase * LASER_PERIOD : o.time) + dt;
        const on = o.time % LASER_PERIOD < LASER_ON;
        for (const b of o.boxes) if (b.beam) b.off = !on;
      },
    },
    {
      id: "grow", // растущая стена: низкий барьер вырастает в стену
      weight: 1.5,
      minDistance: 6 * STEP,
      color: CYAN,
      boxes: () => [{ w: 1.3, h: 0.5, d: 0.6 }, Object.assign(tall(), { color: YELLOW, off: true })],
      update: (o, dt, game) => {
        const time = since(o, dt, game, 0.85);
        if (time < 0) return;
        o.boxes[0].off = true;
        o.boxes[1].off = false;
        o.boxes[1].sy = 0.21 + 0.79 * smooth(clamp(time / 0.2));
      },
    },
    {
      id: "hatch", // люк: по красной метке из трубы выстреливает стена
      weight: 1.5,
      minDistance: 8 * STEP,
      color: ORANGE,
      boxes: () => [Object.assign(tall(), { off: true }), warning()],
      update: (o, dt, game) => {
        const time = since(o, dt, game, 0.8);
        if (time < 0) {
          o.boxes[1].off = Math.floor((o.z / game.speed) * 8) % 2 === 0; // метка мигает
          return;
        }
        o.boxes[0].off = false;
        o.boxes[0].sy = Math.max(0.03, clamp(time / 0.15));
        o.boxes[1].off = true;
      },
    },
    {
      id: "drum", // барабан: свободна одна грань из четырёх, и она перед шаром меняется
      weight: 1.2,
      minDistance: 10 * STEP,
      color: YELLOW,
      boxes: [tall(1), tall(2), tall(3)],
      update: (o, dt, game) => {
        const time = since(o, dt, game, 0.9);
        if (time < 0) return;
        if (o.turnDir === undefined) {
          // Свободная грань не уезжает напротив шара: туда два поворота подряд не успеть.
          const gap = (o.face + o.dir + 4) % 4;
          o.turnDir = (gap - game.dangerousFace() + 4) % 4 === 2 ? -o.dir : o.dir;
        }
        o.turn = o.turnDir * 90 * smooth(clamp(time / 0.18));
      },
    },
    {
      id: "teleport", // телепорт: мерцает и оказывается на другой грани
      weight: 1.5,
      minDistance: 11 * STEP,
      color: VIOLET,
      boxes: [{ w: 1.0, h: 1.0, d: 0.8 }],
      update: (o, dt, game) => {
        if (o.jumped) return;
        const time = since(o, dt, game, 1.0);
        if (time < 0) return;
        o.boxes[0].off = Math.floor(time * 24) % 2 === 0;
        if (time < 0.22) return;
        const ball = game.dangerousFace();
        o.face = o.face === ball ? (ball + o.dir + 4) % 4 : ball;
        o.boxes[0].off = false;
        o.jumped = true;
      },
    },
    {
      id: "double", // двойной бегунок: убегает с грани и тут же возвращается
      weight: 1.5,
      minDistance: 12 * STEP,
      color: GREEN,
      boxes: [{ w: 0.8, h: 1.0, d: 0.6 }],
      update: (o, dt, game) => {
        const time = since(o, dt, game, 1.2);
        if (time < 0) return;
        if (o.pause === undefined) {
          // Чем быстрее игра, тем короче отлучка: вернуться надо заранее.
          o.pause = Math.max(0.15, Math.min(0.4, o.z / game.speed - 0.6));
        }
        const away = smooth(clamp(time / 0.15));
        const back = smooth(clamp((time - o.pause) / 0.15));
        o.turn = o.dir * 90 * (away - back);
      },
    },
    {
      id: "meteor", // метеор: на метку сверху падает глыба
      weight: 1.5,
      minDistance: 13 * STEP,
      color: ORANGE,
      boxes: () => [{ w: 1.2, h: 1.9, d: 0.7, lift: 8, off: true }, warning()],
      update: (o, dt, game) => {
        const time = since(o, dt, game, 1.0);
        if (time < 0) return;
        const t = clamp(time / 0.35);
        o.boxes[0].off = false;
        o.boxes[0].lift = 8 * (1 - t * t);
        o.boxes[1].off = t >= 1;
      },
    },
  ];
})(typeof window !== "undefined" ? window : globalThis);
