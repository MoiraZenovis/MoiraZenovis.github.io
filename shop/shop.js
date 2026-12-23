// The shop on the front page: a small PS1-style room built from Moira's free samplers.
import * as THREE from '../lib/three.module.js';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';

const root = document.getElementById('shop'), canvas = root.querySelector('canvas'), tag = root.querySelector('.tag'), mark = root.querySelector('.mark');
const say = document.getElementById('say'), more = document.getElementById('more'), show = document.getElementById('showme'), count = document.getElementById('found');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Blender (x, y, z up) to three.js
const at = (x, y, z) => new THREE.Vector3(x, z, -y);
const KIT = { yoru: ['YORU MART', '/kits/yoru-mart/'], quiet: ['QUIET HOURS', '/kits/quiet-hours/'], train: ['LAST CAR', '/kits/last-car/'], spin: ['SPIN CYCLE', '/kits/spin-cycle/'], refill: ['NIGHT REFILL', '/kits/night-refill/'], forge: ['FIVE FORGES', '/kits/five-forges/'], hook: ['HOOKSET', '/kits/hookset/'], second: ['SECOND LOOK', '/kits/second-look/'], cub: ['CUBBLOOM', '/kits/cubbloom/'], sky: ['SKYGLOW', '/kits/skyglow/'], low: ['LOWBURN', '/kits/lowburn/'] };
// name: [label, kit, what is different when it changes]
const ITEMS = {
  clock: ['Wall clock', 'yoru', 'The clock now counts to 13.'],
  poster: ['Iced tea poster', 'yoru', 'The woman on the poster turned to look at you.'],
  painting: ['Lake painting', 'quiet', 'The figure by the lake is closer.'],
  lift: ['Lift indicator', 'quiet', 'The lift went to floor 13.'],
  sign: ['Train display', 'train', 'The display says "Do not get off".'],
  screen: ['Security camera', 'second', 'Something is different at the end of that corridor.'],
  sword3: ['Rare sword', 'forge', 'The middle sword is gone.'],
  cub: ['Mosscub', 'cub', 'The bear cub turned its back on you.'],
  sword1: ['Common sword', 'forge'], sword2: ['Uncommon sword', 'forge'], sword4: ['Epic sword', 'forge'], sword5: ['Legendary sword', 'forge'],
  noodles: ['Cup noodles', 'yoru'], wetsign: ['Wet floor sign', 'spin'], golem: ['Magmaw', 'cub'], candle: ['Candle flame, in the style of', 'low'], window: ['Night sky', 'sky'],
};
// things that are part of the room mesh: [label, kit, box centre, box size] in Blender units
const SPOTS = [['Detergent and bleach', 'spin', [-2.42, 2.98, .33], [1.36, .4, .4]], ['Noodles', 'yoru', [-2.76, 2.98, .75], [.68, .4, .36]], ['Canned coffee', 'train', [-2.08, 2.98, .75], [.68, .4, .36]], ['Bottled tea', 'yoru', [-2.86, 2.98, 1.17], [.5, .4, .36]], ['Medicine', 'refill', [-2.16, 2.98, 1.17], [.84, .4, .36]], ['Rice triangles', 'yoru', [-2.76, 2.98, 1.58], [.68, .4, .34]], ['Prescription bags', 'refill', [-2.08, 2.98, 1.58], [.68, .4, .34]], ['Shopping baskets', 'yoru', [-2.78, 2.98, 2], [.5, .4, .38]], ['Bakery bag', 'train', [-2.4, 2.98, 1.98], [.28, .2, .34]], ['Fish tank', 'hook', [2.32, 2.5, 1], [1.24, .3, .55]], ['Suitcase', 'quiet', [1.62, 1.95, .45], [.5, .35, .95]], ['Umbrella stand', 'yoru', [2.2, 2, .4], [.35, .35, .85]], ['Price card', 'yoru', [.13, 1.57, 1.02], [.18, .06, .2]], ['Newspaper', 'train', [.42, 1.75, .93], [.42, .3, .04]], ['Room service', 'quiet', [.72, 1.85, .99], [.5, .34, .16]], ['Potted plant', 'quiet', [3.3, 2.65, .6], [.46, .3, 1.1]], ['Recycling station', 'yoru', [-3.18, 1.35, .5], [.5, 1.3, 1]], ['Shopping basket', 'refill', [2.72, 2, .17], [.36, .36, .36]]];

const G = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2(480, 270) }, uPower: { value: 1 } };
const DITHER = `
float bayer(vec2 p){ivec2 i=ivec2(mod(p,4.));int n=i.x+i.y*4;
 int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[n])+.5)/16.;}
vec4 ps1(vec3 lin){vec3 c=pow(clamp(lin,0.,1.),vec3(.4545));return vec4(floor(c*31.+bayer(gl_FragCoord.xy))/31.,1.);}`;
const SNAP = `vec4 p=projectionMatrix*viewMatrix*w;vec2 g=uRes*.5;p.xy=floor(p.xy/p.w*g+.5)/g*p.w;gl_Position=p;`;

/** The room's own material: texture x baked light, vertices snapped to the pixel grid, 15-bit colour with ordered dither. */
function psx(map, { glow = 0, skin = false, bend = false, tint = 1, sharp = false } = {}) {
  if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = sharp === 'soft' ? THREE.LinearFilter : sharp ? THREE.NearestFilter : THREE.NearestMipmapLinearFilter; map.needsUpdate = true; }
  return new THREE.ShaderMaterial({
    uniforms: { ...G, map: { value: map }, glow: { value: glow }, tint: { value: new THREE.Vector3().setScalar(tint) }, phase: { value: 0 } }, side: bend ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(skin ? { SKIN: 1 } : {}), ...(bend ? { BEND: 1 } : {}) },
    vertexShader: `uniform vec2 uRes;uniform float uTime,phase;varying vec2 vUv;varying vec3 vL;
#include <skinning_pars_vertex>
#if !defined(SKIN) && !defined(BEND)
attribute vec4 light;
#endif
void main(){vUv=uv;vec3 transformed=position;
#ifdef BEND
 float k=clamp(.1-position.z,0.,1.);transformed.x+=sin(uTime*7.+phase+position.z*9.)*k*.16;
#endif
#ifdef SKIN
 #include <skinbase_vertex>
 #include <skinning_vertex>
#endif
 vec4 w=modelMatrix*vec4(transformed,1.);
#if defined(SKIN)||defined(BEND)
 vec3 n=normal;
 #ifdef SKIN
 n=(boneMatX*skinWeight.x+boneMatY*skinWeight.y)*vec4(normal,0.)==vec4(0.)?normal:normalize(((boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w)*vec4(normal,0.)).xyz);
 #endif
 n=normalize(mat3(modelMatrix)*n);vL=mix(vec3(.24,.23,.22),vec3(1.12,1.02,.84),clamp(dot(n,normalize(vec3(.25,.9,.5)))*.55+.45,0.,1.));
#else
 vL=light.rgb*2.;
#endif
 ${SNAP}}`,
    fragmentShader: `uniform sampler2D map;uniform float glow,uPower;uniform vec3 tint;varying vec2 vUv;varying vec3 vL;${DITHER}
void main(){vec4 t=texture2D(map,vUv);if(t.a<.5)discard;gl_FragColor=ps1(t.rgb*(vL*tint*uPower*1.35+glow));}` });
}
/** A flat card with its own fragment shader. */
const card = (frag, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ uniforms: { ...G, ...uniforms }, vertexShader: `uniform vec2 uRes;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);${SNAP}}`, fragmentShader: `uniform float uTime,uPower;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}${DITHER}${frag}`, ...extra });

const NIGHT = `uniform sampler2D map;void main(){vec3 c=texture2D(map,vUv).rgb;float r=0.;
 for(int k=0;k<3;k++){float s=float(k);vec2 g=vec2(vUv.x*(34.+s*13.)+vUv.y*2.4,vUv.y*(2.2+s*.7)+uTime*(2.6-s*.55));float a=h(floor(g)+s*7.);r+=step(.86,a)*smoothstep(.6,1.,fract(g.y))*step(abs(fract(g.x)-.5),.13)*(.42-s*.1);}
 float slide=step(.965,h(vec2(floor(vUv.x*70.),3.)))*smoothstep(.93,1.,fract(vUv.y*1.3+uTime*.07+h(vec2(floor(vUv.x*70.),1.))));
 gl_FragColor=ps1(c*1.15+vec3(.3,.4,.55)*r+vec3(.25,.33,.42)*slide);}`;
const WATER = `void main(){vec2 u=vUv;float c=ns(u*vec2(9.,4.)+vec2(uTime*.35,uTime*.2))*ns(u*vec2(13.,6.)-vec2(uTime*.28,-uTime*.3));vec3 a=mix(vec3(.01,.1,.16),vec3(.08,.62,.62),u.y*.8+.1);
 a+=vec3(.3,.75,.6)*smoothstep(.3,.5,c)*.5*u.y;float b=0.;for(int i=0;i<5;i++){float f=float(i);vec2 p=vec2(.12+f*.19+sin(uTime*2.+f*3.+u.y*9.)*.006,fract(uTime*(.09+f*.017)+f*.37));vec2 d=(u-p)*vec2(2.4,1.);b+=step(length(d),.013+.004*mod(f,2.));}
 gl_FragColor=ps1(a+vec3(.5,.8,.8)*b);}`;
const TV = `uniform sampler2D map;void main(){float t=floor(uTime*12.)/12.;vec2 u=vUv;float band=smoothstep(.0,.08,fract(u.y-t*.13))*smoothstep(.2,.08,fract(u.y-t*.13));u.x+=(h(vec2(floor(u.y*70.),t))-.5)*(.012+band*.09);
 vec3 c=vec3(texture2D(map,u+vec2(.006,0)).r,texture2D(map,u).g,texture2D(map,u-vec2(.008,0)).b);c=c*1.6+(h(u*91.+t)-.5)*(.1+band*.35);c*=.82+.18*step(.5,fract(vUv.y*36.));
 vec2 e=abs(vUv-.5);c*=smoothstep(.56,.34,max(e.x,e.y));gl_FragColor=ps1(max(c,0.)*vec3(.95,1.05,1.1));}`;
const FLAME = `void main(){float t=floor(uTime*12.)/12.;vec2 u=vec2(vUv.x-.5,vUv.y);u.x+=(ns(vec2(t*2.3,u.y*2.6-t*2.2))-.5)*.34*u.y;float w=.2*smoothstep(0.,.2,u.y)*(1.-smoothstep(.2,.96,u.y));float d=abs(u.x)/max(w,.001);if(d>1.)discard;
 vec3 c=d<.42&&u.y<.5?vec3(1.,.9,.55):d<.75?vec3(1.,.55,.1):vec3(.85,.2,.03);if(u.y<.12)c=vec3(.15,.25,.8);gl_FragColor=ps1(c);}`;
const STEAM = `void main(){float t=floor(uTime*10.)/10.;vec2 u=vUv;u.x+=(ns(vec2(u.y*3.-t*.7,4.))-.5)*.5*u.y;float d=smoothstep(.2+.12*u.y,.0,abs(u.x-.5))*ns(vec2(u.x*5.,u.y*4.-t*1.1))*smoothstep(0.,.12,u.y)*smoothstep(1.,.35,u.y);if(d*1.1<bayer(gl_FragCoord.xy)*.6+.08)discard;gl_FragColor=ps1(vec3(.72,.7,.64)*uPower);}`;

const fail = () => { root.classList.add('still'); say.textContent = 'A picture of the shop. Everything on its shelves is in the kits below.'; };
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' }); } catch { fail(); }
if (renderer) begin().catch(fail);

async function begin() {
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;  // the shaders write display colour themselves
  const load = new GLTFLoader(), base = new URL('./', import.meta.url).href, tex = u => new THREE.TextureLoader().loadAsync(base + u).then(t => (t.colorSpace = THREE.SRGBColorSpace, t));
  const [shop, fishes, golemG, cubG, tv, tvX] = await Promise.all([...['shop.glb', 'fish.glb', 'golem.glb', 'cub.glb'].map(f => load.loadAsync(base + f)), tex('tv.png'), tex('tv_x.png')]);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(.62, .57, .44);
  const cam = new THREE.PerspectiveCamera(29, 2, .1, 30), obj = {}, hits = [], mats = new Map();
  const GLOW = { sign: .75, sign_x: .75, lift: .75, lift_x: .75, sword5: .3, sword4: .22, candle: .25 };
  const BRIGHT = { sword2: 2.2, sword3: 2.6, sword4: 1.5, sword5: 1.5 };
  shop.scene.updateMatrixWorld(true);
  shop.scene.traverse(o => {
    if (!o.isMesh) return;
    const top = o.parent !== shop.scene && o.parent.name ? o.parent.name : o.name, g = o.geometry;
    if (g.attributes.color) { g.setAttribute('light', g.attributes.color); g.deleteAttribute('color'); }
    const special = { window: () => card(NIGHT, { map: { value: o.material.map } }), water: () => card(WATER), screen: () => card(TV, { map: { value: tv } }) }[top];
    if (special) { if (o.material.map) o.material.map.magFilter = THREE.NearestFilter; o.material = special(); }
    else { const k = o.material.uuid + (GLOW[top] || 0); if (!mats.has(k)) mats.set(k, psx(o.material.map, { glow: GLOW[top] || 0, tint: BRIGHT[top] || 1, sharp: /^(sign|poster)/.test(top) ? 'soft' : /^(clock|painting|lift)/.test(top) })); o.material = mats.get(k); }
    (obj[top] ||= []).push(o); o.userData.item = top;
  });
  scene.add(shop.scene);
  for (const k in obj) if (k.endsWith('_x')) obj[k].forEach(o => { o.visible = false; });

  // creatures
  const mixers = [], beast = (g, name, h, pos, turn) => {
    const m = g.scene, size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()), holder = new THREE.Group();
    m.traverse(o => { if (o.isMesh) { o.material = psx(o.material.map, { skin: true, glow: name === 'golem' ? .12 : 0 }); o.frustumCulled = false; o.userData.item = name; (obj[name] ||= []).push(o); } });
    m.scale.setScalar(h / size.y); holder.add(m); holder.position.copy(pos); holder.rotation.y = turn; scene.add(holder);
    const x = new THREE.AnimationMixer(m), a = {}; g.animations.forEach(c => { a[c.name] = x.clipAction(c); }); a.Idle.play(); mixers.push(x); return { holder, x, a, turn };
  };
  const golem = beast(golemG, 'golem', .36, at(1.07, 1.62, .92), -.35), cub = beast(cubG, 'cub', .62, at(-1.33, 1.95, 0), .45);
  if (golem.a.Attack) { golem.a.Attack.setLoop(THREE.LoopOnce); golem.x.addEventListener('finished', () => { golem.a.Idle.reset().play().crossFadeFrom(golem.a.Attack, .15); }); }
  // blob shadow under the cub
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(.75, .8), card('void main(){if(length((vUv-.5)*2.)*.9>bayer(gl_FragCoord.xy)*.5+.5)discard;gl_FragColor=ps1(vec3(.16,.14,.1));}', {}, { transparent: false })); blob.rotation.x = -Math.PI / 2; blob.position.copy(at(-1.33, 1.95, .006)); scene.add(blob);

  // fish
  const fish = []; fishes.scene.traverse(o => { if (o.isMesh) fish.push(o); });
  [[.56, .34, 1.0, 2.74, .16, 0], [.95, .36, .92, 2.6, .24, 2], [.56, .34, 1.12, 2.66, .2, 4]].forEach(([s, r, z, y, sp, ph], i) => { const f = fish[i]; if (!f) return; f.material = psx(f.material.map, { bend: true, tint: 1.1 }); f.material.uniforms.phase.value = ph; f.scale.setScalar(s); f.frustumCulled = false; Object.assign(f.userData, { r, z, y, sp, ph }); scene.add(f); });
  const swim = t => fish.forEach(f => { const u = f.userData, a = t * u.sp * 1.6 + u.ph, v = Math.cos(a); f.position.copy(at(2.32 + Math.sin(a) * u.r, u.y + .07 * Math.sin(a * 2), u.z + .03 * Math.sin(a * 2.3))); f.rotation.y = Math.PI / 2 * THREE.MathUtils.clamp(v * 4, -1, 1); });

  // flame and steam
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(.1, .17), card(FLAME)); flame.position.copy(at(.6, 1.55, 1.13)); scene.add(flame);
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(.2, .36), card(STEAM)); steam.position.copy(at(-.08, 1.6, 1.23)); scene.add(steam);

  // what can be pointed at
  for (const k in ITEMS) if (k !== 'window') (obj[k] || []).forEach(o => hits.push(o));  // the night sky runs on behind the wall, so it gets its own box
  const pad = (k, x, y, z, w, h, d = .06) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.copy(at(x, y, z)); m.visible = false; m.userData.item = k; hits.push(m); m.updateMatrixWorld(); return m; };
  const box = { clock: pad('clock', -.7, 3.17, 1.84, .5, .5), poster: pad('poster', -1.34, 3.17, 1.58, .48, .94), painting: pad('painting', 1.38, 3.17, 1.66, .76, .54), lift: pad('lift', 1.38, 3.16, 2.18, .58, .2), sign: pad('sign', -1, 3.12, 2.37, 1.02, .22), screen: pad('screen', -.645, 1.57, 1.12, .4, .36), sword3: pad('sword3', .32, 3.1, 1.75, .2, .95), cub: pad('cub', -1.33, 1.95, .31, .5, .62, .4), window: pad('window', 2.6, 3.2, 1.78, 1.3, .95), golem: pad('golem', 1.07, 1.62, 1.1, .4, .4, .2), candle: pad('candle', .6, 1.55, 1.08, .1, .3) };
  for (const i of [1, 2, 4, 5]) box['sword' + i] = pad('sword' + i, -.14 + (i - 1) * .23, 3.1, 1.75, .19, .95);
  SPOTS.forEach(([n, k, c, s], i) => { const m = pad('spot' + i, ...c, s[0], s[2], s[1]); ITEMS['spot' + i] = [n, k]; box['spot' + i] = m; });
  for (const k of ['noodles', 'wetsign']) if (obj[k]) box[k] = obj[k][0];

  // the changes
  const change = {
    screen: on => { obj.screen[0].material.uniforms.map.value = on ? tvX : tv; },
    sword3: on => obj.sword3.forEach(o => { o.visible = !on; }),
    cub: on => { cub.holder.rotation.y = on ? cub.turn + Math.PI : cub.turn; },
  };
  for (const k of ['clock', 'poster', 'painting', 'lift', 'sign']) change[k] = on => { obj[k].forEach(o => { o.visible = !on; }); obj[k + '_x'].forEach(o => { o.visible = on; }); };
  const order = Object.keys(change).sort(() => Math.random() - .5), start = order.indexOf('clock'); [order[0], order[start]] = [order[start], order[0]];  // the clock is a fair first one
  let odd = null, turnNo = 0, still = false; const found = new Set();  // found: spotted by hand, not shown
  let next = 6, dip = 9, held = null;
  const talk = (text, kit, again) => { say.textContent = text; more.hidden = !kit; if (kit) { more.textContent = `See ${KIT[kit][0]}`; more.href = KIT[kit][1]; } if (again !== undefined) show.hidden = !again; };
  const flip = () => { const k = order[turnNo % order.length]; change[k](true); odd = k; dip = 0; talk(panMax > .4 ? 'Something just changed. Drag to look around, then tap it.' : 'Something in the shop just changed. Click it.', null, true); root.dataset.odd = k; };
  const X = { clock: -.7, poster: -1.34, painting: 1.38, lift: 1.38, sign: -1, screen: -.6, sword3: .32, cub: -1.33 };
  const settle = byHand => {
    const had = found.size; if (byHand) found.add(odd);
    if (!byHand && panMax > .4) look.pan = THREE.MathUtils.clamp(X[odd], -panMax, panMax);
    const k = odd; odd = null; held = k; delete root.dataset.odd; turnNo++;
    count.textContent = found.size ? `${found.size} of ${order.length} found` : ''; ring(k, true);
    talk((had < found.size && found.size === order.length ? 'That makes all eight. ' : '') + ITEMS[k][2], ITEMS[k][1], false); next = time + 7;
  };
  const corner = new THREE.Vector3(), rect = m => { const b = new THREE.Box3().setFromObject(m), q = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam); const x = (corner.x + 1) / 2 * root.clientWidth, y = (1 - corner.y) / 2 * root.clientHeight; q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], y); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], y); } return q; };
  let ringOn = null, ringTill = 0, time = 0, clock = 0;  // time: the game, stops with Pause; clock: always runs
  function ring(k, hit) { ringOn = k; ringTill = clock + (hit ? 5 : 1.6); mark.classList.toggle('hit', !!hit); }

  // looking around
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = { x: 0, y: 0, tx: 0, ty: 0, pan: 0 }; let over = null, down = null, panMax = 0;
  const pick = e => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam); const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.item.replace(/_x$/, '') : null; };
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    if (down) { look.pan = THREE.MathUtils.clamp(down.pan - (e.clientX - down.x) / r.width * 2 * panMax * 1.2, -panMax, panMax); if (Math.abs(e.clientX - down.x) > 6) down.moved = true; return; }
    if (!calm && !still && e.pointerType === 'mouse') { look.tx = (e.clientX - r.left) / r.width * 2 - 1; look.ty = (e.clientY - r.top) / r.height * 2 - 1; }
    over = pick(e); canvas.style.cursor = over ? 'pointer' : ''; tag.hidden = !over;
    if (over) { const [n, k] = ITEMS[over]; tag.textContent = `${n} ${over === 'candle' ? '' : '/ '}${KIT[k][0]}`; const x = e.clientX - r.left, w = tag.offsetWidth; tag.style.transform = `translate(${Math.round(Math.min(Math.max(8, x + 14), r.width - w - 8))}px,${Math.round(Math.max(8, e.clientY - r.top - 40))}px)`; }
  });
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, pan: look.pan, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d || d.moved) return; const k = pick(e); if (!k) return;
    if (k === odd) return settle(true);
    ring(k); talk(ITEMS[k][0] + (k === 'candle' ? ' ' + KIT.low[0] : '') + (odd ? '. Nothing wrong with this one.' : '.'), ITEMS[k][1], !!odd);
    if (k === 'golem' && golem.a.Attack) { golem.a.Attack.reset().play(); golem.a.Attack.crossFadeFrom(golem.a.Idle, .12); }
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('pointerleave', () => { tag.hidden = true; look.tx = look.ty = 0; });
  const pause = document.getElementById('pause'); if (pause) { pause.hidden = calm; pause.textContent = 'Pause'; pause.onclick = () => { still = !still; pause.textContent = still ? 'Play' : 'Pause'; }; }
  show.onclick = () => { if (odd) { settle(false); more.focus({ preventScroll: true }); } };  // the button hides itself, so hand the focus on

  function fit() {
    const w = root.clientWidth, h = root.clientHeight, dpr = window.devicePixelRatio || 1, size = Math.max(1, Math.round(h * dpr / 330)), hi = Math.round(h * dpr / size), wi = Math.round(w * dpr / size);
    renderer.setPixelRatio(1); renderer.setSize(wi, hi, false); G.uRes.value.set(wi, hi); cam.aspect = w / h;
    // tall enough for the wall sign and the counter, whatever the screen
    const half = 3.42, d = 6.1, v = THREE.MathUtils.clamp(2 * Math.atan(half / cam.aspect / d), .4625, .506); cam.fov = THREE.MathUtils.radToDeg(v); cam.updateProjectionMatrix();
    panMax = Math.max(0, half - Math.tan(v / 2) * d * cam.aspect); look.pan = THREE.MathUtils.clamp(look.pan, -panMax, panMax); canvas.style.touchAction = 'pan-y'; root.classList.toggle('drag', panMax > .4);
  }
  new ResizeObserver(fit).observe(root); fit(); if (panMax > .4) look.pan = .15;
  say.textContent = `${panMax > .4 ? 'Drag to look around.' : 'Keep an eye on the shop.'} Every so often, one thing changes.`;
  let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(root);
  let life = 0, prev = performance.now(), first = true;
  root.shop = { flip: k => { if (odd) change[odd](false); if (k) order[turnNo % order.length] = k; flip(); }, state: () => ({ odd, foundN: found.size, panMax, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), rect: k => rect(box[k]), cam };

  renderer.setAnimationLoop(now => {
    if (!seen || document.hidden) { prev = now; return; }
    if (now - prev < 30) return;                      // about 30 frames a second, like the consoles it copies
    const dt = Math.min(.1, (now - prev) / 1000); prev = now; clock += dt; if (!still) time += dt;
    if (!still && !odd && time > next) { if (held) { change[held](false); held = null; } if (time > next + 5 || turnNo === 0) flip(); }
    dip += dt; G.uPower.value = calm || still ? 1 : dip < .09 ? .3 : dip < .16 ? .95 : dip < .24 ? .45 : 1;
    if (!calm && !still) { G.uTime.value = life += dt; swim(life); mixers.forEach(m => m.update(dt)); }
    else if (first && calm) { G.uTime.value = 1.3; swim(1.3); mixers.forEach(m => m.update(0)); }
    look.x += (look.tx - look.x) * .08; look.y += (look.ty - look.y) * .08;
    cam.position.set(look.pan + look.x * .32, 1.5 - look.y * .1, 2.9); cam.lookAt(look.pan + look.x * .04, 1.17, -3.2);
    flame.lookAt(cam.position.x, flame.position.y, cam.position.z); steam.lookAt(cam.position.x, steam.position.y, cam.position.z);
    renderer.render(scene, cam);
    if (ringOn && clock < ringTill) { const q = rect(box[ringOn]); mark.hidden = false; mark.style.cssText = `left:${q[0] - 6}px;top:${q[1] - 6}px;width:${q[2] - q[0] + 12}px;height:${q[3] - q[1] + 12}px`; } else if (!mark.hidden) mark.hidden = true;
    if (first) { first = false; root.classList.add('live'); }
  });
}
