/* פשיטא: the core logic with no screen, no storage and no browser in it, so node can load it (tests/unit): day numbers and
   the study streak, one review of an entry (FSRS with the Leitner stages kept), the scoring of "איפה בגמרא?", and reading a
   backup file. state.js, locator.js and settings.js call these; they never touch the page themselves.
   No imports: a module with none runs before the modules that use it, so it never breaks the order of the others */

/* ---------- days ---------- */
/* the local day of a date as a whole number (days since 1.1.1970 by the clock of the device): one number a calendar day */
function dayNum(d) { return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
/* the days of study of a state from before 1.13, which kept no list: the day each entry was first learned (f) and the day
   of its last review (ls) */
function seedStudyDays(prog) {
  const set = new Set();
  Object.values(prog || {}).forEach(p => { if (p && Number.isInteger(p.f)) set.add(p.f); if (p && Number.isInteger(p.ls)) set.add(p.ls); });
  return [...set].sort((a, b) => a - b).slice(-800);
}
/* adds a day to a sorted list of day numbers, once, keeping the last 800; returns the same list */
function addDay(list, d) {
  if (list.indexOf(d) < 0) { list.push(d); list.sort((a, b) => a - b); if (list.length > 800) list.splice(0, list.length - 800); }
  return list;
}
/* a run of days in a row: the current one (counting back from today t, or from yesterday while today is still open) and the longest */
function dayRunsAt(days, t) {
  const s = new Set(days); let cur = 0, d = s.has(t) ? t : t - 1;
  while (s.has(d)) { cur++; d--; }
  let best = 0, run = 0, prev = null;
  [...s].sort((a, b) => a - b).forEach(x => { run = prev !== null && x === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  return { cur, best };
}

/* ---------- spaced study ---------- */
const INTERVALS = [0, 1, 3, 7, 14, 30, 60];
const KNOWN_BOX = 4, KNOWN_RUN = 3, MAX_IVL = 180;
const r2 = x => Math.round(x * 100) / 100;
/* the FSRS state of an entry saved by an older version (or marked known, or begun), made from its Leitner stage.
   t: today's day number; F: the engine (www/fsrs.js), or null where it is missing */
function fsrsState(p, t, F) {
  if (!F || !p || (p.s > 0 && p.df >= 1 && p.df <= 10 && Number.isInteger(p.ls))) return p;
  const c = F.fromLeitner(p.b, p.x, p.n); p.s = r2(c.s); p.df = r2(c.d); if (!(p.ls <= t)) delete p.ls;
  if (!Number.isInteger(p.ls)) p.ls = Number.isInteger(p.d) ? Math.max(p.f || 0, p.d - INTERVALS[Math.min(6, Math.max(0, p.b | 0))]) : t;
  return p;
}
/* one answer about an entry: p is its record (changed in place and returned), ok whether it was right, recall whether it was a
   free recall (a turned card), t today's day number, F the engine, mode the study mode ('mcq' needs no free recall for known).
   r counts the rounds in a row (one a day at most) in which the entry was remembered; at three it becomes known, provided one
   of them was a free recall. A miss sets the count back to zero. The stage b (0 to 6) and the due day d follow the interval,
   so every screen and older backups go on working */
function gradeProg(p, ok, recall, t, F, mode) {
  const first = !(p.s > 0) && !p.n, wasKnown = p.b >= KNOWN_BOX;
  p.n++;
  if (F) {
    const c = first ? F.next(null, 0, ok ? 3 : 1) : (fsrsState(p, t, F), F.next({ s: p.s, d: p.df }, t - p.ls, ok ? 3 : 1));
    p.s = r2(c.s); p.df = r2(c.d); p.ls = t;
  }
  if (ok) {
    if (p.rd !== t) { p.r = (p.r || 0) + 1; p.rd = t; }
    if (recall) p.fr = 1;
    let ivl, b;
    if (F) { ivl = F.interval(p.s, 0.9, MAX_IVL); b = Math.max(p.b, F.boxOf(ivl)); }
    else { b = Math.min(p.b + 1, 6); ivl = INTERVALS[b]; }
    const needRecall = !F || mode !== 'mcq';
    if (needRecall && !wasKnown && !p.fr && b >= KNOWN_BOX) { b = KNOWN_BOX - 1; ivl = Math.min(ivl, INTERVALS[b]); }
    if (needRecall && p.r >= KNOWN_RUN && p.fr && b < KNOWN_BOX) { b = KNOWN_BOX; ivl = Math.max(ivl, INTERVALS[KNOWN_BOX]); if (F) p.s = Math.max(p.s, INTERVALS[KNOWN_BOX]); }
    p.b = b; p.d = t + ivl;
  }
  else { p.x++; p.b = Math.max(0, Math.min(p.b, 1) - 1); p.d = t; p.r = 0; p.rd = t; delete p.fr; }
  return p;
}

/* ---------- an answer given again (2.1.0) ---------- */
/* "הקודם" in a round shows the card before once more. Nothing changes until another answer is given; then the entry goes back to what
   it was before the first answer (answerOf), and the new answer is counted on that, so the card is counted once.
   ev.p[key], the moment of it, tells the cloud merge that the first answer does not count (sync.js) */
const copy = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
function answerOf(s, k) { return { k, prog: copy(s.prog[k]), miss: s.miss[k] }; }
/* was: answerOf before the first answer, with after: the record the first answer left. A record that is another one by now (a
   review on another device came in between) is not thrown away. ms: the moment now */
function takeBack(s, was, ms) {
  const k = was.k, on = was.miss !== undefined;
  if (same(s.prog[k], was.after)) { if (was.prog) s.prog[k] = copy(was.prog); else delete s.prog[k]; }
  if (!s.ev || typeof s.ev !== 'object') s.ev = {};
  if (s.miss[k] !== was.miss) { if (on) s.miss[k] = was.miss; else delete s.miss[k]; (s.ev.m = s.ev.m || {})[k] = on ? ms : -ms; }
  const p = s.ev.p = s.ev.p || {}; p[k] = Math.max(ms, (p[k] || 0) + 1);
}

/* ---------- the round of the daily study (2.0.5) ---------- */
/* one round holds at most 30 entries. The reviews that are due come first, the most urgent of them at the head, and new entries
   take the places that are left; what found no place simply waits for the next round (nothing about it is changed) */
const ROUND = 30;
/* how urgent a review is, the lowest first: the chance to remember the entry today, by FSRS. An entry that was begun and never
   answered (or added by hand) comes before all; one missed today was seen a moment ago (chance 1), so it comes last.
   Without the engine: the days left until the review, which are fewer the longer it is overdue. p is not changed */
function urgency(p, t, F) {
  if (!p.n) return -Infinity;
  if (!F) return p.d - t;
  const c = fsrsState(Object.assign({}, p), t, F);
  return F.retrievability(t - c.ls, c.s);
}
/* due and fresh: the entries that wait today, all of them; prog(e): the record of an entry. Equal ones keep the order they came in */
function dayRound(due, fresh, prog, t, F) {
  const q = due.map(e => [urgency(prog(e), t, F), e]).sort((a, b) => a[0] === b[0] ? 0 : a[0] < b[0] ? -1 : 1).slice(0, ROUND).map(x => x[1]);
  return { due: q, fresh: fresh.slice(0, ROUND - q.length) };
}

/* ---------- "איפה בגמרא?" ---------- */
/* 100 a passage: the exact page 100, one page off 85, two 70, three 55, further in the chapter 40; a wrong chapter next to
   the right one LOC_NEAR, any other chapter 0. Ten passages make 1,000 */
const LOC_N = 10, LOC_MAX = 1000, LOC_NEAR = 20;
function dafPts(dist) { return dist === 0 ? 100 : dist === 1 ? 85 : dist === 2 ? 70 : dist === 3 ? 55 : 40; }
function chapterPts(chosen, right) { return chosen === right ? null : Math.abs(chosen - right) === 1 ? LOC_NEAR : 0; }
/* the pages of chapter k: PEREKS is [name, first amud] per chapter; top holds the chapters that open at the top of an amud
   aleph, so the page before is the last page of the chapter before them; last is the last page of the tractate */
function chapterDafs(PEREKS, k, top, last) {
  const dn = a => Math.floor(a / 2) + 2, d0 = dn(PEREKS[k][1]);
  if (k + 1 >= PEREKS.length) return [d0, last];
  return [d0, dn(PEREKS[k + 1][1]) - (top.has(k + 1) ? 1 : 0)];
}
/* "עד דף X" in "איפה בגמרא?" is offered only once the learner's page range reaches at least the start of chapter 2 */
function locMineDaf(sc, perek1Amud) {
  const minDaf = Math.floor(perek1Amud / 2) + 2;
  return sc && sc.by === 'daf' && Number.isInteger(sc.d1) && sc.d1 >= minDaf ? sc.d1 : null;
}
function locPerekPassages(passages, pereks) {
  const set = new Set(pereks || []);
  return (passages || []).filter(p => set.has(p.pk - 1));
}

/* ---------- the Wordle of the day: score and statistics ---------- */
/* the colours of one guess against the answer, letter by letter: g in place, y elsewhere in the word, x not in it (a letter
   repeated in the guess is gold only as many times as the answer still holds it) */
function wdScore(g, ans) {
  const out = ['x', 'x', 'x', 'x', 'x'], left = {};
  for (let i = 0; i < 5; i++) { if (g[i] === ans[i]) out[i] = 'g'; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
  for (let i = 0; i < 5; i++) if (out[i] !== 'g' && left[g[i]]) { out[i] = 'y'; left[g[i]]--; }
  return out;
}
/* S.settings.wdStats (1.15): { played, won, dist: guesses 1 to 6 of the wins, best: fewest guesses in a win (0 none),
   last: the last day counted }. Daily games only, never the archive, and each day once. A state saved before 1.15 has only
   wdDays (the days won) and wdLast: the statistics start from them, so a veteran sees his wins at once (losses before 1.15
   were never kept). Returns a fresh object and never changes the settings */
const wdStatsZero = () => ({ played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0], best: 0, last: '' });
function wdStatsOf(st) {
  st = isObj(st) ? st : {};
  const w = st.wdStats;
  if (isObj(w)) {
    const o = wdStatsZero(), dist = Array.isArray(w.dist) ? w.dist : [];
    for (let i = 0; i < 6; i++) o.dist[i] = Math.max(0, Math.floor(+dist[i] || 0));
    o.played = Math.max(0, Math.floor(+w.played || 0)); o.won = Math.min(o.played, Math.max(0, Math.floor(+w.won || 0)));
    o.best = w.best >= 1 && w.best <= 6 ? Math.floor(w.best) : 0; o.last = typeof w.last === 'string' ? w.last : '';
    return o;
  }
  const o = wdStatsZero(), days = Array.isArray(st.wdDays) ? st.wdDays.filter(d => typeof d === 'string') : [], L = isObj(st.wdLast) ? st.wdLast : null;
  o.played = o.won = days.length;
  if (days.length) o.last = days.slice().sort().pop();
  if (L && typeof L.day === 'string') {
    if (L.won && L.n >= 1 && L.n <= 6 && days.indexOf(L.day) >= 0) { o.dist[L.n - 1]++; o.best = L.n; }
    if (!L.won && days.indexOf(L.day) < 0) o.played++;
    if (L.day > o.last) o.last = L.day;
  }
  return o;
}
/* one daily game ended on day (YYYY-MM-DD): won, in n guesses. A day already counted (or earlier) changes nothing */
function wdStatsAdd(stats, day, won, n) {
  const o = wdStatsOf({ wdStats: isObj(stats) ? stats : wdStatsZero() });
  if (typeof day !== 'string' || (o.last && day <= o.last)) return o;
  o.played++; o.last = day;
  if (won && n >= 1 && n <= 6) { o.won++; o.dist[n - 1]++; if (!o.best || n < o.best) o.best = n; }
  return o;
}

/* ---------- backups ---------- */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
/* a backup file, as text: the object when it is a backup of the app (any version from 1.0, aramit-shabbat-v1), else null */
function readBackup(text) {
  try {
    const o = JSON.parse(String(text).trim()), d = o && o.data;
    if (!o || o.app !== 'aramit-shabbat' || !isObj(d) || !isObj(d.prog)) return null;
    return o;
  } catch (e) { return null; }
}
/* the parts of a backup the app takes in, cleaned: entries with a stage and a due day, edited glosses that are text, the
   older concept records (cstat, up to 1.0.7) and the study settings over the defaults. Fields of later versions it does not
   know are kept as they are (studyDays, ev), fields an older backup lacks are filled in by the app afterwards (migrate) */
function cleanBackup(d) {
  const obj = x => (isObj(x) ? x : {}), prog = {}, edits = {};
  for (const k in obj(d.prog)) { const p = d.prog[k]; if (p && Number.isFinite(p.b) && Number.isFinite(p.d)) prog[k] = p; }
  for (const k in obj(d.edits)) if (typeof d.edits[k] === 'string') edits[k] = d.edits[k];
  return { prog, edits, best: obj(d.best), fav: obj(d.fav), miss: obj(d.miss), cstat: isObj(d.cstat) ? d.cstat : null,
    settings: Object.assign({ order: 'freq', newPerDay: 10, size: 'm' }, obj(d.settings)), schemaVersion: d.schemaVersion || 1, ev: isObj(d.ev) ? d.ev : {} };
}

/* ---------- renamed entries ---------- */
/* an entry whose headword changed (window.ALIASES, old: new) takes along everything saved under the old one: the review record
   (the higher stage wins, as before), and from 2.0.0 also the star, the mistake and the edited gloss with the moment of each
   (s.ev), so nothing stays behind under a word that is no entry any more. Between two marks the later one wins, as in the
   cloud merge (sync.js); a mark with no moment gives way to one that has it. Returns whether anything moved */
const MARKS = [['fav', 'f'], ['miss', 'm'], ['edits', 'e']];
function carryRenames(s, aliases) {
  let changed = false;
  for (const from in aliases) {
    const to = aliases[from];
    if (s.prog[from]) { if (!s.prog[to] || s.prog[from].b > s.prog[to].b) s.prog[to] = s.prog[from]; delete s.prog[from]; changed = true; }
    for (const [key, kind] of MARKS) {
      const m = s[key], ev = s.ev && s.ev[kind] && typeof s.ev[kind] === 'object' ? s.ev[kind] : {};
      const side = k => m[k] ? { on: true, t: ev[k] > 0 ? ev[k] : 0 } : ev[k] < 0 ? { on: false, t: -ev[k] } : null;
      const x = side(from), y = side(to);
      if (x && (!y || x.t > y.t)) { if (x.on) m[to] = m[from]; else delete m[to]; if (x.t) ev[to] = x.on ? x.t : -x.t; }
      if (from in m || from in ev) { delete m[from]; delete ev[from]; changed = true; }
    }
    const again = s.ev && s.ev.p; if (again && again[from]) { again[to] = Math.max(again[from], again[to] || 0); delete again[from]; changed = true; }
  }
  return changed;
}

/* the reader's own meaning of an entry that became one with another (2.1.4, window.MERGED) is of its own form, so it does not take the place of the whole
   meaning there: it goes into its line of the card ("מאי קא משמע לן: ..."), and beside an edit that the other entry has already. glossOf(word): the meaning in
   the data. Runs before carryRenames, which moves all the rest. A second pass adds nothing, also when an older version sends the same edit again */
function foldEdits(s, merged, glossOf) {
  let changed = false; const m = s.edits || {}, ev = s.ev && s.ev.e && typeof s.ev.e === 'object' ? s.ev.e : {};
  for (const from in merged) {
    const mine = m[from], to = merged[from]; if (!mine) continue;
    const base = String(glossOf(to) || ''), line = base.split('; ').find(x => x.startsWith(from + ': ')), told = line ? from + ': ' + mine : mine, now = m[to];
    if (now && now.includes(told)) { /* it is there */ }
    else if (now) m[to] = line && now.includes(line) ? now.replace(line, () => told) : now + '; ' + told;
    else m[to] = line ? base.replace(line, () => told) : mine;
    const t = Math.max(ev[from] > 0 ? ev[from] : 0, ev[to] > 0 ? ev[to] : 0); if (t) ev[to] = t; else delete ev[to];
    delete m[from]; delete ev[from]; changed = true;
  }
  return changed;
}

/* ---------- two open tabs ----------
   Every tab holds the whole state in memory, so a tab that saved what it holds wiped what another tab had saved since. Now a
   tab takes in the saved state before it writes (state.js). base: the state both started from; mine: this tab's; theirs: the
   saved one. What only one of them changed (or took away) is taken from it. What both changed goes to merge(newer, older), the
   rules of the cloud merge (mergeState, sync.js); a reset or an import (a higher gen) wins whole. A state written by a version
   that did not join (no tabs mark) may be an old copy, so all of it goes through merge and nothing counts as taken away.
   The three are not changed */
const same = (x, y) => x === y || (x !== undefined && y !== undefined && JSON.stringify(x) === JSON.stringify(y));
function joinTabs(base, mine, theirs, merge) {
  const o = x => (isObj(x) ? x : {}), g = x => (Number.isFinite(x.gen) ? x.gen : 0), at = x => (Number.isFinite(x.at) ? x.at : 0);
  const B = o(base), M = o(mine), T = o(theirs), newer = at(T) > at(M) ? T : M, older = newer === M ? T : M;
  if (g(M) !== g(T)) return Object.assign({}, g(M) > g(T) ? M : T);
  if (g(M) !== g(B)) return Object.assign({}, newer);
  if (!T.tabs) return merge ? Object.assign({}, M, merge(M, T)) : Object.assign({}, M);
  const out = Object.assign({}, M, { onboarded: !!(M.onboarded || T.onboarded), schemaVersion: Math.max(M.schemaVersion || 1, T.schemaVersion || 1), at: Math.max(at(M), at(T)), ev: {} });
  const part = () => ({ prog: {}, best: {}, settings: {}, edits: {}, fav: {}, miss: {}, ev: { f: {}, m: {}, e: {}, p: {} } }), pn = part(), po = part(), clash = [];
  const put = (m, k, v) => { if (v !== undefined) m[k] = v; };
  /* kind: a map whose additions and removals carry their moment (S.ev), so the two move together */
  for (const [key, kind] of [['prog'], ['best'], ['settings'], ['edits', 'e'], ['fav', 'f'], ['miss', 'm']]) {
    const ev = x => o(o(x.ev)[kind]), b = o(B[key]), m = o(M[key]), t = o(T[key]), res = {}, rev = {};
    const keys = new Set([b, m, t].concat(kind ? [ev(B), ev(M), ev(T)] : []).flatMap(x => Object.keys(x)));
    for (const k of keys) {
      const eq = (x, xe, y, ye) => same(x[k], y[k]) && (!kind || same(xe[k], ye[k]));
      const only = eq(m, ev(M), t, ev(T)) || eq(t, ev(T), b, ev(B)) ? M : eq(m, ev(M), b, ev(B)) ? T : null;
      if (only) { put(res, k, o(only[key])[k]); if (kind) put(rev, k, ev(only)[k]); continue; }
      clash.push([key, k, kind]);
      if (key === 'prog') { put(pn.ev.p, k, o(o(newer.ev).p)[k]); put(po.ev.p, k, o(o(older.ev).p)[k]); }
      put(pn[key], k, o(newer[key])[k]); put(po[key], k, o(older[key])[k]);
      if (kind) { put(pn.ev[kind], k, ev(newer)[k]); put(po.ev[kind], k, ev(older)[k]); }
    }
    out[key] = res; if (kind && Object.keys(rev).length) out.ev[kind] = rev;
  }
  /* the answers that were given again (ev.p, sync.js): the later moment of the two */
  const pm = o(o(M.ev).p), pt = o(o(T.ev).p), again = Object.assign({}, pm); for (const k in pt) again[k] = Math.max(pt[k] || 0, again[k] || 0);
  if (Object.keys(again).length) out.ev.p = again;
  if (clash.length) {
    const r = merge ? merge(pn, po) : pn;
    for (const [key, k, kind] of clash) { put(out[key], k, o(r[key])[k]); if (kind) { const v = o(o(r.ev)[kind])[k]; if (v !== undefined) (out.ev[kind] = out.ev[kind] || {})[k] = v; } }
  }
  return out;
}

/* ---------- page prep: which words of an amud are worth learning before it ----------
   An amud is a number (0 is ב ע"א). learned: the pages the learner has learned, [first amud, last amud]; asked: the amudim that
   are prepared, which never count as learned */
/* st: the saved choice, S.settings.learned: { d0, d1 } a range of pages, { seq: 1 } in order up to the amud, or nothing chosen.
   Nothing chosen: a page range of the study screen that opens at the first page (the first opening asks "באיזה דף אתם אוחזים")
   holds what was learned, and its last page is the one in hand, learned only up to the amud; any other range may be
   just what is practised now, so without one the pages count as learned in order */
function learnedRange(st, sc, asked) {
  const a0 = d => (d - 2) * 2, ok = x => isObj(x) && Number.isInteger(x.d0) && Number.isInteger(x.d1) && x.d0 >= 2 && x.d1 >= x.d0;
  if (ok(st)) return [a0(st.d0), a0(st.d1) + 1];
  if (!(isObj(st) && st.seq) && isObj(sc) && sc.by === 'daf' && ok(sc) && sc.d0 === 2 && a0(sc.d1) !== asked[0] - asked[0] % 2) return [0, a0(sc.d1) + 1];
  return [0, asked[0] - 1];
}
/* how many times an entry stands in the learned pages: pages(i) its amudim, times(i, a) how many times on one of them, kin[i] the
   entries that are the same word in another form (מהכא and הכא), counted with it. It stops past the line */
const PREP_MAX = 3;
function learnedCount(i, range, asked, pages, times, kin) {
  let n = 0;
  for (const j of [i].concat((kin && kin[i]) || [])) for (const a of pages(j)) {
    if (a < range[0] || a > range[1] || asked.indexOf(a) >= 0) continue;
    n += times(j, a); if (n > PREP_MAX) return n;
  }
  return n;
}

/* the words of a prep, in two lists: first, which do not stand in the learned pages at all, and few, which stand there up to PREP_MAX
   times. Out: a word that is common in all the Talmud, one that is known, and one that stood there more. The words of each list by how
   often they stand in the tractate, so what serves most is learned first, also when the list is long.
   o: n (how many entries), pages, times, kin, common (a Set), known(i), count(i), range, asked */
function prepWords(o) {
  const first = [], few = [], here = i => o.pages(i).some(a => o.asked.indexOf(a) >= 0);
  for (let i = 0; i < o.n; i++) {
    if (o.common.has(i) || !here(i) || [i].concat(o.kin[i] || []).some(o.known)) continue;
    const c = learnedCount(i, o.range, o.asked, o.pages, o.times, o.kin);
    if (c <= PREP_MAX) (c ? few : first).push(i);
  }
  const by = (x, y) => o.count(y) - o.count(x) || x - y;
  return { first: first.sort(by), few: few.sort(by) };
}

/* ---------- the quiz (1.18) ---------- */
/* a content quiz that does not ask again what it just asked: the questions come from those not in the rolling list of the
   last ones asked (oldest first when the fresh ones run out), and the list keeps the newest RECENT_MAX ids.
   ids: the ids in the choice; recent: the saved list (any junk is ignored); n: how many to ask; rnd: Math.random or a seeded one */
const RECENT_MAX = 200;
function pickFresh(ids, recent, n, rnd) {
  rnd = rnd || Math.random;
  const inSel = new Set(ids), rec = (Array.isArray(recent) ? recent : []).filter(i => Number.isInteger(i) && inSel.has(i));
  const seen = new Set(rec), fresh = ids.filter(i => !seen.has(i));
  for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = fresh[i]; fresh[i] = fresh[j]; fresh[j] = t; }
  const take = fresh.slice(0, n);
  for (const i of rec) { if (take.length >= n) break; if (take.indexOf(i) < 0) take.push(i); }
  return take;
}
function pushRecent(recent, ids, max) {
  max = max || RECENT_MAX;
  const put = new Set(ids), out = (Array.isArray(recent) ? recent : []).filter(i => Number.isInteger(i) && !put.has(i)).concat(ids);
  return out.slice(Math.max(0, out.length - max));
}
/* the live count of a round: right answers and the run of right answers in a row, and the longest run */
function quizTally(z, ok) {
  if (ok) { z.right = (z.right || 0) + 1; z.streak = (z.streak || 0) + 1; if (z.streak > (z.maxStreak || 0)) z.maxStreak = z.streak; }
  else z.streak = 0;
  return z;
}

export { answerOf, takeBack, INTERVALS, KNOWN_BOX, KNOWN_RUN, LOC_MAX, LOC_N, LOC_NEAR, MAX_IVL, addDay, carryRenames, foldEdits, chapterDafs, chapterPts, cleanBackup, dafPts, dayNum, dayRound, dayRunsAt, fsrsState, gradeProg, joinTabs, learnedCount, learnedRange, locMineDaf, locPerekPassages, pickFresh, PREP_MAX, prepWords, pushRecent, quizTally, readBackup, RECENT_MAX, ROUND, seedStudyDays, wdScore, wdStatsAdd, wdStatsOf, urgency };
