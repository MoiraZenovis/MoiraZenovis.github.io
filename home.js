// Front page: start the shop scene once the page itself is ready, the before/after slider, and the pause button for moving pictures.
const root = document.getElementById('shop'), saver = navigator.connection && navigator.connection.saveData;
const go = () => import('/shop/shop.js').catch(() => root.classList.add('still'));
if (saver) { const p = document.getElementById('pause'); p.hidden = false; p.textContent = 'Load the live shop'; p.onclick = () => { p.hidden = true; go(); }; document.getElementById('say').textContent = 'This is a still picture, because your browser is saving data.'; }
else if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
for (const w of document.querySelectorAll('.wipe')) { const i = w.querySelector('input'); i.addEventListener('input', () => w.style.setProperty('--x', i.value + '%')); }
const calm = document.getElementById('calm'), pics = [...document.querySelectorAll('img[data-still]')];
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { calm.hidden = false; let off = false; calm.onclick = () => { off = !off; for (const p of pics) { p.dataset.move ||= p.getAttribute('src'); p.src = off ? p.dataset.still : p.dataset.move; } calm.textContent = off ? 'Play the pictures' : 'Pause the pictures'; }; }
