// Облик товаров: живые материалы шара, рисунки трассы, частицы следа и темы космоса.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  // ---------- шары с шейдером ----------
  // p — точка на шаре (катится вместе с ним), n — нормаль к камере, t — время.
  const COMMON = `
    varying vec3 vP; varying vec3 vN; uniform float t;
    float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }
    // x — расстояние до границы клетки, yzw — случайное число клетки.
    vec4 cells(vec3 x) {
      vec3 b = floor(x); vec3 f = fract(x); float d1 = 8.0; float d2 = 8.0; vec3 id = vec3(0.0);
      for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k)); vec3 c = b + g;
        vec3 o = vec3(hash(c), hash(c + 11.3), hash(c + 27.1));
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; id = o; } else if (d < d2) d2 = d;
      }
      return vec4(d2 - d1, id);
    }
    vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
  `;

  const BALLS = {
    lava: `vec4 c = cells(p * 2.6 + 0.15 * vec3(noise(p * 5.0)));
      float crack = smoothstep(0.20, 0.0, c.x);
      float pulse = 0.75 + 0.25 * sin(t * 2.0 + c.y * 6.0);
      col = vec3(0.10, 0.045, 0.04) * (0.4 + lit) * (0.6 + 0.8 * noise(p * 9.0));
      col += mix(vec3(0.85, 0.12, 0.0), vec3(1.0, 0.72, 0.18), crack * crack) * crack * pulse;`,
    ice: `vec4 c = cells(p * 2.2);
      float crack = smoothstep(0.07, 0.0, c.x);
      col = mix(vec3(0.05, 0.22, 0.46), vec3(0.30, 0.60, 0.80), lit * 0.75 + 0.2 * fbm(p * 4.0));
      col += crack * vec3(0.35, 0.42, 0.45) + rim * vec3(0.15, 0.4, 0.6) + spec * 0.7;`,
    grid: `vec3 g = abs(fract(p * 3.2 + 0.5) - 0.5);
      vec3 w = 1.0 - abs(p);
      vec3 l = smoothstep(0.09, 0.02, g) * smoothstep(0.05, 0.3, w);
      float line = max(l.x, max(l.y, l.z));
      vec3 neon = mix(vec3(0.1, 0.95, 1.0), vec3(1.0, 0.15, 0.85), 0.5 + 0.5 * sin(p.y * 2.5 + p.x * 2.0 + t));
      col = vec3(0.015, 0.015, 0.05) + neon * (line + rim * 0.55);`,
    disco: `float lat = asin(clamp(p.x, -1.0, 1.0)) / 3.1416 + 0.5;
      float row = floor(lat * 11.0);
      float count = max(4.0, floor(22.0 * sin((row + 0.5) / 11.0 * 3.1416)));
      float lon = (atan(p.z, p.y) / 6.2832 + 0.5) * count;
      vec2 f = abs(vec2(fract(lat * 11.0), fract(lon)) - 0.5);
      float tile = smoothstep(0.48, 0.40, max(f.x, f.y));
      float id = hash(vec3(row, floor(lon), 3.0));
      float flash = pow(0.5 + 0.5 * sin(t * 2.5 + id * 60.0), 10.0);
      vec3 tint = mix(vec3(0.75, 0.78, 0.9), hue(id + t * 0.08), 0.55);
      col = tile * (tint * (0.15 + 0.55 * lit * (0.5 + id)) + flash * mix(vec3(1.0), tint, 0.4)) + 0.03;`,
    plasma: `vec3 q = p * 1.8 + vec3(0.0, t * 0.25, 0.0);
      float w = fbm(q + 2.0 * fbm(q + t * 0.2));
      float bolt = pow(1.0 - abs(w * 2.0 - 1.0), 9.0);
      col = mix(vec3(0.10, 0.01, 0.28), vec3(0.62, 0.06, 0.62), smoothstep(0.3, 0.7, w)) * (0.6 + 0.5 * lit);
      col += bolt * vec3(0.75, 0.55, 1.0) + rim * vec3(0.55, 0.25, 1.0);`,
    galaxy: `float r = length(p.yz); float a = atan(p.z, p.y);
      float arm = 0.5 + 0.5 * cos(2.0 * a + 7.0 * r - t * 0.4);
      float dust = fbm(p * 3.5);
      col = vec3(0.02, 0.015, 0.09) + mix(vec3(0.95, 0.35, 0.75), vec3(0.15, 0.35, 0.95), smoothstep(0.1, 0.9, r)) * arm * arm * dust * 1.3;
      col += vec3(1.0, 0.85, 0.65) * exp(-r * r * 14.0) * 0.8;
      vec4 s = cells(p * 7.0);
      float star = step(0.72, s.y) * smoothstep(0.30, 0.75, s.x) * (0.6 + 0.4 * sin(t * 3.0 + s.z * 40.0));
      col += star * 1.3 + rim * vec3(0.25, 0.35, 0.8);`,
    gold: `vec3 rf = reflect(vec3(0.0, 0.0, -1.0), n);
      float band = smoothstep(-0.15, 0.1, rf.y) * 0.55 + smoothstep(0.35, 0.95, rf.y) * 0.45;
      float line = smoothstep(0.03, 0.0, abs(abs(p.x) - 0.42)) + smoothstep(0.03, 0.0, abs(abs(p.x) - 0.52));
      float stud = smoothstep(0.16, 0.10, length(vec2(p.x * 2.4, fract(atan(p.z, p.y) * 1.2732) - 0.5)));
      col = mix(vec3(0.34, 0.15, 0.02), vec3(1.0, 0.76, 0.24), band) * (1.0 - 0.55 * line) + stud * vec3(0.20, 0.15, 0.05);
      col += spec * vec3(0.8, 0.75, 0.55);`,
    diamond: `vec4 c = cells(p * 1.9);
      vec3 facet = normalize(n + (c.yzw - 0.5) * 1.5);
      float shine = pow(max(0.0, dot(facet, normalize(vec3(-0.3, 0.7, 0.65)))), 6.0);
      float deep = 0.5 + 0.5 * dot(facet, vec3(0.5, 0.4, 0.75));
      col = mix(vec3(0.03, 0.25, 0.42), vec3(0.20, 0.72, 0.78), deep * deep) * 0.75;
      col += shine * 0.6 + 0.20 * hue(dot(facet, vec3(0.7)) + t * 0.05) * deep;
      col += smoothstep(0.05, 0.0, c.x) * vec3(0.12, 0.22, 0.22) + rim * vec3(0.1, 0.35, 0.38);`,
    hole: `float edge = 1.0 - n.z;
      float photon = smoothstep(0.55, 0.85, edge);
      float swirl = fbm(vec3(atan(n.y, n.x) * 1.5, edge * 4.0, t * 0.6));
      col = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.86, 0.6), photon * swirl * 1.4) * photon * (0.5 + swirl);`,
  };

  SR.hasBallShader = (kind) => !!BALLS[kind];
  // time — общий { value } с секундами.
  SR.ballShader = function (kind, time) {
    return new root.THREE.ShaderMaterial({
      uniforms: { t: time },
      vertexShader: `varying vec3 vP; varying vec3 vN;
        void main() { vP = normalize(position); vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${COMMON}
        void main() {
          vec3 p = normalize(vP); vec3 n = normalize(vN); vec3 light = normalize(vec3(-0.25, 0.8, 0.55));
          float lit = 0.5 + 0.5 * dot(n, light);
          float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
          float spec = pow(max(0.0, dot(reflect(-light, n), vec3(0.0, 0.0, 1.0))), 40.0);
          vec3 col = vec3(0.0);
          ${BALLS[kind]}
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
  };

  // Диск вокруг чёрной дыры.
  SR.accretionDisc = function (radius, time) {
    const THREE = root.THREE;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 1.2, radius * 1.95, 64, 1),
      new THREE.ShaderMaterial({
        uniforms: { t: time, inner: { value: radius * 1.2 }, outer: { value: radius * 1.95 } },
        vertexShader: `varying vec3 vP; varying vec3 vN;
          void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `${COMMON}
          uniform float inner; uniform float outer;
          void main() {
            float r = (length(vP.xy) - inner) / (outer - inner);
            float a = atan(vP.y, vP.x) - t * (2.4 - r);
            float gas = 0.45 + 0.9 * noise(vec3(cos(a) * 2.5, sin(a) * 2.5, r * 7.0));
            vec3 c = mix(vec3(1.0, 0.82, 0.55), vec3(0.95, 0.22, 0.04), r);
            float k = smoothstep(0.0, 0.12, r) * smoothstep(1.0, 0.4, r) * gas;
            gl_FragColor = vec4(c * k, k * 0.8);
          }`,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
      })
    );
    mesh.rotation.set(-Math.PI / 2 + 0.25, 0.3, 0);
    return mesh;
  };

  // ---------- рисунки трассы ----------
  // 128 × 512 точек = грань 1.4 × 5.6; рисунок повторяется вдоль трассы.
  // Возвращает { map, glow }: glow светится сам.
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  const W = 128;
  const H = 512;
  function layer(fill) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext("2d");
    g.fillStyle = fill;
    g.fillRect(0, 0, W, H);
    return g;
  }
  // Трещины между «плитами» (диаграмма Вороного), без шва вдоль трассы.
  // paint(расстояние до трещины, 0..1 случайное число плиты) -> [r, g, b].
  function plates(size, seed, targets) {
    const random = seeded(seed);
    const cols = Math.ceil(W / size);
    const rows = Math.round(H / size);
    const points = [];
    for (let i = 0; i < (cols + 2) * rows; i++) points.push([random(), random(), random()]);
    const at = (cx, cy) => points[(cx + 1) * rows + ((cy + rows) % rows)];
    const images = targets.map(({ g }) => g.createImageData(W, H));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const bx = Math.floor(x / size);
        const by = Math.floor(y / size);
        let d1 = 1e9;
        let d2 = 1e9;
        let id = 0;
        for (let cx = Math.max(-1, bx - 1); cx <= Math.min(cols, bx + 1); cx++) {
          for (let cy = by - 1; cy <= by + 1; cy++) {
            const p = at(cx, cy);
            const d = Math.hypot((cx + p[0]) * size - x, (cy + p[1]) * size - y);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              id = p[2];
            } else if (d < d2) d2 = d;
          }
        }
        targets.forEach(({ paint }, i) => {
          const c = paint(d2 - d1, id);
          images[i].data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
        });
      }
    }
    targets.forEach(({ g }, i) => g.putImageData(images[i], 0, 0));
  }

  const TRACKS = {
    road() {
      const map = layer("#24262d");
      const glow = layer("#000");
      const random = seeded(11);
      for (let i = 0; i < 900; i++) {
        map.fillStyle = random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.25)";
        map.fillRect(random() * W, random() * H, 2, 2);
      }
      for (const g of [map, glow]) {
        g.fillStyle = g === map ? "#e8b92a" : "#5c4608";
        for (let y = 20; y < H; y += 128) g.fillRect(W / 2 - 5, y, 10, 72);
        g.fillStyle = g === map ? "#c9ccd6" : "#33343a";
        g.fillRect(12, 0, 5, H);
        g.fillRect(W - 17, 0, 5, H);
      }
      return { map: map, glow: glow };
    },
    grid() {
      const map = layer("#06061a");
      const glow = layer("#000");
      for (const [width, alpha] of [[7, 0.25], [2.5, 1]]) {
        glow.lineWidth = width;
        for (let y = 0; y <= H; y += 64) {
          glow.strokeStyle = `rgba(255,40,190,${alpha})`;
          glow.beginPath();
          glow.moveTo(0, y);
          glow.lineTo(W, y);
          glow.stroke();
        }
        for (const x of [32, 64, 96]) {
          glow.strokeStyle = `rgba(30,200,255,${alpha})`;
          glow.beginPath();
          glow.moveTo(x, 0);
          glow.lineTo(x, H);
          glow.stroke();
        }
      }
      return { map: map, glow: glow };
    },
    ice() {
      const map = layer("#2f6f9c");
      const glow = layer("#04121c");
      plates(64, 5, [
        {
          g: map,
          paint(d, id) {
            const k = Math.max(0, 1 - d / 3) * 0.8 + Math.max(0, 1 - d / 16) * 0.18;
            return [28 + 26 * id + 190 * k, 92 + 36 * id + 150 * k, 140 + 40 * id + 110 * k];
          },
        },
      ]);
      return { map: map, glow: glow };
    },
    lava() {
      const map = layer("#1c0f0c");
      const glow = layer("#000");
      plates(H / 12, 23, [
        { g: map, paint: (d, id) => [22 + 26 * id, 13 + 14 * id, 12 + 11 * id] },
        {
          g: glow,
          paint(d) {
            const k = Math.max(0, 1 - d / 5);
            const halo = Math.max(0, 1 - d / 15) ** 2;
            return [255 * Math.min(1, k * 1.6 + halo * 0.5), 190 * k * k + 40 * k + 18 * halo, 50 * k ** 4];
          },
        },
      ]);
      return { map: map, glow: glow };
    },
    rainbow() {
      const map = layer("#000");
      const glow = layer("#000");
      for (let y = 0; y < H; y += 2) {
        map.fillStyle = `hsl(${(y / H) * 360}, 85%, 32%)`;
        map.fillRect(0, y, W, 2);
        glow.fillStyle = `hsl(${(y / H) * 360}, 90%, 9%)`;
        glow.fillRect(0, y, W, 2);
      }
      for (let y = 0; y < H; y += 128) {
        map.fillStyle = "rgba(0,0,0,0.5)";
        map.fillRect(0, y, W, 3);
        map.fillStyle = "rgba(255,255,255,0.35)";
        map.fillRect(0, y + 3, W, 2);
      }
      return { map: map, glow: glow };
    },
    circuit() {
      const map = layer("#06251d");
      const glow = layer("#000");
      const random = seeded(31);
      for (let i = 0; i < 10; i++) {
        let x = 8 + Math.floor(random() * 14) * 8;
        let y = Math.floor(random() * 64) * 8;
        const color = random() < 0.75 ? "#1fe08a" : "#ffd23a";
        const points = [[x, y]];
        for (let k = 0; k < 3; k++) {
          y += 24 + Math.floor(random() * 5) * 8;
          points.push([x, y]);
          const turn = random() < 0.5 ? -16 : 16;
          if (x + turn > 6 && x + turn < W - 6) {
            x += turn;
            y += 16;
            points.push([x, y]);
          }
        }
        for (const shift of [-H, 0]) {
          glow.strokeStyle = glow.fillStyle = color;
          glow.lineWidth = 2.5;
          glow.beginPath();
          points.forEach(([px, py], k) => (k ? glow.lineTo(px, py + shift) : glow.moveTo(px, py + shift)));
          glow.stroke();
          for (const [px, py] of [points[0], points[points.length - 1]]) {
            glow.beginPath();
            glow.arc(px, py + shift, 5, 0, 7);
            glow.fill();
          }
        }
      }
      return { map: map, glow: glow };
    },
  };

  SR.trackLook = function (pattern, anisotropy) {
    const texture = (g) => {
      const t = new root.THREE.CanvasTexture(g.canvas);
      t.wrapT = root.THREE.RepeatWrapping;
      t.anisotropy = Math.min(8, anisotropy);
      return t;
    };
    const { map, glow } = TRACKS[pattern]();
    return { map: texture(map), glow: texture(glow) };
  };

  // ---------- частицы следа ----------
  SR.puffSprite = function (shape) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const g = canvas.getContext("2d");
    g.fillStyle = g.strokeStyle = "#fff";
    g.translate(32, 32);
    if (shape === "star") {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 11 : 28;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.fill();
    } else if (shape === "heart") {
      g.beginPath();
      g.moveTo(0, 26);
      g.bezierCurveTo(-42, -4, -22, -34, 0, -13);
      g.bezierCurveTo(22, -34, 42, -4, 0, 26);
      g.fill();
    } else if (shape === "bubble") {
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, 26, 0, 7);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.arc(0, 0, 16, 3.5, 4.5);
      g.stroke();
    } else if (shape === "pixel") {
      g.fillRect(-22, -22, 44, 44);
    }
    return new root.THREE.CanvasTexture(canvas);
  };
})(window);
