// Самоцветы: каждый камень это выпуклый многогранник, внутри которого трассируются лучи
// (преломление, полное внутреннее отражение, поглощение цвета, дисперсия). Рисуется один раз в спрайты.
(() => {
  const TAU = Math.PI * 2;
  // контур: [угол, расстояние до грани]; дальше из него строятся корона и павильон
  const reg = (n, d, a0 = 0) => Array.from({ length: n }, (_, i) => [a0 + i / n * TAU, d]);
  const CUTS = [
    { sides: reg(16, .9), crown: [[.62, .0], [.38, .1]], table: .4, pav: [[.76, 0], [.66, .1]], abs: [.1, 2.8, 2.2], glow: [.92, .04, .09] },                    // рубин, круг
    { sides: [...reg(4, .7), ...reg(4, .9, TAU / 8)], crown: [[.7, 0], [.42, .13]], table: .4, pav: [[.8, 0], [.62, .14]], abs: [3.2, 1.35, .06], glow: [.08, .32, 1] },  // сапфир, ромб
    { sides: [[0, .74], [TAU / 4, .88], [TAU / 2, .74], [TAU * 3 / 4, .88], ...reg(4, .98, TAU / 8)], crown: [[.85, 0], [.6, .09], [.4, .17]], table: .38, pav: [[.95, 0], [.75, .12], [.55, .26]], abs: [3.4, .22, 1.9], glow: [.05, .85, .35] }, // изумруд
    { sides: [...reg(3, .62, -TAU / 4), ...reg(3, .9, TAU / 4)], crown: [[.72, 0], [.45, .12]], table: .4, pav: [[.8, 0], [.6, .15]], abs: [.0, .26, 2.2], glow: [1, .62, .05] }, // топаз, треугольник
    { sides: reg(6, .84, TAU / 12), crown: [[.72, 0], [.5, .11]], table: .42, pav: [[.8, 0], [.64, .13]], abs: [1.1, 2.9, .2], glow: [.62, .16, 1] },        // аметист, шестигранник
    { sides: [[.55, .74], [-.55, .74], [Math.PI - .55, .74], [Math.PI + .55, .74], [0, .7], [Math.PI, .7]], crown: [[.72, 0], [.45, .12]], table: .4, pav: [[.8, 0], [.6, .15]], abs: [2.6, .16, .3], glow: [.1, .95, .95] }, // аквамарин, маркиз
  ];
  const planes = c => {
    const out = [[0, 0, 1, c.table]], g = .07; c.sides.forEach(([a, d]) => out.push([Math.cos(a), Math.sin(a), 0, d]));
    for (const [list, s] of [[c.crown, 1], [c.pav, -1]]) list.forEach(([t, inset], k) => { const src = c.sides.map((q, i) => { if (!k || c.sides.length < 7 && !(k % 2)) return q; const n = c.sides[(i + 1) % c.sides.length]; return c.crown.length > 2 ? q : [q[0] + (c.sides.length > 7 ? TAU / 32 : .26), Math.min(q[1], n[1] ?? 1) * 1.0]; }); src.forEach(([a, d]) => { const st = Math.sin(t), ct = Math.cos(t); out.push([Math.cos(a) * st, Math.sin(a) * st, ct * s, d * st + g * ct + inset * .28 * ct]); }); });
    return out.slice(0, 64);
  };
  const FS = `precision highp float; uniform vec4 P[64]; uniform int cnt; uniform vec3 ab,glw; varying vec2 v;
  vec3 env(vec3 d){ vec3 c=mix(vec3(.05,.05,.08),vec3(.55,.6,.72),smoothstep(-.6,1.,d.z)*.8);
    c+=vec3(3.6)*smoothstep(.9,.97,dot(d,normalize(vec3(-.55,.65,.6)))); c+=vec3(2.2,2.,1.7)*smoothstep(.93,.98,dot(d,normalize(vec3(.75,.25,.6)))); c+=vec3(1.5,1.7,2.1)*smoothstep(.94,.985,dot(d,normalize(vec3(.1,-.8,.6))));
    c+=vec3(1.3)*smoothstep(.55,.95,sin(d.x*9.+1.)*sin(d.y*8.+.6))*step(.05,d.z); c*=mix(1.,.45,smoothstep(.93,.99,d.z)); return c; }
  bool hit(vec3 o,vec3 d,out float a,out vec3 na,out float b,out vec3 nb){ a=-1e5;b=1e5;na=nb=vec3(0,0,1); for(int i=0;i<64;i++){ if(i>=cnt)break; vec4 p=P[i]; float k=dot(p.xyz,d),q=p.w-dot(p.xyz,o); if(abs(k)<1e-6){if(q<0.)return false;continue;} float t=q/k; if(k<0.){if(t>a){a=t;na=p.xyz;}}else if(t<b){b=t;nb=p.xyz;} } return a<b; }
  float fres(float c,float r){float f=(1.-r)/(1.+r);f*=f;return f+(1.-f)*pow(1.-c,5.);}
  vec3 inside(vec3 o,vec3 d,float ior){ vec3 s=vec3(0),T=vec3(1); for(int i=0;i<7;i++){ float a,b;vec3 na,nb; if(!hit(o,d,a,na,b,nb))break; T*=exp(-ab*b*.62); o+=d*b; vec3 r=refract(d,-nb,ior); float F=1.; if(dot(r,r)>0.){F=fres(abs(dot(r,nb)),ior); s+=T*(1.-F)*env(r);} T*=F; d=reflect(d,nb); o-=nb*1e-4; } return s+T*env(d)*.5; }
  void main(){ vec3 o=vec3(v*1.12,4.),d=normalize(vec3(v*-.04,-1.)); float a,b;vec3 na,nb; if(!hit(o,d,a,na,b,nb)){gl_FragColor=vec4(0);return;} vec3 p=o+d*a; float F=fres(-dot(d,na),1.72); vec3 c;
    vec3 q=p-na*1e-3; c.r=inside(q,refract(d,na,1./1.70),1.70).r; c.g=inside(q,refract(d,na,1./1.735),1.735).g; c.b=inside(q,refract(d,na,1./1.78),1.78).b;
    c=c*1.35+glw*(.2+.16*(b-a)); c+=env(reflect(d,na))*F*1.25;
    float e=1.; for(int i=0;i<64;i++){ if(i>=cnt)break; float q2=P[i].w-dot(P[i].xyz,p); if(q2>1e-4) e=min(e,q2); } c+=(glw*.5+.3)*smoothstep(.014,.0,e)*.55;
    c=c/(1.+c*.28); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.18); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.8)),1.); }`;

  function trace() {
    const big = 640, cv = document.createElement('canvas'); cv.width = cv.height = big; const gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){v=p;gl_Position=vec4(p,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n), out = CUTS.map(c => { const ps = planes(c), f = new Float32Array(256); ps.forEach((p, i) => f.set(p, i * 4)); gl.uniform4fv(u('P'), f); gl.uniform1i(u('cnt'), ps.length); gl.uniform3fv(u('ab'), c.abs); gl.uniform3fv(u('glw'), c.glow); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      let from = cv; for (const s of [320, 176]) { const o = document.createElement('canvas'); o.width = o.height = s; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, s, s); from = o; } return from; });
    gl.getExtension('WEBGL_lose_context')?.loseContext(); return out;
  }
  const Z = 192, css = (g, a = 1) => `rgba(${g.map(v => v * 255 | 0).join()},${a})`;
  const sprite = f => { const c = document.createElement('canvas'); c.width = c.height = Z; f(c.getContext('2d')); return c.toDataURL(); };
  const gold = (g, y0, y1) => { const l = g.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, '#fff6cf'); l.addColorStop(.45, '#f6c04c'); l.addColorStop(.55, '#b8741a'); l.addColorStop(1, '#ffe08a'); return l; };
  const stone = (g, img, k = 1) => { g.save(); g.shadowColor = 'rgba(4,8,20,.65)'; g.shadowBlur = 9; g.shadowOffsetY = 6; const s = Z * .94 * k; g.drawImage(img, (Z - s) / 2, (Z - s) / 2 - 2, s, s); g.restore(); };
  function arrows(g) { g.save(); g.shadowColor = '#fff2b0'; g.shadowBlur = 16; g.fillStyle = gold(g, 70, 122); g.strokeStyle = '#4a2604'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 96); g.lineTo(50, 66); g.lineTo(44, 87); g.lineTo(148, 87); g.lineTo(142, 66); g.lineTo(184, 96); g.lineTo(142, 126); g.lineTo(148, 105); g.lineTo(44, 105); g.lineTo(50, 126); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  function make() {
    const imgs = trace(); if (!imgs) return null; const S = {};
    imgs.forEach((img, t) => {
      const c = CUTS[t].glow; S[t] = sprite(g => stone(g, img)); S[t + 'h'] = sprite(g => { stone(g, img); arrows(g); }); S[t + 'v'] = sprite(g => { stone(g, img); g.translate(Z / 2, Z / 2); g.rotate(Math.PI / 2); g.translate(-Z / 2, -Z / 2); arrows(g); });
      S[t + 'bomb'] = sprite(g => { const r = g.createRadialGradient(96, 96, 40, 96, 96, 95); r.addColorStop(0, css(c, .95)); r.addColorStop(1, css(c, 0)); g.fillStyle = r; g.fillRect(0, 0, Z, Z); g.save(); g.translate(96, 96); g.shadowColor = '#000a'; g.shadowBlur = 8; g.fillStyle = gold(g, -84, 84); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(-13, -66); g.lineTo(0, -92); g.lineTo(13, -66); g.fill(); } g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.arc(0, 0, 60, 0, TAU, true); g.fill(); g.restore(); g.save(); g.beginPath(); g.arc(96, 96, 61, 0, TAU); g.fillStyle = '#180b22'; g.fill(); g.clip(); g.restore(); stone(g, img, .66); });
    });
    S.orb = sprite(g => {
      const h = g.createRadialGradient(96, 96, 50, 96, 96, 95); h.addColorStop(0, 'rgba(255,240,190,.9)'); h.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = h; g.fillRect(0, 0, Z, Z); g.save(); g.beginPath(); g.arc(96, 96, 70, 0, TAU); g.clip();
      const k = g.createConicGradient(.4, 96, 96); ['#ff3b52', '#ff9d1f', '#ffe94d', '#36d66b', '#22d3ee', '#3b6bff', '#b044ff', '#ff3b52'].forEach((c, i) => k.addColorStop(i / 7, c)); g.fillStyle = k; g.fillRect(0, 0, Z, Z);
      g.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? '#fff' : '#000'; g.lineWidth = 7; g.beginPath(); g.ellipse(96, 96, 72, 12 + i * 8, i * .7, 0, TAU); g.stroke(); } g.globalCompositeOperation = 'source-over';
      const s = g.createRadialGradient(74, 66, 6, 96, 96, 72); s.addColorStop(0, 'rgba(255,255,255,.95)'); s.addColorStop(.28, 'rgba(255,255,255,.18)'); s.addColorStop(.7, 'rgba(20,0,60,.05)'); s.addColorStop(1, 'rgba(20,0,60,.7)'); g.fillStyle = s; g.fillRect(0, 0, Z, Z); g.restore();
      g.lineWidth = 7; g.strokeStyle = gold(g, 20, 170); g.beginPath(); g.arc(96, 96, 72, 0, TAU); g.stroke();
    });
    // песок: насыпь, которая закрывает клетку
    S.sand = sprite(g => { const l = g.createLinearGradient(0, 0, 0, Z); l.addColorStop(0, '#f2cf94'); l.addColorStop(1, '#b67f45'); g.fillStyle = l; g.fillRect(0, 0, Z, Z); for (let i = 0; i < 12; i++) { g.strokeStyle = i % 2 ? 'rgba(255,238,196,.55)' : 'rgba(110,66,26,.35)'; g.lineWidth = 5; g.beginPath(); for (let x = -5; x <= Z + 5; x += 8) g.lineTo(x, i * 17 + 4 + Math.sin(x * .045 + i * .8) * 6); g.stroke(); } for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,240,205,.4)' : 'rgba(96,58,24,.35)'; g.fillRect(Math.random() * Z, Math.random() * Z, 1.6, 1.6); } const e = g.createLinearGradient(0, 0, 0, Z); e.addColorStop(0, 'rgba(255,246,215,.75)'); e.addColorStop(.05, 'rgba(255,246,215,0)'); e.addColorStop(.93, 'rgba(70,36,8,0)'); e.addColorStop(1, 'rgba(70,36,8,.6)'); g.fillStyle = e; g.fillRect(0, 0, Z, Z); });
    return S;
  }
  window.GEMS = make(); window.GEM_RGB = CUTS.map(c => c.glow.map(v => 60 + v * 195 | 0).join());
})();
