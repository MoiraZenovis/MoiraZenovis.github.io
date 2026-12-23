// A one-screen platformer that shows what SCUFF Lite's eight effects do. The switch changes nothing but the effects.
const W = 256, H = 144, FLOOR = 124
const FX = { jump_dust: [0, 32, 16, 7, 14, 1], land_dust: [16, 48, 16, 8, 14, 1], hit_spark: [32, 32, 32, 5, 18, 0], slash_h: [64, 64, 32, 7, 20, 0], death_poof: [96, 32, 32, 9, 14, 0], coin_sparkle: [128, 32, 32, 8, 16, 0], pop_small: [160, 16, 16, 4, 20, 0], explosion_small: [176, 32, 32, 10, 16, 0] }
const PLATFORMS = [[0, FLOOR, 256, 20], [34, 88, 62, 8], [150, 84, 74, 8], [100, 50, 44, 8]]
const PAL = { k: '#101a22', y: '#ffc93c', o: '#d98f1f', f: '#f2c79a', w: '#f4f1e4', t: '#1f8a74', d: '#125a4b', b: '#27384a', g: '#8fd14f', G: '#4d8f2c', r: '#c43d2b', R: '#8a2419', s: '#cfd6cf', n: '#a8713f', N: '#75492a' }

// sprites: one letter per pixel
const TOP = ['...kkkkkk...', '..kyyyyyyk..', '.kyyyyyyyykk', '.koooooooook', '..kffffffk..', '..kffkffkk..', '..kffffffk..', '..kttttttk..', '.kttttttttk.', '.kfkttttkfk.', '..kddddddk..']
const LEGS = { idle: ['..kbbkkbbk..', '..kbbkkbbk..', '..kwwkkwwk..'], a: ['..kbbkkbbk..', '.kbbk..kbbk.', '.kwwk..kwwk.'], b: ['...kbbbbk...', '...kbbbbk...', '...kwwwwk...'], air: ['..kbbkkbbk..', '.kwwk.kbbk..', '......kwwk..'] }
const SLIME = ['.....kkkk.....', '...kkggggkk...', '..kgwggggggk..', '.kgwggggggggk.', '.kggkggggkggk.', 'kgggkggggkgggk', 'kggggggggggggk', 'kGGGGGGGGGGGGk', '.kkkkkkkkkkkk.']
const CRATE = ['kkkkkkkkkkkk', 'knnnnnnnnnnk', 'knNNNNNNNNnk', 'knNnnnnnNNnk', 'knNnnnnNnNnk', 'knNnnnNnnNnk', 'knNnnNnnnNnk', 'knNnNnnnnNnk', 'knNNnnnnnNnk', 'knNNNNNNNNnk', 'knnnnnnnnnnk', 'kkkkkkkkkkkk']
const BARREL = ['.kkkkkkkk.', 'krrrrrrrrk', 'kssssssssk', 'krwrrrrrRk', 'krwryyrrRk', 'krwyyyyrRk', 'krwryyrrRk', 'krwrrrrrRk', 'kssssssssk', 'krrrrrrrRk', 'krrrrrrrRk', '.kkkkkkkk.']
function sprite(rows) {
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length
  const x = c.getContext('2d')
  rows.forEach((r, j) => [...r].forEach((p, i) => { if (PAL[p]) { x.fillStyle = PAL[p]; x.fillRect(i, j, 1, 1) } }))
  return c
}
const ART = { slime: sprite(SLIME), crate: sprite(CRATE), barrel: sprite(BARREL) }
for (const k in LEGS) ART['p_' + k] = sprite([...TOP, ...LEGS[k]])
const sheet = new Image(); sheet.src = new URL('fx.png', import.meta.url)

export function newWorld() {
  const g = { t: 0, seed: 7, fx: [], hits: 0, coins: 0, p: { x: 24, y: FLOOR, vx: 0, vy: 0, face: 1, ground: true, slash: 0, cool: 0, run: 0, held: false }, things: [], bot: { i: 0, wait: 20, until: 0 } }
  const add = (kind, x, y, w, h, hp) => g.things.push({ kind, x, y, w, h, hp, max: hp, hx: x, hy: y, dir: -1, alive: true, back: 0, hurt: 0, vx: 0 })
  add('slime', 172, FLOOR, 14, 9, 2); add('slime', 188, 84, 14, 9, 2)
  add('crate', 58, 88, 12, 12, 1); add('crate', 70, 88, 12, 12, 1); add('crate', 64, 76, 12, 12, 1)
  add('barrel', 228, FLOOR, 10, 12, 1); add('barrel', 239, FLOOR, 10, 12, 1)
  for (const [x, y] of [[86, 120], [104, 120], [122, 120], [160, 76], [214, 76], [134, 38], [122, 34], [110, 38], [42, 76]]) add('coin', x, y, 8, 8, 1)
  return g
}
const rnd = g => (g.seed = (g.seed * 16807) % 2147483647) / 2147483647
const spawn = (g, name, x, y, flip) => g.fx.push({ name, x: Math.round(x), y: Math.round(y), flip: !!flip, t: 0 })
const box = (a, b) => a.x - a.w / 2 < b.x + b.w / 2 && a.x + a.w / 2 > b.x - b.w / 2 && a.y - a.h < b.y && a.y > b.y - b.h

function kill(g, o) {
  if (!o.alive) return
  o.alive = false; o.back = g.t + (o.kind === 'coin' ? 300 : 260)
  if (o.kind === 'slime') spawn(g, 'death_poof', o.x, o.y - 6)
  if (o.kind === 'crate') spawn(g, 'pop_small', o.x, o.y - 6)
  if (o.kind === 'barrel') {
    spawn(g, 'explosion_small', o.x, o.y - 8)
    for (const n of g.things) if (n !== o && n.alive && n.kind !== 'coin' && Math.hypot(n.x - o.x, n.y - o.y) < 30) n.fuse = g.t + 7
  }
}

// one step is 1/60 s. inp: {l, r, jump, slash}
export function step(g, inp) {
  const p = g.p; g.t++
  p.vx += (((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) * 1.75 - p.vx) * 0.28
  if (Math.abs(p.vx) < 0.05) p.vx = 0
  if (inp.r !== inp.l && !p.slash) p.face = inp.r ? 1 : -1
  p.late = p.ground ? 6 : Math.max(0, (p.late || 0) - 1)  // a jump still counts just after the edge
  if (inp.jump && !p.held && p.late) { p.vy = -4.9; p.ground = false; p.late = 0; spawn(g, 'jump_dust', p.x, p.y) }
  if (!inp.jump && p.vy < -2) p.vy = -2
  p.held = inp.jump
  if (p.cool) p.cool--
  if (inp.slash && !p.cool) { p.slash = 14; p.cool = 22; p.hit = new Set(); spawn(g, 'slash_h', p.x + p.face * 15, p.y - 8, p.face < 0) }
  const was = p.ground, fall = p.vy
  p.x = Math.max(8, Math.min(W - 8, p.x + p.vx)); p.vy = Math.min(5, p.vy + 0.27)
  const y0 = p.y; p.y += p.vy; p.ground = false
  for (const [x, y, w] of PLATFORMS) if (p.vy >= 0 && y0 <= y && p.y >= y && p.x > x - 4 && p.x < x + w + 4) { p.y = y; p.vy = 0; p.ground = true }
  if (p.ground && !was && fall > 1.6) spawn(g, 'land_dust', p.x, p.y)
  p.run = p.ground && Math.abs(p.vx) > 0.4 ? p.run + 1 : 0
  if (p.slash) {
    p.slash--
    const blade = { x: p.x + p.face * 17, y: p.y + 2, w: 34, h: 22 }
    if (p.slash < 13 && p.slash > 5) for (const o of g.things) if (o.alive && o.kind !== 'coin' && !p.hit.has(o) && box(blade, o)) {
      p.hit.add(o); g.hits++; o.hp--; o.hurt = 8; o.vx = p.face * 2.4
      if (o.kind === 'slime' && o.hp > 0) spawn(g, 'hit_spark', o.x - p.face * 3, o.y - 6)
      if (o.hp <= 0) kill(g, o)
    }
  }
  const me = { x: p.x, y: p.y, w: 10, h: 14 }
  for (const o of g.things) {
    if (o.fuse && g.t >= o.fuse) { o.fuse = 0; kill(g, o) }
    if (!o.alive) { if (g.t > o.back && Math.abs(p.x - o.hx) > 30) Object.assign(o, { alive: true, hp: o.max, x: o.hx, y: o.hy, vx: 0, hurt: 0 }); continue }
    if (o.hurt) o.hurt--
    if (o.kind === 'coin' && box(me, o)) { kill(g, o); g.coins++; spawn(g, 'coin_sparkle', o.x, o.y - 4) }
    if (o.kind === 'slime') {
      o.x += o.vx + (o.hurt || o.vx > 0.1 || o.vx < -0.1 ? 0 : o.dir * 0.22); o.vx *= 0.8
      if (o.x < o.hx - 22) { o.x = o.hx - 22; o.dir = 1 } if (o.x > o.hx + 22) { o.x = o.hx + 22; o.dir = -1 }
    }
  }
  for (const f of g.fx) f.t++
  g.fx = g.fx.filter(f => f.t / 60 * FX[f.name][4] < FX[f.name][3])
}

// plays by itself until somebody takes over: a fixed route over the things on screen
const ROUTE = [7, 8, 9, 0, 5, 11, 1, 10, 12, 13, 14, 3, 2, 4, 15]
export function bot(g) {
  const p = g.p, b = g.bot, inp = { l: false, r: false, jump: false, slash: false }
  if (b.wait > 0) { b.wait--; return inp }
  let o = g.things[ROUTE[b.i]]
  for (let n = 0; (!o.alive || g.t > b.until) && n < ROUTE.length; n++) { b.i = (b.i + 1) % ROUTE.length; o = g.things[ROUTE[b.i]]; b.until = g.t + 150 }
  if (!o.alive) return inp
  const dx = o.x - p.x, up = p.y - o.y, coin = o.kind === 'coin', reach = coin ? 3 : 19, level = Math.abs(up) < 15
  const far = Math.abs(dx) > reach || up < -20
  if (far) { const d = up < -20 && Math.abs(dx) < 48 ? p.face : dx || p.face  // below us: walk on until the edge
    inp.r = d > 0; inp.l = d < 0 }
  if (!coin && level && Math.abs(dx) < 25) { if (Math.sign(dx) !== p.face && !p.slash) { inp.r = dx > 0; inp.l = dx < 0 } else inp.slash = !p.cool }
  if (up > (coin ? 13 : 20) && Math.abs(dx) < 36) inp.jump = p.ground ? !p.held : p.vy < 0
  return inp
}

let back
function backdrop() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h) }
  R('#0d1a24', 0, 0, W, H); R('#10212c', 0, 48, W, 76); R('#142a34', 0, 86, W, 38)
  let s = 11; const n = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 38; i++) R(n() < 0.2 ? '#7f97a0' : '#33505c', (n() * W) | 0, (n() * 64) | 0, 1, 1)
  R('#e9e3c8', 222, 12, 12, 16); R('#e9e3c8', 220, 14, 16, 12); R('#cfc7a4', 225, 16, 3, 3); R('#cfc7a4', 230, 22, 2, 2)
  let a = 0
  while (a < W) { const w = 18 + (n() * 26 | 0), h = 22 + (n() * 40 | 0); R('#0b2229', a, FLOOR - h, w, h); for (let j = FLOOR - h + 5; j < FLOOR - 8; j += 8) for (let i = a + 4; i < a + w - 4; i += 6) if (n() < 0.3) R(n() < 0.3 ? '#b98a3a' : '#1c4149', i, j, 2, 3); a += w + 1 }
  for (const [px, py, pw, ph] of PLATFORMS) {
    R('#2c4a45', px, py, pw, ph); R('#5d8f7b', px, py, pw, 2); R('#1d332f', px, py + ph - 1, pw, 1)
    for (let i = px + 7; i < px + pw; i += 16) R('#1d332f', i, py + 2, 1, ph - 2)
    if (ph > 10) { R('#1d332f', px, py + 13, pw, 1); R('#243f3a', px, py + 14, pw, ph - 14) } else { R('#1d332f', px + 3, py + ph, 2, 3); R('#1d332f', px + pw - 5, py + ph, 2, 3) }
  }
  return c
}

export function draw(x, g, on) {
  back ||= backdrop(); x.imageSmoothingEnabled = false; x.drawImage(back, 0, 0)
  for (const o of g.things) {
    if (!o.alive) continue
    if (o.kind === 'coin') { const w = [6, 4, 2, 4][(g.t >> 3) & 3]; x.fillStyle = PAL.k; x.fillRect(o.x - w / 2 - 1 | 0, o.y - 8, w + 2, 8); x.fillStyle = PAL.y; x.fillRect(o.x - w / 2 | 0, o.y - 7, w, 6); x.fillStyle = PAL.w; if (w > 3) x.fillRect(o.x - w / 2 + 1 | 0, o.y - 6, 1, 3); continue }
    const im = ART[o.kind], sq = o.kind === 'slime' && ((g.t + o.hx) >> 4) & 1
    x.drawImage(im, Math.round(o.x - im.width / 2), Math.round(o.y - im.height) + sq, im.width, im.height - sq)
  }
  const p = g.p, im = ART['p_' + (!p.ground ? 'air' : p.run ? ((p.run >> 2) & 1 ? 'a' : 'b') : 'idle')]
  x.save(); x.translate(Math.round(p.x), Math.round(p.y)); x.scale(p.face, 1); x.drawImage(im, -6, -14)
  if (p.slash) { x.fillStyle = PAL.k; x.fillRect(4, -8, 11, 3); x.fillStyle = PAL.s; x.fillRect(5, -7, 9, 1) }
  x.restore()
  if (on) for (const f of g.fx) {
    const [sy, w, h, n, fps, foot] = FX[f.name], i = Math.min(n - 1, f.t / 60 * fps | 0)
    x.save(); x.translate(f.x, f.y); if (f.flip) x.scale(-1, 1); x.drawImage(sheet, i * w, sy, w, h, -w / 2, foot ? -h : -h / 2, w, h); x.restore()
  }
}
export const ready = sheet.decode()

const cv = document.getElementById('scuff')
if (cv) ready.then(() => {
  const x = cv.getContext('2d'), sw = document.getElementById('fxswitch'), note = document.getElementById('fxnote')
  let g = newWorld(), on = true, mine = false, last = 0, acc = 0, seen = true, auto = true
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, down = new Set()
  const set = v => { on = v; sw.setAttribute('aria-checked', v); note.textContent = v ? 'Effects on' : 'Effects off' }
  const take = () => { if (auto && !on) set(true); auto = false; if (!mine) { mine = true; document.body.classList.add('playing') } }
  const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump', KeyX: 'slash', KeyJ: 'slash' }
  cv.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyE') { if (!e.repeat) { auto = false; set(!on) } return } const k = KEYS[e.code]; if (k) { e.preventDefault(); take(); down.add(k) } })
  cv.addEventListener('keyup', e => down.delete(KEYS[e.code])); cv.addEventListener('blur', () => down.clear())
  sw.addEventListener('click', () => { auto = false; set(!on); if (mine) cv.focus({ preventScroll: true }) })
  cv.addEventListener('pointerdown', () => { take(); cv.focus({ preventScroll: true }) })
  for (const b of document.querySelectorAll('[data-k]')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); take(); b.setPointerCapture(e.pointerId); down.add(b.dataset.k) })
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => down.delete(b.dataset.k))
    b.addEventListener('contextmenu', e => e.preventDefault())
  }
  const hold = document.getElementById('fxhold'); let held = false
  if (still) hold.remove()
  hold.addEventListener('click', () => { held = !held; hold.textContent = held ? 'Go on' : 'Pause' })
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting }).observe(cv)
  const loop = now => {
    requestAnimationFrame(loop)
    if (!seen) { last = now; return }
    acc = Math.min(acc + now - last, 100); last = now
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60
      if (mine) step(g, { l: down.has('l'), r: down.has('r'), jump: down.has('jump'), slash: down.has('slash') })
      else if (!still && !held) { step(g, bot(g)); if (auto && g.t % 300 === 0) set(!on) }  // until someone plays, the switch flips itself every five seconds
    }
    draw(x, g, on)
  }
  set(true); requestAnimationFrame(loop)
})
