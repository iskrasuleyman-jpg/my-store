// Shared by the store builds; build.js puts it in front of the platform's own file.
const kit = (() => {
  let game = null;
  let paused = false;
  return {
    // pause events may arrive before the game is up
    connect(callbacks) { game = callbacks; if (paused) game.pause(); },
    pause() { paused = true; if (game) game.pause(); },
    resume() { paused = false; if (game) game.resume(); },
    sound(on) { if (game) game.sound(on); },
    adsChanged() { if (game) game.ads(); },

    pickLang(tag) {
      const code = String(tag || '').toLowerCase().split(/[-_]/)[0];
      if (code === 'uz') return 'uz';
      return ['ru', 'be', 'kk', 'uk'].includes(code) ? 'ru' : 'en';
    },

    // gives up after ms; the promise itself may still settle later, unheard
    within(ms, promise) {
      return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
    },

    // looks like localStorage to the game; write(data) gets the whole save, at most
    // once per `delay` ms. write = null keeps this visit's progress in memory only.
    cloudStore(data, write, delay) {
      let timer = null;
      const flush = () => {
        clearTimeout(timer);
        timer = null;
        if (write) Promise.resolve(write(data)).catch(() => {});
      };
      return {
        getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
        setItem(key, value) {
          if (data[key] === String(value)) return;
          data[key] = String(value);
          if (!timer) timer = setTimeout(flush, delay);
        },
        flush() { if (timer) flush(); },
      };
    },

    parseSave(raw) {
      try {
        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return data && typeof data === 'object' && !Array.isArray(data) ? { ...data } : {};
      } catch (e) {
        return {};
      }
    },
  };
})();

// Android app (Capacitor + AdMob). Unit ids and the testing switch: ads-config.js.
(() => {
  const cfg = window.RUSHTIME_ADMOB;
  const cap = window.Capacitor;
  const plugin = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.AdMob;
  const host = window.RUSHTIME_HOST = { duels: false, adContinue: true, splashMs: 1300 };
  if (!cfg || !plugin) return;

  const KINDS = {
    rewarded: {
      id: cfg.testing ? cfg.testRewardedId : cfg.rewardedId,
      load: 'prepareRewardVideoAd', show: 'showRewardVideoAd',
      closed: 'onRewardedVideoAdDismissed', failed: 'onRewardedVideoAdFailedToShow',
    },
    interstitial: {
      id: cfg.testing ? cfg.testInterstitialId : cfg.interstitialId,
      load: 'prepareInterstitial', show: 'showInterstitial',
      closed: 'interstitialAdDismissed', failed: 'interstitialAdFailedToShow',
    },
  };
  const ready = {}; // kind -> promise of "an ad is loaded"

  function preload(kind) {
    const k = KINDS[kind];
    ready[kind] = k.id ? plugin[k.load]({ adId: k.id, isTesting: cfg.testing }).then(() => true, () => false) : Promise.resolve(false);
    return ready[kind];
  }

  function show(kind) {
    const k = KINDS[kind];
    return new Promise((resolve) => {
      let rewarded = false;
      let handles = [];
      let over = false;
      const end = (result) => {
        if (over) return;
        over = true;
        handles.forEach((h) => { try { h.remove(); } catch (e) { /* ignore */ } });
        preload(kind); // line up the next ad right away
        resolve(result);
      };
      const on = (event, fn) => Promise.resolve(plugin.addListener(event, fn));
      Promise.all([
        on('onRewardedVideoAdReward', () => { rewarded = true; }),
        on(k.closed, () => end(rewarded ? 'done' : 'skipped')),
        on(k.failed, () => end('none')),
      ])
        .then((hs) => { handles = hs; return ready[kind]; })
        .then((ok) => {
          if (!ok) throw new Error('ad not loaded');
          return plugin[k.show]();
        })
        .catch(() => end('none'));
    });
  }

  host.ads = {
    gap: 120,
    everyRuns: 3,
    rewarded: () => show('rewarded'),
    // a break never waits for an ad to load
    interstitial: async () => {
      const ok = await Promise.race([ready.interstitial, new Promise((r) => setTimeout(r, 300, false))]);
      return ok ? (await show('interstitial')) !== 'none' : (preloadIfFailed(), false);
    },
  };

  // retry a failed load, but leave one that is still in progress alone
  async function preloadIfFailed() {
    if ((await ready.interstitial) === false) preload('interstitial');
  }

  ready.rewarded = ready.interstitial = Promise.resolve(false);
  const started = plugin.initialize({ initializeForTesting: cfg.testing })
    // consent form (EEA/UK) is best-effort: if it can't be shown, ads still load
    .then(() => plugin.requestConsentInfo())
    .then((info) => (info && info.isConsentFormAvailable && info.status === 'REQUIRED' ? plugin.showConsentForm() : null))
    .catch(() => {});
  ready.rewarded = started.then(() => preload('rewarded'));
  ready.interstitial = started.then(() => preload('interstitial'));
})();
