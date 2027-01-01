// Графика поверх сцены: свечение (bloom), текстура трассы, линии скорости.
(function (root) {
  "use strict";
  const SR = (root.SR = root.SR || {});

  const VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

  // Полноэкранный проход: один прямоугольник и сменный шейдер.
  function createPass(renderer) {
    const THREE = root.THREE;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    scene.add(quad);
    return function (material, target) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    };
  }

  function shader(fragment, uniforms) {
    const THREE = root.THREE;
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: "varying vec2 vUv;\n" + fragment,
      uniforms: uniforms,
      depthTest: false,
      depthWrite: false,
    });
  }

  SR.createPass = createPass;
  SR.shader = shader;

  // ---------- свечение ----------
  SR.createBloom = function (renderer) {
    const THREE = root.THREE;
    const pass = createPass(renderer);
    const size = new THREE.Vector2();
    const target = (samples) => new THREE.WebGLRenderTarget(4, 4, { samples: samples, depthBuffer: samples > 0 });
    const main = target(4);
    // Два размера: узкий ореол у линий и широкий мягкий свет.
    const levels = [4, 10].map((divider) => ({ divider: divider, a: target(0), b: target(0) }));

    const bright = shader(
      `uniform sampler2D map; uniform vec2 texel;
      vec3 pick(vec2 uv) {
        vec3 c = texture2D(map, uv).rgb;
        return c * smoothstep(0.78, 1.0, max(c.r, max(c.g, c.b)));
      }
      void main() {
        gl_FragColor = vec4(0.25 * (pick(vUv + texel) + pick(vUv - texel)
          + pick(vUv + vec2(texel.x, -texel.y)) + pick(vUv + vec2(-texel.x, texel.y))), 1.0);
      }`,
      { map: { value: main.texture }, texel: { value: new THREE.Vector2() } }
    );
    const blur = shader(
      `uniform sampler2D map; uniform vec2 dir;
      void main() {
        vec3 c = texture2D(map, vUv).rgb * 0.227;
        c += (texture2D(map, vUv + dir * 1.385).rgb + texture2D(map, vUv - dir * 1.385).rgb) * 0.316;
        c += (texture2D(map, vUv + dir * 3.231).rgb + texture2D(map, vUv - dir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0);
      }`,
      { map: { value: null }, dir: { value: new THREE.Vector2() } }
    );
    const mix = shader(
      `uniform sampler2D map; uniform sampler2D near; uniform sampler2D far; uniform float flash;
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        c += texture2D(near, vUv).rgb * 0.55 + texture2D(far, vUv).rgb * 0.6;
        vec2 p = vUv - 0.5;
        c *= 1.0 - 0.55 * smoothstep(0.18, 0.62, dot(p, p) * 1.3);
        c += flash * vec3(1.0, 0.75, 0.5);
        gl_FragColor = vec4(c, 1.0);
      }`,
      {
        map: { value: main.texture },
        near: { value: levels[0].a.texture },
        far: { value: levels[1].a.texture },
        flash: { value: 0 },
      }
    );

    return {
      resize() {
        renderer.getDrawingBufferSize(size);
        main.setSize(size.x, size.y);
        for (const level of levels) {
          const w = Math.max(1, Math.round(size.x / level.divider));
          const h = Math.max(1, Math.round(size.y / level.divider));
          level.a.setSize(w, h);
          level.b.setSize(w, h);
        }
        bright.uniforms.texel.value.set(1 / size.x, 1 / size.y);
      },
      render(scene, camera, flash) {
        renderer.setRenderTarget(main);
        renderer.render(scene, camera);
        let source = null;
        for (const { a, b } of levels) {
          if (!source) pass(bright, a);
          for (let i = 0; i < 2; i++) {
            const spread = 1 + i;
            blur.uniforms.map.value = i === 0 && source ? source.texture : a.texture;
            blur.uniforms.dir.value.set(spread / a.width, 0);
            pass(blur, b);
            blur.uniforms.map.value = b.texture;
            blur.uniforms.dir.value.set(0, spread / a.height);
            pass(blur, a);
          }
          source = a;
        }
        mix.uniforms.flash.value = flash;
        pass(mix, null);
      },
    };
  };

  // ---------- трасса: металлические панели со стрелками ----------
  SR.TRACK_REPEAT = 5.6; // длина рисунка в единицах игры
  SR.trackTexture = function (maxAnisotropy) {
    const canvas = document.createElement("canvas");
    const w = (canvas.width = 128);
    const h = (canvas.height = 512);
    const g = canvas.getContext("2d");
    const shades = [178, 190, 172, 186];
    const panel = h / 4;
    for (let i = 0; i < 4; i++) {
      const s = shades[i];
      g.fillStyle = `rgb(${s},${s},${s})`;
      g.fillRect(0, i * panel, w, panel);
      // Скос панели: светлая и тёмная кромки.
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.fillRect(0, i * panel + 3, w, 2);
      g.fillStyle = "rgba(0,0,0,0.6)";
      g.fillRect(0, i * panel, w, 3);
      g.fillStyle = "rgba(0,0,0,0.3)";
      for (const x of [16, w - 16]) {
        for (const y of [18, panel - 14]) {
          g.beginPath();
          g.arc(x, i * panel + y, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    // Продольные канавки.
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.fillRect(28, 0, 2, h);
    g.fillRect(w - 30, 0, 2, h);
    // Две стрелки вперёд.
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.lineWidth = 9;
    for (const y of [46, 68]) {
      g.beginPath();
      g.moveTo(w / 2 - 20, y);
      g.lineTo(w / 2, y + 16);
      g.lineTo(w / 2 + 20, y);
      g.stroke();
    }
    const texture = new root.THREE.CanvasTexture(canvas);
    texture.wrapT = root.THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    return texture;
  };

  // u — поперёк грани, v — вдоль трассы, одинаково на всех четырёх гранях.
  SR.mapTrackUv = function (geometry, side) {
    const p = geometry.attributes.position;
    const n = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const across = Math.abs(n.getY(i)) > 0.5 ? p.getX(i) : p.getY(i);
      uv.setXY(i, across / side + 0.5, p.getZ(i) / SR.TRACK_REPEAT);
    }
  };

  // ---------- линии скорости ----------
  SR.createSpeedLines = function (cameraPosition) {
    const THREE = root.THREE;
    const COUNT = 46;
    const FAR = 45;
    const lines = [];
    // Только позади трассы: перед шаром ничего не мелькает.
    const facing = Math.hypot(cameraPosition[0], cameraPosition[1]);
    while (lines.length < COUNT) {
      const x = Math.random() * 26 - 18;
      const y = Math.random() * 26 - 18;
      if ((x * cameraPosition[0] + y * cameraPosition[1]) / facing > -2) continue;
      lines.push({ x: x, y: y, z: Math.random() * 2 * FAR - FAR, pace: 0.7 + Math.random() * 0.8 });
    }
    const positions = new Float32Array(COUNT * 6);
    const colors = new Float32Array(COUNT * 6);
    for (let i = 0; i < COUNT; i++) colors.set([0.55, 0.75, 1, 0, 0, 0], i * 6); // хвост гаснет
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.LineSegments(geometry, material);
    mesh.frustumCulled = false;
    return {
      mesh: mesh,
      // moved — сколько проехали за кадр, power — 0 на старте, 1 на предельной скорости.
      update(moved, power) {
        material.opacity = 0.12 + 0.5 * power;
        const length = 1 + 5 * power;
        lines.forEach((line, i) => {
          line.z += moved * line.pace;
          if (line.z > FAR) line.z -= 2 * FAR;
          positions.set([line.x, line.y, line.z, line.x, line.y, line.z - length], i * 6);
        });
        geometry.attributes.position.needsUpdate = true;
      },
    };
  };
})(window);
