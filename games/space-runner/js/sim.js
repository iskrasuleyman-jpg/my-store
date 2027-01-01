// Игровая логика без графики и DOM (поэтому её можно проверять в Node).
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  const DEG = Math.PI / 180;

  SR.createGame = function (options) {
    const cfg = SR.config;
    const random = (options && options.random) || Math.random;

    const game = {
      phase: "start", // start | running | paused | over
      elapsed: 0,
      speed: cfg.speed.base,
      distance: 0,
      travel: 0, // весь пройденный путь, включая обучение: по нему движется рисунок трассы
      overTime: 0,
      angle: 0, // поворот трубы в градусах
      quarter: 0,
      rotating: null,
      jumpTime: -1,
      jumpQueued: false,
      unlockAll: !!(options && options.unlockAll),
      bounceTime: -1,
      ballY: cfg.ball.groundY,
      spawnTimer: 0,
      obstacles: [],
      introduced: new Set(), // новинки, уже показанные в этом забеге
      nextId: 1,
      onCrash: null,
      onRotate: null,
      onJump: null,
      onGem: null,
      gems: [],
      collected: 0, // кристаллов за этот забег
      gemsPlaced: false,
      crashedInto: null,
      revived: false, // продолжение после аварии — одно за забег
      tutorial: null, // { step: "jump" | "rotate" | "done", waiting, acted, time }
      onTutorialDone: null,
    };

    game.reset = function () {
      game.phase = "running";
      game.elapsed = 0;
      game.speed = cfg.speed.base;
      game.distance = 0;
      game.overTime = 0;
      game.angle = 0;
      game.quarter = 0;
      game.rotating = null;
      game.jumpTime = -1;
      game.jumpQueued = false;
      game.bounceTime = -1;
      game.ballY = cfg.ball.groundY;
      game.spawnTimer = 0;
      game.obstacles = [];
      game.introduced = new Set();
      game.crashedInto = null;
      game.revived = false;
      game.tutorial = null;
      game.gems = [];
      game.collected = 0;
      game.gemsPlaced = false;
    };

    // Продолжить после аварии: скорость и дистанция остаются, трасса впереди пустая.
    game.revive = function () {
      if (game.phase !== "over" || game.revived) return false;
      game.revived = true;
      game.phase = "running";
      game.overTime = 0;
      game.obstacles = [];
      game.gems = [];
      game.crashedInto = null;
      game.spawnTimer = 0;
      game.gemsPlaced = false;
      game.angle = (game.quarter * 90) % 360;
      game.rotating = null;
      game.jumpTime = -1;
      game.jumpQueued = false;
      game.bounceTime = -1;
      game.ballY = cfg.ball.groundY;
      return true;
    };

    game.start = function () {
      if (game.phase === "start") game.reset();
    };
    game.pause = function () {
      if (game.phase === "running") game.phase = "paused";
    };
    game.resume = function () {
      if (game.phase === "paused") game.phase = "running";
    };

    // Обучение: два шага на настоящей трассе, проиграть в нём нельзя.
    game.startTutorial = function () {
      game.reset();
      tutorialStep("jump");
    };

    function tutorialStep(step) {
      game.tutorial = { step: step, waiting: false, acted: false, time: 0 };
      if (step === "done") return;
      const id = step === "jump" ? "barrier" : "wall";
      const type = SR.obstacleTypes.find((t) => t.id === id);
      game.addObstacle(type, game.dangerousFace(), cfg.tutorial.spawnZ, 1);
    }

    game.finishTutorial = function () {
      if (!game.tutorial) return;
      game.tutorial = null;
      game.elapsed = 0;
      game.distance = 0;
      game.spawnTimer = 0;
      game.gemsPlaced = false;
      // Чтобы после обучения не пришлось долго ждать первое препятствие.
      const type = SR.obstacleTypes.find((t) => t.id === "barrier");
      game.obstacles = game.obstacles.filter((o) => o.z < 0);
      game.addObstacle(type, game.dangerousFace(), cfg.tutorial.firstZ, 1);
      if (game.onTutorialDone) game.onTutorialDone();
    };

    // В обучении принимается только тот жест, о котором сейчас просят.
    function allowed(action) {
      const t = game.tutorial;
      if (!t) return true;
      if (!t.waiting || t.step !== action) return false;
      t.waiting = false;
      t.acted = true;
      return true;
    }

    game.jump = function () {
      if (game.phase !== "running" || !allowed("jump")) return false;
      if (game.jumpTime >= 0) {
        if (cfg.jump.duration - game.jumpTime <= cfg.jump.buffer) game.jumpQueued = true;
        return false;
      }
      game.bounceTime = -1;
      game.jumpTime = 0;
      if (game.onJump) game.onJump();
      return true;
    };

    // dir: +1 — клавиша A / свайп влево, -1 — клавиша D / свайп вправо.
    game.rotate = function (dir) {
      if (game.phase !== "running" || game.rotating || !dir || !allowed("rotate")) return false;
      game.quarter = (game.quarter + dir + 4) % 4;
      game.rotating = { from: game.angle, to: game.angle + dir * 90, time: 0 };
      if (game.jumpTime < 0) game.bounceTime = 0;
      if (game.onRotate) game.onRotate();
      return true;
    };

    // Грань трубы, которая сейчас (после поворота) смотрит вверх, на шар.
    game.dangerousFace = function () {
      return (4 - game.quarter) % 4;
    };

    // Дистанция, на которой то, что появляется сейчас, доедет до шара.
    const arrival = () => game.distance + cfg.spawn.z;

    function pickType(ring) {
      const list = SR.obstacleTypes.filter(
        (t) => !!t.ring === ring && (game.unlockAll || arrival() >= t.minDistance)
      );
      if (!list.length) return null;
      let r = random() * list.reduce((sum, t) => sum + t.weight, 0);
      for (const t of list) {
        r -= t.weight;
        if (r < 0) return t;
      }
      return list[list.length - 1];
    }

    game.addObstacle = function (type, face, z, dir) {
      dir = dir || (random() < 0.5 ? 1 : -1);
      const boxes = typeof type.boxes === "function" ? type.boxes(dir, game.speed) : type.boxes;
      const obstacle = {
        id: game.nextId++,
        type: type,
        face: face,
        dir: dir,
        phase: random(),
        turn: 0,
        z: z,
        boxes: boxes.map((b) => Object.assign({ face: 0, x: 0, z: 0, lift: 0 }, b)),
      };
      obstacle.length = Math.max(...obstacle.boxes.map((b) => b.z));
      game.obstacles.push(obstacle);
      return obstacle;
    };

    // Цепочка ставится посередине между двумя препятствиями и никогда с ними не пересекается.
    function spawnGems() {
      const g = cfg.gems;
      if (random() >= g.chance) return;
      let face = game.dangerousFace();
      if (random() >= g.dangerousFaceBias) face = (face + (random() < 0.5 ? 1 : 3)) % 4;
      const lift = random() < g.highChance ? g.highLift : 0;
      for (let i = 0; i < g.count; i++) {
        game.gems.push({ id: game.nextId++, face: face, lift: lift, z: cfg.spawn.z + i * g.spacing });
      }
    }

    // Двигаем кристаллы и собираем те, которых коснулся шар.
    function updateGems(dt) {
      const axis = cfg.track.side / 2 + cfg.ball.radius;
      const reach = cfg.ball.radius + cfg.gems.radius;
      game.gems = game.gems.filter((gem) => {
        gem.z -= game.speed * dt;
        const a = (game.angle + gem.face * 90) * DEG;
        const dx = (axis + gem.lift) * -Math.sin(a);
        const dy = (axis + gem.lift) * Math.cos(a) - game.ballY;
        if (dx * dx + dy * dy + gem.z * gem.z < reach * reach) {
          game.collected++;
          if (game.onGem) game.onGem(gem);
          return false;
        }
        return gem.z >= cfg.spawn.despawnZ;
      });
    }

    function spawn() {
      // Только что открывшийся вид выходит первым и прямо на грань с шаром.
      const fresh =
        !game.unlockAll &&
        SR.obstacleTypes.find(
          (t) => t.minDistance > 0 && arrival() >= t.minDistance && !game.introduced.has(t.id)
        );
      if (fresh) game.introduced.add(fresh.id);

      let type = fresh || (random() < cfg.spawn.ringChance ? pickType(true) : null);
      let face = fresh ? game.dangerousFace() : 0;
      if (!type) {
        const dangerous = game.dangerousFace();
        face = dangerous;
        if (random() >= cfg.spawn.dangerousFaceBias) {
          face = (dangerous + 1 + Math.floor(random() * 3)) % 4;
        }
        type = pickType(false);
      }
      const obstacle = game.addObstacle(type, face, cfg.spawn.z);
      // Длинное препятствие отодвигает следующее на свою длину.
      game.spawnTimer -= obstacle.length / game.speed;
    }

    // Шар (точка 0, ballY, 0) против блоков препятствия, повёрнутых вместе с трубой.
    game.hits = function (obstacle) {
      const half = cfg.track.side / 2;
      const r = cfg.ball.radius;
      for (const b of obstacle.boxes) {
        if (b.deco || b.off) continue;
        const a = (game.angle + (obstacle.face + b.face) * 90 + obstacle.turn) * DEG;
        const px = game.ballY * Math.sin(a);
        const py = game.ballY * Math.cos(a);
        const dx = Math.max(0, Math.abs(px - b.x) - b.w / 2);
        const h = b.h * (b.sy || 1);
        const dy = Math.max(0, Math.abs(py - (half + b.lift + h / 2)) - h / 2);
        const dz = Math.max(0, Math.abs(obstacle.z + b.z) - b.d / 2);
        // Небольшой допуск: касание гранью не считается ударом.
        if (dx * dx + dy * dy + dz * dz < (r - 0.01) * (r - 0.01)) return true;
      }
      return false;
    };

    function updateBall(dt) {
      let offset = 0;
      if (game.jumpTime >= 0) {
        game.jumpTime += dt;
        const t = Math.min(1, game.jumpTime / cfg.jump.duration);
        offset = (1 - Math.pow(Math.abs(2 * t - 1), cfg.jump.shape)) * cfg.jump.height;
        if (t >= 1) {
          game.jumpTime = game.jumpQueued ? 0 : -1;
          if (game.jumpQueued && game.onJump) game.onJump();
          game.jumpQueued = false;
          offset = 0;
        }
      } else if (game.bounceTime >= 0) {
        game.bounceTime += dt;
        const t = Math.min(1, game.bounceTime / cfg.bounce.duration);
        offset = Math.sin(t * Math.PI) * cfg.bounce.height;
        if (t >= 1) {
          game.bounceTime = -1;
          offset = 0;
        }
      }
      game.ballY = cfg.ball.groundY + offset;
    }

    function updateRotation(dt) {
      const rot = game.rotating;
      if (!rot) return;
      rot.time += dt;
      const t = Math.min(1, rot.time / cfg.rotation.duration);
      game.angle = rot.from + (rot.to - rot.from) * t * t * (3 - 2 * t);
      if (t >= 1) {
        game.angle = ((rot.to % 360) + 360) % 360;
        game.rotating = null;
      }
    }

    function stepTutorial(dt) {
      const t = game.tutorial;
      if (t.waiting) return; // мир замер и ждёт игрока
      game.travel += game.speed * dt;
      updateRotation(dt);
      updateBall(dt);
      for (const obstacle of game.obstacles) obstacle.z -= game.speed * dt;
      game.obstacles = game.obstacles.filter((o) => o.z >= cfg.spawn.despawnZ);

      if (t.step === "done") {
        t.time += dt;
        if (t.time >= cfg.tutorial.doneTime) game.finishTutorial();
        return;
      }
      const target = game.obstacles[game.obstacles.length - 1];
      if (!t.acted && target.z <= cfg.tutorial.waitZ[t.step]) t.waiting = true;
      else if (t.acted && target.z <= cfg.tutorial.passedZ) {
        tutorialStep(t.step === "jump" ? "rotate" : "done");
      }
    }

    game.step = function (dt) {
      if (game.phase === "over") {
        game.overTime += dt;
        return;
      }
      if (game.phase !== "running") return;
      if (game.tutorial) {
        stepTutorial(dt);
        return;
      }

      game.elapsed += dt;
      const steps = Math.floor(game.elapsed / cfg.speed.interval);
      game.speed = Math.min(cfg.speed.max, cfg.speed.base + steps * cfg.speed.step);
      game.distance += game.speed * dt;
      game.travel += game.speed * dt;

      updateRotation(dt);
      updateBall(dt);

      game.spawnTimer += dt;
      if (!game.gemsPlaced && game.spawnTimer >= cfg.spawn.interval / 2) {
        game.gemsPlaced = true;
        spawnGems();
      }
      if (game.spawnTimer >= cfg.spawn.interval) {
        game.spawnTimer -= cfg.spawn.interval;
        game.gemsPlaced = false;
        spawn();
      }
      updateGems(dt);

      for (const obstacle of game.obstacles) {
        obstacle.z -= game.speed * dt;
        if (obstacle.type.update) obstacle.type.update(obstacle, dt, game);
      }
      game.obstacles = game.obstacles.filter((o) => o.z + o.length >= cfg.spawn.despawnZ);

      const hit = game.obstacles.find((o) => game.hits(o));
      if (hit) {
        game.phase = "over";
        game.overTime = 0;
        game.crashedInto = hit;
        if (game.onCrash) game.onCrash();
      }
    };

    return game;
  };
})(typeof window !== "undefined" ? window : globalThis);
