// Меню, HUD, управление и главный цикл.
(function () {
  "use strict";
  const SR = window.SR;
  const platform = SR.createPlatform(window.SR_PLATFORM);
  // Сначала площадка: от неё зависят язык и сохранения.
  platform.start().then(() => {
    SR.setLanguage(platform.lang);
    boot(platform);
  });
})();

function boot(platform) {
  "use strict";
  const SR = window.SR;
  const t = SR.t;
  const cfg = SR.config;
  const $ = (id) => document.getElementById(id);

  // Ключи те же, что в Unity-версии.
  const KEYS = {
    best: "SpaceRunner.BestDistance",
    sound: "SpaceRunner.SoundEnabled",
    music: "SpaceRunner.MusicEnabled",
    soundVolume: "SpaceRunner.SoundVolume",
    musicVolume: "SpaceRunner.MusicVolume",
    tutorial: "SpaceRunner.TutorialDone",
  };

  const storage = {
    get(key, fallback) {
      const value = platform.store.read(key);
      return value === null ? fallback : Number(value);
    },
    set: platform.store.write,
  };

  if (!window.THREE) {
    $("error").hidden = false;
    return;
  }

  const app = $("app");
  // index.html?all — все препятствия сразу, для проверки.
  const game = SR.createGame({ unlockAll: /[?&]all\b|#all/.test(location.search + location.hash) });
  const view = SR.createRenderer($("scene"));

  let best = storage.get(KEYS.best, 0);
  let wasRecord = false;
  let shownScreen = null;
  let shopOpen = false;

  // Кристаллы, покупки и выбранный облик.
  // index.html?shop — проверка магазина: всё открыто, настоящие кристаллы и покупки не меняются.
  function testStore() {
    const all = Object.keys(SR.catalog).flatMap((kind) => SR.catalog[kind].map((item) => `${kind}:${item.id}`));
    const data = new Map([
      ["SpaceRunner.Crystals", "9999"],
      ["SpaceRunner.Owned", JSON.stringify(all)],
    ]);
    return {
      read: (key) => (data.has(key) ? data.get(key) : null),
      write: (key, value) => data.set(key, String(value)),
    };
  }

  const shop = SR.createShop(/[?&]shop\b|#shop/.test(location.search + location.hash) ? testStore() : platform.store);
  const shopUi = SR.createShopUi(shop, applyStyle, platform.test);
  function applyStyle() {
    view.setStyle(shopUi.look("ball"), shopUi.look("track"), shopUi.look("trail"), shopUi.look("sky"));
    aimShowcase();
  }

  // Витрина: шар крупно катится в окне над карточками.
  function aimShowcase() {
    if (!shopOpen) return view.setShowcase(null);
    const box = $("showcase");
    view.setShowcase(shopUi.kind, (box.offsetTop + box.offsetHeight / 2) / app.clientHeight);
  }
  function closeShop() {
    shopOpen = false;
    shopUi.close();
  }
  applyStyle();

  // Переключатели «звук» (эффекты) и «музыка».
  const audio = { sound: storage.get(KEYS.sound, 1) === 1, music: storage.get(KEYS.music, 1) === 1 };
  // Громкость в процентах, 0–100.
  const DEFAULT_VOLUME = { sound: 100, music: 80 };
  const volumes = {
    sound: storage.get(KEYS.soundVolume, DEFAULT_VOLUME.sound),
    music: storage.get(KEYS.musicVolume, DEFAULT_VOLUME.music),
  };
  // Квадрат: так ползунок меняет громкость на слух равномерно.
  const gain = (channel) => (volumes[channel] / 100) ** 2;
  let previewUntil = 0; // пока двигают ползунок, музыка звучит как в игре, а не приглушённо

  // ---------- реклама ----------
  let adOpen = false; // показ идёт: игра стоит, звука нет
  let held = platform.held; // площадка попросила остановиться
  const silent = () => adOpen || held;
  let bonusTaken = 0; // сколько кристаллов этого забега уже удвоено
  let runs = 0;
  let lastAd = performance.now();

  // Показ и пауза вокруг него. Возвращает, досмотрел ли игрок.
  async function showAd(kind) {
    if (adOpen) return false;
    adOpen = true;
    refreshUi();
    let result = false;
    try {
      result = await platform[kind]();
    } catch (e) {}
    adOpen = false;
    if (result) lastAd = performance.now();
    refreshUi();
    return result;
  }

  // Кнопка «за рекламу»: награда только за полный просмотр.
  function wireReward(id, reward) {
    const button = $(id);
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      button.blur();
      if (adOpen) return;
      if (await showAd("rewarded")) reward();
      else {
        button.classList.add("failed");
        setTimeout(() => button.classList.remove("failed"), 1800);
      }
      shownScreen = null; // перерисовать цифры
      refreshUi();
    });
  }

  platform.onHold = (on) => {
    held = on;
    if (on) game.pause();
    // Площадка сама включает «идёт игра» после паузы, а у нас открыто меню — сообщаем заново.
    else playing = null;
    refreshUi();
  };

  let playing = null;
  function tellGameplay() {
    const now = game.phase === "running" && !silent() && !shopOpen;
    if (now === playing) return;
    playing = now;
    platform.gameplay(now);
  }

  const meters = () => Math.floor(game.distance);

  // ---------- эффекты ----------
  // Несколько копий, чтобы частые нажатия не обрывали друг друга.
  // start — сколько тишины пропустить в начале файла.
  function effect(src, start, volume) {
    const copies = [0, 1, 2].map(() => {
      const sound = new Audio(src);
      sound.preload = "auto";
      return sound;
    });
    let next = 0;
    const play = () => {
      if (!audio.sound || volumes.sound === 0 || silent()) return;
      const sound = copies[next];
      next = (next + 1) % copies.length;
      sound.volume = volume * gain("sound");
      sound.currentTime = start;
      sound.play().catch(() => {});
    };
    play.copies = copies;
    return play;
  }

  game.onRotate = effect("audio/rotate.mp3", 0.06, 1);
  game.onJump = effect("audio/jump.mp3", 0.02, 0.35); // сам файл громкий

  const gemSound = effect("audio/gem.mp3", 0.05, 0.45);
  const crashSound = effect("audio/crash.mp3", 0.04, 0.7);
  SR.crashSound = crashSound;
  SR.gemSound = gemSound;
  game.onGem = () => {
    shop.collect(1);
    view.sparkle();
    gemSound();
  };

  // ---------- музыка ----------
  const music = new Audio("audio/cosmic-orbit.mp3");
  music.loop = true;
  let unlocked = false; // браузер разрешает звук только после нажатия
  let musicBroken = false;
  music.addEventListener("error", () => (musicBroken = true));

  function syncMusic() {
    const wanted = unlocked && audio.music && volumes.music > 0 && !silent() && !document.hidden && !musicBroken;
    // На паузе и после столкновения музыка тише.
    const quiet = (game.phase === "paused" || game.phase === "over") && performance.now() > previewUntil;
    const volume = gain("music") * (quiet ? 0.45 : 1);
    if (Math.abs(music.volume - volume) > 0.001) music.volume = volume;
    if (wanted && music.paused) {
      music.play().catch((error) => {
        if (error.name === "NotAllowedError") unlocked = false;
      });
    } else if (!wanted && !music.paused) {
      music.pause();
    }
  }

  for (const type of ["pointerup", "click", "keydown"]) {
    window.addEventListener(
      type,
      () => {
        unlocked = true;
        syncMusic();
      },
      true
    );
  }

  game.onCrash = () => {
    view.shatter();
    crashSound();
    wasRecord = meters() > best;
    if (wasRecord) {
      best = meters();
      storage.set(KEYS.best, best);
      shop.reach(best);
    }
  };

  let tutorialDone = storage.get(KEYS.tutorial, 0) === 1;
  game.onTutorialDone = () => {
    tutorialDone = true;
    storage.set(KEYS.tutorial, 1);
  };

  // Первый забег начинается с обучения, дальше — сразу игра.
  function play() {
    if (game.phase !== "start") return;
    if (tutorialDone) game.start();
    else game.startTutorial();
  }

  // Полноэкранная реклама: между забегами, не раньше третьего и не чаще раза в две минуты.
  async function restart() {
    const crashed = game.phase === "over";
    if (crashed) runs++;
    if (crashed && platform.ads && runs >= cfg.ads.firstRun && performance.now() - lastAd > cfg.ads.pause * 1000) {
      await showAd("interstitial");
      lastAd = performance.now(); // даже если показа не было, не дёргаем каждый раз
    }
    bonusTaken = 0;
    view.clearShards();
    // Заново из паузы во время обучения — обучение с начала.
    if (game.tutorial) game.startTutorial();
    else game.reset();
    refreshUi();
  }

  const PROMPTS = {
    jump: ["ТАПНИ — ПРЫЖОК", "Низкое препятствие можно перепрыгнуть", "на компьютере: пробел"],
    rotate: ["СВАЙПНИ В СТОРОНУ", "Труба повернётся. Высокую стену не перепрыгнуть", "на компьютере: A или D"],
    done: ["ОТЛИЧНО!", "Поехали", ""],
  };

  function refreshTutorial() {
    const lesson = game.tutorial;
    $("tutorial").hidden = !lesson || game.phase !== "running";
    if (!lesson) return;
    const show = lesson.waiting || lesson.step === "done";
    $("prompt").classList.toggle("visible", show);
    $("gesture").className = lesson.waiting ? lesson.step : "";
    $("skipButton").hidden = lesson.step === "done";
    const [title, text, keys] = PROMPTS[lesson.step];
    setText($("promptTitle"), t(title));
    setText($("promptText"), t(text));
    setText($("promptKeys"), t(keys));
  }

  // ---------- интерфейс ----------
  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function refreshAudioButtons() {
    for (const button of document.querySelectorAll("[data-audio]")) {
      const on = audio[button.dataset.audio];
      button.classList.toggle("off", !on);
      button.setAttribute("aria-pressed", String(on));
    }
    for (const slider of document.querySelectorAll("[data-volume]")) {
      const channel = slider.dataset.volume;
      const shown = audio[channel] ? volumes[channel] : 0;
      slider.value = shown;
      slider.style.setProperty("--fill", shown + "%");
      setText(slider.nextElementSibling, shown + "%");
    }
  }

  function currentScreen() {
    if (shopOpen) return "shop";
    if (game.phase === "start") return "start";
    if (game.phase === "paused") return "pause";
    if (game.phase === "over" && game.overTime >= cfg.over.showDelay) return "over";
    return null;
  }

  function refreshUi() {
    const screen = currentScreen();
    if (screen !== shownScreen) {
      shownScreen = screen;
      for (const name of ["start", "pause", "over", "shop"]) $(name).hidden = name !== screen;

      if (screen === "pause") {
        setText($("pauseDistance"), t("дистанция {n} м", { n: meters() }));
      } else if (screen === "over") {
        setText($("overHeader"), t(wasRecord ? "НОВЫЙ РЕКОРД" : "СТОЛКНОВЕНИЕ"));
        setText($("overDistance"), String(meters()));
        setText($("overBest"), wasRecord ? t("метров") : t("метров  •  рекорд {n}", { n: best }));
        setText($("overGems"), t("+{n}  •  всего {total}", { n: game.collected + bonusTaken, total: shop.balance }));
        const price = SR.continuePrice;
        const enough = shop.balance >= price;
        $("reviveButton").hidden = game.revived;
        $("reviveButton").disabled = !enough;
        setText($("reviveText"), t(enough ? "Продолжить" : "Для продолжения нужно"));
        setText($("revivePrice"), String(price));
        $("adRevive").hidden = !platform.ads || game.revived;
        $("adDouble").hidden = !platform.ads || game.collected <= bonusTaken;
      }
    }

    syncMusic();
    tellGameplay();
    $("hud").hidden = game.phase !== "running";
    $("stats").hidden = !!game.tutorial;
    refreshTutorial();
    setText($("startBest"), best > 0 ? t("РЕКОРД {n}", { n: best }) : "");
    setText($("startGems"), String(shop.balance));
    $("startGemsRow").hidden = shop.balance === 0;
    setText($("hudGems"), String(game.collected));
    setText($("hudDistance"), String(meters()));
    setText($("hudBest"), String(best));
  }

  function wireButton(id, action) {
    $(id).addEventListener("click", (event) => {
      event.stopPropagation();
      event.currentTarget.blur();
      action();
      refreshUi();
    });
  }

  wireButton("pauseButton", () => game.pause());
  wireButton("continueButton", () => game.resume());
  wireButton("pauseRestartButton", restart);
  wireButton("overRestartButton", restart);
  function revive() {
    game.revive();
    view.clearShards();
  }
  wireButton("reviveButton", () => {
    if (!game.revived && shop.spend(SR.continuePrice)) revive();
  });
  wireReward("adRevive", () => {
    if (!game.revived && game.phase === "over") revive();
  });
  wireReward("adDouble", () => {
    shop.add(game.collected - bonusTaken);
    bonusTaken = game.collected;
  });
  setText($("adGemsText"), t("Реклама: +{n}", { n: cfg.ads.shopGems }));
  $("adGems").hidden = !platform.ads;
  wireReward("adGems", () => {
    shop.add(cfg.ads.shopGems);
    shopUi.refresh();
  });
  wireButton("shopBack", closeShop);
  for (const button of document.querySelectorAll("[data-shop]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation(); // иначе нажатие на старте запустило бы игру
      button.blur();
      shopOpen = true;
      refreshUi();
      shopUi.open(); // после показа экрана: нужны размеры карточек
      aimShowcase();
    });
  }
  wireButton("skipButton", () => game.finishTutorial());
  wireButton("howButton", () => game.startTutorial());

  for (const button of document.querySelectorAll("[data-audio]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      button.blur();
      const channel = button.dataset.audio;
      audio[channel] = !audio[channel];
      storage.set(KEYS[channel], audio[channel] ? 1 : 0);
      // Включили, а громкость была на нуле — вернём обычную.
      if (audio[channel] && volumes[channel] === 0) setVolume(channel, DEFAULT_VOLUME[channel]);
      refreshAudioButtons();
      syncMusic();
    });
  }

  function setVolume(channel, value) {
    volumes[channel] = value;
    storage.set(KEYS[channel + "Volume"], value);
  }

  for (const slider of document.querySelectorAll("[data-volume]")) {
    const channel = slider.dataset.volume;
    slider.addEventListener("input", () => {
      setVolume(channel, Number(slider.value));
      // Ползунок и кнопка рядом — одно и то же: ноль выключает, движение включает.
      audio[channel] = volumes[channel] > 0;
      storage.set(KEYS[channel], audio[channel] ? 1 : 0);
      if (channel === "music") previewUntil = performance.now() + 1500;
      refreshAudioButtons();
      syncMusic();
    });
    // Отпустили ползунок звуков — проигрываем пример на выбранной громкости.
    if (channel === "sound") slider.addEventListener("change", gemSound);
    // Нажатие рядом с ползунком не должно запускать игру.
    slider.closest(".mixer").addEventListener("click", (event) => event.stopPropagation());
    slider.addEventListener("pointerup", () => slider.blur());
  }

  // Старт — нажатие в любое место стартового экрана.
  $("start").addEventListener("click", () => {
    play();
    refreshUi();
  });

  // ---------- касания и мышь: свайп = поворот, тап = прыжок ----------
  let press = null;

  function release() {
    if (press) clearTimeout(press.timer);
    press = null;
  }

  app.addEventListener("pointerdown", (event) => {
    if (game.phase !== "running" || !event.isPrimary || event.button !== 0) return;
    if (event.target.closest("button")) return;
    release();
    const current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, used: false };
    // Неподвижное касание — это прыжок: не ждём, пока палец поднимут.
    current.timer = setTimeout(() => {
      if (press === current && !current.used && current.moved < cfg.input.tapSlop) {
        // Если прыжок сейчас не принят, это касание ещё может стать свайпом.
        current.used = game.jump();
      }
    }, cfg.input.tapDelay);
    press = current;
    try {
      app.setPointerCapture(event.pointerId);
    } catch (e) {}
  });

  app.addEventListener("pointermove", (event) => {
    if (!press || press.id !== event.pointerId || press.used) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    press.moved = Math.max(press.moved, Math.hypot(dx, dy));
    if (Math.abs(dx) >= cfg.input.swipeThreshold && Math.abs(dx) > Math.abs(dy)) {
      press.used = true;
      game.rotate(dx > 0 ? -1 : 1);
    }
  });

  app.addEventListener("pointerup", (event) => {
    if (!press || press.id !== event.pointerId) return;
    if (!press.used) game.jump();
    release();
  });

  app.addEventListener("pointercancel", release);
  document.addEventListener("contextmenu", (event) => event.preventDefault());

  // ---------- клавиатура ----------
  // event.code не зависит от раскладки, так что A/D работают и на русской.
  window.addEventListener("keydown", (event) => {
    const code = event.code;
    const confirm = code === "Space" || code === "Enter" || code === "NumpadEnter";
    if (code === "Space") event.preventDefault();
    // Стрелки на ползунке двигают ползунок.
    if (event.target.matches && event.target.matches("[data-volume]") && code.startsWith("Arrow")) return;
    if (event.repeat || silent()) return;

    // Enter на кнопке, выбранной через Tab, оставляем самой кнопке.
    if (code === "Enter" && event.target.closest && event.target.closest("button")) return;

    if (shopOpen) {
      if (code === "Escape") closeShop();
    } else if (game.phase === "start") {
      if (confirm) play();
    } else if (game.phase === "running") {
      if (code === "Space" || code === "ArrowUp" || code === "KeyW") game.jump();
      else if (code === "KeyA" || code === "ArrowLeft") game.rotate(1);
      else if (code === "KeyD" || code === "ArrowRight") game.rotate(-1);
      else if (code === "Escape" || code === "KeyP") game.pause();
    } else if (game.phase === "paused") {
      if (code === "Escape" || code === "KeyP" || confirm) game.resume();
    } else if (game.overTime >= cfg.over.keyRestartDelay && confirm) {
      restart();
    }
    refreshUi();
  });

  // Свернули вкладку или приложение — ставим на паузу.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      game.pause();
      release();
      refreshUi();
    }
  });

  // ---------- размер и цикл ----------
  function resize() {
    const width = app.clientWidth;
    const height = app.clientHeight;
    if (!width || !height) return;
    // --u: один «пиксель» макета меню (кадр 447 по ширине).
    app.style.setProperty("--u", Math.min(width / 447, height / 528) + "px");
    view.resize(width, height);
    aimShowcase();
  }
  window.addEventListener("resize", resize);
  resize();

  const STEP = 1 / 120;
  let last = null;
  let pending = 0;

  function frame(now) {
    const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    pending += dt;
    if (silent()) pending = 0;
    while (pending >= STEP) {
      game.step(STEP);
      pending -= STEP;
    }
    refreshUi();
    view.draw(game, dt);
    requestAnimationFrame(frame);
  }

  refreshAudioButtons();
  refreshUi();
  requestAnimationFrame((now) => {
    frame(now);
    platform.ready(); // первый кадр нарисован, можно играть
  });

  // Для проверки из консоли браузера.
  SR.game = game;
  SR.music = music;
  SR.shop = shop;
  SR.platform = platform;
}
