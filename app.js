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
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2] > .3 ? '#2a1b15' : '#f7ead6';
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
  $('.fg').innerHTML = `<svg viewBox="0 0 640 350">
    <ellipse cx="330" cy="322" rx="275" ry="25" fill="#c9a88c" opacity=".26"/>
    <path d="M158 290C140 235 178 165 232 142C268 127 300 140 322 168C352 204 425 212 444 262C453 292 440 318 410 320H198C172 320 163 309 158 290Z" fill="#252739"/>
    <g transform="translate(330 226)">
      <path d="M-58 28C-64 2 -34 -18 4 -17C44 -16 72 4 68 28C66 37 -54 38 -58 28Z" fill="#d8935a"/>
      <ellipse cx="-22" cy="33" rx="17" ry="6" fill="#f4dfc2"/>
      <g transform="translate(-50 12)">
        <ellipse cx="-2" cy="5" rx="26" ry="20" fill="#dc9a61"/>
        <ellipse cx="-3" cy="13" rx="14" ry="10" fill="#f4dfc2"/>
      </g>
    </g>
    <path d="M462 268H612V279H462Z" fill="#7d5238"/><path d="M474 279h9v42h-9zM591 279h9v42h-9z" fill="#4f3224"/>
    <circle cx="520" cy="228" r="37" fill="#cfae8d"/>
  </svg>`;
}

function bookEl(book) {
  const color = textOn(book.color);
  return el('button.book.' + book.status, {
    'data-id': book.id,
    style: { '--w': book.w, '--h': book.h, '--c': book.color, '--t': color, '--fs': Math.max(10, Math.min(14, 15.5 - book.title.length * .16, book.w * .42)) },
    'aria-label': book.title + (book.author ? ' by ' + book.author : '')
  }, el('span.b3', {},
    el('span.sp', {}, el('span.tt', {}, book.title), book.author ? el('span.au', {}, book.author) : ''),
    el('span.cv', { 'aria-hidden': 'true' }, el('b', {}, book.title), el('i', {}, book.author))
  ));
}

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
  const draw = () => prev.replaceChildren(bookEl({ ...v, title: v.title || 'Title' }));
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
  draw();
  dialog.showModal();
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
      el('.cover', { style: { '--c': book.color, '--t': textOn(book.color) } }, el('b', {}, book.title), el('span', {}, book.author)),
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
