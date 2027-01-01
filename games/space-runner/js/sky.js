// Далёкий космос: туманности, галактики и планеты. Каждый объект плывёт со скоростью
// по своей дальности, уходит за край кадра и возвращается с другой стороны уже новым.
// Рисунок считается один раз при появлении, дальше это просто картинка.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  const NOISE = `
    float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 6; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
      return v;
    }
    vec2 turn(vec2 p, float a) { float c = cos(a); float s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
    uniform float seed; uniform float extent; uniform float tilt; uniform float ring; uniform float kind; uniform float haze;
    uniform vec3 colorA; uniform vec3 colorB;
  `;

  // Цвет везде умножен на непрозрачность; при alpha = 0 он просто добавляется к фону.
  const SHADERS = {
    back: `void main() {
      vec3 c = mix(colorB, colorA, vUv.y); // colorA — верх, colorB — низ
      gl_FragColor = vec4(c + (hash(vUv * 917.0) - 0.5) / 160.0, 1.0);
    }`,

    // Облако-островок: рваные края, тёмные прожилки, внутри россыпь мелких звёзд.
    nebula: `void main() {
      vec2 p = vUv * 2.0 - 1.0;
      vec2 q = p * 2.3 + seed;
      vec2 warp = vec2(fbm(q), fbm(q + 7.3));
      float body = fbm(q + warp * 2.2);
      float shape = length(turn(p, tilt) * vec2(1.0, 1.5)) + (warp.x - 0.5) * 0.9;
      float edge = smoothstep(1.0, 0.65, length(p));
      float mask = smoothstep(0.95, 0.05, shape) * edge;
      float gas = mask * smoothstep(0.28, 0.80, body);
      float veins = smoothstep(0.02, 0.16, abs(fbm(q * 1.7 + warp * 1.5 + 3.0) - 0.5));
      float core = pow(mask, 3.0) * smoothstep(0.45, 0.85, body);
      vec3 c = mix(colorA, colorB, smoothstep(0.32, 0.66, warp.y)) * gas * 1.25 * mix(0.45, 1.0, veins);
      c += mix(colorB, vec3(1.0, 0.85, 0.8), 0.45) * core * 0.35;
      vec2 cell = turn(vUv, 0.5) * 60.0;
      vec2 id = floor(cell);
      float pick = hash(id + seed);
      vec2 at = 0.16 + 0.68 * vec2(hash(id + seed + 3.1), hash(id + seed + 5.7));
      float star = smoothstep(0.16, 0.0, length(fract(cell) - at)) * step(0.88, pick);
      c += star * (0.25 + 0.6 * hash(id + 9.2)) * mask * vec3(0.85, 0.9, 1.0);
      c += (hash(vUv * 917.0) - 0.5) / 160.0 * mask;
      gl_FragColor = vec4(max(c, 0.0), 0.0);
    }`,

    galaxy: `void main() {
      vec2 p = turn(vUv * 2.0 - 1.0, tilt);
      p.y /= ring;
      float r = length(p) + 0.001;
      float arms = 0.5 + 0.5 * cos(2.0 * atan(p.y, p.x) + 6.5 * log(r) + seed);
      float dust = fbm(p * 5.0 + seed);
      float disc = exp(-r * 3.4) * smoothstep(1.0, 0.55, r);
      vec3 c = mix(colorA, colorB, r) * disc * (0.25 + 1.5 * arms * arms) * (0.4 + dust);
      c += vec3(1.0, 0.88, 0.72) * exp(-r * r * 60.0) * 0.6;
      gl_FragColor = vec4(c, 0.0);
    }`,

    // Обломок столкновения: неровный камень с раскалённым краем.
    rock: `void main() {
      vec2 d = vUv * 2.0 - 1.0;
      float away = length(d);
      float shape = 0.55 + 0.4 * noise(d / max(away, 0.001) * 1.9 + seed);
      float r = away / shape;
      float cover = 1.0 - smoothstep(0.93, 1.0, r);
      vec3 n = normalize(vec3(d / shape + 0.7 * (vec2(noise(d * 4.0 + seed), noise(d * 4.0 + seed + 9.0)) - 0.5),
        sqrt(max(0.05, 1.0 - r * r))));
      float lit = smoothstep(-0.1, 1.0, dot(n, normalize(vec3(-0.65, 0.65, 0.35))));
      vec3 c = mix(colorA, colorB, noise(d * 3.0 + seed)) * (0.12 + lit);
      c += vec3(0.75, 0.26, 0.06) * smoothstep(0.45, 1.0, r) * (0.3 + 0.5 * noise(d * 5.0 + seed));
      gl_FragColor = vec4(c * cover, cover);
    }`,

    flash: `void main() {
      float r = length(vUv * 2.0 - 1.0);
      vec3 c = vec3(1.0, 0.92, 0.78) * exp(-r * r * 14.0) + vec3(1.0, 0.45, 0.16) * exp(-r * 4.5) * 0.7;
      gl_FragColor = vec4(c * smoothstep(1.0, 0.6, r), 0.0);
    }`,

    wave: `void main() {
      vec2 d = vUv * 2.0 - 1.0;
      d = turn(d, 0.5); d.y /= 0.55; // кольцо видно под углом
      float r = length(d);
      float band = smoothstep(0.62, 0.92, r) * smoothstep(1.0, 0.93, r);
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.34) * band * (0.5 + 0.5 * noise(d * 4.0 + seed)), 0.0);
    }`,

    planet: `void main() {
      vec2 d = (vUv * 2.0 - 1.0) * extent; // радиус планеты = 1
      float r2 = dot(d, d);
      vec3 light = normalize(vec3(-0.65, 0.65, 0.35));
      float cover = 1.0 - smoothstep(0.97, 1.0, r2);
      vec3 n = vec3(d, sqrt(max(0.0, 1.0 - r2)));
      vec2 s = turn(d, tilt) * (1.0 + 0.35 * (1.0 - n.z)); // узор сжимается к краю
      float lit = smoothstep(-0.1, 1.0, dot(n, light));
      vec3 ground;
      if (kind < 0.5) { // газовый гигант: полосы с завихрениями
        float wave = fbm(s * vec2(1.6, 3.0) + seed);
        ground = mix(colorA, colorB, smoothstep(0.25, 0.75, fbm(vec2(s.x * 0.5 + seed, s.y * 5.0 + wave * 1.6))));
      } else if (kind < 1.5) { // каменная
        float land = fbm(s * 3.0 + seed);
        float pits = smoothstep(0.55, 0.75, noise(s * 7.0 + seed)) * 0.35;
        ground = mix(colorA, colorB, smoothstep(0.3, 0.7, land)) * (1.0 - pits);
      } else { // океаны, суша и облака
        float land = smoothstep(0.50, 0.56, fbm(s * 2.2 + seed));
        float cloud = smoothstep(0.50, 0.78, fbm(s * vec2(2.2, 4.0) + seed + 11.0));
        ground = mix(mix(colorA, colorB, land), vec3(0.75, 0.80, 0.90), cloud * 0.7);
      }
      float rim = pow(1.0 - n.z, 3.0);
      vec3 air = mix(colorB, vec3(0.35, 0.55, 1.0), 0.6);
      vec3 c = ground * lit + air * rim * lit * 0.7 + vec3(0.006, 0.006, 0.018);
      c = mix(c, vec3(0.05, 0.05, 0.14) * (0.3 + lit), haze) * cover;
      float alpha = cover;
      float away = sqrt(r2);
      float sun = max(0.0, dot(d / max(away, 0.001), light.xy));
      c += (1.0 - cover) * air * exp(-(away - 1.0) * 14.0) * sun * 0.35 * (1.0 - haze)
        * smoothstep(extent, extent * 0.85, away);
      if (ring > 0.5) {
        vec2 q = turn(d, tilt);
        float rr = length(vec2(q.x, q.y / 0.26));
        float band = smoothstep(1.35, 1.42, rr) * smoothstep(2.12, 2.04, rr) * (0.35 + 0.65 * noise(vec2(rr * 16.0, seed)));
        float front = q.y < 0.0 ? 1.0 : 1.0 - cover; // дальняя половина кольца за планетой
        float shade = mix(1.0, 0.25, smoothstep(0.2, 1.0, dot(normalize(d), -light.xy)) * smoothstep(1.9, 1.1, away));
        float a = band * front * 0.8;
        vec3 ringColor = mix(mix(colorA, colorB, 0.7) * shade, vec3(0.05, 0.05, 0.14), haze);
        c = c * (1.0 - a) + ringColor * a;
        alpha = alpha * (1.0 - a) + a;
      }
      gl_FragColor = vec4(c, alpha);
    }`,
  };

  const NEBULA_COLORS = [
    [[0.07, 0.13, 0.42], [0.36, 0.10, 0.44]],
    [[0.30, 0.07, 0.34], [0.46, 0.17, 0.16]],
    [[0.04, 0.24, 0.34], [0.14, 0.12, 0.46]],
    [[0.10, 0.09, 0.40], [0.06, 0.32, 0.40]],
    [[0.34, 0.06, 0.22], [0.16, 0.12, 0.46]],
  ];
  // Приглушённые цвета: планеты не должны спорить с яркими препятствиями.
  const PLANET_COLORS = [
    [[[0.13, 0.18, 0.42], [0.42, 0.28, 0.56]], [[0.42, 0.24, 0.16], [0.66, 0.50, 0.36]], [[0.10, 0.30, 0.38], [0.36, 0.56, 0.60]]],
    [[[0.24, 0.23, 0.28], [0.46, 0.44, 0.48]], [[0.32, 0.13, 0.09], [0.58, 0.30, 0.19]], [[0.20, 0.15, 0.32], [0.42, 0.34, 0.54]]],
    [[[0.05, 0.14, 0.38], [0.17, 0.32, 0.20]], [[0.04, 0.24, 0.32], [0.40, 0.34, 0.24]]],
  ];

  const between = (a, b) => a + Math.random() * (b - a);
  const any = (list) => list[Math.floor(Math.random() * list.length)];

  // speed — единиц камеры в секунду: чем дальше объект, тем он медленнее и мельче.
  // Звёзды (render.js) идут со скоростью 0.3–0.8.
  // rest — пауза перед следующей планетой (в единицах пути), first — видна сразу на старте.
  const LAYERS = [
    { type: "nebula", count: 8, radius: [5, 8], speed: [0.37, 0.43], pixels: 640, spacing: 5 },
    { type: "galaxy", count: 2, radius: [0.7, 1.4], speed: [0.33, 0.4], pixels: 192, spacing: 17 },
    { type: "planet", count: 1, radius: [0.2, 0.42], speed: [0.6, 0.75], pixels: 128, spacing: 0, rest: [15, 40], haze: 0.45 },
    { type: "planet", count: 1, radius: [0.7, 1.2], speed: [0.9, 1.1], pixels: 320, spacing: 0, rest: [25, 50], first: true, haze: 0.2 },
    { type: "planet", count: 1, radius: [2.2, 3.3], speed: [1.4, 1.6], pixels: 640, spacing: 0, rest: [50, 90], haze: 0 },
  ];

  // drift — куда плывёт фон на экране (единичный вектор), trackAcross — где поперёк него лежит трасса.
  SR.createSky = function (renderer, camera, drift, trackAcross) {
    const THREE = root.THREE;
    const pass = SR.createPass(renderer);
    const uniforms = {
      seed: { value: 0 },
      extent: { value: 1 },
      tilt: { value: 0 },
      ring: { value: 0 },
      kind: { value: 0 },
      haze: { value: 0 },
      colorA: { value: new THREE.Vector3() },
      colorB: { value: new THREE.Vector3() },
    };
    const materials = {};
    for (const type in SHADERS) materials[type] = SR.shader(NOISE + SHADERS[type], uniforms);

    const back = new THREE.WebGLRenderTarget(256, 512, { depthBuffer: false });
    const plane = new THREE.PlaneGeometry(2, 2);
    const items = [];
    let along = 10; // полуразмер кадра вдоль движения и поперёк
    let across = 10;
    let placed = false;

    // Картинка на своей текстуре; like — взять текстуру другой картинки.
    function createMesh(pixels, like) {
      const target = like
        ? like.userData.target
        : new THREE.WebGLRenderTarget(pixels, pixels, { depthBuffer: false });
      const mesh = new THREE.Mesh(
        plane,
        new THREE.MeshBasicMaterial({
          map: target.texture,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        })
      );
      mesh.frustumCulled = false;
      mesh.userData.target = target;
      camera.add(mesh);
      return mesh;
    }

    for (const layer of LAYERS) {
      for (let i = 0; i < layer.count; i++) {
        const mesh = createMesh(layer.pixels);
        items.push({ layer: layer, index: i, mesh: mesh });
      }
    }

    const painted = new Map(); // что нарисовано на каждой текстуре — чтобы восстановить
    function paint(mesh, type, look) {
      for (const key in look) {
        const value = look[key];
        if (Array.isArray(value)) uniforms[key].value.fromArray(value);
        else uniforms[key].value = value;
      }
      pass(materials[type], mesh.userData.target);
      renderer.setRenderTarget(null);
      painted.set(mesh, [type, look]);
    }

    function planetLook(haze) {
      const kind = Math.floor(Math.random() * 3);
      const colors = any(PLANET_COLORS[kind]);
      return {
        seed: between(1, 60),
        extent: 1.3,
        tilt: between(-0.6, 0.6),
        ring: 0,
        kind: kind,
        haze: haze || 0,
        colorA: colors[0],
        colorB: colors[1],
      };
    }

    // Новый случайный облик, размер и полоса движения.
    function renew(item) {
      const layer = item.layer;
      const k = Math.random();
      item.speed = layer.speed[0] + k * (layer.speed[1] - layer.speed[0]);
      const radius = layer.radius[0] + k * (layer.radius[1] - layer.radius[0]);
      let look;
      if (layer.type === "planet") {
        look = planetLook(layer.haze);
        if (look.kind === 0 && Math.random() < 0.6) {
          look.ring = 1;
          look.extent = 2.2;
        }
      } else {
        const galaxy = layer.type === "galaxy";
        const colors = galaxy ? [[0.75, 0.62, 0.8], [0.25, 0.4, 0.95]] : nebulaColors();
        look = {
          seed: between(1, 60),
          extent: 1,
          tilt: between(0, 6.28),
          ring: galaxy ? between(0.35, 0.8) : 0, // у галактики — наклон диска
          colorA: colors[0],
          colorB: colors[1],
        };
      }
      item.size = radius * look.extent;
      item.mesh.scale.setScalar(item.size);
      item.mesh.renderOrder = -10 + item.speed; // ближние поверх дальних, всё — позади игры
      // Планеты и галактики не прячутся за трассой целиком; туманностям это не важно.
      const free = layer.type === "nebula" ? 0 : 1.1 + radius * 0.4;
      for (let i = 0; i < 20; i++) {
        item.across = between(-across, across);
        // Туманности чередуются: одна над трассой, следующая под ней.
        if (layer.type === "nebula") item.across = (item.index % 2 ? -1 : 1) * between(0.1, 0.8) * across;
        if (Math.abs(item.across - trackAcross) > free) break;
      }
      paint(item.mesh, layer.type, look);
    }

    function place(item) {
      item.mesh.position.set(
        drift.x * item.along - drift.y * item.across,
        drift.y * item.along + drift.x * item.across,
        -190
      );
    }

    const BACK = [[0.008, 0.013, 0.040], [0.026, 0.012, 0.052]];
    let theme = {};
    function paintBack() {
      const [top, bottom] = theme.back || BACK;
      uniforms.colorA.value.fromArray(top);
      uniforms.colorB.value.fromArray(bottom);
      pass(materials.back, back);
      renderer.setRenderTarget(null);
    }
    function nebulaColors() {
      return any(theme.nebula || NEBULA_COLORS);
    }

    function paintAll() {
      paintBack();
      renderer.setRenderTarget(null);
      for (const [mesh, [type, look]] of painted) paint(mesh, type, look);
    }
    paintAll();
    // Android может отобрать видеопамять у свёрнутой игры — тогда рисуем заново.
    renderer.domElement.addEventListener("webglcontextrestored", paintAll);

    const collision = SR.createCollision(
      { createMesh: createMesh, paint: paint, planetLook: planetLook },
      drift,
      trackAcross
    );

    return {
      collision: collision.state,
      // Тема космоса из магазина: небо и туманности меняются сразу.
      setTheme(next) {
        if (theme.id === next.id) return;
        theme = next;
        paintBack();
        for (const { mesh, layer } of items) {
          if (layer.type !== "nebula" || !painted.has(mesh)) continue;
          const look = painted.get(mesh)[1];
          [look.colorA, look.colorB] = nebulaColors();
          paint(mesh, "nebula", look);
        }
      },
      background: back.texture,
      resize(halfWidth, halfHeight) {
        along = Math.abs(drift.x) * halfWidth + Math.abs(drift.y) * halfHeight;
        across = Math.abs(drift.y) * halfWidth + Math.abs(drift.x) * halfHeight;
        collision.resize(halfWidth, halfHeight);
        if (placed) return;
        placed = true;
        // Первый кадр уже населён: объекты стоят цепочкой, хвост ждёт за краем.
        for (const item of items) {
          renew(item);
          item.along = along * between(0.1, 0.5) - item.index * item.layer.spacing;
          if (item.layer.rest && !item.layer.first) item.along = -(along + item.size) - between(0, item.layer.rest[0]);
          place(item);
        }
      },
      update(dt) {
        collision.update(dt);
        for (const item of items) {
          item.along += item.speed * dt;
          if (item.along > along + item.size) {
            renew(item);
            let last = -(along + item.size);
            for (const other of items) {
              if (other !== item && other.layer === item.layer) last = Math.min(last, other.along - item.layer.spacing);
            }
            const rest = item.layer.rest || [0, item.layer.spacing * 0.3];
            item.along = last - between(rest[0], rest[1]);
          }
          place(item);
        }
      },
    };
  };
})(window);
