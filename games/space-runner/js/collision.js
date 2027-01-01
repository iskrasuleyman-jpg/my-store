// Редкое событие на фоне: две планеты сближаются, сталкиваются и разлетаются на обломки.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  const FIRST = [12, 20]; // секунд до первого столкновения
  const PAUSE = [55, 90]; // секунд между столкновениями
  const LIFE = 11; // сколько живут обломки
  const ROCKS = 26;

  const between = (a, b) => a + Math.random() * (b - a);
  const clamp01 = (x) => Math.max(0, Math.min(1, x));

  // tools — createMesh(pixels), paint(mesh, тип, облик) и planetLook() из sky.js.
  SR.createCollision = function (tools, drift, trackAcross) {
    const calm = !!root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const planets = [0, 1].map(() => ({ mesh: tools.createMesh(256) }));
    const rockSources = [0, 1, 2, 3].map(() => tools.createMesh(96));
    const cloud = tools.createMesh(384);
    const wave = tools.createMesh(256);
    const flash = tools.createMesh(128);
    const rocks = [];
    for (let i = 0; i < ROCKS; i++) {
      // Обломки делят четыре картинки: по две на каждую планету.
      const mesh = i < 4 ? rockSources[i] : tools.createMesh(0, rockSources[i % 4]);
      rocks.push({ mesh: mesh });
    }
    planets.forEach((p) => (p.mesh.renderOrder = -8.7));
    cloud.renderOrder = -8.68;
    rocks.forEach((r) => (r.mesh.renderOrder = -8.66));
    wave.renderOrder = -8.64;
    flash.renderOrder = -8.62;

    const state = { phase: "wait", left: between(FIRST[0], FIRST[1]), time: 0, x: 0, y: 0 };
    let halfWidth = 8;
    let halfHeight = 8;

    function show(mesh, visible) {
      mesh.visible = visible;
    }
    function hideAll() {
      for (const { mesh } of planets) show(mesh, false);
      for (const { mesh } of rocks) show(mesh, false);
      for (const mesh of [cloud, wave, flash]) show(mesh, false);
    }
    hideAll();
    tools.paint(wave, "wave", { seed: 5 });
    tools.paint(flash, "flash", {});

    // Яркость добавочных слоёв (их цвет складывается с фоном).
    const glow = (mesh, k) => mesh.material.color.setScalar(k);

    // Место удара: в кадре, в стороне от трассы и от счётчиков слева вверху.
    function choosePoint(clearance) {
      let best = -1;
      for (let i = 0; i < 40; i++) {
        const x = between(-0.6, 0.7) * halfWidth;
        const y = between(-0.72, 0.78) * halfHeight;
        if (x < 0.1 * halfWidth && y > 0.4 * halfHeight) continue;
        const away = Math.abs(y * drift.x - x * drift.y - trackAcross);
        if (away > best) {
          best = away;
          state.x = x;
          state.y = y;
        }
        if (away > clearance) break;
      }
    }

    function begin() {
      const [a, b] = planets;
      a.radius = between(0.8, 1.2);
      b.radius = between(0.5, 0.8);
      choosePoint(1.2 + a.radius * 1.8);
      const inward = state.y * drift.x - state.x * drift.y > trackAcross ? -1 : 1;
      // Большая плывёт по течению и догоняет, маленькая приходит сбоку.
      const speeds = [
        [between(1.0, 1.25), -0.15 * inward],
        [between(0.3, 0.5), between(0.6, 0.8) * inward],
      ];
      planets.forEach((p, i) => {
        const [along, across] = speeds[i];
        p.vx = drift.x * along - drift.y * across;
        p.vy = drift.y * along + drift.x * across;
      });
      const nx = a.vx - b.vx;
      const ny = a.vy - b.vy;
      const length = Math.hypot(nx, ny);
      // В момент удара шары касаются в точке (x, y).
      a.x = state.x - (nx / length) * a.radius;
      a.y = state.y - (ny / length) * a.radius;
      b.x = state.x + (nx / length) * b.radius;
      b.y = state.y + (ny / length) * b.radius;
      state.vx = (a.vx * 2 + b.vx) / 3;
      state.vy = (a.vy * 2 + b.vy) / 3;
      state.size = a.radius + b.radius;

      planets.forEach((p, i) => {
        const look = tools.planetLook();
        p.mesh.scale.setScalar(p.radius * look.extent);
        tools.paint(p.mesh, "planet", look);
        for (const k of [0, 2]) {
          tools.paint(rockSources[i + k], "rock", { seed: between(1, 60), colorA: look.colorA, colorB: look.colorB });
        }
      });
      tools.paint(cloud, "nebula", {
        seed: between(1, 60),
        tilt: between(0, 6.28),
        colorA: [0.5, 0.1, 0.05],
        colorB: [0.85, 0.42, 0.14],
      });

      // Отматываем время назад, пока обе планеты не окажутся за краем кадра.
      let t = 1;
      const outside = (p) =>
        Math.abs(p.x - p.vx * t) > halfWidth + p.radius * 1.4 || Math.abs(p.y - p.vy * t) > halfHeight + p.radius * 1.4;
      while (t < 90 && !planets.every(outside)) t += 0.5;
      state.left = t;
      state.phase = "approach";
      for (const { mesh } of planets) show(mesh, true);
    }

    function impact() {
      state.phase = "blast";
      state.time = 0;
      rocks.forEach((rock, i) => {
        const angle = Math.random() * Math.PI * 2;
        const speed = state.size * between(0.12, 0.62);
        rock.vx = Math.cos(angle) * speed;
        rock.vy = Math.sin(angle) * speed;
        rock.x = Math.cos(angle) * state.size * 0.25;
        rock.y = Math.sin(angle) * state.size * 0.25;
        rock.size = state.size * (i < 5 ? between(0.16, 0.26) : between(0.04, 0.11));
        rock.spin = between(-0.5, 0.5);
        show(rock.mesh, true);
      });
      for (const mesh of [cloud, wave, flash]) show(mesh, true);
    }

    function blast(dt) {
      const t = (state.time += dt);
      if (t > LIFE) {
        hideAll();
        state.phase = "wait";
        state.left = between(PAUSE[0], PAUSE[1]);
        return;
      }
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      const size = state.size;
      if (t > 0.12) for (const { mesh } of planets) show(mesh, false); // исчезают под вспышкой

      const peak = calm ? 0.4 : 0.8;
      glow(flash, peak * (t < 0.12 ? t / 0.12 : Math.exp(-(t - 0.12) * 1.7)));
      flash.scale.setScalar(size * (2.2 + 0.5 * t));
      glow(wave, 0.55 * clamp01(t / 0.1) * (1 - clamp01(t / 2.8)) ** 1.5);
      wave.scale.setScalar(size * (0.7 + 3.6 * (1 - Math.exp(-t * 0.9))));
      glow(cloud, 1.5 * clamp01(t / 0.3) * (1 - t / LIFE) ** 1.6);
      cloud.scale.setScalar(size * (1.1 + 2.2 * (1 - Math.exp(-t * 0.45))));
      for (const mesh of [flash, wave, cloud]) mesh.position.set(state.x, state.y, -190);

      const spread = (1 - Math.exp(-t * 0.35)) / 0.35; // разлёт постепенно замедляется
      for (const rock of rocks) {
        rock.mesh.position.set(state.x + rock.x + rock.vx * spread, state.y + rock.y + rock.vy * spread, -190);
        rock.mesh.rotation.z = rock.spin * t;
        rock.mesh.scale.setScalar(Math.max(0.001, rock.size * (1 - clamp01((t - 4) / (LIFE - 4)))));
      }
    }

    return {
      state: state,
      resize(width, height) {
        halfWidth = width;
        halfHeight = height;
      },
      update(dt) {
        if (state.phase === "blast") return blast(dt);
        state.left -= dt;
        if (state.phase === "wait") {
          if (state.left <= 0) begin();
          return;
        }
        for (const p of planets) p.mesh.position.set(p.x - p.vx * state.left, p.y - p.vy * state.left, -190);
        if (state.left <= 0) impact();
      },
    };
  };
})(window);
