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
const piece = (t, c) => { const w = c === 'w'; return `<g fill="${w ? '#f8f8f6' : '#5a5551'}" stroke="${w ? '#3b3936' : '#1f1d1b'}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${SHAPES[t].replace(/class="l"/g, `fill="none" stroke="${w ? '#8d8983' : '#a19b95'}" stroke-width="1.3"`).replace(/class="e"/g, `stroke="none" fill="${w ? '#3b3936' : '#ece9e5'}"`)}</g>`; };

/* ---------- symbols: a six-sided badge for each kind of move, a round one for each tactic ---------- */
const KIND = {
  brilliant: ['Brilliant', '#12a89b', 'T!!'], great: ['Great', '#4d86cf', 'T!'],
  best: ['Best', '#4f9e33', '<circle cx="12" cy="12" r="5.200" fill="none" stroke="#fff" stroke-width="1.900"/><circle cx="12" cy="12" r="1.800" fill="#fff"/>'],
  good: ['Good', '#86a865', '<path d="M7.500 12.300l3.200 3.200 6-6.600" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>'],
  book: ['Opening move', '#a8713d', '<path d="M12 8.300c-1.500-1.100-3.200-1.300-5-1.200v8.400c1.800-.1 3.500.1 5 1.200 1.500-1.100 3.200-1.300 5-1.200V7.100c-1.800-.1-3.500.1-5 1.200Zm0 0v8.400" fill="none" stroke="#fff" stroke-width="1.700" stroke-linejoin="round"/>'],
  inaccuracy: ['Small mistake', '#d9a520', 'T?!'], mistake: ['Mistake', '#e5802a', 'T?'],
  miss: ['Missed chance', '#e85d75', '<path d="M8.500 8.500l7 7m0-7l-7 7" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>'],
  blunder: ['Big mistake', '#c62b27', 'T??']
};
const glyph = g => g[0] === 'T' ? `<text x="12" y="16.600" text-anchor="middle" font-family="UI,sans-serif" font-weight="800" font-size="${g.length > 2 ? 12.5 : 14.5}" fill="#fff">${g.slice(1)}</text>` : g;
const hex = k => `<path d="M12 2.300 20.400 7.150v9.700L12 21.700 3.600 16.850v-9.700Z" fill="${KIND[k][1]}" stroke="${KIND[k][1]}" stroke-width="2.600" stroke-linejoin="round"/>${glyph(KIND[k][2])}`;
const bdg = k => `<svg class="bdg" viewBox="0 0 24 24" role="img" aria-label="${KIND[k][0]}">${hex(k)}</svg>`;
const L1 = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>`;
const TIC = {
  fork: L1('M8 5.500v4a4 4 0 0 0 8 0v-4M12 5.500V18.500'), pin: L1('M9 5.500h6M10 5.500l-.6 5L7.500 13h9l-1.900-2.500-.6-5M12 13v5.500'),
  skewer: L1('M6 18 18 6') + '<circle cx="9.800" cy="14.200" r="2.400" fill="#fff"/><circle cx="14.400" cy="9.600" r="2.400" fill="#fff"/>',
  mate: 'T#', discover: '<path d="M13.300 5 7.500 13h3.700l-.9 6 6.200-8.500h-3.900Z" fill="#fff"/>',
  free: L1('M12 6v3m0 6v3M6 12h3m6 0h3') + '<circle cx="12" cy="12" r="1.700" fill="#fff"/>', promote: '<path d="M6.500 16.500h11l.9-7.500-3.700 3L12 7l-2.700 5-3.700-3Z" fill="#fff"/>',
  shield: L1('M12 5.500l5.500 2v4c0 3.400-2.300 5.600-5.500 7-3.200-1.400-5.500-3.600-5.500-7v-4Z')
};
const tic = (k, col) => `<circle cx="12" cy="12" r="11" fill="${col}" stroke="#fff" stroke-width="1.200"/>${glyph(TIC[k])}`;
const COL = { good: '#37c98b', best: '#3c8cff', bad: '#f0483e' };
/* the coach: an original little pawn with glasses */
const COACH = '<svg viewBox="0 0 76 96" aria-hidden="true"><path d="M14 92c0-20 8-24 13-36h22c5 12 13 16 13 36Z" fill="#4fd1a5" stroke="#11352a" stroke-width="3" stroke-linejoin="round"/><path d="M22 56h32" stroke="#11352a" stroke-width="7" stroke-linecap="round"/><path d="M22 56h32" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="30" r="22" fill="#b9f0dc" stroke="#11352a" stroke-width="3"/><g fill="#fff" stroke="#11352a" stroke-width="2.600"><circle cx="29" cy="29" r="8"/><circle cx="48" cy="29" r="8"/><path d="M37 28q1.500-1.500 3 0M21 27l-4-2M56 27l4-2" fill="none"/></g><circle cx="31" cy="30" r="2.800" fill="#11352a"/><circle cx="50" cy="30" r="2.800" fill="#11352a"/><path d="M33 42q6 4 11-1" fill="none" stroke="#11352a" stroke-width="2.600" stroke-linecap="round"/><path d="M38 66v16M32 74h12" stroke="#11352a" stroke-width="2.600" stroke-linecap="round"/></svg>';

/* ---------- state ---------- */
let user = store.get('user', ''), books = store.get('games', []), look = store.get('look', { board: 'blue', arrows: true });
let found = null, months = [], busy = '', err = '', pasteErr = '';
let G = null, tab = 'report', ply = 0, line = null, tryIt = null, sel = null, timer = 0, engineErr = '';
const eng = new Engine();
eng.onfail = () => { engineErr = 'The chess engine could not start in this browser. Update it, or open this page in Chrome or Safari.'; render(); };
const mover = i => G.fens[i].split(' ')[1], mine = i => mover(i) === G.me;
const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder'];
const moveNo = i => Math.floor((i + (G.fens[0].split(' ')[1] === 'b' ? 1 : 0)) / 2) + (+G.fens[0].split(' ')[5] || 1);
const chance = l => Math.round(G.me === 'w' ? winPct(l) : 100 - winPct(l));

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
function openGame(g) { clearLine(); G = hydrate({ ...g }); ply = 0; tab = 'report'; tryIt = null; scrollTo(0, 0); if (G.review) { study(G); render(); } else read(G); }
async function read(g) {
  eng.cancel(); render(); const lines = [], n = g.ucis.length;
  for (let i = 0; i <= n; i++) {
    const t = terminalLine(new Chess(g.fens[i]));
    if (t) lines.push([t]);
    else {
      const r = await eng.run({ fen: g.fens[i], depth: 15, time: 450, multi: 2 }); if (G !== g) return;
      if (!r.lines.length) { i--; await new Promise(s => setTimeout(s, 50)); if (G !== g) return; continue; }
      lines.push(r.lines.map(l => ({ cp: l.cp, mate: l.mate, pv: l.pv.slice(0, 10) })));
    }
    if (i < n) { ply = i; const b = $('bar'); if (b) { b.style.width = i / n * 100 + '%'; $('at').textContent = `Move ${moveNo(i)} of ${moveNo(n - 1)}`; drawBoard(); } }
  }
  const op = g.start === START ? openingOf(g.ucis) : { name: '', book: 0 };
  const j = g.mv.map((m, i) => { const r = judge(g.fens[i], m, lines[i], lines[i + 1][0], i < op.book, g.mv[i - 1]); return { kind: r.kind, drop: +r.drop.toFixed(1), acc: +r.acc.toFixed(1) }; });
  const acc = f => accuracy(j.filter((_, i) => f(i)).map(x => x.acc));
  g.review = { lines, j, acc: [acc(mine), acc(i => !mine(i))], opening: op.name, book: op.book };
  study(g); g.review.themes = g.top.map(i => g.les[i].theme);
  const { fens, mv, kinds, les, top, habits, ...keep } = g; books = [keep, ...books.filter(x => x.id !== g.id)].slice(0, 60);
  while (!store.set('games', books) && books.length > 1) books.pop();
  ply = 0; render();
}
/* everything worked out from a finished review */
function study(g) {
  const { j, lines } = g.review; g.les = {};
  g.kinds = j.map((x, i) => {
    if (!BAD.includes(x.kind)) return x.kind;
    const l = g.les[i] = lesson(g.fens[i], g.mv[i], lines[i], lines[i + 1][0], g.mv[i - 1], moveNo(i));
    return x.kind !== 'inaccuracy' && ['misswin', 'missmate'].includes(l.theme) ? 'miss' : x.kind;
  });
  const my = j.map((_, i) => i).filter(i => mine(i) && BAD.includes(g.kinds[i])); let big = my.filter(i => g.kinds[i] !== 'inaccuracy'); if (big.length < 3) big = my;
  g.top = big.sort((a, b) => j[b].drop - j[a].drop).slice(0, 8).sort((a, b) => a - b);
  g.habits = g.start === START ? principles(g.fens, g.mv, g.me) : [];
}

/* ---------- board ---------- */
const PUNISH = ['mated', 'hangmove', 'ignored', 'unguard', 'tactic', 'threat'];
const iconAt = d => d.kind === 'fork' ? 0 : d.arrows.length - 1; // forks carry the icon on the most valuable target
function arrowsFor(i) { // what the move that led to ply i+1 did, or what it missed
  const r = G.review, k = G.kinds[i], out = [], add = (u, c, ic) => out.push({ u, c, ic });
  if (!BAD.includes(k)) { const d = idea(G.fens[i], G.ucis[i], G.mv[i - 1]); d.arrows.forEach(([a, b, c], n) => add(a + b, c, c === 'good' && n === iconAt(d) ? d.kind : null)); return out; }
  const reply = r.lines[i + 1][0].pv[0];
  if (mine(i)) { const b = G.les[i].best; if (reply && PUNISH.includes(G.les[i].theme)) add(reply, 'bad', idea(G.fens[i + 1], reply, G.mv[i]).kind); add(b, 'best', idea(G.fens[i], b, G.mv[i - 1]).kind); }
  else if (reply) add(reply, 'good', idea(G.fens[i + 1], reply, G.mv[i]).kind);
  return out;
}
function scene() {
  if (line) { const u = line.i ? line.pv[line.i - 1] : null, d = u && idea(line.fens[line.i - 1], u); return { fen: line.fens[line.i], last: u, arrows: d ? d.arrows.map(([a, b, c], n) => ({ u: a + b, c, ic: n === iconAt(d) ? d.kind : null })) : [] }; }
  if (tryIt) return { fen: tryIt.now || G.fens[tryIt.i], last: tryIt.now ? tryIt.uci : null, kind: tryIt.ok ? 'best' : tryIt.ok === false ? 'mistake' : null, arrows: [] };
  const i = ply - 1; if (i < 0 || !G.review) return { fen: G.fens[ply], last: ply ? G.ucis[i] : null, arrows: [] };
  return { fen: G.fens[ply], last: G.ucis[i], kind: G.kinds[i], arrows: look.arrows ? arrowsFor(i) : [] };
}
const xy = s => { const f = FILES.indexOf(s[0]), r = +s[1] - 1; return G.me === 'b' ? [7 - f, r] : [f, 7 - r]; };
let els = {};
function buildBoard() {
  els = {}; let d = '', dark = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) dark += `M${x} ${y}h1v1h-1z`;
  for (let i = 0; i < 8; i++) { const r = G.me === 'b' ? i + 1 : 8 - i, f = FILES[G.me === 'b' ? 7 - i : i], a = i % 2 ? 'var(--lt)' : 'var(--dk)', b = i % 2 ? 'var(--dk)' : 'var(--lt)'; d += `<text x=".05" y="${i + .22}" fill="${a}">${r}</text><text x="${i + .95}" y="7.94" text-anchor="end" fill="${b}">${f}</text>`; }
  $('board').innerHTML = `<svg viewBox="0 0 8 8" role="img" aria-label="Chess board"><rect width="8" height="8" fill="var(--lt)"/><path d="${dark}" fill="var(--dk)"/><g id="hl"></g><g font-size=".21" font-family="UI,sans-serif" font-weight="600">${d}</g><g id="pcs"></g><g id="top" pointer-events="none"></g></svg>`;
}
function drawBoard() {
  const s = scene(), bd = $('board'); if (!bd) return; if (!$('pcs')) buildBoard();
  const m = boardMap(s.fen), next = {}, spare = [];
  for (const q in els) { if (m[q] && els[q].k === m[q].type + m[q].color) next[q] = els[q]; else spare.push([q, els[q]]); }
  for (const q in m) if (!next[q]) {
    const k = m[q].type + m[q].color; let i = spare.findIndex(([a, e]) => e.k === k && s.last && s.last.slice(0, 2) === a && s.last.slice(2, 4) === q); if (i < 0) i = spare.findIndex(([, e]) => e.k === k);
    if (i >= 0) next[q] = spare.splice(i, 1)[0][1];
    else { const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.setAttribute('class', 'pc'); el.innerHTML = `<g transform="scale(.02632) translate(-3.5 -2.5)">${piece(m[q].type, m[q].color)}</g>`; $('pcs').append(el); next[q] = { el, k }; }
  }
  spare.forEach(([, e]) => e.el.remove()); els = next;
  for (const q in els) { const [x, y] = xy(q); els[q].el.style.transform = `translate(${x}px,${y}px)`; }
  const box = (q, c, o) => { const [x, y] = xy(q); return `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}" opacity="${o}"/>`; };
  const dots = sel ? new Chess(s.fen).moves({ square: sel, verbose: true }).map(v => v.to) : [], tint = s.kind ? KIND[s.kind][1] : '#ffd166';
  $('hl').innerHTML = (s.last ? box(s.last.slice(0, 2), tint, .45) + box(s.last.slice(2, 4), tint, .65) : '') + (sel ? box(sel, '#ffd166', .7) : '') + (tryIt && tryIt.hint ? box(tryIt.hint, '#37c98b', .7) : '');
  let b = ''; if (s.kind && s.last) { const [x, y] = xy(s.last.slice(2, 4)); b = `<g transform="translate(${clamp(x + .7, 0, 7.5)} ${clamp(y - .24, 0, 7.5)}) scale(.0208)">${hex(s.kind)}</g>`; }
  $('top').innerHTML = s.arrows.map(a => arrow(a)[0]).join('') + s.arrows.map(a => arrow(a)[1]).join('') + b + [...new Set(dots)].map(q => { const [x, y] = xy(q); return `<circle cx="${x + .5}" cy="${y + .5}" r=".16" fill="#0009" stroke="#fff" stroke-width=".03"/>`; }).join('');
  const l = line || tryIt || !G.review ? null : G.review.lines[ply][0], e = $('eval'); e.style.visibility = G.review ? '' : 'hidden';
  if (l) { const w = winPct(l), up = G.me === 'b'; e.innerHTML = `<i style="height:${w}%;${up ? 'top' : 'bottom'}:0"></i><b style="${(w >= 50) === up ? 'top' : 'bottom'}:0;color:${w >= 50 ? '#222' : '#fff'}">${evalText(l).replace(/^[+-]/, '')}</b>`; e.setAttribute('aria-label', `Evaluation ${evalText(l)}`); }
}
/* wide see-through arrow; knight moves turn a rounded corner; a round icon names the tactic */
function arrow({ u, c, ic }) {
  const [a, b] = xy(u.slice(0, 2)).map(v => v + .5), [x, y] = xy(u.slice(2, 4)).map(v => v + .5), dx = x - a, dy = y - b, col = COL[c], kn = Math.abs(dx * dy) === 2, long = Math.abs(dx) > Math.abs(dy);
  const cx = kn ? (long ? x : a) : a, cy = kn ? (long ? b : y) : b, L = Math.hypot(x - cx, y - cy), ux = (x - cx) / L, uy = (y - cy) / L, hx = x - ux * .4, hy = y - uy * .4;
  let d, mx, my;
  if (kn) { const sx = Math.sign(cx - a), sy = Math.sign(cy - b), R = .2; d = `M${a + sx * .2} ${b + sy * .2}L${cx - sx * R} ${cy - sy * R}Q${cx} ${cy} ${cx + ux * R} ${cy + uy * R}L${hx} ${hy}`; mx = (a + cx) / 2; my = (b + cy) / 2; }
  else { d = `M${a + ux * .2} ${b + uy * .2}L${hx} ${hy}`; mx = (a + x) / 2 - ux * .08; my = (b + y) / 2 - uy * .08; }
  return [`<g opacity=".78"><path d="${d}" stroke="${col}" stroke-width=".18" fill="none"/><path d="M${x} ${y}L${hx - uy * .25} ${hy + ux * .25}L${hx + uy * .25} ${hy - ux * .25}Z" fill="${col}"/></g>`, ic ? `<g transform="translate(${mx - .23} ${my - .23}) scale(.0192)">${tic(ic, col)}</g>` : ''];
}
function tap(e) {
  if (!tryIt || tryIt.now) return; const r = $('board').getBoundingClientRect(), x = clamp(Math.floor((e.clientX - r.left) / r.width * 8), 0, 7), y = clamp(Math.floor((e.clientY - r.top) / r.height * 8), 0, 7);
  const q = G.me === 'b' ? sq(7 - x, y) : sq(x, 7 - y), f = G.fens[tryIt.i], m = boardMap(f);
  if (sel && sel !== q) { const mv = new Chess(f).moves({ square: sel, verbose: true }).filter(v => v.to === q), k = mv.find(v => v.promotion === 'q') || mv[0]; if (k) { sel = null; return answer(k); } }
  sel = m[q] && m[q].color === G.me && sel !== q ? q : null; drawBoard();
}
async function answer(m) {
  const t = tryIt, L = G.review.lines[t.i]; t.now = m.after; t.uci = m.lan; t.hint = null; t.msg = 'Checking your move.'; render();
  let good = m.lan === L[0].pv[0], after = terminalLine(new Chess(m.after));
  if (!good && !after) { const r = await eng.run({ fen: m.after, depth: 15, time: 700 }); if (tryIt !== t) return; after = r.lines[0]; if (!after) { t.now = null; t.msg = 'That could not be checked. Try again.'; return render(); } }
  t.ok = good || chance(L[0]) - chance(after) < 4;
  t.msg = t.ok ? `Yes, ${m.san} is a good move. ${explain(G.fens[t.i], m.lan).slice(0, 2).join(' ')}` : `${m.san} is not the best. ${after.pv[0] ? `Your opponent answers ${pvSan(m.after, after.pv, 1)[0]} (${words(m.after, after.pv[0])}).` : ''}`; render();
}
function clearLine() { clearTimeout(timer); line = null; }
function playLine(from, pv) {
  clearLine(); tryIt = null; const c = new Chess(from), fens = [from], sans = [], ok = [];
  for (const u of pv.slice(0, 7)) { try { const m = c.move(toMove(u)); fens.push(m.after); sans.push(m.san); ok.push(u); } catch (e) { break; } }
  line = { fens, sans, pv: ok, i: 0 }; render(); const go = () => { if (!line || line.i >= line.sans.length) return; line.i++; render(); timer = setTimeout(go, 1400); }; timer = setTimeout(go, 600); seeBoard();
}
const seeBoard = () => { if ($('board').getBoundingClientRect().top < 0) scrollTo({ top: 0, behavior: 'smooth' }); };

/* ---------- screens ---------- */
const TAB = { report: ['Report', '<path d="M3 21V12h5v9zM10 21V7h5v14zM17 21V3h5v18z" fill="#4fd1a5"/>'], analysis: ['Moves', '<rect x="2" y="2" width="20" height="20" rx="3" fill="#e7ebf0"/><path d="M12 2h7a3 3 0 0 1 3 3v7H12zM2 12h10v10H5a3 3 0 0 1-3-3z" fill="#4f9e8a"/>'], insights: ['Learn', '<path d="M12 2a7 7 0 0 0-4 12.700V17h8v-2.300A7 7 0 0 0 12 2Z" fill="#ffd166"/><path d="M8.500 19h7M10 21.500h4" stroke="#ffd166" stroke-width="1.800" stroke-linecap="round"/>'], look: ['', '<path d="M3 7h10m5 0h3M3 17h3m5 0h10" stroke="#a3ada8" stroke-width="2.400" stroke-linecap="round"/><circle cx="15.500" cy="7" r="2.800" fill="none" stroke="#a3ada8" stroke-width="2.400"/><circle cx="8.500" cy="17" r="2.800" fill="none" stroke="#a3ada8" stroke-width="2.400"/>'] };
function render() {
  document.documentElement.dataset.board = look.board;
  const keep = ['u', 'pgn'].map(i => $(i) && [i, $(i).value]).filter(Boolean), open = $('paste') && $('paste').open;
  if (!G) { $('app').innerHTML = home(); keep.forEach(([i, v]) => { if ($(i)) $(i).value = v; }); if (open) $('paste').open = true; return; }
  if (!$('board') || $('board').dataset.id !== G.id) {
    els = {}; const nm = c => `<div class="${c === G.me ? 'me' : ''}"><i class="${c}"></i>${esc(c === 'w' ? G.white : G.black)}${c !== G.me && G.oppRating ? ` <small>${G.oppRating}</small>` : ''}</div>`;
    $('app').innerHTML = `<div class="game"><section class="stage" aria-label="Board"><div class="who">${nm(other(G.me))}<button class="flat" data-a="home">All my games</button>${nm(G.me)}</div><div class="eval" id="eval" role="img"></div><div class="board" id="board" data-id="${esc(G.id)}"></div><div class="strip" id="strip"></div></section><section class="side-p"><div class="tabs" id="tabs" role="tablist"></div><div class="body" id="body"></div></section></div>`; $('board').onclick = tap;
  }
  const r = G.review, shown = `${tab}|${G.id}`, body = $('body'), at = body.dataset.k === shown + ply ? body.scrollTop : 0;
  $('tabs').innerHTML = Object.entries(TAB).map(([k, [n, ic]]) => `<button role="tab" data-a="tab" data-n="${k}" aria-selected="${tab === k}" ${n ? '' : 'aria-label="Settings"'} ${r ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${n}</button>`).join('');
  $('strip').innerHTML = r ? `<button data-a="prev" aria-label="Previous move" ${ply ? '' : 'disabled'}>‹</button><div class="roll" id="roll">${G.mv.map((m, i) => `<button class="flat${i === ply - 1 ? ' on' : ''}" data-a="ply" data-n="${i + 1}">${m.san}${bdg(G.kinds[i])}</button>`).join('')}</div><button class="main" data-a="next" aria-label="Next move" ${ply < G.ucis.length ? '' : 'disabled'}>›</button>` : '';
  const on = $('roll') && $('roll').querySelector('.on'); if (on) $('roll').scrollLeft = on.offsetLeft - $('roll').clientWidth / 2 + on.clientWidth / 2;
  body.innerHTML = engineErr ? coach(`<p>${engineErr}</p>`) : !r ? coach('<h2>Reading your game</h2><p>I am checking every move against the best one. Keep this page open.</p>') + '<div class="bar"><i id="bar" style="width:0"></i></div><p id="at" class="soft">Starting</p>' : { report, analysis, insights, look: lookTab }[tab]();
  body.dataset.k = shown + ply; body.scrollTop = at; drawBoard();
}
const coach = (h, top) => `<div class="coach${top ? ' top' : ''}">${COACH}<div class="say">${h}</div></div>`;
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const row = (g, a, sub) => `<li><button class="flat" data-a="${a}" data-id="${esc(g.id)}"><b class="${g.res === 'Won' ? 'good' : g.res === 'Lost' ? 'bad' : ''}">${g.res || 'Game'}</b><span>against ${esc(g.opp || (g.me === 'w' ? g.black : g.white))}${g.oppRating ? ` (${g.oppRating})` : ''}</span><span class="soft small">${g.me === 'w' ? 'White' : 'Black'}</span><span class="sub">${sub}</span></button></li>`;
const workList = list => { const t = {}; list.forEach(x => { t[x] = (t[x] || 0) + 1; }); return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `<li><span class="num">${n}×</span><div><b>${THEMES[k][0]}</b><p>${THEMES[k][1]}</p></div></li>`).join(''); };
function home() {
  const w = workList(books.flatMap(b => b.review.themes || [])), done = new Set(books.map(b => b.id));
  return `<div class="home"><h1>Learn from your own games</h1><p class="soft">Choose a game you played on chess.com. You get a report: where you went wrong, what was best, and why.</p>${engineErr ? `<p class="err">${engineErr}</p>` : ''}
  <form id="f" style="margin-top:20px"><label for="u">Your chess.com username</label><div class="find"><input id="u" value="${esc(user)}" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="username"><button class="main" ${busy ? 'disabled' : ''}>Find my games</button></div></form>
  ${busy ? `<p class="soft">${busy}</p>` : ''}${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
  ${found && found.length ? `<h2>Choose a game</h2><ul class="list">${found.map(g => row(g, 'pick', `${day(g.date)}, ${g.speed}${done.has(g.id) ? ', report ready' : ''}`)).join('')}</ul>${months.length ? `<button data-a="older" ${busy ? 'disabled' : ''}>Show older games</button>` : ''}` : ''}
  ${w ? `<h2>What to work on</h2><p class="soft">Counted from the ${books.length === 1 ? 'game' : books.length + ' games'} you have read so far.</p><ul class="work">${w}</ul>` : ''}
  ${books.length ? `<h2>Your reports</h2><ul class="list">${books.map(g => row(g, 'book', `${day(g.date)}, ${g.review.opening || 'no named opening'}, accuracy ${g.review.acc[0]}%`)).join('')}</ul>` : ''}
  <details id="paste"><summary>Paste a game instead</summary><form id="pf"><label for="pgn">Game moves (PGN)</label><textarea id="pgn" spellcheck="false" placeholder="1. e4 e5 2. Nf3 Nc6"></textarea><div class="side"><label><input type="radio" name="s" value="w" checked>I was White</label><label><input type="radio" name="s" value="b">I was Black</label></div><button>Read this game</button>${pasteErr ? `<p class="err" role="alert">${pasteErr}</p>` : ''}</form></details></div>`;
}
function graph() {
  const L = G.review.lines, n = L.length - 1, X = i => i / n * 440, Y = i => { const w = winPct(L[i][0]); return 92 - w * .88; };
  const dots = G.kinds.map((k, i) => ['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(k) ? `<g transform="translate(${clamp(X(i + 1) - 8, 0, 424)} ${clamp(Y(i + 1) - 8, 0, 80)}) scale(.667)">${hex(k)}</g>` : '').join('');
  return `<svg class="graph" id="graph" viewBox="0 0 440 96" preserveAspectRatio="none" role="img" aria-label="Who was winning, move by move. White is winning when the light area is high."><path d="M0 96${L.map((_, i) => `L${X(i).toFixed(1)} ${Y(i).toFixed(1)}`).join('')}L440 96Z" fill="#f4f4f2"/><path d="M0 48H440" stroke="#8d8782"/>${dots}<path d="M${clamp(X(ply), 1, 439)} 0V96" stroke="#4fd1a5" stroke-width="2"/></svg>`;
}
const jump = (i, t = 'Show') => `<button data-a="see" data-n="${i + 1}">${t}</button>`;
function report() {
  const r = G.review, nm = c => esc(c === 'w' ? G.white : G.black), cnt = (k, f) => G.kinds.filter((x, i) => x === k && f(i)).length, broke = G.habits.filter(h => !h.ok).length, worst = [...G.top].sort((a, b) => r.j[b].drop - r.j[a].drop)[0];
  const head = `${G.res === 'Won' ? 'You won' : G.res === 'Lost' ? 'You lost' : G.res === 'Draw' ? 'A draw' : 'Your game'}${HOW[G.how] ? ' ' + HOW[G.how] : ''}.`;
  return coach(`<p><b>${head}</b> ${worst === undefined ? 'I found no real mistakes. Well played.' : `I found ${G.top.length} ${G.top.length === 1 ? 'moment' : 'moments'} to learn from. The biggest was move ${moveNo(worst)}, ${G.mv[worst].san}.`}</p>${G.top.length ? '<button class="main" data-a="first">Show me</button>' : ''}`) + graph() +
  `<div class="vs"><span class="n">${nm(other(G.me))}</span><span></span><span class="n">${nm(G.me)} (you)</span><span class="acc">${r.acc[1] ?? 0}%</span><span class="soft">Accuracy</span><span class="acc">${r.acc[0] ?? 0}%</span>${Object.keys(KIND).map(k => { const a = cnt(k, i => !mine(i)), b = cnt(k, mine), s = n => `<span class="${n ? 'c' : 'z'}">${n}</span>`; return `${s(a)}<span class="k">${bdg(k)}${KIND[k][0]}</span>${s(b)}`; }).join('')}</div>
  ${G.habits.length ? `<h3>${broke ? `Opening habits: ${broke} to fix` : 'Opening habits: all good'}</h3><ul class="chk">${[...G.habits].sort((a, b) => a.ok - b.ok).map(h => `<li><svg viewBox="0 0 24 24" aria-label="${h.ok ? 'Done' : 'To fix'}" role="img">${h.ok ? '<circle cx="12" cy="12" r="11" fill="#3f7f2b"/><path d="M7 12.300l3.400 3.400 6.600-7" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/>' : '<circle cx="12" cy="12" r="11" fill="#c8443a"/><path d="M8.300 8.300l7.400 7.400m0-7.400l-7.400 7.400" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>'}</svg><span>${h.t}</span>${h.i === null ? '<span></span>' : jump(h.i)}</li>`).join('')}</ul>` : ''}
  <h3>Your key moments</h3><ul class="chk">${G.top.map(i => `<li>${bdg(G.kinds[i])}<span><b>Move ${moveNo(i)}, ${G.mv[i].san}.</b> ${THEMES[G.les[i].theme][0]}</span>${jump(i)}</li>`).join('') || '<li><span></span><span>None in this game.</span></li>'}</ul>`;
}
const SAY = { brilliant: 'is brilliant', great: 'is a great move', best: 'is the best move', good: 'is a good move', book: 'is a known opening move', inaccuracy: 'is a small mistake', mistake: 'is a mistake', miss: 'misses a chance', blunder: 'is a big mistake' };
function legend(s) {
  const has = c => s.arrows.some(a => a.c === c), w = s.kind && BAD.includes(s.kind), t = [...new Set(s.arrows.filter(a => a.ic).map(a => `${a.ic}|${a.c}`))];
  return s.arrows.length ? `<div class="key">${has('best') ? `<span><i style="background:${COL.best}"></i>What was best</span>` : ''}${has('bad') ? `<span><i style="background:${COL.bad}"></i>${w ? 'How it gets punished' : 'The attack'}</span>` : ''}${has('good') ? `<span><i style="background:${COL.good}"></i>${w ? 'Your best answer' : 'What it does'}</span>` : ''}${t.map(x => { const [k, c] = x.split('|'); return `<span><svg viewBox="0 0 24 24">${tic(k, COL[c])}</svg>${TACTICS[k]}</span>`; }).join('')}</div>` : '';
}
function analysis() {
  const r = G.review, i = ply - 1, more = G.top.some(x => x > i), nextBtn = G.top.length ? `<button data-a="key">${more ? 'Next key moment' : 'First key moment'}</button>` : ''; let top;
  if (tryIt) top = coach(`<h2>Find a better move</h2><p role="status">${esc(tryIt.msg || `You played ${G.mv[tryIt.i].san}. Tap a piece, then tap where it should go.`)}</p>`, 1) + `<div class="btns">${tryIt.now && tryIt.ok === false ? '<button class="main" data-a="again">Try again</button>' : ''}${!tryIt.now ? '<button data-a="hint">Show which piece</button>' : ''}<button data-a="endtry">${tryIt.ok ? 'Done' : 'Show the answer'}</button></div>`;
  else if (i < 0) { const n = r.opening; top = coach(`<h2>${n || 'An unusual opening'}</h2><p>${n ? ideaOf(n) : 'This start is not one of the common openings. Take the centre, bring out knights and bishops, then castle.'}</p>`, 1) + `<div class="btns"><button class="main" data-a="next">First move</button>${nextBtn}</div>`; }
  else {
    const k = G.kinds[i], m = G.mv[i], bad = BAD.includes(k), me = mine(i), l = G.les[i]; let t = '', b = '', rule = '';
    if (bad && me) { const tc = idea(G.fens[i], l.best).kind; t = l.why.map(x => `<p>${esc(x)}</p>`).join('') + `<p><b class="good">Best was ${l.bestSan}</b> (${esc(l.bestWords)}${tc === 'fork' ? ', a fork' : ''}). ${esc(l.bestWhy.join(' '))}</p>`; b = `<button class="main" data-a="punish">Show what happens</button><button data-a="best">Show the best line</button><button data-a="try">Try it yourself</button>`; rule = `<div class="rule"><b>Remember</b><p>${THEMES[l.theme][1]}</p></div>`; }
    else if (bad) { const a = r.lines[i + 1][0].pv[0]; t = `<p>Better for them was ${l.bestSan} (${esc(l.bestWords)}).</p>${a ? `<p><b class="good">Your best answer was ${pvSan(G.fens[i + 1], [a], 1)[0]}</b> (${esc(words(G.fens[i + 1], a))}). ${esc(explain(G.fens[i + 1], a, null, m).slice(0, 2).join(' '))}</p>` : ''}`; }
    else {
      const bn = k === 'book' && i + 1 === r.book && i + 1 < G.ucis.length ? [...new Set(bookNext(G.ucis.slice(0, i + 1)))].slice(0, 3).map(u => pvSan(G.fens[i + 1], [u], 1)[0]) : [];
      t = (k === 'great' ? '<p>It was the only good move here.</p>' : k === 'brilliant' ? '<p>It gives up material, and it works.</p>' : '') + explain(G.fens[i], m.uci, null, G.mv[i - 1]).map(x => `<p>${esc(x)}</p>`).join('') + (bn.length ? `<p>Common next: ${listAnd(bn)}.</p>` : '');
    }
    top = coach(`<h2>${bdg(k)}<span>${m.san} ${SAY[k]}</span></h2>${t}<p class="small" style="opacity:.75">${me ? 'You' : 'Your opponent'} played this. Your winning chance: ${me && bad ? `${chance(r.lines[i][0])}% to ` : ''}${chance(r.lines[ply][0])}%.</p>`, 1) +
      (line ? `<div class="line">${line.sans.map((s, q) => `<span class="${q + 1 === line.i ? 'on' : ''}">${s}</span>`).join(' ')}</div><div class="btns"><button class="main" data-a="stopline">Back to the game</button></div>` : legend(scene()) + `<div class="btns">${b}${nextBtn}</div>`) + rule;
  }
  const off = G.start.split(' ')[1] === 'b' ? 1 : 0; let h = '';
  G.mv.forEach((m, q) => { if ((q + off) % 2 === 0 || !q) h += `<span>${moveNo(q)}.</span>`; if (!q && off) h += '<i></i>'; h += `<button class="flat${q === i ? ' on' : ''}" data-a="ply" data-n="${q + 1}">${bdg(G.kinds[q])}${m.san}</button>`; });
  return `${top}${graph()}<h3>All moves</h3><div class="moves">${h}</div>`;
}
function insights() {
  const a = workList(G.top.map(i => G.les[i].theme)), b = workList(books.flatMap(x => x.review.themes || [])), n = G.review.opening;
  return coach(`<p>${G.top.length ? 'Take these into your next game. One habit at a time is enough.' : 'You played this one cleanly. Pick a harder game next.'}</p>`) + (a ? `<h3>From this game</h3><ul class="work">${a}</ul>` : '') + (n ? `<h3>The opening: ${n}</h3><p>${ideaOf(n)}</p>` : '') + (books.length > 1 && b ? `<h3>From all ${books.length} games you have read</h3><ul class="work">${b}</ul>` : '') +
  `<h3>What the symbols mean</h3><div class="key" style="font-size:16px">${Object.keys(KIND).map(k => `<span>${bdg(k)}${KIND[k][0]}</span>`).join('')}</div><div class="key" style="font-size:16px">${Object.keys(TACTICS).map(k => `<span><svg viewBox="0 0 24 24">${tic(k, COL.best)}</svg>${TACTICS[k]}</span>`).join('')}</div>`;
}
function lookTab() { return `<h3>Board colour</h3><div class="sw">${[['blue', 'Blue'], ['green', 'Green'], ['wood', 'Wood']].map(([k, n]) => `<button data-a="board" data-n="${k}" data-board="${k}" aria-pressed="${look.board === k}"><i></i>${n}</button>`).join('')}</div><h3>Arrows</h3><button data-a="arrows" aria-pressed="${look.arrows}">${look.arrows ? 'Hide arrows' : 'Show arrows'}</button>`; }

/* ---------- buttons ---------- */
function goTo(n, t) { clearLine(); tryIt = null; sel = null; if (!G || !G.review) return; ply = clamp(n, 0, G.ucis.length); if (t) tab = t; render(); }
const step = d => goTo(ply + d, 'analysis');
const act = {
  home() { clearLine(); tryIt = null; G = null; eng.cancel(); render(); scrollTo(0, 0); },
  tab(d) { if (d.n !== 'analysis') { clearLine(); tryIt = null; } tab = d.n; render(); }, prev() { step(-1); }, next() { step(1); }, ply(d) { goTo(+d.n, 'analysis'); },
  see(d) { goTo(+d.n, 'analysis'); seeBoard(); }, first() { goTo(G.top[0] + 1, 'analysis'); }, key() { const n = G.top.find(x => x > ply - 1); goTo((n === undefined ? G.top[0] : n) + 1, 'analysis'); seeBoard(); },
  pick(d) { const g = found.find(x => x.id === d.id), b = books.find(x => x.id === d.id); try { openGame(b || fromPgn(g.pgn, g)); } catch (e) { G = null; err = 'That game could not be read. Choose another one.'; render(); } },
  book(d) { openGame(books.find(x => x.id === d.id)); },
  async older() { busy = 'Finding older games'; err = ''; render(); try { await older(); } catch (e) { err = e.message; } busy = ''; render(); },
  punish() { const i = ply - 1; playLine(G.fens[i], [G.ucis[i], ...G.review.lines[i + 1][0].pv]); }, best() { playLine(G.fens[ply - 1], G.review.lines[ply - 1][0].pv); },
  stopline() { clearLine(); render(); }, try() { clearLine(); tryIt = { i: ply - 1 }; sel = null; render(); seeBoard(); }, again() { tryIt = { i: tryIt.i }; render(); },
  hint() { tryIt.hint = G.les[tryIt.i].best.slice(0, 2); drawBoard(); }, endtry() { tryIt = null; sel = null; render(); },
  board(d) { look.board = d.n; store.set('look', look); render(); }, arrows() { look.arrows = !look.arrows; store.set('look', look); render(); }
};
document.addEventListener('click', e => { const g = e.target.closest('#graph'); if (g) { const r = g.getBoundingClientRect(); return goTo(Math.round((e.clientX - r.left) / r.width * G.ucis.length)); } const b = e.target.closest('button[data-a]'); if (b) act[b.dataset.a](b.dataset); });
document.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id === 'f') return findGames($('u').value);
  const me = e.target.elements.s.value; let g; try { g = fromPgn($('pgn').value, { me }); } catch (x) { pasteErr = 'Those moves could not be read. Paste them like 1. e4 e5 2. Nf3 Nc6.'; return render(); } pasteErr = ''; openGame(g);
});
document.addEventListener('keydown', e => { if (!G || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
render();
