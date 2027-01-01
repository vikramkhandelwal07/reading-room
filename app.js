'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function el(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.entries(value).forEach(([n, v]) => node.style.setProperty(n, v));
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...kids.flat(Infinity).filter(v => v != null && v !== false));
  return node;
}

const ICON = {
  find: '<circle cx="9" cy="9" r="6"/><path d="M14 14l4 4"/>',
  sun: '<circle cx="10" cy="10" r="3.6"/><path d="M10 1.5v2M10 16.500v2M1.500 10h2M16.500 10h2M4 4l1.400 1.400M14.600 14.600L16 16M4 16l1.400-1.400M14.600 5.400L16 4"/>',
  moon: '<path d="M16.500 12.300A7 7 0 117.700 3.500a5.600 5.600 0 008.800 8.800z"/>',
  set: '<path d="M3 5h8M15 5h2M3 10h2M9 10h8M3 15h7M14 15h3"/><circle cx="13" cy="5" r="2"/><circle cx="7" cy="10" r="2"/><circle cx="12" cy="15" r="2"/>',
  prev: '<path d="M12 4l-6 6 6 6"/>',
  next: '<path d="M8 4l6 6-6 6"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
  minus: '<path d="M4 10h12"/>',
  x: '<path d="M5 5l10 10M15 5L5 15"/>',
  fit: '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>',
  list: '<path d="M8 5h9M8 10h9M8 15h9M3.500 5h.01M3.500 10h.01M3.500 15h.01"/>'
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'i');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICON[name] || '';
  return svg;
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const niceDate = s => s ? new Date(s + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};

const STATUS = { 'to-read': 'To read', reading: 'Reading', completed: 'Completed' };
const COLORS = ['#2c3a5c', '#23222b', '#9c4a35', '#c08a3e', '#4f6446', '#6d4058', '#3c686b', '#e2d0b0', '#c07f76', '#75808e'];
const textOn = c => {
  const n = parseInt(c.slice(1), 16);
  const linear = [16, 8, 0].map(s => {
    const v = (n >> s & 255) / 255;
    return v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2] > .2 ? '#2a1b15' : '#f7ead6';
};

const docs = new Map();
function save() { ls.set('room', { uid: 'local', docs: [...docs.values()] }); }

function norm(d) {
  if (!d || typeof d !== 'object') return null;
  const id = String(d.id || uid());
  if (!/^[a-z0-9]{1,60}$/i.test(id)) return null;
  const base = { id, created: Number(d.created) || Date.now(), updated: Number(d.updated) || Date.now() };
  if (d.type === 'book') return {
    ...base, type: 'book', title: String(d.title || 'Untitled').slice(0, 200),
    author: String(d.author || '').slice(0, 200), color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : COLORS[0],
    style: ['plain', 'bands', 'label'].includes(d.style) ? d.style : 'plain',
    w: Math.max(22, Math.min(60, Number(d.w) || 34)),
    h: Math.max(.66, Math.min(1, Number(d.h) || .85)),
    status: STATUS[d.status] ? d.status : 'to-read',
    started: /^\d{4}-\d{2}-\d{2}$/.test(d.started) ? d.started : '',
    finished: /^\d{4}-\d{2}-\d{2}$/.test(d.finished) ? d.finished : '',
    pages: Math.max(0, Number(d.pages) || 0), page: Math.max(0, Number(d.page) || 0),
    year: Math.max(1900, Math.min(2999, Math.round(Number(d.year) || new Date().getFullYear()))),
    shelf: Math.max(0, Math.min(4, Math.round(Number(d.shelf) || 0))),
    pos: Number(d.pos) || 0
  };
  if (d.type === 'note') return {
    ...base, type: 'note', bookId: String(d.bookId || '').slice(0, 60),
    title: String(d.title || 'Untitled note').slice(0, 200), chapter: String(d.chapter || '').slice(0, 120),
    topics: Array.isArray(d.topics) ? d.topics.map(v => String(v).trim()).filter(Boolean).slice(0, 20) : [],
    html: String(d.html || '')
  };
  return null;
}

const stored = ls.get('room');
if (stored?.docs) stored.docs.forEach(d => { const n = norm(d); if (n) docs.set(n.id, n); });

const THIS = new Date().getFullYear();
let year = THIS;
const books = () => [...docs.values()].filter(d => d.type === 'book');
const notes = () => [...docs.values()].filter(d => d.type === 'note');
const inYear = y => books().filter(b => b.year === y).sort((a, b) => a.shelf - b.shelf || a.pos - b.pos);
const onShelf = i => inYear(year).filter(b => b.shelf === i);
const notesOf = id => notes().filter(n => n.bookId === id).sort((a, b) => a.created - b.created);

function put(d) {
  d.updated = Math.max(Date.now(), (d.updated || 0) + 1);
  docs.set(d.id, d);
  save();
  refresh();
  return d;
}
function drop(id) { docs.delete(id); save(); refresh(); }

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.replaceChildren(el('span', {}, msg));
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, 3200);
}

const ib = (name, label, fn) => el('button.ib', { 'aria-label': label, title: label, onclick: fn }, icon(name));
let mode = ls.get('time') || 'auto';
function clockTime() {
  const h = new Date().getHours();
  return h >= 6 && h < 18 ? 'day' : 'night';
}
function applyTime() {
  const t = mode === 'auto' ? clockTime() : mode;
  document.documentElement.dataset.time = t;
  const button = $('#bTime');
  button.replaceChildren(icon(t === 'day' ? 'moon' : 'sun'));
  button.setAttribute('aria-label', t === 'day' ? 'Switch to night' : 'Switch to day');
}
function setMode(m) { mode = m; ls.set('time', m); applyTime(); }
setInterval(() => mode === 'auto' && applyTime(), 60000);

function scene() {
  let seed = 7;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let stars = '', city = '', lights = '';
  for (let i = 0; i < 46; i++) stars += `<circle cx="${rand()*400}" cy="${rand()*350}" r="${.6+rand()*1.1}" fill="#f7ecd2" opacity="${.45+rand()*.5}"/>`;
  for (let k = 0; k < 2; k++) for (let x = -10; x < 400;) {
    const w = 26 + rand()*34, h = (k ? 34 : 60) + rand()* (k ? 50 : 80), y = (k ? 560 : 505) - h + (k ? 0 : 10);
    city += `<rect x="${x}" y="${y}" width="${w}" height="220" fill="var(--bld${k?'2':''})"/>`;
    for (let a = x+5; a < x+w-7; a += 9) for (let b = y+8; b < y+h-4; b += 12)
      if (rand() < (k ? .34 : .25)) lights += `<rect x="${a}" y="${b}" width="4.5" height="6" fill="#ffc06a" opacity="${.55+rand()*.45}"/>`;
    x += w + rand()*9 - 2;
  }
  $('.win').innerHTML = `<svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--sky-a)"/><stop offset=".5" stop-color="var(--sky-b)"/><stop offset=".85" stop-color="var(--sky-c)"/></linearGradient></defs>
    <rect width="400" height="600" fill="url(#sky)"/>
    <g class="night">${stars}</g>
    <circle class="night" cx="150" cy="215" r="24" fill="#ffe7b8"/>
    <circle class="day" cx="165" cy="300" r="27" fill="#fff6dc"/>
    <path d="M0 440C60 405 120 425 180 410S300 385 400 420V600H0Z" fill="var(--hill)" opacity=".75"/>
    ${city}<g class="night">${lights}</g>
  </svg>`;
  let pleats = '';
  for (let i = -5; i <= 5; i++) pleats += `<path d="M${i*4.6} -116L${i*9.2} -58"/>`;
  $('.fg').innerHTML = `<svg viewBox="0 0 640 350">
    <defs>
      <linearGradient id="bag" x1=".2" x2=".75" y2="1"><stop stop-color="#3b3f5c"/><stop offset=".5" stop-color="#292c42"/><stop offset="1" stop-color="#1d1f30"/></linearGradient>
      <linearGradient id="fur" x2=".25" y2="1"><stop stop-color="#eaa970"/><stop offset=".6" stop-color="#d98e52"/><stop offset="1" stop-color="#bd7240"/></linearGradient>
      <linearGradient id="shade" x2="1"><stop stop-color="#b9977a"/><stop offset=".4" stop-color="#ecd6b8"/><stop offset="1" stop-color="#a98568"/></linearGradient>
      <radialGradient id="lit" cx=".5" cy=".72" r=".75"><stop stop-color="#fff6d6"/><stop offset=".42" stop-color="#ffd993"/><stop offset="1" stop-color="#e99a4c"/></radialGradient>
      <radialGradient id="halo"><stop stop-color="#ffd48a" stop-opacity=".6"/><stop offset=".4" stop-color="#ffb35c" stop-opacity=".22"/><stop offset="1" stop-color="#ff9a45" stop-opacity="0"/></radialGradient>
      <linearGradient id="pot" x2="1"><stop stop-color="#31555a"/><stop offset=".35" stop-color="#6d9a98"/><stop offset=".6" stop-color="#44706f"/><stop offset="1" stop-color="#213d43"/></linearGradient>
      <linearGradient id="brass" x2="1"><stop stop-color="#8c6330"/><stop offset=".4" stop-color="#f0cf8c"/><stop offset="1" stop-color="#7c5527"/></linearGradient>
    </defs>
    <ellipse cx="330" cy="322" rx="275" ry="25" fill="#c9a88c" opacity=".26"/>
    <ellipse cx="330" cy="322" rx="258" ry="20" fill="none" stroke="#f0d9c4" stroke-width="1.5" stroke-dasharray="7 5" opacity=".3"/>

    <path d="M158 290C140 235 178 165 232 142C268 127 300 140 322 168C352 204 425 212 444 262C453 292 440 318 410 320H198C172 320 163 309 158 290Z" fill="url(#bag)"/>
    <g fill="none" stroke="#151726" stroke-width="1.6" opacity=".65"><path d="M246 139C206 176 184 250 200 319"/><path d="M262 136C290 160 318 176 352 196"/></g>
    <g fill="none" stroke="#7d83a8" stroke-width="1.2" stroke-dasharray="4 4" opacity=".45"><path d="M242 141C201 178 179 250 195 318"/><path d="M175 226C183 190 205 163 233 149"/></g>
    <path d="M238 141C240 130 262 127 268 137C260 143 247 145 238 141Z" fill="#454a6b"/>
    <ellipse cx="312" cy="284" rx="106" ry="13" fill="#10121f" opacity=".5"/>

    <g transform="translate(308 232) scale(1.14)">
      <g class="cat-b">
        <path d="M-58 34C-68 -2 -30 -33 14 -31C58 -29 86 0 82 26C80 41 62 44 40 44H-38C-52 44 -56 42 -58 34Z" fill="url(#fur)"/>
        <g fill="none" stroke="#a85f31" stroke-width="5" stroke-linecap="round" opacity=".75"><path d="M10 -28C14 -20 14 -13 11 -6"/><path d="M29 -27C35 -18 36 -9 33 0"/><path d="M47 -21C54 -12 56 -3 53 6"/><path d="M63 -10C69 -3 70 5 68 12"/></g>
        <path d="M34 40C26 22 38 7 56 9" fill="none" stroke="#a5602f" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>
      </g>
      <g class="tail">
        <path d="M76 26C84 47 44 48 6 44" fill="none" stroke="#a9622f" stroke-width="15" stroke-linecap="round"/>
        <path d="M76 26C84 47 44 48 6 44" fill="none" stroke="#e09a5e" stroke-width="12.500" stroke-linecap="round"/>
        <path d="M16 44.800L6 44" stroke="#f8e8cf" stroke-width="12.500" stroke-linecap="round"/>
        <path d="M33 40.500L31 51.500M48 40L48 51M62 37L66 47.500" stroke="#a85f31" stroke-width="4" stroke-linecap="round"/>
      </g>
      <g transform="translate(-48 9) rotate(-5)">
        <g fill="#f8e8cf" stroke="#c99a6c" stroke-width="1"><rect x="-24" y="23" width="24" height="13" rx="6.500"/><rect x="2" y="23" width="24" height="13" rx="6.500"/></g>
        <path d="M-16 29v6M-9 29v6M10 29v6M17 29v6" stroke="#c99a6c" stroke-width="1.200" stroke-linecap="round"/>
        <g stroke-linejoin="round">
          <path d="M-31 -6C-34 -20 -33 -33 -29 -35C-24 -36 -13 -27 -8 -21Z" fill="#d98e52"/>
          <path d="M31 -6C34 -20 33 -33 29 -35C24 -36 13 -27 8 -21Z" fill="#cf8448"/>
          <path d="M-27 -12C-29 -20 -29 -27 -27 -29C-24 -29 -18 -24 -14 -20Z" fill="#eeb0a0"/>
          <path d="M27 -12C29 -20 29 -27 27 -29C24 -29 18 -24 14 -20Z" fill="#e3a090"/>
        </g>
        <path d="M0 -25C20 -25 35 -12 36 5C37 21 20 30 0 30S-37 21 -36 5C-35 -12 -20 -25 0 -25Z" fill="url(#fur)"/>
        <path d="M0 -8C5 -1 8 3 15 8C26 15 17 29.500 0 29.500S-26 15 -15 8C-8 3 -5 -1 0 -8Z" fill="#fbeed9"/>
        <g fill="none" stroke="#a85f31" stroke-width="3.400" stroke-linecap="round"><path d="M0 -22V-12M-9 -21L-7 -13M9 -21L7 -13M-34 3L-27 5M-33 11L-26 11M34 3L27 5M33 11L26 11"/></g>
        <g fill="#ec9a86" opacity=".55"><ellipse cx="-21" cy="14" rx="5.500" ry="3.400"/><ellipse cx="21" cy="14" rx="5.500" ry="3.400"/></g>
        <g class="night" fill="none" stroke="#40241a" stroke-width="2.500" stroke-linecap="round"><path d="M-22 3C-19 8 -12 8 -9 3M9 3C12 8 19 8 22 3M-22 3l-2.500 -1M22 3l2.500 -1"/></g>
        <g class="day"><g class="blink">
          <ellipse cx="-15" cy="3" rx="6.600" ry="7" fill="#40241a"/><ellipse cx="15" cy="3" rx="6.600" ry="7" fill="#40241a"/>
          <ellipse cx="-15" cy="3.400" rx="5.200" ry="5.700" fill="#a9b25c"/><ellipse cx="15" cy="3.400" rx="5.200" ry="5.700" fill="#a9b25c"/>
          <ellipse cx="-15" cy="3.400" rx="2.900" ry="4.900" fill="#25150f"/><ellipse cx="15" cy="3.400" rx="2.900" ry="4.900" fill="#25150f"/>
          <circle cx="-13.500" cy="1" r="1.500" fill="#fff8ea"/><circle cx="16.500" cy="1" r="1.500" fill="#fff8ea"/>
        </g></g>
        <path d="M-4 11.500C-2 10.300 2 10.300 4 11.500C3.600 14 1.500 15.600 0 16C-1.500 15.600 -3.600 14 -4 11.500Z" fill="#cf6f66"/>
        <path d="M0 16V19M-7.500 19C-6 23 -1 23 0 19C1 23 6 23 7.500 19" fill="none" stroke="#6b3a28" stroke-width="1.700" stroke-linecap="round"/>
        <g fill="#c99a6c"><circle cx="-9" cy="16.500" r=".8"/><circle cx="-12" cy="19" r=".8"/><circle cx="9" cy="16.500" r=".8"/><circle cx="12" cy="19" r=".8"/></g>
        <path d="M-15 17C-26 15 -35 15 -44 12M-15 20C-26 21 -35 23 -42 26M15 17C26 15 35 15 44 12M15 20C26 21 35 23 42 26" fill="none" stroke="#fff4e0" stroke-width="1.100" stroke-linecap="round" opacity=".85"/>
      </g>
    </g>

    <circle class="night" cx="530" cy="180" r="150" fill="url(#halo)"/>
    <g fill="#4f3224"><path d="M474 279h10l-3 43h-7zM590 279h10v43h-7z"/><path d="M480 300h114v5H480z"/></g>
    <rect x="460" y="267" width="154" height="13" rx="2.500" fill="#7d5238"/>
    <path d="M462 268.500H612" stroke="#c08a5e" stroke-width="2" stroke-linecap="round"/>
    <path d="M478 274h46M540 275.500h58" stroke="#5c3926" stroke-width="1" opacity=".7"/>
    <ellipse class="night" cx="530" cy="269" rx="62" ry="4.500" fill="#ffd48a" opacity=".55"/>

    <g transform="translate(530 267)">
      <rect x="-19" y="-5" width="38" height="5.500" rx="2" fill="url(#brass)"/>
      <path d="M-13 -5C-27 -14 -27 -31 -9 -41L-6 -46H6L9 -41C27 -31 27 -14 13 -5Z" fill="url(#pot)"/>
      <g fill="none" stroke="#d9e6d6" stroke-width="1.200" opacity=".6"><path d="M-22 -22C-8 -17 8 -17 22 -22M-21 -27C-8 -22 8 -22 21 -27"/></g>
      <path d="M-14 -31C-17 -27 -18 -22 -17 -18" fill="none" stroke="#e8f4ec" stroke-width="2.400" stroke-linecap="round" opacity=".55"/>
      <rect x="-7" y="-49" width="14" height="4.500" rx="1.500" fill="url(#brass)"/><rect x="-2.500" y="-62" width="5" height="14" fill="url(#brass)"/>
      <path d="M-24 -116H24L48 -58C30 -53 -30 -53 -48 -58Z" fill="url(#shade)"/>
      <path class="night" d="M-24 -116H24L48 -58C30 -53 -30 -53 -48 -58Z" fill="url(#lit)"/>
      <g fill="none" stroke="#8f5526" stroke-width="1" opacity=".38">${pleats}</g>
      <path d="M-24 -116H24" stroke="#a8743c" stroke-width="4" stroke-linecap="round"/>
      <path d="M-48 -58C-30 -53 30 -53 48 -58" fill="none" stroke="#a8743c" stroke-width="4" stroke-linecap="round"/>
      <path d="M0 -118V-123" stroke="url(#brass)" stroke-width="3"/><circle cy="-125" r="3.600" fill="#dcb46c"/>
      <path d="M26 -55V-34" stroke="#dcb46c" stroke-width="1.500" stroke-dasharray="1.500 1.700"/><path d="M26 -35l3 7h-6z" fill="#dcb46c"/>
    </g>
    <g transform="translate(584 267)">
      <path d="M9 -14C18 -15 18 -4 8 -5" fill="none" stroke="#d9b9a0" stroke-width="3"/>
      <path d="M-10 -18H10L8 -2C7 0 -7 0 -8 -2Z" fill="#ead2ba"/><path d="M-9.300 -12H9.300L8.900 -9H-8.900Z" fill="#b5573c"/>
      <ellipse cy="-18" rx="10" ry="2.300" fill="#5a3324"/>
      <path class="tw" d="M-3 -23C-7 -28 1 -31 -3 -37M4 -23C0 -28 8 -31 4 -36" fill="none" stroke="#fff3e2" stroke-width="1.500" stroke-linecap="round" opacity=".5"/>
    </g>
  </svg>`;
}

// Small stamped emblems, picked from the title so a book always keeps the same one.
const MOTIFS = [
  '<path d="M13.500 2.500A8 8 0 1017.500 13 6.500 6.500 0 0113.500 2.500z"/>',
  '<path d="M10 1l2.200 6.800L19 10l-6.800 2.200L10 19l-2.200-6.800L1 10l6.800-2.200z"/>',
  '<path d="M10 1C16 6 16 12 10.700 15.500V19H9.300V15.500C4 12 4 6 10 1z"/>',
  '<path d="M10 9C6 7 6 2 10 1c4 1 4 6 0 8zM11 10c2-4 7-4 8 0-1 4-6 4-8 0zM10 11c4 2 4 7 0 8-4-1-4-6 0-8zM9 10c-2 4-7 4-8 0 1-4 6-4 8 0z"/>',
  '<path d="M10 1l6 9-6 9-6-9z"/>'
];
const SEAL = '<path fill-rule="evenodd" d="M10 1a9 9 0 110 18 9 9 0 010-18zM5 10.300l3.700 3.600L15.200 7l-1.500-1.400-5 5.400-2.200-2.200z"/>';
function motif(book, seal) {
  const svg = icon('');
  svg.setAttribute('class', 'mt' + (seal ? ' seal' : ''));
  svg.innerHTML = seal ? SEAL : MOTIFS[[...book.title].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7) % MOTIFS.length];
  return svg;
}
const bookColors = book => {
  const t = textOn(book.color);
  const longest = Math.max(4, ...book.title.split(/\s+/).map(w => w.length)); // sizes cover titles so words never split
  return { '--lw': longest, '--c': book.color, '--t': t, '--foil': t === '#2a1b15' ? '#4a2c1c' : '#ecc98a' };
};

function bookEl(book) {
  return el('button.book.' + book.status + '.s-' + book.style, {
    'data-id': book.id,
    style: { '--w': book.w, '--h': book.h, ...bookColors(book) },
    'aria-label': book.title + (book.author ? ' by ' + book.author : '') + ', ' + STATUS[book.status].toLowerCase()
  }, el('span.b3', {},
    el('span.sp', {}, el('span.tt', {}, book.title), book.author ? el('span.au', {}, book.author) : '', motif(book, book.status === 'completed')),
    el('span.cv', { 'aria-hidden': 'true' }, el('b', {}, book.title), motif(book), el('i', {}, book.author))
  ));
}

// Shrink each spine title until it fits whole; only the very longest get shortened.
function fitSpines(root) {
  $$('.sp', root).forEach(sp => {
    const tt = $('.tt', sp);
    const full = $('.cv b', sp.parentNode).textContent;
    const big = sp.closest('.prev') ? 20 : 14.5;
    tt.textContent = full;
    const fits = () => tt.scrollHeight <= tt.clientHeight + 1 && tt.scrollWidth <= tt.clientWidth + 1;
    let size = big;
    const set = () => tt.style.fontSize = size + 'px';
    for (set(); size > 8.5 && !fits(); set()) size -= .5;
    for (let n = full.length - 1; n > 3 && !fits(); n--) tt.textContent = full.slice(0, n).trimEnd() + '…';
  });
}
let fitTimer;
const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { fitSpines($('.shelves')); fitSpines($('#dBook')); }, 80); };
window.addEventListener('resize', refit);
document.fonts?.addEventListener('loadingdone', refit);

function yearPick() {
  const change = n => () => { year += n; refresh(); };
  return el('.year', {}, ib('prev', 'Previous year', change(-1)), el('b', { 'aria-live': 'polite' }, String(year)), ib('next', 'Next year', change(1)));
}

function firstShelf() {
  for (let i = 0; i < 5; i++) {
    const used = onShelf(i).reduce((a, b) => a + b.w + 1, 0);
    if (used + 70 < 600) return i;
  }
  return 4;
}

function renderLibrary() {
  const all = inYear(year);
  const done = all.filter(b => b.status === 'completed').length;
  $('.wallhead').replaceChildren(
    yearPick(),
    el('p', {}, all.length ? `${plural(all.length, 'book')} on the shelves, ${done} finished` : ''),
    el('button.btn', { onclick: () => bookDialog() }, 'Add a book')
  );
  $('.shelves').replaceChildren(...[0, 1, 2, 3, 4].map(i =>
    el('.shelf', { 'data-i': i }, el('.plank'), el('.row', { role: 'group', 'aria-label': 'Shelf ' + (i + 1) },
      onShelf(i).map(b => bookEl(b)),
      i === firstShelf() ? el('button.slot', { 'aria-label': 'Add a book', onclick: () => bookDialog(null, i) }, icon('plus')) : ''
    ))
  ));
  fitSpines($('.shelves'));
}

function dlgHead(dialog, id, title) {
  return el('.dh', {}, el('h2', { id }, title), ib('x', 'Close', () => dialog.close()));
}

function bookDialog(existing, shelf) {
  const dialog = $('#dBook');
  const isNew = !existing;
  const n = books().length;
  const v = existing ? { ...existing } : {
    type: 'book', title: '', author: '', color: COLORS[n % COLORS.length], style: ['plain', 'bands', 'label'][n % 3],
    w: 34 + (n * 7) % 15, h: .8 + (n * 3 % 5) * .045, status: 'reading',
    started: year === THIS ? iso() : '', finished: '', pages: 0, page: 0, year, shelf: shelf ?? firstShelf(), pos: 0
  };
  const prev = el('.prev', { 'aria-hidden': 'true' });
  const draw = () => {
    const book = bookEl({ ...v, title: v.title || 'Title' });
    book.classList.add('show');
    book.tabIndex = -1;
    prev.replaceChildren(book);
    fitSpines(prev);
  };
  const inp = (key, label, attrs = {}) => el('label.w', {}, label,
    el('input', { ...attrs, value: v[key] ?? '', oninput(e) { v[key] = attrs.type === 'number' ? +e.target.value : e.target.value; draw(); } })
  );
  const seg = (key, opts) => {
    const group = el('.seg');
    const update = () => $$('button', group).forEach((button, i) => button.setAttribute('aria-pressed', opts[i][0] === v[key]));
    group.append(...opts.map(([value, label]) => el('button', { type: 'button', onclick() { v[key] = value; update(); draw(); } }, label)));
    update();
    return group;
  };
  const swatches = el('.sws');
  COLORS.forEach((color, i) => swatches.append(el('button', {
    type: 'button', 'aria-label': 'Color ' + (i + 1), title: 'Color ' + (i + 1),
    style: { '--k': color }, onclick() { v.color = color; updateSwatches(); draw(); }
  })));
  const updateSwatches = () => $$('button', swatches).forEach((button, i) => button.setAttribute('aria-pressed', COLORS[i] === v.color));
  updateSwatches();
  const form = el('form.form', {
    onsubmit(e) {
      e.preventDefault();
      v.title = String(v.title).trim();
      v.author = String(v.author).trim();
      if (!v.title) { toast('Give the book a title'); return; }
      if (v.status === 'completed' && v.pages) v.page = v.pages;
      v.page = Math.min(v.page || 0, v.pages || 0);
      const id = existing ? existing.id : uid();
      put(norm({ ...v, id, created: existing ? existing.created : Date.now() }));
      dialog.close();
      toast(existing ? 'Changes saved' : 'Added to shelf');
    }
  },
    prev,
    el('.fs', {},
      inp('title', 'Title', { autocomplete: 'off', maxlength: 200 }),
      inp('author', 'Author', { autocomplete: 'off', maxlength: 200 }),
      el('fieldset.w', {}, el('legend', {}, 'Status'), seg('status', Object.entries(STATUS))),
      inp('started', 'Started', { type: 'date' }),
      inp('finished', 'Finished', { type: 'date' }),
      inp('page', 'Page you’re on', { type: 'number', min: 0 }),
      inp('pages', 'Pages in the book', { type: 'number', min: 0 }),
      el('fieldset.w', {}, el('legend', {}, 'Color'), swatches),
      el('fieldset.w', {}, el('legend', {}, 'Spine'), seg('style', [['plain', 'Plain'], ['bands', 'Bands'], ['label', 'Title label']])),
      inp('w', 'Thickness', { type: 'range', min: 22, max: 60 }),
      inp('h', 'Height', { type: 'range', min: .66, max: 1, step: .01 }),
      el('label.w', {}, 'Shelf', el('select', { onchange(e) { v.shelf = +e.target.value; } }, [0,1,2,3,4].map(i => el('option', { value: i, selected: i === v.shelf }, 'Shelf ' + (i + 1))))),
      inp('year', 'Collection year', { type: 'number', min: 1900, max: 2999 })
    ),
    el('.ft', {},
      existing ? el('button.btn.q.del', { type: 'button', onclick() { dialog.close(); removeBook(existing); } }, 'Delete book') : '',
      el('button.btn.q', { type: 'button', onclick: () => dialog.close() }, 'Cancel'),
      el('button.btn', {}, isNew ? 'Add book' : 'Save changes')
    )
  );
  dialog.replaceChildren(dlgHead(dialog, 'dbT', isNew ? 'Add a book' : 'Edit book'), form);
  dialog.showModal();
  draw();
  $('input', form)?.focus();
}

function removeBook(book) {
  notesOf(book.id).forEach(n => docs.delete(n.id));
  docs.delete(book.id);
  save();
  go('library');
  toast(`Deleted "${book.title}"`);
}

function st(b) {
  if (b.status === 'completed') return 'Finished' + (b.finished ? ' ' + niceDate(b.finished) : '');
  if (b.status === 'reading') return b.pages ? Math.round(b.page / b.pages * 100) + '% read' : 'Reading';
  return 'To read';
}

function renderJournal() {
  const all = inYear(year), done = all.filter(b => b.status === 'completed'), now = all.filter(b => b.status === 'reading');
  const p = el('.page', {},
    el('.jhead', {}, el('div', { style: { 'margin-left': '-12px' } }, yearPick()), el('button.btn', { onclick: () => bookDialog() }, 'Add a book')),
    el('h1.say', {}, all.length ? `${plural(all.length, 'book')} added in ${year}. ${done.length} completed, ${now.length || 'none'} being read now.` : `Nothing on the ${year} shelves yet.`)
  );
  if (all.length) p.append(el('.sec', {}, el('h2', {}, 'Currently reading'), el('.sheet.rows', {}, all.map(b =>
    el('button', { onclick: () => openDoc(b) },
      el('.mini', { style: { '--c': b.color } }),
      el('span.m', {}, el('strong', {}, b.title), el('small', {}, b.author)),
      el('span.st', {}, st(b))
    )
  ))));
  $('#journal').replaceChildren(p);
}

let cur = { book: null, note: null };
let currentEditor = null;

function newNote(bookId, title = '') {
  const n = norm({
    type: 'note', bookId, title: title || 'Note ' + (notesOf(bookId).length + 1),
    chapter: '', topics: [], html: '', created: Date.now(), updated: Date.now()
  });
  put(n);
  return n;
}

function resolveLink(name) {
  const k = name.trim().toLowerCase();
  return notes().find(n => n.title.toLowerCase() === k) || books().find(b => b.title.toLowerCase() === k);
}

function renderSide() {
  if (!cur.book) return;
  const book = docs.get(cur.book);
  if (!book) return;
  const ns = notesOf(book.id);
  const side = el('.side', {},
    el('.bk', {},
      el('.cover', { style: bookColors(book) }, el('b', {}, book.title), motif(book), el('span', {}, book.author)),
      el('div', {}, el('h1', {}, book.title), el('p', {}, book.author))
    ),
    el('p.facts', {}, st(book)),
    el('.acts', {},
      el('button.btn', { onclick() { openDoc(newNote(book.id)); } }, 'New note'),
      el('button.btn.q', { onclick: () => bookDialog(book) }, 'Edit book')
    ),
    el('.nl', {}, ns.map(n => el('button.n', { 'aria-current': n.id === cur.note ? 'true' : null, onclick: () => openDoc(n) }, n.title)))
  );
  $('#bookv .side')?.replaceWith(side);
  if (!$('#bookv .side')) $('#bookv').prepend(side);
}

function desk(n) {
  const title = el('input.nt', { value: n.title, 'aria-label': 'Note title', maxlength: 200 });
  const chapter = el('input', { value: n.chapter, placeholder: 'Chapter or section', maxlength: 120 });
  const topics = el('input', { value: n.topics.join(', '), placeholder: 'Topics', maxlength: 400 });
  const body = el('.ed', { contenteditable: 'true', role: 'textbox', 'aria-label': 'Note', spellcheck: 'true', 'data-ph': 'Write here. Use [[note name]] to link another note.' });
  body.innerHTML = n.html || '';
  const status = el('span.sv', { role: 'status' }, 'Saved');
  const commit = () => {
    const latest = docs.get(n.id);
    if (!latest) return;
    const next = { ...latest, title: title.value.trim() || latest.title, chapter: chapter.value.trim(),
      topics: [...new Set(topics.value.split(',').map(v => v.trim().replace(/^#/, '')).filter(Boolean))], html: body.innerHTML, updated: Date.now() };
    put(next);
    status.textContent = 'Saved';
  };
  let timer;
  [title, chapter, topics].forEach(input => input.addEventListener('input', () => {
    status.textContent = 'Saving…';
    clearTimeout(timer);
    timer = setTimeout(commit, 400);
  }));
  body.addEventListener('input', () => {
    status.textContent = 'Saving…';
    clearTimeout(timer);
    timer = setTimeout(commit, 400);
  });
  body.addEventListener('paste', e => {
    e.preventEvent?.();
  });
  const toolbar = el('.bar2', { role: 'toolbar', 'aria-label': 'Formatting' },
    el('button.back', { 'aria-label': 'All notes', onclick: () => go('book-' + n.bookId) }, icon('prev')),
    el('button', { title: 'Heading', onclick() { document.execCommand('formatBlock', false, 'h2'); body.focus(); } }, 'Heading'),
    el('button', { title: 'Bold', onclick() { document.execCommand('bold'); body.focus(); } }, 'B'),
    el('button', { title: 'Italic', onclick() { document.execCommand('italic'); body.focus(); } }, 'I'),
    el('button', { title: 'Bullet list', onclick() { document.execCommand('insertUnorderedList'); body.focus(); } }, icon('list')),
    el('button', { title: 'Link', onclick() { document.execCommand('insertText', false, '[[]]'); body.focus(); } }, '[[]]'),
    status,
    el('button', { title: 'Delete note', onclick() { drop(n.id); go('book-' + n.bookId); toast('Deleted note'); } }, 'Delete')
  );
  currentEditor = { commit };
  body.addEventListener('blur', commit);
  title.addEventListener('change', commit);
  return el('.desk.sheet', {},
    toolbar,
    el('.scr', {},
      title,
      el('.meta', {},
        el('label', {}, 'Chapter or section', chapter),
        el('label', {}, 'Topics, separated by commas', topics)
      ),
      body,
      el('.lk', {})
    )
  );
}

function renderBook() {
  const view = $('#bookv');
  view.replaceChildren();
  view.classList.toggle('note', !!cur.note);
  renderSide();
  const note = cur.note ? docs.get(cur.note) : null;
  view.append(note ? desk(note) : el('.desk.sheet', {},
    el('.scr', {}, el('.empty', {}, el('h2', {}, 'A page for your thoughts'),
      el('p.mut', {}, 'Start a note for a chapter, an idea or a line you want to keep.'),
      el('button.btn', { onclick() { openDoc(newNote(cur.book)); } }, 'Write the first note')
    ))
  ));
}

const cv = $('#brain canvas');
const cx = cv.getContext('2d');
let graphNodes = [];

function renderBrain() {
  const years = [...new Set(books().map(b => b.year))].sort((a, b) => b - a);
  const scope = $('.scope');
  scope.replaceChildren(el('option', { value: 'all' }, 'All years'), ...years.map(y => el('option', { value: y }, String(y))));
  scope.value = 'all';
  const nodes = books().map((b, i) => ({ b, x: 120 + (i % 5) * 170, y: 150 + (i % 3) * 130 }));
  graphNodes = nodes;
  $('.bempty').hidden = !!nodes.length;
  if (!nodes.length) $('.bempty').replaceChildren(
    el('h1', {}, 'Your brain map is still a clear sky'),
    el('p', {}, 'Add a book and its notes will gather here.')
  );
  else graphDraw();
}

function graphDraw() {
  if (!cv.width) cv.width = cv.clientWidth;
  if (!cv.height) cv.height = cv.clientHeight;
  cx.clearRect(0, 0, cv.width, cv.height);
  graphNodes.forEach((node, i) => {
    cx.fillStyle = node.b.color;
    cx.beginPath();
    cx.arc(node.x, node.y, 18, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--g-ink');
    cx.textAlign = 'center';
    cx.font = '600 13px system-ui';
    cx.fillText(node.b.title, node.x, node.y + 34);
  });
}

window.addEventListener('resize', graphDraw);
$('.scope').addEventListener('change', renderBrain);

function openFind(query = '') {
  if ($('dialog[open]')) return;
  const dialog = $('#find');
  const input = el('input', { type: 'text', placeholder: 'Search titles and notes', value: query, 'aria-label': 'Search', oninput: run });
  const results = el('.res.rows');
  function run() {
    const q = input.value.trim().toLower();
    if (!q) { results.replaceChildren(); return; }
    const matches = [...books(), ...notes()].filter(d => {
      const haystack = d.title + ' ' + (d.author || '') + ' ' + (d.chapter || '') + ' ' + (d.topics || []).join(' ');
      return haystack.toLowerCase().includes(q);
    });
    results.replaceChildren(...matches.map(d => el('button', { onclick() { dialog.close(); openDoc(d); } },
      d.type === 'book' ? el('.mini', { style: { '--c': d.color } }) : '',
      el('span.m', {}, el('strong', {}, d.title), el('small', {}, d.type === 'book' ? d.author : d.chapter))
    )));
  }
  dialog.replaceChildren(el('div', { style: { padding: '14px', display: 'flex', gap: '6px' } },
    input, ib('x', 'Close', () => dialog.close())
  ), results);
  dialog.showModal();
  input.focus();
  run();
}

window.addEventListener('keydown', e => {
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !e.target.closest('input,textarea,[contenteditable]'))) {
    e.preventDefault();
    openFind();
  }
});

function backup() {
  return JSON.stringify({ app: 'reading-room', version: 1, exported: new Date().toISOString(), books: books(), notes: notes() }, null, 2);
}

function openSettings() {
  if ($('dialog[open]')) return;
  const dialog = $('#dSet');
  const seg = el('.seg');
  [['auto', 'Follow the clock'], ['day', 'Day'], ['night', 'Night']].forEach(([m, label]) => seg.append(el('button', { type: 'button', onclick() { setMode(m); } }, label)));
  const file = el('input.sr', { type: 'file', accept: '.json,application/json', tabindex: -1,
    async onchange() {
      const selected = file.files[0];
      if (!selected) return;
      try {
        const data = JSON.parse(await selected.text());
        [...(data.books || []), ...(data.notes || [])].forEach(d => {
          const n = norm(d.type === 'note' ? d : { ...d, type: 'book' });
          if (n) put(n);
        });
        dialog.close();
        toast('Library imported');
      } catch { toast('That file is not a valid reading-room backup'); }
    }
  });
  const exportLibrary = () => {
    const url = URL.createObjectURL(new Blob([backup()], { type: 'application/json' }));
    const a = el('a', { href: url, download: `reading-room-${iso()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Library exported');
  };
  dialog.replaceChildren(
    dlgHead(dialog, 'dsT', 'Settings'),
    el('.sb', {},
      el('section', {}, el('h3', {}, 'Light in the room'), seg),
      el('section', {}, el('h3', {}, 'Your library'),
        el('p', {}, 'Books and notes are saved in this browser. Export a backup to move or preserve them.'),
        el('.acts', {}, el('button.btn', { onclick: exportLibrary }, 'Export library'), el('button.btn.q', { onclick: () => file.click() }, 'Import library'), file)
      )
    )
  );
  dialog.showModal();
}

function openDoc(d) {
  location.hash = (d.type === 'book' ? 'book-' : 'note-') + d.id;
}
function go(hash) {
  if (location.hash === '#' + hash) route();
  else location.hash = hash;
}

function route() {
  currentEditor?.commit();
  const hash = location.hash.slice(1);
  let view = 'library';
  cur = { book: null, note: null };
  if (hash === 'journal' || hash === 'brain') view = hash;
  else if (hash.startsWith('book-') && docs.get(hash.slice(5))) {
    view = 'book';
    const book = docs.get(hash.slice(5));
    cur.book = book.id;
    year = book.year;
  } else if (hash.startsWith('note-')) {
    const note = docs.get(hash.slice(5));
    if (note && docs.get(note.bookId)) {
      view = 'book';
      cur = { book: note.bookId, note: note.id };
      year = docs.get(note.bookId).year;
    }
  }
  document.body.dataset.view = view;
  for (const [key, id] of Object.entries({ library: 'library', journal: 'journal', book: 'bookv', brain: 'brain' }))
    $('#' + id).hidden = key !== view;
  $$('nav a').forEach(a => {
    const key = a.hash.slice(1);
    key === (view === 'book' ? 'journal' : view) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  $('main').scrollTop = 0;
  ({ library: renderLibrary, journal: renderJournal, book: renderBook, brain: renderBrain })[view]();
}

function refresh() {
  const view = document.body.dataset.view;
  if (view === 'library') renderLibrary();
  else if (view === 'journal') renderJournal();
  else if (view === 'brain') renderBrain();
  else if (cur.book && docs.has(cur.book)) renderBook();
}

$('.shelves').addEventListener('click', e => {
  const button = e.target.closest('.book');
  if (button) openDoc(docs.get(button.dataset.id));
});
window.addEventListener('hashchange', route);
$('#bFind').append(icon('find'));
$('#bFind').onclick = () => openFind();
$('#bSet').append(icon('set'));
$('#bSet').onclick = openSettings;
$('#bTime').onclick = () => setMode(document.documentElement.dataset.time === 'day' ? 'night' : 'day');

scene();
applyTime();
route();
