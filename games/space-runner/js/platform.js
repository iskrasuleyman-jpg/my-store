// Площадка, на которой запущена игра: реклама, сохранения, язык, пауза.
// Какая именно — задаёт window.SR_PLATFORM в index.html (сборка подставляет нужную).
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  // Хранилище браузера; бывает недоступно (приватный режим, iframe) — тогда просто не сохраняем.
  const local = {
    read(key) {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(key, String(value));
      } catch (e) {}
    },
  };

  const base = {
    test: false,
    lang: "ru",
    store: local,
    start: () => Promise.resolve(),
    ready() {}, // игра загружена, можно играть
    gameplay() {}, // true — идёт забег, false — меню, пауза, реклама
    held: false,
    onHold: null, // площадка просит замолчать и остановиться (true) или продолжить (false)
    ads: false,
    // Оба возвращают Promise: rewarded — досмотрел ли игрок, interstitial — был ли показ.
    rewarded: () => Promise.resolve(false),
    interstitial: () => Promise.resolve(false),
  };

  // ---------- проверка без площадки: вместо рекламы заглушка ----------
  function testPlatform() {
    function stub(rewarded) {
      return new Promise((resolve) => {
        const box = document.createElement("div");
        box.className = "test-ad";
        let left = rewarded ? 3 : 2;
        const show = () => (box.textContent = `Здесь будет реклама · ${left}`);
        show();
        document.getElementById("app").append(box);
        const timer = setInterval(() => {
          left--;
          if (left > 0) return show();
          clearInterval(timer);
          box.remove();
          resolve(true);
        }, 1000);
      });
    }
    return Object.assign({}, base, {
      test: true,
      lang: /[?&]lang=en\b/.test(location.search) ? "en" : "ru",
      ads: true,
      rewarded: () => stub(true),
      interstitial: () => stub(false),
    });
  }

  // ---------- Яндекс Игры ----------
  function yandexPlatform() {
    const CLOUD_DELAY = 2000; // частые записи собираем в одну
    const STAMP = "SpaceRunner.SavedAt";
    let ysdk = null;
    let player = null;
    let timer = 0;
    const values = {}; // всё, что игра сохраняла

    // В облако отправляем все ключи игры, а не только изменённые в этот раз.
    const flush = () => {
      clearTimeout(timer);
      timer = 0;
      try {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith("SpaceRunner.")) values[key] = localStorage.getItem(key);
        }
      } catch (e) {}
      if (player) player.setData({ values: values }, true).catch(() => {});
    };

    async function connect() {
      ysdk = await root.YaGames.init();
      platform.lang = ysdk.environment.i18n.lang;
      platform.ads = true;
      const hold = (on) => {
        platform.held = on; // стартовая реклама приходит раньше, чем готова игра
        if (platform.onHold) platform.onHold(on);
      };
      ysdk.on("game_api_pause", () => hold(true));
      ysdk.on("game_api_resume", () => hold(false));
      const user = await ysdk.getPlayer();
      const cloud = (await user.getData()).values || {};
      // Если опоздали и игра уже идёт, поздние данные не подмешиваем.
      if (platform.started) return;
      // Берём то сохранение, которое новее: облако или этот браузер.
      if (Number(cloud[STAMP] || 0) > Number(local.read(STAMP) || 0)) {
        for (const key in cloud) local.write(key, cloud[key]);
      }
      player = user;
    }

    const show = (method, rewarded) =>
      new Promise((resolve) => {
        if (!ysdk) return resolve(false);
        let earned = false;
        ysdk.adv[method]({
          callbacks: {
            onRewarded: () => (earned = true),
            onClose: (wasShown) => resolve(rewarded ? earned : !!wasShown),
            onError: () => resolve(earned),
          },
        });
      });

    const platform = Object.assign({}, base, {
      started: false,
      store: {
        read: local.read,
        write(key, value) {
          const now = String(Date.now());
          local.write(key, value);
          local.write(STAMP, now);
          values[key] = String(value);
          values[STAMP] = now;
          if (player && !timer) timer = setTimeout(flush, CLOUD_DELAY);
        },
      },
      async start() {
        if (root.YaGames) {
          const late = new Promise((resolve) => setTimeout(resolve, 8000));
          // Сеть подвела — играем с сохранением из браузера.
          await Promise.race([connect().catch((error) => console.warn("SDK:", error)), late]);
        }
        platform.started = true;
      },
      ready: () => ysdk && ysdk.features.LoadingAPI && ysdk.features.LoadingAPI.ready(),
      gameplay(on) {
        const api = ysdk && ysdk.features.GameplayAPI;
        if (api) on ? api.start() : api.stop();
      },
      rewarded: () => show("showRewardedVideo", true),
      interstitial: () => show("showFullscreenAdv", false),
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && timer) flush();
    });
    return platform;
  }

  SR.createPlatform = (name) => (name === "yandex" ? yandexPlatform() : name === "web" ? Object.assign({}, base) : testPlatform());
})(window);
