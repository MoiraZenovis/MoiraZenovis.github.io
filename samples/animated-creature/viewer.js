import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';

const box = document.getElementById('viewer'), canvas = box.querySelector('canvas'), note = document.getElementById('viewer-note');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = () => { box.classList.add('failed'); note.textContent = 'The live view needs WebGL, which this browser did not start. The picture shows the same model.'; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { fail(); }
if (renderer) start();

function start() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7da);
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a78, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.6); sun.position.set(3, 6, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .02; scene.add(sun);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9c9a6, roughness: 1 }));
  floor.receiveShadow = true; floor.scale.setScalar(2.1); scene.add(floor);
  const turn = new THREE.Group(); scene.add(turn);

  const loader = new GLTFLoader(), models = {}, clips = [...document.querySelectorAll('[data-clip]')], picks = [...document.querySelectorAll('[data-model]')], wire = document.getElementById('wire');
  let cur = null, spin = .55, dragged = calm, last = null, still = calm;

  async function show(name) {
    picks.forEach(b => b.setAttribute('aria-pressed', b.dataset.model === name));
    let m = models[name];
    if (!m) {
      const { scene: model, animations } = await loader.loadAsync(name + '.glb');
      // Fit any model to the view, standing on the floor
      const size = new THREE.Box3().setFromObject(model), k = 2 / (size.max.y - size.min.y), c = size.getCenter(new THREE.Vector3());
      model.scale.setScalar(k); model.position.set(-c.x * k, -size.min.y * k, -c.z * k);
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      const mixer = new THREE.AnimationMixer(model), acts = {};
      for (const a of animations) acts[a.name] = mixer.clipAction(a);
      acts.Attack.setLoop(THREE.LoopOnce); acts.Attack.clampWhenFinished = true;
      m = models[name] = { model, mixer, acts, now: 'Idle', back: 'Idle' };
      // A fading Attack also reports "finished", so return only if it is still the current clip
      mixer.addEventListener('finished', () => { if (m.now === 'Attack') play(m, m.back); });
    }
    if (picks.find(b => b.getAttribute('aria-pressed') === 'true').dataset.model !== name) return;  // another one was picked while this loaded
    if (cur) turn.remove(cur.model);
    cur = m; turn.add(m.model); setWire(); play(m, 'Idle'); m.mixer.update(0);
  }
  function play(m, n) {
    const from = m.acts[m.now], to = m.acts[n];
    if (n === 'Attack' && m.now !== 'Attack') m.back = m.now;
    to.reset().setEffectiveWeight(1).play(); if (from !== to) from.crossFadeTo(to, .18, false);
    m.now = n; if (m === cur) { box.dataset.now = n; clips.forEach(b => b.setAttribute('aria-pressed', b.dataset.clip === n)); }
  }
  function setWire() { const on = wire.getAttribute('aria-pressed') === 'true'; cur.model.traverse(o => { if (o.isMesh) o.material.wireframe = on; }); }

  clips.forEach(b => { b.onclick = () => { still = false; play(cur, b.dataset.clip); }; });
  picks.forEach(b => { b.onclick = () => show(b.dataset.model).catch(fail); });
  wire.onclick = () => { wire.setAttribute('aria-pressed', wire.getAttribute('aria-pressed') !== 'true'); setWire(); };
  canvas.onpointerdown = e => { last = e.clientX; dragged = true; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (last !== null) { spin += (e.clientX - last) * .01; last = e.clientX; } };
  canvas.onpointerup = canvas.onpointercancel = () => { last = null; };
  canvas.onkeydown = e => { const d = { ArrowLeft: -.15, ArrowRight: .15 }[e.key]; if (d) { spin += d; dragged = true; e.preventDefault(); } };

  show('magmaw').then(() => {
    [...clips, ...picks, wire].forEach(b => { b.disabled = false; }); box.classList.add('ready');
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), .1), w = box.clientWidth, h = box.clientHeight, r = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.floor(w * r) || canvas.height !== Math.floor(h * r)) { renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      camera.position.set(0, 2.1, camera.aspect < 1.2 ? 7.4 : 5.6); camera.lookAt(0, .95, 0);
      if (!dragged) spin += dt * .25;
      turn.rotation.y = spin; cur.mixer.update(still ? 0 : dt); renderer.render(scene, camera);
    });
  }).catch(fail);
}
