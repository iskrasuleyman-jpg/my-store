// Отрисовка на Three.js. Логика живёт в координатах Unity (левая система),
// Three.js — правая, поэтому здесь везде z_three = -z_unity.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  SR.createRenderer = function (canvas) {
    const THREE = root.THREE;
    const cfg = SR.config;
    const DEG = Math.PI / 180;

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();

    // Качество: 0 — всё включено. На слабом телефоне само снижается, чтобы игра шла плавно.
    const QUALITY = [
      { ratio: 2, bloom: true },
      { ratio: 1.5, bloom: true },
      { ratio: 1.25, bloom: false },
    ];
    let quality = 0;
    const pixelRatio = () => Math.min(root.devicePixelRatio || 1, QUALITY[quality].ratio);
    renderer.setPixelRatio(pixelRatio());
    const bloom = SR.createBloom(renderer);
    const calm = !!root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Камера: положение и углы из Unity, отражённые по оси z.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    const [px, py, pz] = cfg.camera.position;
    const [ex, ey, ez] = cfg.camera.euler;
    camera.position.set(px, py, -pz);
    camera.rotation.set(-ex * DEG, -ey * DEG, ez * DEG, "YXZ");
    scene.add(camera);

    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    const sun = new THREE.DirectionalLight(0xffffff, 0.45);
    sun.position.set(2.5, 10, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 40 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // Всё, что вращается вместе с трубой.
    const trackRoot = new THREE.Group();
    scene.add(trackRoot);

    // Труба длиннее, чем в Unity, чтобы её концы не попадали в кадр.
    const side = cfg.track.side;
    const trackMap = SR.trackTexture(renderer.capabilities.getMaxAnisotropy());
    const trackMaterial = new THREE.MeshPhongMaterial({ map: trackMap, specular: 0x0c0c12, shininess: 20 });
    const trackGeometry = new THREE.BoxGeometry(side, side, 160);
    SR.mapTrackUv(trackGeometry, side);
    const track = new THREE.Mesh(trackGeometry, trackMaterial);
    track.receiveShadow = true;
    trackRoot.add(track);

    // Светящиеся кромки трубы.
    const railMaterial = new THREE.MeshBasicMaterial();
    const railGeometry = new THREE.BoxGeometry(0.055, 0.055, 160);
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        const rail = new THREE.Mesh(railGeometry, railMaterial);
        rail.position.set((x * side) / 2, (y * side) / 2, 0);
        trackRoot.add(rail);
      }
    }

    const speedLines = SR.createSpeedLines(cfg.camera.position);
    scene.add(speedLines.mesh);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.ball.radius, 40, 28),
      new THREE.MeshPhongMaterial({ color: 0xb4b6c0, emissive: 0x181818, specular: 0xa0a0a8, shininess: 60 })
    );
    // Отсвет по краю: снизу — цвет трассы, сверху — холодный свет космоса.
    const rimColor = { value: new THREE.Color() };
    ball.material.onBeforeCompile = (program) => {
      program.uniforms.rimColor = rimColor;
      program.fragmentShader = program.fragmentShader
        .replace("void main() {", "uniform vec3 rimColor;\nvoid main() {")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float rim = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.2);
          totalEmissiveRadiance += rim * mix(rimColor, vec3(0.2, 0.36, 0.65), smoothstep(-0.5, 0.6, normal.y));`
        );
    };
    ball.castShadow = true;
    const plainMaterial = ball.material;
    const clock = { value: 0 }; // время живых материалов
    const liveMaterials = new Map();
    let disc = null; // диск чёрной дыры
    let railCycle = false;
    // Держатель сплющивается при приземлении, сам шар внутри него катится.
    const ballHolder = new THREE.Group();
    ballHolder.add(ball);
    ballHolder.add((disc = SR.accretionDisc(cfg.ball.radius, clock)));
    disc.visible = false;
    scene.add(ballHolder);

    // ---------- препятствия: чёрное тело и светящиеся контуры ----------
    const edgeMaterials = new Map();
    const prototypes = new Map();

    function edgeMaterial(color, glow) {
      const key = color + (glow ? "g" : "");
      if (!edgeMaterials.has(key)) {
        edgeMaterials.set(
          key,
          new THREE.MeshBasicMaterial(
            glow
              ? { color: color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }
              : { color: color }
          )
        );
      }
      return edgeMaterials.get(key);
    }

    // Двенадцать рёбер одной геометрией: один вызов отрисовки на блок.
    function edgesGeometry(w, h, d, thickness) {
      const size = [w, h, d];
      const position = [];
      const normal = [];
      const index = [];
      for (let axis = 0; axis < 3; axis++) {
        const dims = [thickness, thickness, thickness];
        dims[axis] = size[axis] + thickness;
        const bar = new THREE.BoxGeometry(dims[0], dims[1], dims[2]);
        const a = (axis + 1) % 3;
        const b = (axis + 2) % 3;
        for (const sa of [-1, 1]) {
          for (const sb of [-1, 1]) {
            const offset = [0, 0, 0];
            offset[a] = (sa * size[a]) / 2;
            offset[b] = (sb * size[b]) / 2;
            const base = position.length / 3;
            const p = bar.attributes.position.array;
            for (let i = 0; i < p.length; i++) position.push(p[i] + offset[i % 3]);
            normal.push(...bar.attributes.normal.array);
            for (const i of bar.index.array) index.push(base + i);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
      geometry.setIndex(index);
      return geometry;
    }

    // Тёмное тело с лёгким отсветом цвета контура.
    const bodyMaterials = new Map();
    function bodyMaterial(color) {
      if (!bodyMaterials.has(color)) {
        const glow = new THREE.Color(color).multiplyScalar(0.07);
        bodyMaterials.set(
          color,
          new THREE.MeshPhongMaterial({ color: 0x14141c, emissive: glow, specular: 0x334455, shininess: 30 })
        );
      }
      return bodyMaterials.get(color);
    }

    function buildBox(box, color) {
      const group = new THREE.Group();
      if (box.solid) {
        const material = edgeMaterial(color, !!box.ghost);
        group.add(new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), material));
        if (!box.ghost) {
          const halo = new THREE.BoxGeometry(box.w + 0.12, box.h + 0.12, box.d + 0.12);
          group.add(new THREE.Mesh(halo, edgeMaterial(color, true)));
        }
        return group;
      }
      const body = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), bodyMaterial(color));
      body.castShadow = true;
      group.add(body);
      group.add(new THREE.Mesh(edgesGeometry(box.w, box.h, box.d, 0.07), edgeMaterial(color, false)));
      return group;
    }

    // У каждого блока своя «грань», которую можно поворачивать отдельно.
    function buildObstacle(obstacle) {
      const view = new THREE.Group();
      view.userData.boxes = obstacle.boxes.map((box) => {
        const color = box.color || obstacle.type.color;
        const key = [color, box.w, box.h, box.d, !!box.solid, !!box.ghost].join();
        if (!prototypes.has(key)) prototypes.set(key, buildBox(box, color));
        const holder = new THREE.Group();
        const mesh = prototypes.get(key).clone();
        holder.add(mesh);
        view.add(holder);
        return { holder: holder, mesh: mesh, box: box };
      });
      return view;
    }

    const views = new Map(); // id препятствия -> объект сцены

    function syncObstacles(game) {
      const alive = new Set();
      for (const obstacle of game.obstacles) {
        alive.add(obstacle.id);
        let view = views.get(obstacle.id);
        if (!view) {
          view = buildObstacle(obstacle);
          views.set(obstacle.id, view);
          trackRoot.add(view);
        }
        view.position.z = -obstacle.z;
        for (const { holder, mesh, box } of view.userData.boxes) {
          holder.rotation.z = ((obstacle.face + box.face) * 90 + obstacle.turn) * DEG;
          const scale = box.sy || 1; // для «растущих» блоков
          mesh.scale.y = scale;
          mesh.position.set(box.x, side / 2 + box.lift + (box.h * scale) / 2, -box.z);
          mesh.visible = !box.off;
        }
      }
      for (const [id, view] of views) {
        if (!alive.has(id)) {
          trackRoot.remove(view);
          views.delete(id);
        }
      }
    }

    // ---------- кристаллы ----------
    const gemGeometry = new THREE.OctahedronGeometry(cfg.gems.radius * 0.85);
    const gemMaterial = new THREE.MeshPhongMaterial({
      color: cfg.gems.color,
      emissive: 0x178a78,
      specular: 0xffffff,
      shininess: 40,
    });
    const gemHalo = new THREE.OctahedronGeometry(cfg.gems.radius * 1.3);
    const gemViews = new Map();
    let gemSpin = 0;

    function buildGem() {
      const holder = new THREE.Group(); // поворачивается вместе с гранью
      const gem = new THREE.Group();
      const body = new THREE.Mesh(gemGeometry, gemMaterial);
      body.scale.y = 1.35;
      const halo = new THREE.Mesh(gemHalo, edgeMaterial(cfg.gems.color, true));
      halo.scale.y = 1.35;
      gem.add(body, halo);
      holder.add(gem);
      return holder;
    }

    function syncGems(game, dt) {
      gemSpin += dt * 3;
      const alive = new Set();
      for (const gem of game.gems) {
        alive.add(gem.id);
        let view = gemViews.get(gem.id);
        if (!view) {
          view = buildGem();
          gemViews.set(gem.id, view);
          trackRoot.add(view);
        }
        view.rotation.z = gem.face * 90 * DEG;
        const mesh = view.children[0];
        mesh.position.set(0, side / 2 + cfg.ball.radius + gem.lift, -gem.z);
        mesh.rotation.y = gemSpin + gem.id * 0.7;
      }
      for (const [id, view] of gemViews) {
        if (!alive.has(id)) {
          trackRoot.remove(view);
          gemViews.delete(id);
        }
      }
    }

    // Короткие искры на месте собранного кристалла.
    const sparkGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: cfg.gems.color });
    function sparkle() {
      for (let i = 0; i < 9; i++) {
        const mesh = new THREE.Mesh(sparkGeometry, sparkMaterial);
        mesh.position.copy(ballHolder.position);
        const velocity = new THREE.Vector3(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1)
          .normalize()
          .multiplyScalar(3 + Math.random() * 2);
        scene.add(mesh);
        shards.push({ mesh: mesh, velocity: velocity, age: 0, life: 0.25 + Math.random() * 0.2 });
      }
    }

    // ---------- звёзды: слой далеко за сценой, привязанный к камере ----------
    const STAR_FIELD = 34; // полуразмер поля в единицах камеры
    function starSprite() {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d");
      const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.45, "rgba(255,255,255,0.85)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    }
    const sprite = starSprite();
    const starLayers = [
      { count: 700, size: 1.6, opacity: 0.45, speed: 0.3 },
      { count: 260, size: 2.4, opacity: 0.7, speed: 0.5 },
      { count: 80, size: 3.4, opacity: 0.95, speed: 0.8 },
    ].map((layer) => {
      const positions = new Float32Array(layer.count * 3);
      for (let i = 0; i < layer.count; i++) {
        positions[i * 3] = (Math.random() * 2 - 1) * STAR_FIELD;
        positions[i * 3 + 1] = (Math.random() * 2 - 1) * STAR_FIELD;
        positions[i * 3 + 2] = -200;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          map: sprite,
          size: layer.size * renderer.getPixelRatio(),
          sizeAttenuation: false,
          transparent: true,
          opacity: layer.opacity,
          depthWrite: false,
        })
      );
      points.frustumCulled = false;
      points.renderOrder = -10 + layer.speed; // порядок по дальности, общий с sky.js
      camera.add(points);
      return { geometry: geometry, speed: layer.speed };
    });

    // Звёзды дрейфуют туда же, куда летят препятствия (проекция этого направления на экран).
    camera.updateMatrixWorld(true);
    const drift = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion.clone().invert());
    const driftLength = Math.hypot(drift.x, drift.y);
    const driftX = drift.x / driftLength;
    const driftY = drift.y / driftLength;

    // Туманности, галактики и планеты плывут туда же.
    const trackPoint = new THREE.Vector3().applyMatrix4(camera.matrixWorldInverse);
    const trackAcross = trackPoint.y * driftX - trackPoint.x * driftY;
    const sky = SR.createSky(renderer, camera, { x: driftX, y: driftY }, trackAcross);
    scene.background = sky.background;

    function moveStars(dt) {
      sky.update(dt);
      for (const layer of starLayers) {
        const attr = layer.geometry.attributes.position;
        const a = attr.array;
        const step = layer.speed * dt;
        for (let i = 0; i < a.length; i += 3) {
          a[i] += driftX * step;
          a[i + 1] += driftY * step;
          if (a[i] < -STAR_FIELD) a[i] += 2 * STAR_FIELD;
          if (a[i + 1] < -STAR_FIELD) a[i + 1] += 2 * STAR_FIELD;
        }
        attr.needsUpdate = true;
      }
    }

    // ---------- облик из магазина ----------
    const skinTextures = new Map();
    const trackLooks = new Map();
    const puffSprites = new Map();
    let trail = [];
    let trailItemNow = {};

    function setStyle(skin, trackItem, trailItem, skyItem) {
      const live = SR.hasBallShader(skin.kind);
      if (live && !liveMaterials.has(skin.kind)) liveMaterials.set(skin.kind, SR.ballShader(skin.kind, clock));
      ball.material = live ? liveMaterials.get(skin.kind) : plainMaterial;
      disc.visible = skin.kind === "hole";
      setBall(skin, live);
      setTrack(trackItem);
      if (trailItem !== trailItemNow) {
        const shape = trailItem.shape || "";
        if (!puffSprites.has(shape)) puffSprites.set(shape, shape ? SR.puffSprite(shape) : sprite);
        for (const puff of puffs) {
          puff.mesh.material.map = puffSprites.get(shape);
          puff.age = 9;
        }
      }
      trailItemNow = trailItem;
      trail = trailItem.colors;
      if (skyItem) sky.setTheme(skyItem);
    }

    function setBall(skin, live) {
      shardMaterial.color.set(skin.colors[skin.kind === "lava" ? 1 : 0]);
      if (live) return;
      if (!skinTextures.has(skin.id)) {
        const texture = skin.kind === "plain" ? null : new THREE.CanvasTexture(SR.skinTexture(skin));
        skinTextures.set(skin.id, texture);
      }
      const texture = skinTextures.get(skin.id);
      plainMaterial.map = texture;
      plainMaterial.needsUpdate = true;
    }

    function setTrack(trackItem) {
      railCycle = !!trackItem.cycle;
      if (trackItem.pattern) {
        if (!trackLooks.has(trackItem.pattern)) {
          trackLooks.set(trackItem.pattern, SR.trackLook(trackItem.pattern, renderer.capabilities.getMaxAnisotropy()));
        }
        const look = trackLooks.get(trackItem.pattern);
        trackMaterial.map = look.map;
        trackMaterial.emissiveMap = look.glow;
        trackMaterial.color.setHex(0xffffff);
        trackMaterial.emissive.setHex(0xffffff);
      } else {
        trackMaterial.map = trackMap;
        trackMaterial.emissiveMap = null;
        paintTrack(trackItem.color);
      }
      trackMaterial.needsUpdate = true;
      paintRails(trackItem.color);
    }

    function paintTrack(color) {
      // Рисунок панелей темнее белого, поэтому цвет поднимаем.
      trackMaterial.color.set(color);
      trackMaterial.emissive.set(color).multiplyScalar(0.12);
    }

    function paintRails(color) {
      // Кромки — тот же цвет, но яркий.
      const neon = railMaterial.color.set(color);
      neon.multiplyScalar(1 / Math.max(neon.r, neon.g, neon.b)).lerp(new THREE.Color(0xffffff), 0.25);
      rimColor.value.copy(neon).multiplyScalar(0.6);
    }

    const rainbow = new THREE.Color();
    function moveLooks(dt) {
      clock.value += dt;
      trackMaterial.map.offset.y = scroll;
      if (!railCycle) return;
      rainbow.setHSL((clock.value * 0.07) % 1, 0.95, 0.3);
      paintRails(rainbow);
    }
    let scroll = 0;

    // ---------- след за шаром ----------
    const puffs = [];
    let puffClock = 0;
    let puffIndex = 0;
    for (let i = 0; i < 48; i++) {
      const puff = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: sprite, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      puff.visible = false;
      scene.add(puff);
      puffs.push({ mesh: puff, age: 1 });
    }

    function moveTrail(game, dt) {
      const life = trailItemNow.life || 0.4;
      const size = trailItemNow.size || 1;
      const shaped = !!trailItemNow.shape;
      // След уходит назад вместе с трассой, но медленнее, чтобы не растягиваться на весь экран.
      const flow = Math.min(game.speed, 10) * 0.7;
      for (const puff of puffs) {
        puff.age += dt;
        const k = 1 - puff.age / life;
        puff.mesh.visible = k > 0 && trail.length > 0 && game.phase !== "over";
        if (!puff.mesh.visible) continue;
        puff.mesh.position.z += flow * dt;
        puff.mesh.material.opacity = (trailItemNow.glow || 0.5) * k;
        puff.mesh.scale.setScalar(cfg.ball.radius * (shaped ? 0.5 + 0.5 * k : 0.4 + 1.2 * k) * size);
        if (shaped) puff.mesh.material.opacity = 0.9 * k;
      }
      if (!trail.length || game.phase !== "running") return;
      puffClock += dt;
      const gap = shaped ? 0.045 : 0.02;
      while (puffClock >= gap) {
        puffClock -= gap;
        const puff = puffs[puffIndex % puffs.length];
        puff.mesh.material.color.set(trail[Math.floor(puffIndex / 3) % trail.length]);
        puff.mesh.position.set(
          (Math.random() - 0.5) * (shaped ? 0.7 : 0.18),
          ballHolder.position.y + (Math.random() - 0.5) * (shaped ? 0.6 : 0.18),
          cfg.ball.radius * 1.35
        );
        puff.age = 0;
        puffIndex++;
      }
    }

    // ---------- осколки шара ----------
    const shards = [];
    const shardGeometry = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const shardMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 });

    function clearShards() {
      blast = -1;
      for (const shard of shards) scene.remove(shard.mesh);
      shards.length = 0;
    }

    // Взрыв: вспышка, кольцо ударной волны и тряска камеры.
    let blast = -1; // секунд после удара, -1 — взрыва нет
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1, 64),
      new THREE.MeshBasicMaterial({
        color: 0xffc890,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      })
    );
    ring.quaternion.copy(camera.quaternion);
    ring.visible = false;
    scene.add(ring);

    // Возвращает яркость вспышки.
    function moveBlast(dt) {
      camera.position.set(px, py, -pz);
      ring.visible = false;
      if (blast < 0) return 0;
      blast += dt;
      const t = blast / 0.5;
      if (t >= 1) {
        blast = -1;
        return 0;
      }
      ring.visible = true;
      ring.scale.setScalar(0.5 + 5 * (1 - (1 - t) * (1 - t)));
      ring.material.opacity = 0.9 * (1 - t);
      if (calm) return 0;
      const shake = 0.28 * (1 - t) * (1 - t);
      camera.translateX((Math.random() * 2 - 1) * shake);
      camera.translateY((Math.random() * 2 - 1) * shake);
      return Math.max(0, 1 - blast / 0.14) * 0.3;
    }

    function shatter() {
      clearShards();
      for (let i = 0; i < 48; i++) {
        const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
        const direction = new THREE.Vector3(
          Math.random() * 2 - 1,
          Math.random() * 2 - 1,
          Math.random() * 2 - 1
        ).normalize();
        mesh.position.copy(ballHolder.position).addScaledVector(direction, cfg.ball.radius * 0.6);
        const velocity = direction.multiplyScalar(2 + Math.random() * 4);
        velocity.y += 2;
        scene.add(mesh);
        shards.push({ mesh: mesh, velocity: velocity, age: 0, life: 0.55 + Math.random() * 0.45 });
      }
      blast = 0;
      ring.position.copy(ballHolder.position);
    }

    function moveShards(dt) {
      for (let i = shards.length - 1; i >= 0; i--) {
        const shard = shards[i];
        shard.age += dt;
        if (shard.age >= shard.life) {
          scene.remove(shard.mesh);
          shards.splice(i, 1);
          continue;
        }
        shard.velocity.y -= 9.81 * dt;
        shard.mesh.position.addScaledVector(shard.velocity, dt);
        shard.mesh.rotation.x += dt * 9;
        shard.mesh.rotation.y += dt * 7;
        shard.mesh.scale.setScalar(1 - shard.age / shard.life);
      }
    }

    let frameWidth = 0;
    let frameHeight = 0;
    let frameHalf = cfg.camera.halfHeight;

    function resize(width, height) {
      frameWidth = width;
      frameHeight = height;
      renderer.setPixelRatio(pixelRatio());
      renderer.setSize(width, height, false);
      bloom.resize();
      const aspect = width / height;
      const halfWidthWanted = cfg.camera.halfHeight * cfg.camera.aspect;
      const halfHeight = Math.max(cfg.camera.halfHeight, halfWidthWanted / aspect);
      frameHalf = halfHeight;
      aimCamera();
      sky.resize(halfHeight * aspect, halfHeight);
    }

    // ---------- витрина магазина ----------
    // zoom — приближение, x — где шар по ширине кадра (0 — слева, 1 — справа).
    const SHOTS = {
      ball: { zoom: 3.6, x: 0.5 },
      track: { zoom: 1.5, x: 0.3 },
      trail: { zoom: 2.6, x: 0.66 },
      sky: { zoom: 1, x: 0.3 },
    };
    const ballPoint = new THREE.Vector3(0, cfg.ball.groundY, 0).applyMatrix4(camera.matrixWorldInverse);
    // Отдельная «сцена» без препятствий: шар просто катится.
    const stage = { phase: "running", travel: 0, speed: 7, angle: 0, ballY: cfg.ball.groundY, obstacles: [], gems: [] };
    let showcase = null;
    let shot = null; // текущие zoom, x, y — плавно идут к нужным

    function setShowcase(kind, y) {
      if (!kind) {
        showcase = shot = null;
        aimCamera();
        return;
      }
      if (!showcase) stage.travel = lastTravel;
      showcase = Object.assign({ y: y }, SHOTS[kind]);
      if (!shot) shot = Object.assign({}, showcase);
      clearShards();
    }

    function aimCamera() {
      const aspect = frameWidth / frameHeight || 1;
      const zoom = shot ? shot.zoom : 1;
      const h = frameHalf / zoom;
      const w = h * aspect;
      const cx = shot ? ballPoint.x - (shot.x * 2 - 1) * w : 0;
      const cy = shot ? ballPoint.y - (1 - shot.y * 2) * h : 0;
      Object.assign(camera, { left: cx - w, right: cx + w, top: cy + h, bottom: cy - h });
      camera.updateProjectionMatrix();
    }

    function moveShowcase(dt) {
      const k = 1 - Math.exp(-dt * 7);
      for (const key of ["zoom", "x", "y"]) shot[key] += (showcase[key] - shot[key]) * k;
      stage.travel += 5 * dt;
      aimCamera();
    }

    // Среднее время кадра за 90 кадров игры; медленнее 45 к/с — качество на ступень ниже.
    // Если снижение не помогло (кадры ограничивает сам браузер), возвращаем как было.
    let slowTime = 0;
    let slowFrames = 0;
    let before = 0; // время кадра до последнего снижения
    let settled = false;
    function setQuality(level) {
      quality = level;
      resize(frameWidth, frameHeight);
    }
    function watchSpeed(game, dt) {
      if (settled || game.phase !== "running" || dt <= 0) return;
      slowTime += dt;
      slowFrames++;
      if (slowFrames < 90) return;
      const average = slowTime / slowFrames;
      slowTime = slowFrames = 0;
      if (before && average > before * 0.9) {
        settled = true;
        setQuality(quality - 1);
      } else if (average > 1 / 45 && quality < QUALITY.length - 1) {
        before = average;
        setQuality(quality + 1);
      } else {
        before = 0;
      }
    }

    // Шар чуть вытягивается в прыжке и сплющивается при приземлении.
    let lastY = cfg.ball.groundY;
    let squash = 0;
    function shapeBall(game, dt) {
      const grounded = game.ballY <= cfg.ball.groundY + 0.001;
      if (grounded && lastY > cfg.ball.groundY + 0.001) squash = 1;
      lastY = game.ballY;
      squash = Math.max(0, squash - dt / 0.16);
      const stretch = grounded ? -0.16 * Math.sin(squash * Math.PI) : 0.05;
      ballHolder.scale.set(1 - stretch / 2, 1 + stretch, 1 - stretch / 2);
      ballHolder.position.set(0, game.ballY + Math.min(0, stretch) * cfg.ball.radius, 0);
    }

    let lastTravel = 0;
    let idle = 0; // на стартовом экране трасса медленно едет

    function draw(state, dt) {
      const game = showcase ? stage : state;
      if (showcase) moveShowcase(dt);
      const moved = Math.max(0, game.travel - lastTravel) + (game.phase === "start" ? 2.5 * dt : 0);
      lastTravel = game.travel;
      idle += game.phase === "start" ? 2.5 * dt : 0;
      scroll = -(((game.travel + idle) / SR.TRACK_REPEAT) % 1);
      moveLooks(game.phase === "paused" ? 0 : dt);
      const power = (game.speed - cfg.speed.base) / (cfg.speed.max - cfg.speed.base);
      speedLines.update(moved, game.phase === "start" ? 0 : power);
      if (!showcase) watchSpeed(game, dt);
      trackRoot.rotation.z = game.angle * DEG;
      shapeBall(game, game.phase === "paused" ? 0 : dt);
      ball.visible = game.phase !== "over";
      // Шар катится, чтобы узор скина был виден в движении.
      ball.rotation.x -= moved * 0.8;
      moveTrail(game, game.phase === "paused" ? 0 : dt);
      syncObstacles(game);
      syncGems(game, game.phase === "paused" ? 0 : dt);
      moveStars(dt);
      moveShards(game.phase === "paused" ? 0 : dt);
      const flash = moveBlast(dt);
      if (QUALITY[quality].bloom) bloom.render(scene, camera, flash);
      else renderer.render(scene, camera);
    }

    return { resize: resize, draw: draw, shatter: shatter, sparkle: sparkle, clearShards: clearShards, setShowcase: setShowcase, setStyle: setStyle, sky: sky };
  };
})(window);
