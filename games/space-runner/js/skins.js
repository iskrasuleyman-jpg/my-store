// Узоры шара: одна картинка и для 3D-текстуры, и для превью в магазине.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  // Повторяемый «случайный» набор, чтобы узор не менялся между запусками.
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  // Развёртка сферы 2:1.
  SR.skinTexture = function (skin) {
    const canvas = document.createElement("canvas");
    const w = (canvas.width = 256);
    const h = (canvas.height = 128);
    const g = canvas.getContext("2d");
    const [first, ...rest] = skin.colors;
    const random = seeded(7);

    g.fillStyle = first;
    g.fillRect(0, 0, w, h);

    const blob = (x, y, rx, ry, color) => {
      g.fillStyle = color;
      // Рисуем и со сдвигом на ширину, чтобы на шве не было разрыва.
      for (const shift of [-w, 0, w]) {
        g.beginPath();
        g.ellipse(x + shift, y, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }
    };

    if (skin.kind === "slices") {
      const part = w / skin.colors.length;
      skin.colors.forEach((color, i) => {
        g.fillStyle = color;
        g.fillRect(i * part, 0, part + 1, h);
      });
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, 14);
      g.fillRect(0, h - 14, w, 14);
    } else if (skin.kind === "stripes") {
      g.fillStyle = rest[0];
      for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 14, h);
    } else if (skin.kind === "planet") {
      for (let i = 0; i < 16; i++) {
        blob(random() * w, 20 + random() * (h - 40), 10 + random() * 24, 6 + random() * 14, rest[i % 2]);
      }
      g.fillStyle = rest[2];
      g.fillRect(0, 0, w, 10);
      g.fillRect(0, h - 10, w, 10);
    } else if (skin.kind === "lava") {
      for (let i = 0; i < 22; i++) {
        let x = random() * w;
        let y = random() * h;
        g.lineWidth = 2 + random() * 3;
        g.strokeStyle = rest[i % 3 === 0 ? 1 : 0];
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += random() * 36 - 18;
          y += random() * 30 - 15;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    } else if (skin.kind === "basket") {
      // Швы: экватор, два меридиана и две дуги.
      g.strokeStyle = rest[0];
      g.lineWidth = 5;
      for (let i = 0; i < 600; i++) {
        g.fillStyle = "rgba(90,30,5,0.25)";
        g.fillRect(random() * w, random() * h, 2, 2);
      }
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      for (const x of [0, 64, 128, 192, 256]) {
        g.moveTo(x, 0);
        g.lineTo(x, h);
      }
      g.stroke();
      for (const x of [32, 160]) {
        g.beginPath();
        g.ellipse(x + 32, h / 2, 46, 40, 0, 0, Math.PI * 2);
        g.stroke();
      }
    } else if (skin.kind === "melon") {
      for (let i = 0; i < 8; i++) {
        for (const [color, width] of [[rest[1], 13], [rest[0], 9]]) {
          g.strokeStyle = color;
          g.lineWidth = width;
          g.beginPath();
          for (let y = -4; y <= h + 4; y += 8) g.lineTo(i * 32 + 16 + Math.sin(y * 0.35 + i * 2) * 5, y);
          g.stroke();
        }
      }
    } else if (skin.kind === "eye") {
      for (let i = 0; i < 26; i++) {
        let x = random() * w;
        let y = random() < 0.5 ? random() * 30 : h - random() * 30;
        g.strokeStyle = "rgba(200,40,40,0.55)";
        g.lineWidth = 1 + random();
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) g.lineTo((x += random() * 14 - 7), (y += y < h / 2 ? 7 : -7));
        g.stroke();
      }
      // Два зрачка напротив: при качении всегда виден хотя бы один.
      for (const x of [64, 192]) {
        blob(x, h / 2, 31, 31, rest[1]);
        blob(x, h / 2, 28, 28, rest[0]);
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          g.strokeStyle = i % 2 ? "rgba(255,255,255,0.35)" : "rgba(0,40,70,0.4)";
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * 14, h / 2 + Math.sin(a) * 14);
          g.lineTo(x + Math.cos(a) * 27, h / 2 + Math.sin(a) * 27);
          g.stroke();
        }
        blob(x, h / 2, 14, 14, "#05070c");
        blob(x + 8, h / 2 - 9, 5, 5, "#ffffff");
      }
    } else if (skin.kind === "gold") {
      g.fillStyle = rest[0];
      for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 10, 0, 8, h);
      for (let i = 0; i < 30; i++) blob(random() * w, random() * h, 2.5, 2.5, "#ffffff");
    }
    return canvas;
  };
})(window);
