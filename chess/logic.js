/* Chess logic that has no screen code: engine, openings, move explanations, lessons.
   Uses window.ChessLib (chess.js) and window.SF_JS / window.SF_WASM (Stockfish, base64). */
const { Chess } = ChessLib;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const VAL = { p: 100, n: 300, b: 310, r: 500, q: 900, k: 10000 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const FILES = 'abcdefgh';
const other = c => (c === 'w' ? 'b' : 'w');
const cname = c => (c === 'w' ? 'White' : 'Black');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/* ---------- engine: one Stockfish worker, one job at a time ---------- */
class Engine {
  constructor() {
    this.queue = []; this.cur = null; this.opt = {}; this.failed = false;
    const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    try {
      // The worker carries its own copy of the wasm, so nothing is ever downloaded.
      const pre = `{const B=Uint8Array.from(atob("${SF_WASM}"),c=>c.charCodeAt(0));self.fetch=()=>Promise.resolve(new Response(B,{headers:{'content-type':'application/wasm'}}))}\n`;
      this.w = new Worker(URL.createObjectURL(new Blob([pre, bytes(SF_JS)], { type: 'text/javascript' })));
      this.w.onmessage = e => this.line(String(e.data));
      this.w.onerror = e => { this.failed = true; this.onfail && this.onfail(e.message); };
      this.w.postMessage('uci'); this.set('Hash', 32);
    } catch (e) { this.failed = true; setTimeout(() => this.onfail && this.onfail(e.message)); }
  }
  set(k, v) { if (this.opt[k] !== v) { this.opt[k] = v; this.w.postMessage(`setoption name ${k} value ${v}`); } }
  /* job: {fen, moves?, depth?, time?, multi?, elo?, bg?, onInfo?}. A background job gives way to anything else. */
  run(job) {
    return new Promise(res => {
      job.res = res; job.lines = [];
      if (job.bg) this.queue.push(job);
      else { const i = this.queue.findIndex(j => j.bg); i < 0 ? this.queue.push(job) : this.queue.splice(i, 0, job); }
      if (this.cur && this.cur.bg) this.stop(this.cur);
      this.next();
    });
  }
  stop(j) { j.aborted = true; this.w.postMessage('stop'); }
  cancel(test = () => true) {
    this.queue = this.queue.filter(j => { if (test(j)) { j.res({ best: null, lines: [], aborted: true }); return false; } return true; });
    if (this.cur && test(this.cur) && !this.cur.aborted) this.stop(this.cur);
  }
  next() {
    if (this.cur || !this.queue.length || this.failed) return;
    const j = this.cur = this.queue.shift();
    this.set('UCI_LimitStrength', !!j.elo); if (j.elo) this.set('UCI_Elo', j.elo);
    this.set('MultiPV', j.multi || 1);
    j.stm = j.fen.split(' ')[1]; if (j.moves && j.moves.length % 2) j.stm = other(j.stm);
    this.w.postMessage(`position fen ${j.fen}${j.moves && j.moves.length ? ' moves ' + j.moves.join(' ') : ''}`);
    this.w.postMessage(`go${j.depth ? ' depth ' + j.depth : ''}${j.time ? ' movetime ' + j.time : ''}`);
  }
  line(s) {
    const j = this.cur; if (!j) return;
    if (s.startsWith('info') && s.includes(' pv ') && !/bound/.test(s)) {
      const g = r => { const m = s.match(r); return m && +m[1]; };
      const sg = j.stm === 'w' ? 1 : -1, cp = g(/score cp (-?\d+)/), mate = g(/score mate (-?\d+)/), k = (g(/multipv (\d+)/) || 1) - 1;
      j.lines[k] = { depth: g(/ depth (\d+)/), pv: s.split(' pv ')[1].trim().split(' '), cp: cp === null ? null : cp * sg, mate: mate === null ? null : mate * sg };
      if (j.onInfo && !j.aborted) j.onInfo(j.lines.filter(Boolean));
    } else if (s.startsWith('bestmove')) {
      const b = s.split(' ')[1]; this.cur = null;
      j.res({ best: b === '(none)' ? null : b, lines: j.lines.filter(Boolean), aborted: !!j.aborted });
      this.next();
    }
  }
}

/* ---------- scores (always from White's side) ---------- */
const winPct = l => l.mate !== null && l.mate !== undefined ? (l.mate > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamp(l.cp, -1500, 1500))) - 1);
const evalText = l => l.over ? l.over : l.mate !== null && l.mate !== undefined ? (l.mate > 0 ? 'M' : '-M') + Math.abs(l.mate) : (l.cp > 0 ? '+' : '') + (l.cp / 100).toFixed(1);

/* ---------- openings ---------- */
const OPENINGS = `King's Pawn Opening|e4
Queen's Pawn Opening|d4
English Opening|c4
Réti Opening|Nf3
King's Pawn Game|e4 e5
King's Knight Opening|e4 e5 Nf3
Petrov's Defence|e4 e5 Nf3 Nf6
Philidor Defence|e4 e5 Nf3 d6
Ruy Lopez|e4 e5 Nf3 Nc6 Bb5
Ruy Lopez, Morphy Defence|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O
Ruy Lopez, Exchange Variation|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6
Ruy Lopez, Berlin Defence|e4 e5 Nf3 Nc6 Bb5 Nf6
Ruy Lopez, Closed|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O
Italian Game|e4 e5 Nf3 Nc6 Bc4
Italian Game, Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5
Italian Game, Giuoco Pianissimo|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3
Two Knights Defence|e4 e5 Nf3 Nc6 Bc4 Nf6
Two Knights, Knight Attack|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5
Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
Scotch Game|e4 e5 Nf3 Nc6 d4 exd4 Nxd4
Scotch Game, Classical|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5
Four Knights Game|e4 e5 Nf3 Nc6 Nc3 Nf6
Vienna Game|e4 e5 Nc3
Vienna Game, Vienna Gambit|e4 e5 Nc3 Nf6 f4
King's Gambit|e4 e5 f4
King's Gambit Accepted|e4 e5 f4 exf4
Bishop's Opening|e4 e5 Bc4
Sicilian Defence|e4 c5
Sicilian Defence, Open|e4 c5 Nf3 d6 d4 cxd4 Nxd4
Sicilian, Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Sicilian, Dragon|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
Sicilian, Classical|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6
Sicilian, Taimanov|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6
Sicilian, Sveshnikov|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5
Sicilian, Rossolimo Attack|e4 c5 Nf3 Nc6 Bb5
Sicilian, Alapin Variation|e4 c5 c3
Sicilian, Closed|e4 c5 Nc3
French Defence|e4 e6
French, Main Line|e4 e6 d4 d5
French, Advance Variation|e4 e6 d4 d5 e5 c5 c3
French, Exchange Variation|e4 e6 d4 d5 exd5 exd5
French, Tarrasch Variation|e4 e6 d4 d5 Nd2
French, Winawer Variation|e4 e6 d4 d5 Nc3 Bb4
French, Classical Variation|e4 e6 d4 d5 Nc3 Nf6
Caro-Kann Defence|e4 c6
Caro-Kann, Main Line|e4 c6 d4 d5
Caro-Kann, Advance Variation|e4 c6 d4 d5 e5 Bf5
Caro-Kann, Exchange Variation|e4 c6 d4 d5 exd5 cxd5
Caro-Kann, Classical Variation|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5
Scandinavian Defence|e4 d5
Scandinavian, Main Line|e4 d5 exd5 Qxd5 Nc3 Qa5
Pirc Defence|e4 d6 d4 Nf6 Nc3 g6
Modern Defence|e4 g6
Alekhine's Defence|e4 Nf6
Queen's Gambit|d4 d5 c4
Queen's Gambit Declined|d4 d5 c4 e6 Nc3 Nf6
Queen's Gambit Accepted|d4 d5 c4 dxc4
Slav Defence|d4 d5 c4 c6 Nf3 Nf6
Semi-Slav Defence|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6
Queen's Gambit, Exchange Variation|d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5
London System|d4 d5 Bf4
London System|d4 d5 Nf3 Nf6 Bf4
London System|d4 Nf6 Bf4
Indian Defence|d4 Nf6
Indian Defence|d4 Nf6 c4
King's Indian Defence|d4 Nf6 c4 g6 Nc3 Bg7
King's Indian, Classical|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O
Grünfeld Defence|d4 Nf6 c4 g6 Nc3 d5
Nimzo-Indian Defence|d4 Nf6 c4 e6 Nc3 Bb4
Queen's Indian Defence|d4 Nf6 c4 e6 Nf3 b6
Catalan Opening|d4 Nf6 c4 e6 g3 d5 Bg2
Benoni Defence|d4 Nf6 c4 c5 d5 e6
Dutch Defence|d4 f5
English, Reversed Sicilian|c4 e5
English, Symmetrical|c4 c5
Réti Opening, Main Line|Nf3 d5 c4
King's Indian Attack|Nf3 d5 g3 Nf6 Bg2`.split('\n').map(l => { const [name, m] = l.split('|'); return { name, san: m.split(' ') }; });
for (const o of OPENINGS) { const g = new Chess(); o.uci = o.san.map(s => g.move(s).lan); }
function bookNext(ucis) {
  return OPENINGS.filter(o => o.uci.length > ucis.length && ucis.every((u, i) => u === o.uci[i])).map(o => o.uci[ucis.length]);
}
/* {name, plies in book} for a game from the normal start */
function openingOf(ucis) {
  let best = null, book = 0;
  for (const o of OPENINGS) {
    let i = 0; while (i < o.uci.length && o.uci[i] === ucis[i]) i++;
    book = Math.max(book, i);
    if (i === o.uci.length && (!best || i > best.uci.length)) best = o;
  }
  return { name: best ? best.name : '', book };
}

/* ---------- board geometry used by explanations ---------- */
const sq = (f, r) => FILES[f] + (r + 1);
function boardMap(fen) {
  const m = {}; let r = 7, f = 0;
  for (const c of fen.split(' ')[0]) {
    if (c === '/') { r--; f = 0; } else if (/\d/.test(c)) f += +c;
    else { m[sq(f, r)] = { type: c.toLowerCase(), color: c === c.toLowerCase() ? 'b' : 'w' }; f++; }
  }
  return m;
}
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
function reach(m, s, asPiece) {           // squares a piece on s attacks
  const p = asPiece || m[s], f = FILES.indexOf(s[0]), r = +s[1] - 1, out = [];
  const add = (a, b) => { if (a >= 0 && a < 8 && b >= 0 && b < 8) { out.push(sq(a, b)); return !m[sq(a, b)]; } return false; };
  if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; add(f - 1, r + d); add(f + 1, r + d); }
  else if (p.type === 'n') KN.forEach(([a, b]) => add(f + a, r + b));
  else if (p.type === 'k') [...DIAG, ...ORTH].forEach(([a, b]) => add(f + a, r + b));
  else [...(p.type !== 'r' ? DIAG : []), ...(p.type !== 'b' ? ORTH : [])].forEach(([a, b]) => { for (let i = 1; add(f + a * i, r + b * i); i++); });
  return out;
}
const attackersOf = (m, s, c) => Object.keys(m).filter(k => m[k].color === c && reach(m, k).includes(s));
/* what `c` wins by capturing on s, both sides recapturing with the cheapest piece */
function see(m, s, c) {
  const t = m[s]; if (!t) return 0;
  const a = attackersOf(m, s, c).sort((x, y) => VAL[m[x].type] - VAL[m[y].type])[0]; if (!a) return 0;
  const n = { ...m, [s]: m[a] }; delete n[a];
  return Math.max(0, VAL[t.type] - see(n, s, other(c)));
}
function pinnedBy(m, s) {                  // slider on s pinning a piece to the enemy king
  const p = m[s], f = FILES.indexOf(s[0]), r = +s[1] - 1; if (!'brq'.includes(p.type)) return null;
  for (const [a, b] of [...(p.type !== 'r' ? DIAG : []), ...(p.type !== 'b' ? ORTH : [])]) {
    let first = null;
    for (let i = 1; i < 8; i++) {
      const x = f + a * i, y = r + b * i; if (x < 0 || x > 7 || y < 0 || y > 7) break;
      const q = m[sq(x, y)]; if (!q) continue;
      if (q.color === p.color) break;
      if (!first) { if (q.type === 'k') break; first = sq(x, y); } else { if (q.type === 'k') return first; break; }
    }
  }
  return null;
}
const material = m => Object.values(m).reduce((t, p) => t + (p.type === 'k' ? 0 : (p.color === 'w' ? 1 : -1) * VAL[p.type]), 0);
const toMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const listAnd = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function pvSan(fen, pv, n = 6) { const g = new Chess(fen), out = []; for (const u of pv.slice(0, n)) { try { out.push(g.move(toMove(u)).san); } catch (e) { break; } } return out; }

/* Plain-English reasons for one move. Every sentence is computed from the position, never guessed.
   after: engine line for the position after the move (optional) -> adds the follow-up idea. */
function explain(fen, uci, after, prev) {
  const g = new Chess(fen); let mv; try { mv = g.move(toMove(uci)); } catch (e) { return []; }
  const A = boardMap(fen), B = boardMap(g.fen()), me = mv.color, op = other(me), out = [];
  const P = NAME[mv.piece], phase = Object.values(B).filter(p => !'pk'.includes(p.type)).length;
  if (g.isCheckmate()) return ['It is checkmate.'];
  if (g.isStalemate()) return ['It is stalemate, so the game is a draw.'];
  const castle = mv.san.startsWith('O-O');
  const hangs = castle ? 0 : see(B, mv.to, op);
  if (castle) out.push('It castles: the king gets safer and the rook joins the game.');
  if (mv.promotion) out.push(`It promotes the pawn to a ${NAME[mv.promotion]}.`);
  if (mv.captured) {
    const v = VAL[mv.captured], net = v - hangs, cap = NAME[mv.captured];
    if (prev && prev.captured && prev.to === mv.to) out.push(`It recaptures on ${mv.to}, taking back the ${cap}.`);
    else if (net >= 80 && hangs === 0) out.push(`It wins a ${cap}${attackersOf(A, mv.to, op).length ? '' : ' that nobody was defending'}.`);
    else if (net >= 80) out.push(`It wins material: a ${cap} for a ${P}.`);
    else if (net > -80 && Math.abs(v - VAL[mv.piece]) > 80) out.push(`It starts an exchange on ${mv.to} that comes out about even.`);
    else if (net > -80) out.push(mv.captured === mv.piece ? `It trades ${cap}s.` : `It trades a ${P} for a ${cap}.`);
    else out.push(`It gives up the ${P} for a ${cap}.`);
  }
  const mine = B[mv.to] ? reach(B, mv.to) : [];
  if (g.inCheck()) {
    const k = Object.keys(B).find(s => B[s].type === 'k' && B[s].color === op);
    out.push(mine.includes(k) ? 'It gives check, so the reply is forced.' : 'It opens a discovered check.');
  }
  // saved from danger
  const danger = castle ? 0 : see(A, mv.from, op);
  if (danger >= 100 && hangs === 0 && !mv.captured) out.push(`It moves the ${P} out of danger on ${mv.from}.`);
  // threats that were not there before
  const tg = Object.keys(B).filter(s => B[s].color === op && B[s].type !== 'k' && see(B, s, me) >= 100 && !(A[s] && see(A, s, me) >= 100));
  const direct = tg.filter(s => mine.includes(s)), withK = g.inCheck() && mine.some(s => B[s] && B[s].type === 'k' && B[s].color === op);
  const nm = s => `the ${NAME[B[s].type]} on ${s}`;
  if (withK && direct.length && direct.every(s => B[s].type === 'p')) out.push(`It also attacks ${listAnd(direct.slice(0, 2).map(nm))}.`);
  else if (hangs === 0 && direct.length + (withK ? 1 : 0) >= 2) out.push(`${withK || direct.some(s => B[s].type !== 'p') ? 'It is a fork: it' : 'It'} attacks ${listAnd([...(withK ? ['the king'] : []), ...direct.map(nm)])} at the same time.`);
  else if (tg.length && hangs === 0) out.push(`It threatens ${listAnd(tg.slice(0, 2).map(nm))}.`);
  const pin = castle ? null : pinnedBy(B, mv.to);
  if (pin && B[pin].type !== 'p' && !(A[mv.from] && pinnedBy(A, mv.from) === pin)) out.push(`It pins ${nm(pin)} to the king.`);
  // friends it protects
  const saved = Object.keys(B).filter(s => s !== mv.to && B[s].color === me && B[s].type !== 'k' && A[s] && A[s].color === me && see(A, s, op) >= 100 && see(B, s, op) === 0);
  if (saved.length && !castle) {
    const gone = mv.captured ? saved.filter(s => A[mv.to] && reach(A, mv.to).includes(s)) : [], held = saved.filter(s => !gone.includes(s));
    if (gone.length) out.push(`It removes the piece that was attacking ${listAnd(gone.slice(0, 2).map(nm))}.`);
    if (held.length) out.push(`It protects ${listAnd(held.slice(0, 2).map(nm))}.`);
  }
  // quiet strategy
  const home = me === 'w' ? '1' : '8', rank = me === 'w' ? +mv.to[1] : 9 - mv.to[1];
  if (out.length < 2) {
    if ('nb'.includes(mv.piece) && mv.from[1] === home && phase > 8) {
      const c = mine.filter(s => ['d4', 'e4', 'd5', 'e5'].includes(s));
      out.push(`It develops the ${P}${c.length ? ` and watches the centre (${listAnd(c)})` : ''}.`);
    } else if (mv.piece === 'p') {
      const f = FILES.indexOf(mv.to[0]);
      const passed = !Object.keys(B).some(s => B[s].type === 'p' && B[s].color === op && Math.abs(FILES.indexOf(s[0]) - f) <= 1 && (me === 'w' ? s[1] > mv.to[1] : s[1] < mv.to[1]));
      if (passed && rank >= 5) out.push(`It pushes a passed pawn, now ${8 - rank} ${8 - rank === 1 ? 'step' : 'steps'} from promoting.`);
      else if (['d4', 'e4', 'd5', 'e5'].includes(mv.to)) out.push('It takes space in the centre.');
      else if (['c4', 'f4', 'c5', 'f5'].includes(mv.to) && phase > 8) out.push('It fights for the centre from the side.');
      const opened = Object.keys(B).filter(s => B[s].color === me && 'bq'.includes(B[s].type) && s[1] === home && A[s] && reach(B, s).length > reach(A, s).length + 1);
      if (opened.length && phase > 10) out.push(`It opens a path for the ${listAnd([...new Set(opened.map(s => NAME[B[s].type]))])}.`);
    } else if (mv.piece === 'r' && !Object.keys(B).some(s => s[0] === mv.to[0] && B[s].type === 'p' && B[s].color === me)) {
      out.push(Object.keys(B).some(s => s[0] === mv.to[0] && B[s].type === 'p') ? `It puts the rook on the half-open ${mv.to[0]}-file.` : `It takes the open ${mv.to[0]}-file.`);
    } else if (mv.piece === 'k' && phase <= 4 && !castle) {
      const cd = s => Math.max(Math.abs(FILES.indexOf(s[0]) - 3.5), Math.abs(s[1] - 4.5));
      if (cd(mv.to) < cd(mv.from)) out.push('It brings the king toward the centre, where it is strong in the endgame.');
    }
  }
  if (!out.length && !castle) {
    const a = reach(A, mv.from).length, b = mine.length;
    out.push(b > a && mv.piece !== 'k' ? `It makes the ${P} more active: it now covers ${b} squares instead of ${a}.` : mv.piece === 'p' ? 'It is a quiet pawn move that controls nearby squares.' : `It is a quiet move that repositions the ${P}.`);
  }
  if (hangs >= 100 && !mv.captured && !g.inCheck()) out.push(`Note that the ${P} can be taken on ${mv.to}.`);
  if (after && after.pv && after.pv.length > 2 && out.length < 4) {
    const s = pvSan(g.fen(), after.pv, 3); if (s.length === 3) out.push(`Expected next: ${s[0]}, then ${s[1]}.`);
  }
  return out;
}

/* what a line wins or loses for `c`, measured where the captures stop */
function lineSwing(fen, pv, c) {
  const g = new Chess(fen), m0 = material(boardMap(fen)); let last = m0, quiet = 0;
  for (const u of pv.slice(0, 10)) {
    let mv; try { mv = g.move(toMove(u)); } catch (e) { break; }
    if (mv.captured || mv.promotion) quiet = 0; else { if (quiet === 0) last = material(boardMap(g.fen())); if (++quiet >= 2) break; }
  }
  return (last - m0) * (c === 'w' ? 1 : -1);
}
const worth = v => v >= 850 ? 'a queen' : v >= 450 ? 'a rook' : v >= 280 ? 'a piece' : v >= 180 ? 'about two pawns' : v >= 90 ? 'a pawn' : '';

/* ---------- review ---------- */
const KINDS = {
  brilliant: ['Brilliant', '!!', '#0f8f8a'], great: ['Great', '!', '#2f6fb3'], best: ['Best', '★', '#4f8a2f'], good: ['Good', '✓', '#7d9b6a'],
  book: ['Book', '≡', '#8d7355'], inaccuracy: ['Inaccuracy', '?!', '#c99a12'], mistake: ['Mistake', '?', '#d9741c'], blunder: ['Blunder', '??', '#c62f2b']
};
function terminalLine(g) { // a finished position needs no engine
  if (g.isCheckmate()) return { mate: g.turn() === 'w' ? -1 : 1, cp: null, pv: [], over: g.turn() === 'w' ? '0–1' : '1–0' };
  if (g.isDraw()) return { cp: 0, mate: null, pv: [], over: '½–½' };
  return null;
}
/* judge a move given engine lines before it (2 best) and after it */
function judge(fen, mv, before, after, inBook, prev) {
  const c = fen.split(' ')[1], sg = x => c === 'w' ? x : 100 - x;
  const wb = sg(winPct(before[0])), wa = sg(winPct(after)), isBest = before[0].pv[0] === mv.uci;
  const drop = isBest ? 0 : Math.max(0, wb - wa);
  let kind;
  if (inBook && drop < 10) kind = 'book';
  else if (isBest || drop < 1.5) {
    kind = 'best';
    const g = new Chess(fen), m = g.move(toMove(mv.uci)), B = boardMap(g.fen());
    const second = before[1] ? sg(winPct(before[1])) : null;
    const sac = !m.san.startsWith('O-O') && m.piece !== 'p' && m.piece !== 'k' ? see(B, m.to, other(c)) - (m.captured ? VAL[m.captured] : 0) : 0;
    const recapture = prev && prev.captured && prev.to === m.to;
    if (sac >= 200 && !g.isCheckmate() && wa >= 45 && (second === null || second < 92)) kind = 'brilliant';
    else if (isBest && second !== null && wb - second >= 12 && !recapture && wa >= 35) kind = 'great';
  } else kind = drop < 5 ? 'good' : drop < 10 ? 'inaccuracy' : drop < 20 ? 'mistake' : 'blunder';
  const against = l => l.mate !== null && l.mate !== undefined && (l.mate > 0) !== (c === 'w');
  if (!isBest && against(after) && !against(before[0]) && ['good', 'inaccuracy', 'best', 'book'].includes(kind)) kind = 'mistake';
  return { kind, drop, acc: clamp(103.1668 * Math.exp(-0.04354 * drop) - 3.1669, 0, 100) };
}
function accuracy(list) {
  if (!list.length) return null;
  const mean = list.reduce((a, b) => a + b, 0) / list.length, har = list.length / list.reduce((a, b) => a + 1 / Math.max(b, 5), 0);
  return Math.round((mean + har) / 2);
}

/* ---------- a move in plain words ---------- */
function words(fen, uci) {
  const g = new Chess(fen), m = g.move(toMove(uci)), t = m.san[m.san.length - 1];
  const base = m.san.startsWith('O-O-O') ? 'castle queenside' : m.san.startsWith('O-O') ? 'castle kingside'
    : `${NAME[m.piece]} ${m.captured ? `takes the ${NAME[m.captured]} on` : 'to'} ${m.to}${m.promotion ? `, becoming a ${NAME[m.promotion]}` : ''}`;
  return base + (t === '#' ? ', checkmate' : t === '+' ? ', check' : '');
}
const isMateFor = (l, c) => l.mate !== null && l.mate !== undefined && (l.mate > 0) === (c === 'w');

/* ---------- what each kind of mistake teaches ---------- */
const THEMES = {
  mated: ['Checkmate allowed', 'Before every move, look at your own king first. Ask: does my opponent have a check next move, and where would my king go?'],
  missmate: ['Checkmate missed', 'When their king is open, look at every check you have before any other move. Checks leave the fewest replies.'],
  hangmove: ['Moved a piece where it could be taken', 'Before you let go of a piece, look at the square it lands on. Count who attacks it and who defends it.'],
  ignored: ['Left an attacked piece alone', 'After each move by your opponent, ask: what does that attack? Save that piece first, or make a bigger threat.'],
  unguard: ['Took away a defender', 'A piece may be guarding something. Before you move it, check what it was protecting.'],
  tactic: ['Walked into a tactic', 'Look one step further: after your move, check every capture and every check your opponent has.'],
  misswin: ['Missed a chance to win material', 'Before a quiet move, look at all your captures, even ones that seem strange. Free pieces decide most games.'],
  stale: ['Let a won game become a draw', 'When you are far ahead, make sure your opponent still has a legal move after yours.'],
  threat: ['Allowed a strong threat', 'After your move, imagine it is your opponent\'s turn. Can one move attack two of your pieces, or something you cannot defend?'],
  opening: ['Lost time in the opening', 'In the first ten moves: take the centre, bring out knights and bishops, castle. Move each piece once.'],
  plan: ['Let the position get worse', 'When nothing is under attack, find your worst placed piece and improve it. First check what your opponent wants.']
};

/* A lesson for a wrong move, spoken to the player who made it. */
function lesson(fen, mv, before, after, prev, moveNo) {
  const c = fen.split(' ')[1], op = other(c), g = new Chess(fen), m = g.move(toMove(mv.uci));
  const A = boardMap(fen), B = boardMap(g.fen()), why = []; let theme = 'plan';
  const best = before[0].pv[0], reply = after.pv[0], rs = reply ? pvSan(g.fen(), [reply], 1)[0] : '', rw = reply ? words(g.fen(), reply) : '';
  const played = (m.captured ? VAL[m.captured] : 0) + (reply ? lineSwing(g.fen(), after.pv, c) : 0), could = lineSwing(fen, before[0].pv, c);
  const how = reply ? explain(g.fen(), reply, null, m) : [];
  if (isMateFor(after, op)) {
    theme = 'mated'; const n = Math.abs(after.mate);
    why.push(n === 1 ? `It lets your opponent checkmate you at once with ${rs} (${rw}).` : `Your opponent can now force checkmate in ${n} moves. It starts with ${rs} (${rw}).`);
  } else if (g.isGameOver() && !g.isCheckmate()) { theme = 'stale'; why.push('It ends the game as a draw, and you were better.');
  } else if (isMateFor(before[0], c) && !isMateFor(after, c)) {
    theme = 'missmate'; const n = Math.abs(before[0].mate);
    why.push(n === 1 ? 'You had checkmate in one move and missed it.' : `You had a forced checkmate in ${n} moves and missed it.`);
  } else if (played <= -90 && could - played >= 90) {
    const r = new Chess(g.fen()).move(toMove(reply)), nm = s => `${NAME[B[s].type]} on ${s}`;
    if (r.captured && B[r.to]) {
      const s = r.to, by = `${rs} (${rw})`;
      if (s === m.to) { theme = m.captured ? 'tactic' : 'hangmove'; why.push(m.captured ? `You take the ${NAME[m.captured]}, but your opponent takes back with ${by}.` : `Your ${NAME[m.piece]} is not safe on ${s}. Your opponent takes it with ${by}.`); }
      else if (see(A, s, op) >= 90) { theme = 'ignored'; why.push(`Your ${nm(s)} was already under attack, and this move does not save it. Your opponent takes it with ${by}.`); }
      else if (see(B, s, op) >= 90) { theme = 'unguard'; why.push(`After this move your ${nm(s)} can be taken: ${by}.`); }
      else { theme = 'tactic'; why.push(`Your opponent has a strong capture: ${by}.`); }
    } else { theme = 'tactic'; why.push(`Nothing is taken at once, but ${rs} (${rw}) is strong. ${how[0] || ''}`.trim()); }
    why.push(`When the captures stop, you are down ${worth(-played)} from this.`);
  } else if (could >= 90 && could - played >= 90) {
    theme = 'misswin'; why.push(`You could have won ${worth(could - Math.max(0, played))} here, and this move lets it go.`);
  } else {
    const idle = m.piece === 'q' || m.piece === 'k' || (m.piece === 'p' && 'abgh'.includes(m.from[0])) || ('nb'.includes(m.piece) && m.from[1] !== (c === 'w' ? '1' : '8'));
    theme = /at the same time|threatens|attacks|pins/.test(how[0] || '') ? 'threat' : moveNo <= 10 && idle && !m.captured && !/takes/.test(rw) ? 'opening' : 'plan';
    why.push('It does not lose a piece, but it makes your position worse.');
    if (reply) why.push(`Your opponent's best answer is ${rs} (${rw}). ${how[0] || ''}`.trim());
  }
  return { theme, why, best, bestSan: pvSan(fen, [best], 1)[0], bestWords: words(fen, best), bestWhy: explain(fen, best, null, prev).filter(x => !x.startsWith('Note that')).slice(0, 3) };
}

/* ---------- opening ideas, matched by the start of the name ---------- */
const IDEAS = [
  ['Italian Game', 'White points the bishop at f7, the weakest square near Black\'s king. Both sides castle early, then fight over the d4 push.'],
  ['Two Knights', 'Black attacks e4 at once. White can go for f7 with Ng5, or play quietly with d3.'],
  ['Evans', 'White gives a pawn to win time, then builds a big centre with c3 and d4 and attacks fast.'],
  ['Ruy Lopez', 'White attacks the knight that guards e5. The plan is slow pressure: castle, c3, then d4.'],
  ['Scotch', 'White opens the centre right away. Pieces come out quickly and both kings should castle soon.'],
  ['Four Knights', 'Everyone develops knights first. It is solid and even, and the fight starts when someone plays d4 or Bb5.'],
  ['Vienna', 'White brings the knight out first so that the f-pawn is free to push to f4 and attack.'],
  ['King\'s Gambit', 'White offers a pawn to open the f-file and attack f7. It is sharp, and White\'s own king can be in danger.'],
  ['Petrov', 'Black copies White and attacks e4. After taking e5, White should chase the knight before grabbing more.'],
  ['Philidor', 'Black guards e5 with a pawn. It is solid but blocks the bishop, so White takes space with d4.'],
  ['Sicilian', 'Black trades a side pawn for a centre pawn. White gets faster pieces and attacks the king, Black plays on the c-file.'],
  ['French', 'Black builds a wall on e6 and d5, then hits White\'s centre with c5. The bishop on c8 is Black\'s problem piece.'],
  ['Caro-Kann', 'Black backs up d5 with the c-pawn. It is very solid, and the c8 bishop can get out before e6.'],
  ['Scandinavian', 'Black attacks e4 at once. White wins time by attacking the queen when it takes back on d5.'],
  ['Pirc', 'Black lets White build a big centre, then attacks it with the g7 bishop and pawn pushes.'],
  ['Modern', 'Black lets White build a big centre, then attacks it with the g7 bishop and pawn pushes.'],
  ['Alekhine', 'Black invites White\'s pawns to chase the knight, then attacks those pawns later.'],
  ['Queen\'s Gambit Accepted', 'Black takes the c4 pawn but rarely keeps it. White gets the centre with e3 or e4 and takes the pawn back.'],
  ['Queen\'s Gambit', 'White offers the c-pawn to pull Black\'s d5 pawn away. Black usually holds the centre with e6 or c6.'],
  ['Slav', 'Black holds d5 with c6 and keeps the c8 bishop free to come out.'],
  ['Semi-Slav', 'Black builds a very solid triangle of pawns on c6, d5 and e6, then looks for c5 or e5.'],
  ['London', 'White gets the bishop to f4, then e3, c3, Nf3 and Bd3. The same setup works against almost anything.'],
  ['King\'s Indian Defence', 'Black gives White the centre, castles, then strikes back with e5 and attacks on the king\'s side.'],
  ['King\'s Indian, Classical', 'Black gives White the centre, castles, then strikes back with e5 and attacks on the king\'s side.'],
  ['King\'s Indian Attack', 'White castles behind a g2 bishop first, then plays d3, Nbd2 and e4.'],
  ['Grünfeld', 'Black lets White build a big centre, then attacks it with the g7 bishop and c5.'],
  ['Nimzo', 'Black pins the knight on c3 to stop e4, and is happy to trade bishop for knight to damage White\'s pawns.'],
  ['Queen\'s Indian', 'Black controls e4 from far away with a bishop on b7.'],
  ['Catalan', 'White\'s g2 bishop presses on d5 and the queen\'s side for the whole game.'],
  ['Benoni', 'Black lets White have space, then plays on the queen\'s side with b5 and uses the open e-file.'],
  ['Dutch', 'Black takes control of e4 with the f-pawn and aims for a king\'s side attack. The king gets a little open.'],
  ['English', 'White controls d5 from the side with the c-pawn, often with a bishop on g2.'],
  ['Réti', 'White waits with the centre pawns and attacks d5 from the sides.'],
  ['Bishop\'s', 'White aims at f7 early and keeps the f-pawn free to push.'],
  ['King\'s', 'White opens lines for the queen and bishop. Next come Nf3, a bishop move, and castling.'],
  ['Queen\'s Pawn', 'White takes the centre with a pawn the queen already guards. c4 or Bf4 usually follows.'],
  ['Indian', 'Black stops e4 with the knight and waits to choose a setup.']
];
const ideaOf = n => (IDEAS.find(([k]) => n.startsWith(k)) || [])[1] || '';

/* ---------- what a move does, for the arrows and their icons ---------- */
const TACTICS = { mate: 'Checkmate', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discover: 'Discovered check', free: 'Free to take', promote: 'Promotion', shield: 'Protects' };
function skewered(m, s) { // slider hits a big piece with a smaller one behind it
  const p = m[s], f = FILES.indexOf(s[0]), r = +s[1] - 1; if (!p || !'brq'.includes(p.type)) return null;
  for (const [a, b] of [...(p.type !== 'r' ? DIAG : []), ...(p.type !== 'b' ? ORTH : [])]) {
    let first = null;
    for (let i = 1; i < 8; i++) {
      const x = f + a * i, y = r + b * i; if (x < 0 || x > 7 || y < 0 || y > 7) break; const t = sq(x, y), q = m[t]; if (!q) continue;
      if (q.color === p.color) break;
      if (!first) { if (VAL[q.type] <= VAL[p.type]) break; first = t; } else { if (q.type !== 'p' && VAL[q.type] < VAL[m[first].type]) return [first, t]; break; }
    }
  }
  return null;
}
/* {kind, arrows: [[from, to, 'good' | 'bad']]} for a move; kind may be null */
function idea(fen, uci, prev) {
  const g = new Chess(fen), m = g.move(toMove(uci)), A = boardMap(fen), B = boardMap(g.fen()), me = m.color, op = other(me), to = m.to;
  const king = Object.keys(B).find(s => B[s].type === 'k' && B[s].color === op), hits = reach(B, to), safe = see(B, to, op) === 0;
  if (g.isCheckmate()) return { kind: 'mate', arrows: hits.includes(king) ? [[to, king, 'good']] : [] };
  if (m.promotion) return { kind: 'promote', arrows: [] };
  if (m.san.startsWith('O-O')) return { kind: null, arrows: [] };
  const aims = hits.filter(s => B[s] && B[s].color === op && (s === king || see(B, s, me) >= 100));
  if (safe && aims.length > 1 && aims.some(s => B[s].type !== 'p')) return { kind: 'fork', arrows: aims.sort((x, y) => VAL[B[y].type] - VAL[B[x].type]).slice(0, 3).map(s => [to, s, 'good']) };
  if (g.inCheck() && !hits.includes(king)) { const d = attackersOf(B, king, me)[0]; return { kind: 'discover', arrows: d ? [[d, king, 'good']] : [] }; }
  const sk = safe && skewered(B, to); if (sk) return { kind: 'skewer', arrows: [[to, sk[1], 'good']] };
  const pin = safe && pinnedBy(B, to); if (pin && B[pin].type !== 'p') return { kind: 'pin', arrows: [[to, king, 'good']] };
  if (m.captured && safe && !(prev && prev.captured && prev.to === to) && !attackersOf(A, to, op).length) return { kind: 'free', arrows: [] };
  const saved = Object.keys(B).filter(s => s !== to && B[s].color === me && B[s].type !== 'k' && A[s] && A[s].color === me && see(A, s, op) >= 100 && see(B, s, op) === 0 && hits.includes(s));
  if (saved.length) { const s = saved[0], by = attackersOf(B, s, op)[0]; return { kind: 'shield', arrows: [...(by ? [[by, s, 'bad']] : []), [to, s, 'good']] }; }
  if (aims.length && safe) return { kind: null, arrows: aims.slice(0, 2).map(s => [to, s, 'good']) };
  if ('nb'.includes(m.piece) && m.from[1] === (me === 'w' ? '1' : '8')) return { kind: null, arrows: hits.filter(s => ['d4', 'e4', 'd5', 'e5'].includes(s)).slice(0, 2).map(s => [to, s, 'good']) };
  return { kind: null, arrows: [] };
}

/* ---------- opening habits, checked over your first ten moves ---------- */
function principles(fens, mv, me) {
  const mine = mv.map((m, i) => i).filter(i => fens[i].split(' ')[1] === me).slice(0, 10), n = mine.length, out = [], op = other(me), home = me === 'w' ? '1' : '8';
  if (n < 5) return out;
  const c = mine.slice(0, 4).some(i => ['d4', 'e4', 'd5', 'e5'].includes(mv[i].uci.slice(2, 4)) && /^[a-h]/.test(mv[i].san));
  out.push({ ok: c, t: c ? 'You put a pawn in the centre early.' : 'You did not put a pawn in the centre in your first 4 moves.', i: c ? null : mine[3] });
  const q = mine.slice(0, 6).find(i => mv[i].san[0] === 'Q' && !mv[i].captured);
  out.push({ ok: q === undefined, t: q === undefined ? 'You kept the queen home early on.' : `You brought the queen out early with ${mv[q].san}. Smaller pieces can chase it.`, i: q === undefined ? null : q });
  const moved = new Set(); let twice;
  for (const i of mine.slice(0, 8)) {
    const a = mv[i].uci.slice(0, 2), b = mv[i].uci.slice(2, 4), p = boardMap(fens[i]);
    if ('nb'.includes(p[a].type)) { if (moved.has(a) && !mv[i].captured && see(p, a, op) < 100 && twice === undefined) twice = i; moved.delete(a); moved.add(b); }
  }
  out.push({ ok: twice === undefined, t: twice === undefined ? 'You did not waste time moving one piece again and again.' : `You moved the same piece twice with ${mv[twice].san} while others were still at home.`, i: twice === undefined ? null : twice });
  if (n === 10) {
    const last = mine[9], B = boardMap(fens[last + 1]), left = ['b', 'g', 'c', 'f'].filter(f => { const x = B[f + home]; return x && x.color === me && x.type === ('bg'.includes(f) ? 'n' : 'b'); }).length;
    out.push({ ok: left < 2, t: left < 2 ? 'You got your knights and bishops out.' : `After 10 moves, ${left} of your knights and bishops were still at home.`, i: left < 2 ? null : last });
    const k = mine.some(i => mv[i].san.startsWith('O-O'));
    out.push({ ok: k, t: k ? 'You castled in time.' : 'You had not castled by move 10, so your king stayed in the middle.', i: k ? null : last });
  }
  return out;
}
