/* Screens and board. Four tabs: play, analyze, bots, watch (AI vs AI). */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('chess1.' + k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('chess1.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- pieces: original flat drawings, 45x45 ---------- */
const SHAPES = {
  p: '<path d="M22.5 8.2a5.9 5.9 0 0 1 3.7 10.5c1.500.3 2.600 1.100 2.600 2.100 0 .9-1 1.600-2.500 2 .6 5 3 8 6 10.700 1.300 1.200 1.900 2.700 1.900 4.700H10.800c0-2 .6-3.500 1.900-4.700 3-2.700 5.400-5.700 6-10.700-1.500-.4-2.500-1.100-2.500-2 0-1 1.100-1.800 2.600-2.100A5.900 5.900 0 0 1 22.500 8.200Z"/>',
  r: '<path d="M11.500 8.500h5v3.200h3.500V8.500h5v3.200h3.500V8.500h5v8.200l-3.200 2.900.9 11.400 3.300 2.600v4.600H10.500v-4.600l3.300-2.600.9-11.400-3.200-2.900Z"/><path class="l" d="M14.900 19.700h15.200M13.900 31h17.200"/>',
  n: '<path d="M12.200 38.200c-.3-8.200 8-10.200 8.400-17.200-2.300.4-3.600 1.700-5 3.100-1.300 1.300-2.700 1.700-4.200 1.100-2-.8-3-3.200-2-5.200 1.900-3.600 3.500-7.600 7.200-9.900l-.4-5.200 5 3.300c9 .3 14.400 7 14.300 17 0 5-1.400 8.500-1.300 13Z"/><circle class="e" cx="17.300" cy="15" r="1.450"/><path class="l" d="M24.500 11.800c4.600 2 6.900 6.300 6.900 12"/>',
  b: '<path d="M22.500 5.400a2.900 2.900 0 0 1 2 5c4.300 2.900 7.300 7.100 7.300 11.600 0 2.900-1.300 5.300-3.500 6.900l1.300 3.500c2.700.5 4.900 1.500 4.900 5.800h-24c0-4.300 2.200-5.300 4.900-5.800l1.300-3.500a8.200 8.200 0 0 1-3.500-6.900c0-4.500 3-8.700 7.300-11.600a2.900 2.900 0 0 1 2-5Z"/><path class="l" d="M25.600 14.500l-4 6.300M16.800 28.900h11.400M15.500 32.500h14"/>',
  q: '<path d="M22.500 5.600a2.700 2.700 0 0 1 1.600 4.900l3.100 9.600 5-7.300a2.600 2.600 0 1 1 2.300.8l-2.800 15.800 1.200 3.200c1.200.8 1.800 2.200 1.800 5.600H10.300c0-3.400.6-4.800 1.800-5.600l1.200-3.200-2.800-15.800a2.600 2.600 0 1 1 2.300-.8l5 7.300 3.100-9.600a2.700 2.700 0 0 1 1.600-4.900Z"/><path class="l" d="M13.500 29.400c6-1.500 12-1.500 18 0M12.300 33c6.800-1.400 13.600-1.400 20.400 0"/>',
  k: '<path d="M20.900 3.800h3.200v2.700h2.700v3.100h-2.700v2.900c1.500.5 2.600 1.700 3 3.200 5.500-2.700 10.700.2 10.700 5.100 0 4-3.200 6.300-5.700 9l1 3.200c1.200.8 1.600 2.100 1.600 5.200H10.300c0-3.100.4-4.400 1.600-5.200l1-3.200c-2.500-2.700-5.700-5-5.700-9 0-4.900 5.200-7.800 10.700-5.100.4-1.500 1.500-2.700 3-3.200V9.600h-2.700V6.500h2.700Z"/><path class="l" d="M22.500 27.400c0-4.700-1.600-8.200-4.600-11.700M22.500 27.400c0-4.700 1.600-8.200 4.600-11.700M13 29.800c6.300-1.900 12.700-1.900 19 0M12 33.200c7-1.500 14-1.500 21 0"/>'
};
const pieceSvg = (t, c) => `<svg viewBox="3.5 2.500 38 38" aria-hidden="true"><g fill="${c === 'w' ? '#fdfdfc' : '#514d4a'}" stroke="${c === 'w' ? '#55514d' : '#2b2826'}" stroke-width="1.300" stroke-linejoin="round" stroke-linecap="round">${SHAPES[t].replace(/class="l"/g, `fill="none" stroke="${c === 'w' ? '#8b867f' : '#8d8883'}"`).replace(/class="e"/g, `stroke="none" fill="${c === 'w' ? '#55514d' : '#d8d4cf'}"`)}</g></svg>`;

/* ---------- sound ---------- */
let ac = null;
function sound(kind) {
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const hit = (t, f, v, d) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(f, ac.currentTime + t); o.frequency.exponentialRampToValueAtTime(f * .5, ac.currentTime + t + d);
      g.gain.setValueAtTime(v, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t + d);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + d);
    };
    if (kind === 'capture') { hit(0, 420, .35, .06); hit(.045, 230, .4, .09); }
    else if (kind === 'check') { hit(0, 620, .3, .08); hit(.09, 820, .25, .1); }
    else if (kind === 'end') { hit(0, 440, .3, .2); hit(.18, 554, .3, .2); hit(.36, 660, .3, .35); }
    else hit(0, 300, .4, .08);
  } catch (e) {}
}

/* ---------- state ---------- */
const S = Object.assign({ level: 5, side: 'w', clock: 0, sound: true, coach: true, moveArrows: true, wl: 8, bl: 12, speed: 1, tab: 'play', beaten: [] }, store.get('settings', {}));
const saveS = () => store.set('settings', S);
let games = store.get('games', []), deck = store.get('deck', []);
let P = store.get('play', null);          // current game against a bot
let W = null;                             // current AI vs AI game
let A = null;                             // open analysis {g, ply, branch}
let T = null;                             // practice task
let flipped = false, view = null, thinking = false, premoves = [], sys = [], note = null, resignArm = 0, showThreat = false, lastTick = 0;
const eng = new Engine();
eng.onfail = m => { $('panel').insertAdjacentHTML('afterbegin', `<div class="say"><h3>The chess engine could not start</h3><p>This browser blocked it. Update the browser or open the page in Chrome or Safari. ${esc(m || '')}</p></div>`); };

const newGame = (o) => ({ id: Date.now(), start: START, moves: [], result: null, date: Date.now(), clock: null, review: null, ...o });
const fenAt = (g, n) => n ? g.moves[n - 1].fen : g.start;
const ucisOf = (g, n = g.moves.length) => g.moves.slice(0, n).map(m => m.uci);
function chessOf(g) { const c = new Chess(g.start); g.moves.forEach(m => c.move(toMove(m.uci))); return c; }
const mvRec = m => ({ san: m.san, uci: m.lan, fen: m.after, captured: m.captured, to: m.to });
const pname = (g, c) => { const p = g[c === 'w' ? 'white' : 'black']; return p.name || (p.human ? 'You' : `Level ${p.level} bot`); };
function resultOf(c) {
  if (c.isCheckmate()) { const w = other(c.turn()); return { win: w, reason: 'checkmate' }; }
  if (c.isStalemate()) return { win: null, reason: 'stalemate' };
  if (c.isInsufficientMaterial()) return { win: null, reason: 'not enough pieces to checkmate' };
  if (c.isThreefoldRepetition()) return { win: null, reason: 'the same position three times' };
  if (c.isDraw()) return { win: null, reason: '50 moves without progress' };
  return null;
}
const scoreText = r => !r ? '' : r.win === 'w' ? '1–0' : r.win === 'b' ? '0–1' : '½–½';

/* which position is on the board right now */
const isPractice = () => S.tab === 'analyze' && T;
const shown = () => S.tab === 'analyze' ? (T ? null : A && A.g) : S.tab === 'watch' ? W : P;
function plyNow() { const g = shown(); if (S.tab === 'analyze') return A ? A.ply : 0; return g ? (view === null ? g.moves.length : view) : 0; }
function cur() { // {fen, last}
  if (isPractice()) return { fen: T.now || T.fen, last: T.lastUci || null };
  const g = shown(); if (!g) return { fen: START, last: null };
  if (S.tab === 'analyze' && A.branch.length) { const b = A.branch[A.branch.length - 1]; return { fen: b.fen, last: b.uci }; }
  const n = plyNow(); return { fen: fenAt(g, n), last: n ? g.moves[n - 1].uci : null };
}

/* ---------- board ---------- */
const bd = $('board');
const layer = c => { const d = document.createElement('div'); d.className = c; d.style.cssText = 'inset:0;pointer-events:none'; bd.append(d); return d; };
const coL = layer('coL'), hlL = layer('hlL'), pcL = layer('pcL'), dtL = layer('dtL');
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('class', 'arrows'); bd.append(svg);
const topL = layer('topL');
let pieces = {}, sel = null, dests = [], drag = null, ann = [], annColor = 0, annDraft = null, lastFen = '';
const ANN = [['#e8960c', 'Orange'], ['#3f8f2b', 'Green'], ['#cf2f2b', 'Red'], ['#2f74c0', 'Blue']];
const xy = s => { const f = FILES.indexOf(s[0]), r = +s[1] - 1; return flipped ? [7 - f, r] : [f, 7 - r]; };
const pos = s => { const [x, y] = xy(s); return `translate(${x * 100}%,${y * 100}%)`; };
function sqAt(e) { const r = bd.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || x > 7 || y < 0 || y > 7 ? null : flipped ? sq(7 - x, y) : sq(x, 7 - y); }

function virtualMap() { // position with queued premoves applied
  const m = boardMap(cur().fen);
  for (const u of premoves) {
    const a = u.slice(0, 2), b = u.slice(2, 4), p = m[a]; if (!p) continue; delete m[a];
    if (p.type === 'k' && Math.abs(FILES.indexOf(a[0]) - FILES.indexOf(b[0])) === 2) { const r = a[1], k = b[0] === 'g'; delete m[(k ? 'h' : 'a') + r]; m[(k ? 'f' : 'd') + r] = { type: 'r', color: p.color }; }
    m[b] = u[4] ? { type: u[4], color: p.color } : p;
  }
  return m;
}
/* who may move what: {color, pre} or null */
function canMove() {
  if (isPractice()) return T.state === 'ask' ? { color: T.fen.split(' ')[1] } : null;
  if (S.tab === 'analyze') return A ? { color: cur().fen.split(' ')[1] } : null;
  if (S.tab !== 'play' || !P || P.result || (view !== null && view !== P.moves.length)) return null;
  const me = P.white.human ? 'w' : 'b';
  return { color: me, pre: cur().fen.split(' ')[1] !== me || premoves.length > 0 };
}
function destsOf(s) {
  const c = canMove(); if (!c) return [];
  if (!c.pre) return [...new Set(new Chess(cur().fen).moves({ square: s, verbose: true }).map(m => m.to))];
  const m = virtualMap(), p = m[s], r = +s[1], f = FILES.indexOf(s[0]);
  let out = reach({ [s]: p }, s);
  if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; out.push(s[0] + (r + d)); if (r === (p.color === 'w' ? 2 : 7)) out.push(s[0] + (r + 2 * d)); }
  if (p.type === 'k' && f === 4 && r === (p.color === 'w' ? 1 : 8)) out.push('g' + r, 'c' + r);
  return out;
}
function drawBoard(instant) {
  const { fen, last } = cur(), m = virtualMap();
  if (fen !== lastFen) { ann = []; lastFen = fen; }
  // pieces: keep elements so that moves slide
  const next = {}, spare = [];
  for (const s in pieces) { const e = pieces[s]; if (m[s] && m[s].type + m[s].color === e.k && !next[s]) next[s] = e; else spare.push([s, e]); }
  for (const s in m) if (!next[s]) {
    const k = m[s].type + m[s].color; let i = -1;
    if (last && s === last.slice(2, 4)) i = spare.findIndex(([a, e]) => e.k === k && a === last.slice(0, 2));
    if (i < 0) i = spare.findIndex(([, e]) => e.k === k);
    if (i >= 0) next[s] = spare.splice(i, 1)[0][1];
    else { const el = document.createElement('div'); el.className = 'pc now'; el.innerHTML = pieceSvg(m[s].type, m[s].color); pcL.append(el); next[s] = { el, k }; }
  }
  spare.forEach(([, e]) => e.el.remove()); pieces = next;
  for (const s in pieces) { const el = pieces[s].el; if (instant) el.classList.add('now'); el.style.transform = pos(s); }
  requestAnimationFrame(() => requestAnimationFrame(() => pcL.querySelectorAll('.now').forEach(e => e.classList.remove('now'))));
  drawMarks();
}
function drawMarks() {
  const { fen, last } = cur(), m = virtualMap(), h = [];
  const hl = (s, c) => h.push(`<div class="hl" style="transform:${pos(s)};background:${c}"></div>`);
  if (last) { hl(last.slice(0, 2), '#f6e24a80'); hl(last.slice(2, 4), '#f6e24a80'); }
  const c = new Chess(fen); if (c.inCheck()) { const k = Object.keys(m).find(s => m[s].type === 'k' && m[s].color === c.turn()); if (k) hl(k, 'radial-gradient(#f22c,#f220 75%)'); }
  premoves.forEach(u => { hl(u.slice(0, 2), '#d8433acc'); hl(u.slice(2, 4), '#d8433acc'); });
  ann.filter(a => !a.to).forEach(a => hl(a.from, ANN[a.c][0] + 'bb'));
  if (sel) hl(sel, '#f6e24aa0');
  if (drag && drag.over && dests.includes(drag.over)) h.push(`<div class="hl" style="transform:${pos(drag.over)};box-shadow:inset 0 0 0 4px #fffc"></div>`);
  hlL.innerHTML = h.join('');
  dtL.innerHTML = sel ? dests.map(s => `<div class="dt${m[s] ? ' x' : ''}" style="transform:${pos(s)}"></div>`).join('') : '';
  // coordinates like the board in the picture: numbers top left, letters bottom right
  coL.innerHTML = [...Array(8)].map((_, i) => {
    const r = flipped ? i + 1 : 8 - i, f = FILES[flipped ? 7 - i : i], a = i % 2 ? 'var(--lt)' : 'var(--dk)', b = i % 2 ? 'var(--dk)' : 'var(--lt)';
    return `<span class="co" style="position:absolute;left:.7%;top:${i * 12.5 + .8}%;color:${a}">${r}</span><span class="co" style="position:absolute;right:${(7 - i) * 12.5 + .7}%;bottom:.7%;color:${b}">${f}</span>`;
  }).join('');
  const all = [...sys, ...ann.filter(a => a.to).map(a => ({ from: a.from, to: a.to, col: ANN[a.c][0] })), ...(annDraft && annDraft.to && annDraft.to !== annDraft.from ? [{ from: annDraft.from, to: annDraft.to, col: ANN[annDraft.c][0] }] : [])];
  svg.innerHTML = pieceArrows(m) + all.map(arrow).join('');
  // move quality badge in analysis
  let badge = '';
  const g = shown(), n = plyNow();
  if (S.tab === 'analyze' && !T && A && !A.branch.length && n && g.review && g.review.j[n - 1]) {
    const k = KINDS[g.review.j[n - 1].kind], [x, y] = xy(last.slice(2, 4));
    badge = `<div class="mark" style="position:absolute;left:${clamp(x * 12.5 + 9.6, 0, 95)}%;top:${clamp(y * 12.5 - 1.6, 0, 95)}%;background:${k[2]}">${k[1]}</div>`;
  }
  if (!topL.querySelector('.promo')) topL.innerHTML = badge + endCard();
}
/* Touch a piece: one arrow per direction it can go (the furthest square), every knight jump, red for captures. */
function pieceArrows(m) {
  if (!sel || !S.moveArrows || !m[sel] || (drag && drag.moved)) return '';
  const [a, b] = xy(sel), far = {};
  for (const s of dests) {
    const [x, y] = xy(s), dx = x - a, dy = y - b, n = Math.max(Math.abs(dx), Math.abs(dy));
    const key = m[sel].type === 'n' ? s : `${Math.sign(dx)},${Math.sign(dy)}`;
    if (!far[key] || n > far[key].n) far[key] = { n, s };
  }
  const list = Object.values(far).map(({ s }) => ({ from: sel, to: s, col: m[s] && m[s].color !== m[sel].color ? '#d63a2f' : '#f09a12' }));
  return `<g opacity=".85">${list.map(arrow).join('').replace(/ opacity=".82"/g, '')}</g>`;
}
function arrow({ from, to, col }) {
  const [a, b] = xy(from), [c, d] = xy(to), x1 = a + .5, y1 = b + .5, x2 = c + .5, y2 = d + .5, dx = x2 - x1, dy = y2 - y1;
  const knight = Math.abs(dx * dy) === 2, pts = knight ? (Math.abs(dx) > Math.abs(dy) ? [[x1, y1], [x2, y1], [x2, y2]] : [[x1, y1], [x1, y2], [x2, y2]]) : [[x1, y1], [x2, y2]];
  const [px, py] = pts[pts.length - 2], L = Math.hypot(x2 - px, y2 - py), ux = (x2 - px) / L, uy = (y2 - py) / L;
  const bx = x2 - ux * .38, by = y2 - uy * .38, first = pts[1], l0 = Math.hypot(first[0] - x1, first[1] - y1);
  const s0 = [x1 + (first[0] - x1) / l0 * .3, y1 + (first[1] - y1) / l0 * .3], mid = knight ? `L${pts[1]}` : '';
  return `<g opacity=".82"><path d="M${s0}${mid}L${bx + ux * .02},${by + uy * .02}" fill="none" stroke="${col}" stroke-width=".17" stroke-linejoin="miter"/><path d="M${x2 - ux * .02},${y2 - uy * .02}L${bx - uy * .26},${by + ux * .26}L${bx + uy * .26},${by - ux * .26}Z" fill="${col}"/></g>`;
}
function select(s) { sel = s; dests = s ? destsOf(s) : []; }
function choosePromo(from, to, color) {
  return new Promise(res => {
    const [x, y] = xy(to), box = document.createElement('div'); box.className = 'promo'; box.style.cssText = `position:absolute;pointer-events:auto;left:${x * 12.5}%;${y < 4 ? 'top:0' : 'bottom:0'}`;
    const list = y < 4 ? ['q', 'n', 'r', 'b'] : ['b', 'r', 'n', 'q'];
    box.innerHTML = list.map(t => `<button data-t="${t}" aria-label="${NAME[t]}">${pieceSvg(t, color)}</button>`).join('');
    topL.append(box);
    const done = v => { box.remove(); document.removeEventListener('pointerdown', out, true); res(v); };
    const out = e => { if (!box.contains(e.target)) { e.stopPropagation(); done(null); } };
    setTimeout(() => document.addEventListener('pointerdown', out, true));
    box.onclick = e => { const b = e.target.closest('button'); if (b) done(b.dataset.t); };
  });
}
async function tryMove(from, to) {
  const c = canMove(), p = virtualMap()[from]; select(null);
  if (!c || !p) return drawBoard();
  const promo = p.type === 'p' && (to[1] === '8' || to[1] === '1');
  if (c.pre) { premoves.push(from + to + (promo ? 'q' : '')); drawBoard(); return render(); }
  let u = from + to;
  if (promo) { const t = await choosePromo(from, to, p.color); if (!t) return drawBoard(true); u += t; }
  userMove(u);
}
bd.addEventListener('contextmenu', e => e.preventDefault());
// a tap on the board must not also click a menu or card that opens under the finger
bd.addEventListener('touchend', e => { if (!e.target.closest('.end,.promo')) e.preventDefault(); }, { passive: false });
bd.addEventListener('pointerdown', e => {
  if (e.target.closest('.end,.promo')) return;
  const s = sqAt(e); if (!s) return; e.preventDefault(); try { bd.setPointerCapture(e.pointerId); } catch (x) {}
  if (drag || annDraft) return;
  if (e.button === 2) {
    if (premoves.length && e.button === 2) { premoves = []; drawBoard(); return render(); }
    annDraft = { from: s, to: s, id: e.pointerId, c: e.shiftKey ? 1 : e.ctrlKey || e.metaKey ? 2 : e.altKey ? 3 : annColor }; return drawMarks();
  }
  if (e.button) return;
  if (ann.length) ann = [];
  if (S.tab !== 'analyze' && view !== null && shown() && view !== shown().moves.length) return go(1e9);
  const c = canMove(), m = virtualMap();
  if (sel && dests.includes(s)) { const f = sel; return tryMove(f, s); }
  if (c && m[s] && m[s].color === c.color) {
    const was = sel === s; select(s); drag = { from: s, id: e.pointerId, was, moved: false, x: e.clientX, y: e.clientY, el: pieces[s].el };
  } else { if (premoves.length) { premoves = []; drawBoard(); render(); } select(null); }
  drawMarks();
});
bd.addEventListener('pointermove', e => {
  if (annDraft && e.pointerId === annDraft.id) { const s = sqAt(e); if (s !== annDraft.to) { annDraft.to = s; drawMarks(); } return; }
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  drag.moved = true; drag.el.classList.add('drag');
  const r = bd.getBoundingClientRect(), w = r.width / 8;
  drag.el.style.transform = `translate(${e.clientX - r.left - w / 2}px,${e.clientY - r.top - w / 2 - (e.pointerType === 'touch' ? w * .45 : 0)}px)`;
  const s = sqAt(e); if (s !== drag.over) { drag.over = s; drawMarks(); }
});
function endPointer(e) {
  if (annDraft && e.pointerId === annDraft.id) {
    const a = annDraft; annDraft = null;
    if (a.to && e.type === 'pointerup') {
      const t = a.to === a.from ? null : a.to, i = ann.findIndex(z => z.from === a.from && z.to === t);
      const same = i >= 0 && ann[i].c === a.c; if (i >= 0) ann.splice(i, 1); if (!same) ann.push({ from: a.from, to: t, c: a.c });
    }
    return drawMarks();
  }
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, s = sqAt(e); drag = null; d.el.classList.remove('drag');
  if (d.moved) {
    if (e.type === 'pointerup' && s && dests.includes(s)) { d.el.classList.add('now'); d.el.style.transform = pos(s); return tryMove(d.from, s); }
    d.el.style.transform = pos(d.from);
  } else if (d.was) select(null);
  drawMarks();
}
bd.addEventListener('pointerup', endPointer); bd.addEventListener('pointercancel', endPointer);

/* ---------- making moves ---------- */
function pushMove(g, u) {
  const c = chessOf(g); let m; try { m = c.move(toMove(u)); } catch (e) { return null; }
  g.moves.push(mvRec(m)); g.result = resultOf(c);
  sound(g.result ? 'end' : c.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
  $('live').textContent = `${cname(m.color)} ${m.san}`;
  return m;
}
function userMove(u) {
  sys = []; note = null;
  if (isPractice()) return practiceMove(u);
  if (S.tab === 'analyze') {
    const c = new Chess(cur().fen); let m; try { m = c.move(toMove(u)); } catch (e) { return drawBoard(); }
    sound(c.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
    const nx = !A.branch.length && A.g.moves[A.ply];
    if (nx && nx.uci === m.lan) A.ply++; else A.branch.push(mvRec(m));
    return refresh();
  }
  if (!P || P.result) return;
  if (!pushMove(P, u)) { premoves = []; return refresh(); }
  afterPlayMove(); if (!P.result) botTurn();
}
function afterPlayMove() {
  if (P.clock) { const moved = other(P.moves[P.moves.length - 1].fen.split(' ')[1]); if (P.moves.length > 1) P.clock[moved] += P.clock.inc * 1000; lastTick = performance.now(); }
  if (P.result) finishPlay();
  store.set('play', P); view = null; refresh();
}
function finishPlay() {
  premoves = []; P.showEnd = true; const me = P.white.human ? 'w' : 'b', lv = (P.white.human ? P.black : P.white).level;
  if (P.result.win === me && P.start === START && !P.helped && !S.beaten.includes(lv)) { S.beaten.push(lv); saveS(); }
  saveGame(P);
}
function saveGame(g) {
  if (g.moves.length < 2) return;
  games = [g, ...games.filter(x => x.id !== g.id)].slice(0, 40); store.set('games', games);
}
async function botTurn() {
  const g = P, n = g.moves.length, turn = fenAt(g, n).split(' ')[1], bot = turn === 'w' ? g.white : g.black;
  if (g.result || bot.human) return;
  thinking = true; renderWho(); const t0 = performance.now(), left = g.clock ? g.clock[turn] : 1e9;
  const u = await botMove(eng, bot.level, g.start, ucisOf(g), fenAt(g, n), clamp(left / 30, 60, 1200));
  const pause = Math.min(left / 40, 450 + Math.random() * 500) - (performance.now() - t0); if (pause > 0) await wait(pause);
  if (P !== g || g.moves.length !== n || g.result) return;
  thinking = false;
  if (!u) return botTurn();
  pushMove(g, u); sys = []; note = null;
  if (S.tab === 'play') select(null);
  afterPlayMove();
  while (premoves.length && !g.result) { // play the first queued premove if it is legal now
    const pm = premoves.shift(), ok = new Chess(fenAt(g, g.moves.length)).moves({ verbose: true }).some(m => m.lan === pm);
    if (ok) userMove(pm); else { premoves = []; refresh(); }
    break;
  }
}
setInterval(() => { // clocks
  if (!P || !P.clock || P.result || P.moves.length < 1) return;
  const now = performance.now(), dt = Math.min(now - lastTick, 1000); lastTick = now;
  const t = fenAt(P, P.moves.length).split(' ')[1]; P.clock[t] = Math.max(0, P.clock[t] - dt);
  if (!P.clock[t]) {
    const m = Object.values(boardMap(fenAt(P, P.moves.length))).filter(p => p.color !== t && p.type !== 'k');
    P.result = m.length ? { win: other(t), reason: 'time' } : { win: null, reason: 'time ran out, but no pieces left to checkmate' };
    eng.cancel(j => !j.bg); thinking = false; finishPlay(); store.set('play', P); sound('end'); refresh();
  } else if (S.tab === 'play') renderWho();
}, 100);

function startPlay(o = {}) {
  eng.cancel(); premoves = []; sys = []; note = null; view = null; thinking = false; T = null;
  const side = o.side || (S.side === 'r' ? 'wb'[Math.floor(Math.random() * 2)] : S.side), bot = { level: S.level }, me = { human: true };
  const c = o.start ? 0 : S.clock, [min, inc] = { 0: [0, 0], 3: [3, 2], 5: [5, 0], 10: [10, 0] }[c];
  P = newGame({ mode: 'play', start: o.start || START, white: side === 'w' ? me : bot, black: side === 'w' ? bot : me, clock: min ? { w: min * 6e4, b: min * 6e4, inc } : null });
  flipped = side === 'b'; lastTick = performance.now(); store.set('play', P); setTab('play'); botTurn();
}

/* ---------- AI vs AI ---------- */
const DELAY = [5000, 2200, 250];
let watchTok = 0;
function startWatch() {
  eng.cancel(); sys = []; note = null; view = null;
  W = newGame({ mode: 'watch', white: { level: S.wl }, black: { level: S.bl }, running: true }); refresh(); watchLoop();
}
async function watchStep(g) {
  const n = g.moves.length, fen = fenAt(g, n), turn = fen.split(' ')[1];
  if (!g.line) { const r = await eng.run({ fen, depth: 12, time: 300 }); if (!r.lines.length) return false; g.line = r.lines[0]; }
  const u = await botMove(eng, (turn === 'w' ? g.white : g.black).level, g.start, ucisOf(g), fen, 900);
  if (!u || W !== g || g.moves.length !== n) return false;
  const prev = g.moves[n - 1], before = g.line, m = new Chess(fen).move(toMove(u)), rec = mvRec(m), c = new Chess(rec.fen);
  let after = terminalLine(c);
  if (!after) { const r = await eng.run({ fen: rec.fen, depth: 12, time: 300 }); if (W !== g) return false; after = r.lines[0]; if (!after) return false; }
  pushMove(g, u); if (!g.result && g.moves.length >= 300) g.result = { win: null, reason: 'move limit reached' };
  const mv = g.moves[n], ucis = ucisOf(g), inBook = openingOf(ucis).book >= ucis.length;
  const j = judge(fen, mv, [before], after, inBook, prev);
  mv.kind = j.kind; mv.why = reviewText(fen, mv, [before], after, j, prev); mv.ev = { cp: after.cp, mate: after.mate, over: after.over }; g.line = after;
  if (g.result) { g.running = false; g.showEnd = true; delete g.line; saveGame(g); }
  sys = []; refresh(); return true;
}
async function watchLoop() {
  const tok = ++watchTok, g = W;
  while (W === g && g.running && !g.result && tok === watchTok) {
    const t0 = performance.now(), ok = await watchStep(g); if (!ok) { await wait(150); continue; }
    while (g.running && tok === watchTok && performance.now() - t0 < DELAY[S.speed]) await wait(60);
  }
}

/* ---------- threat and hint ---------- */
async function doThreat() {
  sys = sys.filter(a => a.k !== 't'); const fen = cur().fen, p = fen.split(' '), c = new Chess(fen);
  if (c.isGameOver()) return drawMarks();
  if (c.inCheck()) { note = { h: 'Check', t: [`${cname(p[1])}'s king is attacked right now. That comes first.`] }; return refresh(true); }
  p[1] = other(p[1]); p[3] = '-'; const f2 = p.join(' ');
  const r = await eng.run({ fen: f2, depth: 11, time: 500 });
  if (cur().fen !== fen || !showThreat || !r.best) return;
  sys = sys.filter(a => a.k !== 't'); sys.push({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), col: '#cf2f2b', k: 't' });
  note = { h: `If ${cname(p[1])} could move now: ${pvSan(f2, [r.best], 1)[0]}`, t: explain(f2, r.best).slice(0, 2) };
  drawMarks(); render();
}
async function doHint() {
  const fen = cur().fen; if (P) P.helped = true;
  const r = await eng.run({ fen, depth: 14, time: 900 }); if (cur().fen !== fen || !r.best) return;
  sys = sys.filter(a => a.k !== 'h'); sys.push({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), col: '#2f74c0', k: 'h' });
  note = { h: `Try ${pvSan(fen, [r.best], 1)[0]}`, t: explain(fen, r.best, null, P && P.moves[P.moves.length - 1]) }; drawMarks(); render();
}

/* ---------- analysis ---------- */
async function openGame(g) {
  eng.cancel(j => j.bg); T = null; A = { g, ply: 0, branch: [], live: null, prog: 0 }; if (W) W.running = false;
  flipped = !!(g.black && g.black.human); note = null; sys = []; showThreat = false; setTab('analyze');
  if (!g.review) await reviewGame(g);
}
async function reviewGame(g) {
  const a = A, lines = []; a.prog = 0; a.busy = true; render();
  for (let i = 0; i <= g.moves.length; i++) {
    const t = terminalLine(new Chess(fenAt(g, i)));
    if (t) lines.push([t]);
    else {
      let r; do { r = await eng.run({ fen: fenAt(g, i), depth: 14, time: 450, multi: 2 }); if (A !== a) return; } while (r.aborted || !r.lines.length);
      lines.push(r.lines.map(l => ({ cp: l.cp, mate: l.mate, pv: l.pv.slice(0, 10) })));
    }
    a.prog = i / g.moves.length; const b = $('prog'); if (b) b.style.width = a.prog * 100 + '%';
  }
  const ucis = ucisOf(g), op = g.start === START ? openingOf(ucis) : { name: '', book: 0 };
  const j = g.moves.map((m, i) => { const r = judge(fenAt(g, i), m, lines[i], lines[i + 1][0], i < op.book, g.moves[i - 1]); return { kind: r.kind, acc: +r.acc.toFixed(1), drop: +r.drop.toFixed(1) }; });
  const firstW = g.start.split(' ')[1] === 'w' ? 0 : 1, acc = [0, 1].map(s => accuracy(j.filter((_, i) => (i + firstW) % 2 === s).map(x => x.acc)));
  g.review = { lines, j, acc, opening: op.name };
  g.moves.forEach((m, i) => { // your mistakes become practice positions
    const human = (g[(i + firstW) % 2 ? 'black' : 'white'] || {}).human;
    if (human && ['mistake', 'blunder'].includes(j[i].kind) && !deck.some(d => d.fen === fenAt(g, i))) deck.unshift({ fen: fenAt(g, i), played: m.uci, san: m.san, best: lines[i][0].pv[0], prev: i ? g.moves[i - 1].uci : null, date: Date.now(), ok: 0, due: 0 });
  });
  deck = deck.slice(0, 200); store.set('deck', deck); a.busy = false;
  if (g.mode) saveGame(g); refresh();
}
function reviewOf(i) { // sentences for the move that led to ply i
  const g = A.g, r = g.review, m = g.moves[i - 1];
  return { k: r.j[i - 1].kind, t: reviewText(fenAt(g, i - 1), m, r.lines[i - 1], r.lines[i][0], r.j[i - 1], g.moves[i - 2]) };
}
async function liveEngine() { // engine lines for whatever is on the board
  if (S.tab !== 'analyze' || !A || T || A.busy) return;
  const a = A, fen = cur().fen, t = terminalLine(new Chess(fen)); a.live = null;
  if (t) { a.live = { fen, lines: [t] }; return drawEval(); }
  eng.cancel(j => j.bg);
  await eng.run({ fen, depth: 20, time: 5000, multi: 3, bg: true, onInfo(l) {
    if (A !== a || cur().fen !== fen || S.tab !== 'analyze') return;
    const now = performance.now(); a.live = { fen, lines: l.slice() }; if (now - (a.t || 0) < 120) return; a.t = now; drawLines(); drawEval();
  } });
  if (A === a && cur().fen === fen) { drawLines(); drawEval(); }
}
function setBestArrow() {
  sys = sys.filter(a => a.k !== 'b'); if (S.tab !== 'analyze' || !A || T || !A.g.review || A.branch.length || !A.ply) return;
  const r = A.g.review, i = A.ply - 1; // show what was best instead of the move just played
  if (['inaccuracy', 'mistake', 'blunder'].includes(r.j[i].kind)) { const u = r.lines[i][0].pv[0]; sys.push({ from: u.slice(0, 2), to: u.slice(2, 4), col: '#3f8f2b', k: 'b' }); }
}

/* ---------- practice your mistakes ---------- */
const dueDeck = () => deck.filter(d => d.ok < 2 && d.due <= Date.now());
function startPractice(d, single) {
  eng.cancel(j => j.bg); T = { ...d, src: d, single, state: 'ask', now: null, lastUci: d.prev, msg: null }; sys = []; note = null; showThreat = false;
  flipped = d.fen.split(' ')[1] === 'b'; lastFen = ''; S.tab = 'analyze'; refresh();
}
async function practiceMove(u) {
  const t = T, c = new Chess(t.fen), m = c.move(toMove(u)); t.now = c.fen(); t.lastUci = m.lan; t.state = 'check'; sound(m.captured ? 'capture' : 'move'); refresh();
  let good = m.lan === t.best, after = terminalLine(c), before;
  if (!good || !after) {
    before = (await eng.run({ fen: t.fen, depth: 14, time: 700 })).lines[0]; if (!after) after = (await eng.run({ fen: t.now, depth: 14, time: 700 })).lines[0];
    if (T !== t || !before || !after) return;
    const s = x => t.fen.split(' ')[1] === 'w' ? winPct(x) : 100 - winPct(x); good = good || s(before) - s(after) < 3;
    if (!good) t.msg = [`${m.san} is not it.`, ...(after.pv[0] ? [`${pvSan(t.now, after.pv, 1)[0]} is the strong reply. ${explain(t.now, after.pv[0], null, m)[0] || ''}`] : [])];
  }
  if (good) { t.msg = [`${m.san} works.`, ...explain(t.fen, m.lan, null, null)]; if (!t.failed) t.src.ok = (t.src.ok || 0) + 1; t.src.due = Date.now() + (t.failed ? 6e5 : 2 * 864e5); store.set('deck', deck); }
  else t.failed = true;
  t.state = good ? 'right' : 'wrong'; refresh();
}

/* ---------- navigation ---------- */
function go(n) {
  const g = shown(); if (!g || T) return; sel = null; note = null; sys = []; premoves = [];
  if (S.tab === 'analyze') { A.branch = []; A.ply = clamp(n, 0, g.moves.length); }
  else { n = clamp(n, 0, g.moves.length); if (S.tab === 'watch' && n < g.moves.length) g.running = false; view = n === g.moves.length ? null : n; }
  refresh();
}
function step(d) { if (S.tab === 'analyze' && A && A.branch.length) { if (d < 0) { A.branch.pop(); sel = null; note = null; sys = []; refresh(); } return; } go(plyNow() + d); }
function setTab(t) {
  if (S.tab !== t) { if (t !== 'watch' && W) W.running = false; if (S.tab === 'analyze') eng.cancel(j => j.bg); note = null; sys = []; view = null; premoves = []; showThreat = false; if (t !== 'analyze') T = null; }
  S.tab = t; saveS(); if (t === 'play' && P) flipped = !P.white.human; else if (t === 'watch') flipped = false;
  topL.innerHTML = ''; select(null); refresh();
}

/* ---------- drawing the page ---------- */
function refresh(keep) {
  document.body.classList.toggle('ev', S.tab === 'watch' && !!W || S.tab === 'analyze' && !!A && !T);
  document.body.classList.toggle('list', S.tab === 'bots' || S.tab === 'analyze' && !A && !T);
  if (!keep) setBestArrow();
  if (sel && !virtualMap()[sel]) sel = null; if (sel) dests = destsOf(sel);
  drawBoard(); renderWho(); render(); drawEval();
  if (S.tab === 'analyze' && !keep) liveEngine();
  if (showThreat && !keep) doThreat();
}
function renderWho() {
  const g = shown(), { fen } = cur(), m = boardMap(fen), diff = material(m), turn = fen.split(' ')[1];
  const full = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  for (const [id, c] of [['who-top', flipped ? 'w' : 'b'], ['who-bot', flipped ? 'b' : 'w']]) {
    const o = other(c), cnt = {}; Object.values(m).forEach(p => { if (p.color === o) cnt[p.type] = (cnt[p.type] || 0) + 1; });
    const cap = g && g.start === START ? ['p', 'n', 'b', 'r', 'q'].map(t => pieceSvg(t, o).repeat(Math.max(0, full[t] - (cnt[t] || 0)))).join('') : '';
    const adv = Math.round((c === 'w' ? diff : -diff) / 100), label = T ? cname(c) : g ? pname(g, c) : c === (flipped ? 'b' : 'w') ? 'You' : `Level ${S.level} bot`;
    const isBot = g && !g.result && !T && S.tab === 'play' && thinking && turn === c;
    const ck = S.tab === 'play' && P && P.clock ? P.clock[c] : null;
    const ct = ck === null ? '' : `<span class="clk${turn === c && !P.result ? ' on' : ''}${ck < 2e4 && turn === c ? ' low' : ''}">${ck < 2e4 ? (ck / 1000).toFixed(1) : Math.floor(ck / 6e4) + ':' + String(Math.floor(ck / 1000) % 60).padStart(2, '0')}</span>`;
    const h = `<span class="dot ${c}"></span><span>${esc(label)}</span><span class="cap">${isBot ? '<span class="think">thinking…</span>' : cap + (adv > 0 ? `<b>+${adv}</b>` : '')}</span>${ct}`;
    if ($(id).dataset.h !== h) { $(id).innerHTML = h; $(id).dataset.h = h; }
  }
}
function drawEval() {
  let l = null; const g = shown();
  if (S.tab === 'watch' && W) { const n = plyNow(); l = n && W.moves[n - 1].ev; }
  else if (S.tab === 'analyze' && A && !T) l = A.live && A.live.fen === cur().fen ? A.live.lines[0] : g.review && !A.branch.length ? g.review.lines[A.ply][0] : null;
  if (!l && S.tab === 'analyze') return; $('eval').className = 'eval' + (flipped ? ' flip' : ''); $('eval').firstChild.style.height = (l ? winPct(l) : 50) + '%';
  $('eval').title = l ? evalText(l) : ''; const e = $('evtxt'); if (e) e.textContent = l ? evalText(l) : '';
}
function endCard() {
  const g = shown(); if (!g || !g.result || !g.showEnd || !['play', 'watch'].includes(S.tab) || view !== null) return '';
  const me = g.white.human ? 'w' : g.black.human ? 'b' : null, w = g.result.win;
  const h = !w ? 'Draw' : me ? (w === me ? 'You won' : 'You lost') : `${cname(w)} wins`;
  return `<div class="end" style="position:absolute;pointer-events:auto"><h2>${h}</h2><p class="soft">By ${esc(g.result.reason).replace(/^time ran.*/, 'time, with no pieces left to checkmate')}</p><button class="go" data-a="analyze-this">Analyze this game</button><button data-a="${me ? 'again' : 'watch-again'}">${me ? 'Play again' : 'Watch another'}</button><button data-a="close-end">See the board</button></div>`;
}
const kbadge = k => `<span class="k" style="background:${KINDS[k][2]}">${KINDS[k][1]}</span>`;
function movesHtml(g, n) {
  if (!g.moves.length) return ''; let h = '', off = g.start.split(' ')[1] === 'b' ? 1 : 0, num = +g.start.split(' ')[5] || 1;
  g.moves.forEach((m, i) => {
    const k = i + off, kind = g.review && S.tab === 'analyze' ? g.review.j[i].kind : null;
    if (k % 2 === 0 || i === 0) h += `<span>${num + (k >> 1)}.</span>`; if (i === 0 && off) h += '<i></i>';
    h += `<button data-ply="${i + 1}" class="${i + 1 === n ? 'on' : ''}">${m.san}${kind && !['good', 'best', 'book'].includes(kind) ? `<em style="color:${KINDS[kind][2]}">${KINDS[kind][1]}</em>` : ''}</button>`;
  });
  return `<div class="moves" id="moves">${h}</div>`;
}
const say = (h, t, k) => `<div class="say"><h3>${k ? kbadge(k) : ''}<span>${esc(h)}</span></h3>${t.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
const seg = (key, list) => `<div class="seg">${list.map(([v, l]) => `<button data-set="${key}" data-v="${v}" aria-pressed="${String(S[key]) === String(v)}">${l}</button>`).join('')}</div>`;
const lvl = (key, label) => `<h3>${label}</h3><div class="lvl"><button data-lv="${key}" data-d="-1" aria-label="Lower level">−</button><div><b>Level ${S[key]}</b><span class="soft small">${TIER(S[key])}. ${levelInfo(S[key])}</span></div><button data-lv="${key}" data-d="1" aria-label="Higher level">+</button></div>`;

function render() {
  const tb = { play: 1, analyze: 1, bots: 1, watch: 1 }; for (const t in tb) $('t-' + t).setAttribute('aria-pressed', S.tab === t);
  $('threat').setAttribute('aria-pressed', showThreat);
  const mv = $('moves'), st = mv ? mv.scrollTop : 0, p = $('panel'), ta = $('pgn'), keep = ta && ta.value;
  p.innerHTML = { play: panelPlay, analyze: panelAnalyze, bots: panelBots, watch: panelWatch }[S.tab]();
  if (keep && $('pgn')) $('pgn').value = keep;
  const m2 = $('moves'), on = m2 && m2.querySelector('.on'); if (m2) { m2.scrollTop = st; if (on) { const y = on.offsetTop - m2.offsetTop; if (y < m2.scrollTop || y > m2.scrollTop + m2.clientHeight - 40) m2.scrollTop = y - m2.clientHeight / 2; } }
  drawGraph(); drawLines(); if (S.tab !== 'analyze' || !A) return; drawEval();
}
function toggles() { return `<div class="tog"><label><input type="checkbox" id="c-coach" data-tog="coach" ${S.coach ? 'checked' : ''}>Explain bot moves</label><label><input type="checkbox" id="c-arrows" data-tog="moveArrows" ${S.moveArrows ? 'checked' : ''}>Move arrows</label><label><input type="checkbox" id="c-sound" data-tog="sound" ${S.sound ? 'checked' : ''}>Sound</label></div>`; }
function panelPlay() {
  if (!P) return `<h2>New game</h2>${lvl('level', 'Bot')}<h3>Your side</h3>${seg('side', [['w', 'White'], ['r', 'Random'], ['b', 'Black']])}<h3>Clock</h3>${seg('clock', [[0, 'None'], [3, '3 + 2'], [5, '5 min'], [10, '10 min']])}<button class="go wide" data-a="start">Start game</button><hr class="sep">${toggles()}`;
  const n = plyNow(), me = P.white.human ? 'w' : 'b', myTurn = fenAt(P, P.moves.length).split(' ')[1] === me;
  let box;
  if (note) box = say(note.h, note.t);
  else if (P.result) box = say(!P.result.win ? 'Draw' : P.result.win === me ? 'You won' : 'You lost', [`By ${P.result.reason}. Analyze the game to see what decided it.`]);
  else if (premoves.length) box = say(`${premoves.length} premove${premoves.length > 1 ? 's' : ''} queued`, ['Each one plays at once when it is your turn. Tap an empty square to cancel.']);
  else {
    const i = [n, n - 1].find(k => k > 0 && other(P.moves[k - 1].fen.split(' ')[1]) !== me);
    if (S.coach && i) { const m = P.moves[i - 1]; box = say(`Why the bot played ${m.san}`, explain(fenAt(P, i - 1), m.uci, null, P.moves[i - 2])); }
    else box = say(myTurn ? 'Your move' : 'The bot is thinking', [P.moves.length ? 'You can queue premoves while the bot thinks.' : 'Touch a piece to see where it can go, then touch a square to move.']);
  }
  const live = !P.result, op = P.start === START ? openingOf(ucisOf(P)).name : '';
  return `<div class="acts"${live ? '' : ' hidden'}>${live ? `<button data-a="hint" ${myTurn ? '' : 'disabled'}>Hint</button><button data-a="undo" ${P.moves.length > (me === 'w' ? 0 : 1) ? '' : 'disabled'}>Take back</button><button data-a="resign" class="${resignArm ? 'warn' : ''}">${resignArm ? 'Sure?' : 'Resign'}</button><button data-a="new">New game</button>` : ''}</div>${live ? '' : `<div class="acts two"><button class="go" data-a="analyze-this" ${P.moves.length < 2 ? 'disabled' : ''}>Analyze game</button><button data-a="new">New game</button></div>`}${box}${op ? `<p class="soft small">${op}</p>` : ''}${movesHtml(P, n)}${toggles()}`;
}
function panelBots() {
  return `<h2>Choose a bot</h2><div class="bots">${LEVELS.slice(1).map((l, i) => `<button data-bot="${i + 1}" aria-pressed="${S.level === i + 1}" aria-label="Level ${i + 1}">${i + 1}<small>${l.est || 'Max'}</small>${S.beaten.includes(i + 1) ? '<span class="w" title="Beaten">✓</span>' : ''}</button>`).join('')}</div>
  <div class="say" style="min-height:0"><h3>Level ${S.level}: ${TIER(S.level)}</h3><p>${levelInfo(S.level)}. ${S.level <= 10 ? 'Looks a few moves ahead and makes human-like mistakes, fewer at each level.' : S.level < 20 ? 'Stockfish, held to this strength.' : 'Stockfish playing its best. Nobody beats this one, so use it to learn.'}</p></div>
  <button class="go wide" data-a="start">Play level ${S.level}</button><p class="soft small" style="margin-top:12px">Ratings are rough guides. A tick means you beat that level without hints or take-backs.${S.beaten.length ? ` You have beaten ${S.beaten.length} of 20.` : ''}</p>`;
}
function panelWatch() {
  if (!W) return `<h2>AI vs AI</h2>${lvl('wl', 'White')}${lvl('bl', 'Black')}<h3>Speed</h3>${seg('speed', [[0, 'Slow'], [1, 'Normal'], [2, 'Fast']])}<button class="go wide" data-a="watch">Start match</button><p class="soft small" style="margin-top:12px">Every move is explained as it is played. Pause at any point to look around.</p>`;
  const n = plyNow(), m = n ? W.moves[n - 1] : null;
  const box = note ? say(note.h, note.t) : m ? say(`${m.fen.split(' ')[1] === 'b' ? 'White' : 'Black'} played ${m.san}`, m.why || [], m.kind) : say('Starting', ['The first move is coming.']);
  const op = openingOf(ucisOf(W)).name;
  return `<div class="acts">${W.result ? '<button class="go" data-a="analyze-this" style="grid-column:span 2">Analyze game</button>' : `<button class="go" data-a="pause">${W.running ? 'Pause' : 'Resume'}</button><button data-a="one" ${W.running ? 'disabled' : ''}>One move</button>`}<button data-a="play-here">Play here</button><button data-a="watch-again">New match</button></div>${box}${seg('speed', [[0, 'Slow'], [1, 'Normal'], [2, 'Fast']])}<p class="soft small">${op ? op + '. ' : ''}<b id="evtxt"></b></p>${movesHtml(W, n)}`;
}
function panelAnalyze() {
  if (T) return panelPractice();
  if (!A) {
    const d = dueDeck().length, day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return `<h2>Analyze</h2>${deck.length ? `<div class="say" style="min-height:0"><h3>Practice your mistakes</h3><p>${d ? `${d} position${d > 1 ? 's' : ''} from your own games, waiting for a better move.` : 'All done for now. Solved positions come back after two days.'}</p>${d ? '<button class="go" data-a="practice">Start practice</button>' : ''}</div>` : ''}
    <h3>Your games</h3>${games.length ? `<div class="games">${games.map((g, i) => `<button data-game="${i}"><span>${esc(pname(g, 'w'))} – ${esc(pname(g, 'b'))}</span><span>${scoreText(g.result)}</span><small>${day(g.date)}, ${Math.ceil(g.moves.length / 2)} moves</small><small>${g.review ? `${g.review.acc[0] ?? '–'}% – ${g.review.acc[1] ?? '–'}%` : 'Not reviewed'}</small></button>`).join('')}</div>` : '<p class="soft">Finished games appear here on their own.</p>'}
    <hr class="sep"><h3><label for="pgn">Paste a game (PGN)</label></h3><textarea id="pgn" placeholder="1. e4 e5 2. Nf3 Nc6" spellcheck="false"></textarea><button data-a="load-pgn">Analyze it</button><p class="small" id="pgn-err" style="color:var(--bad);margin-top:8px"></p>`;
  }
  const g = A.g, r = g.review, i = A.ply;
  if (!r) return `<h2>Reviewing the game</h2><div class="bar"><i id="prog" style="width:${A.prog * 100}%"></i></div><p class="soft">Stockfish is checking every move.</p>${movesHtml(g, i)}`;
  let box, bad = i && !A.branch.length && ['inaccuracy', 'mistake', 'blunder'].includes(r.j[i - 1].kind);
  if (note) box = say(note.h, note.t);
  else if (A.branch.length) { const b = A.branch[A.branch.length - 1], pf = A.branch.length > 1 ? A.branch[A.branch.length - 2].fen : fenAt(g, i); box = say(`Your line: ${A.branch.map(x => x.san).join(' ')}`, explain(pf, b.uci)); }
  else if (!i) box = say(r.opening || 'Start of the game', ['Step through with the arrows, or jump to the next mistake. You can also try your own moves on the board.']);
  else { const x = reviewOf(i); box = say(`${g.moves[i - 1].san}: ${KINDS[x.k][0].toLowerCase()}`, x.t, x.k); }
  const firstW = g.start.split(' ')[1] === 'w' ? 0 : 1, cnt = k => [0, 1].map(s => r.j.filter((x, q) => x.kind === k && (q + firstW) % 2 === s).length);
  return `<div class="acts ${A.branch.length ? 'two' : 'three'}">${A.branch.length ? '<button class="go" data-a="unbranch">Back to game</button>' : `<button class="go" data-a="next-bad">Next mistake</button><button data-a="retry" ${bad ? '' : 'disabled'}>Retry move</button>`}<button data-a="play-here">Play here</button></div>${box}
  <svg class="graph" id="graph" role="img" aria-label="Who was winning, move by move"></svg>
  <table class="sum"><tr><th></th><th>${esc(pname(g, 'w'))}</th><th>${esc(pname(g, 'b'))}</th></tr><tr class="acc"><td>Accuracy</td><td>${r.acc[0] ?? '–'}%</td><td>${r.acc[1] ?? '–'}%</td></tr>${Object.keys(KINDS).map(k => { const [a, b] = cnt(k); return `<tr><td>${kbadge(k)}${KINDS[k][0]}</td><td class="${a ? '' : 'z'}">${a}</td><td class="${b ? '' : 'z'}">${b}</td></tr>`; }).join('')}</table>
  <h3>Engine lines</h3><div class="lines" id="lines"></div>${movesHtml(g, A.branch.length ? -1 : i)}<div class="acts two"><button data-a="copy">Copy PGN</button><button data-a="close-game">All games</button></div>`;
}
function panelPractice() {
  const c = cname(T.fen.split(' ')[1]), last = `<button data-a="end-practice">${T.single ? 'Back to game' : 'Stop'}</button>`;
  const next = T.single ? '' : '<button class="go" data-a="practice">Next</button>';
  if (T.state === 'ask') return `<h2>Find a better move</h2>${say(`${c} to move`, [`You played ${T.san} here. What is stronger?`])}<div class="acts three"><button data-a="p-hint">Hint</button><button data-a="p-show">Show answer</button>${last}</div>`;
  if (T.state === 'check') return `<h2>Find a better move</h2>${say('Checking', ['Stockfish is looking at your move.'])}`;
  return `<h2>${T.state === 'right' ? 'Good move' : T.state === 'shown' ? 'The answer' : 'Not quite'}</h2>${say(T.msg[0], T.msg.slice(1), T.state === 'wrong' ? 'mistake' : 'best')}<div class="acts three">${T.state === 'right' ? next : '<button class="go" data-a="p-again">Try again</button>'}${T.state === 'wrong' ? '<button data-a="p-show">Show answer</button>' : T.state === 'shown' ? next.replace('go', '') : ''}${last}</div>`;
}
function drawLines() {
  const e = $('lines'); if (!e || !A) return; const l = A.live && A.live.fen === cur().fen ? A.live.lines : [];
  e.innerHTML = l.length && !l[0].over ? l.map((x, i) => `<button data-line="${esc(x.pv[0])}"><b>${evalText(x)}</b><span>${esc(pvSan(cur().fen, x.pv, 8).join(' '))}</span></button>`).join('') + `<p class="soft small" style="margin:2px 6px">Depth ${l[0].depth}</p>` : `<p class="soft small" style="padding:8px 6px">${l.length ? 'The game is over here.' : 'Thinking'}</p>`;
}
function drawGraph() {
  const s = $('graph'); if (!s || !A || !A.g.review) return; const w = s.clientWidth || 300, h = 84, L = A.g.review.lines, n = L.length - 1, X = i => n ? i / n * w : 0, Y = i => h - winPct(L[i][0]) / 100 * h;
  s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  s.innerHTML = `<path d="M0,${h}${L.map((_, i) => `L${X(i).toFixed(1)},${Y(i).toFixed(1)}`).join('')}L${w},${h}Z" fill="#fdfdfc"/><path d="M0,${h / 2}H${w}" stroke="#999" stroke-width="1" stroke-dasharray="3 4"/>${A.g.review.j.map((j, i) => ['mistake', 'blunder', 'brilliant', 'great'].includes(j.kind) ? `<circle cx="${X(i + 1)}" cy="${clamp(Y(i + 1), 5, h - 5)}" r="4.500" fill="${KINDS[j.kind][2]}" stroke="#fff" stroke-width="1.200"/>` : '').join('')}<path d="M${X(A.ply)},0V${h}" stroke="#4f8a2f" stroke-width="2"/>`;
}
addEventListener('resize', drawGraph);

function pgnOf(g) {
  const c = chessOf(g); const r = !g.result ? '*' : g.result.win === 'w' ? '1-0' : g.result.win === 'b' ? '0-1' : '1/2-1/2';
  c.setHeader('White', pname(g, 'w')); c.setHeader('Black', pname(g, 'b')); c.setHeader('Result', r); c.setHeader('Date', new Date(g.date).toLocaleDateString('en-CA').replace(/-/g, '.')); return c.pgn();
}
function loadPgn(txt) {
  const c = new Chess(); c.loadPgn(txt.trim()); const h = c.getHeaders(), hist = c.history({ verbose: true }); if (!hist.length) throw new Error('empty');
  const nm = k => h[k] && !/^\?/.test(h[k]) ? h[k] : k;
  return newGame({ mode: 'pgn', start: hist[0].before, moves: hist.map(mvRec), white: { name: nm('White') }, black: { name: nm('Black') }, result: h.Result === '1-0' ? { win: 'w' } : h.Result === '0-1' ? { win: 'b' } : /1\/2/.test(h.Result || '') ? { win: null } : null });
}

/* ---------- buttons ---------- */
const act = {
  start() { startPlay(); }, again() { startPlay(); },
  new() { if (P && !P.result && P.moves.length > 1 && !confirmNew) { confirmNew = true; note = { h: 'Leave this game?', t: ['It is not finished. Press New game again to leave it.'] }; return render(); } confirmNew = false; eng.cancel(); P = null; store.set('play', null); thinking = false; note = null; sys = []; premoves = []; refresh(); },
  resign() {
    if (!resignArm) { resignArm = setTimeout(() => { resignArm = 0; render(); }, 3000); return render(); }
    clearTimeout(resignArm); resignArm = 0; eng.cancel(j => !j.bg); thinking = false; P.result = { win: P.white.human ? 'b' : 'w', reason: 'resignation' }; finishPlay(); store.set('play', P); sound('end'); refresh();
  },
  undo() { const me = P.white.human ? 'w' : 'b'; eng.cancel(j => !j.bg); thinking = false; P.helped = true; P.moves.pop(); if (fenAt(P, P.moves.length).split(' ')[1] !== me) P.moves.pop(); premoves = []; note = null; sys = []; view = null; store.set('play', P); refresh(); botTurn(); },
  hint() { doHint(); },
  'close-end'() { shown().showEnd = false; refresh(true); },
  'analyze-this'() { const g = shown(); g.showEnd = false; if (S.tab === 'play') store.set('play', g); openGame(g); },
  watch() { startWatch(); }, 'watch-again'() { eng.cancel(); W = null; view = null; note = null; sys = []; refresh(); },
  pause() { W.running = !W.running; if (W.running) { view = null; refresh(); watchLoop(); } else render(); },
  async one() { view = null; note = null; await watchStep(W); },
  'play-here'() { const f = cur().fen; if (new Chess(f).isGameOver()) { note = { h: 'This position is finished', t: ['Step back a move or two and try again.'] }; return render(); } startPlay({ start: f, side: f.split(' ')[1] }); },
  'next-bad'() { const g = A.g, me = g.white.human ? 0 : g.black.human ? 1 : null, off = g.start.split(' ')[1] === 'w' ? 0 : 1; const ok = i => ['mistake', 'blunder', 'inaccuracy'].includes(g.review.j[i].kind) && (me === null || (i + off) % 2 === me); let k = -1; for (let i = A.ply; i < g.moves.length; i++) if (ok(i)) { k = i; break; } if (k < 0) for (let i = 0; i < A.ply; i++) if (ok(i)) { k = i; break; } if (k < 0) { note = { h: 'No mistakes to show', t: ['This side played a clean game.'] }; return render(); } go(k + 1); },
  retry() { const g = A.g, i = A.ply - 1, f = fenAt(g, i), d = deck.find(x => x.fen === f) || { fen: f, played: g.moves[i].uci, san: g.moves[i].san, best: g.review.lines[i][0].pv[0], prev: i ? g.moves[i - 1].uci : null }; startPractice(d, true); },
  unbranch() { A.branch = []; note = null; sys = []; refresh(); },
  copy(b) { const t = pgnOf(A.g); const done = m => { b.textContent = m; setTimeout(() => { b.textContent = 'Copy PGN'; }, 1500); }; try { navigator.clipboard.writeText(t).then(() => done('Copied'), () => done('Copy blocked')); } catch (e) { done('Copy blocked'); } },
  'close-game'() { eng.cancel(j => j.bg); A = null; note = null; sys = []; flipped = false; refresh(); },
  practice() { const d = dueDeck().find(x => !T || x !== T.src) || dueDeck()[0]; if (d) startPractice(d); else act['end-practice'](); },
  'end-practice'() { const s = T && T.single; T = null; note = null; sys = []; lastFen = ''; if (!s) A = null; else flipped = !!A.g.black.human; refresh(); },
  'p-hint'() { sys = []; ann = [{ from: T.best.slice(0, 2), to: null, c: 3 }]; T.failed = true; drawMarks(); },
  'p-show'() { T.now = null; T.lastUci = T.prev; T.state = 'shown'; T.failed = true; T.msg = [pvSan(T.fen, [T.best], 1)[0], ...explain(T.fen, T.best)]; sys = [{ from: T.best.slice(0, 2), to: T.best.slice(2, 4), col: '#3f8f2b', k: 'p' }]; refresh(); },
  'p-again'() { T.now = null; T.lastUci = T.prev; T.state = 'ask'; T.failed = true; sys = []; refresh(); },
  'load-pgn'() { let g; try { g = loadPgn($('pgn').value); } catch (e) { $('pgn-err').textContent = 'That could not be read. Paste moves like 1. e4 e5 2. Nf3 Nc6.'; return; } openGame(g); },
};
let confirmNew = false;
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target.closest('#graph')) { const r = $('graph').getBoundingClientRect(); return go(Math.round((e.clientX - r.left) / r.width * A.g.moves.length)); }
  if (!b) return; const d = b.dataset;
  if (d.a !== 'new') confirmNew = false;
  if (d.a) act[d.a](b);
  else if (d.ply) go(+d.ply);
  else if (d.set) { S[d.set] = /^\d+$/.test(d.v) ? +d.v : d.v; saveS(); if (d.set === 'side') flipped = d.v === 'b'; refresh(true); }
  else if (d.lv) { S[d.lv] = clamp(S[d.lv] + +d.d, 1, 20); saveS(); renderWho(); render(); }
  else if (d.bot) { S.level = +d.bot; saveS(); renderWho(); render(); }
  else if (d.game) openGame(games[+d.game]);
  else if (d.line) userMove(d.line);
});
document.addEventListener('change', e => { const k = e.target.dataset.tog; if (k) { S[k] = e.target.checked; saveS(); drawMarks(); render(); } });
$('t-play').onclick = () => setTab('play'); $('t-bots').onclick = () => setTab('bots'); $('t-watch').onclick = () => setTab('watch');
$('t-analyze').onclick = () => { if (S.tab === 'analyze') { A = T = null; eng.cancel(j => j.bg); return refresh(); } setTab('analyze'); };
$('nav-first').onclick = () => go(0); $('nav-prev').onclick = () => step(-1); $('nav-next').onclick = () => step(1); $('nav-last').onclick = () => go(1e9);
$('flip').onclick = () => { flipped = !flipped; $('eval').className = 'eval' + (flipped ? ' flip' : ''); drawBoard(true); renderWho(); };
$('threat').onclick = () => { showThreat = !showThreat; if (S.tab === 'play' && P && showThreat) P.helped = true; sys = sys.filter(a => a.k !== 't'); note = null; drawMarks(); render(); if (showThreat) doThreat(); };
document.addEventListener('keydown', e => {
  if (/TEXTAREA|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
  const k = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: () => go(0), ArrowDown: () => go(1e9), f: () => $('flip').click(), x: () => $('threat').click(), Escape: () => { premoves = []; select(null); drawBoard(); render(); } }[e.key];
  if (k) { e.preventDefault(); k(); }
});

/* ---------- start ---------- */
if (S.tab === 'watch' || S.tab === 'analyze') S.tab = 'play';
if (P) flipped = !P.white.human;
lastTick = performance.now(); refresh(); botTurnIfNeeded();
function botTurnIfNeeded() { if (P && !P.result) botTurn(); }
