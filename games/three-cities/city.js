// 3D-сцена города: рельеф, вода, небо, растения, жители, руины и анимация восстановления.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFS, TEX, FOLIAGE, NOISE, vnoise, rand, reseed } from './materials.js';
import { Builder, PLANS, house } from './buildings.js';

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = { value: 0 };

/* ---------- характер каждого города ---------- */
const sea1 = (x, z) => Math.max(x - 13 - Math.sin(z * .25) * 1.6 - Math.sin(z * .09) * 2, (z - 20 - Math.sin(x * .3) * 1.5) * .8);
const river = (x, z) => Math.abs((x * .5 + z * .87) - 26 - Math.sin(x * .12) * 2.5) - 4.5;
const THEMES = [
  { sun: [-.62, .42, .5], sunC: '#ffdcb0', sunI: 4.6, top: '#2c62b0', mid: '#8fb4d6', low: '#ffd3a0', haze: '#e6bd9c', fog: .005, env: .55, exp: .92,
    a: 'dune', b: 'dune', pave: 'paveW', tintA: '#ffffff', tintB: '#f2d3a4', rockC: '#b5794f', water: ['#22b5ae', '#0b4d66'], level: -.55,
    h(x, z) { const r = Math.hypot(x, z), d = ss(21, 62, r); let h = d * (Math.pow(1 - Math.abs(vnoise(x * 1.7 + 40, z * 2.6 + 90) * 2 - 1), 1.6) * 9 + 1); h += ss(85, 150, r) * (3 + vnoise(x * 1.1, z * 1.1) * 17) * ss(20, -40, z); const l = Math.hypot((x - 20) / 1.15, z - 8 + vnoise(x * 9, z * 9) * 1.5); return h * ss(8, 16, l) - ss(8.4, 4.5, l) * 2.2 + (vnoise(x * 8, z * 8) - .5) * .25 * ss(9, 12, l); } },
  { sun: [-.55, .52, .55], sunC: '#fff0d2', sunI: 4.6, top: '#2f74c4', mid: '#a9d2ee', low: '#ffe9cb', haze: '#c5dcea', fog: .0048, env: .7, exp: .82,
    a: 'soil', b: 'grass', pave: 'paveG', tintA: '#fff3dc', tintB: '#d9e6b0', rockC: '#a99a88', water: ['#25b3bd', '#0a4378'], level: -.6,
    h(x, z) { const s = sea1(x, z), r = Math.hypot(x, z); let h = (vnoise(x * 7, z * 7) - .5) * .4 + ss(20, 50, r) * vnoise(x * 2, z * 2) * 7 + ss(60, 130, r) * vnoise(x * 1.3 + 60, z * 1.3) * 34; h = h * ss(1, -14, s) - ss(-1.5, 5, s) * 4.5; const m = Math.hypot(x - 17.5, z - 5); return Math.max(h, 1.3 - Math.pow(m / 4.2, 2) * 2.2); } },
  { sun: [.6, .5, .45], sunC: '#ffe2b0', sunI: 5, top: '#2b6ab6', mid: '#b7d3e4', low: '#ffe2b5', haze: '#d8d6c0', fog: .0052, env: .65, exp: .86,
    a: 'soil', b: 'grass', pave: 'paveG', tintA: '#ffeccb', tintB: '#e6eab2', rockC: '#a3917a', water: ['#3f9a8c', '#12454a'], level: -.7,
    h(x, z) { const r = Math.hypot(x, z), s = river(x, z); let h = (vnoise(x * 7, z * 7) - .5) * .4 + ss(20, 60, r) * vnoise(x * 2.4, z * 2.4) * 10 + ss(70, 140, r) * vnoise(x * 1.3, z * 1.3 + 50) * 26; h += ss(12.5, 8.6, Math.hypot(x + .5, (z + 7) * .92)) * 2.2; h *= ss(-1, 7, s); return h - ss(1.5, -3, s) * 2.6; } },
];

/* ---------- обрезка зданий: руины и рост вверх ---------- */
const CUT_GLSL = `
uniform float uCut,uJag,uRuin,uGlow; varying vec3 vL;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h31(vec3(i,1.)),h31(vec3(i+vec2(1,0),1.)),f.x),mix(h31(vec3(i+vec2(0,1),1.)),h31(vec3(i+1.,1.)),f.x),f.y);}
float cutLine(){return uCut+(vn(vL.xz*.42+3.7)*2.-1.)*uJag+(h31(floor(vL*vec3(1.9,2.7,1.9)))-.5)*.55*min(1.,uJag);}
`;
function cuttable(mat, uni) {
  const m = mat.clone(); m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
    s.fragmentShader = CUT_GLSL + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat cl=cutLine(); if(vL.y>cl) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float lum=dot(diffuseColor.rgb,vec3(.35,.5,.15)); float grime=vn(vL.xz*1.3+vL.y*.9);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(lum)*vec3(.92,.8,.66),vec3(.36,.29,.21),grime*.55),uRuin*.8);
        if(!gl_FrontFacing) diffuseColor.rgb=mix(diffuseColor.rgb*.55,vec3(.2,.15,.11),.5);
        diffuseColor.rgb*=mix(.72,1.,smoothstep(-.2,1.1,vL.y));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-uRuin; totalEmissiveRadiance+=vec3(1.,.55,.14)*uGlow*7.*smoothstep(1.1,0.,cl-vL.y);');
  };
  m.customProgramCacheKey = () => 'cut'; return m;
}
function cutDepth(uni) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = CUT_GLSL + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vL.y>cutLine()) discard;'); };
  m.customProgramCacheKey = () => 'cutDepth'; return m;
}
const matCache = {}; const material = k => matCache[k] ||= DEFS[k].make();

/* ---------- растения ---------- */
function sway(m, k) { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; transformed.xz+=vec2(sin(uT*1.3+ph+position.y),cos(uT*1.1+ph+position.x*2.))*${k}*max(0.,position.y);`); }; m.customProgramCacheKey = () => 'sway' + k; return m; }
function crown(count, shape, size) { // облако карточек с листвой, нормали наружу
  const list = [], v = new THREE.Vector3();
  for (let i = 0; i < count; i++) { const g = new THREE.PlaneGeometry(size, size), th = rand() * 6.28, t = rand(), c = shape(t, th), N = c.n.normalize(); g.rotateZ(rand() * 6.28 * (c.up ? .06 : 1)); g.lookAt(v.set(N.x + (rand() - .5) * .9, N.y + (rand() - .5) * .9, N.z + (rand() - .5) * .9)); g.translate(c.p.x, c.p.y, c.p.z); const a = g.attributes.normal; for (let j = 0; j < 4; j++) a.setXYZ(j, N.x, N.y, N.z); list.push(g); }
  return mergeGeometries(list);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SPECIES = {
  cypress: () => ({ trunk: new THREE.CylinderGeometry(.06, .1, .8, 6).translate(0, .4, 0), crown: crown(150, (t, a) => { const r = Math.pow(Math.sin(Math.min(1, t * 1.02 + .08) * Math.PI), .7) * .46 * (1 - t * .45); return { p: V(Math.sin(a) * r, .35 + t * 3.7, Math.cos(a) * r), n: V(Math.sin(a), .35, Math.cos(a)), up: 1 }; }, .55), leaf: 'cypress' }),
  pine: () => ({ trunk: new THREE.CylinderGeometry(.09, .16, 2.9, 7).translate(0, 1.45, 0), crown: crown(150, (t, a) => { const r = Math.sqrt(t) * 1.45; return { p: V(Math.sin(a) * r, 2.95 + (1 - t) * .85 + (rand() - .5) * .22, Math.cos(a) * r), n: V(Math.sin(a) * t, 1.1, Math.cos(a) * t) }; }, .72), leaf: 'cypress' }),
  olive: () => ({ trunk: new THREE.CylinderGeometry(.09, .17, 1.2, 7).translate(0, .6, 0), crown: crown(110, (t, a) => { const y = t * 2 - 1, r = Math.sqrt(1 - y * y); return { p: V(Math.sin(a) * r * .95, 1.6 + y * .68, Math.cos(a) * r * .95), n: V(Math.sin(a) * r, y + .4, Math.cos(a) * r) }; }, .66), leaf: 'olive' }),
  bush: () => ({ trunk: new THREE.CylinderGeometry(.03, .03, .1, 4), crown: crown(46, (t, a) => { const y = t, r = Math.sqrt(1 - y * y) * .5; return { p: V(Math.sin(a) * r, y * .42 + .06, Math.cos(a) * r), n: V(Math.sin(a) * r, y + .4, Math.cos(a) * r) }; }, .42), leaf: 'leaf' }),
  palm: () => {
    const curve = new THREE.CatmullRomCurve3([V(0, -.2, 0), V(.16, 1.2, 0), V(.2, 2.5, 0), V(.12, 3.8, 0)]), trunk = new THREE.TubeGeometry(curve, 14, .13, 8), f = [];
    for (let i = 0; i < 17; i++) { const g = new THREE.PlaneGeometry(2.1, .62, 8, 2), P = g.attributes.position, lift = i < 9 ? .75 : .15, L = i < 9 ? 1 : .9; for (let j = 0; j < P.count; j++) { const x = (P.getX(j) + 1.05) * L, z = P.getY(j); P.setXYZ(j, x * .93, x * lift - x * x * .52 - Math.abs(z) * .5, z); } g.rotateY(i * 2.399); g.translate(.12, 3.8, 0); f.push(g); }
    const g = mergeGeometries(f); g.computeVertexNormals(); const a = g.attributes.normal; for (let j = 0; j < a.count; j++) a.setXYZ(j, a.getX(j) * .3, .95, a.getZ(j) * .3); return { trunk, crown: g, leaf: 'frond' };
  },
};
const speciesCache = {};
function plant(type, spots) {
  const sp = speciesCache[type] ||= SPECIES[type](), g = new THREE.Group(), k = spots.length;
  const wood = new THREE.MeshStandardMaterial({ color: type === 'palm' ? '#a37a4e' : '#6b4a31', roughness: .95, map: TEX.rock().map }), leaf = sway(new THREE.MeshStandardMaterial({ map: FOLIAGE[sp.leaf](), alphaTest: .45, side: THREE.DoubleSide, roughness: .8, emissive: '#1c2a08', emissiveIntensity: .35 }), type === 'cypress' ? .012 : .02);
  const a = new THREE.InstancedMesh(sp.trunk, wood, k), b = new THREE.InstancedMesh(sp.crown, leaf, k), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  g.grow = p => { spots.forEach((s, i) => { m.compose(V(s.x, s.y, s.z), q.setFromAxisAngle(V(0, 1, 0), s.a ??= rand() * 6.28), V(1, 1, 1).multiplyScalar(Math.max(.0001, s.s * (s.i == null ? 1 : ss(0, 1, p[s.i]))))); a.setMatrixAt(i, m); b.setMatrixAt(i, m); }); a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; };
  spots.forEach((s, i) => b.setColorAt(i, c.setHSL(.22 + rand() * .06, .15, .72 + rand() * .22).multiplyScalar(type === 'palm' ? 1.9 : 1.15))); for (const o of [a, b]) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; g.add(o); } return g;
}

/* ---------- рельеф и вода ---------- */
function polar(rings, segs, R, f) {
  const P = [], I = [], E = []; for (let i = 0; i <= rings; i++) { const r = R * Math.pow(i / rings, 2.1); for (let j = 0; j < segs; j++) { const a = j / segs * 6.28318 + i * .02, x = Math.sin(a) * r, z = Math.cos(a) * r, o = f(x, z); P.push(x, o[0], z); E.push(o[1]); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * segs + j, b = i * segs + (j + 1) % segs, c = a + segs, d = b + segs; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function pathMask(plan, th) {
  const n = 512, W = 64, d = new Uint8Array(n * n * 4), c = [1, 3.2];
  const seg = plan.map(p => { const fx = p.x + Math.sin(p.ry) * p.r * .45, fz = p.z + Math.cos(p.ry) * p.r * .45; return [c[0], c[1], fx, fz]; });
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const X = (x / n - .5) * W, Z = (y / n - .5) * W; let v = ss(6.4, 4.6, Math.hypot(X - c[0], Z - c[1]));
    seg.forEach(([a, b, e, f], k) => { const dx = e - a, dz = f - b, t = Math.min(1, Math.max(0, ((X - a) * dx + (Z - b) * dz) / (dx * dx + dz * dz))), D = Math.hypot(X - a - dx * t + Math.sin(t * 6) * .4, Z - b - dz * t); v = Math.max(v, ss(1.9, .9, D)); const p = plan[k], q = Math.hypot(X - p.x, Z - p.z); if (!p.on) v = Math.max(v, ss(p.r * 1.05, p.r * .75, q)); });
    d[i] = d[i + 1] = d[i + 2] = v * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
let noiseTex; const getNoise = () => { if (noiseTex) return noiseTex; const d = new Uint8Array(512 * 512 * 4); for (let i = 0; i < NOISE.length; i++) { d[i * 4] = NOISE[i] * 255; d[i * 4 + 1] = NOISE[(i + 7777) % NOISE.length] * 255; d[i * 4 + 2] = NOISE[(i * 3) % NOISE.length] * 255; d[i * 4 + 3] = 255; } noiseTex = new THREE.DataTexture(d, 512, 512); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex; };
function terrain(th, plan) {
  const A = TEX[th.a](), B = TEX[th.b](), Pv = TEX[th.pave](), m = new THREE.MeshStandardMaterial({ roughness: .95, normalMap: A.normalMap, normalScale: new THREE.Vector2(.8, .8) });
  const g = polar(150, 220, 170, (x, z) => [th.h(x, z), 0]), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) * .16; uv[i * 2 + 1] = P.getZ(i) * .16; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: A.map }, tB: { value: B.map }, tP: { value: Pv.map }, tPn: { value: Pv.normalMap }, tM: { value: pathMask(plan, th) }, tN: { value: getNoise() }, cA: { value: new THREE.Color(th.tintA) }, cB: { value: new THREE.Color(th.tintB) }, cR: { value: new THREE.Color(th.rockC) }, uW: { value: th.level }, same: { value: th.a === th.b ? 1 : 0 } });
    s.vertexShader = 'varying vec3 vP; varying vec3 vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vNw=normal;');
    s.fragmentShader = 'uniform sampler2D tA,tB,tP,tPn,tM,tN; uniform vec3 cA,cB,cR; uniform float uW,same; varying vec3 vP; varying vec3 vNw; float pv;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec2 w=vP.xz; vec3 no=texture2D(tN,w*.021).rgb; float big=texture2D(tN,w*.0045+.3).r;
        vec3 a=mix(texture2D(tA,w*.16).rgb,texture2D(tA,w*.043).rgb,.35)*cA*mix(.8,1.15,no.r), b=mix(texture2D(tB,w*.21).rgb,texture2D(tB,w*.05).rgb,.4)*cB*mix(.75,1.2,no.g);
        vec3 c=mix(a,b,smoothstep(.36,.6,no.b*.55+big*.45+smoothstep(14.,40.,length(w))*.2));
        c=mix(c,cR*mix(.6,1.1,no.r)*.6,smoothstep(.8,.6,normalize(vNw).y)*(1.-same*.7));
        pv=smoothstep(.35,.62,texture2D(tM,w/64.+.5).r+(no.g-.5)*.5); if(max(abs(w.x),abs(w.y))>31.) pv=0.;
        c=mix(c,texture2D(tP,w*.17).rgb*mix(.85,1.1,no.r),pv);
        float wet=smoothstep(uW+.45,uW+.05,vP.y); c*=mix(1.,.5,wet); diffuseColor.rgb*=c;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(pv>.01){vec3 pn=texture2D(tPn,vP.xz*.17).xyz*2.-1.; pn.xy*=1.1; normal=normalize(mix(normal,normalize(tbn*pn),pv));}');
  };
  m.customProgramCacheKey = () => 'ground'; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = false; return o;
}
function water(th) {
  const g = polar(110, 160, 170, (x, z) => [0, th.level - th.h(x, z)]), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) * .1; uv[i * 2 + 1] = P.getZ(i) * .1; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.MeshPhysicalMaterial({ roughness: .09, metalness: 0, transparent: true, normalMap: TEX.plaster().normalMap, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: 1.3 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: time, tN: { value: getNoise() }, c1: { value: new THREE.Color(th.water[0]) }, c2: { value: new THREE.Color(th.water[1]) } });
    s.vertexShader = 'attribute float aD; varying float vD; varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD; vP=position;');
    s.fragmentShader = 'uniform float uT; uniform sampler2D tN; uniform vec3 c1,c2; varying float vD; varying vec3 vP;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `if(vD<-.25) discard; float n1=texture2D(tN,vP.xz*.05+uT*.006).r, n2=texture2D(tN,vP.xz*.16-uT*.012).g;
        vec3 wc=mix(c1,c2,smoothstep(0.,3.,vD+n1*.8-.4)); float foam=smoothstep(.72,.9,n2*.55+.55*smoothstep(.5,.0,vD)+.1*sin(vD*11.-uT*1.4)*smoothstep(.9,.1,vD));
        diffuseColor.rgb=mix(wc,vec3(.95),foam*.8); diffuseColor.a=max(smoothstep(-.05,.9,vD)*.94,foam*.85*smoothstep(-.2,.05,vD));`)
      .replace('#include <normal_fragment_maps>', `vec2 q=vP.xz; float e=.35;
        #define WH(o) (texture2D(tN,(q+o)*.045+vec2(uT*.007,uT*.004)).r*1.4+texture2D(tN,(q+o)*.13-vec2(uT*.011,-uT*.008)).g*.55)
        float h0=WH(vec2(0)); vec3 wn=normalize(vec3(h0-WH(vec2(e,0)),.62,h0-WH(vec2(0,e)))); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`);
  };
  m.customProgramCacheKey = () => 'water'; const o = new THREE.Mesh(g, m); o.position.y = th.level; o.receiveShadow = true; return o;
}
function skyDome(th) {
  return new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(th.top) }, b: { value: new THREE.Color(th.mid) }, c: { value: new THREE.Color(th.low) }, hz: { value: new THREE.Color(th.haze) }, s: { value: new THREE.Vector3(...th.sun).normalize() }, sc: { value: new THREE.Color(th.sunC) }, tN: { value: getNoise() }, uT: time },
    vertexShader: 'varying vec3 d; void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b,c,hz,s,sc; uniform sampler2D tN; uniform float uT; varying vec3 d; void main(){vec3 v=normalize(d); float y=max(v.y,0.);
      vec3 k=mix(hz,c,smoothstep(0.,.06,y)); k=mix(k,b,smoothstep(.04,.24,y)); k=mix(k,a,smoothstep(.16,.75,y)); float m=max(dot(v,s),0.); k+=sc*(pow(m,900.)*18.+pow(m,40.)*.35+pow(m,6.)*.16);
      vec2 q=v.xz/(v.y+.18)*.11; float n=texture2D(tN,q+uT*.0004).r*.65+texture2D(tN,q*2.7-uT*.0006).g*.35; float cl=smoothstep(.5,.78,n)*smoothstep(.03,.2,v.y);
      k=mix(k,mix(vec3(1.)*.95,sc,.35)*(1.05-.35*smoothstep(.6,.9,n))+sc*pow(m,8.)*.4,cl*.8); if(v.y<0.)k=mix(hz,hz*vec3(.55,.45,.36),smoothstep(0.,-.25,v.y)); gl_FragColor=vec4(k,1.);}` }));
}

/* ---------- кадр: затенение в углах, свечение, цвет ---------- */
class ScenePass extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType }); const vs = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const lin = `uniform sampler2D tD; uniform vec2 nf; float lin(vec2 u){float z=texture2D(tD,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}`;
    this.q1 = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tD: { value: this.rt.depthTexture }, nf: { value: new THREE.Vector2() }, t: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `varying vec2 vUv; uniform vec2 t,px; ${lin}
      vec3 pos(vec2 u){return vec3((u*2.-1.)*t,-1.)*lin(u);}
      void main(){ vec3 p=pos(vUv); if(-p.z>150.){gl_FragColor=vec4(1.);return;}
        vec3 r=pos(vUv+vec2(px.x,0)),l=pos(vUv-vec2(px.x,0)),u=pos(vUv+vec2(0,px.y)),d=pos(vUv-vec2(0,px.y));
        vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d; vec3 n=normalize(cross(dx,dy));
        float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.; const int K=${touch ? 9 : 16};
        for(int i=0;i<K;i++){ float a=(float(i)+ign)*2.39996, f=(float(i)+.5)/float(K), R=mix(.12,2.1,f*f); vec2 o=vec2(cos(a),sin(a))*R/(t*-p.z)*.5; vec3 v=pos(vUv+o)-p; float q=dot(v,v); s+=max(0.,dot(v,n)-.02*-p.z*.06-.015)/(q+.05)*smoothstep(7.,1.,q); }
        gl_FragColor=vec4(pow(max(0.,1.-s*1.5/float(K)),1.35)); }` }));
    this.q2 = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tD: { value: this.rt.depthTexture }, tC: { value: this.rt.texture }, tA: { value: this.ao.texture }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, ex: { value: 1 } }, vertexShader: vs, fragmentShader: `varying vec2 vUv; uniform sampler2D tC,tA; uniform vec2 px; uniform float ex; ${lin}
      void main(){ vec3 c=texture2D(tC,vUv).rgb; float z=lin(vUv),s=0.,w=0.; for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 u=vUv+vec2(x,y)*px; float k=1./(.02+abs(lin(u)-z)/(z*.012)); k=min(k,8.); s+=texture2D(tA,u).r*k; w+=k;} float a=s/w;
        c*=mix(vec3(.2,.13,.16),vec3(1.),mix(a,1.,smoothstep(70.,140.,z))); c*=ex; float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.12); vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; gl_FragColor=vec4(max(c,0.),1.); }` }));
  }
  setSize(w, h) { this.rt.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.q2.material.uniforms.px.value.set(2 / w, 2 / h); this.q1.material.uniforms.px.value.set(1 / w, 1 / h); }
  render(r, write) {
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera); const c = this.camera, t = Math.tan(c.fov * Math.PI / 360), a = this.q1.material.uniforms, b = this.q2.material.uniforms;
    a.nf.value.set(c.near, c.far); b.nf.value.set(c.near, c.far); a.t.value.set(t * c.aspect, t); r.setRenderTarget(this.ao); this.q1.render(r); r.setRenderTarget(write); this.q2.render(r);
  }
}

/* ---------- сборка города ---------- */
function makeCity(k, renderer) {
  reseed(101 + k * 977); const th = THEMES[k], plan = PLANS[k], scene = new THREE.Scene(), sky = skyDome(th); scene.add(sky); scene.fog = new THREE.FogExp2(th.haze, th.fog);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(skyDome(th)); scene.environment = pm.fromScene(es, .02, 1, 400).texture; pm.dispose();
  const sun = new THREE.DirectionalLight(th.sunC, th.sunI); sun.position.set(...th.sun).normalize().multiplyScalar(70); sun.castShadow = true; const q = touch ? 2048 : 4096; sun.shadow.mapSize.set(q, q); Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 10, far: 140 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 2.5; scene.add(sun, new THREE.HemisphereLight(th.top, th.rockC, .35));
  scene.add(terrain(th, plan), water(th));
  const spots = {}, addSpot = (t, s) => (spots[t] ||= []).push(s), wet = (x, z) => th.h(x, z) < th.level + .3;
  const builders = plan.map(() => new Builder()), items = [];
  // рядовая застройка вокруг памятников
  const taken = [];
  for (let t = 0; t < 2600 && taken.length < 62; t++) {
    const a = rand() * 6.283, r = 9 + Math.sqrt(rand()) * 20, x = Math.sin(a) * r, z = Math.cos(a) * r; if (wet(x, z) || Math.hypot(x - 1, z - 3.2) < 7.5 || z > 14) continue;
    let near = 0, best = 1e9, bad = false; plan.forEach((p, i) => { const c = Math.cos(p.ry), s = Math.sin(p.ry), lx = (x - p.x) * c - (z - p.z) * s, lz = (x - p.x) * s + (z - p.z) * c, D = Math.hypot(Math.max(0, Math.abs(lx) - (p.on || 0)), lz); if (D < p.r + .9) bad = true; if (D - p.r < best) { best = D - p.r; near = i; } if (!p.on) { const dx = p.x - 1, dz = p.z - 3.2, tt = Math.min(1, Math.max(0, ((x - 1) * dx + (z - 3.2) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - 1 - dx * tt, z - 3.2 - dz * tt) < 2.6) bad = true; } });
    if (bad || taken.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.05)) continue; taken.push([x, z]); const p = plan[near], c = Math.cos(p.ry), s = Math.sin(p.ry), lx = (x - p.x) * c - (z - p.z) * s, lz = (x - p.x) * s + (z - p.z) * c, face = Math.atan2(1 - x, 3.2 - z), base = th.h(x, z) - th.h(p.x, p.z);
    house(builders[near], k, lx, base, lz, Math.round(face / .7854) * .7854 * .6 + face * .4 - p.ry);
    if (rand() < .55 && z < 9) addSpot(k ? (rand() < .5 ? 'cypress' : 'olive') : 'palm', { x: x + 1.7, y: th.h(x + 1.7, z + 1), z: z + 1, s: .7 + rand() * .4, i: near }); addSpot('bush', { x: x - 1.6, y: th.h(x - 1.6, z + 1.2), z: z + 1.2, s: .8 + rand() * .7, i: near });
  }
  const hs = builders.map((b, i) => { const p = plan[i], save = b.height; b.height = 0; p.f(b); return { h: b.height, all: Math.max(save, b.height) }; });
  plan.forEach((p, i) => {
    const b = builders[i], g = new THREE.Group(); g.position.set(p.x, th.h(p.x, p.z), p.z); g.rotation.y = p.ry; scene.add(g);
    const uni = { uCut: { value: 0 }, uJag: { value: 0 }, uRuin: { value: 1 }, uGlow: { value: 0 } }, depth = cutDepth(uni);
    for (const part of b.build()) { const m = new THREE.Mesh(part.geometry, cuttable(material(part.mat), uni)); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; g.add(m); }
    const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.42, 0), material('rock'), 90), m4 = new THREE.Matrix4(), base = m4.clone(), L = p.on || p.r * .8; rubble.castShadow = rubble.receiveShadow = true; rubble.frustumCulled = false;
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(.8, .45, .5), material(k ? 'marble' : 'sand'), 46); blocks.castShadow = blocks.receiveShadow = true; blocks.frustumCulled = false;
    for (const [mesh, cnt] of [[rubble, 90], [blocks, 46]]) for (let j = 0; j < cnt; j++) { const a = rand() * 6.283, r = Math.sqrt(rand()), x = Math.sin(a) * r * L, z = Math.cos(a) * r * (p.on ? 2.5 : L), s = .45 + rand() * rand() * 2.1; m4.compose(V(x, .1 + rand() * .35 + (1 - r) * .5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * .8 * (mesh === blocks ? 1 : 6), rand() * 6, rand() * .7)), V(s, s * (.6 + rand() * .5), s)); mesh.setMatrixAt(j, m4); }
    g.add(rubble, blocks); const cs = Math.cos(p.ry), sn = Math.sin(p.ry), toW = (x, z) => [p.x + x * cs + z * sn, p.z - x * sn + z * cs];
    (b.trees || []).forEach(t => { const [x, z] = toW(t.x, t.z); addSpot(t.type, { x, y: g.position.y + .2, z, s: t.s, i }); });
    let jet, beam; if (b.fountain) { const n = 420, A = new Float32Array(n * 3); for (let j = 0; j < n; j++) { A[j * 3] = rand(); A[j * 3 + 1] = rand(); A[j * 3 + 2] = rand(); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(A, 3)); jet = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, up: { value: 0 } }, vertexShader: 'uniform float uT,up; varying float o; void main(){float t=fract(position.x+uT*.75),a=floor(position.y*10.)*.6283+(position.z-.5)*.14; float R=t*1.55; vec3 p=vec3(sin(a)*R,2.95+t*2.5-t*t*4.6,cos(a)*R); vec4 m=modelViewMatrix*vec4(p,1.); o=up*(1.-t*.5); gl_PointSize=95./-m.z*(1.+t); gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float o; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.95,1.,1.)*1.1,smoothstep(.5,.1,d)*.55*o);}' })); jet.frustumCulled = false; g.add(jet); }
    if (b.beam) { const c = new THREE.CylinderGeometry(.2, 2.6, 26, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 13); beam = new THREE.Mesh(c, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { up: { value: 0 } }, vertexShader: 'varying float z; void main(){z=position.z/26.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float up; varying float z; void main(){gl_FragColor=vec4(1.,.85,.5,pow(1.-z,2.)*.16*up);}' })); beam.position.y = 13; g.add(beam); }
    const cut = p.cut ?? Math.min(2.6, 1.3 + hs[i].h * .12); items.push({ p, g, uni, rubble, blocks, jet, beam, full: hs[i].all + 2, top: hs[i].h, cut, v: -1, anchor: V(p.x, g.position.y, p.z) });
  });
  // природа вокруг
  for (let t = 0; t < 420; t++) { const a = rand() * 6.283, r = 24 + rand() * rand() * 58, x = Math.sin(a) * r, z = Math.cos(a) * r; if (wet(x, z) || (z > 15 && Math.abs(x) < 34) || (k === 2 && z < -14 && z > -27 && Math.abs(x) < 20)) continue; if (k === 0 ? rand() < .7 : rand() < .15) continue; addSpot(k === 0 ? 'palm' : ['cypress', 'olive', k === 2 ? 'pine' : 'olive', 'bush'][rand() * 4 | 0], { x, y: th.h(x, z), z, s: .9 + rand() * .7 }); }
  if (k === 0) for (let i = 0; i < 26; i++) { const a = rand() * 6.283, r = 8.6 + rand() * 2.6, x = 20 + Math.sin(a) * r * 1.15, z = 8 + Math.cos(a) * r; if (x < 13 || wet(x, z)) continue; addSpot(i % 3 ? 'palm' : 'bush', { x, y: th.h(x, z), z, s: .9 + rand() * .6 }); }
  const plants = Object.entries(spots).map(([t, s]) => { const g = plant(t, s); scene.add(g); return g; });
  const progress = plan.map(() => 0);
  const set = (i, v) => { const o = items[i]; if (o.v === v) return; o.v = v; progress[i] = v; const u = o.uni; u.uCut.value = v >= 1 ? 1e3 : o.cut + (o.full - o.cut) * v; u.uJag.value = v >= 1 ? 0 : (o.p.cut ? .5 : 1.5) * (1 - v * .75); u.uRuin.value = 1 - ss(0, .35, v); u.uGlow.value = ss(0, .06, v) * (1 - ss(.9, 1, v)); const s = 1 - ss(.05, .5, v); o.rubble.visible = o.blocks.visible = s > .01; o.rubble.position.y = o.blocks.position.y = (s - 1) * 1.8; if (o.jet) o.jet.material.uniforms.up.value = ss(.8, 1, v); if (o.beam) o.beam.material.uniforms.up.value = ss(.9, 1, v); };
  plan.forEach((_, i) => set(i, 0)); plants.forEach(p => p.grow(progress));

  // жители
  const body = new THREE.LatheGeometry([[0, 0], [.2, 0], [.17, .25], [.12, .55], [.15, .66], [.06, .74], [0, .75]].map(a => new THREE.Vector2(...a)), 10), head = new THREE.SphereGeometry(.105, 10, 8).translate(0, .83, 0), folk = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: .9 }), 40), heads = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: '#b98260', roughness: .8 }), 40); folk.castShadow = true; folk.frustumCulled = heads.frustumCulled = false; scene.add(folk, heads);
  const robes = ['#c23b2e', '#f0e4c8', '#1f7f8b', '#d99a2b', '#6b3f8f', '#33507f', '#ece0cc'].map(c => new THREE.Color(c)), people = Array.from({ length: 40 }, (_, i) => { folk.setColorAt(i, robes[i % 7]); return { to: i % 5, o: rand() * 100, s: .35 + rand() * .35, dx: (rand() - .5) * 2.2, dz: (rand() - .5) * 2.2 }; });
  // птицы
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.2, 1, 0, -.1, 0, 0, .25, -1, 0, -.1, 0, 0, -.2], 3)); const birds = new THREE.InstancedMesh(wing, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: time }, vertexShader: 'uniform float uT; void main(){vec3 p=position; p.y+=abs(p.x)*sin(uT*7.+instanceMatrix[3].x)*.55; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(vec3(.09,.07,.08),1.);}' }), 11); birds.frustumCulled = false; scene.add(birds);
  // лодки
  const boats = []; if (k) for (let i = 0; i < 3; i++) { const g = new THREE.Group(), hull = new THREE.SphereGeometry(1, 18, 10, 0, 6.3, 1.57, 1.57); hull.scale(.55, .5, 1.7); const mk = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; }; mk(hull, new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: .7, side: THREE.DoubleSide })); mk(new THREE.CylinderGeometry(.54, .54, .06, 20).scale(1, 1, 3), material('wood')).position.y = -.06; mk(new THREE.CylinderGeometry(.04, .05, 3), material('wood')).position.y = 1.4; const s = new THREE.PlaneGeometry(1.9, 1.9, 8, 8), P = s.attributes.position; for (let j = 0; j < P.count; j++) P.setZ(j, Math.cos(P.getX(j) * 1.4) * .4 * (1 - Math.abs(P.getY(j)) * .3)); s.computeVertexNormals(); const sm = material(i % 2 ? 'cloth2' : 'cloth').clone(); sm.side = THREE.DoubleSide; mk(s, sm).position.y = 1.75; scene.add(g); boats.push(g); }
  // искры восстановления
  const SN = 700, sp = new Float32Array(SN * 3); for (let i = 0; i < SN * 3; i++) sp[i] = rand(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { v: { value: 0 }, y: { value: 1 }, r: { value: 5 }, uT: time }, vertexShader: 'uniform float v,y,r,uT; varying float o; void main(){float t=fract(position.y+uT*.55); float a=position.x*6.283+uT*.7; float R=r*(.75+.4*position.z); vec3 p=vec3(sin(a)*R,y*v*(.7+.3*position.z)+t*3.5,cos(a)*R); vec4 m=modelViewMatrix*vec4(p,1.); o=(1.-t)*smoothstep(0.,.05,v)*smoothstep(1.,.9,v); gl_PointSize=(60.+90.*position.z)/-m.z*(1.-t*.6); gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float o; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.72,.28)*3.,smoothstep(.5,0.,d)*o);}' })); sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);

  const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0); let anim = null;
  return {
    scene, items, exp: th.exp,
    setBuilt(built) { anim = null; sparks.visible = false; items.forEach((_, i) => set(i, built.includes(i) ? 1 : 0)); plants.forEach(p => p.grow(progress)); },
    restore(i) { if (calm) { set(i, 1); plants.forEach(p => p.grow(progress)); return; } anim = { i, t: 0 }; sparks.position.copy(items[i].g.position); sparks.material.uniforms.y.value = items[i].top; sparks.material.uniforms.r.value = items[i].p.r * .8; sparks.visible = true; },
    update(dt, t) {
      if (anim) { anim.t += dt / 3.6; const v = Math.min(1, anim.t); set(anim.i, v); sparks.material.uniforms.v.value = v; plants.forEach(p => p.grow(progress)); if (v >= 1) { anim = null; sparks.visible = false; } }
      const done = items.map((o, i) => o.v >= 1 && !(k === 1 && i === 1) && !o.p.on ? i : -1).filter(i => i >= 0);
      people.forEach((o, i) => { const live = i < done.length * 8; if (live) { const p = plan[done[i % done.length]], ex = p.x + Math.sin(p.ry) * p.r * .95, ez = p.z + Math.cos(p.ry) * p.r * .95, cx = 1, cz = 3.2, L = Math.hypot(ex - cx, ez - cz), c = (t * o.s + o.o) % (L * 2), f = (c < L ? c : L * 2 - c) / L, x = cx + (ex - cx) * f + o.dx, z = cz + (ez - cz) * f + o.dz, a = Math.atan2(ex - cx, ez - cz) + (c < L ? 0 : Math.PI); m4.compose(V(x, th.h(x, z) + .05 + Math.abs(Math.sin(t * o.s * 14 + i)) * .04, z), Q.setFromAxisAngle(Y, a), V(1.15, 1.15, 1.15)); } else m4.makeScale(0, 0, 0); folk.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); }); folk.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 11; i++) { const a = t * .12 + i * .09 + (i % 3) * .05, r = 17 + (i % 4) * 1.6; m4.compose(V(Math.sin(a) * r, 19 + (i % 5) * .8 + Math.sin(t * .4 + i), Math.cos(a) * r - 6), Q.setFromAxisAngle(Y, a + 1.57), V(.55, .55, .55)); birds.setMatrixAt(i, m4); } birds.instanceMatrix.needsUpdate = true;
      boats.forEach((g, i) => { const s = Math.sin(t * .035 + i * 2.1); if (k === 1) { g.position.set(24 + i * 6 + s * 2, th.level + .22 + Math.sin(t + i) * .06, -8 + i * 9 + s * 5); g.rotation.set(0, .3 + i, Math.sin(t * .8 + i) * .05); } else { const x = -16 + i * 15 + s * 6, z = (26 + Math.sin(x * .12) * 2.5 - x * .5) / .87; g.position.set(x, th.level + .22 + Math.sin(t + i) * .04, z); g.rotation.set(0, 2.1, Math.sin(t * .8 + i) * .04); g.scale.setScalar(.8); } });
      const beam = items.find(o => o.beam); if (beam) beam.beam.rotation.y = t * .5;
    },
  };
}

/* ---------- внешний интерфейс для игры ---------- */
const canvas = document.getElementById('city'); let renderer, composer, pass, bloom, camera, controls, cur = null, running = false, last = 0, slow = 0, ratio = 1, fit = 1; const cities = [], onFrame = [];
function init() {
  renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; ratio = Math.min(devicePixelRatio, touch ? 1.6 : 1.75);
  camera = new THREE.PerspectiveCamera(32, 1, 2, 700); controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: .06, enablePan: false, minPolarAngle: .75, maxPolarAngle: 1.4, autoRotate: !calm, autoRotateSpeed: .22, rotateSpeed: .5 });
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); pass = new ScenePass(null, camera); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .26, .7, 1.05); composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass());
  addEventListener('resize', resize); resize(true);
}
function resize(first) {
  const w = innerWidth, h = innerHeight, tall = w / h < .8; camera.aspect = w / h; camera.fov = tall ? 40 : 32; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
  const t = Math.tan(camera.fov * Math.PI / 360), d = Math.max(17.5 / t, (tall ? 13 : 20) / (t * camera.aspect)); controls.minDistance = d * .45; controls.maxDistance = d * 1.3; controls.target.set(0, tall ? -1 : 5, tall ? 3 : 0);
  if (first === true) camera.position.set(Math.sin(.12) * Math.cos(tall ? .5 : .235), Math.sin(tall ? .5 : .235), Math.cos(.12) * Math.cos(tall ? .5 : .235)).multiplyScalar(d).add(controls.target);
  else if (Math.abs(d / fit - 1) > .02) camera.position.sub(controls.target).setLength(d).add(controls.target);
  fit = d;
}
function frame(now) {
  if (!running) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016);
  if (last && !document.hidden) { slow = slow * .95 + (now - last) * .05; if (slow > 34 && ratio > .8) { ratio = Math.max(.8, ratio * .85); slow = 16; resize(); } } last = now; draw(dt);
}
function draw(dt) { time.value += dt; cur.update(dt, time.value); const az = controls.getAzimuthalAngle(); if (az > .5) controls.autoRotateSpeed = .22; else if (az < -.35) controls.autoRotateSpeed = -.22; controls.update(); pass.scene = cur.scene; pass.q2.material.uniforms.ex.value = cur.exp; composer.render(dt); onFrame.forEach(f => f()); }
const v3 = new THREE.Vector3();
window.City = {
  show(k, built) { if (!renderer) init(); cur = cities[k] ||= makeCity(k, renderer); cur.setBuilt(built); this.play(); },
  restore: i => cur.restore(i), play() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }, pause() { running = false; }, onFrame: f => onFrame.push(f),
  place(i) { const o = cur.items[i]; v3.copy(o.anchor); v3.y += o.v >= 1 ? o.top : Math.max(2.8, o.cut + 1.2); v3.project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight, on: v3.z < 1 }; },
  debug: { draw: (s = .016, k = 1) => { for (let i = 0; i < k; i++) draw(s); }, look: (a, e, d, x = 0, y = 2, z = 0) => { controls.autoRotate = false; controls.minDistance = 1; controls.target.set(x, y, z); camera.position.set(Math.sin(a) * Math.cos(e) * d + x, Math.sin(e) * d + y, Math.cos(a) * Math.cos(e) * d + z); }, info: () => ({ ...renderer.info.render, ratio, slow }) },
};
dispatchEvent(new Event('city-ready'));
