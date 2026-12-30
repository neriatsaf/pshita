/* פשיטא: the translation (1.19) of what is written in the box of the search tab (2.1.0; a box of its own until then): a word, an expression, a concept or a
   sentence, and under it every kind of answer that has something to say, in this order (owner, 22.12.2026):
   1. the source in the Talmud (from three words, when the text stands in one to three places): the literal translation taken
      out of the commentary of Rabbi Steinsaltz, the commentary itself and Rashi, each with a switch;
   2. expressions and concepts of the dictionary that are the text or a part of it;
   3. word by word, by the context: a doubt is marked, and a tap shows other meanings, the grammar of a verb, the entry of the
      dictionary and "התרגום שגוי";
   4. for a text that stands in more than three places, one row with their number, opened by a tap.
   The logic is in tr-core.js. On the first visit here the whole Talmud (www/gemara) is downloaded for offline use, with its
   progress on screen. Nothing that is typed leaves the device, unless the reader sends a report by mail */
import { heSame, heWords, trKin, trOdd, trSage, litStart, litAsk, biurCut, biurFlow, biurLead, biurParts, ctxAround, ctxAt, ctxFold, ctxRead, glossRead, inHebrew, inVerse, litParts, shasAt, shasPlace, shasSearch, shasStarts, trEnding, trIndex, trJoin, trKey, trKnow, trMaybeVerse, trNorm, trNot, trSame, trSenses, trSettle, trShort, trSpell, trTerms, trTokens, trVerse, trWords, verbPick, verbRead, wordFind, wordOn, wordShard, wordStarts } from './tr-core.js';
import { glossTxt, need, nkRow, vw, $, BY, CN, D, FEEDBACK_EMAIL, S, VERSION, addReview, bindStars, cSource, countLine, dafName, esc, gloss, loadScript, markEv, pid, save, sfPage, stageName, starHtml, studyOk, toast, track } from './state.js';
import { termHits, termOf, termRole } from './terms.js';
import { copyText } from './xw.js';
import { openEntry, openText, roleHtml } from './dict.js';

/* the words that only whole phrases translate; the name changes with what is in it, and tools/make-forms.js writes it here */
const FORMS = 'gemara/forms-049c8a72.js';
/* where every single word stands; tools/make-words.js writes the name of the folder and its size here */
const WX = 'gemara/wx-6d700bab/', WX_KB = 1648;
const MAX = 1500, AUTO = 3, MANY = 20, HIST = 20, OWN = 'תרגום:';
const tr = { q: '', open: -1, pick: {}, terms: false, roles: false, list: 0, at: -1, sub: 0, whole: {}, ctx: {}, own: {}, wrong: '' };
let view = null, seq = 0, words = null, terms = null, G = null, V = null, io = null, tracked = '', res = null;

/* ---------- what is kept on this device only: the last translations and the switches ---------- */
const TKEY = 'aramit-tr';
let mem = { hist: [], biur: true, rashi: true, stop: false };
try { const o = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (o && Array.isArray(o.hist)) mem = Object.assign(mem, o); } catch (e) { /* none, or storage blocked */ }
function keep() { try { localStorage.setItem(TKEY, JSON.stringify(mem)); } catch (e) { mem.hist = mem.hist.slice(0, HIST / 2); try { localStorage.setItem(TKEY, JSON.stringify(mem)); } catch (x) { /* storage full or blocked */ } } }

/* ---------- the files ---------- */
async function loadGloss() {
  if (!G) {
    await Promise.all([loadScript('gemara/gloss.js', 'high'), loadScript(FORMS, 'high').catch(() => { /* offline right after an update: without them for now */ })]);
    G = glossRead(window.GLOSS, window.GLOSS_HE, window.FORMS, window.FORMS_HE, window.FORMS_FIX, window.FORMS_NOUN, window.FORMS_ART, window.FORMS_VERSE, window.FORMS_LEFT); trKnow(readAll);
  }
  if (!V) { await loadScript('gemara/verbs.js', 'high'); V = verbRead(window.VERBS); }
  if (!window.NIKUD) await need(['nikud'], 'high').catch(() => { /* offline on a first visit: no word is known to be read in two ways */ });
}
const shards = new Map();
async function loadShas() {
  if (io) return io;
  await loadScript('gemara/toc.js', 'high'); const toc = window.SHAS;
  const bin = url => { let p = shards.get(url); if (!p) { p = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then(b => new Uint8Array(b)); shards.set(url, p); p.catch(() => shards.delete(url)); } return p; };
  return (io = { toc, start: shasStarts(toc), shard: k => bin('gemara/ix/' + k + '.bin'), word: k => bin(WX + k + '.bin'),
    chunk: async (t, f) => { const k = toc.list[t][0] + '/' + f; await loadScript('gemara/' + k + '.js', 'high'); return window.GEM[k]; } });
}

/* ---------- the download of the whole Talmud, for use without a network ---------- */
const dl = { on: false, done: 0, all: 1, state: '' };
function dlHtml() {
  const mb = io ? io.toc.mb + Math.round(WX_KB / 1024) : 0, pc = Math.min(99, Math.floor(100 * dl.done / dl.all));
  if (dl.state === 'on') return '<div class="trdl"><div class="row between"><span>מוריד את כל הש"ס לשימוש בלי רשת: ' + pc + '%</span><button class="link" id="tr-dl-stop">עצירה</button></div><span class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc + '"><i style="background:var(--brand);width:' + pc + '%"></i></span><p class="small muted">כ־' + mb + ' מגה, פעם אחת. אפשר לתרגם גם בזמן ההורדה.</p></div>';
  if (dl.state === 'stop') return '<div class="trdl row between"><span class="small">כל הש"ס לשימוש בלי רשת (כ־' + mb + ' מגה)</span><button class="link" id="tr-dl-go">' + (dl.done ? 'המשך ההורדה' : 'הורדה') + '</button></div>';
  if (dl.state === 'fail') return '<div class="trdl row between"><span class="small">ההורדה של הש"ס נעצרה. מה שכבר ירד נשמר.</span><button class="link" id="tr-dl-go">המשך ההורדה</button></div>';
  if (dl.state === 'full') return '<div class="trdl"><p class="small">אין במכשיר מספיק מקום לכל הש"ס. התרגום ימשיך לעבוד עם רשת.</p></div>';
  if (dl.state === 'done') return '<div class="trdl"><p class="small">כל הש"ס שמור במכשיר, והתרגום עובד גם בלי רשת.</p></div>';
  return '';
}
function dlDraw() {
  const box = view && view.isConnected && view.querySelector('#tr-dl'); if (!box) return;
  /* while it downloads only the numbers change: a button that is replaced under the finger loses the tap */
  const bar = dl.state === 'on' && box.querySelector('[role=progressbar]');
  if (bar) { const t = document.createElement('div'); t.innerHTML = dlHtml(); const b = t.querySelector('[role=progressbar]');
    box.querySelector('.row span').textContent = t.querySelector('.row span').textContent; bar.setAttribute('aria-valuenow', b.getAttribute('aria-valuenow')); bar.firstChild.style.width = b.firstChild.style.width; return; }
  box.innerHTML = dlHtml(); const s = box.querySelector('#tr-dl-stop'), g = box.querySelector('#tr-dl-go');
  if (s) s.onclick = () => { mem.stop = true; keep(); dl.state = 'stop'; dlDraw(); };
  if (g) g.onclick = () => { mem.stop = false; keep(); download(); };
}
async function download() {
  if (dl.on || !window.caches || !/^https?:$/.test(location.protocol)) return;
  dl.on = true;
  try {
    await loadShas();
    /* the same name as in sw.js, which serves these files from here; it changes only when the files change */
    const c = await caches.open('pshita-shas-' + io.toc.ver), has = new Set((await c.keys()).map(r => new URL(r.url).pathname));
    const base = new URL('gemara/', document.baseURI), forms = new URL(FORMS, document.baseURI);
    /* the small file of the words is no part of the big download: whoever has all the Talmud gets only this one, with nothing on screen */
    if (!has.has(forms.pathname)) try { const r = await fetch(forms); if (r.ok) { await c.put(forms, r); for (const p of has) if (/\/forms-\w+\.js$/.test(p)) await c.delete(p); } } catch (e) { /* no network: next time */ }
    const files = io.toc.files.split(' ').map(x => { const k = x.lastIndexOf(':'); return [new URL(x.slice(0, k), base), +x.slice(k + 1)]; }).concat([[new URL('toc.js', base), 40]]), wx = new URL(WX, document.baseURI);
    for (let k = 0; k < 256; k++) files.push([new URL(k + '.bin', wx), Math.ceil(WX_KB / 256)]);
    dl.all = files.reduce((n, f) => n + f[1], 0); dl.done = files.reduce((n, f) => n + (has.has(f[0].pathname) ? f[1] : 0), 0);
    const left = files.filter(f => !has.has(f[0].pathname)), old = async () => { for (const p of has) if (/\/wx-\w+\//.test(p) && !p.startsWith(wx.pathname)) await c.delete(p); };
    if (!left.length) { dl.state = ''; return; }
    /* whoever has all the Talmud from before 2.1.4 gets only the index of the single words, with nothing on screen; if it fails, the next time */
    if (left.every(f => f[0].pathname.startsWith(wx.pathname))) {
      if (navigator.connection && navigator.connection.saveData) return;
      try { let at = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (at < left.length) { const [url] = left[at++], r = await fetch(url, { priority: 'low' }); if (!r.ok) throw new Error('load ' + url.pathname); await c.put(url, r); } })); await old(); } catch (e) { /* the next time */ }
      return;
    }
    if (mem.stop || (navigator.connection && navigator.connection.saveData && !dl.asked)) { dl.state = 'stop'; dl.asked = true; return; }
    dl.state = 'on'; dlDraw(); let at = 0, shown = -1;
    const work = async () => {
      while (at < left.length && dl.state === 'on') {
        const [url, k] = left[at++], r = await fetch(url, { priority: 'low' }); if (!r.ok) throw new Error('load ' + url.pathname);
        await c.put(url, r); dl.done += k; const pc = Math.floor(100 * dl.done / dl.all); if (pc !== shown && dl.state === 'on') { shown = pc; dlDraw(); }
      }
    };
    await Promise.all([0, 1, 2, 3, 4, 5].map(work));
    if (dl.state === 'on') { await old(); dl.state = 'done'; track('shas_download', {}); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
  } catch (e) { dl.state = e && e.name === 'QuotaExceededError' ? 'full' : 'fail'; }
  finally { dl.on = false; dlDraw(); }
}

/* ---------- the reader's own translations ---------- */
/* an entry of the dictionary keeps its edit under its own key, as everywhere in the app; any other word or expression under OWN */
function ownIndex() {
  const m = new Map(), put = (w, t) => { const k = trTokens(w).map(x => x.n).join(' '); if (k) m.set(k, t); };
  for (const k in S.edits) { if (k.startsWith(OWN)) put(k.slice(OWN.length), S.edits[k]); else { const e = BY.get(k); if (e) [e.w].concat(e.v).forEach(w => put(w, trShort(S.edits[k]))); } }
  return m;
}
function ownKey(text) { const n = trTokens(text).map(x => x.n).join(' '), i = wordIndex().exact.get(n); return i !== undefined && trTokens(D[i].w).map(x => x.n).join(' ') === n ? D[i].w : OWN + n; }
function setOwn(text, t) { const k = ownKey(text); if (t) S.edits[k] = t; else delete S.edits[k]; markEv('edits', k, !!t); save(); }

function wordIndex() { return words || (words = trIndex(D.map(e => ({ w: e.w, alt: e.v })))); }
function termIndex() { if (!terms) { terms = D.filter(e => e.p && !e.into).concat(CN); terms.ix = trIndex(terms.map(e => ({ w: e.w.replace(/\([^)]*\)/g, ' '), alt: (e.v || []).concat((e.forms || []).map(f => f.w)) }))); } return terms; }
function unitHe(u) { return tr.pick[u.k] || u.he || (u.i >= 0 && !u.plain ? trJoin(u.pre, trShort(gloss(D[u.i]))) : ''); }
const translate = tokens => trSage(trWords(tokens, wordIndex(), G, ownIndex()), tokens).map(twoWays);
const senses = u => u.i < 0 || u.plain ? [] : trSenses(gloss(D[u.i]), nkRow(D[u.i]), u.pre);
/* 2.0.0: a word that is read in two ways, each with its meaning, is marked with a doubt when nothing around it tells which one it is,
   and all its meanings are offered. CALM: in these the usual meaning is right in 95% of the places of the whole Talmud or more */
const CALM = new Set(['תנא', 'עליה', 'כסא', 'מסייע', 'סמיך', 'מנייהו', 'מילי', 'ניחא', 'מילתא', 'קרא', 'הוה', 'טעמא', 'ליכא', 'מינה', 'תנינא', 'גמר']);
function twoWays(u) {
  if (u.own || u.plain || u.d || u.near || u.i < 0 || !Array.isArray(nkRow(D[u.i])) || CALM.has(D[u.i].w)) return u;
  const now = unitHeOf(u); return Object.assign({}, u, { d: true, o: [...new Set(u.o.concat(senses(u)))].filter(t => t !== now) });
}
/* other words of the commentary with all the translations they may have, for trSettle: none for one that is not known for sure */
const readAll = tokens => trWords(tokens, wordIndex(), G).map(u => ({ len: u.len, t: u.t, heb: !!(u.plain || u.heb), he: u.form && u.d ? [] : [unitHeOf(u), ...u.o, ...senses(u)].filter(Boolean) }));
/* the words settled by the commentary on the places found: where it translates the word in another of its meanings, that one is
   shown (חמרא in "אתא חמרא ובטש לשרגא" is a donkey). Places that differ leave the word in doubt */
function settle(us, tokens, cards) {
  const all = cards.map(c => trSettle(us, tokens, c.rows.flatMap(r => r.cut || []), senses, readAll));
  return !all.length ? us : us.map((u, k) => {
    const vs = all.map(a => a[k]).filter(v => v.settled); if (!vs.length) return all.map(a => a[k]).find(v => v.all || v.kept) || u;
    const hs = [...new Set(vs.map(unitHeOf))]; if (hs.length === 1) return vs[0];
    /* places that differ only in the number or the article ("דברי בדיחה", "דבר בדיחה") agree, and the usual translation is said */
    const now = unitHeOf(u), as = vs.find(v => unitHeOf(v) === now) || vs[0]; const bare = h => trNorm(h).replace(/^ה(?=...)/, '').replace(/(ימ|ות|י)$/, ''); if (hs.every(h => bare(h) === bare(hs[0]))) return Object.assign({}, as, { d: false });
    return Object.assign({}, as, { d: true, o: [...new Set(hs.filter(h => h !== unitHeOf(as)).concat(as.o))] });
  });
}

/* ---------- 1. the source ---------- */
/* everything a source card shows, as plain data, so the history can keep it for use without a network */
async function makeCard(p, near, f) {
  const q = trTokens(tr.q).map(x => trKey(x.n)); if (!f) f = await shasPlace(io, q, p); if (!f) return null;
  const [, title, name] = io.toc.list[f.t], first = f.spans[0], card = { ref: 'מסכת ' + name + ', ' + dafName(first.a), url: 'https://www.sefaria.org/' + title + '.' + sfPage(first.a) + '.' + (first.s + 1), near: near && f.score < 1, t: f.t, at: f.spans.map(s => [s.a, s.s, s.i0, s.i1]), txt: '', lit: [], rows: [] };
  const txt = [], lit = []; let head = '', pre = '';
  /* a word at an end of the text that stands there with another letter ("מרתחא ביה": in the place found ליה): its translation stays in the line */
  const end = (tk, at, dir) => {
    const k = dir > 0 ? q.length - 1 : 0, a = q[k], w = tk[at + dir], b = w ? trKey(w.n) : '', here = trKey(tk[at].n);
    return q.length > 2 && a.length > 2 && a.length === b.length && !trSame(a, here) && trSame(q[k - dir], here) && [...a].filter((x, i) => x !== b[i]).length === 1;
  };
  for (const s of f.spans) {
    const c = await io.chunk(f.t, Math.floor(s.a / io.toc.step)), k = s.a % io.toc.step, src = c.t[k].split('\n')[s.s], tk = trTokens(src);
    /* a negation right before the text turns it into its opposite, so it is shown with it */
    const not = s === first && s.i0 > 0 && !trNot(q[0]) && trNot(tk[s.i0 - 1].n, tk[s.i0].n) ? tk[s.i0 - 1].t : '', lo = s.i0 - (not || s === first && end(tk, s.i0, -1) ? 1 : 0), hi = s.i1 + (s === f.spans[f.spans.length - 1] && end(tk, s.i1, 1) ? 1 : 0), cut = biurCut(src, c.b[k][s.s], lo, hi);
    txt.push(tk.slice(s.i0, s.i1 + 1).map(x => x.t).join(' ')); if (s === first) { head = tk[lo].n; pre = cut.pre; }
    const l = c.b[k][s.s] ? litParts(cut.parts, cut.pre) : [{ t: txt[txt.length - 1], he: false }], m = cut.more, more = { before: m && !(l.cut && l.cut.before) ? m.before : '', after: m && !(l.cut && l.cut.after) ? m.after : '' }; lit.push(...l); if (not) card.not = not;
    card.rows.push({ cut: cut.parts, before: cut.before, after: cut.after, more: more.before || more.after ? more : null, full: c.b[k][s.s], rashi: rashiOf(c.r[k][s.s], tk, s) });
  }
  card.txt = txt.join(' '); card.lit = litDone(lit);
  if (card.lit.length) { const l = card.lit, z = l.length - 1, all = l.map(x => x.t).join(' '); if (!card.not) l[0] = Object.assign({}, l[0], { t: litStart(l[0].t, trTokens(tr.q)[0].n, head) }); l[z] = Object.assign({}, l[z], { t: litAsk(l[z].t, pre, all + ' ' + tr.q) }); }
  /* the words of the Gemara around those looked up that the translation takes in: one translation of several words is never cut */
  const of = side => card.rows.map(r => r.more && r.more[side]).filter(Boolean).join(' '); card.more = of('before') || of('after') ? { before: of('before'), after: of('after') } : null;
  return card;
}
/* one word on the amud p: its place number tr.sub there. A common word stands in many segments of one amud, so they come one at a time */
async function wordCard(p, sub) {
  const { t, a } = shasAt(io.start, p), c = await io.chunk(t, Math.floor(a / io.toc.step)), l = wordOn(c.t[a % io.toc.step], res.tokens[0].n), x = l[sub]; if (!x) return null;
  const card = await makeCard(p, false, { t, score: 1, spans: [{ a, s: x.s, i0: x.i, i1: x.i, n: x.n }] }); if (card) { card.sub = sub; card.subs = l.length; } return card;
}
/* the comments of Rashi on the segment: [{ d the words he explains, t, on: whether they are among the words found }] */
function rashiOf(text, tk, s) {
  return String(text || '').split('\n').filter(Boolean).map(l => {
    const m = /^(.{1,90}?) - (.*)$/.exec(l), d = m ? m[1] : '', q = trTokens(d).map(x => x.n).slice(0, 3); let on = false;
    for (let k = 0; q.length && k + q.length <= tk.length; k++) if (k <= s.i1 && k + q.length - 1 >= s.i0 && q.every((w, i) => trSame(trKey(w), trKey(tk[k + i].n)))) on = true;
    return { d, t: m ? m[2] : l, on: on || (s.i0 === 0 && s.i1 >= tk.length - 1) };
  });
}
/* the translation of the box for a unit that the commentary left as it is, or '' when it stays so. ks: the words of its part, v: the verses in it */
function ownOf(u, ks, v) {
  const w = ks.slice(u.k, u.k + u.len).join(' '); let h = u.d || u.plain || inVerse(v, ks, u.k) || inHebrew(ks, u.k) ? '' : unitHeOf(u);
  /* what the commentary leaves as it is stays so, but for the endings of Hebrew: "מודעה", "מולחים" */
  if (h && G.left.has(w) && trNorm(h) !== w.replace(/ינ$/, 'ימ').replace(/א$/, 'ה')) h = '';
  /* "מין דג", "עיר בבבל" tell what the word is, and are not a translation to read in the sentence: the word itself stays */
  if (u.i >= 0 && u.len === 1 && /^(?:מין|סוג|שם|עיר|כלי|האות|כינוי) /.test(h.slice(u.pre.length))) h = u.pre ? u.pre + D[u.i][0] : '';
  return trNorm(h) === trNorm(u.t) ? '' : h;
}
/* "כל מקום ש...", "אף על פי ש...": in a sentence the "ש" joins the word after it, or goes when that word has one */
const openEnd = (h, next) => !/ ש\.\.\.$/.test(h) ? [h, false] : /^\s*ש/.test(next) ? [h.slice(0, -5), false] : [h.slice(0, -3), true];
const FLOW_THIN = new Set(['אותו', 'אותה', 'אותם', 'כאשר', 'לו', 'לה', 'על', 'את', 'של', 'לא', 'או', 'גם']), SAID_AS = { 'זאת': 'זה', 'זו': 'זה', 'זהו': 'זה', 'לכנ': 'כנ', 'אלו': 'אלה' }, bare = w => { const n = trNorm(w), x = n.length > 3 ? n.replace(/^(?:ו?כש|ו?[שהבלכמ]|ו)(?=..)/, '') : n; return SAID_AS[x] || x; };
/* the same in the running text of "כל ההקשר": the pieces of t, a part that the commentary left as it is: [{ t, own, g }]. Only words that are Aramaic: a word of the Mishna keeps
   its ending ("קורעין"), and so does one that is quoted or that the commentary explains right after it. was, next: what stands before the part and after it; a letter that the
   explanation joins to the word is not said twice ("ש" + "שנינו") */
function flowOwn(t, v, was, next) {
  const at = [...t.matchAll(/[א-ת](?:[א-ת"'״׳]*[א-ת])?['׳]?/g)].flatMap(m => trTokens(m[0]).map(x => Object.assign(x, { a: m.index, z: m.index + m[0].length }))), ks = at.map(x => x.n), out = []; let from = 0;
  /* an Aramaic sentence that the commentary quotes whole and tells after it stays whole: when one of its words is not known, or its translation comes right after it */
  const us = translate(at), hs = us.map(u => /ינ$/.test(ks[u.k]) && u.len === 1 ? '' : ownOf(u, ks, v)), after = heWords((/^[^{.]{0,90}/.exec(next) || [''])[0]).map(bare), told = h => heWords(h).map(bare).some(w => w.length > 1 && !FLOW_THIN.has(w) && after.some(x => heSame(x, w)));
  if (!hs.some(Boolean) || us.some((u, k) => !hs[k] && (u.d || trOdd(ks[u.k]) && !u.plain && !u.kept)) || hs.some((h, i) => h && (told(h) || ks[us[i].k].length > 3 && after.some(x => trKin(ks[us[i].k], x))))) return [{ t }];
  for (const [i, u] of us.entries()) {
    let h = hs[i]; const a = at[u.k].a, z = at[u.k + u.len - 1].z, rest = t.slice(z) + next; if (!h || a < from || trEnding(u.t, h) || /^["\s.,:;?!]*\(|^["״]/.test(rest) || /["״]$/.test((was + t.slice(0, a)))) continue;
    if (!a && /(?:^|[^א-ת])[א-ת]{0,2}[ושהבלכמ]$/.test(was) && h[0] === was.slice(-1)) h = h.slice(1);
    const [he, join] = openEnd(h, rest);
    if (a > from) out.push({ t: t.slice(from, a) }); out.push({ t: he, own: true, g: u.t }); from = join ? z + /^\s*/.exec(t.slice(z))[0].length : z;
  }
  if (from < t.length) out.push({ t: t.slice(from) }); return out;
}
/* the literal line: where the commentary did not translate an Aramaic word, the box does (own: true, g: the word of the Gemara). A word that
   only got its Hebrew ending ("אורחים") is no translation, and is not marked (owner, 28.12.2026) */
function litDone(lit) {
  const out = [];
  for (const x of lit) {
    if (x.he) { out.push(x.glue ? { t: x.t, he: true, glue: true } : { t: x.t, he: true }); continue; }
    const tk = trTokens(x.t), ks = tk.map(t => t.n);
    for (const u of translate(tk)) { const h = ownOf(u, ks, x.v); out.push(!h ? { t: u.t + u.p } : trEnding(u.t, h) ? { t: h + u.p } : { t: h + u.p, own: true, g: u.t }); }
  }
  /* a letter of the commentary that joins the next word: "ש" + "נתכוונו", "של ה" + "גימ"ל". The box may have told it already ("ש" + "שבא") */
  for (let k = 0; k + 1 < out.length;) {
    const m = out[k].glue ? ['', (/^.* /.exec(out[k].t) || [''])[0], out[k].t.replace(/^.* /, '')] : /^(.* )?(ו?(?:כש|שה|[שהבלכמד])|ו)$/.exec(out[k].t); if (!m) { k++; continue; }
    const n = out[k + 1]; out[k + 1] = Object.assign({}, n, { t: (m[1] || '') + ((n.own || m[2] === 'ו') && n.t[0] === m[2].slice(-1) ? m[2].slice(0, -1) : m[2]) + n.t }); out.splice(k, 1);
  }
  return out;
}
function unitHeOf(u) { return u.he || (u.i >= 0 ? trJoin(u.pre, trShort(gloss(D[u.i]))) : ''); }
/* the words of the Gemara are strong, but for those that were not looked up and came along with their translation (on, biurCut) */
function gemHtml(p) {
  const t = (a, z) => esc(p.t.slice(a, z).replace(/~/g, '')), out = (a, z) => t(a, z).trim() ? '<i>' + t(a, z) + '</i>' : t(a, z);
  return '<b>' + (!p.on ? t(0) : p.on[0] < p.on[1] ? out(0, p.on[0]) + t(p.on[0], p.on[1]) + out(p.on[1]) : out(0)) + '</b>';
}
/* a tap on a word with a dotted line tells whose translation it is (owner, 28.12.2026). In a card of the older history the word itself is not kept (g) */
function ownHtml(x) { return !x || !x.own ? '' : '<p class="small muted trown" role="status">' + (x.g ? 'בגמרא: "' + esc(x.g) + '". ' : '') + 'המילה תורגמה בפשיטא, ולא בביאור שטיינזלץ.</p>'; }
/* said under the literal line when the translation takes in words that were not looked up */
function moreHtml(m, not) {
  if (!m) return not ? '<p class="small muted trmore">בגמרא כתוב "' + esc(not) + '" לפני המילים האלה, והתרגום כולל אותו.</p>' : '';
  const cut = (w, head) => { const l = w.split(' '); return l.length <= 6 ? w : head ? l.slice(0, 5).join(' ') + '...' : '...' + l.slice(-5).join(' '); };
  return '<p class="small muted trmore">התרגום כולל גם את ' + [(m.before || not) && '"' + esc(cut([m.before, not].filter(Boolean).join(' '), false)) + '" שלפני כן', m.after && '"' + esc(cut(m.after, true)) + '" שבהמשך'].filter(Boolean).join(' ואת ') + ', כי הביאור מתרגם הכול יחד.</p>';
}
function biurHtml(parts) { return parts.map(p => p.g ? gemHtml(p) : esc(p.t).replace(/\[[^\]]*\]?/g, m => '<em>' + m + '</em>')).join(''); }
/* the whole context: the discussion the passage belongs to, from its beginning to its end, told in Hebrew by the commentary, with
   the words looked up marked. x: { lo, hi the segments of the discussion, i0, i1 those of the passage, blocks (ctxFold), html } */
async function openCtx(c, id) {
  await loadShas(); await loadScript('gemara/sec.js', 'high');
  const r = ctxRead(window.SHAS_SEC[c.t]), of = x => r.start[x[0]] + x[1], i0 = of(c.at[0]), i1 = of(c.at[c.at.length - 1]), [lo, hi] = ctxAround(r, i0, i1);
  await growCtx(c, tr.ctx[id] = { r, i0, i1, lo: i0, hi: i0, html: {}, terms: {}, open: '', blocks: [] }, lo, hi);
  tr.ctx[id].blocks = ctxFold(r, lo, hi, i0, i1);
}
/* the segments lo..hi join the ones already told */
async function growCtx(c, x, lo, hi) {
  const step = io.toc.step, files = new Map(), i = [];
  for (let k = lo; k < hi; k++) if (!x.html[k]) { const p = ctxAt(x.r, k), f = Math.floor(p.a / step); i.push([k, p, f]); files.set(f, null); }
  await Promise.all([...files.keys()].map(async f => files.set(f, await io.chunk(c.t, f))));
  for (const [k, p, f] of i) {
    const ch = files.get(f); x.html[k] = ctxSeg(ch, p, step, c.at.find(y => y[0] === p.a && y[1] === p.s));
    x.terms[k] = rolesOf(trTokens(ch.t[p.a % step].split('\n')[p.s]), [biurParts(ch.b[p.a % step][p.s] || '')]);
  }
  x.lo = lo; x.hi = hi;
}
function ctxSeg(ch, p, step, hit) {
  const src = ch.t[p.a % step].split('\n')[p.s], biur = ch.b[p.a % step][p.s], told = (y, was, next) => y.he ? esc(y.t) : flowOwn(y.t, y.v, was, next).map(o => o.own ? '<i class="own" role="button" tabindex="0" data-ctxown="' + esc(o.g) + '">' + esc(o.t) + '</i>' : esc(o.t)).join(''),
    flow = l => l.map((y, i) => y.g ? '<b>' + told(y, i ? l[i - 1].t : '', i + 1 < l.length ? l[i + 1].t : '') + '</b>' : esc(y.t)).join('');
  if (!biur) return hit ? '<mark>' + esc(src) + '</mark>' : esc(src);
  if (!hit) return flow(biurFlow(biurParts(biur)));
  const cut = biurCut(src, biur, hit[2], hit[3]), l = biurFlow(biurParts(biur), cut.a, cut.z), said = y => y.on && /\S/.test(y.t);
  let i = 0, e = l.length - 1; while (i < l.length && !said(l[i])) i++; while (e > i && !said(l[e])) e--; if (i === l.length) return flow(l);
  /* the space at an edge of the mark stays out of it */
  const mid = l.slice(i, e + 1).map(y => Object.assign({}, y)), last = mid[mid.length - 1], pre = /^\s*/.exec(mid[0].t)[0]; mid[0].t = mid[0].t.slice(pre.length);
  const post = /\s*$/.exec(last.t)[0]; last.t = last.t.slice(0, last.t.length - post.length);
  return flow(l.slice(0, i)) + pre + '<mark>' + flow(mid) + '</mark>' + post + flow(l.slice(e + 1));
}
/* under each segment its terms with their roles, and a tap tells how a term is used */
function ctxRoles(x, k) {
  const l = x.terms[k] || []; if (!l.length) return '';
  const o = l[x.open.startsWith(k + ':') ? +x.open.split(':')[1] : -1];
  return '<div class="ctxroles">' + l.map((h, i) => '<button data-role="' + k + ':' + i + '" aria-expanded="' + (x.open === k + ':' + i) + '"><b>' + esc(h.t.w) + '</b> ' + esc(h.role) + '</button>').join('') + (o ? '<p>' + esc(o.t.text) + '</p>' : '') + '</div>';
}
function ctxHtml(x) {
  const a = ctxAt(x.r, x.lo).a, z = ctxAt(x.r, x.hi - 1).a; let page = a;
  const one = k => { const p = ctxAt(x.r, k).a, head = p !== page ? '<span class="trpage">' + dafName(p) + '</span>' : ''; page = p; return head + '<p data-seg="' + k + '"' + (k >= x.i0 && k <= x.i1 ? ' class="hit"' : '') + '>' + x.html[k] + '</p>' + (x.own && x.own.k === k ? ownHtml({ own: true, g: x.own.g }) : '') + ctxRoles(x, k); };
  return '<div class="trlayer trctx"><span class="label">הדיון כולו, ' + dafName(a) + (z > a ? ' עד ' + dafName(z) : '') + '</span><p class="small muted">הגמרא ברצף ובעברית, מתוך ביאור שטיינזלץ. מה שחיפשת מסומן. מתחת לכל קטע מונחי הסוגיה שבו ותפקידם, ולחיצה על מונח מסבירה אותו.' + (Object.values(x.html).some(h => h.includes('class="own"')) ? ' מילה עם קו מנוקד תורגמה בפשיטא.' : '') + '</p>' +
    (x.lo > 0 ? '<button class="link start" data-ctx-more="up">מה היה לפני כן</button>' : '') +
    x.blocks.map((b, k) => { if (!b.open) return '<button class="trgap" data-gap="' + k + '">עוד ' + (b.to - b.from) + ' קטעים מהדיון</button>'; let h = ''; for (let i = b.from; i < b.to; i++) h += one(i); return h; }).join('') +
    (x.hi < x.r.n ? '<button class="link start" data-ctx-more="down">מה בא אחר כך</button>' : '') + '</div>';
}
/* the word looked up, marked in the segment it stands in */
function oneMark(h) { const n = res.tokens[0].n; return h.replace(/<[^>]*>|[א-ת]+(?:["'׳״][א-ת]+)*/g, m => m[0] !== '<' && trNorm(m) === n ? '<mark>' + m + '</mark>' : m); }
function cardHtml(c, id) {
  const whole = !!tr.whole[id], more = c.rows.some(r => r.full && (r.before || r.after)) || c.rows.some(r => r.full && r.rashi.some(x => !x.on));
  /* only Rashi on these very words (owner, 22.12.2026); his other comments come with the whole segment */
  const rashi = c.rows.flatMap(r => r.rashi.filter(x => whole && !c.subs || x.on));
  const sw = (k, t) => '<button class="chip trsw" data-sw="' + k + '" aria-pressed="' + mem[k] + '">' + t + '</button>';
  return '<section class="trcard trfound" data-card="' + id + '"><span class="label">' + esc(c.ref) + (c.near ? ' (נוסח דומה)' : '') + '</span>' +
    (c.near ? '<p class="trsrc">' + esc(c.txt) + '</p>' : '') +
    '<p class="trline">' + c.lit.map((x, k) => x.own ? '<i class="own" role="button" tabindex="0" data-own="' + k + '" aria-expanded="' + (tr.own[id] === k) + '">' + esc(x.t) + '</i>' : esc(x.t)).join(' ') + '</p>' + ownHtml(c.lit[tr.own[id]]) + moreHtml(c.more, c.not) +
    '<div class="trsws">' + sw('biur', 'ביאור שטיינזלץ') + (rashi.length ? sw('rashi', 'רש"י') : '') + (c.at ? '<button class="chip trsw" data-ctx aria-pressed="' + !!tr.ctx[id] + '">כל ההקשר</button>' : '') + '</div>' +
    (tr.ctx[id] && tr.ctx[id].blocks.length ? ctxHtml(tr.ctx[id]) : '') +
    (mem.biur ? '<div class="trlayer">' + c.rows.map(r => '<p class="trbiur">' + (whole && r.full ? (c.subs ? oneMark : x => x)(biurHtml(biurCut('', r.full, 0, 0).parts)) : (r.before ? '... ' : '') + biurHtml(r.cut) + (r.after ? ' ...' : '')) + '</p>').join('') + '</div>' : '') +
    (mem.rashi && rashi.length ? '<div class="trlayer trrashi"><span class="label">רש"י</span>' + rashi.map(x => '<p>' + (x.d ? '<b>' + esc(x.d) + '</b> ' : '') + esc(x.t) + '</p>').join('') + '</div>' : '') +
    (c.subs > 1 ? '<div class="trsub row between"><span class="small muted">קטע ' + (c.sub + 1) + ' מתוך ' + c.subs + ' בעמוד הזה</span><button class="link" data-sub>לקטע הבא</button></div>' : '') +
    '<div class="tracts"><button class="link" data-copy>העתקה</button>' + (more ? '<button class="link" data-whole>' + (whole ? 'רק מה שחיפשתי' : 'הקטע המלא') + '</button>' : '') +
    '<a class="sflink" href="' + esc(c.url) + '" target="_blank" rel="noopener">לפתיחה בספריא ↗</a></div></section>';
}

/* ---------- the terms of the discussion and what each one does in it (terms.js) ---------- */
/* the terms of a text with their roles, in its order, each once: [{ t, role, len }]. biur: the commentary on it, when there is one */
function rolesOf(tokens, biur) {
  const out = [];
  for (const h of termHits(tokens, trSpell)) {
    const ws = tokens.slice(h.k, h.k + h.len).map(x => x.n), lead = biur.map(p => biurLead(p, ws)).find(Boolean), role = termRole(h.t, lead);
    if ((role || h.len === tokens.length) && !out.some(o => o.t === h.t && o.role === role)) out.push({ t: h.t, role, len: h.len });
  }
  return out;
}
const termOfEntry = e => termOf(e.w, ...(e.v || []));
/* the text is one term, and the card of its entry already tells its role */
function roleOnCard(l) { return l.length === 1 && l[0].len === res.tokens.length && (res.terms.some(x => termOfEntry(termIndex()[x.i]) === l[0].t) || (res.us.length === 1 && res.us[0].i >= 0 && termOfEntry(D[res.us[0].i]) === l[0].t)); }
function rolesHtml() {
  const l = res.roles; if (!l.length || roleOnCard(l)) return '';
  const show = tr.roles ? l : l.slice(0, 6);
  return '<section class="trcard" id="tr-roles"><span class="label">מונחי הסוגיה</span>' + show.map(h => '<div class="trrole"><b>' + esc(h.t.w) + '</b>' + roleHtml(h.t, h.role) + '</div>').join('') +
    (l.length > show.length ? '<button class="link start" id="tr-roles-more">עוד ' + (l.length - show.length) + '</button>' : '') + '</section>';
}

/* ---------- 2. expressions and concepts ---------- */
function reviewHtml(e) { return S.prog[pid(e)] ? '<span class="small muted">' + esc(stageName(e)) + '</span>' : studyOk(e) ? '<button class="link" data-add="' + esc(pid(e)) + '">הוספה לכרטיסי החזרה</button>' : ''; }
/* brief: the role is told in the section of the terms, and the card leaves it out */
function entryHtml(e, brief) {
  const t = brief ? null : termOfEntry(e);
  return '<div class="trentry"><div class="row between"><b>' + vw(e) + '</b>' + starHtml(e) + '</div><p>' + esc(glossTxt(e)) + '</p>' + (t ? roleHtml(t) : '') + '<span class="src">' + esc(e.cn ? cSource(e) : countLine(e)) + '</span>' +
    '<div class="tracts">' + reviewHtml(e) + '<button class="link" data-entry="' + esc(pid(e)) + '">לערך במילון</button></div></div>';
}
function termsHtml(list) {
  if (!list.length) return '';
  const show = tr.terms ? list : list.slice(0, 3);
  return '<section class="trcard" id="tr-terms"><span class="label">ביטויים ומושגים</span>' + show.map(x => { const e = termIndex()[x.i], t = termOfEntry(e); return entryHtml(e, !!t && !roleOnCard(res.roles) && res.roles.some(h => h.t === t)); }).join('') +
    (list.length > show.length ? '<button class="link start" id="tr-terms-more">עוד ' + (list.length - show.length) + '</button>' : '') + '</section>';
}

/* ---------- 3. word by word ---------- */
const FINAL = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };
const BIN = { K: 'פעל (קל)', P: 'פַּעֵל (כמו פיעל)', A: 'אפעל (כמו הפעיל)', T: 'אתפעל (כמו נפעל)', Q: 'אתפַּעל (כמו התפעל)' }, TENSE = { p: 'עבר', f: 'עתיד', n: 'בינוני (הווה)', s: 'בינוני פעול', c: 'ציווי', i: 'מקור' };
const WHO = { '3ms': 'נסתר (הוא)', '3fs': 'נסתרת (היא)', '3mp': 'נסתרים (הם)', '3fp': 'נסתרות (הן)', '2ms': 'נוכח (אתה)', '2fs': 'נוכחת (את)', '2mp': 'נוכחים (אתם)', '1s': 'מדבר (אני)', '1p': 'מדברים (אנחנו)' };
function verbHtml(w, he) {
  const v = verbPick(V, trNorm(w), he); if (!v) return '';
  const or = (l, m) => l.map(x => m[x]).join(' או '), row = (k, t) => t ? '<span><i>' + k + '</i> ' + t + '</span>' : '';
  return '<div class="trverb" data-verb="' + esc(w) + '"><b>' + esc(w) + '</b>' + row('שורש', [...v.root].map((c, i, a) => i === a.length - 1 && FINAL[c] || c).join('־')) + row('בניין', BIN[v.b]) + row('זמן', or(v.t, TENSE)) + row('גוף', or(v.who, WHO)) + (v.o ? row('מושא', 'כינוי בסוף המילה') : '') + '</div>';
}
/* the meanings to choose from: this one, the others of the context, and the senses of the dictionary */
function meanings(u) {
  const now = unitHe(u), out = [], seen = new Set(), put = t => { t = String(t || '').trim(); const k = trTokens(t).map(x => x.n).join(' '); if (k && !seen.has(k)) { seen.add(k); out.push(t); } };
  put(u.he); u.o.forEach(put);
  if (u.i >= 0 && !u.plain) String(gloss(D[u.i])).replace(/\([^)]*\)/g, '').split(/[;,]/).filter(x => x.trim().split(' ').length <= 4).slice(0, 4).forEach(x => put(trJoin(u.pre, x.trim().replace(/^גם: /, ''))));
  if (now && !out.includes(now)) out.unshift(now);
  return out;
}
/* what is said of a doubt: a meaning to choose, a translation taken out of that of a whole phrase, or a word that is not known */
function doubtHtml(u, he) {
  if (!he) return u.all ? 'לא מצאתי תרגום למילה לבדה. הביאור מתרגם אותה יחד עם המילים שלידה: "' + esc(u.all) + '".' : 'המילה הזאת לא מוכרת לי.';
  return u.rest || u.form ? 'יש כאן ספק: התרגום הוצא מתוך תרגום של משפט שלם.' : 'יש כאן ספק. כדאי לבדוק אם משמעות אחרת מתאימה יותר.';
}
function panelHtml(u) {
  if (!u) return '';
  const he = unitHe(u), ms = meanings(u), toks = res.tokens.slice(u.k, u.k + u.len);
  const es = (u.i >= 0 ? [D[u.i]] : u.len > 1 ? [...new Set(toks.map(x => wordIndex().exact.get(x.n)).filter(i => i !== undefined))].map(i => D[i]) : []).map(e => e.into || e);
  /* the word is a term that is no entry of the dictionary; for a text that is one word the section of the terms tells it */
  const one = res.us.length > 1 ? termOf(u.t) : null;
  return '<div class="trpanel">' + (res.us.length > 1 ? '<p class="trhead"><b>' + esc(u.t) + '</b>' + (he ? ' ' + esc(he) : '') + '</p>' : '') +
    (u.own ? '<p class="small muted">התרגום שלך. <button class="link" data-unown>ביטול התיקון</button></p>' : u.d && !tr.pick[u.k] ? '<p class="small trdoubt">' + doubtHtml(u, he) + '</p>' : u.plain && !u.he || u.kept || u.heb && !he ? '<p class="small muted">נשארת כמו שהיא, כי כאן היא כנראה עברית או שם.</p>' : !he ? '<p class="small muted">לא מצאתי לה תרגום. בדרך כלל זו מילה בעברית או שם.</p>' : '') +
    (ms.length > 1 ? '<div class="chips trms" role="group" aria-label="משמעויות">' + ms.map(m => '<button class="chip" data-he="' + esc(m) + '" aria-pressed="' + (m === he) + '">' + esc(m) + '</button>').join('') + '</div>' : '') +
    (u.plain ? '' : toks.map(x => verbHtml(x.t, u.len === 1 ? he : '')).join('')) + es.map(e => entryHtml(e)).join('') + (one && !es.some(e => termOfEntry(e) === one) ? roleHtml(one) : '') + wrongHtml(u.t, he, 'u') + '</div>';
}
/* "התרגום שגוי": one tap reports that the translation is wrong (a number only), and the reader may write the right one, which is
   kept in "my dictionary" and used from now on; the text itself goes out only by mail, when the reader sends it */
function wrongHtml(text, he, id) {
  if (tr.wrong !== id) return '<button class="link start" data-wrong="' + id + '">התרגום שגוי</button>';
  const body = 'דיווח על תרגום שגוי בפשיטא, גרסה ' + VERSION + '\n\nהטקסט: ' + text + '\nהתרגום שהוצג: ' + (he || 'אין') + '\nהתרגום הנכון: ';
  return '<div class="field trwrong"><label for="tr-right">התרגום הנכון של "' + esc(text) + '"</label><input id="tr-right" maxlength="200" autocomplete="off" placeholder="אפשר גם להשאיר ריק ורק לדווח">' +
    '<div class="tracts"><button class="btn" data-save="' + esc(text) + '">שמירה במילון שלי</button><a class="link" id="tr-mail" data-body="' + esc(body) + '" href="' + esc(mailUrl(body)) + '">שליחת דיווח במייל</a><button class="link" data-wrong="">ביטול</button></div></div>';
}
function mailUrl(body) { return 'mailto:' + FEEDBACK_EMAIL + '?subject=' + encodeURIComponent('דיווח על תרגום שגוי') + '&body=' + encodeURIComponent(body); }
function lineOf(us) { return us.map(u => (unitHe(u) || u.t) + u.p).join(' '); }
/* names and plain Hebrew only: nothing to translate, and no word that is not known */
const hebrew = us => us.length > 0 && us.every(u => !unitHe(u) && !u.d);
function wordsHtml(us, found) {
  if (!us.length) return '';
  const one = us.length === 1, some = us.some(unitHe), text = res.tokens.map(x => x.t).join(' ');
  /* a name or plain Hebrew: its places are the answer, and with none the line of the places says so (2.1.4) */
  if (!some && found) return '';
  if (hebrew(us) && (!res.done || res.places.length || lost(res) && (res.n > 1 || us[0].plain || us[0].kept || us[0].heb))) return '';
  return '<section class="trcard" id="tr-words"><span class="label">' + (one ? 'תרגום' : 'מילה במילה, לפי ההקשר') + '</span>' +
    (found ? '' : '<p class="trline" id="tr-line">' + us.map(u => { const h = unitHe(u); return h ? esc(h) + esc(u.p) : '<i>' + esc(u.t) + esc(u.p) + '</i>'; }).join(' ') + '</p>') +
    (some || one ? '' : '<p class="small muted">לא מצאתי כאן מילים בארמית שאני מכיר.</p>') +
    (one ? '' : '<div class="trwords">' + us.map((u, k) => { const h = unitHe(u), d = u.d && !tr.pick[u.k]; return '<button class="tru' + (h ? '' : ' same') + (d ? ' doubt' : '') + '" data-k="' + k + '" aria-expanded="' + (tr.open === k) + '"><b>' + esc(u.t) + '</b><span>' + (h ? esc(h) : d ? 'לא מוכרת' : '&nbsp;') + (d && h ? ' <i aria-label="ספק">?</i>' : '') + '</span></button>'; }).join('') + '</div>') +
    panelHtml(one ? us[0] : us[tr.open]) +
    (one ? '' : '<p class="small muted">תרגום אוטומטי. לחיצה על מילה מציגה משמעויות נוספות, ניתוח וערך במילון, וסימן שאלה מסמן ספק.</p>' + (us.length <= 14 && !found && !us[tr.open] ? wrongHtml(text, lineOf(us), 'all') : '')) + '</section>';
}

/* ---------- 4. many places ---------- */
/* the search was made, and the text stands nowhere */
const lost = r => r.done && !r.off && !r.places.length;
function placesHtml(r) {
  const n = r.places.length, one = r.n === 1, times = x => x === 1 ? 'פעם אחת' : x === 2 ? 'פעמיים' : x.toLocaleString('en-US') + ' פעמים';
  /* the same word after joining letters is told by itself, and a tap looks it up */
  const forms = one && r.forms.length ? '<div class="trforms"><span class="small muted">' + (n ? 'ועוד' : 'יש') + ' עם אותיות לפני המילה, לא בספירה:</span><div class="chips">' + r.forms.slice(0, tr.list > MANY || !n ? 24 : 6).map(f => '<button class="chip" data-form="' + esc(wordEnd(f.w)) + '">' + esc(wordEnd(f.w)) + ' ' + f.n.toLocaleString('en-US') + '</button>').join('') + '</div></div>' : '';
  if (lost(r)) return '<section class="trcard" id="tr-none"><p class="small muted">' + (one ? 'לא מצאתי את המילה הזאת בש"ס בכתיב הזה.' : 'לא מצאתי את המילים האלה ברצף בש"ס.') + '</p>' + forms + '</section>';
  if (!n || (n <= AUTO && r.n >= 3)) return '';
  const label = (r.near ? 'נוסח דומה מופיע ' : 'מופיע ') + (one ? times(r.times) + ' בש"ס' + (r.times > 1 ? ', ' + (n === 1 ? 'בעמוד אחד' : 'ב־' + n.toLocaleString('en-US') + ' עמודים') : '') : (n === 1 ? 'במקום אחד' : 'ב־' + n.toLocaleString('en-US') + ' מקומות') + ' בש"ס'), show = r.places.slice(0, tr.list);
  return '<section class="trcard" id="tr-places"><button class="trmany" id="tr-many" aria-expanded="' + !!tr.list + '"><span>' + label + '</span><i>' + (tr.list ? '▴' : '▾') + '</i></button>' +
    (show.length ? '<div class="chips">' + show.map((p, k) => { const x = shasAt(io.start, p); return '<button class="chip" data-place="' + k + '" aria-pressed="' + (tr.at === k) + '">' + esc(io.toc.list[x.t][2]) + ' ' + dafName(x.a).replace('דף\u00a0', '') + '</button>'; }).join('') + '</div>' +
      (n > show.length ? '<button class="link start" id="tr-more">' + (one ? 'עוד עמודים' : 'עוד מקומות') + '</button>' : '') + forms : '') + '</section>' + (tr.list && r.card ? cardHtml(r.card, 'p' + tr.at + '.' + tr.sub) : '');
}
const wordEnd = n => n.length > 1 && FINAL[n[n.length - 1]] ? n.slice(0, -1) + FINAL[n[n.length - 1]] : n;

/* ---------- the screen ---------- */
function draw() {
  const box = view && view.querySelector('#tr-out'); if (!box || !box.isConnected) return;
  if (!res) {
    box.innerHTML = '';
    return;
  }
  const r = res, found = r.cards.length > 0;
  if (tr.only) { box.innerHTML = (r.note ? '<p class="small muted" id="tr-note">' + (r.off ? 'המקומות בש"ס נטענים מהרשת, וכרגע אין חיבור.' : r.note) + '</p>' : '') + r.cards.map((c, k) => cardHtml(c, 'c' + k)).join('') + placesHtml(r); bind(box); return; }
  box.innerHTML = (r.note ? '<p class="small muted" id="tr-note">' + r.note + '</p>' : '') + r.cards.map((c, k) => cardHtml(c, 'c' + k)).join('') +
    (found ? '<p class="small muted trcredit">ביאור הרב עדין אבן ישראל שטיינזלץ, הוצאת קורן, מתוך ספריא (CC-BY-NC).' + (r.cards.some(c => c.lit.some(x => x.own)) ? ' מילה עם קו מנוקד תורגמה בפשיטא, ולחיצה עליה מציגה את המילה שבגמרא.' : '') + '</p>' : '') +
    rolesHtml() + termsHtml(r.terms) + wordsHtml(r.us, found && !r.near) + placesHtml(r);
  bind(box);
}
function bind(box) {
  const all = (s, fn) => box.querySelectorAll(s).forEach(b => { b.onclick = ev => fn(b, ev); }), r = res;
  all('[data-sw]', b => { const k = b.dataset.sw; mem[k] = !mem[k]; keep(); draw(); });
  all('[data-whole]', b => { const id = b.closest('[data-card]').dataset.card; tr.whole[id] = !tr.whole[id]; draw(); });
  const card = b => { const id = b.closest('[data-card]').dataset.card; return [id[0] === 'c' ? r.cards[+id.slice(1)] : r.card, id]; };
  const noNet = () => toast('ההקשר נטען מהרשת, וכרגע אין חיבור');
  all('[data-ctx]', async b => {
    const [c, id] = card(b); if (tr.ctx[id]) { delete tr.ctx[id]; draw(); return; }
    b.disabled = true; try { await openCtx(c, id); track('translate_context', {}); } catch (e) { delete tr.ctx[id]; noNet(); } if (res === r) draw();
  });
  all('[data-gap]', b => { tr.ctx[card(b)[1]].blocks[+b.dataset.gap].open = true; draw(); });
  all('[data-ctx-more]', async b => {
    const [c, id] = card(b), x = tr.ctx[id], up = b.dataset.ctxMore === 'up', lo = x.lo, hi = x.hi; b.disabled = true;
    try {
      if (up) { const [n] = ctxAround(x.r, lo - 1, lo - 1, true); await growCtx(c, x, n, hi); x.blocks.unshift({ from: n, to: lo, open: true }); }
      else { const [, n] = ctxAround(x.r, hi, hi, true); await growCtx(c, x, lo, n); x.blocks.push({ from: hi, to: n, open: true }); }
    } catch (e) { noNet(); }
    if (res === r) draw();
  });
  all('[data-copy]', b => { const id = b.closest('[data-card]').dataset.card, c = id[0] === 'c' ? r.cards[+id.slice(1)] : r.card; copyText([c.more && c.more.before, c.not, c.txt, c.more && c.more.after].filter(Boolean).join(' ') + '\n' + c.lit.map(x => x.t).join(' ') + '\n' + c.ref.replace(/\u00a0/g, ' ') + '\n' + c.url); });
  all('[data-entry]', b => { const e = byId(b.dataset.entry); if (e) openEntry(e); });
  all('[data-add]', b => { const e = byId(b.dataset.add); if (!e) return; addReview(e); track('translate_review', {}); toast('נוסף. יחכה לך בלימוד של היום'); draw(); });
  const own = b => { const id = b.closest('[data-card]').dataset.card, k = +b.dataset.own; tr.own[id] = tr.own[id] === k ? -1 : k; draw(); const n = view.querySelector('[data-card="' + id + '"] [data-own="' + k + '"]'); if (n) n.focus({ preventScroll: true }); };
  all('[data-own]', own); box.querySelectorAll('[data-own]').forEach(b => { b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); own(b); } }; });
  const ctxOwn = b => { const x = tr.ctx[card(b)[1]], k = +b.closest('[data-seg]').dataset.seg, g = b.dataset.ctxown; x.own = x.own && x.own.k === k && x.own.g === g ? null : { k, g }; draw(); };
  all('[data-ctxown]', ctxOwn); box.querySelectorAll('[data-ctxown]').forEach(b => { b.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ctxOwn(b); } }; });
  all('[data-role]', b => { const x = tr.ctx[card(b)[1]]; x.open = x.open === b.dataset.role ? '' : b.dataset.role; draw(); });
  all('#tr-roles-more', () => { tr.roles = true; draw(); });
  all('#tr-terms-more', () => { tr.terms = true; draw(); });
  all('.tru[data-k]', b => { const k = +b.dataset.k; tr.open = tr.open === k ? -1 : k; tr.wrong = ''; draw(); });
  const unit = () => r.us.length === 1 ? r.us[0] : r.us[tr.open];
  all('[data-he]', b => { tr.pick[unit().k] = b.dataset.he; draw(); });
  all('[data-unown]', () => { setOwn(unit().t, ''); toast('התיקון בוטל'); again(); });
  all('[data-wrong]', b => { tr.wrong = b.dataset.wrong; if (tr.wrong) track('translate_wrong', { words: tr.wrong === 'all' ? r.tokens.length : unit().len }); draw(); const i = $('tr-right'); if (i) i.focus(); });
  all('[data-save]', b => {
    const v = $('tr-right').value.trim(); tr.wrong = '';
    if (!v) { toast('תודה, הדיווח נרשם'); draw(); return; }
    setOwn(b.dataset.save, v); toast('נשמר במילון שלך'); again();
  });
  const right = $('tr-right'), mail = $('tr-mail'); if (right && mail) right.oninput = () => { mail.href = mailUrl(mail.dataset.body + right.value.trim()); };
  all('#tr-many', () => { tr.list = tr.list ? 0 : MANY; tr.at = -1; tr.sub = 0; r.card = null; draw(); });
  all('#tr-more', () => { tr.list += 40; draw(); });
  const place = async (at, sub) => { tr.at = at; try { const c = await (r.n === 1 ? wordCard(r.places[at], sub) : makeCard(r.places[at], r.near)); if (res === r && tr.at === at) { tr.sub = sub; r.card = c; if (c && c.subs) tr.whole['p' + at + '.' + sub] = true; draw(); const el = box.querySelector('[data-card^="p"]'); if (el) el.scrollIntoView({ block: 'start' }); } } catch (e) { toast('המקום הזה נטען מהרשת, וכרגע אין חיבור'); } };
  all('[data-place]', b => place(+b.dataset.place, 0));
  all('[data-sub]', () => place(tr.at, (r.card.sub + 1) % r.card.subs));
  all('[data-form]', b => openText(b.dataset.form));
  bindStars(box, draw);
}
function byId(k) { return BY.get(k) || CN.find(c => c.key === k); }
/* the units again after an own translation was saved or taken back, with the source as it was found */
/* the units settled by the places found. A phrase that is quoted in many places is not settled by one of them, but any of them tells that it is a verse */
function settled(r) {
  const us = unitsOf(r.tokens, r.terms); if (r.cards.length) return settle(us, r.tokens, r.cards);
  if (!r.verse) return r.n > 1 && r.places.length ? us : trVerse(us, r.tokens);
  const vs = trSettle(us, r.tokens, r.verse.rows.flatMap(x => x.cut || []), senses, readAll); return us.map((u, k) => vs[k].verse ? vs[k] : u);
}
function again() { if (tr.only) return; res.us = settled(res); tr.open = -1; tr.pick = {}; draw(); remember(); }
function unitsOf(tokens, found) {
  const us = translate(tokens);
  /* the whole text is one entry, and its card already says what it means: here its words one by one */
  if (us.length === 1 && tokens.length > 1 && !us[0].own && found.length && found[0].len === tokens.length) return tokens.flatMap((x, k) => translate([x]).map(u => Object.assign(u, { k })));
  return us;
}
const same = a => trTokens(a).map(x => x.n).join(' ');
/* a translation goes into the history once the typing rests; a text that grew out of the last one takes its place */
function remember() {
  if (!res || !res.done) return;
  const line = res.cards.length ? res.cards[0].lit.map(x => x.t).join(' ') : res.terms.length && res.terms[0].len === res.tokens.length ? trShort(gloss(termIndex()[res.terms[0].i])) : lineOf(res.us), k = same(tr.q), last = mem.hist[0];
  if (last && Date.now() - last.at < 60000 && (k.startsWith(same(last.q)) || same(last.q).startsWith(k))) mem.hist.shift();
  mem.hist = [{ q: tr.q.trim(), line, at: Date.now(), src: res.cards.map(c => Object.assign({}, c, { rows: c.rows.map(r => Object.assign({}, r, { full: '', rashi: r.rashi.filter(x => x.on) })) })) }].concat(mem.hist.filter(h => same(h.q) !== k)).slice(0, HIST); keep();
}
async function run() {
  const me = ++seq; if (!view || !view.querySelector('#tr-out')) return;
  const tokens = trTokens(tr.q);
  if (!tokens.length) { res = null; draw(); return; }
  /* without the files (offline before they were ever loaded) the dictionary alone translates */
  try { await loadGloss(); } catch (e) { /* the dictionary */ }
  if (me !== seq) return;
  const T = termIndex(), found = trTerms(tokens, T.ix).map(x => Object.assign(x, { w: T[x.i].w }));
  const r = res = { tokens, terms: found, us: unitsOf(tokens, found), roles: rolesOf(tokens, []), n: tokens.length, cards: [], places: [], forms: [], times: 0, near: false, note: '', done: false };
  if (tokens.length === 1) {
    r.note = 'מחפש בש"ס...'; draw();
    try {
      await loadShas(); const n = tokens[0].n, f = wordFind(await io.word(wordShard(n)), n), at = wordStarts(io.start); if (me !== seq) return;
      r.places = f.at.map(k => at[k]); r.times = f.n; r.forms = f.forms; r.note = '';
    } catch (e) { if (me !== seq) return; r.off = true; r.note = 'המקומות בש"ס נטענים מהרשת, וכרגע אין חיבור.'; }
  } else {
    r.note = 'מחפש בש"ס...'; draw();
    try {
      await loadShas(); const s = await shasSearch(io, tokens); if (me !== seq) return;
      r.places = s.places; r.near = s.near;
      if (tokens.length >= 3 && s.places.length <= AUTO) { const cs = await Promise.all(s.places.map(p => makeCard(p, s.near))); if (me !== seq) return; r.cards = cs.filter(Boolean); if (r.cards.length && !s.near) r.roles = rolesOf(tokens, r.cards[0].rows.map(x => biurParts(x.full || ''))); }
      if (!r.cards.length && s.places.length && !s.near && trMaybeVerse(r.us, tokens)) { r.verse = await makeCard(s.places[0]); if (me !== seq) return; }
      r.note = '';
    } catch (e) {
      if (me !== seq) return;
      const h = mem.hist.find(x => same(x.q) === same(tr.q)); r.places = []; r.off = true;
      if (h && h.src && h.src.length) { r.cards = h.src; r.note = ''; } else r.note = 'החיפוש בש"ס נטען מהרשת, וכרגע אין חיבור. התרגום כאן הוא מילה במילה.';
    }
  }
  r.us = settled(r); r.done = true; if (!tr.list && r.places.length && (tr.only || hebrew(r.us))) tr.list = MANY; draw();
  setTimeout(() => { if (me !== seq || res !== r || tr.only) return; remember(); if (tracked !== tr.q) { tracked = tr.q; /* how much the box is used, never what was typed */ track('translate', { words: tokens.length, found: r.places.length }); } }, 1500);
}
let timer = null;
function typed(v, now) { Object.assign(tr, { q: v.slice(0, MAX), open: -1, pick: {}, terms: false, roles: false, list: 0, at: -1, sub: 0, whole: {}, ctx: {}, own: {}, wrong: '' }); clearTimeout(timer); timer = setTimeout(() => run().catch(() => toast('התרגום לא נטען. נסו שוב')), now ? 0 : 180); }
/* root: the place dict.js keeps for it on the screen of the search; q: the text of the box */
/* only: just the places, inside the row of an open word. One box at a time: the one before is emptied */
function renderTranslate(root, q, only) {
  const first = view !== root || !root.querySelector('#tr-out'); if (view && view !== root) view.innerHTML = ''; view = root; tr.only = !!only;
  if (first) { root.innerHTML = '<div id="tr-dl"></div><div id="tr-out" aria-live="polite"></div>'; dlDraw(); }
  if (first || q !== tr.q) typed(q, first);
  /* the browser tests download only when they ask (&shas) */
  if (first && (!/[?&]test\b/.test(location.search) || /[?&]shas\b/.test(location.search))) download();
}
/* "ניקוי" of the last searches clears the last translations too */
function forget() { mem.hist = []; keep(); }

export { forget, renderTranslate };
