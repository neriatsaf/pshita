/* פשיטא: the translation box (1.19), pure logic with no imports and no screen (tests/unit/translate.test.js):
   splitting a text to words, word by word from the dictionary and the context (trIndex, trWords), the expressions and concepts
   in a text (trTerms), finding a text in the whole Talmud by its index (shasPlan, shasExact, shasNear, shasAlign), and the
   commentary: cut to the words that were asked for (biurCut) and turned into a literal translation (litParts) */
const TR_FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
/* abbreviations of the page, opened before the search; the keys are without the marks */
const TR_ABBR = { 'ר': 'רבי', 'אר': 'אמר רבי', 'תר': 'תנו רבנן', 'תש': 'תא שמע', 'שמ': 'שמע מינה', 'קמל': 'קא משמע לן', 'מט': 'מאי טעמא', 'אל': 'אמר ליה',
  'הנמ': 'הני מילי', 'המ': 'הני מילי', 'מנהמ': 'מנא הני מילי', 'אבא': 'אי בעית אימא', 'איבעא': 'אי בעית אימא', 'סד': 'סלקא דעתך', 'סדא': 'סלקא דעתך אמינא',
  'בש': 'בית שמאי', 'בה': 'בית הלל', 'בד': 'בית דין', 'עכ': 'על כרחך', 'אעג': 'אף על גב', 'אעפ': 'אף על פי', 'אעפכ': 'אף על פי כן', 'עג': 'על גב', 'עי': 'על ידי',
  'עפ': 'על פי', 'כע': 'כולי עלמא', 'דכע': 'דכולי עלמא', 'מש': 'מאי שנא', 'לש': 'לא שנא', 'מד': 'מאן דאמר', 'למד': 'למאן דאמר', 'אנ': 'אי נמי', 'הנ': 'הכי נמי',
  'הק': 'הכי קאמר', 'הד': 'היכי דמי', 'אה': 'אי הכי', 'משה': 'משום הכי', 'הה': 'הוא הדין', 'הל': 'הוה ליה', 'סל': 'סבירא ליה', 'לל': 'למה לי', 'לק': 'לא קשיא',
  'לצ': 'לא צריכא', 'אכ': 'אם כן', 'אאכ': 'אלא אם כן', 'תל': 'תלמוד לומר', 'שנ': 'שנאמר', 'קו': 'קל וחומר', 'כש': 'כל שכן', 'מכש': 'מכל שכן', 'קיל': 'קיימא לן',
  'קימל': 'קיימא לן', 'וכת': 'וכי תימא', 'איד': 'איכא דאמרי', 'נמ': 'נפקא מינה', 'תק': 'תנא קמא', 'רש': 'רבי שמעון', 'רמ': 'רבי מאיר', 'רע': 'רבי עקיבא',
  'רל': 'ריש לקיש', 'הבע': 'הכא במאי עסקינן', 'יט': 'יום טוב', 'קש': 'קריאת שמע', 'עה': 'עם הארץ', 'הקבה': 'הקדוש ברוך הוא' };
/* the few that are opened also when typed without a mark: they are no word of their own */
const TR_BARE = /^[ודל]?(אעג|אעפ|אעפכ|קמל)$/;
/* an abbreviation, also after one of the letters ודלכבש ("ואע"ג", "דאמר"); "רבי" after such a letter only with a single mark ("דר'") */
function trOpen(n, one) {
  const has = k => Object.prototype.hasOwnProperty.call(TR_ABBR, k);
  if (has(n)) return TR_ABBR[n];
  return /^[ודלכבש]/.test(n) && has(n.slice(1)) && (n.length > 2 || one) ? n[0] + TR_ABBR[n.slice(1)] : '';
}
/* the marks at the head of a passage: they are read out and never translated */
const TR_HEAD = { 'מתני': 'משנה', 'גמ': 'גמרא' };
function trNorm(w) { return String(w).replace(/[\u0591-\u05C7]/g, '').replace(/[^א-ת]/g, '').replace(/[ךםןףץ]/g, c => TR_FIN[c]); }
/* a pasted text as plain letters: letters with their vowels in one sign (שׁ) are taken apart, vowels, cantillation, direction marks
   and brackets inside a word go, and every kind of geresh and gershayim becomes ' or " */
function trPlain(text) {
  return String(text).replace(/[\uFB1D-\uFB4F]/g, c => c.normalize('NFKD')).replace(/[\u05F0-\u05F2]/g, c => ({ '\u05F0': 'וו', '\u05F1': 'וי', '\u05F2': 'יי' }[c]))
    .replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u0300-\u036F\u00AD\u034F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .replace(/[\u05F4“”„‟″«»]/g, '"').replace(/[\u05F3‘’‚‛′`´]/g, "'").replace(/''/g, '"').replace(/([א-ת])[[\](){}]+(?=[א-ת])/g, '$1');
}
/* the words of a text: { t as typed, n normalized, p the punctuation after it }. A word with an abbreviation mark is opened when it is known */
function trTokens(text) {
  const out = [], s = trPlain(text);
  for (const m of s.matchAll(/[א-ת]+(?:["'][א-ת]+)*(?:'(?![א-ת]))?/g)) {
    const t = m[0], n = trNorm(t), p = (/^["')\]]*([.,:;?!]*)/.exec(s.slice(m.index + t.length)) || [])[1] || '';
    const mark = /["']/.test(t);
    if (mark && Object.prototype.hasOwnProperty.call(TR_HEAD, n)) { out.push({ t: TR_HEAD[n], n: trNorm(TR_HEAD[n]), p, head: true }); continue; }
    const open = mark || TR_BARE.test(n) ? trOpen(n, t.endsWith("'")) : '';
    if (open) { open.split(' ').forEach((w, i, a) => out.push({ t: w, n: trNorm(w), p: i === a.length - 1 ? p : '' })); continue; }
    out.push({ t, n, p });
  }
  return out;
}
/* one spelling for the dictionary: י in the middle of a word may be left out and וו is ו (תרוייהו, תרווייהו). Only for five letters
   and more: in a short word it is another word (ריעא is not רעיא) */
function trSpell(n) { return n.length < 5 ? n : '~' + n[0] + n.slice(1, -1).replace(/י/g, '').replace(/וו/g, 'ו') + n[n.length - 1]; }
/* one key for the search in the Talmud, where the words around settle it: ו and י in the middle do not count, and at the end of
   a word of four letters and more ה is א and ם is ן */
function trKey(n) {
  if (n.length < 4) return n;
  const e = n[n.length - 1];
  return n[0] + n.slice(1, -1).replace(/[וי]/g, '') + (e === 'ה' ? 'א' : e === 'מ' ? 'נ' : e);
}

/* ---------- word by word, from the dictionary ---------- */
/* entries: [{ w, alt: [spellings] }], the more important first. The result maps a normalized entry to its place in the list */
function trIndex(entries) {
  const exact = new Map(), loose = new Map(); let max = 1;
  const put = (m, k, i) => { if (k && !m.has(k)) m.set(k, i); };
  entries.forEach((e, i) => { const ws = trTokens(e.w).map(x => x.n); max = Math.max(max, ws.length); put(exact, ws.join(' '), i); });
  entries.forEach((e, i) => (e.alt || []).forEach(a => put(exact, trTokens(a).map(x => x.n).join(' '), i)));
  entries.forEach((e, i) => [e.w].concat(e.alt || []).forEach(a => put(loose, trTokens(a).map(x => trSpell(x.n)).join(' '), i)));
  return { exact, loose, max };
}
/* prefix letters and how they read in Hebrew; the longer ones first */
const TR_PRE = [['ומד', 'ומש'], ['וכד', 'וכש'], ['וד', 'וש'], ['כד', 'כש'], ['מד', 'מש'], ['דב', 'שב'], ['דל', 'של'], ['דמ', 'שמ'], ['דכ', 'שכ'], ['ול', 'ול'], ['וב', 'וב'], ['ומ', 'ומ'], ['וכ', 'וכ'], ['וה', 'וה'], ['ו', 'ו'], ['ד', 'ש'], ['ל', 'ל'], ['ב', 'ב'], ['כ', 'כ'], ['מ', 'מ'], ['ה', 'ה'], ['ש', 'ש'], ['א', 'על ']];
/* the translations by context (www/gemara/gloss.js, tools/make-gloss.js), read once: { map: words -> its line, he: plain words } */
function glossRead(text, he) {
  const map = new Map();
  for (const l of String(text || '').split('\n')) { const k = l.indexOf('|'); if (k > 0) map.set(l.slice(0, k), l.slice(k + 1)); }
  return { map, he: new Set(String(he || '').split(' ').filter(Boolean)) };
}
/* the translation of an expression between the words before and after it: an exception by a neighbour wins over the usual one.
   { he: null when beside this neighbour the word is Hebrew and stays as it is, o: other translations, d: in doubt } */
function glossPick(line, prev, next) {
  const f = line.split('|'), last = f[f.length - 1], o = last[0] === '?' && f.length > 1 ? last.slice(1).split(';') : [];
  for (const mark of ['>' + next + '=', '<' + prev + '=']) for (let k = 1; k < f.length; k++) if (f[k].startsWith(mark)) return { he: f[k].slice(mark.length) || null, o: [f[0]].concat(o), d: false, near: true };
  return { he: f[0], o, d: f.indexOf('~') > 0 };
}
/* the words of a text as units: { t the words as typed, k the first one, len how many, p the punctuation after them, i the entry of
   the dictionary or -1, pre the Hebrew of the prefix letters, he the translation in this context or '', o other translations,
   d in doubt, near: true when the word beside it settled its meaning }. The longest expression wins, since the words together settle what each one means. For the same length: an
   expression of the dictionary, then G (glossRead), then a word of the dictionary; own (words -> translation) is what the reader
   wrote, and it comes first of all (own: true in the unit). A prefix is taken off only when the word as it stands is not known, and at least three
   letters must stay (two after ו and ד) */
function trWords(tokens, ix, G, own) {
  const out = [], N = tokens.map(x => x.n);
  const get = ns => { const a = ix.exact.get(ns.join(' ')); return a !== undefined ? a : ix.loose.get(ns.map(trSpell).join(' ')); };
  const ctx = (key, k, len) => { const l = G && G.map.get(key); return l ? glossPick(l, N[k - 1] || '^', N[k + len] || '$') : null; };
  const rests = (w, len) => TR_PRE.filter(([p]) => (len === 1 || p === 'ו' || p === 'ד') && w.startsWith(p) && w.length - p.length >= (len > 1 || p === 'ו' || p === 'ד' ? 2 : 3));
  const unit = (i, pre, g, more) => Object.assign({ i: i === undefined ? -1 : i, pre, he: g && g.he ? pre + g.he : '', o: g ? g.o.map(x => pre + x) : [], d: !!(g && g.d) }, g && g.near ? { near: true } : null, more);
  const mine = own || new Map(); let far = 0; for (const x of mine.keys()) far = Math.max(far, x.split(' ').length);
  for (let k = 0; k < N.length;) {
    if (tokens[k].head) { out.push(Object.assign({ t: tokens[k].t, k, len: 1, p: tokens[k].p }, unit(-1, '', null, { plain: true }))); k++; continue; }
    let w = Math.min(far, N.length - k); while (w > 0 && !mine.has(N.slice(k, k + w).join(' '))) w--;
    if (w) { const ns = N.slice(k, k + w); out.push(Object.assign({ t: tokens.slice(k, k + w).map(x => x.t).join(' '), k, len: w, p: tokens[k + w - 1].p || '' }, unit(get(ns), '', { he: mine.get(ns.join(' ')), o: [], d: false }, { own: true }))); k += w; continue; }
    /* and with prefix letters before it: "דגברא" by the reader's own "גברא" */
    const pre = far && rests(N[k], 1).find(([p]) => mine.has(N[k].slice(p.length)));
    if (pre) { const r = N[k].slice(pre[0].length); out.push(Object.assign({ t: tokens[k].t, k, len: 1, p: tokens[k].p || '' }, unit(get([r]), pre[1], { he: mine.get(r), o: [], d: false }))); k++; continue; }
    let hit = null, len = Math.min(Math.max(ix.max, G ? 6 : 1), N.length - k);
    for (; len >= 1; len--) {
      const ns = N.slice(k, k + len), key = ns.join(' '), i = get(ns), g = ctx(key, k, len);
      /* an expression of the dictionary was written and checked by hand, and comes before the learned one */
      if (len > 1 && g && g.he && ix.exact.has(key)) { hit = unit(i, '', { he: '', o: [g.he].concat(g.o) }); break; }
      if (g) { hit = unit(i, '', g, g.he === null ? { plain: true } : null); break; }
      if (len === 1 && G && G.he.has(key)) { hit = unit(ix.exact.get(key), '', null, { plain: true }); break; }
      if (i !== undefined) { hit = unit(i, '', null, { d: !ix.exact.has(key) }); break; }
      for (const [p, h] of rests(ns[0], len)) {
        const r = [ns[0].slice(p.length)].concat(ns.slice(1)), j = get(r), q = ctx(r.join(' '), k, len);
        if (q && q.he) { hit = unit(j, h, q); break; }
        if (j !== undefined && !(G && G.he.has(r.join(' ')))) { hit = unit(j, h, null, { d: true }); break; }
      }
      if (hit) break;
    }
    /* nothing translates it: Hebrew stays as it is, and a word that looks like Aramaic is marked */
    if (!hit) { len = 1; hit = unit(-1, '', null, { d: trOdd(N[k]) && !rests(N[k], 1).some(([p]) => { const r = N[k].slice(p.length); return !trOdd(r) || G && G.he.has(r); }) }); }
    out.push(Object.assign({ t: tokens.slice(k, k + len).map(x => x.t).join(' '), k, len, p: tokens[k + len - 1].p || '' }, hit));
    k += len;
  }
  return out;
}
/* the terms (an index of trIndex over expressions and concepts) that are the whole text or stand inside it, also after prefix
   letters: [{ i, k the first word, len }], the longest first; one that lies inside a longer one is left out */
function trTerms(tokens, ix) {
  const N = tokens.map(x => x.n), out = [], seen = new Set();
  for (let len = Math.min(ix.max, N.length); len >= 1; len--) for (let k = 0; k + len <= N.length; k++) {
    if (out.some(o => k >= o.k && k + len <= o.k + o.len)) continue;
    const ns = N.slice(k, k + len), rest = ns.slice(1).map(trSpell);
    const at = w => { const a = ix.exact.get([w].concat(ns.slice(1)).join(' ')); return a !== undefined ? a : ix.loose.get([trSpell(w)].concat(rest).join(' ')); };
    let i = at(ns[0]);
    if (i === undefined) for (const [p] of TR_PRE) if (ns[0].startsWith(p) && ns[0].length - p.length >= (len > 1 ? 2 : 3) && (i = at(ns[0].slice(p.length))) !== undefined) break;
    if (i !== undefined && !seen.has(i)) { seen.add(i); out.push({ i, k, len }); }
  }
  return out;
}
/* a word that looks like Aramaic by its end or its opening letters: when nothing translates it, the box says it is not known */
function trOdd(n) { return n.length > 3 && /(א|יה|הו|ייהו|הי|תא|ינהו)$/.test(n) || /^(דק|דא[יתנ]|קא|מק)..../.test(n) && n.length > 5; }
/* ---------- the grammar of a verb ---------- */
/* a word without the letters that join it to the one before: ו, ד and קא ("דקאמר", "וקא") */
function verbStrip(n) {
  const out = [];
  for (const p of ['ו', 'ד', 'וד', 'כד', 'אד', 'מד', 'דק', 'וק', 'ק', 'קא', 'דקא', 'וקא']) if (n.startsWith(p) && n.length - p.length >= (p.length > 1 || p === 'ק' ? 3 : 2)) out.push(n.slice(p.length));
  return out;
}
const verbRead = text => new Map(String(text || '').split('\n').map(l => { const k = l.indexOf('|'); return [l.slice(0, k), l.slice(k + 1).split('|').map(a => { const [root, b, t, who, o] = a.split(','); return { root, b, t, who, o: !!o }; })]; }));
/* what the Hebrew of the translation says about the verb n: tests of an analysis, the likelier first. t the tenses, who the persons
   (a pattern), b the binyanim; none when it says nothing */
function heVerb(he, n) {
  let ws = String(he).split(' ').map(w => w.replace(/[^א-ת]/g, '')).filter(Boolean); if (!ws.length) return [];
  if (n[0] === 'ו') ws[0] = ws[0].replace(/^ו(?=[א-ת]{2})/, ''); if (/^ו?כ?ד/.test(n)) ws[0] = ws[0].replace(/^(מה)?כ?ש(?=[א-ת]{2})/, '');
  ws = ws.filter(w => !/^(לא|אל|אין|אינו|כבר|היה|היו|את|אותו|אותה|אותם|לו|לה|להם|לי|לך|לנו)$/.test(w));
  const PRO = { 'הוא': '3ms', 'היא': '3fs', 'הם': '3[mf]p', 'הן': '3[mf]p', 'אני': '1s', 'אתה': '2ms', 'אנו': '1p', 'אנחנו': '1p', 'אתם': '2mp' };
  const at = ws.findIndex(w => PRO[w]), who = at >= 0 ? PRO[ws[at]] : '.', w = ws.find(x => !PRO[x]), out = []; if (!w) return [];
  const add = (re, t, p, b) => { if (re.test(w)) out.push({ t, who: new RegExp('^(' + (p || '.*') + ')$'), b: b || 'KPATQ' }); };
  if (at >= 0) { add(/./, 'ns', who); if (!/^3/.test(who)) add(/./, 'p', who); }
  add(/^ל[א-ת]{3,}/, 'i');
  add(/[א-ת]{2}תי$/, 'p', '1s'); add(/^(?![ינת])[א-ת]{3,}נו$|^שנינו$/, 'p', '1p'); add(/[א-ת]{2}תם$/, 'p', '2mp');
  add(/^(?!י)[א-ת]ו[א-ת]{1,2}$|^יו(דע|שב|צא|רד|רש|לד)$/, 'n', '3ms'); add(/^[א-ת]ו[א-ת]{1,2}ת$|^מ[א-ת]{2,4}ת$/, 'ns', '3fs'); add(/ים$/, 'ns', '3mp'); add(/ות$/, 'ns', '3[mf]p');
  add(/^י(?!ו?דע|ו?צא|ו?שב|ו?רד|ו?רש|ו?לד|כול)[א-ת]{2,}/, 'f', /[א-ת]{3}ו$/.test(w) && !/הו$/.test(w) ? '3mp' : '3ms'); add(/^י[א-ת]{2,}ו$/, 'f', '3mp');
  add(/^ת[א-ת]{2,}/, 'f', '2ms|3fs|2fs|2mp'); add(/^נ[א-ת]{2,}/, 'f', '1p'); add(/^נ[א-ת]{3,}/, 'pns', '.*', 'TQ'); add(/^א(?!מור)[א-ת]{3,}/, 'f', '1s');
  add(/^הת|^ה[א-ת]{3,}/, 'pc', /ו$/.test(w) ? '3mp|2mp|3ms' : '3ms|3fs|2ms', 'ATQ'); add(/^הת|^ה[א-ת]{3,}/, 'pc');
  add(/^מ[א-ת]{3,}$/, 'n'); add(/^[א-ת]{2}ו[א-ת]$/, 's', '3ms'); add(/^[א-ת]{2}ו[א-ת]ה$/, 's', '3fs'); add(/^[א-ת]{2}ו[א-ת]$/, 'n'); add(/^[א-ת]{2}ו[א-ת]$/, 'c', '2ms');
  add(/[א-ת]{2}ו$/, 'p', '3mp'); add(/[א-ת]{2}ו$/, 'c', '2mp'); add(/[א-ת]{2}ה$/, 'pns', '3fs'); add(/^[א-ת]{3,4}$/, 'pns', '3ms'); add(/^[א-ת]{2,3}$/, 'c', '2ms');
  return out;
}
/* the grammar of a word with its translation he: { root, b, t: [one or two], who: [one or two], o } or null: the first of the tests
   that some analysis fits, with the person or by the tense alone, and then what the fitting ones say; the first is the likelier */
function verbPick(V, n, he) {
  if (!V || /^[א-ת]{0,3}(כתוב|מקרא|פסוק)(ים)?$/.test(String(he).split(' ')[0])) return null;
  if (n[0] === 'א' && /^על /.test(he)) return null;   /* אטלית: על הטלית */
  let l = V.get(n);
  /* after קא the verb is always in the present */
  if (!l) for (const x of verbStrip(n)) { l = V.get(x); if (l && /^[דו]?ק/.test(n) && !/^[דו]?ק/.test(x)) { const now = l.filter(a => a.t === 'n'); l = now.length ? now : null; } if (l) break; }
  if (!l) return null;
  const tests = heVerb(he, n), by = who => { for (const c of tests) { const f = l.filter(a => c.t.includes(a.t) && c.b.includes(a.b) && (!who || c.who.test(a.who))); if (f.length) return f; } return null; };
  const fit = by(true) || by(false), use = fit || l, a = use[0], my = use.filter(x => x.root === a.root && x.b === a.b);
  const t = [...new Set(my.map(x => x.t))], who = [...new Set(my.filter(x => x.t === t[0]).map(x => x.who))].filter(Boolean);
  /* the translation fits none of them (it says the matter in other words): only what they all share is sure */
  if (!fit && tests.length && t.length > 1) return { root: a.root, b: a.b, t: [], who: [], o: false };
  return { root: a.root, b: a.b, t: t.slice(0, 2), who: who.slice(0, 2), o: !!a.o };
}

/* how alike two Hebrew wordings are, 0 to 1, by the words they share */
function trLike(a, b) {
  const A = String(a).split(' ').map(trNorm).filter(Boolean), B = String(b).split(' ').map(trNorm).filter(Boolean), m = new Map(); let h = 0;
  if (!A.length || !B.length) return 0;
  B.forEach(x => m.set(x, (m.get(x) || 0) + 1));
  A.forEach(x => { if (m.get(x) > 0) { h++; m.set(x, m.get(x) - 1); } });
  return 2 * h / (A.length + B.length);
}
/* the first sense of a gloss, for a running line: no brackets, and only up to the first ; , or : */
function trShort(g) {
  const s = String(g).replace(/\s*\([^)]*\)/g, '').trim();
  return s.split(/\s*[;,:]\s*/)[0].trim() || s;
}

/* ---------- finding a text in the whole Talmud ---------- */
/* Every two words that stand together are in the index (www/gemara/ix, made by tools/make-shas.js) with their places: the
   number of the first one, counted from the beginning of the Talmud. A text is looked up by its pairs, so only the few shards
   of its own pairs are loaded; the text of the page is needed only to show a place, or to settle a like wording */
function shasHash(a, b) {
  let h = 2166136261; const s = a + ' ' + b;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/* the places of a pair in its shard (h & 255): records of 3 bytes of the remainder, how many places, and the steps between them */
function shasFind(b, h) {
  const r = h >>> 8; let p = 0;
  const num = () => { let v = 0, m = 1, x; do { x = b[p++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; };
  while (p < b.length) {
    const k = b[p] | b[p + 1] << 8 | b[p + 2] << 16; p += 3; const n = num();
    if (k > r) return [];
    if (k === r) { const out = []; let at = 0; for (let i = 0; i < n; i++) out.push(at += num()); return out; }
    for (let i = 0; i < n; i++) while (b[p++] > 127);
  }
  return [];
}
/* the pairs of a text to look up: [{ i the place in the text, h }]. near: also the pairs around one word, for a text with a word
   that the Talmud does not have. A long text is looked up by some of its pairs, spread over it */
function shasPlan(keys, near) {
  const all = [], n = keys.length, max = near ? 16 : 12;
  for (let i = 0; i + 1 < n; i++) all.push(i);
  const at = all.length <= max ? all : Array.from({ length: max }, (_, k) => all[Math.round(k * (all.length - 1) / (max - 1))]);
  const out = [];
  for (const i of at) { out.push({ i, h: shasHash(keys[i], keys[i + 1]) }); if (near && i + 2 < n) out.push({ i, h: shasHash(keys[i], keys[i + 2]) }); }
  return out;
}
/* the places where all the pairs stand, each at its distance; lists[k]: the places of plan[k] */
function shasExact(plan, lists) {
  const by = plan.map((p, k) => [p.i, lists[k]]).sort((a, b) => a[1].length - b[1].length);
  let at = by[0][1].map(p => p - by[0][0]);
  for (const [i, l] of by.slice(1)) { if (!at.length) break; const has = new Set(l); at = at.filter(s => has.has(s + i)); }
  return at;
}
/* the places that hold many of the pairs at about the right distance, the best first: a word may be missing, added or changed */
function shasNear(plan, lists, max) {
  const votes = []; const rare = lists.filter(l => l.length && l.length < 3000).length > 1;
  plan.forEach((p, k) => { const l = lists[k]; if (rare && l.length >= 3000) return; const w = 1 / Math.log2(2 + l.length); for (const x of l) votes.push([x - p.i, p.i, w]); });
  votes.sort((a, b) => a[0] - b[0]);
  const found = [];
  for (let a = 0, b = 0; a < votes.length; a++) {
    while (b < votes.length && votes[b][0] - votes[a][0] <= 3) b++;
    if (a && votes[a][0] === votes[a - 1][0]) continue;
    const m = new Map(); for (let k = a; k < b; k++) m.set(votes[k][1], Math.max(m.get(votes[k][1]) || 0, votes[k][2]));
    let w = 0; for (const x of m.values()) w += x; found.push([w, votes[a][0]]);
  }
  found.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const out = [];
  for (const [, s] of found) { if (out.length >= max) break; if (!out.some(o => Math.abs(o - s) <= 6)) out.push(s); }
  return out;
}
/* the same word up to its spelling and a leading ו or ד */
function trSame(a, b) { const f = x => x.length > 2 && /^[וד]/.test(x) ? x.slice(1) : x; return a === b || f(a) === b || a === f(b) || f(a) === f(b); }
/* the words q (keys) against the text around place s of keys: { from, to, score }, the share of q that stands there in order,
   or null when it is too little to be the same passage */
function shasAlign(q, keys, s) {
  const n = q.length, lo = Math.max(0, s - 3), hi = Math.min(keys.length, s + n + 6 + Math.round(n / 4)), m = hi - lo; if (m <= 0) return null;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = trSame(q[i], keys[lo + j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let from = -1, to = -1, hits = 0;
  for (let i = 0, j = 0; i < n && j < m;) if (trSame(q[i], keys[lo + j]) && L[i][j] === L[i + 1][j + 1] + 1) { if (from < 0) from = lo + j; to = lo + j; hits++; i++; j++; } else if (L[i][j + 1] >= L[i + 1][j]) j++; else i++;
  const score = hits / n;
  return score >= (n < 4 ? 1 : n < 12 ? 0.75 : 0.65) && to - from < n * 1.5 + 2 ? { from, to, score } : null;
}
/* the addresses of the index: toc is window.SHAS. start[t][a] is the number of the first word of page a of tractate t */
function shasStarts(toc) { let at = 0; return toc.list.map(t => t[3].split(' ').map(n => { const s = at; at += +n; return s; }).concat(at)); }
/* place p as { t tractate, a page } */
function shasAt(start, p) {
  const t = start.findIndex(s => p < s[s.length - 1]), s = start[t]; let lo = 0, hi = s.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m] <= p) lo = m; else hi = m - 1; }
  return { t, a: lo };
}
/* pages (each its segments joined by a line break) as words: the key, page and segment of each */
function gemIndex(pages) {
  const keys = [], page = [], seg = [];
  pages.forEach((p, a) => p.split('\n').forEach((s, j) => trTokens(s).forEach(x => { keys.push(trKey(x.n)); page.push(a); seg.push(j); })));
  return { keys, page, seg };
}
/* io, what the search needs from outside: { toc window.SHAS, start shasStarts(toc), shard(k) the bytes of a shard, chunk(t, f) the
   file f of tractate t: { t, b } }; the last two give a promise */
/* place p for the words q (keys): { t, score, words how many words the place holds, spans (gemSpans, with the pages of the tractate) }, or null */
async function shasPlace(io, q, p) {
  const { t, a } = shasAt(io.start, p), st = io.start[t], step = io.toc.step, end = p + q.length * 1.5 + 10, pages = [];
  /* only the pages around the place are read; words are counted from the first of them */
  let a0 = a; while (a0 > 0 && st[a0] > p - 4) a0--;
  for (let k = a0; k < st.length - 1 && (k <= a || st[k] < end); k++) pages.push((await io.chunk(t, Math.floor(k / step)).catch(e => { if (st[k] === st[k + 1]) return null; throw e; }) || { t: [] }).t[k % step] || '');
  const ix = gemIndex(pages), m = shasAlign(q, ix.keys, p - st[a0]); if (!m) return null;
  return { t, score: m.score, at: st[a0] + m.from, end: st[a0] + m.to, spans: gemSpans(ix, m).map(s => Object.assign(s, { a: s.a + a0 })) };
}
/* where a text stands in the Talmud: { near: false when these are its very words, places: [numbers for shasPlace] }. From two
   words; a like wording is looked for from three, only when the very words are nowhere, and each place is read to make sure */
async function shasSearch(io, tokens) {
  const q = tokens.map(x => trKey(x.n)), look = async plan => { const l = await Promise.all(plan.map(p => io.shard(p.h & 255))); return plan.map((p, k) => shasFind(l[k], p.h)); };
  if (q.length < 2) return { near: false, places: [] };
  let plan = shasPlan(q, false); const all = shasExact(plan, await look(plan));
  if (all.length || q.length < 3) return { near: false, places: all };
  plan = shasPlan(q, true); const lists = await look(plan);
  /* a few common words in a row ("אף על גב דלא אתא") are not a passage: one of the pairs there must be a rare one */
  const rare = g => lists.some(l => l.length <= 15 && l.some(p => p >= g.at && p < g.end));
  const got = (await Promise.all(shasNear(plan, lists, 6).map(p => shasPlace(io, q, Math.max(0, p))))).filter(g => g && rare(g)).sort((x, y) => y.score - x.score || x.at - y.at);
  const best = got.length ? got[0].score : 0, out = [];
  for (const g of got) if (g.score >= best - 0.1 && !out.includes(g.at)) out.push(g.at);
  return { near: true, places: out };
}
/* what a found place covers, segment by segment: [{ a page, s segment, i0, i1 first and last word in the segment, n its words }] */
function gemSpans(ix, f) {
  const out = [], same = (x, y) => ix.page[x] === ix.page[y] && ix.seg[x] === ix.seg[y];
  for (let p = f.from; p <= f.to;) {
    let b = p, e = p; while (b > 0 && same(b - 1, p)) b--; while (e + 1 < ix.keys.length && same(e + 1, p)) e++;
    out.push({ a: ix.page[p], s: ix.seg[p], i0: p - b, i1: Math.min(f.to, e) - b, n: e - b + 1 });
    p = e + 1;
  }
  return out;
}

/* ---------- the commentary ---------- */
/* the commentary of one segment as parts: { g true for words of the Gemara, t }. A "~" in the words of the Gemara stands where
   the words that the next [..] translates begin (none: all of them) */
function biurParts(t) {
  return String(t).split(/(\{[^}]*\})/).filter(Boolean).map(x => x[0] === '{' ? { g: true, t: x.slice(1, -1) } : { g: false, t: x });
}
/* the commentary cut to the words i0..i1 of its segment (src): { parts, before, after: whether something was left out }.
   The words of the Gemara in the commentary are matched to the segment in order, so an abbreviation or a changed spelling
   does not move the cut; when an end is not found, that side stays whole */
function biurCut(src, biur, i0, i1) {
  const all = biurParts(biur), S = trTokens(src).map(x => trKey(x.n)), whole = { parts: all, before: false, after: false };
  if (i0 <= 0 && i1 >= S.length - 1) return whole;
  /* the words of the Gemara in the commentary, with the part and the place in it */
  const G = [];
  all.forEach((p, k) => { if (p.g) for (const m of p.t.matchAll(/[א-ת][א-ת"'״׳]*/g)) trTokens(m[0]).forEach(x => G.push({ k: trKey(x.n), p: k, b: m.index, e: m.index + m[0].length })); });
  const n = S.length, m = G.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = S[i] === G[j].k ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const to = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) if (S[i] === G[j].k) to[i++] = j++; else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  let x = -1, y = -1;
  for (let i = i0; i <= i1; i++) if (to[i] >= 0) { if (x < 0) x = to[i]; y = to[i]; }
  if (x < 0) return whole;
  let a = { p: 0, c: 0 }, z = { p: all.length - 1, c: all[all.length - 1].t.length };
  if (x > 0) {
    a = { p: G[x].p, c: G[x].b };
    /* the words of the commentary that lead into the passage come with it, from the end of the sentence or the translation before */
    if (!all[a.p].t.slice(0, a.c).trim() && a.p > 0) { const t = all[a.p - 1].t, k = t.search(/[^\].:?!]*$/); a = { p: a.p - 1, c: Math.max(0, k) }; }
  }
  if (y < m - 1) {
    z = { p: G[y].p, c: G[y].e };
    const rest = all[z.p].t.slice(z.c);
    if (/^[^א-ת]*$/.test(rest)) {
      z.c = all[z.p].t.length;
      if (z.p + 1 < all.length) { const t = all[z.p + 1].t, k = Math.max(...['.', '?', '!', ']'].map(c => t.lastIndexOf(c))); if (k >= 0) z = { p: z.p + 1, c: k + 1 }; }
    } else z.c += /^[^א-ת\s]*/.exec(rest)[0].length;
  }
  const some = (a, z) => { const out = []; for (let k = a.p; k <= z.p; k++) { const t = all[k].t.slice(k === a.p ? a.c : 0, k === z.p ? z.c : undefined); if (t) out.push({ g: all[k].g, t }); } return out; };
  return { parts: some(a, z), before: x > 0, after: y < m - 1, head: some({ p: 0, c: 0 }, a), tail: some(z, { p: all.length - 1, c: all[all.length - 1].t.length }) };
}
/* the words of the commentary right before a term of the Gemara (its words, normalized), or '': parts as biurParts gives them */
function biurLead(parts, words) {
  const q = words.map(trKey);
  for (let i = 1; i < parts.length; i++) if (parts[i].g && !parts[i - 1].g) { const g = trTokens(parts[i].t).slice(0, q.length).map(x => trKey(x.n)); if (g.length === q.length && g.every((w, k) => trSame(w, q[k]))) return parts[i - 1].t; }
  return '';
}
/* the words of the Gemara before a translation in brackets that stay beside it. "~" stands where the translated words begin; a
   negation that the translation repeats goes with them ("לא ~הוי" [אין זה]), and so does an Aramaic clause before them when the
   translation is much longer than its words */
function biurKeep(g, he) {
  const at = g.lastIndexOf('~'); if (at <= 0) return '';
  let k = g.slice(0, at), n = g.slice(at + 1).trim().split(/\s+/).length; const words = he.trim().split(/\s+/).length;
  for (let m; words > n * 1.2 + 1 && (m = /(?:^|[.,:;?!])([^.,:;?!]*[.,:;?!]\s*)$/.exec(k)) && trTokens(m[1]).some(x => trOdd(x.n)); ) { n += m[1].trim().split(/\s+/).length; k = k.slice(0, k.length - m[1].length); }
  k = k.replace(/([^\s])$/, k.length < at ? '$1 ' : '$1');
  return /^\s*[שוהכד]{0,2}(?:אין|אינ|לא(?:\s|$)|אל\s)/.test(he) ? k.replace(/(^|\s)([וד]?)לא\s*$/, '$1') : k;
}
/* the commentary as a running Hebrew text: words of the Gemara that have a translation in brackets give way to it.
   [{ t, g: true for the Gemara or its translation, false for the explanation }] */
function biurFlow(parts) {
  const out = [], push = (t, g) => { t = t.replace(/~/g, ''); if (t) out.push({ t, g }); };
  parts.forEach((p, k) => {
    const next = parts[k + 1], prev = parts[k - 1], br = /^([\s.,:;?!"'״׳()\-]*)\[([^\]]*)\]?/;
    if (p.g) { const m = next && !next.g && br.exec(next.t), keep = m ? biurKeep(p.t, m[2]) : p.t; push(keep, true); return; }
    let t = p.t; const m = prev && prev.g && br.exec(t);
    if (m) { push(m[2], true); const mark = m[1].trim() || (/[.,:;?!]+$/.exec(prev.t.trim()) || [''])[0]; t = t.slice(m[0].length); push(/^\s*[.,:;?!]/.test(t) ? '' : mark, true); }
    push(t.replace(/[[\]]/g, ''), false);
  });
  return out;
}

/* ---------- the context of a passage: where the discussion begins and ends ---------- */
/* one tractate of gemara/sec.js, by the running number of a segment: { start of each page, n segments in all, cuts: where a
   passage begins, on: the cuts that go on with the discussion before them } */
function ctxRead([pages, cuts]) {
  const start = [0]; for (const x of pages.split(' ')) start.push(start[start.length - 1] + +x);
  const out = { start, n: start[start.length - 1], cuts: [], on: new Set() }; let at = 0;
  for (const x of cuts.split(' ')) { at += parseInt(x, 10); out.cuts.push(at); if (x.endsWith('+')) out.on.add(at); }
  return out;
}
/* the page and the segment in it of a running number */
function ctxAt(r, i) { let a = 0, z = r.start.length - 1; while (z - a > 1) { const m = (a + z) >> 1; if (r.start[m] <= i) a = m; else z = m; } return { a, s: i - r.start[a] }; }
/* the whole discussion that holds the segments i0..i1: [the first, the one after the last]; step: only the passage itself */
function ctxAround(r, i0, i1, step) {
  let k = r.cuts.length - 1; while (k > 0 && r.cuts[k] > i0) k--;
  let e = k; while (e < r.cuts.length && r.cuts[e] <= i1) e++;
  if (!step) { while (k > 0 && r.on.has(r.cuts[k])) k--; while (e < r.cuts.length && r.on.has(r.cuts[e])) e++; }
  return [r.cuts[k] <= i0 ? r.cuts[k] : 0, e < r.cuts.length ? r.cuts[e] : r.n];
}
/* a long discussion is told by its beginning, the passage around the words and its end; the rest opens on a tap:
   [{ from, to (not included), open }] */
function ctxFold(r, lo, hi, i0, i1) {
  if (hi - lo <= 12) return [{ from: lo, to: hi, open: true }];
  let [a, z] = ctxAround(r, i0, i1, true); if (z - a > 7) { a = Math.max(a, i0 - 3); z = Math.min(z, i1 + 4); }
  const show = i => i < lo + 3 || i >= hi - 2 || (i >= a && i < z), out = [];
  for (let i = lo; i < hi; i++) { const open = show(i), last = out[out.length - 1]; if (last && last.open === open) last.to = i + 1; else out.push({ from: i, to: i + 1, open }); }
  /* a gap of one or two is not worth a tap */
  return out.reduce((l, x) => { if (!x.open && x.to - x.from <= 2) x.open = true; const p = l[l.length - 1]; if (p && p.open && x.open) p.to = x.to; else l.push(x); return l; }, []);
}

/* the meanings a gloss gives, each short, with the Hebrew of the prefix letters before it; ways: the readings of the word when it
   is read in more than one way ([[meaning, reading], ...], nikud.js): חַמְרָא "יין", חֲמָרָא "חמור" */
function trSenses(g, ways, pre) {
  const cut = t => String(t).replace(/\([^)]*\)/g, '').split(/[;,]/).map(x => x.trim()).filter(x => x && !x.includes(':') && x.split(' ').length <= 4);
  return [...new Set(cut(g).concat(Array.isArray(ways) ? ways.flatMap(x => cut(x[0])) : []))].map(x => (pre + x).replace(/\s+/g, ' '));
}
/* the words of the commentary as pieces: the words of the Gemara (keys) that one [..] translates, and that translation */
function biurPieces(parts) {
  const out = []; let last = null;
  for (const p of parts) {
    if (p.g) { if (last !== null) out.push({ w: last, he: '' }); last = p.t; continue; }
    if (last === null) continue;
    const m = /^[\s.,:;?!"'״׳()\-]*\[([^\]]*)\]?/.exec(p.t), at = last.lastIndexOf('~');
    if (m && at > 0) out.push({ w: last.slice(0, at), he: '' });
    out.push({ w: m && at >= 0 ? last.slice(at) : last, he: m ? m[1].replace(/\([^)]*\)/g, ' ') : '' }); last = null;
  }
  if (last !== null) out.push({ w: last, he: '' });
  return out.map(x => ({ k: trTokens(x.w.replace(/~/g, '')).map(t => trKey(t.n)), he: x.he })).filter(x => x.k.length);
}
/* a Hebrew word without prefix letters, and without ו and י, so "ובעט" meets "בעט" and "החמור" meets "חמור" */
function heStems(w) {
  const out = new Set(); let x = trNorm(w);
  for (let k = 0; k < 3; k++) { const y = x.length > 3 ? x.replace(/[וי]/g, '') : x; if (y) out.add(y); if (x.length > 3 && /^[והשלבכמ]/.test(x)) x = x.slice(1); else break; }
  return out;
}
/* whether a translation of a word stands in the translation of its piece: every word of it that says something */
const HE_THIN = new Set(['הוא', 'היא', 'הם', 'הן', 'את', 'של', 'זה', 'זו', 'אני', 'אנו', 'אתה', 'לו', 'לה', 'בו', 'בה', 'גם', 'רק'].map(trNorm));
function heIn(t, bag) {
  const ws = String(t).split(/[^א-ת"'״׳]+/).map(trNorm).filter(Boolean), full = ws.filter(w => !HE_THIN.has(w)), use = full.length ? full : ws;
  return use.length > 0 && use.every(w => full.length ? [...heStems(w)].some(x => bag.stems.has(x)) : bag.words.has(w));
}
/* the units of trWords settled by the commentary on that very place (parts of biurCut): a unit whose translation is not in the
   commentary's, while another meaning of it is, takes that meaning; one that is there is no longer in doubt. senses(u): the
   meanings the dictionary gives the unit. Returns new units, k by k; settled: the commentary decided */
function trSettle(us, tokens, parts, senses) {
  const ps = biurPieces(parts), G = ps.flatMap((p, x) => p.k.map(k => ({ k, x }))), Q = tokens.map(t => trKey(t.n)), n = Q.length, m = G.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = trSame(Q[i], G[j].k) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const to = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m;) if (trSame(Q[i], G[j].k) && L[i][j] === L[i + 1][j + 1] + 1) to[i++] = G[j++].x; else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  const bags = ps.map(p => { const ws = p.he.split(/[^א-ת"'״׳]+/).map(trNorm).filter(Boolean); return { n: ws.length, words: new Set(ws), stems: new Set(ws.flatMap(w => [...heStems(w)])) }; });
  return us.map(u => {
    if (u.own || u.plain) return u;
    const at = to.slice(u.k, u.k + u.len), bag = at.length && at[0] >= 0 && at.every(x => x === at[0]) ? bags[at[0]] : null, ms = senses(u), now = u.he || ms[0] || '';
    if (!bag || !bag.n || !now) return u;
    if (heIn(now, bag)) return u.d ? Object.assign({}, u, { d: false, settled: true }) : Object.assign({}, u, { settled: true });
    const other = ms.concat(u.o).find(t => t !== now && heIn(t, bag)), thin = other ? other.split(' ').filter(w => !HE_THIN.has(trNorm(w)) || bag.words.has(trNorm(w))).join(' ') : '';
    return other ? Object.assign({}, u, { he: thin || other, o: [now].concat(u.o.filter(t => t !== other)), d: false, settled: true }) : u;
  });
}

/* the literal translation out of the commentary itself: the words of the Gemara, with those that have a translation in brackets
   replaced by it, and without the explanation: [{ t, he: true for a translation }] */
function litParts(parts) {
  const out = []; let last = null;
  const push = (t, he) => { t = t.replace(/~/g, '').replace(/\s+/g, ' ').trim(); if (t) out.push({ t, he }); };
  for (const p of parts) {
    if (p.g) { if (last !== null) push(last, false); last = p.t; continue; }
    let rest = p.t;
    const m = last !== null && /^[\s.,:;?!"'״׳()\-]*\[([^\]]*)\]?([.,:;?!]*)/.exec(p.t);
    if (m) {
      push(biurKeep(last, m[1]), false);
      push(m[1].replace(/\([^)]*\)/g, ' ') + (m[2] || (/[.,:;?!]+$/.exec(last.trim()) || [''])[0]), true); last = null; rest = p.t.slice(m[0].length);
    }
    if (last !== null && rest.trim()) {
      /* the mark that ends the words of the Gemara may stand after them, in the plain text */
      const e = /^\s*([.,:;?!]+)/.exec(rest); push(last + (e && !/[.,:;?!]$/.test(last.trim()) ? e[1] : ''), false); last = null;
    }
  }
  if (last !== null) push(last, false);
  return out;
}

export { biurCut, biurFlow, biurLead, biurParts, ctxAround, ctxAt, ctxFold, ctxRead, gemIndex, gemSpans, glossRead, litParts, shasAlign, shasAt, shasExact, shasFind, shasHash, shasNear, shasPlace, shasPlan, shasSearch, shasStarts, trIndex, trKey, trLike, trNorm, trOdd, trPlain, trSame, trSenses, trSettle, trShort, trSpell, trTerms, trTokens, trWords, verbPick, verbRead, verbStrip };
