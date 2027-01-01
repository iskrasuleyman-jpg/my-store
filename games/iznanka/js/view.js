/* Картинка: изометрия на Three.js, весь мир из кубов с одним общим шейдером. */
(function () {
'use strict';
const { S, DX, DZ, T, key, spikeAt, pistonAt, trainAt, CFG } = window.Iznanka;
const RAD = 3, SPAN = (RAD * 2 + 1) * S; // сколько блоков мира видно вокруг игрока

/* Палитры уровней. carved: коридоры вырезаны в массиве; float: дорожки в пустоте */
const THEMES = [
  { name: 'Жёлтые коридоры', style: 'carved', pat: 0, bg: '#2b1d07', floor: '#f7e6ab', floorL: '#a77c22', floorR: '#6f4f13', top: '#c2922a', left: '#dcae3e', right: '#7d5a17', accent: '#10a79b', coat: '#d9382a', scarf: '#1c2f57', water: '#2fb6b0', goo: '#a98a45', near: 9, far: 19, tip: 'Беги к выходу. Оно уже близко' },
  { name: 'Красный сад', style: 'float', pat: 1, bg: '#b81f2a', floor: '#ffdcd8', floorL: '#ff9298', floorR: '#c93f4e', top: '#4db39a', left: '#2f8f7c', right: '#17544f', accent: '#36c9d6', coat: '#22305f', scarf: '#ff9d3c', water: '#3fc4d8', goo: '#e88a92', near: 11, far: 21, tip: 'Дорожки висят в пустоте, стен нет' },
  { name: 'Ледяной дворец', style: 'carved', pat: 3, bg: '#28587f', floor: '#f4fbff', floorL: '#6fa9cf', floorR: '#2f6690', top: '#9ccdea', left: '#bfe2f4', right: '#4f8ab3', accent: '#e0316f', coat: '#d9342b', scarf: '#ffd34d', water: '#2b7fc0', goo: '#7ccbf0', near: 10, far: 20, tip: 'На льду не повернуть, пока он не кончится' },
  { name: 'Затопленный храм', style: 'carved', pat: 2, bg: '#0c2421', floor: '#b5e3c6', floorL: '#3f8473', floorR: '#1c4a42', top: '#2d6b5e', left: '#3f8474', right: '#17403a', accent: '#ffd736', coat: '#ffc928', scarf: '#e2503f', water: '#1f8fa6', goo: '#6fa88a', near: 9, far: 18, tip: 'Много воды. Монстр её не любит' },
  { name: 'Фабрика', style: 'carved', pat: 6, bg: '#241013', floor: '#ddd6c8', floorL: '#8f3a22', floorR: '#54201a', top: '#bd4f2a', left: '#d8663a', right: '#6f2a1e', accent: '#ffcb2e', coat: '#2b6fc2', scarf: '#ffffff', water: '#3d8f8a', goo: '#7d6a5c', near: 9, far: 19, tip: 'Конвейер несёт по стрелкам и тормозит против них' },
  { name: 'Лиловый отель', style: 'carved', pat: 4, bg: '#1c0a26', floor: '#f0c9b4', floorL: '#6d3a7d', floorR: '#3a1a4c', top: '#6b3688', left: '#874aa3', right: '#3d1d55', accent: '#ffc45a', coat: '#1fa08c', scarf: '#fff0c9', water: '#4a7fd0', goo: '#a8687e', near: 9, far: 18, tip: 'Плиты поднимаются и перекрывают путь. Лови момент' },
  { name: 'Над облаками', style: 'float', pat: 1, sky: 1, bg: '#6f86d6', floor: '#fff3da', floorL: '#f7b48f', floorR: '#b5678a', top: '#ffffff', left: '#e8ecff', right: '#aab4e6', accent: '#f0503c', coat: '#c9283a', scarf: '#ffe07a', water: '#48b9e8', goo: '#e3b59c', near: 12, far: 22, tip: 'Беги на батут в сторону пропасти, чтобы перелететь' },
  { name: 'Ночной офис', style: 'carved', pat: 5, blackout: 1, bg: '#0a1210', floor: '#d3dac6', floorL: '#66745f', floorR: '#2d3830', top: '#7d8a76', left: '#a3af97', right: '#465145', accent: '#39c6e8', coat: '#f2832a', scarf: '#ffffff', water: '#2a8fa8', goo: '#8f9a72', near: 9, far: 18, tip: 'Свет будет гаснуть. Запоминай дорогу' },
  { name: 'Тёмный предел', style: 'carved', pat: 3, bg: '#050e14', floor: '#a9b0aa', floorL: '#33525a', floorR: '#13262d', top: '#1d3b44', left: '#2b4c55', right: '#0e2027', accent: '#ffb545', coat: '#f0e6d2', scarf: '#ff8a2b', water: '#1d6f8c', goo: '#66756c', near: 6, far: 14, tip: 'Видно только то, что рядом' },
  { name: 'Зеркало', style: 'carved', pat: 7, bg: '#141416', floor: '#ffffff', floorL: '#77777c', floorR: '#2b2b30', top: '#3a3a41', left: '#56565f', right: '#1f1f24', accent: '#ff2f6d', coat: '#ff2f6d', scarf: '#ffffff', water: '#8f949e', goo: '#a7a7ad', near: 9, far: 18, tip: 'Твой двойник бежит следом. Не столкнись с ним' },
  { name: 'Последнее метро', style: 'carved', pat: 8, bg: '#0a1130', floor: '#e6ebf2', floorL: '#3a55a8', floorR: '#1a2760', top: '#2f55c4', left: '#4272e6', right: '#1c3585', accent: '#ffdf3f', coat: '#ff5a36', scarf: '#ffffff', water: '#38b6c9', goo: '#8d98b5', near: 9, far: 19, tip: 'Мигает лампа: идёт поезд. Монстра он тоже собьёт' },
  { name: 'Поле на закате', style: 'float', pat: 1, bg: '#b9541a', floor: '#ffeac2', floorL: '#f0a04a', floorR: '#a8481f', top: '#8a3d1c', left: '#8a3d1c', right: '#5a2412', accent: '#2458c9', coat: '#2458c9', scarf: '#fff3d6', water: '#3f9fc4', goo: '#f2b632', near: 11, far: 21, tip: 'В высокой траве монстр теряет тебя из виду' }
];

const U = { // общие для всех материалов
  uBg: { value: new THREE.Color() }, uP: { value: new THREE.Vector3() }, uNear: { value: 9 }, uFar: { value: 19 }, uTime: { value: 0 }, uSlow: { value: 0 }, uDanger: { value: 0 },
  uFloor: { value: new THREE.Color() }, uFloorL: { value: new THREE.Color() }, uFloorR: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uLeft: { value: new THREE.Color() }, uRight: { value: new THREE.Color() },
  uAccent: { value: new THREE.Color() }, uWater: { value: new THREE.Color() }, uGoo: { value: new THREE.Color() }, uPat: { value: 0 }, uMap: { value: null }, uOrg: { value: new THREE.Vector2() }
};
const FADE = `
  uniform vec3 uBg,uP; uniform float uNear,uFar,uTime,uSlow,uDanger;
  vec3 finish(vec3 c, vec3 wp, float k){
    float d=length(wp.xz-uP.xz);
    c+=c*vec3(.22,.16,.06)*smoothstep(5.,0.,d);
    float g=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(g*.75,g*.95,g*1.25),uSlow*.65);
    c=mix(c,c*vec3(1.05,.72,.68),uDanger*.45*smoothstep(1.,9.,d));
    return mix(c,uBg,k*smoothstep(uNear,uFar,d));
  }`;
const shaderMat = (vert, frag, uni, opt) => new THREE.ShaderMaterial(Object.assign({
  uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights), U, uni || {}), lights: true, vertexShader: vert, fragmentShader: frag
}, opt));
const VERT = (attrs, body) => `
  #include <common>
  #include <shadowmap_pars_vertex>
  ${attrs} varying vec3 vW,vN,vL;
  void main(){
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
    #ifdef USE_INSTANCING
      w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
    #endif
    vW=(modelMatrix*w).xyz; vN=normalize(mat3(modelMatrix)*n); vL=position; ${body}
  }`;
const FPARS = `
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  varying vec3 vW,vN,vL;` + FADE;

/* Кубы мира: стены, пол, шипованные плиты, трещины, жижа */
const blockFrag = FPARS + `
  uniform vec3 uFloor,uFloorL,uFloorR,uTop,uLeft,uRight,uAccent,uGoo; uniform float uPat; uniform sampler2D uMap; uniform vec2 uOrg;
  varying vec4 vD; // тип, высота, случайное, -
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float line(float v,float w){return smoothstep(w,w*.5,abs(v));}
  void main(){
    float kind=vD.x; vec3 n=normalize(vN); vec3 c; float down=(.5-vL.y)*vD.y;
    vec4 m=texture2D(uMap,(vW.xz+n.xz*.45-uOrg+.5)/${SPAN + 1}.);
    float sh=getShadowMask();
    if(n.y>.5){
      vec2 f=fract(vW.xz+.5)-.5; float e=max(abs(f.x),abs(f.y));
      if(kind<.5){ c=uTop*(.93+.14*vD.z); c=mix(c,uLeft*1.12,smoothstep(.465,.485,e)*.55); c*=mix(.72,1.,sh); }
      else{
        c=uFloor*(.965+.05*vD.z);
        if(uPat<.5) c*=.97+.05*noise(vW.xz*22.);
        c=mix(c,uFloorL,smoothstep(.475,.49,e)*.22);
        if(uPat>.5&&uPat<2.5&&kind<1.5&&vD.z>.8){float q=max(abs(f.x),abs(f.y)); c=mix(c,uFloorL,.35*max(line(q-.34,.03),line(q-.2,.03)));}
        if(uPat>3.5&&uPat<4.5&&kind<1.5){ float q=abs(f.x)+abs(f.y); c=mix(c,uFloorL,.3*max(line(q-.46,.035),line(q-.24,.03))+.45*step(q,.08)); }
        if(uPat>4.5&&uPat<5.5) c*=.95+.08*noise(vW.xz*18.);
        if(uPat>6.5&&uPat<7.5&&kind<1.5&&mod(floor(vW.x+.5)+floor(vW.z+.5),2.)>.5) c*=.86;
        if(kind>2.5&&kind<3.5){ vec2 q=abs(f)-.22; float r=length(q); c=mix(c,uFloorR,.28); c=mix(c,uFloorR*.45,smoothstep(.13,.11,r)); }
        else if(kind>3.5&&kind<4.5){ float a=noise(vW.xz*1.7+vD.z*9.); c=mix(c,uFloorL,.2+.1*vD.z); c=mix(c,uFloorR,.75*line(a-.5,.03)); c=mix(c,uFloorR,smoothstep(.455,.48,e)*.7); }
        else if(kind>4.5&&kind<5.5){ float a=noise(vW.xz*2.3+uTime*.12); c=mix(uGoo*.8,uGoo*1.12,smoothstep(.35,.7,a)); c+=.16*smoothstep(.72,.78,noise(vW.xz*3.+vec2(uTime*.2,0.))); }
        else if(kind>6.5&&kind<7.5){ float a=noise(vec2(vW.x+vW.z,(vW.x-vW.z)*.25)*2.6); c=mix(uGoo,vec3(1.),.12+.45*smoothstep(.62,.68,a)); c=mix(c,vec3(1.),.5*smoothstep(.47,.49,e)); c=mix(c,uFloorR,.3*line(noise(vW.xz*1.3)-.5,.018)); }
        else if(kind>7.5&&kind<8.5){ vec2 d=vD.w<.5?vec2(0,-1):vD.w<1.5?vec2(1,0):vD.w<2.5?vec2(0,1):vec2(-1,0); float al=dot(vW.xz,d),ac=abs(dot(f,vec2(d.y,-d.x))); c=mix(uFloorR,vec3(.16,.17,.2),.7); float s=fract(al-uTime*1.3+ac*.9); c=mix(c,uAccent,step(s,.3)*step(ac,.34)); c=mix(c,uFloorL,step(.44,ac)); }
        else if(kind>8.5&&kind<9.5){ c=mix(uAccent,uFloorR,step(.36,e)*.85); c=mix(c,uFloorR,.8*line(e-.22,.05)); }
        else if(kind>11.5) c=mix(uGoo,uFloorR,.3+.25*noise(vW.xz*4.));
        else if(kind>10.5){ float ac=vD.w<.5?f.y:f.x, al=vD.w<.5?vW.x:vW.z; c=mix(uFloorR,uBg,.35); c=mix(c,uFloorL,step(abs(fract(al*3.)-.5),.17)*step(abs(ac),.42)); c=mix(c,vec3(.86,.89,.95),step(abs(abs(ac)-.27),.04)); c=mix(c,uAccent,step(.45,abs(ac))); }
        else if(kind>9.5){ c=mix(uFloorR,uBg,.35); c=mix(c,uAccent,step(.42,e)*.8); }
        else if(kind>5.5){ float s=step(.5,fract((vW.x+vW.z)*2.5)); c=mix(uFloorR,uAccent,s*.75); }
        float ao=smoothstep(.08,.62,m.r); c*=1.-ao*.34;
        c*=mix(vec3(.66,.64,.72),vec3(1.),sh);
        c*=.86+m.g*.32;
      }
    } else {
      bool L=n.z>.5; float u=L?vW.x:vW.z; float fu=fract(u+.5)-.5;
      if(kind<.5){
        c=L?uLeft:uRight; c*=.94+.12*vD.z; vec3 ink=L?uRight:uBg; float y=vW.y, a=0.;
        if(uPat<.5){ a=.32*line(fract(u*5.)-.5,.12); a=max(a,.36*line(fract(y*2.4+abs(fract(u*2.5)-.5)*.9)-.5,.09)); a*=smoothstep(.1,.2,down); a=max(a,.7*line(y-.16,.03)); }
        else if(uPat>1.5&&uPat<2.5&&vD.z>.45){ vec2 q=vec2(fu,fract(y)-.5); float r=max(abs(q.x),abs(q.y)); a=.4*line(fract(r*6.)-.5,.2)*step(r,.42); }
        else if(uPat>7.5){ float row=floor(y*4.); a=.35*max(line(fract(y*4.)-.5>0.?fract(y*4.)-1.:fract(y*4.),.09),line(fract(u*2.+.5*mod(row,2.))-.5,.03)); if(down<.42&&down>.26) { c=mix(c,uFloor,.85); a=0.; } }
        else if(uPat>6.5){ a=.35*line(fract((u+y)*1.5)-.5,.06); }
        else if(uPat>5.5){ vec2 q=vec2(fu,fract(y*.8)-.5); a=.4*max(line(abs(q.x)-.46,.03),line(abs(q.y)-.46,.03)); a=max(a,.5*smoothstep(.06,.04,length(abs(q)-.36))); }
        else if(uPat>4.5){ a=.3*line(fract(y*1.6)-.5,.05); if(vD.z>.6&&down>.5&&down<1.1&&abs(fu)<.36){ c=mix(c,uAccent*1.1,.75*step(.35,fract(vD.z*23.))); a=0.; } }
        else if(uPat>3.5){ vec2 q=vec2(fract(u*2.)-.5,fract(y*2.+.5*step(.5,fract(u)))-.5); a=.38*line(length(q)-.3,.09)+.3*smoothstep(.12,.09,length(q)); a*=step(.5,y); a=max(a,.7*line(y-.5,.035)); a=max(a,.25*line(fract(u*4.)-.5,.12)*step(y,.5)); }
        else if(uPat>2.5){ a=.3*line(noise(vec2(u*1.3,y*.7))-.5,.03); }
        if(vD.y>3.5&&fract(vD.z*17.)<.2){ vec2 q=vec2(fu,down-1.5); float arch=q.y<0.?length(vec2(q.x,q.y))-.27:max(abs(q.x)-.27,q.y-.75); vec3 dk=mix(uBg*.6,uAccent,.55*smoothstep(.75,-.3,q.y)*step(.1,fract(vD.z*31.))); c=mix(c,ink,smoothstep(.09,.07,arch)*.8); c=mix(c,dk,smoothstep(.015,0.,arch)); a=0.; }
        c=mix(c,ink,a); c=mix(c,uTop*1.15,smoothstep(.045,.03,down)*.6);
        c*=1.-.28*smoothstep(.35,0.,vW.y);
      } else { c=L?uFloorL:uFloorR; c=mix(c,uBg,smoothstep(.1,1.5,down)*.85); }
      if(L) c*=mix(.72,1.,sh);
      c*=.88+m.g*.22;
    }
    gl_FragColor=vec4(finish(c,vW,1.),1.);
  }`;

/* Одноцветные предметы и персонажи */
const flatFrag = FPARS + `
  uniform vec3 uCol; uniform float uGlow,uK;
  void main(){ vec3 n=normalize(vN); float l=n.y>.0?mix(.86,1.1,n.y):.6; l*=mix(.68,1.,smoothstep(-.6,.7,n.z*.8-n.x*.45+n.y*.4));
    vec3 c=mix(uCol*l,uCol*1.08,uGlow); gl_FragColor=vec4(finish(c,vW,uK),1.); }`;
const flat = (col, glow, k) => shaderMat(VERT('', ''), flatFrag, { uCol: { value: new THREE.Color(col) }, uGlow: { value: glow || 0 }, uK: { value: k === undefined ? 1 : k } }, { side: THREE.DoubleSide });

const waterFrag = FPARS + `
  uniform vec3 uWater; uniform float uSwim; uniform sampler2D uMap; uniform vec2 uOrg;
  void main(){ vec2 p=vW.xz; float t=uTime;
    vec2 q=p*1.5+vec2(sin(p.y*1.7+t*.8),cos(p.x*1.9-t*.7))*.35; float w=abs(sin(q.x*2.)+sin(q.y*2.))*.5;
    vec4 m=texture2D(uMap,(p-uOrg+.5)/${SPAN + 1}.);
    vec3 c=mix(uWater*.72,uWater,m.b); c=mix(c,vec3(1.),smoothstep(.07,.02,w)*.38);
    c=mix(c,vec3(1.),smoothstep(.72,.55,m.b+.05*sin(t*2.+p.x*3.+p.y*3.))*.5);
    float d=length(p-uP.xz); c=mix(c,vec3(1.),uSwim*.6*smoothstep(.09,.0,abs(fract(d*1.3-t*1.4)-.5)-.0)*smoothstep(2.2,.3,d));
    c*=mix(.78,1.,getShadowMask());
    gl_FragColor=vec4(finish(c,vW,1.),1.); }`;
const portalFrag = FPARS + `
  uniform vec3 uAccent;
  void main(){ vec2 p=vL.xz; float r=length(p)*2.,a=atan(p.y,p.x); float s=.5+.5*sin(a*3.+r*9.-uTime*5.);
    vec3 c=mix(uAccent*.55,mix(uAccent,vec3(1.),.65),s*smoothstep(1.,.1,r)); c=mix(c,vec3(1.),smoothstep(.86,.94,r)); gl_FragColor=vec4(finish(c,vW,.8),1.); }`;
const beamFrag = FPARS + `
  uniform vec3 uCol; uniform float uA;
  void main(){ float d=length(vW.xz-uP.xz); float y=vL.y+.5; gl_FragColor=vec4(mix(uCol,vec3(1.),.35),uA*pow(1.-y,1.7)*(1.-.8*smoothstep(uNear,uFar,d))*(.85+.15*sin(uTime*3.))); }`;
const beam = (col, a) => shaderMat(VERT('', ''), beamFrag, { uCol: col, uA: { value: a } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

const BOX = new THREE.BoxGeometry(1, 1, 1);
const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160);
    this.focus = new THREE.Vector3(); this.zoom = 1; this.shake = 0; this.t = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; const c = this.sun.shadow.camera;
    c.left = -24; c.right = 24; c.top = 24; c.bottom = -24; c.near = 1; c.far = 90; this.sun.shadow.mapSize.set(this.small ? 1024 : 2048, this.small ? 1024 : 2048);
    this.sun.shadow.bias = -0.0015; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    this.map = new Uint8Array((SPAN + 1) * (SPAN + 1) * 4);
    this.tex = new THREE.DataTexture(this.map, SPAN + 1, SPAN + 1, THREE.RGBAFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; U.uMap.value = this.tex;

    this.blockMat = shaderMat(VERT('attribute vec4 aD; varying vec4 vD;', 'vD=aD;'), blockFrag);
    const cap = SPAN * SPAN + 10, make = (n) => {
      const g = BOX.clone(), d = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aD', d);
      const m = new THREE.InstancedMesh(g, this.blockMat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.aD = d; this.scene.add(m); return m;
    };
    this.walls = make(cap); this.floors = make(cap); this.crumbs = make(900); this.pist = make(700);
    this.grassMat = shaderMat(VERT('uniform float uTime; uniform vec3 uPl;', `
      vec4 g=modelMatrix*w; float k=position.y; g.x+=sin(uTime*2.1+g.x*.9+g.z*.6)*.13*k; vec2 away=g.xz-uPl.xz; float d=length(away)+.01;
      g.xz+=away/d*.38*k*smoothstep(1.,.1,d); vW=g.xyz; gl_Position=projectionMatrix*viewMatrix*g;`), flatFrag, { uCol: { value: new THREE.Color() }, uGlow: { value: 0.35 }, uK: { value: 1 }, uPl: { value: new THREE.Vector3() } });
    this.grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.09, 1, 3).translate(0, 0.5, 0), this.grassMat, 12000); this.grass.frustumCulled = false; this.grass.count = 0; this.scene.add(this.grass);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), shaderMat(VERT('', ''), FPARS + `
      uniform vec3 uFloorL; void main(){ float d=length(vW.xz-uP.xz); vec3 c=mix(mix(uBg,uFloorL,.42),uBg,smoothstep(0.,15.,d)); c*=mix(.8,1.,getShadowMask()); gl_FragColor=vec4(c,1.); }`));
    this.ground.receiveShadow = true; this.ground.position.y = -0.5; this.scene.add(this.ground);
    // деревья красного сада
    this.treeMat = flat('#2f8f7c'); this.trees = new THREE.InstancedMesh(new THREE.CapsuleLike(), this.treeMat, 400); this.trees.castShadow = true; this.trees.frustumCulled = false; this.scene.add(this.trees);
    this.dyn = new THREE.Group(); this.scene.add(this.dyn);
    this.waterMat = shaderMat(VERT('', ''), waterFrag, { uSwim: { value: 0 } });
    this.portalMat = shaderMat(VERT('', ''), portalFrag);
    this.accMat = flat('#fff', 0.7); this.whiteMat = flat('#fff8ea', 0.6); this.darkMat = flat('#1b2230', 0); this.spikeMat = flat('#e9eef2', 0.15); this.gateMat = flat('#888', 0); this.clockMat = flat('#5aa9ff', 0.5); this.hotMat = flat('#ff4a3c', 0.8, 0.5);
    this.beamMat = beam(U.uAccent, 0.5); this.exitBeam = beam({ value: new THREE.Color('#fff2c8') }, 0.75);
    this.buildPlayer(); this.buildMonster(); this.buildDust();
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 3).rotateX(Math.PI / 2).scale(1, 0.25, 1), flat('#ffffff', 1, 0)); this.arrow.visible = false; this.scene.add(this.arrow);
    this.fx = []; this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.small ? 1.75 : 2)); this.r.setSize(w, h, false); this.stale = true; this.aspect = w / h;
  }
  theme(level) {
    const t = THEMES[level % THEMES.length]; this.th = t;
    for (const [u, k] of [['uBg', 'bg'], ['uFloor', 'floor'], ['uFloorL', 'floorL'], ['uFloorR', 'floorR'], ['uTop', 'top'], ['uLeft', 'left'], ['uRight', 'right'], ['uAccent', 'accent'], ['uWater', 'water'], ['uGoo', 'goo']]) U[u].value.set(t[k]);
    U.uPat.value = t.pat; U.uNear.value = t.near; U.uFar.value = t.far; this.r.setClearColor(new THREE.Color(t.bg), 1);
    this.accMat.uniforms.uCol.value.set(t.accent); this.coatMat.uniforms.uCol.value.set(t.coat); this.scarfMat.uniforms.uCol.value.set(t.scarf); this.gateMat.uniforms.uCol.value.set(t.left);
    this.arrow.material.uniforms.uCol.value.set(t.accent); this.treeMat.uniforms.uCol.value.set(t.sky ? '#ffffff' : t.left); this.treeMat.uniforms.uGlow.value = t.sky ? 0.55 : 0; this.ground.position.y = t.sky ? -5 : -0.5; this.ground.receiveShadow = !t.sky; this.dark = false; this.dk = 0; this.grassMat.uniforms.uCol.value.set(t.goo); this.ground.visible = t.style === 'float'; this.trees.visible = t.style === 'float';
    this.org = null; this.scarfPts = null; this.fx.forEach(f => this.scene.remove(f.o)); this.fx = [];
  }

  /* ---------- мир ---------- */
  wallHeight(w, x, z) { // стена не выше, чем можно, чтобы не закрыть проход за ней
    const f = (a, b) => w.tile(x - a, z - b) !== T.SOLID, r = w.h(x, z, 200);
    if (w.chunk(Math.floor(x / S), Math.floor(z / S)).type === 'jump' && f(0, 0) === false && this.pit(x, z)) return 0.3;
    let k = 1; while (k < 6 && !(f(k, k) || f(k, k - 1) || f(k - 1, k))) k++;
    return Math.min(k - 0.58, k < 3 ? 9 : 1.7 + Math.floor(r * 6) * 0.55) - (k === 2 && r < 0.6 ? 0.45 : 0);
  }
  pit(x, z) { const a = x - Math.floor(x / S) * S, b = z - Math.floor(z / S) * S; return a > 0 && a < 8 && b > 0 && b < 8; }
  put(mesh, x, y, z, sx, sy, sz, kind, rnd, w) {
    const n = mesh.count++; M4.makeScale(sx, sy, sz); M4.setPosition(x, y - sy / 2, z); mesh.setMatrixAt(n, M4); mesh.aD.setXYZW(n, kind, sy, rnd, w || 0); return n;
  }
  rebuild(sim) {
    const w = sim.world, ci = Math.floor(sim.p.tx / S), cj = Math.floor(sim.p.tz / S); this.org = [ci, cj, w];
    const x0 = (ci - RAD) * S, z0 = (cj - RAD) * S, carved = this.th.style === 'carved'; U.uOrg.value.set(x0, z0);
    this.walls.count = this.floors.count = this.crumbs.count = this.pist.count = 0; this.pistAt = []; let blades = 0; this.crumbAt = new Map(); let trees = 0;
    const slab = carved ? 1.7 : 0.45, N = SPAN + 1;
    for (let z = z0; z < z0 + N; z++) for (let x = x0; x < x0 + N; x++) {
      const t = w.tile(x, z), r = w.h(x, z, 201), q = ((z - z0) * N + x - x0) * 4; let light = 0;
      // пятна света от ламп
      const li = Math.floor(x / 5), lj = Math.floor(z / 5); if (w.h(li, lj, 202) < 0.55) light = Math.max(0, 1 - (Math.abs(x - li * 5 - 2) + Math.abs(z - lj * 5 - 2)) / 3.4);
      this.map[q] = t === T.SOLID && carved ? 255 : 0; this.map[q + 1] = light * 255; this.map[q + 2] = t === T.WATER ? 255 : 0; this.map[q + 3] = 255;
      if (x === x0 + SPAN || z === z0 + SPAN) continue;
      if (t === T.SOLID) {
        const h = this.wallHeight(w, x, z);
        const pit = w.chunk(Math.floor(x / S), Math.floor(z / S)).type === 'jump' && this.pit(x, z);
        if (pit) { if (carved) this.map[q] = 0; } // пропасть
        else if (carved) this.put(this.walls, x, h, z, 1, h, 1, 0, r);
        else if (h < 0.5 && w.chunk(Math.floor(x / S), Math.floor(z / S)).type !== 'hall' && this.enclosed(w, x, z)) this.put(this.walls, x, 0.55, z, 0.9, 1.05, 0.9, 0, r);
        else if (h > 0.9 && r < 0.16 && trees < 400) {
          const s = h > 2 ? 0.75 + r * 4 : 0.45 + r * 2; if (this.th.sky) { M4.makeScale(s * 2.6, s * 0.9, s * 1.7); M4.setPosition(x, -3 - r * 6, z); } else { M4.makeScale(s, h > 2 ? s * 2.1 : s * 1.2, s); M4.setPosition(x + (r * 60 % 1 - 0.5) * 0.4, -0.5, z); } this.trees.setMatrixAt(trees++, M4);
        }
      } else if (t === T.WATER) continue;
      else if (t === T.CRUMBLE) { const n = this.put(this.crumbs, x, 0, z, 0.96, carved ? 0.5 : 0.4, 0.96, 4, r); this.crumbAt.set(key(x, z), n); if (sim.holes.has(key(x, z))) this.moveCrumb(n, x, z, -30); }
      else {
        this.put(this.floors, x, 0, z, 1, slab, 1, t === T.SPIKE ? 3 : t === T.GOO ? 5 : t === T.GATE ? 6 : t === T.ICE ? 7 : t === T.BELT ? 8 : t === T.PISTON ? 10 : t === T.RAIL ? 11 : t === T.GRASS ? 12 : 1, r, t === T.BELT ? w.belt(x, z) : t === T.RAIL ? w.chunk(Math.floor(x / S), Math.floor(z / S)).pattern & 1 : 0);
        if (t === T.GRASS) for (let n = 0; n < 9 && blades < 12000; n++) { const a = w.h(x, z, 300 + n), b = w.h(x, z, 320 + n); M4.makeScale(0.8 + a * 0.5, 0.6 + b * 0.4, 0.8 + a * 0.5); M4.setPosition(x + (n % 3 - 1 + a - 0.5) / 3, 0, z + (Math.floor(n / 3) - 1 + b - 0.5) / 3); this.grass.setMatrixAt(blades++, M4); }
        if (t === T.PISTON && this.pist.count < 700) this.pistAt.push([this.put(this.pist, x, -0.02, z, 0.86, 0.8, 0.86, 9, r), x, z, w.phase(x, z), 0]);
      }
    }
    this.grass.count = blades; this.grass.instanceMatrix.needsUpdate = true; this.trees.count = trees; this.trees.instanceMatrix.needsUpdate = true;
    for (const m of [this.walls, this.floors, this.crumbs, this.pist]) { m.instanceMatrix.needsUpdate = true; m.aD.needsUpdate = true; }
    this.tex.needsUpdate = true;
    this.dyn.children.slice().forEach(o => { this.dyn.remove(o); if (o.own) o.geometry.dispose(); });
    this.spikes = []; this.trains = []; this.itemObjs = []; this.gateObjs = [];
    for (let j = cj - RAD; j <= cj + RAD; j++) for (let i = ci - RAD; i <= ci + RAD; i++) this.furnish(sim, w.chunk(i, j));
  }
  enclosed(w, x, z) { let n = 0; for (let d = 0; d < 4; d++) if (w.tile(x + DX[d], z + DZ[d]) !== T.SOLID) n++; return n === 4; }
  moveCrumb(n, x, z, y) { M4.makeScale(0.96, this.th.style === 'carved' ? 0.5 : 0.4, 0.96); M4.setPosition(x, y - 0.25, z); this.crumbs.setMatrixAt(n, M4); this.crumbs.instanceMatrix.needsUpdate = true; }
  add(geo, mat, x, y, z, shadow) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!shadow; this.dyn.add(m); return m; }
  furnish(sim, c) {
    const G = View.G, ox = c.i * S, oz = c.j * S, w = sim.world;
    if (c.type === 'pool') { const m = this.add(G.pool, this.waterMat, ox + 4, -0.2, oz + 4); m.receiveShadow = true; }
    const by = [[], [], []];
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (c.t[z * S + x] === T.SPIKE) by[w.phase(ox + x, oz + z)].push([ox + x, oz + z]);
    by.forEach((list, ph) => {
      if (!list.length) return; const m = new THREE.InstancedMesh(G.spike, this.spikeMat, list.length * 4); let n = 0;
      for (const [x, z] of list) for (const a of [-0.22, 0.22]) for (const b of [-0.22, 0.22]) { M4.makeTranslation(x + a, 0, z + b); m.setMatrixAt(n++, M4); }
      m.frustumCulled = false; m.castShadow = true; m.phase = ph; this.dyn.add(m); this.spikes.push(m);
    });
    for (const p of c.portals) { this.add(G.disc, this.portalMat, p.x, 0.03, p.z); this.add(G.beam, this.beamMat, p.x, 0.8, p.z); }
    for (const r of c.rails) {
      const m = [this.add(BOX, this.whiteMat, 0, 0.47, 0, true), this.add(BOX, this.accMat, 0, 0.3, 0), this.add(BOX, this.darkMat, 0, 0.62, 0)], lamps = [0.35, 7.65].map(a => this.add(G.lamp, this.hotMat, r.axis === 'x' ? r.o + a : r.v, 0.62, r.axis === 'x' ? r.v : r.o + a));
      this.trains.push({ r, m, lamps });
    }
    for (const a of c.pads) {
      this.add(G.disc, this.accMat, a.x, 0.05, a.z, true); const r = this.add(G.disc, this.whiteMat, a.x, 0.09, a.z); r.scale.set(0.72, 1, 0.72);
      const m = this.add(G.tip, this.accMat, a.x, 0.15, a.z); m.rotation.y = Math.atan2(DX[a.d], DZ[a.d]);
    }
    if (c.type === 'exit') {
      const [x, z] = w.exitCell; this.add(G.disc, this.whiteMat, x, 0.03, z); const b = this.add(G.beam, this.exitBeam, x, 2, z); b.scale.set(1.1, 2.5, 1.1);
      for (const a of [-0.45, 0.45]) for (const e of [-0.45, 0.45]) { const p = this.add(BOX, this.accMat, x + a, 0.85, z + e, true); p.scale.set(0.12, 1.7, 0.12); }
      const r = this.add(BOX, this.accMat, x, 1.78, z, true); r.scale.set(1.16, 0.16, 1.16); this.add(G.roof, this.whiteMat, x, 2.12, z, true);
    }
    for (const g of c.gates) {
      const px = g.axis === 'x';
      for (const s of [-0.46, 0.46]) { const p = this.add(BOX, this.accMat, g.x + (px ? 0 : s), 0.6, g.z + (px ? s : 0), true); p.scale.set(0.16, 1.2, 0.16); }
      const l = this.add(BOX, this.accMat, g.x, 1.25, g.z, true); l.scale.set(px ? 0.2 : 1.1, 0.14, px ? 1.1 : 0.2);
      const d = this.add(BOX, this.gateMat, g.x, 1.3, g.z, true); d.scale.set(px ? 0.1 : 0.84, 0.05, px ? 0.84 : 0.1); this.gateObjs.push({ d, k: key(g.x, g.z), x: g.x, z: g.z, v: 0 });
    }
    for (const it of c.items) {
      const k = key(it.x, it.z); if (sim.taken.has(k)) continue; const g = new THREE.Group(); g.position.set(it.x, 0.5, it.z); const lift = it.up ? 1.5 : 0;
      const a = (geo, mat, y, rx) => { const m = new THREE.Mesh(geo, mat); m.position.y = y || 0; if (rx) m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
      if (it.k === 'shard') a(G.shard, this.accMat);
      else if (it.k === 'clock') { a(G.clock, this.clockMat, 0, Math.PI / 2); a(G.face, this.whiteMat, 0, Math.PI / 2); const h1 = a(BOX, this.darkMat, 0.06); h1.scale.set(0.035, 0.17, 0.12); const h2 = a(BOX, this.darkMat, 0); h2.scale.set(0.15, 0.035, 0.12); h2.position.x = 0.05; }
      else { a(G.bottle, this.whiteMat, 0); a(G.label, this.accMat, -0.02); a(G.cap, this.darkMat, 0.27); }
      this.dyn.add(g); this.itemObjs.push({ g, k, b: it.x * 0.7 + it.z, lift });
    }
  }

  /* ---------- герой ---------- */
  buildPlayer() {
    const p = this.pl = new THREE.Group(), K = 0.35, skin = flat('#fbe3cf', 0.15, K), dark = flat('#20242f', 0, K); this.coatMat = flat('#d33', 0.1, K); this.scarfMat = flat('#225', 0.15, K);
    const add = (g, m, x, y, z, par) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; (par || p).add(o); return o; };
    this.body = new THREE.Group(); p.add(this.body);
    add(new THREE.CylinderGeometry(0.1, 0.27, 0.55, 10), this.coatMat, 0, 0.55, 0, this.body);
    add(new THREE.SphereGeometry(0.165, 14, 12), skin, 0, 0.95, 0.01, this.body);
    add(new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), dark, 0, 0.965, -0.03, this.body).rotation.x = -0.35;
    add(new THREE.SphereGeometry(0.085, 10, 8), dark, 0, 1.12, -0.13, this.body);
    add(new THREE.TorusGeometry(0.115, 0.045, 6, 12).rotateX(Math.PI / 2), this.scarfMat, 0, 0.81, 0, this.body);
    this.arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.15, 0.75, 0); add(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 6), this.coatMat, s * 0.04, -0.14, 0, g); add(new THREE.SphereGeometry(0.045, 8, 6), skin, s * 0.04, -0.31, 0, g); this.body.add(g); return g; });
    this.legs = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.085, 0.34, 0); add(new THREE.CylinderGeometry(0.04, 0.035, 0.32, 6), dark, 0, -0.16, 0, g); add(BOX, dark, 0, -0.31, 0.03, g).scale.set(0.08, 0.06, 0.15); p.add(g); return g; });
    this.tail = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(BOX, this.scarfMat); m.castShadow = true; this.scene.add(m); this.tail.push(m); }
    this.scene.add(p); this.rot = 0; this.run = 0;
    const g = this.ec = p.clone(), m = flat('#0b0b0d', 0, 0.3), eye = flat('#ffffff', 1, 0); g.traverse(o => { if (o.isMesh) o.material = m; }); // двойник: чёрный силуэт с белыми глазами
    for (const s of [-0.065, 0.065]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eye); e.position.set(s, 0.94, 0.16); g.add(e); } g.visible = false; this.scene.add(g);
  }
  drawEcho(sim) {
    const e = sim.echo, g = this.ec; g.visible = !!(e && e.on); if (!g.visible) return;
    g.position.set(e.x, e.y || (sim.world.tile(Math.round(e.x), Math.round(e.z)) === T.WATER ? -0.42 : 0), e.z); g.rotation.y = Math.atan2(DX[e.dir], DZ[e.dir]); const k = e.moving ? Math.sin(this.t * 13) * 0.95 : 0; g.children[1].rotation.x = k; g.children[2].rotation.x = -k; g.rotation.z = e.moving ? 0 : Math.sin(this.t * 30) * 0.03;
  }
  drawPlayer(sim, dt) {
    const p = sim.p, pl = this.pl, sink = p.swim ? -0.42 : 0; this.drawEcho(sim);
    pl.position.x = p.x; pl.position.z = p.z; pl.position.y += (sink - pl.position.y) * Math.min(1, dt * 12); if (p.fly) pl.position.y = p.y;
    let d = Math.atan2(DX[p.dir], DZ[p.dir]) - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); this.rot += d * Math.min(1, dt * 14); pl.rotation.y = this.rot;
    this.run += dt * (p.moving ? 2.6 * p.speed : 0); const s = p.fly ? 0.9 : Math.sin(this.run), a = p.moving ? 1 : 0; this.sw = (this.sw || 0) + (a - (this.sw || 0)) * Math.min(1, dt * 10);
    this.legs[0].rotation.x = s * 0.95 * this.sw; this.legs[1].rotation.x = -s * 0.95 * this.sw; this.arms[0].rotation.x = -s * this.sw; this.arms[1].rotation.x = s * this.sw;
    this.body.position.y = Math.abs(Math.cos(this.run)) * 0.06 * this.sw + (1 - this.sw) * Math.sin(this.t * 2.5) * 0.012; this.body.rotation.x = 0.2 * this.sw + (p.stun > 0 ? Math.sin(this.t * 40) * 0.12 : 0);
    pl.visible = !(p.inv > 0 && p.stun > 0 && Math.sin(this.t * 45) > 0.5);
    V.set(p.x - Math.sin(this.rot) * 0.11, pl.position.y + 0.82 + this.body.position.y, p.z - Math.cos(this.rot) * 0.11);
    if (!this.scarfPts) this.scarfPts = Array.from({ length: 7 }, () => V.clone());
    const sp = this.scarfPts; sp[0].copy(V);
    for (let i = 1; i < 7; i++) {
      const q = sp[i]; q.y -= dt * 0.9 * (1 - this.sw * 0.75); q.x += Math.sin(this.t * 9 + i) * 0.004; q.z += Math.cos(this.t * 8 + i) * 0.004;
      V2.copy(q).sub(sp[i - 1]); const l = V2.length() || 1; if (l > 0.13) q.copy(sp[i - 1]).addScaledVector(V2, 0.13 / l); if (l > 3) q.copy(sp[i - 1]);
      if (q.y < 0.06 && !p.swim) q.y = 0.06; this.bone(this.tail[i - 1], sp[i - 1], q, 0.09 - i * 0.004, 0.035);
    }
  }
  bone(m, a, b, w, t) { V2.copy(b).sub(a); const l = V2.length() || 0.001; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, V2.multiplyScalar(1 / l)); m.scale.set(w, l * 1.08, t || w); }

  /* ---------- монстр: глаз на шести лапах, лапы сами ищут опору ---------- */
  buildMonster() {
    const g = this.mo = new THREE.Group(), K = 0.55; this.moMat = flat('#0d0b12', 0, K); const eyeM = flat('#fffdf2', 1, 0), pupil = flat('#c4101c', 1, 0), black = flat('#000', 0, 0);
    const b = new THREE.IcosahedronGeometry(0.46, 1), ps = b.attributes.position;
    for (let i = 0; i < ps.count; i++) { V.fromBufferAttribute(ps, i); const n = 1 + 0.28 * Math.sin(V.x * 13 + V.y * 7) * Math.cos(V.z * 11); ps.setXYZ(i, V.x * n, V.y * n * 1.15, V.z * n); } b.computeVertexNormals();
    this.blob = new THREE.Mesh(b, this.moMat); this.blob.castShadow = true; g.add(this.blob);
    this.hair = []; for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.62, 4).translate(0, 0.62, 0), this.moMat); c.rotation.set(Math.sin(i * 2.4) * 1.5, 0, Math.cos(i * 1.7) * 1.5); c.base = c.rotation.clone(); c.castShadow = true; g.add(c); this.hair.push(c); }
    this.eye = new THREE.Group(); this.eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), eyeM)); const pu = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), pupil); pu.position.z = 0.17; const pp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), black); pp.position.z = 0.27; this.eye.add(pu, pp); g.add(this.eye);
    this.feet = []; for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2, seg = () => { const m = new THREE.Mesh(BOX, this.moMat); m.castShadow = true; this.scene.add(m); return m; }; this.feet.push({ a, pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, s1: seg(), s2: seg() }); }
    this.scene.add(g); this.moY = 1;
  }
  drawMonster(sim, dt) {
    const m = sim.m, on = m.state !== 'away', rise = m.state === 'emerge' ? 1 - m.timer / 0.8 : 1, g = this.mo;
    g.visible = on; for (const f of this.feet) f.s1.visible = f.s2.visible = on; if (!on) { this.wasOn = false; return; }
    const y = 0.95 * rise - 0.7 * (1 - rise) + Math.sin(this.t * 7) * 0.05, jit = m.breaking ? Math.sin(this.t * 50) * 0.12 : 0;
    g.position.set(m.x + jit, y, m.z); g.scale.setScalar(0.4 + 0.6 * rise);
    this.hair.forEach((h, i) => { h.rotation.x = h.base.x + Math.sin(this.t * 11 + i * 1.9) * 0.18; h.rotation.z = h.base.z + Math.cos(this.t * 13 + i) * 0.18; });
    this.blob.rotation.y = Math.sin(this.t * 3) * 0.2; this.blob.scale.setScalar(1 + Math.sin(this.t * 9) * 0.04);
    // глаз смотрит на героя, но всегда виден камере
    V.set(sim.p.x - m.x, 0, sim.p.z - m.z).normalize().multiplyScalar(0.75).add(V2.set(0.62, 0.45, 0.62)).normalize();
    this.eye.position.copy(V).multiplyScalar(0.36); this.eye.lookAt(V2.copy(V).multiplyScalar(5).add(g.position)); const bl = Math.sin(this.t * 1.7) > 0.985 ? 0.1 : 1; this.eye.scale.y = bl;
    let moving = 0; for (const f of this.feet) if (f.t < 1) moving++;
    for (const f of this.feet) {
      const rx = m.x + Math.cos(f.a) * 0.95 + DX[m.dir] * 0.4, rz = m.z + Math.sin(f.a) * 0.95 + DZ[m.dir] * 0.4;
      if (!this.wasOn) { f.pos.set(rx, 0, rz); f.t = 1; }
      const far = Math.hypot(f.pos.x - rx, f.pos.z - rz);
      if (f.t >= 1 && (far > 1.3 || (far > 0.6 && moving < 3))) { f.from.copy(f.pos); const c = sim.world.tile(Math.round(rx), Math.round(rz)), hy = c === T.SOLID && this.th.style === 'carved' ? Math.min(1, this.wallHeight(sim.world, Math.round(rx), Math.round(rz))) : c === T.WATER ? -0.2 : 0; f.to.set(rx + DX[m.dir] * 0.35, hy, rz + DZ[m.dir] * 0.35); f.t = 0; moving++; }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * 8); f.pos.lerpVectors(f.from, f.to, f.t); f.pos.y += Math.sin(f.t * Math.PI) * 0.45; }
      const hip = V.set(m.x + jit + Math.cos(f.a) * 0.25, y, m.z + Math.sin(f.a) * 0.25).clone(), foot = f.pos.clone(); foot.y -= (1 - rise);
      const D = hip.distanceTo(foot), L = Math.max(0.78, D * 0.56), knee = hip.clone().add(foot).multiplyScalar(0.5); knee.y += Math.sqrt(Math.max(0.01, L * L - D * D / 4)); knee.x += Math.cos(f.a) * 0.18; knee.z += Math.sin(f.a) * 0.18;
      this.bone(f.s1, hip, knee, 0.11); this.bone(f.s2, knee, foot, 0.065);
    }
    this.wasOn = true;
  }
  buildDust() {
    const n = 130, a = this.dustP = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random() * 30;
    const g = new THREE.BufferGeometry(); this.dustG = g; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff3cf', size: 2.2 * Math.min(devicePixelRatio || 1, 1.5), sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false })); this.dust.frustumCulled = false; this.scene.add(this.dust);
  }

  /* ---------- эффекты ---------- */
  burst(x, y, z, mat, n, pow) { for (let i = 0; i < n; i++) { const o = new THREE.Mesh(BOX, mat); o.position.set(x, y, z); const s = 0.05 + Math.random() * 0.09; o.scale.setScalar(s); this.scene.add(o); const a = Math.random() * 6.28, v = pow * (0.4 + Math.random()); this.fx.push({ o, t: 0, life: 0.5 + Math.random() * 0.4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.5 + Math.random() * pow, s }); } }
  ring(x, z, mat, size, life) { const o = new THREE.Mesh(View.G.ring, mat); o.position.set(x, 0.08, z); this.scene.add(o); this.fx.push({ o, t: 0, life: life || 0.6, ring: size }); }
  event(e, sim) {
    const p = sim.p;
    if (e.type === 'item') { const o = this.itemObjs.find(i => i.k === key(e.x, e.z)); if (o) { this.dyn.remove(o.g); this.itemObjs.splice(this.itemObjs.indexOf(o), 1); } this.burst(e.x, 0.6, e.z, e.k === 'clock' ? this.clockMat : this.accMat, 8, 2); this.ring(e.x, e.z, e.k === 'clock' ? this.clockMat : this.accMat, e.k === 'shard' ? 1 : e.k === 'clock' ? 9 : 2, e.k === 'clock' ? 1 : 0.5); }
    if (e.type === 'portal') { this.burst(...[e.from[0], 0.6, e.from[1]], this.accMat, 12, 2.5); this.focus.set(e.to[0], 0, e.to[1]); this.scarfPts = null; this.ring(e.to[0], e.to[1], this.accMat, 3, 0.8); this.burst(e.to[0], 0.6, e.to[1], this.whiteMat, 14, 3); }
    if (e.type === 'fall') { const n = this.crumbAt.get(key(e.x, e.z)); if (n !== undefined) this.fx.push({ crumb: n, x: e.x, z: e.z, t: 0, life: 0.6 }); }
    if (e.type === 'restore') { const n = this.crumbAt.get(key(e.x, e.z)); if (n !== undefined) this.fx.push({ crumb: n, x: e.x, z: e.z, t: 0, life: 0.5, up: true }); }
    if (e.type === 'crack') this.burst(e.x, 0.05, e.z, this.darkMat, 3, 1);
    if (e.type === 'hurt') { this.shake = 0.5; this.burst(p.x, 0.5, p.z, this.hotMat, 10, 2.4); }
    if (e.type === 'train') { this.shake = 0.9; this.burst(p.x, 0.6, p.z, this.hotMat, 16, 3.5); }
    if (e.type === 'squash') { this.shake = 0.5; this.burst(e.x, 0.8, e.z, this.moMat, 34, 4); this.ring(e.x, e.z, this.accMat, 3, 0.6); }
    if (e.type === 'echo') { this.shake = 0.6; this.burst(e.x, 0.6, e.z, this.moMat, 22, 3); this.ring(e.x, e.z, this.accMat, 3, 0.6); }
    if (e.type === 'jump' || e.type === 'land') { this.ring(e.x, e.z, this.accMat, 1.6, 0.45); this.burst(e.x, 0.1, e.z, this.whiteMat, 7, 1.6); }
    if (e.type === 'gate') this.shake = 0.25;
    if (e.type === 'smash') { this.shake = 0.4; this.burst(e.x, 0.6, e.z, this.gateMat, 16, 3); }
    if (e.type === 'emerge') { this.burst(e.x, 0.1, e.z, this.moMat, 18, 3); this.ring(e.x, e.z, this.moMat, 2.4, 0.7); }
    if (e.type === 'flash') { this.shake = 0.5; this.ring(p.x, p.z, this.whiteMat, 10, 0.6); this.burst(e.x, 0.9, e.z, this.moMat, 30, 4); }
    if (e.type === 'dead') this.shake = 1;
  }

  draw(sim, dt, o) {
    this.t += dt; U.uTime.value = this.t; const p = sim.p, w = sim.world;
    if (!this.org || this.org[2] !== w || this.org[0] !== Math.floor(p.tx / S) || this.org[1] !== Math.floor(p.tz / S)) { if (!this.org) this.focus.set(p.x, 0, p.z); this.rebuild(sim); }
    this.drawPlayer(sim, dt); this.drawMonster(sim, dt);
    U.uSlow.value += ((sim.slow > 0 ? 1 : 0) - U.uSlow.value) * Math.min(1, dt * 6); U.uDanger.value += (o.danger - U.uDanger.value) * Math.min(1, dt * 5);
    this.waterMat.uniforms.uSwim.value = p.swim ? 1 : 0;
    // мерцание ламп
    const fl = this.calm ? 1 : 1 - (Math.sin(this.t * 1.3) * Math.sin(this.t * 0.7 + 2) > 0.8 ? 0.12 * (Math.sin(this.t * 60) > 0 ? 1 : 0) : 0) - o.danger * 0.12; // в офисе свет гаснет каждые 14 секунд
    const bt = sim.levelTime % 14; this.dark = !!this.th.blackout && !o.menu && bt > 9.5; const pre = this.th.blackout && !o.menu && !this.calm && bt > 8.5 && !this.dark && Math.sin(this.t * 37) > 0.2 ? 0.35 : 0;
    this.dk += ((this.dark ? 1 : pre) - this.dk) * Math.min(1, dt * 14); U.uNear.value = this.th.near * (1 - this.dk * 0.86); U.uFar.value = this.th.far * fl * (1 - this.dk * 0.72);
    this.grassMat.uniforms.uPl.value.set(p.x, 0, p.z);
    for (const { r, m, lamps } of this.trains) {
      const t = trainAt(r, sim.time), half = CFG.trainLen / 2, a = t.pos === null ? 0 : Math.max(0.5, t.pos - half), b = t.pos === null ? 0 : Math.min(7.5, t.pos + half), on = b - a > 0.05;
      for (const l of lamps) l.visible = t.warn && Math.sin(this.t * 22) > -0.2;
      m.forEach((o, i) => { o.visible = on; if (!on) return; const w = [0.8, 0.84, 0.83][i], h = [0.86, 0.14, 0.24][i], len = b - a - (i === 2 ? 0.03 : 0), x = r.o + (a + b) / 2; if (r.axis === 'x') { o.position.x = x; o.position.z = r.v; o.scale.set(len, h, w); } else { o.position.x = r.v; o.position.z = x; o.scale.set(w, h, len); } });
    }
    if (this.pistAt.length) {
      for (const a of this.pistAt) { const st = pistonAt(a[3], sim.time), held = st.up && !sim.blocked(a[1], a[2]), h = held ? 0 : st.h; a[4] += (h - a[4]) * Math.min(1, dt * 22); M4.makeScale(0.86, 0.8, 0.86); M4.setPosition(a[1], -0.42 + a[4] * 0.8, a[2]); this.pist.setMatrixAt(a[0], M4); }
      this.pist.instanceMatrix.needsUpdate = true;
    }
    for (const s of this.spikes) { const h = spikeAt(s.phase, sim.time).h; s.position.y = -0.62 + h * 0.62; s.visible = h > 0.01; }
    for (const i of this.itemObjs) { i.g.rotation.y = this.t * 1.8 + i.b; i.g.position.y = 0.52 + i.lift + Math.sin(this.t * 2.5 + i.b) * 0.07; }
    for (const g of this.gateObjs) { const shut = sim.gates.get(g.k) > 0 ? 1 : 0; g.v += (shut - g.v) * Math.min(1, dt * 16); g.d.scale.y = 0.05 + g.v * 1.15; g.d.position.y = 1.2 - g.v * 0.58; }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt; const k = f.t / f.life;
      if (f.crumb !== undefined) { if (this.crumbAt.get(key(f.x, f.z)) === f.crumb) this.moveCrumb(f.crumb, f.x, f.z, f.up ? -2 * Math.max(0, 1 - k) * (1 - k) : k >= 1 ? -30 : -5 * k * k); if (k >= 1) this.fx.splice(i, 1); continue; }
      if (k >= 1) { this.scene.remove(f.o); this.fx.splice(i, 1); continue; }
      if (f.ring) { const s = f.ring * (1 - (1 - k) * (1 - k)); f.o.scale.set(s, 1 - k, s); } else { f.vy -= dt * 9; f.o.position.x += f.vx * dt; f.o.position.y = Math.max(0.03, f.o.position.y + f.vy * dt); f.o.position.z += f.vz * dt; f.o.rotation.x += dt * 8; f.o.scale.setScalar(f.s * (1 - k)); }
    }
    // камера
    const look = o.menu ? 0 : 1.7, ax = p.moving ? DX[p.dir] * look : 0, az = p.moving ? DZ[p.dir] * look : 0, f = this.focus, k = 1 - Math.exp(-dt * 4.2);
    f.x += (p.x + ax - f.x) * k; f.z += (p.z + az - f.z) * k; U.uP.value.set(f.x - ax * 0.5, 0, f.z - az * 0.5);
    this.zoom += ((o.zoom || 1) - this.zoom) * Math.min(1, dt * 2.5); this.shake = Math.max(0, this.shake - dt * 1.6);
    const hh = (this.aspect > 1.25 ? 7.6 : this.aspect > 0.8 ? 8.4 : 6.0 / this.aspect) / this.zoom, c = this.cam; const hf = Math.min(hh, 13);
    c.left = -hf * this.aspect; c.right = hf * this.aspect; c.top = hf; c.bottom = -hf; c.updateProjectionMatrix();
    const sh = this.calm ? 0 : this.shake * this.shake * 0.45 + o.danger * 0.02, sx = (Math.random() - 0.5) * sh, sz = (Math.random() - 0.5) * sh;
    // в меню сдвигаем мир вправо, чтобы текст слева не спорил с героем
    const off = o.menu && this.aspect > 1.1 ? hf * this.aspect * 0.36 : 0, oy = o.menu && this.aspect <= 1.1 ? -hf * 0.42 : 0, bx = -off * 0.7071, bz = off * 0.7071;
    c.position.set(f.x + 45 + sx + bx - oy * 0.4, 45 + oy * 0.8, f.z + 45 + sz + bz - oy * 0.4); c.lookAt(f.x + sx + bx - oy * 0.4, oy * 0.8, f.z + sz + bz - oy * 0.4);
    const gx = Math.round(f.x), gz = Math.round(f.z); this.sun.target.position.set(gx, 0, gz); this.sun.position.set(gx - 17, 30, gz + 9);
    this.arrow.visible = !o.menu && !sim.dead; const [ex, ez] = w.exitCell, an = Math.atan2(ex - p.x, ez - p.z), rr = 1.15 + Math.sin(this.t * 5) * 0.06; this.arrow.position.set(p.x + Math.sin(an) * rr, 0.14, p.z + Math.cos(an) * rr); this.arrow.rotation.y = an;
    const dp = this.dustG.attributes.position.array, wrap = (v, c0) => c0 - 15 + (((v - c0 + 15) % 30) + 30) % 30;
    for (let i = 0; i < dp.length; i += 3) { this.dustP[i] += dt * 0.12; dp[i] = wrap(this.dustP[i] + Math.sin(this.t * 0.4 + i) * 0.5, f.x); dp[i + 1] = 0.6 + ((this.dustP[i + 1] + this.t * 0.15) % 5); dp[i + 2] = wrap(this.dustP[i + 2], f.z); } this.dustG.attributes.position.needsUpdate = true;
    this.r.render(this.scene, c); this.stale = false;
  }
  // координаты монстра на экране, -1..1
  screen(x, z) { return V.set(x, 0.8, z).project(this.cam); }
}
// скруглённое дерево: капсула с основанием в нуле
THREE.CapsuleLike = function () { const pts = [new THREE.Vector2(0.42, 0)]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * 0.45), 0.72 + Math.sin(a) * 0.3)); } return new THREE.LatheGeometry(pts, 16); };
View.G = {
  pool: new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), spike: new THREE.ConeGeometry(0.1, 0.6, 4).translate(0, 0.3, 0), disc: new THREE.CylinderGeometry(0.5, 0.5, 0.06, 32), beam: new THREE.CylinderGeometry(0.44, 0.44, 1.6, 24, 1, true),
  roof: new THREE.ConeGeometry(0.72, 0.55, 4).rotateY(Math.PI / 4), shard: new THREE.OctahedronGeometry(0.17).scale(0.8, 1.35, 0.8), clock: new THREE.TorusGeometry(0.24, 0.055, 8, 24).rotateX(Math.PI / 2), face: new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24),
  lamp: new THREE.SphereGeometry(0.13, 12, 8), tip: new THREE.ConeGeometry(0.2, 0.42, 3).rotateX(Math.PI / 2).scale(1, 0.25, 1), bottle: new THREE.CylinderGeometry(0.13, 0.15, 0.42, 12), label: new THREE.CylinderGeometry(0.155, 0.16, 0.16, 12), cap: new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), ring: new THREE.TorusGeometry(1, 0.045, 6, 48).rotateX(Math.PI / 2)
};
window.View = View; window.THEMES = THEMES;
})();
