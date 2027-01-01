// Экран магазина: примерка на живой витрине, карточки, покупка.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  SR.createShopUi = function (shop, onChange, testing) {
    const t = SR.t;
    const $ = (id) => document.getElementById(id);
    let kind = "ball";

    // Картинки сняты в самой игре: img/<раздел>.webp, по 4 в ряд, в порядке каталога.
    const COLUMNS = 4;
    function preview(item) {
      const index = SR.catalog[kind].indexOf(item);
      const rows = Math.ceil(SR.catalog[kind].length / COLUMNS);
      const picture = document.createElement("div");
      picture.className = "card-picture";
      picture.style.backgroundImage = `url("img/${kind}.webp")`;
      picture.style.backgroundSize = `${COLUMNS * 100}% ${rows * 100}%`;
      const y = rows > 1 ? (Math.floor(index / COLUMNS) / (rows - 1)) * 100 : 0;
      picture.style.backgroundPosition = `${((index % COLUMNS) / (COLUMNS - 1)) * 100}% ${y}%`;
      return picture;
    }

    // Вещь, которую примеряют: надета на витрине, но ещё не куплена.
    let trying = {};
    const look = (section) => trying[section] || shop.selected(section);

    function choose(item) {
      if (shop.owns(kind, item.id)) {
        shop.select(kind, item.id);
        delete trying[kind];
      } else {
        trying[kind] = item;
      }
      render();
      onChange();
    }

    function gem(count) {
      const icon = '<svg><use href="#i-gem"/></svg>';
      return `${icon}<span>${count}</span>`;
    }

    // Большая кнопка: что можно сделать с вещью на витрине.
    function renderAction(item) {
      const button = $("shopAction");
      const owned = shop.owns(kind, item.id);
      const missing = item.price - shop.balance;
      button.disabled = owned || !!item.goal || missing > 0;
      button.style.setProperty("--done", "0%");
      if (owned) {
        button.textContent = t("НАДЕТО");
      } else if (item.goal) {
        const { stat, value } = item.goal;
        const now = shop.progress(item.goal);
        button.textContent = t(stat === "best" ? "Пробегите {n} м · лучший {now}" : "Соберите кристаллы: {now} из {n}", { n: value, now: now });
        button.style.setProperty("--done", (now / value) * 100 + "%");
      } else if (missing > 0) {
        button.innerHTML = `<span>${t("Не хватает")}</span>${gem(missing)}`;
        button.style.setProperty("--done", (shop.balance / item.price) * 100 + "%");
      } else {
        button.innerHTML = `<span>${t("КУПИТЬ")}</span>${gem(item.price)}`;
      }
    }

    function render() {
      const shown = look(kind);
      const rarity = SR.rarities[shown.rarity];
      $("shopGems").textContent = String(shop.balance);
      $("shopName").textContent = t(shown.name);
      $("shopRarity").textContent = t(rarity.name);
      $("shopRarity").style.color = rarity.color;
      $("tryAll").textContent = shop.tryAll ? "Тест: вернуть как было" : "Тест: открыть всё";
      renderAction(shown);
      for (const tab of document.querySelectorAll("[data-tab]")) {
        tab.classList.toggle("active", tab.dataset.tab === kind);
      }
      $("shopList").replaceChildren(
        ...SR.catalog[kind].map((item) => {
          const card = document.createElement("button");
          const owned = shop.owns(kind, item.id);
          card.className = "card";
          card.dataset.id = item.id;
          card.setAttribute("aria-label", t(item.name));
          card.style.setProperty("--rarity", SR.rarities[item.rarity].color);
          card.classList.toggle("shown", item === shown);

          const state = document.createElement("span");
          state.className = "card-state";
          if (shop.selected(kind) === item) state.textContent = t("Надето");
          else if (owned) state.textContent = t("Есть");
          else if (item.goal) state.textContent = `${Math.floor((shop.progress(item.goal) / item.goal.value) * 100)}%`;
          else state.innerHTML = gem(item.price);

          card.append(preview(item), state);
          card.addEventListener("click", () => {
            card.blur();
            choose(item);
          });
          return card;
        })
      );
    }

    // Прокручиваем к вещи, которая сейчас на витрине.
    function open() {
      render();
      const list = $("shopList");
      const card = list.querySelector(".shown");
      list.scrollTop = card.offsetTop - list.offsetTop - (list.offsetHeight - card.offsetHeight) / 2;
    }

    $("shopAction").addEventListener("click", () => {
      $("shopAction").blur();
      if (!shop.buy(kind, look(kind).id)) return;
      delete trying[kind];
      render();
      onChange();
    });

    for (const tab of document.querySelectorAll("[data-tab]")) {
      tab.addEventListener("click", () => {
        tab.blur();
        kind = tab.dataset.tab;
        open();
        onChange();
      });
    }

    $("tryAll").hidden = !testing;
    $("tryAll").addEventListener("click", () => {
      $("tryAll").blur();
      shop.tryAll = !shop.tryAll;
      trying = {};
      render();
      onChange();
    });

    return {
      look: look,
      get kind() {
        return kind;
      },
      open: open,
      refresh: render,
      // Некупленное снимается при выходе из магазина.
      close() {
        trying = {};
        onChange();
      },
    };
  };
})(window);
