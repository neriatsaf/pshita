/* פשיטא: the rules for words and definitions, with no screen and no browser in them, so tools/ can load the same file:
   letters and spelling (norm, xwLetters), and when a crossword definition gives its answer away (answerInGloss, rootLeak, xwVague).
   The same rules as tools/make-daily.js; tools/check-data.js checks that the two agree on every board and definition */
/* ---------- letters ---------- */
const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
function norm(s) {
  return String(s).replace(/[֑-ׇ]/g, '').replace(/["'׳״־-]/g, '').replace(/[ךםןףץ]/g, c => FIN[c]).replace(/\s+/g, ' ').trim();
}
function stripPrefix(s) { return s.replace(/^(וד|ו|ד)(?=.{2,})/, ''); }
function xwLetters(s) { return String(s).replace(/[\u0591-\u05C7]/g, '').replace(/[^\u05d0-\u05ea]/g, ''); }
/* the answer must not show in its own definition: a whole word of the definition, once the prefixes ה ו ב ל כ מ ש
   and the endings ים ות ין are taken off, may not be the answer (so "טל" is not caught by "טלטול"). The same rule as tools/make-daily.js */
function answerInGloss(ans, text) {
  const ENDS = ['ימ', 'ות', 'ינ'];   /* ים ות ין, with the final letters made plain */
  const forms = t => { const out = new Set([t]); let x = t;
    /* one prefix letter may leave two letters (הטל); two or three must leave three (מונח is not מ+ו+נח) */
    for (let i = 0; i < 3 && /^[הובלכמש]/.test(x) && x.length > (i === 0 ? 2 : 3); i++) { x = x.slice(1); out.add(x); }
    for (const v of [...out]) for (const end of ENDS) if (v.endsWith(end) && v.length - 2 >= 2) out.add(v.slice(0, -2));
    const k = t.replace(/[וי]/g, ''); if (k.length >= 3) out.add('~' + k);   /* a spelling with or without ו and י */
    return out; };
  const words = String(ans).split(/\s+/).map(x => norm(xwLetters(x))).filter(w => w.length >= 2).map(w => {
    const f = new Set([w]); for (const end of ENDS) if (w.endsWith(end) && w.length - 2 >= 2) f.add(w.slice(0, -2));
    const k = w.replace(/[וי]/g, ''); if (k.length >= 3) f.add('~' + k); return f; });
  const toks = (String(text).match(/[\u05d0-\u05ea]+/g) || []).map(norm);
  const WORDS_A = String(ans).split(/\s+/).map(x => norm(xwLetters(x)));
  /* an Aramaic noun or word that ends in א, and its Hebrew translation without the א: שבתא and שבת, דמא and דם, בשרא and בשר.
     The stem is compared as written and with ו and י left out on both sides */
  const stems = WORDS_A.filter(w => w.length >= 3 && w.endsWith('א')).map(w => { const s = w.slice(0, -1); return [s, s.replace(/[וי]/g, '')]; });
  if (stems.length && toks.some(t => { const f = [t]; let x = t; for (let i = 0; i < 2 && /^[הובלכמשד]/.test(x) && x.length > 2; i++) { x = x.slice(1); f.push(x); }
    return f.some(v => stems.some(([s, ks]) => v === s || (ks.length >= 2 && v.replace(/[וי]/g, '') === ks))); })) return true;
  return toks.some(t => { const f = forms(t); return words.some(ws => [...ws].some(w => f.has(w))); });
}
/* ---------- the short meaning of a card (2.1.0; owner, 29.12.2026: "כן, פירוש קצר") ----------
   The text of an entry holds everything: "אמור, אומַר; אימא: שמא; אֵם (אמא)". A card shows one short main meaning, and under it, small and only with
   the answer, each of the others on a line of its own. The data keep their form (";" between meanings, "phrase: meaning", a phrase also in brackets).
   splitGloss: own, the meanings of the word itself { t, note }, note being what its bracket adds; exps, the phrases { k, t } */
const cutOut = (t, ch) => { const o = []; let d = 0, c = ''; for (const x of String(t)) { if (x === '(') d++; if (x === ')') d--; if (x === ch && !d) { o.push(c); c = ''; } else c += x; } return o.concat(c).map(x => x.trim()).filter(Boolean); };
const NOTE_KEY = /^(סימן לזכירה|ר"ת|שם)/;
function splitGloss(w, g) {
  const own = [], exps = [], n = norm(w), put = (k, t) => { k = k.trim(); t = t.trim(); if (norm(k) === n || k === 'גם') own.push(bare1(t)); else exps.push({ k, t }); };
  const bare1 = s => { const note = []; const t = s.replace(/\s*\(([^)]*)\)/g, (m, b) => { if (/^ר["״]ת$/.test(b)) return m; note.push(b); return ''; }).trim(); return t ? { t, note: note.join('; ') } : { t: s, note: '' }; };
  for (const s0 of cutOut(g, ';')) {
    const later = [], s = s0.replace(/\s*\(([^)]*)\)/g, (m, b) => {
      const keep = [], n0 = later.length; for (const c of b.split(/;\s*/)) { const k = c.indexOf(':'); if (k >= 0) later.push([c.slice(0, k), c.slice(k + 1)]); else if (later.length > n0) later[later.length - 1][1] += '; ' + c; else keep.push(c); }
      return keep.length ? ' (' + keep.join('; ') + ')' : ''; }).trim();
    const k = s.replace(/\([^)]*\)/g, x => '\u0001'.repeat(x.length)).indexOf(':');
    if (k >= 0 && !NOTE_KEY.test(s)) put(s.slice(0, k), s.slice(k + 1)); else if (s) own.push(bare1(s));
    later.forEach(x => put(x[0], x[1]));
  }
  return { own, exps };
}
/* the question that asks for the word out of its meaning: of the alternatives between the commas only those that do not give the word away. Never the word
   itself, alone, with letters before it or with a Hebrew ending; a word that holds it, or that it holds (שבתא: "שבת"), only when nothing else is left.
   '' when nothing is left: such a card asks only from the word to the meaning */
const ending = x => x.replace(/מ$/, 'נ').replace(/א$/, 'ה'), plainer = (a, b) => { let i = 0; for (const c of b) { if (c === a[i]) i++; else if (c !== 'ו' && c !== 'י') return false; } return i === a.length; };
/* one word in two spellings (פוקקין and פוקקים, תרצת and תירצת): the endings of the two languages, and ו or י written or left out, not one in place of the other (אסיר, אסור) */
const spelt = (a, b) => { a = ending(a); b = ending(b); return a === b || plainer(a, b) || plainer(b, a); };
function tellsAll(ws, t) {
  const ks = (String(t).match(/[א-ת"'׳״]+/g) || []).map(norm).filter(Boolean); let soft = false;
  for (const w of ws) for (let i = 0; i + w.length <= ks.length; i++) if (w.every((x, j) => { const k = ks[i + j]; if (k === x) return true;
    const pre = !j && k.endsWith(x) && k.slice(0, -x.length); if (pre && (x.length > 1 || pre === 'ו') && /^[ושהבלכמד]{1,2}$/.test(pre)) return true;
    return x.length > 2 && k.length > 2 && spelt(x, k); })) return 2;
  for (const w of ws) if (w.length === 1 && w[0].length > 2 && ks.some(k => k.includes(w[0]) || (k.length > 2 && w[0].includes(k)))) soft = true;
  return soft ? 1 : 0;
}
function askShort(ways, mains) {
  const ws = ways.map(w => (String(w).match(/[א-ת"'׳״]+/g) || []).map(norm).filter(Boolean)).filter(l => l.length), rest = { t: '', left: mains.map(m => m.t) };
  for (const lim of [0, 1]) {
    const got = mains.map(m => { const l = cutOut(m.t, ',').filter(a => tellsAll(ws, a) <= lim); if (!l.length && m.note && tellsAll(ws, m.note) <= lim && tellsAll(ws, m.t) === 2 && norm(m.t) === ws[0].join('')) return m.note; return l.length ? l.join(', ') + (m.note && tellsAll(ws, m.note) <= lim ? ' (' + m.note + ')' : '') : ''; });
    if (got.some(Boolean)) return { t: got.filter(Boolean).join('; '), left: mains.map((m, i) => { const l = got[i] ? cutOut(m.t, ',').filter(a => tellsAll(ws, a) > lim) : [m.t]; return l.join(', '); }) };
  }
  return rest;
}
/* the card of an entry. nk: its row in nikud.js (a reading, or [[meanings, reading], ...]). pick: the main meanings when it is not the first one alone (MAINS in data.js).
   main: [{ t, note, nk }]; ways: the readings the word is shown in; more: [{ k, t }], the small lines, k a phrase or the reading of a rarer meaning.
   whole: a text the reader wrote: all its meanings stay together, as written */
function cardOf(w, g, nk, pick, whole, alt) {
  const { own, exps } = splitGloss(w, g), rows = Array.isArray(nk) ? nk : null;
  if (!own.length) { const f = exps.shift(); return { main: [{ t: f ? f.k + ': ' + f.t : String(g), note: '', nk: '' }], ways: [], more: exps, ask: { t: '', left: [] } }; }
  /* a row of nikud.js holds the meanings of its reading, sometimes only the first of the alternatives */
  const rs = rows && rows.map(x => ({ nk: x[1], own: splitGloss(w, x[0]).own }));
  own.forEach((s, i) => { const r = rs && (rs.find(x => x.own.some(y => y.t === s.t && y.note === s.note)) || rs.find(x => x.own.some(y => y.t === s.t)) || rs.find(x => x.own.some(y => cutOut(y.t, ',').some(a => cutOut(s.t, ',').includes(a)))));
    s.nk = r ? r.nk : rs ? i ? own[i - 1].nk : rs[0].nk : ''; });
  let main = whole ? own : [own[0]];
  if (pick && !whole) { const l = cutOut(pick, ';').map(p => own.find(s => s.t === p)).filter(Boolean); if (l.length) main = l; }
  const ways = [...new Set(main.map(s => s.nk).filter(Boolean))], full = s => s.t + (s.note ? ' (' + s.note + ')' : ''), more = [], by = new Map();
  own.filter(s => !main.includes(s)).forEach(s => { if (s.nk && !ways.includes(s.nk)) { if (!by.has(s.nk)) { by.set(s.nk, []); more.push({ k: s.nk, l: by.get(s.nk), nk: true }); } by.get(s.nk).push(full(s)); } else more.push({ k: '', t: full(s) }); });
  more.forEach(m => { if (m.l) { m.t = m.l.join('; '); delete m.l; } });
  /* a phrase that is read otherwise than the word in the question has its own reading in it: הוה, and הָוֵה ליה */
  if (rows) exps.forEach(x => { const r = rows.find(y => { const z = splitGloss(w, y[0]); return z.exps.some(q => q.t === x.t) || z.own.some(q => q.t === x.t); }); if (!r || ways.includes(r[1])) return;
    x.kn = x.k.replace(/[א-ת]+/g, k => { const n = norm(k), v = norm(w); return n.endsWith(v) && n.length - v.length < 3 ? k.slice(0, n.length - v.length) + r[1] : k; }); });
  return { main, ways, more: more.concat(exps), ask: askShort([w].concat(alt || []), main) };
}
/* for each letter of a word as written: F a final letter, R one of כ מ נ פ צ written plain, a dot for the rest.
   A final letter may stand only where the crossing word ends too, written final (the same rule as tools/make-daily.js) */
/* a definition that cannot be solved without guessing: only small words, or for two or three letters fewer than two words of content */
const XSMALL = new Set(('של על אל את עם מן לו לה להם להן לנו לי לך לכם אותו אותה אותם אותן אותי אותנו זה זו זאת זהו זוהי אלה אלו הוא היא הם הן ' +
  'אני אנחנו אתה אתם גם אף אם כי כאשר כש כמו אך רק לא אין יש הרי האם וכי מה מי איך כך כן כאן שם עוד כבר אז עד בין אחר אחרי לפני ' +
  'ש ה ו ב ל מ כ ד שהוא שהיא שלו שלה שלהם עליו עליה עליהם ממנו ממנה בו בה בהם לפי אצל').split(' '));
function xwVague(ans, clue) {
  const toks = (String(clue).replace(/\([^)]*\)/g, ' ').match(/[\u05d0-\u05ea"׳״']+/g) || []).map(t => t.replace(/["׳״']/g, ''));
  const content = toks.filter(t => !XSMALL.has(t));
  return !content.length || (norm(xwLetters(ans)).length <= 3 && content.length < 2);
}
/* the root of the answer in its definition: the same test as tools/make-daily.js (rootLeak), so a personal board leaves out
   exactly the entries the daily pool leaves out: a dictionary meaning that gives the Hebrew form of the same word (אדליק: הדליק),
   unless xwclues.js has a definition of its own for it */
const LFIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const lwords = s => String(s).replace(/[֑-ׇ]/g, '').replace(/[^א-ת ]/g, ' ').replace(/[ךםןףץ]/g, c => LFIN[c]).split(/\s+/).filter(Boolean);
const LSKIP = /^(בלשונ|הגמרא|בגמרא|המשנה|במשנה|בארמית|ארמית|לשונ|מילת|שאלה)$/;
const LSTOP2 = new Set('של על אל את עם מן כל זה זו זאת לא כי אם גם מה מי הוא היא הם הן לו לה בו בה מסכת אמורא תנא ספר רבי רב בן בר'.split(' '));
const LENDS = ['יהו', 'יהמ', 'יה', 'יו', 'הו', 'נו', 'ות', 'ימ', 'ינ', 'תי', 'ה', 'ת', 'ו', 'א'];
function lcores(w) {
  const out = new Set(), starts = [w]; let x = w;
  for (let i = 0; i < 3 && /^[הובלכמשדנתאי]/.test(x) && x.length > 3; i++) { x = x.slice(1); starts.push(x); }
  for (const s of starts) { const ends = [s]; for (const e of LENDS) if (s.endsWith(e) && s.length - e.length >= 2) ends.push(s.slice(0, -e.length));
    for (const t of ends) { const k = t.replace(/[ויא]/g, ''); if (k.length >= 2) out.add(k.length >= 3 ? k.slice(0, 3) : k); } }
  return out;
}
function lroot2(w) { const o = new Set(); for (const s of [w, /^[הובלכמשדנתאי]/.test(w) && w.length > 3 ? w.slice(1) : null]) { if (!s) continue;
  const ends = [s]; for (const e of LENDS) if (s.endsWith(e) && s.length - e.length >= 2) ends.push(s.slice(0, -e.length));
  for (const t of ends) { const k = t.replace(/[ויא]/g, ''); if (k.length === 2) o.add(k); } } return o; }
const lskel = w => w.replace(/[ויא]/g, '').replace(/ה$/, '');
const lstrips = t => { const o = new Set([t]); let x = t; for (let i = 0; i < 2 && /^[הובלכמשד]/.test(x) && x.length > 3; i++) { x = x.slice(1); o.add(x); } return o; };
const lcommon = (a, b) => { for (let i = 0; i + 3 <= a.length; i++) if (b.includes(a.slice(i, i + 3))) return true; return false; };
function rootLeak(ans, clue) {
  const aw = lwords(ans), multi = aw.length > 1, tw = lwords(clue).filter(t => !LSKIP.test(t));
  for (const a0 of aw) {
    if (!(multi && a0.length <= 2)) { const A = lcores(a0), A2 = lroot2(a0);
      for (const t0 of tw) { if (t0.length < 2) continue;
        for (const t of lcores(t0)) if (A.has(t) && (t.length === 3 || (t0.length <= 5 && !LSTOP2.has(t0) && A2.has(t)))) return t0; } }
    const S = [...lstrips(a0)].map(lskel);
    for (const t0 of tw) for (const t of [...lstrips(t0)].map(lskel)) for (const a of S) {
      if (a.length >= 3 && lcommon(a, t)) return t0;
      if (a.length === 2 && !(multi && a0.length <= 2) && !LSTOP2.has(t0) && t.length >= 2 && t.length <= 4 && t.includes(a)) return t0;
    }
  }
  return '';
}

/* a plain Hebrew word (27.11.2026, after "עיניהן" on daily #4): an entry of the expanded store whose whole dictionary meaning
   is one Hebrew word that is the entry itself in another spelling, full or short (בצוארו: בצווארו, דיעות: דעות), or with the
   ending ן ין יהן for ם ים יהם (עיניהן: עיניהם, אגוזין: אגוזים). Such a word is Hebrew, not the Aramaic of the Gemara, and the
   crossword never asks for it. The key leaves out ו and י, makes the final letters plain and reads a last נ as מ.
   The callers ask it of the expanded store only (the chosen store and the concepts are never left out by it), and the words
   of HE_KEEP are Aramaic or Talmudic forms of their own that only look so (פריש, ביך, אבוהון, נייחן, לרכוכי...).
   An entry whose meaning is more than one word (חכים: "מחכים, נעשה חכם") is never caught, and needs no place in the list */
const HE_KEEP = new Set(('פריש ביך ידיע תשעין אבוהון נייחן תלמידיהון אבוך הוית אמרית קריבית שאילית תרצת פסיל מיחבר שליט טריד סתיר קביע צליל מהיל חתים גביל לקיט גניב סביל נקיל טב ניגזר ניפרוס מיגליין גליין מיפקיד מידביק מיגבל מיסתכן מיקיל מצלח מסרח מפקר לינק קביר לרכוכי לקרורי לקבולי לזילזולי להרהורי מזוני חמימי נרדי ארנקי בישולי ספוקי טיבותיך שקיך אחריני ידן ידעין נבחין כאיבין הוויין מאיסן').split(' '));
const heKey = w => { let k = String(w).replace(/[\u0591-\u05C7]/g, '').replace(/[ךםןףץ]/g, c => FIN[c]).replace(/[וי]/g, ''); if (k.endsWith('נ')) k = k.slice(0, -1) + 'מ'; return k; };
function plainHebrew(w, gloss) {
  const a = String(w).replace(/[\u0591-\u05C7]/g, '').trim(), g = String(gloss).replace(/[\u0591-\u05C7]/g, '').trim();
  if (HE_KEEP.has(a) || !/^[א-ת]+$/.test(a) || !/^[א-ת]+$/.test(g)) return false;
  return heKey(a) === heKey(g);
}

/* an abbreviation clue (marked with (ר"ת)) must not spell out the acronym itself: no contiguous run of words in the
   definition may have initials (as written, or after stripping a Hebrew prefix ה ו ב ל כ מ ש) that match the answer */
function acronymLeak(ans, clue) {
  if (!/\(ר["״]ת\)/.test(String(clue))) return '';
  const clean = String(clue).replace(/\(ר["״]ת\)/g, ' ');
  const words = (clean.match(/[\u05d0-\u05ea"׳״']+/g) || []).map(w => w.replace(/["׳״']/g, '')).filter(Boolean);
  const parts = String(ans).trim().split(/\s+/).map(x => norm(xwLetters(x))).filter(Boolean);
  const targets = new Set([norm(xwLetters(ans))]);
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    targets.add(last);
    if (last.startsWith('ה') && last.length >= 3) targets.add(last.slice(1));
  }
  const initOpts = w => {
    const b = w.replace(/[ךםןףץ]/g, c => FIN[c]);
    const o = new Set([b[0]]);
    if (b.length >= 3 && /^[הובלכמש]/.test(b[0])) o.add(b[1]);
    if (b.length >= 4 && /^(וה|וב|ול|ומ|וכ|וש|שה|שב|של|שמ|שכ)/.test(b)) o.add(b[2]);
    if (b.length >= 3 && b[0] === 'ו') { o.add('ו' + b[1]); if (b.length >= 4 && /^ו[הבלכמש]/.test(b)) o.add('ו' + b[2]); }
    return [...o];
  };
  const opts = words.map(initOpts);
  function matchAt(tgt, pos, wi) {
    if (pos === tgt.length) return wi;
    if (wi >= opts.length) return -1;
    for (const step of opts[wi]) {
      if (tgt.startsWith(step, pos)) { const end = matchAt(tgt, pos + step.length, wi + 1); if (end >= 0) return end; }
    }
    return -1;
  }
  for (const tgt of targets) {
    if (tgt.length < 2) continue;
    for (let i = 0; i < opts.length; i++) {
      const end = matchAt(tgt, 0, i);
      if (end > i) return words.slice(i, end).join(' ');
    }
  }
  return '';
}

/* the search of the dictionary (28.12.2026): a word that is no headword as it was typed is tried again without the letters that join a word (ב, ל, כ, מ, ש, ה, ו, ד: "במתניתין", "והתנן"),
   and by its spelling with or without ו and י ("אצטריך": איצטריך). q, and the words of the list, as norm() gives them */
function peeled(q) {
  const out = []; let w = q; const i = q.indexOf(' ');
  for (let n = 0; n < 3 && /^[ובלכמשהדא]/.test(w) && (i < 0 ? w.length : w.indexOf(' ')) > 3; n++) { w = w.slice(1); out.push(w); }
  return out;
}
const noVowel = w => { const s = w.replace(/[וי]/g, ''); return s.replace(/ /g, '').length >= 3 ? s : ''; };
/* the rank of a headword that is found only so (names: its spellings), or -1: 0 the word without its joining letters, 1 the word in another spelling, 2 both.
   memo: { q } keeps what was made of the text, for a list of thousands of words */
function looseRank(q, names, memo) {
  if (memo.q !== q) { memo.q = q; memo.cut = peeled(q); memo.bone = noVowel(q); memo.bones = memo.cut.map(noVowel).filter(x => x.length > 3); }
  if (names.some(n => memo.cut.includes(n))) return 0;
  if (!memo.bone) return -1; const near = names.map(noVowel);
  return near.includes(memo.bone) ? 1 : near.some(n => memo.bones.includes(n)) ? 2 : -1;
}
/* a hit on the word itself comes first. When there is one, the text without its first letter counts only as a whole word: "דלמא" is דילמא, and not every "למא" inside another word.
   With none, the word is looked for without its joining letters and in another spelling (looseRank), above the words that only hold the text */
const loose = {};
function ranked(list, rank, names, q) {
  let hits = list.map(e => [rank(e), e]).filter(x => x[0] >= 0);
  if (hits.some(x => x[0] === 0)) hits = hits.filter(x => x[0] % 1 === 0); else for (const e of list) { const r = looseRank(q, names(e), loose); if (r < 0) continue; const h = hits.find(x => x[1] === e); if (h) h[0] = 0.1 + r / 10; else hits.push([0.1 + r / 10, e]); }
  return hits.sort((x, y) => x[0] - y[0]).map(x => x[1]);
}
/* a hit by the text without its first letter: half a rank more when it is only a part of a word */
const word = (t, w) => (' ' + t + ' ').includes(' ' + w + ' '), begins = (t, w) => (' ' + t).includes(' ' + w);
/* mark: the text was typed with the mark of an abbreviation (ש"מ), so a short one is that and not another word */
function searchWords(list, q, glossOf, mark) {
  const qs = stripPrefix(q), cut = qs !== q;
  return ranked(list, e => {
    if (e.ab === q) return q.length > 2 || mark ? 0 : 1;
    if (e.nw === q || e.sw === qs || e.nw === qs || e.alt.some(v => v[0] === q || v[1] === qs || v[0] === qs)) return 0;
    if (e.nw.startsWith(q) || !cut && begins(e.sw, q) || e.alt.some(v => v[0].startsWith(q))) return 1;
    if (cut && (word(e.nw, qs) || word(e.sw, qs))) return 1;
    if (cut && (begins(e.sw, qs) || e.alt.some(v => v[1].startsWith(qs)))) return word(e.nw, q) ? 1 : 1.5;
    if (e.nw.includes(q)) return 2;
    if (qs.length >= 2 && (e.sw.includes(qs) || e.nw.includes(qs))) return cut ? 2.5 : 2;
    return q.length >= 2 && glossOf(e).includes(q) ? 3 : -1;
  }, e => [e.nw].concat(e.alt.map(v => v[0])), q);
}
function searchConcepts(list, q, glossOf) {
  const qs = stripPrefix(q), cut = qs === q ? 0 : 0.5;
  return ranked(list, c => {
    if (c.nw === q || c.nw === qs) return 0;
    if (c.nw.startsWith(q)) return 1;
    if (c.nw.startsWith(qs)) return 1 + cut;
    if (c.nw.split(' ').some(x => x.startsWith(q))) return 2;
    if (qs.length >= 2 && c.nw.split(' ').some(x => x.startsWith(qs))) return 2 + cut;
    if (c.nw.includes(q)) return 3;
    if (qs.length >= 2 && c.nw.includes(qs)) return 3 + cut;
    return q.length >= 2 && (c.ns.includes(q) || glossOf(c).includes(q)) ? 4 : -1;
  }, c => [c.nw], q);
}

/* the encyclopedia: entries by their name and by every other way they are called (k: the normalized names, the entry's own first; ks: normalized summary) */
function searchEntries(list, q) {
  if (q.length < 2) return [];
  const qs = stripPrefix(q), bone = t => t.replace(/(?<=[א-ת])[וי](?=[א-ת])/g, ''), b = bone(q);
  const rank = e => { let r = 9; e.k.forEach((n, i) => { const own = i ? 0.2 : 0, x = n === q || n === qs ? 0 : q.length > 3 && bone(n) === b ? 0.5 : q.length > 2 && n.startsWith(q) ? 1 : q.length > 2 && (' ' + n).includes(' ' + q) ? 2 : 9; r = Math.min(r, x + own); }); return r < 9 ? r : q.length > 3 && (' ' + e.ks).includes(' ' + q) ? 4 : 9; };
  const hits = list.map(e => [rank(e), e]).filter(x => x[0] < 9), best = Math.min(...hits.map(x => x[0]));
  /* a name that is found as it is leaves out what only mentions it in the summary */
  const near = hits.filter(x => best < 1 ? x[0] < 1 : x[0] < 4 || best >= 4);
  /* a word that stands inside many names or summaries (שבת) says nothing about what is looked for */
  return best >= 2 && near.length > 4 ? [] : near.sort((x, y) => x[0] - y[0]).map(x => x[1]);
}

export { cardOf, cutOut, splitGloss, tellsAll, askShort, searchEntries, HE_KEEP, acronymLeak, answerInGloss, norm, plainHebrew, rootLeak, searchConcepts, searchWords, stripPrefix, xwLetters, xwVague };
