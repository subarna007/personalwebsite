/* Chess book: pick a game you played, read it back as a short lesson. */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('chessbook.' + k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('chessbook.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
/* pieces: original flat drawings */
const SHAPES = {
  p: '<path d="M22.5 8.2a5.9 5.9 0 0 1 3.7 10.5c1.500.3 2.600 1.100 2.600 2.100 0 .9-1 1.600-2.500 2 .6 5 3 8 6 10.700 1.300 1.200 1.900 2.700 1.900 4.700H10.800c0-2 .6-3.500 1.900-4.700 3-2.700 5.400-5.700 6-10.700-1.500-.4-2.500-1.100-2.500-2 0-1 1.100-1.800 2.600-2.100A5.900 5.900 0 0 1 22.500 8.200Z"/>',
  r: '<path d="M11.500 8.500h5v3.200h3.500V8.500h5v3.200h3.500V8.500h5v8.200l-3.200 2.900.9 11.400 3.300 2.600v4.600H10.500v-4.600l3.300-2.600.9-11.400-3.200-2.900Z"/><path class="l" d="M14.900 19.700h15.200M13.900 31h17.200"/>',
  n: '<path d="M12.200 38.200c-.3-8.200 8-10.200 8.400-17.200-2.300.4-3.600 1.700-5 3.100-1.300 1.300-2.700 1.700-4.200 1.100-2-.8-3-3.200-2-5.200 1.900-3.600 3.500-7.600 7.200-9.900l-.4-5.200 5 3.300c9 .3 14.400 7 14.300 17 0 5-1.400 8.500-1.300 13Z"/><circle class="e" cx="17.300" cy="15" r="1.450"/><path class="l" d="M24.500 11.800c4.600 2 6.900 6.300 6.900 12"/>',
  b: '<path d="M22.500 5.400a2.900 2.900 0 0 1 2 5c4.300 2.900 7.300 7.100 7.300 11.600 0 2.900-1.300 5.300-3.500 6.900l1.300 3.500c2.700.5 4.900 1.500 4.900 5.800h-24c0-4.300 2.200-5.300 4.900-5.800l1.300-3.500a8.200 8.200 0 0 1-3.500-6.900c0-4.500 3-8.700 7.300-11.600a2.900 2.900 0 0 1 2-5Z"/><path class="l" d="M25.600 14.500l-4 6.300M16.800 28.900h11.400M15.500 32.500h14"/>',
  q: '<path d="M22.500 5.600a2.700 2.700 0 0 1 1.600 4.900l3.100 9.600 5-7.300a2.600 2.600 0 1 1 2.300.8l-2.800 15.800 1.200 3.200c1.200.8 1.800 2.200 1.800 5.600H10.300c0-3.400.6-4.800 1.800-5.600l1.200-3.200-2.800-15.800a2.600 2.600 0 1 1 2.300-.8l5 7.300 3.100-9.600a2.700 2.700 0 0 1 1.600-4.900Z"/><path class="l" d="M13.500 29.400c6-1.500 12-1.500 18 0M12.300 33c6.800-1.400 13.600-1.400 20.400 0"/>',
  k: '<path d="M20.900 3.800h3.200v2.700h2.700v3.100h-2.700v2.900c1.500.5 2.600 1.700 3 3.200 5.500-2.700 10.700.2 10.700 5.100 0 4-3.200 6.300-5.700 9l1 3.200c1.200.8 1.600 2.100 1.600 5.200H10.300c0-3.100.4-4.400 1.600-5.200l1-3.200c-2.500-2.700-5.700-5-5.700-9 0-4.900 5.200-7.800 10.700-5.100.4-1.500 1.500-2.700 3-3.200V9.600h-2.700V6.500h2.700Z"/><path class="l" d="M22.500 27.400c0-4.700-1.600-8.200-4.600-11.700M22.500 27.400c0-4.700 1.600-8.200 4.600-11.700M13 29.800c6.300-1.900 12.700-1.900 19 0M12 33.200c7-1.500 14-1.500 21 0"/>'
};
const piece = (t, c) => { const w = c === 'w'; return `<g fill="${w ? '#fff' : '#1d1b1a'}" stroke="#1d1b1a" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${SHAPES[t].replace(/class="l"/g, `fill="none" stroke="${w ? '#1d1b1a' : '#fff'}" stroke-width="1.2"`).replace(/class="e"/g, `stroke="none" fill="${w ? '#1d1b1a' : '#fff'}"`)}</g>`; };

/* ---------- state ---------- */
let user = store.get('user', ''), books = store.get('games', []);       // finished reviews, newest first
let found = null, months = [], busy = '', err = '', pasteErr = '';       // chess.com list
let G = null, page = 0, tab = 'lesson', ply = 0;                         // open game
let line = null, tryIt = null, sel = null, timer = 0, engineErr = '';
const eng = new Engine();
eng.onfail = () => { engineErr = 'The chess engine could not start in this browser. Update it, or open this page in Chrome or Safari.'; render(); };
const mover = i => G.fens[i].split(' ')[1];
const BAD = ['inaccuracy', 'mistake', 'blunder'];
const LABEL = { brilliant: 'Brilliant move', great: 'Great move', best: 'Best move', good: 'Good move', book: 'Known opening move', inaccuracy: 'Small mistake', mistake: 'Mistake', blunder: 'Big mistake' };
const moveNo = i => Math.floor((i + (G.fens[0].split(' ')[1] === 'b' ? 1 : 0)) / 2) + (+G.fens[0].split(' ')[5] || 1);

/* ---------- games from chess.com (public data, no password) ---------- */
async function getJson(u) {
  let r; try { r = await fetch(u); } catch (e) { throw new Error('Could not reach chess.com. Check your internet and try again.'); }
  if (r.status === 404) throw new Error('chess.com has no player with that username. Check the spelling.');
  if (r.status === 429) throw new Error('chess.com is busy. Wait a minute and try again.');
  if (!r.ok) throw new Error(`chess.com did not send the games (error ${r.status}). Try again later, or paste a game below.`);
  return r.json();
}
async function findGames(name) {
  name = name.trim().replace(/\/+$/, '').split('/').pop().replace(/^@/, '');
  if (!name) { err = 'Type your chess.com username first.'; return render(); }
  user = name; store.set('user', name); found = []; months = []; err = ''; busy = 'Finding your games'; render();
  try {
    months = (await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`)).archives || [];
    if (!months.length) err = 'This player has no finished games yet.';
    await older(10);
  } catch (e) { err = e.message; }
  busy = ''; render();
}
async function older(want = 20) {
  const goal = found.length + want;
  while (months.length && found.length < goal) {
    const d = await getJson(months.pop()), me = user.toLowerCase();
    found.push(...(d.games || []).filter(g => g.rules === 'chess' && g.pgn && /\b1\. ?\S/.test(g.pgn.split('\n\n').pop())).reverse().map(g => {
      const c = g.white.username.toLowerCase() === me ? 'w' : 'b', a = c === 'w' ? g.white : g.black, b = c === 'w' ? g.black : g.white;
      return { id: g.url, pgn: g.pgn, me: c, date: g.end_time * 1000, opp: b.username, oppRating: b.rating, speed: g.time_class, res: a.result === 'win' ? 'Won' : b.result === 'win' ? 'Lost' : 'Draw', how: a.result === 'win' ? b.result : a.result };
    }));
  }
}
const HOW = { checkmated: 'by checkmate', resigned: 'by resignation', timeout: 'on time', abandoned: 'because a player left', agreed: 'by agreement', repetition: 'by repetition', stalemate: 'by stalemate', insufficient: 'with too few pieces left', '50move': 'by the 50-move rule', timevsinsufficient: 'on time, with too few pieces left' };

/* ---------- opening and reading a game ---------- */
function fromPgn(pgn, info) {
  const c = new Chess(); c.loadPgn(pgn.trim()); const h = c.getHeaders(), hist = c.history({ verbose: true });
  if (!hist.length) throw new Error('empty');
  const nm = k => h[k] && !/^\?/.test(h[k]) ? h[k] : k, r = h.Result;
  const me = info.me, won = r === '1-0' ? 'w' : r === '0-1' ? 'b' : null;
  return { id: Date.now() + '', date: Date.now(), res: won ? (won === me ? 'Won' : 'Lost') : /1\/2/.test(r || '') ? 'Draw' : '', how: '', ...info, pgn: undefined, white: nm('White'), black: nm('Black'), start: hist[0].before, ucis: hist.map(m => m.lan) };
}
function hydrate(g) {
  const c = new Chess(g.start); g.fens = [g.start]; g.mv = g.ucis.map(u => { const m = c.move(toMove(u)); g.fens.push(m.after); return { san: m.san, uci: m.lan, captured: m.captured, to: m.to }; }); return g;
}
function openGame(g) {
  clearLine(); G = hydrate({ ...g }); page = 0; ply = 0; tab = 'lesson'; tryIt = null; scrollTo(0, 0);
  if (G.review) { G.pages = makePages(); render(); } else read(G);
}
async function read(g) {
  eng.cancel(); g.prog = 0; render(); const lines = [], n = g.ucis.length;
  for (let i = 0; i <= n; i++) {
    const t = terminalLine(new Chess(g.fens[i]));
    if (t) lines.push([t]);
    else {
      const r = await eng.run({ fen: g.fens[i], depth: 15, time: 450, multi: 2 }); if (G !== g) return;
      if (!r.lines.length) { i--; await new Promise(s => setTimeout(s, 50)); if (G !== g) return; continue; }
      lines.push(r.lines.map(l => ({ cp: l.cp, mate: l.mate, pv: l.pv.slice(0, 10) })));
    }
    g.prog = i; if (i < n) { ply = i; const b = $('bar'); if (b) { b.style.width = i / n * 100 + '%'; $('at').textContent = `Move ${moveNo(i)} of ${moveNo(n - 1)}`; drawBoard(); } }
  }
  const op = g.start === START ? openingOf(g.ucis) : { name: '', book: 0 };
  const j = g.mv.map((m, i) => { const r = judge(g.fens[i], m, lines[i], lines[i + 1][0], i < op.book, g.mv[i - 1]); return { kind: r.kind, drop: +r.drop.toFixed(1), acc: +r.acc.toFixed(1) }; });
  const mine = j.filter((_, i) => mover(i) === g.me), theirs = j.filter((_, i) => mover(i) !== g.me);
  g.review = { lines, j, acc: [accuracy(mine.map(x => x.acc)), accuracy(theirs.map(x => x.acc))], opening: op.name, book: op.book };
  g.pages = makePages(); g.review.themes = g.pages.filter(p => p.t === 'bad').map(p => p.l.theme);
  const { fens, mv, pages, prog, ...keep } = g; books = [keep, ...books.filter(x => x.id !== g.id)].slice(0, 60);
  while (!store.set('games', books) && books.length > 1) books.pop();
  page = 0; ply = 0; render();
}
function makePages() {
  const { j, lines } = G.review, my = j.map((x, i) => ({ ...x, i })).filter(x => mover(x.i) === G.me);
  let bad = my.filter(x => ['mistake', 'blunder'].includes(x.kind)); if (bad.length < 3) bad = my.filter(x => BAD.includes(x.kind));
  bad = bad.sort((a, b) => b.drop - a.drop).slice(0, 8);
  const good = my.filter(x => ['brilliant', 'great'].includes(x.kind)).sort((a, b) => (b.kind === 'brilliant') - (a.kind === 'brilliant')).slice(0, 2);
  const mid = [...bad.map(x => ({ t: 'bad', i: x.i, l: lesson(G.fens[x.i], G.mv[x.i], lines[x.i], lines[x.i + 1][0], G.mv[x.i - 1], moveNo(x.i)) })), ...good.map(x => ({ t: 'good', i: x.i }))].sort((a, b) => a.i - b.i);
  return [{ t: 'cover' }, ...(G.start === START ? [{ t: 'opening' }] : []), ...mid, { t: 'end' }];
}
const chance = l => Math.round(G.me === 'w' ? winPct(l) : 100 - winPct(l));
const P = () => G && G.pages && tab === 'lesson' ? G.pages[page] : null;

/* ---------- board ---------- */
function scene() { // {fen, arrows, last}
  if (!G) return null; const A = (u, c) => ({ u, c }), p = P();
  if (line) return { fen: line.fens[line.i], last: line.i ? line.pv[line.i - 1] : null, arrows: [] };
  if (tryIt) return { fen: tryIt.now || G.fens[tryIt.i], last: tryIt.now ? tryIt.uci : null, arrows: tryIt.show ? [A(tryIt.show, 'green')] : [] };
  if (p && p.t === 'bad') return { fen: G.fens[p.i], arrows: [A(G.mv[p.i].uci, 'red'), A(p.l.best, 'green')] };
  if (p && p.t === 'good') return { fen: G.fens[p.i], arrows: [A(G.mv[p.i].uci, 'green')] };
  if (p && p.t === 'opening') { const n = G.review.book; return { fen: G.fens[n], last: n ? G.ucis[n - 1] : null, arrows: [] }; }
  if (p) return { fen: G.fens[G.ucis.length], last: G.ucis[G.ucis.length - 1], arrows: [] };
  const r = G.review, i = ply - 1;
  if (r && i >= 0 && BAD.includes(r.j[i].kind)) return { fen: G.fens[i], arrows: [A(G.ucis[i], 'red'), A(r.lines[i][0].pv[0], 'green')] };
  return { fen: G.fens[ply], last: ply ? G.ucis[i] : null, arrows: [] };
}
const xy = s => { const f = FILES.indexOf(s[0]), r = +s[1] - 1; return G.me === 'b' ? [7 - f, r] : [f, 7 - r]; };
let els = {};
function buildBoard() {
  els = {}; let d = ''; const hatch = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) hatch.push(`M${x} ${y}h1v1h-1z`);
  for (let i = 0; i < 8; i++) { const r = G.me === 'b' ? i + 1 : 8 - i, f = FILES[G.me === 'b' ? 7 - i : i]; d += `<text x=".05" y="${i + .22}">${r}</text><text x="${i + .95}" y="7.94" text-anchor="end">${f}</text>`; }
  $('board').innerHTML = `<svg viewBox="0 0 8 8" role="img" aria-label="Chess board"><defs><pattern id="h" width=".125" height=".125" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".125" height=".125" fill="#efedea"/><rect width=".04" height=".125" fill="#8f8a84"/></pattern></defs><path d="${hatch.join('')}" fill="url(#h)"/><g id="hl"></g><g font-size=".2" font-family="Head,Georgia,serif" font-weight="600" fill="#1d1b1a" stroke="#fff" stroke-width=".06" paint-order="stroke">${d}</g><g id="pcs"></g><g id="top" pointer-events="none"></g></svg>`;
}
function drawBoard() {
  const s = scene(), bd = $('board'); if (!s || !bd) return; if (!$('pcs')) buildBoard();
  const m = boardMap(s.fen), next = {}, spare = [];
  for (const q in els) { if (m[q] && els[q].k === m[q].type + m[q].color) next[q] = els[q]; else spare.push([q, els[q]]); }
  for (const q in m) if (!next[q]) {
    const k = m[q].type + m[q].color; let i = spare.findIndex(([a, e]) => e.k === k && s.last && s.last.slice(0, 2) === a && s.last.slice(2, 4) === q); if (i < 0) i = spare.findIndex(([, e]) => e.k === k);
    if (i >= 0) next[q] = spare.splice(i, 1)[0][1];
    else { const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.setAttribute('class', 'pc'); el.innerHTML = `<g transform="scale(.02632) translate(-3.5 -2.5)">${piece(m[q].type, m[q].color)}</g>`; $('pcs').append(el); next[q] = { el, k }; }
  }
  spare.forEach(([, e]) => e.el.remove()); els = next;
  for (const q in els) { const [x, y] = xy(q); els[q].el.style.transform = `translate(${x}px,${y}px)`; }
  const box = (q, c) => { const [x, y] = xy(q); return `<rect x="${x + .03}" y="${y + .03}" width=".94" height=".94" fill="${c}"/>`; };
  const g = new Chess(s.fen), dots = sel ? g.moves({ square: sel, verbose: true }).map(v => v.to) : [];
  $('hl').innerHTML = (s.last ? box(s.last.slice(0, 2), '#f3d98a') + box(s.last.slice(2, 4), '#f3d98a') : '') + (sel ? box(sel, '#f3d98a') : '') + (tryIt && tryIt.hint ? box(tryIt.hint, '#a9d7b8') : '');
  $('top').innerHTML = s.arrows.map(arrow).join('') + [...new Set(dots)].map(q => { const [x, y] = xy(q); return `<circle cx="${x + .5}" cy="${y + .5}" r=".15" fill="#1f7a43" stroke="#fff" stroke-width=".05"/>`; }).join('');
}
function arrow({ u, c }) {
  const [a, b] = xy(u.slice(0, 2)), [x, y] = xy(u.slice(2, 4)), L = Math.hypot(x - a, y - b), ux = (x - a) / L, uy = (y - b) / L, col = c === 'red' ? '#c22a21' : '#1f7a43';
  const x2 = x + .5 - ux * .08, y2 = y + .5 - uy * .08, bx = x2 - ux * .36, by = y2 - uy * .36, d = `M${a + .5 + ux * .32} ${b + .5 + uy * .32}L${bx} ${by}`, h = `M${x2} ${y2}L${bx - uy * .22} ${by + ux * .22}L${bx + uy * .22} ${by - ux * .22}Z`;
  return `<g stroke-linejoin="round"><path d="${d}" stroke="#fff" stroke-width=".22" fill="none"/><path d="${h}" fill="#fff" stroke="#fff" stroke-width=".09"/><path d="${d}" stroke="${col}" stroke-width=".13" fill="none"${c === 'red' ? ' stroke-dasharray=".2 .09"' : ''}/><path d="${h}" fill="${col}"/></g>`;
}
function tap(e) {
  if (!tryIt || tryIt.now || tryIt.show) return; const r = $('board').getBoundingClientRect();
  let x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); x = clamp(x, 0, 7); y = clamp(y, 0, 7);
  const q = G.me === 'b' ? sq(7 - x, y) : sq(x, 7 - y), m = boardMap(G.fens[tryIt.i]);
  if (sel && sel !== q) { const mv = new Chess(G.fens[tryIt.i]).moves({ square: sel, verbose: true }).filter(v => v.to === q), k = mv.find(v => v.promotion === 'q') || mv[0]; if (k) { sel = null; return answer(k); } }
  sel = m[q] && m[q].color === G.me && sel !== q ? q : null; drawBoard();
}
async function answer(m) {
  const t = tryIt, L = G.review.lines[t.i]; t.now = m.after; t.uci = m.lan; t.hint = null; t.msg = 'Checking your move.'; render();
  let good = m.lan === L[0].pv[0], after = terminalLine(new Chess(m.after));
  if (!good && !after) { const r = await eng.run({ fen: m.after, depth: 15, time: 700 }); if (tryIt !== t) return; after = r.lines[0]; if (!after) { t.now = null; t.msg = 'That could not be checked. Try again.'; return render(); } }
  good = good || chance(L[0]) - chance(after) < 4;
  t.ok = good; const why = explain(G.fens[t.i], m.lan).slice(0, 2).join(' ');
  t.msg = good ? `Yes, ${m.san} is a good move. ${why}` : `${m.san} is not the best. ${after.pv[0] ? `Your opponent answers ${pvSan(m.after, after.pv, 1)[0]} (${words(m.after, after.pv[0])}).` : ''}`; render();
}

/* ---------- playing out a line on the board ---------- */
function clearLine() { clearTimeout(timer); line = null; }
function playLine(from, pv, kind) {
  clearLine(); tryIt = null; const c = new Chess(from), fens = [from], sans = [], ok = [];
  for (const u of pv.slice(0, 7)) { try { const m = c.move(toMove(u)); fens.push(m.after); sans.push(m.san); ok.push(u); } catch (e) { break; } }
  line = { fens, sans, pv: ok, i: 0, kind }; render(); const go = () => { if (!line || line.i >= line.sans.length) return render(); line.i++; render(); timer = setTimeout(go, 1300); }; timer = setTimeout(go, 500);
  if ($('board').getBoundingClientRect().top < 0) $('board').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- pages ---------- */
function render() {
  const keep = ['u', 'pgn'].map(i => $(i) && [i, $(i).value]).filter(Boolean), open = $('paste') && $('paste').open, mv = $('moves') && $('moves').scrollTop;
  if (!G) { $('app').innerHTML = home(); keep.forEach(([i, v]) => { if ($(i)) $(i).value = v; }); if (open) $('paste').open = true; return; }
  if (!$('board') || $('board').dataset.id !== G.id) { els = {}; $('app').innerHTML = `<div class="game"><div class="top"><button class="link" data-a="home">All my games</button><button class="link" data-a="tab" id="tabb"></button></div><section class="stage"><div class="who" id="w1"></div><div class="board" id="board" data-id="${esc(G.id)}"></div><div class="who" id="w2"></div><div class="turn" id="turn"></div></section><section class="page" id="page"></section></div>`; $('board').onclick = tap; }
  const nm = c => `<i class="${c}"></i>${esc(c === 'w' ? G.white : G.black)}${c === G.me ? ' (you)' : ''}`;
  $('w1').innerHTML = nm(other(G.me)); $('w2').innerHTML = nm(G.me);
  const r = G.review; $('tabb').hidden = !r; $('tabb').textContent = tab === 'lesson' ? 'See every move' : 'Back to the lesson';
  const n = tab === 'lesson' ? (r ? G.pages.length - 1 : 0) : G.ucis.length, at = tab === 'lesson' ? page : ply;
  $('turn').innerHTML = r ? `<button data-a="prev" ${at ? '' : 'disabled'}>Back</button><span>${tab === 'lesson' ? `Page ${page + 1} of ${n + 1}` : ply ? `Move ${moveNo(ply - 1)}` : 'Start'}</span><button class="main" data-a="next" ${at < n ? '' : 'disabled'}>Next</button>` : '';
  $('page').innerHTML = engineErr ? `<h2>The engine did not start</h2><p>${engineErr}</p>` : !r ? `<h2>Reading your game</h2><div class="bar"><i id="bar" style="width:0"></i></div><p id="at" class="soft">Starting</p><p>Every move is being checked against the best one. Keep this page open.</p>` : tab === 'moves' ? movesPage() : ({ cover, opening, bad: badPage, good: goodPage, end: endPage })[G.pages[page].t](G.pages[page]);
  drawBoard(); const M = $('moves'), on = M && M.querySelector('.on'); if (M) { M.scrollTop = mv || 0; if (on && (on.offsetTop < M.scrollTop || on.offsetTop > M.scrollTop + M.clientHeight - 44)) M.scrollTop = on.offsetTop - 120; }
}
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const row = (g, a, sub) => `<li><button data-a="${a}" data-id="${esc(g.id)}"><b class="${g.res === 'Won' ? 'good' : g.res === 'Lost' ? 'bad' : ''}">${g.res || 'Game'}</b><span>against ${esc(g.opp || (g.me === 'w' ? g.black : g.white))}${g.oppRating ? ` (${g.oppRating})` : ''}</span><span class="soft small">${g.me === 'w' ? 'White' : 'Black'}</span><span class="sub">${sub}</span></button></li>`;
function home() {
  const t = {}; books.forEach(b => (b.review.themes || []).forEach(x => { t[x] = (t[x] || 0) + 1; })); const top = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 3), done = new Set(books.map(b => b.id));
  return `<div class="home"><h1>Learn from your own games</h1><p>Choose a game you played on chess.com. You get a short lesson: where you went wrong, what was best, and why.</p>${engineErr ? `<p class="err">${engineErr}</p>` : ''}
  <form id="f"><label for="u">Your chess.com username</label><div class="find"><input id="u" value="${esc(user)}" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="username"><button class="main" ${busy ? 'disabled' : ''}>Find my games</button></div></form>
  ${busy ? `<p class="soft">${busy}</p>` : ''}${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
  ${found && found.length ? `<h3>Choose a game</h3><ul class="list">${found.map(g => row(g, 'pick', `${day(g.date)}, ${g.speed}${done.has(g.id) ? ', lesson ready' : ''}`)).join('')}</ul>${months.length ? `<button data-a="older" ${busy ? 'disabled' : ''}>Show older games</button>` : ''}` : ''}
  ${top.length ? `<h2 style="margin-top:36px">What to work on</h2><p class="soft">Counted from the ${books.length === 1 ? 'game' : books.length + ' games'} you have read so far.</p><ul class="work">${top.map(([k, n]) => `<li><span class="num">${n}×</span><div><b>${THEMES[k][0]}</b><p>${THEMES[k][1]}</p></div></li>`).join('')}</ul>` : ''}
  ${books.length ? `<h2 style="margin-top:36px">Lessons you have read</h2><ul class="list">${books.map(g => row(g, 'book', `${day(g.date)}, ${g.review.opening || 'no named opening'}, accuracy ${g.review.acc[0]}%`)).join('')}</ul>` : ''}
  <details id="paste"><summary>Paste a game instead</summary><form id="pf"><label for="pgn">Game moves (PGN)</label><textarea id="pgn" spellcheck="false" placeholder="1. e4 e5 2. Nf3 Nc6"></textarea><div class="side"><label><input type="radio" name="s" value="w" checked>I was White</label><label><input type="radio" name="s" value="b">I was Black</label></div><button>Read this game</button>${pasteErr ? `<p class="err" role="alert">${pasteErr}</p>` : ''}</form></details></div>`;
}
const count = (n, one, many) => n ? `${n} ${n === 1 ? one : many}` : '';
const moveName = i => `${moveNo(i)}${mover(i) === 'w' ? '.' : '...'} ${G.mv[i].san}`;
function cover() {
  const r = G.review, my = r.j.filter((_, i) => mover(i) === G.me), c = k => my.filter(x => x.kind === k).length;
  const list = [count(c('blunder'), 'big mistake', 'big mistakes'), count(c('mistake'), 'mistake', 'mistakes'), count(c('inaccuracy'), 'small mistake', 'small mistakes')].filter(Boolean), nice = c('best') + c('great') + c('brilliant');
  return `<h2>${G.res === 'Won' ? 'You won' : G.res === 'Lost' ? 'You lost' : G.res === 'Draw' ? 'A draw' : 'Your game'}${HOW[G.how] ? ' ' + HOW[G.how] : ''}</h2><p class="soft">${day(G.date)}${r.opening ? `, ${r.opening}` : ''}</p>
  <p>You played ${my.length} moves with ${r.acc[0]}% accuracy. Your opponent had ${r.acc[1] ?? 0}%.</p><p>${nice} of your moves were the best choice. ${list.length ? `You made ${listAnd(list)}.` : 'You made no real mistakes.'}</p>
  <h3>In this lesson</h3><ul class="toc">${G.pages.map((p, i) => i ? `<li><button data-a="page" data-n="${i}"><span class="k">${p.i === undefined ? '' : `Move ${moveNo(p.i)}`}</span><span>${p.t === 'opening' ? 'The opening' : p.t === 'end' ? 'What to remember' : p.t === 'good' ? `<span class="good">${LABEL[r.j[p.i].kind]}</span>` : `<span class="bad">${THEMES[p.l.theme][0]}</span>`}</span></button></li>` : '').join('')}</ul>`;
}
function opening() {
  const r = G.review, n = r.book, nx = n < G.ucis.length ? [...new Set(bookNext(G.ucis.slice(0, n)))] : [], f = G.fens[n];
  return `<h2>${r.opening || 'An unusual opening'}</h2><p class="soft">The opening</p>${r.opening ? `<p>${ideaOf(r.opening)}</p>` : '<p>This start is not one of the common openings. That is fine if you follow the three basics below.</p>'}
  ${n ? `<p>The first ${n === 1 ? 'move follows' : `${n} moves of the game (both sides counted) follow`} known opening play. The board shows that position.</p>` : ''}
  ${nx.length ? `<p>Then ${mover(n) === G.me ? 'you' : 'your opponent'} played <b>${G.mv[n].san}</b>. ${nx.length > 1 ? 'Common moves here are' : 'A common move here is'} ${listAnd(nx.slice(0, 3).map(u => `<b>${pvSan(f, [u], 1)[0]}</b>`))}.${r.j[n] && !BAD.includes(r.j[n].kind) ? ` ${G.mv[n].san} is also fine.` : ''}</p>` : ''}
  <div class="keep"><h3>Basics for every opening</h3><p>Put a pawn in the centre. Bring out knights and bishops. Castle before you attack.</p></div>`;
}
const lineBox = () => line ? `<div class="line" aria-live="off">${line.sans.map((s, i) => `<span class="${i + 1 === line.i ? 'on' : ''}">${s}</span>`).join(' ')}</div><button data-a="stopline">Back to the position</button>` : '';
function tryPage(i) {
  const t = tryIt; return `<h2>Find a better move</h2><p class="soft">Move ${moveNo(i)}, you are ${G.me === 'w' ? 'White' : 'Black'}</p><p class="${t.ok ? 'good' : ''}" role="status">${esc(t.msg || `You played ${G.mv[i].san}. Tap a piece, then tap where it should go.`)}</p><div class="btns">${t.now && !t.ok ? '<button class="main" data-a="again">Try again</button>' : ''}${!t.now && !t.show ? '<button data-a="hint">Show which piece</button>' : ''}<button data-a="endtry">${t.ok ? 'Back to the page' : 'Show the answer'}</button></div>`;
}
function badPage(p) {
  if (tryIt) return tryPage(p.i); const r = G.review, k = r.j[p.i].kind, l = p.l, m = G.mv[p.i], a = chance(r.lines[p.i][0]), b = chance(r.lines[p.i + 1][0]);
  return `<h2>Move ${moveNo(p.i)}: you played ${m.san}</h2><p class="verdict"><b class="bad">${LABEL[k]}.</b> Your winning chance went from ${a}% to ${b}%.</p>${line ? lineBox() : ''}
  <h3 class="bad">Why ${m.san} was wrong</h3>${l.why.map(x => `<p>${esc(x)}</p>`).join('')}<button data-a="punish">Show what happens</button>
  <h3 class="good">Best was ${l.bestSan}</h3><p>${esc(l.bestWords[0].toUpperCase() + l.bestWords.slice(1))}. ${esc(l.bestWhy.join(' '))}</p><button data-a="best">Show the best line</button>
  <div class="keep"><h3>Remember</h3><p>${THEMES[l.theme][1]}</p></div><button data-a="try">Try this position yourself</button>`;
}
function goodPage(p) {
  const r = G.review, m = G.mv[p.i], k = r.j[p.i].kind;
  return `<h2>Move ${moveNo(p.i)}: you played ${m.san}</h2><p class="verdict"><b class="good">${LABEL[k]}.</b> ${k === 'brilliant' ? 'You gave up material and it works.' : 'It was the only good move. Every other move was clearly worse.'}</p>${line ? lineBox() : ''}<h3>Why it works</h3>${explain(G.fens[p.i], m.uci, null, G.mv[p.i - 1]).map(x => `<p>${esc(x)}</p>`).join('')}<button data-a="best">Show how it goes on</button>`;
}
function endPage() {
  const t = {}; G.pages.forEach(p => { if (p.t === 'bad') t[p.l.theme] = (t[p.l.theme] || 0) + 1; }); const top = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return `<h2>What to remember</h2>${top.length ? `<p>Take ${top.length === 1 ? 'this one thing' : `these ${top.length} things`} into your next game.</p><ul class="work">${top.map(([k, n]) => `<li><span class="num">${n}×</span><div><b>${THEMES[k][0]}</b><p>${THEMES[k][1]}</p></div></li>`).join('')}</ul>` : '<p>You played this game cleanly. Pick a harder one next.</p>'}<div class="btns"><button class="main" data-a="home">Choose another game</button></div>`;
}
const MARK = { brilliant: '!!', great: '!', inaccuracy: '?!', mistake: '?', blunder: '??' };
function movesPage() {
  const r = G.review, i = ply - 1; let top;
  if (i < 0) top = '<h2>Every move</h2><p>Press Next, or choose a move below.</p>';
  else {
    const k = r.j[i].kind, mine = mover(i) === G.me, bad = BAD.includes(k), m = G.mv[i], who = mine ? 'You' : 'Your opponent'; let t;
    if (bad && mine) { const l = lesson(G.fens[i], m, r.lines[i], r.lines[i + 1][0], G.mv[i - 1], moveNo(i)); t = [...l.why, `Best was ${l.bestSan} (${l.bestWords}). ${l.bestWhy.slice(0, 2).join(' ')}`]; }
    else if (bad) { const b = r.lines[i][0].pv[0], a = r.lines[i + 1][0].pv[0]; t = [`Better for them was ${pvSan(G.fens[i], [b], 1)[0]} (${words(G.fens[i], b)}).`, ...(a ? [`Your best answer was ${pvSan(G.fens[i + 1], [a], 1)[0]} (${words(G.fens[i + 1], a)}). ${explain(G.fens[i + 1], a, null, m)[0] || ''}`] : [])]; }
    else t = explain(G.fens[i], m.uci, null, G.mv[i - 1]);
    top = `<h2>${who} played ${m.san}</h2><p class="verdict"><b class="${bad ? 'bad' : 'good'}">${LABEL[k]}.</b> Your winning chance is ${chance(r.lines[i + 1][0])}%.</p>${t.map(x => `<p>${esc(x)}</p>`).join('')}`;
  }
  const off = G.start.split(' ')[1] === 'b' ? 1 : 0; let h = '';
  G.mv.forEach((m, q) => { const k = r.j[q].kind; if ((q + off) % 2 === 0 || !q) h += `<span>${moveNo(q)}.</span>`; if (!q && off) h += '<i></i>'; h += `<button data-a="ply" data-n="${q + 1}" class="${q === i ? 'on' : ''}">${m.san}${MARK[k] ? `<em class="${BAD.includes(k) ? 'bad' : 'good'}">${MARK[k]}</em>` : ''}</button>`; });
  return `${top}<div class="moves" id="moves">${h}</div>`;
}

/* ---------- buttons ---------- */
function move(d) { clearLine(); tryIt = null; sel = null; if (!G || !G.review) return; if (tab === 'lesson') page = clamp(page + d, 0, G.pages.length - 1); else ply = clamp(ply + d, 0, G.ucis.length); render(); if (tab === 'lesson' && innerWidth <= 860) scrollTo(0, 0); }
const act = {
  home() { clearLine(); tryIt = null; G = null; eng.cancel(); render(); scrollTo(0, 0); },
  tab() { clearLine(); tryIt = null; const p = P(); if (tab === 'lesson') { ply = p && p.i !== undefined ? p.i + 1 : 0; tab = 'moves'; } else tab = 'lesson'; render(); },
  prev() { move(-1); }, next() { move(1); },
  page(d) { page = +d.n; move(0); }, ply(d) { ply = +d.n; render(); },
  pick(d) { const g = found.find(x => x.id === d.id), b = books.find(x => x.id === d.id); try { openGame(b || fromPgn(g.pgn, g)); } catch (e) { G = null; err = 'That game could not be read. Choose another one.'; render(); } },
  book(d) { openGame(books.find(x => x.id === d.id)); },
  async older() { busy = 'Finding older games'; err = ''; render(); try { await older(); } catch (e) { err = e.message; } busy = ''; render(); },
  punish() { const p = P(); playLine(G.fens[p.i], [G.ucis[p.i], ...G.review.lines[p.i + 1][0].pv]); },
  best() { const p = P(); playLine(G.fens[p.i], G.review.lines[p.i][0].pv[0] === G.ucis[p.i] || p.t === 'bad' ? G.review.lines[p.i][0].pv : [G.ucis[p.i], ...G.review.lines[p.i + 1][0].pv]); },
  stopline() { clearLine(); render(); },
  try() { clearLine(); tryIt = { i: P().i }; sel = null; render(); if ($('board').getBoundingClientRect().top < 0) scrollTo(0, 0); },
  again() { tryIt = { i: tryIt.i }; render(); }, hint() { tryIt.hint = P().l.best.slice(0, 2); drawBoard(); },
  endtry() { tryIt = null; sel = null; render(); }
};
document.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) act[b.dataset.a](b.dataset); });
document.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id === 'f') return findGames($('u').value);
  const me = e.target.elements.s.value; let g; try { g = fromPgn($('pgn').value, { me }); } catch (x) { pasteErr = 'Those moves could not be read. Paste them like 1. e4 e5 2. Nf3 Nc6.'; return render(); } pasteErr = ''; openGame(g);
});
document.addEventListener('keydown', e => { if (!G || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); });
render();
