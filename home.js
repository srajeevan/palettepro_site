import { SPOTS } from './spots.js';
import { startGame } from './game.js';

const all = (q, el = document) => [...el.querySelectorAll(q)];
const one = (q, el = document) => el.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const wide = matchMedia('(min-width: 901px)');

// ── Videos load shortly before they are seen, and only run while they are ──
const load = v => { if (!v.src && v.dataset.src) v.src = v.dataset.src; };
const run = v => { load(v); if (!calm) v.play().catch(() => {}); };
const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(e.target); near.unobserve(e.target); } }), { rootMargin: '100%' });
const seen = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? run(e.target) : e.target.pause())), { threshold: 0.15 });
all('video').forEach(v => { if (v.closest('.big')) return; near.observe(v); seen.observe(v); if (calm) v.controls = true; });

// ── Opening: tap a color, see its paints, see the mix ──
const spots = all('.spot'), dabs = one('.dabs'), pile = one('.pile'), says = one('.says');
const slug = name => name.toLowerCase().replaceAll(' ', '-');
const OUT = 'cubic-bezier(.2,1.5,.4,1)', EASE = 'cubic-bezier(.5,0,.2,1)';
let turn = 0, timer;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function show(n, touched) {
    const mine = ++turn, spot = SPOTS[n];
    clearTimeout(timer);
    spots.forEach((s, i) => s.setAttribute('aria-pressed', String(i === n)));
    says.firstChild.textContent = spot.name;
    says.lastChild.textContent = spot.paints.map(([parts, name]) => `${parts} ${name}`).join(' + ');
    const most = Math.max(...spot.paints.map(p => p[0]));
    const next = () => { timer = setTimeout(() => show((n + 1) % (wide.matches ? SPOTS.length : SPOTS.length - 1)), touched ? 9000 : 2600); };
    if (calm) { pile.src = `/media/pile-${n}.webp`; pile.style.opacity = 1; return; }
    if (pile.style.opacity === '1') pile.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    dabs.replaceChildren(...spot.paints.map(([parts, name]) => {
        const f = document.createElement('figure'), size = Math.round(Math.min(122, Math.max(92, innerHeight * 0.14)) * Math.max(0.36, Math.sqrt(parts / most)));
        f.innerHTML = `<div class="hold"><img alt="" width="${size}" height="${size}" src="/media/dab-${slug(name)}.webp"></div><figcaption>${parts}<small>${name}</small></figcaption>`;
        return f;
    }));
    const figs = [...dabs.children];
    figs.forEach((f, i) => {
        f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 240 + i * 150, fill: 'both' });
        one('img', f).animate([{ scale: 0 }, { scale: 1 }], { duration: 560, delay: 240 + i * 150, easing: OUT, fill: 'both' });
    });
    await wait(touched ? 2100 : 2400);
    if (mine !== turn) return;
    pile.src = `/media/pile-${n}.webp`;
    await pile.decode().catch(() => {});
    if (mine !== turn) return;
    const goal = pile.getBoundingClientRect();
    figs.forEach(f => {
        const img = one('img', f), r = img.getBoundingClientRect();
        img.animate([{ translate: '0 0' }, { translate: `${goal.left + goal.width / 2 - r.left - r.width / 2}px ${goal.top + goal.height / 2 - r.top - r.height / 2}px`, scale: 0.8 }], { duration: 520, easing: EASE, fill: 'both' });
        one('figcaption', f).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
        f.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 640, fill: 'forwards' });
    });
    pile.style.opacity = 1;
    pile.animate([{ opacity: 0, scale: 0.35, rotate: '-70deg' }, { opacity: 1, offset: 0.35 }, { opacity: 1, scale: 1, rotate: '0deg' }], { duration: 900, delay: 330, easing: 'cubic-bezier(.2,1.25,.4,1)', fill: 'both' });
    next();
}
spots.forEach((s, i) => s.addEventListener('click', () => show(i, true)));
show(0);
// No need to keep mixing while nobody looks
new IntersectionObserver(([e]) => { if (!e.isIntersecting) { turn++; clearTimeout(timer); } else if (turn > 1) show(spots.findIndex(s => s.getAttribute('aria-pressed') === 'true')); }).observe(one('.hero'));

// ── Rolling names: a second copy makes the loop seamless ──
all('.roll').forEach(r => { const copy = r.firstElementChild.cloneNode(true); copy.setAttribute('aria-hidden', 'true'); r.append(copy); });

// ── Scrolling ──
const bar = one('.bar'), story = one('.story'), lines = all('.lines article'), films = all('.big video'), big = one('.big');
const INK = { dark: '#14130f', light: '#ffffff' };
lines.forEach(l => { l.style.setProperty('--paint', l.dataset.paint); l.style.setProperty('--ink', INK[l.dataset.ink]); });
let step = -1;
function storyAt(p) {
    const at = Math.min(lines.length - 1, Math.floor(p * lines.length));
    big.style.setProperty('--turn', `${-10 + p * 20}deg`);
    if (at === step) return;
    step = at;
    lines.forEach((l, i) => { l.classList.toggle('on', i === at); l.classList.toggle('past', i < at); });
    films.forEach((v, i) => { v.classList.toggle('on', i === at); if (i === at) { load(v); if (v.readyState) v.currentTime = 0; run(v); } else v.pause(); if (Math.abs(i - at) === 1) load(v); });
    story.style.setProperty('--paint', lines[at].dataset.paint);
    story.style.setProperty('--ink', INK[lines[at].dataset.ink]);
}

const see = one('.see'), pics = all('.easel img'), names = all('.names button'), wipe = one('.wipe'), note = one('.note'), grid = one('.grid');
const near2 = new IntersectionObserver(([e]) => { if (e.isIntersecting) { pics.forEach(p => { p.src = p.dataset.src; }); near2.disconnect(); } }, { rootMargin: '150%' });
near2.observe(see);
const COLS = 6, ROWS = 7;
const pin = one('.see .pin'), easel = one('.easel');
const line = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`;
grid.innerHTML = Array.from({ length: COLS - 1 }, (_, i) => line(1400 * (i + 1) / COLS, 0, 1400 * (i + 1) / COLS, 1638)).join('') + Array.from({ length: ROWS - 1 }, (_, i) => line(0, 1638 * (i + 1) / ROWS, 1400, 1638 * (i + 1) / ROWS)).join('');
const gridLines = all('line', grid);
let mode = -1;
function seeAt(p) {
    // Each view wipes in, then rests
    const x = p * names.length, part = Math.min(names.length - 1, Math.floor(x)), t = clamp((x - part) / 0.55);
    const last = pics.length - 1; // the grid comes after the last picture, on the original
    const view = pin.clientWidth, e = easel.getBoundingClientRect(), edge = (1 - t) * view; // where the wipe is, in pixels
    const cut = clamp((edge - e.left) / e.width) * 100;
    pics.forEach((pic, i) => {
        if (!i) return;
        const hidden = part > last ? (i === last ? `inset(0 ${100 - cut}% 0 0)` : 'inset(0 0 0 100%)') : i < part ? 'none' : i === part ? `inset(0 0 0 ${cut}%)` : 'inset(0 0 0 100%)';
        pic.style.clipPath = hidden;
    });
    const moving = part > 0 && t > 0 && t < 1;
    wipe.style.opacity = moving ? 1 : 0;
    wipe.style.left = `${edge}px`;
    const bg = i => names[i].dataset.bg;
    pin.style.background = moving ? `linear-gradient(90deg, ${bg(part - 1)} ${edge}px, ${bg(part)} ${edge}px)` : bg(part);
    const drawn = part > last ? clamp((x - part - 0.3) / 0.55) : 0;
    gridLines.forEach((l, i) => { l.style.strokeDashoffset = 1 - clamp(drawn * 2.2 - (i / gridLines.length) * 1.2); });
    const now = part > 0 && t < 0.5 ? part - 1 : part;
    if (now === mode) return;
    mode = now;
    names.forEach((b, i) => b.classList.toggle('on', i === now));
    note.textContent = names[now].dataset.note;
}
names.forEach((b, i) => b.addEventListener('click', () => {
    const top = see.getBoundingClientRect().top + scrollY, room = see.offsetHeight - innerHeight;
    scrollTo({ top: top + room * Math.min(0.999, (i + 0.8) / names.length), behavior: calm ? 'auto' : 'smooth' });
}));

const film = one('.film video'), sitter = one('.sitter'), tiles = all('.tile .device');
const through = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
let before = 0, asked = false;
function scrolled() {
    asked = false;
    const y = scrollY;
    bar.classList.toggle('top', y < 30);
    bar.classList.toggle('away', y > before && y > 500);
    before = y;
    if (wide.matches) storyAt(through(story));
    seeAt(through(see));
    if (calm) return;
    if (y < innerHeight && wide.matches) sitter.style.transform = `translateY(${y * 0.18}px) scale(${1 + y / innerHeight * 0.08})`;
    const f = film.getBoundingClientRect();
    if (f.top < innerHeight && f.bottom > 0) film.style.setProperty('--zoom', 1 + 0.2 * clamp(one('.film').getBoundingClientRect().top / innerHeight + 0.3, 0, 1.3));
    tiles.forEach(d => { const r = d.parentElement.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) d.style.setProperty('--rise', `${clamp((r.top - innerHeight * 0.15) / innerHeight) * 110}px`); });
}
const ask = () => { if (!asked) { asked = true; requestAnimationFrame(scrolled); } };
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
scrolled();

startGame(one('.play'), calm);
