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
/* a meaning without its brackets, for the quiz and the games. A name whose meaning stands only there ("דרו (שמו של עבד רב נחמן)") is told with it */
function plainGloss(w, g, t = String(g).replace(/\s*\([^)]*\)/g, '').trim()) { return norm(t) === norm(w) ? askGloss([w], g) : t || g; }
/* a question that asks for the word shows its meaning, and the meaning may tell of a phrase with the word in it ("היה; הוה ליה: נעשה",
   "דומה (כ... דמי: נחשב כ)"). There the word is a blank, "___ ליה: נעשה", so the question does not hold its own answer; the full meaning is
   shown with the answer (2.0.4). ways: the word and its other spellings. A phrase is what stands before ":", or a bracket with no ":".
   A Hebrew word that is the word itself is left out where another one tells the meaning ("תנין, נחש גדול", "פסוק, מקרא"), and "דרו (שמו של
   עבד)" asks with what the bracket tells. A meaning that has nothing else ("מקפיד" of קפיד) stays as it is.
   options: for the answers to choose from (the word itself is in the question): the phrases go, unless nothing else is left */
const BLANK = '___';
/* a text with a blank in place of the words of ws, each a list of its normalised parts */
const maskOf = ws => t => { const out = []; let last = 0; const ks = [...t.matchAll(/[א-ת"'׳״]+/g)].map(m => ({ a: m.index, z: m.index + m[0].length, t: m[0], n: norm(m[0]) }));
  for (let i = 0; i < ks.length; i++) for (const w of ws) {
      if (i + w.length > ks.length || !w.every((x, j) => j ? ks[i + j].n === x : ks[i].n.endsWith(x))) continue;
      const pre = ks[i].n.slice(0, ks[i].n.length - w[0].length); if (pre && pre !== 'ו' && (!/^[ושהבלכמד]{1,2}$/.test(pre) || w.join('').length < 3)) continue;
      out.push(t.slice(last, ks[i].a), ks[i].t.slice(0, pre.length), BLANK); i += w.length - 1; last = ks[i].z; break; }
  return out.join('') + t.slice(last); };
/* the text beside a word that is asked for, with a blank wherever the word itself stands in it */
function maskWord(w, t) { return maskOf([[norm(w)]])(String(t)); }
function askGloss(ways, g, options) {
  const ws = ways.map(w => (String(w).match(/[א-ת"'׳״]+/g) || []).map(norm)).filter(l => l.length).sort((a, b) => b.length - a.length);
  const mask = maskOf(ws);
  const phrase = t => { const k = t.indexOf(':'); if (k < 0) return null; const p = t.slice(0, k), q = mask(p); return q === p ? null : { q, he: t.slice(k + 1).trim(), only: !/[א-ת]/.test(q) }; };
  const senses = String(g).split(/;(?![^(]*\))/).map(x => x.trim()).filter(Boolean).map(t => {
    const x = t.replace(/\s*\(([^)]*)\)/g, (m, b) => { const q = b.split(/;\s*/).map(c => { const f = phrase(c); return f ? f.only ? '' : f.q + ': ' + f.he : c.includes(':') ? c : mask(c); }).filter(c => /[א-ת]/.test(c)).join('; ');
      return q === b ? m : !q || options ? '' : ' (' + q + ')'; }).trim();
    const f = phrase(x.replace(/\([^)]*\)/g, s => s.replace(/:/g, '\u0001')));
    if (!f) return { t: x }; const he = f.he.replace(/\u0001/g, ':'); return f.only ? { t: he } : { t: options ? he : f.q + ': ' + he, ph: true }; }).filter(x => x.t);
  const own = options ? senses.filter(x => !x.ph) : senses, all = own.length ? own : senses;
  /* the word itself among the words that explain it: an alternative between commas, with its bracket */
  const self = t => { const k = (t.replace(/\([^)]*\)/g, ' ').match(/[א-ת"'׳״]+/g) || []).map(norm); return ws.some(w => w.length === k.length && w.every((x, j) => j ? k[j] === x : k[j] === x || x.length > 2 && k[j].endsWith(x) && /^[ושהבלכמדניתא]{1,2}$/.test(k[j].slice(0, -x.length)))); };
  /* the same Hebrew word in another spelling or with the Hebrew ending ("פוקקים, סותמים" of פוקקין), or with a word beside it ("חודש אייר"), goes only
     when its own meaning is told in other words too */
  const key = w => w.replace(/[וי]/g, '').replace(/מ$/, 'נ').replace(/א$/, 'ה'), near = t => { t = t.replace(/\([^)]*\)/g, ' '); const k = (t.match(/[א-ת"'׳״]+/g) || []).map(norm); return mask(t) !== t || ws.some(w => w.length === k.length && w.every((x, j) => key(x).length > 1 && key(x) === key(k[j]))); };
  const rest = all.map(x => { if (x.ph) return x; const l = x.t.split(/,(?![^(]*\))\s*/).filter(a => !self(a)), m = l.filter(a => !near(a)); return { t: (m.length ? m : l).join(', ') }; }).filter(x => x.t);
  if (rest.some(x => !x.ph)) return rest.map(x => x.t).join('; ');
  const told = all.length === 1 && /^[^(]*\(([^)]*[א-ת][^)]*)\)$/.exec(all[0].t);
  return told && self(all[0].t) ? told[1] : all.map(x => x.t).join('; ') || String(g);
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
function searchWords(list, q, glossOf) {
  const qs = stripPrefix(q), cut = qs !== q;
  return ranked(list, e => {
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

export { HE_KEEP, acronymLeak, answerInGloss, askGloss, maskWord, norm, plainGloss, plainHebrew, rootLeak, searchConcepts, searchWords, stripPrefix, xwLetters, xwVague };
