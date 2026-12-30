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
/* the translation he is the word of the Gemara itself with its Hebrew ending: חייבין, חייבים; גופן, גופם; זוהמא, זוהמה; and חמשין, חמישים too. Not a word
   that only looks close: סבר is סבור, and that is a translation */
function trEnding(w, he) {
  const a = trNorm(w), b = trNorm(he); if (a === b) return false;
  if (b === a.replace(/נ$/, 'מ') || b === a.replace(/א$/, 'ה')) return true;
  if (!/..ינ$/.test(a) || !/ימ$/.test(b)) return false;
  let i = 0; const n = a.slice(0, -2); for (const c of b.slice(0, -2)) { if (c === n[i]) i++; else if (c !== 'ו' && c !== 'י') return false; }
  return i === n.length;
}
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
  const put = (m, k, i, w) => { if (k && !m.has(k)) m.set(k, w ? { i, w } : i); };
  entries.forEach((e, i) => { const ws = trTokens(e.w).map(x => x.n); max = Math.max(max, ws.length); put(exact, ws.join(' '), i); });
  entries.forEach((e, i) => (e.alt || []).forEach(a => put(exact, trTokens(a).map(x => x.n).join(' '), i)));
  entries.forEach((e, i) => [e.w].concat(e.alt || []).forEach(a => { const ns = trTokens(a).map(x => x.n); put(loose, ns.map(trSpell).join(' '), i, ns.join(' ')); }));
  return { exact, loose, max };
}
/* the entry of the words ns, in another spelling too: one of the two has every letter of the other ("פרעיה" is not "פריעה") */
function trEntry(ix, ns) {
  const w = ns.join(' '), a = ix.exact.get(w); if (a !== undefined) return a;
  const l = ix.loose.get(ns.map(trSpell).join(' ')); if (!l) return undefined;
  const [s, t] = w.length < l.w.length ? [w, l.w] : [l.w, w]; let k = 0; for (const c of t) if (c === s[k]) k++;
  return k === s.length ? l.i : undefined;
}
/* prefix letters and how they read in Hebrew; the longer ones first */
const TR_PRE = [['ומד', 'ומש'], ['וכד', 'וכש'], ['וד', 'וש'], ['כד', 'כש'], ['מד', 'מש'], ['דב', 'שב'], ['דל', 'של'], ['דמ', 'שמ'], ['דכ', 'שכ'], ['ול', 'ול'], ['וב', 'וב'], ['ומ', 'ומ'], ['וכ', 'וכ'], ['וה', 'וה'], ['ו', 'ו'], ['ד', 'ש'], ['ל', 'ל'], ['ב', 'ב'], ['כ', 'כ'], ['מ', 'מ'], ['ה', 'ה'], ['ש', 'ש'], ['א', 'על ']];
/* "א" is "on" before a noun ("אפומא", "אסיכי": על יתדות), and not in a verb or in a Hebrew word ("אקדים", "אשתו") */
const TR_ON = /(?:א|יה|ינ|ה|כו|הו|נא)$|^א(?:תרי|תלת|תרתי|קראי|מידי|כולי|פלגי)$/;
/* a prefix letter joined to the translation of the word after it: the article falls after ל, ב and כ ("לגברא": לאיש, and not "להאיש"). ART: the words
   of the translations whose ה is the article; NOUN: the words of the Talmud that ד joins with "של" ("דינקותא": של הבחרות), and not with "ש" */
let NOUN = new Set(), ART = new Set(), VERSE = new Set();
const trJoin = (pre, he) => { const w = /[לבכ]$/.test(pre) && /^ה[א-ת"'״׳]+/.exec(he); return pre + (w && ART.has(w[0]) ? he.slice(1) : he); };
/* the translations by context (www/gemara/gloss.js, tools/make-gloss.js), read once: { map: words -> its line, he: plain words, forms:
   words that only the translation of a whole phrase tells (tools/make-forms.js) -> { he, d }, he '' for one that is only known to be Aramaic,
   heb: common words that are known to be Hebrew or names }. verse: words that Aramaic has too, and that stand in Hebrew verses. fix: lines as in text that come instead of them, and a line with no translation takes one away; noun, art: see trJoin */
function glossRead(text, he, forms, heb, fix, noun, art, verse, left) {
  const set = t => new Set(String(t || '').split(' ').filter(Boolean));
  const map = new Map(), more = new Map();
  for (const l of (String(text || '') + '\n' + String(fix || '')).replace(/[{}[\]]/g, '').split('\n')) { const k = l.indexOf('|'); if (k > 0 && k + 1 < l.length) map.set(l.slice(0, k), l.slice(k + 1)); else if (k > 0) map.delete(l.slice(0, k)); }
  NOUN = set(noun); ART = set(art); VERSE = set(verse);
  for (const l of String(forms || '').split('\n')) if (l) { const f = l.split('|'); more.set(f[0], { he: f[1] || '', d: !f[1] || f[2] === '~' }); }
  /* left: what the commentary mostly leaves as it is, Hebrew or clear enough: the running line leaves it too */
  return { map, he: set(he), forms: more, heb: set(heb), left: new Set(String(left || '').split('\n').filter(Boolean)) };
}
/* the translation of an expression between the words before and after it: an exception by a neighbour wins over the usual one.
   { he: null when beside this neighbour the word is Hebrew and stays as it is, o: other translations, d: in doubt,
   alone ('!'): another word than the entry with its letters, which is not opened } */
function glossPick(line, prev, next) {
  const f = line.split('|'), last = f[f.length - 1], o = last[0] === '?' && f.length > 1 ? last.slice(1).split(';') : [];
  for (const mark of ['>' + next + '=', '<' + prev + '=']) for (let k = 1; k < f.length; k++) if (f[k].startsWith(mark)) { const v = f[k].slice(mark.length); return { he: v.replace('!', '') || null, o: [f[0]].concat(o), d: false, near: true, alone: v[0] === '!' }; }
  return { he: f[0] || null, o, d: f.indexOf('~') > 0, alone: f.indexOf('!') > 0 };
}
/* the words of a text as units: { t the words as typed, k the first one, len how many, p the punctuation after them, i the entry of
   the dictionary or -1, pre the Hebrew of the prefix letters, he the translation in this context or '', o other translations,
   d in doubt, near: true when the word beside it settled its meaning, form: true for a translation out of G.forms, heb: true for a common word of Hebrew or a name }. The longest expression wins, since the words together settle what each one means. For the same length: an
   expression of the dictionary, then G (glossRead), then a word of the dictionary; own (words -> translation) is what the reader
   wrote, and it comes first of all (own: true in the unit). A prefix is taken off only when the word as it stands is not known, and at least three
   letters must stay (two after ו and ד) */
function trWords(tokens, ix, G, own) {
  const out = [], N = tokens.map(x => x.n);
  const get = ns => trEntry(ix, ns);
  const ctx = (key, k, len) => { const l = G && G.map.get(key); return l ? glossPick(l, N[k - 1] || '^', N[k + len] || '$') : null; };
  const rests = (w, len) => TR_PRE.filter(([p]) => (len === 1 || p === 'ו' || p === 'ד') && w.startsWith(p) && w.length - p.length >= (len > 1 || p === 'ו' || p === 'ד' ? 2 : 3))
    .map(([p, h]) => /^ו?ד$/.test(p) && NOUN.has(w.slice(p.length)) ? [p, h.slice(0, -1) + 'של '] : [p, h]).sort((a, b) => a[0].length - b[0].length);
  const unit = (i, pre, g, more) => Object.assign({ i: i === undefined ? -1 : i, pre, he: g && g.he ? trJoin(pre, g.he) : '', o: g ? g.o.map(x => trJoin(pre, x)) : [], d: !!(g && g.d) }, g && g.near ? { near: true } : null, more);
  /* an entry with every letter of the word after its prefix ("וגמירי": גמירי) comes before one that is only spelled like the whole word (וגמרי) */
  const stemOf = w => { if (ix.exact.has(w) || trEntry(ix, [w]) === undefined) return null; for (const [p, h] of rests(w, 1)) { const j = /^[וכ]?ד$|^ו$/.test(p) || p === 'מ' && w.endsWith('יה') ? ix.exact.get(w.slice(p.length)) : undefined; if (j !== undefined) return [j, h]; } return null; };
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
      const ns = N.slice(k, k + len), key = ns.join(' '), stem = len === 1 ? stemOf(key) : null, i = stem ? stem[0] : get(ns), g = ctx(key, k, len);
      /* an expression of the dictionary was written and checked by hand, and comes before the learned one */
      if (len > 1 && g && g.he && ix.exact.has(key)) { hit = unit(i, '', { he: '', o: [g.he].concat(g.o) }); break; }
      if (g) { hit = unit(g.he === null && g.near || g.alone ? -1 : i, '', g, g.he === null ? { plain: true } : stem ? { pre: stem[1] } : null); break; }
      if (len === 1 && G && G.he.has(key)) { hit = unit(ix.exact.get(key), '', null, { plain: true }); break; }
      if (len === 1 && G && G.heb && G.heb.has(key) && !ix.exact.has(key)) { hit = unit(-1, '', null, { heb: true }); break; }
      if (i !== undefined && !stem) { hit = unit(i, '', null, { d: !ix.exact.has(key) }); break; }
      for (const [p, h] of rests(ns[0], len)) {
        const r = [ns[0].slice(p.length)].concat(ns.slice(1)), j = get(r), q = ctx(r.join(' '), k, len);
        if (p === 'א' && !TR_ON.test(ns[0]) && !(ns[0].endsWith('י') && /[א-ת](?:ים|ות)$/.test(q && q.he || ''))) continue;
        if (q && q.he) { hit = unit(j, h, q); break; }
        if (j !== undefined && !(G && G.he.has(r.join(' ')))) { hit = unit(j, h, null, { d: true }); break; }
      }
      if (hit) break;
    }
    /* known only out of a whole phrase, as it stands or after prefix letters */
    if (!hit && G && G.forms) {
      const f = G.forms.get(N[k]), q = !f && rests(N[k], 1).map(([p, h]) => [h, G.forms.get(N[k].slice(p.length))]).find(x => x[1] && x[1].he);
      if (f || q) { len = 1; hit = unit(-1, f ? '' : q[0], { he: f ? f.he : q[1].he, o: [], d: !f || f.d }, { form: true }); }
    }
    if (!hit && G && G.heb && G.heb.has(N[k])) { len = 1; hit = unit(-1, '', null, { heb: true }); }
    /* nothing translates it: Hebrew stays as it is, and a word that looks like Aramaic is marked */
    if (!hit) { len = 1; hit = unit(-1, '', null, { d: trOdd(N[k]) && !rests(N[k], 1).some(([p]) => { const r = N[k].slice(p.length); return !trOdd(r) || G && G.he.has(r); }) }); }
    out.push(Object.assign({ t: tokens.slice(k, k + len).map(x => x.t).join(' '), k, len, p: tokens[k + len - 1].p || '' }, hit));
    k += len;
  }
  return out;
}
/* ד before the name of a sage is "של" ("והא דרב": וזו של רב), and "ש" when what he does stands after his name ("דרבי מאיר סבר"). After "לפני" it says nothing ("קמיה דרב הונא"),
   and a name with a father's name stays whole ("רב אחא בריה דרבא"). The name itself stays as it is (plain) */
const SAGE = /^([וכ]?)ד(רבי|רב|רבנ|ריש|מר|רבא|רבה|רבינא|אביי|שמואל|עולא|לוי|זעירי)$/, SAGE_FULL = /^(?:רבי|רב|רבנ|ריש|מר)$/,
  SAGE_DOES = /^(?:אמר|קאמר|סבר|אזיל|רמי|הוה|הוא|הוו|אית|לית|לא|נמי|מתני|תני|בעי|שרי|אסר|פטר|מחייב|מתיר|מטמא|מטהר|אומר|עביד|איקלע|שמעיה|עבד|אתא|סליק|שקיל|יתיב|חזייה|אשכחיה)$/;
const trSage = (us, tokens) => us.map(u => {
  const m = (u.plain || u.heb) && !u.own && !u.he && !u.verse && u.len === 1 && SAGE.exec(tokens[u.k].n), N = i => (tokens[i] || { n: '' }).n, was = N(u.k - 1); if (!m || /^(?:בריה|ברה|ברתיה|אחוה|אבוה)$/.test(was)) return u;
  let k = u.k + 1; if (SAGE_FULL.test(m[2]) && !SAGE_DOES.test(N(k))) k++;
  while (/^(?:בר|בנ|בריה)$/.test(N(k))) k += SAGE_FULL.test(N(k + 1).replace(/^ד(?=ר)/, '')) ? 3 : 2;
  const of = /^(?:[אלמ]?קמ(?:יה|י)|[ל]?גביה)$/.test(was) || was === 'הא' && N(u.k - 2) === 'כי' ? '' : was === 'מכלל' || was === 'שמע' && N(u.k - 2) === 'תא' || !/(?:.יה|אליבא|^לדבריו|^טעמא)$/.test(was) && SAGE_DOES.test(N(k)) ? 'ש' : 'של ';
  return Object.assign({}, u, { plain: true, he: { '': '', 'ו': 'ו', 'כ': 'כמו ' }[m[1]] + of + trShort(u.t).replace(/^[וכ]?ד/, '') });
});
/* the terms (an index of trIndex over expressions and concepts) that are the whole text or stand inside it, also after prefix
   letters: [{ i, k the first word, len }], the longest first; one that lies inside a longer one is left out */
function trTerms(tokens, ix) {
  const N = tokens.map(x => x.n), out = [], seen = new Set();
  for (let len = Math.min(ix.max, N.length); len >= 1; len--) for (let k = 0; k + len <= N.length; k++) {
    if (out.some(o => k >= o.k && k + len <= o.k + o.len)) continue;
    const ns = N.slice(k, k + len), at = w => trEntry(ix, [w].concat(ns.slice(1)));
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
  return heMark(s.split(/\s*[;,:]\s*/).map(x => x.trim()))[0] || s;
}
/* "ראה!" of חזי without its mark, since the past is "ראה" too: the commentary writes them alike, and nothing there tells them apart */
function heMark(l) { return l.map(x => x.endsWith('!') && l.includes(x.slice(0, -1)) ? x.slice(0, -1) : x); }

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
/* a text that is typed from the middle of a sentence lacks the letters that join its first word to what is before it ("פסיק רישיה ולא ימות" for
   "בפסיק רישיה"), or has them where the Talmud does not: the other forms of a first word */
const TR_LEAD = ['ב', 'ל', 'ד', 'ו', 'מ', 'כ', 'ה', 'ש', 'א', 'וב', 'ול', 'וד', 'דב', 'דל', 'אד'];
const trLead = n => n.length < 3 ? [] : TR_LEAD.map(p => p + n).concat(TR_LEAD.filter(p => n.startsWith(p) && n.length - p.length > 2).map(p => n.slice(p.length)));
/* the words q (keys) against the text around place s of keys: { from, to, score }, the share of q that stands there in order,
   or null when it is too little to be the same passage */
function shasAlign(q, keys, s) {
  const like = (i, j) => trSame(q[i], keys[j]) || !i && trLead(q[0]).some(x => trKey(x) === keys[j]);
  const n = q.length, lo = Math.max(0, s - 3), hi = Math.min(keys.length, s + n + 6 + Math.round(n / 4)), m = hi - lo; if (m <= 0) return null;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = like(i, lo + j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let from = -1, to = -1, hits = 0;
  for (let i = 0, j = 0; i < n && j < m;) if (like(i, lo + j) && L[i][j] === L[i + 1][j + 1] + 1) { if (from < 0) from = lo + j; to = lo + j; hits++; i++; j++; } else if (L[i][j + 1] >= L[i + 1][j]) j++; else i++;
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
/* a place where the words before the text turn it into its opposite ("לא עביד איניש דינא לנפשיה") comes after the others */
const TR_NEG = ['לא', 'ולא', 'דלא', 'אינ', 'לאו', 'לית'], trNot = (n, next = '') => /^[ודשכהב]{0,2}(?:לא|אינ|אינו|אינה|אינמ|לאו|לית)$/.test(n) || n === 'אל' && next[0] === 'ת';
async function shasNegLast(at, tokens, look) {
  if (at.length < 2 || trNot(tokens[0].n)) return at;
  try { const neg = new Set((await look(TR_NEG.map(n => ({ h: shasHash(trKey(n), trKey(tokens[0].n)) })))).flat().map(p => p + 1)); return at.filter(p => !neg.has(p)).concat(at.filter(p => neg.has(p))); } catch (e) { return at; }
}
/* where a text stands in the Talmud: { near: false when these are its very words, places: [numbers for shasPlace] }. From two
   words; a like wording is looked for from three, only when the very words are nowhere, and each place is read to make sure */
async function shasSearch(io, tokens) {
  const q = tokens.map(x => trKey(x.n)), look = async plan => { const l = await Promise.all(plan.map(p => io.shard(p.h & 255))); return plan.map((p, k) => shasFind(l[k], p.h)); };
  if (q.length < 2) return { near: false, places: [] };
  let plan = shasPlan(q, false); const all = shasExact(plan, await look(plan));
  if (all.length) return { near: false, places: await shasNegLast(all, tokens, look) };
  const lead = [...new Set(trLead(tokens[0].n).map(trKey))].filter(k => k !== q[0]);
  if (lead.length) {
    const rest = plan.filter(p => p.i), at = rest.length ? new Set(shasExact(rest, await look(rest))) : null;
    const some = at && !at.size ? [] : (await look(lead.map(k => ({ h: shasHash(k, q[1]) })))).flat().filter(p => !at || at.has(p));
    if (some.length) return { near: false, places: [...new Set(some)].sort((a, b) => a - b) };
  }
  if (q.length < 3) return { near: false, places: all };
  plan = shasPlan(q, true); const lists = await look(plan);
  /* a few common words in a row ("אף על גב דלא אתא") are not a passage: one of the pairs there must be a rare one */
  const rare = g => lists.some(l => l.length <= 15 && l.some(p => p >= g.at && p < g.end));
  const got = (await Promise.all(shasNear(plan, lists, 6).map(p => shasPlace(io, q, Math.max(0, p))))).filter(g => g && rare(g)).sort((x, y) => y.score - x.score || x.at - y.at);
  const best = got.length ? got[0].score : 0, out = [];
  for (const g of got) if (g.score >= best - 0.1 && !out.includes(g.at)) out.push(g.at);
  return { near: true, places: out };
}
/* ---------- one word in the whole Talmud (2.1.4) ---------- */
/* the index of the single words (www/gemara/wx-*, made by tools/make-words.js): a word stands by its exact spelling (trNorm), in the shard of its
   three last letters, and so beside its forms that begin with joining letters */
const wordShard = n => shasHash(n.slice(-3), '') & 255;
const WORD_LEAD = new Set(['ו', 'ד', 'ל', 'ב', 'כ', 'מ', 'ה', 'ש', 'א', 'וד', 'ול', 'וב', 'וכ', 'ומ', 'וה', 'וש', 'דל', 'דב', 'דכ', 'דמ', 'לד', 'בד', 'כד', 'מד', 'אד', 'של', 'שב', 'שה', 'כש', 'מש']);
/* word n in its shard b: { n how many times, at the amudim, counted from the beginning of the Talmud, forms: [{ w, n }] the same word after joining
   letters, the most common first }. The forms are not in the number: "מאמר" is not always "אמר" after a letter, and the reader sees each by itself */
function wordFind(b, n) {
  const out = { n: 0, at: [], forms: [] }; let p = 0, w = '';
  const num = () => { let v = 0, m = 1, x; do { x = b[p++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; };
  while (p < b.length) {
    /* the words go by their ends: how many letters are new, at the beginning, and how many are the end of the word before */
    const own = b[p] >> 4, same = b[p++] & 15; let l = ''; for (let i = 0; i < own; i++) l += String.fromCharCode(0x5D0 + b[p++]);
    w = l + (same ? w.slice(-same) : ''); const times = num(), pages = num();
    if (w === n) { out.n = times; for (let i = 0, at = 0; i < pages; i++) out.at.push(at += num()); continue; }
    if (n.length > 2 && w.endsWith(n) && WORD_LEAD.has(w.slice(0, -n.length))) out.forms.push({ w, n: times });
    for (let i = 0; i < pages; i++) while (b[p++] > 127);
  }
  out.forms.sort((x, y) => y.n - x.n || (x.w < y.w ? -1 : 1)); return out;
}
/* the amudim of the index as places for shasAt: the number of the first word of each */
function wordStarts(start) { return start.flatMap(s => s.slice(0, -1)); }
/* where word n stands on a page, one place for each segment: [{ s segment, i the word in it, n its words }] */
function wordOn(page, n) { return page.split('\n').flatMap((t, s) => { const tk = trTokens(t), i = tk.findIndex(x => x.n === n); return i < 0 ? [] : [{ s, i, n: tk.length }]; }); }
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
/* two parts of the Gemara with nothing but a comma between them are one, since the translation may be of both ("{מאן דיזיף שבתא}, {פרעיה שבתא}
   [מי שלווה לשבת, השבת פורעת לו]"), marked where the second begins */
const biurJoin = t => t.replace(/\}(, *)\{([^{}]*)/g, (m, c, b) => { if (b.includes('~')) return c + b; const k = b.search(/\S/) + (BIUR_HEAD.get(b.trim()) || 0); return c + b.slice(0, k) + '~' + b.slice(k); });
/* slips of the printed text, set right as the letters go, never the wording: a last letter that stands apart ("חשודי ם"), a word that lost its ending beside the same words that have it
   (60b: "יש התכנסות", "יש התכנסו"), and a bracket that is not opened or stands the wrong way ("{האי קרא} פסוק זה]", "{אמרי} ]אמרו[") */
const biurMend = t => t.replace(/([א-ת]) ([םןךףץ])(?![א-ת"'׳״])/g, '$1$2').replace('[יש התכנסו]', '[יש התכנסות]').replace(/\} ?\]([^{}[\]]+)\[/g, '} [$1]')
  .replace(/\}( *)\(?([^{}[\]()]{2,90})\]/g, (m, sp, x, at) => t.lastIndexOf('[', at) > t.lastIndexOf(']', at) ? m : '}' + (sp || ' ') + '[' + x + ']');
function biurParts(t) {
  return biurBare(biurJoin(biurMend(String(t))).split(/(\{[^{}]*\})/).map(x => /^\{[^{}]*\}$/.test(x) ? { g: true, t: x.slice(1, -1) } : { g: false, t: x.replace(/[{}]/g, '') }).filter(p => p.t));
}
/* a translation that lost both its brackets would be told beside its words ("{תנו רבנן} שנו חכמים בברייתא", 147b): when the words after a part of the Gemara are just what the box knows
   its last words to mean, they are its translation */
function biurBare(parts) {
  if (KNOW) parts.forEach((p, k) => {
    const y = parts[k + 1]; if (!p.g || !y || y.g || !/^ +[א-ת]/.test(y.t) || /[.,:;?!"]\s*$/.test(p.t)) return;
    const toks = [...p.t.matchAll(/[א-ת][א-ת"'״׳]*/g)].flatMap(m => trTokens(m[0]).map(x => Object.assign(x, { at: m.index }))); if (!toks.length) return;
    const H = heWords((/^[^.,:;?!()[\]]*/.exec(y.t) || [''])[0]).slice(0, 8), us = KNOW(toks); let n = toks.length, best = null;
    for (let i = us.length - 1; i >= 0 && i > us.length - 5; i--) {
      n -= us[i].len; if (us[i].heb || !us[i].he.length) break;
      const pl = trPlace(us.slice(i).map(u => u.he), H); if (pl.every((x, j) => x && us[i + j].he.some(h => heWords(h).map(trNorm).join(' ') === H.slice(...x).map(trNorm).join(' ').replace(/^ה(?=...)/, h[0] === 'ה' ? 'ה' : '')) && x[0] - (j ? pl[j - 1][1] : 0) < (j ? 2 : 1)) && H.slice(0, pl[pl.length - 1][1]).some(w => !HE_THIN.has(trNorm(w)) && w.length > 2)) best = { at: toks[n].at, z: pl[pl.length - 1][1] };
    }
    if (!best || p.t.slice(best.at).replace(/[^א-ת]/g, '') === H.slice(0, best.z).join('').replace(/[^א-ת]/g, '')) return;
    let e = 0; for (let j = 0; j < best.z; j++) e = y.t.indexOf(H[j], e) + H[j].length;
    if (best.at && !p.t.includes('~', best.at)) p.t = p.t.slice(0, best.at) + '~' + p.t.slice(best.at); y.t = ' [' + y.t.slice(0, e).trim() + ']' + y.t.slice(e);
  });
  return parts;
}
/* ---------- Hebrew verses ----------
   A verse that the Gemara quotes is Hebrew, and its words are not read as Aramaic: "ויראת שדי יעזוב" (63b) has a name of God, and not "זרוק".
   The commentary puts it in quotes with no translation, and the book after it. When it is quoted again without the book, it is one when all its words
   are Hebrew or may be (VERSE), and at least half of them can only be Hebrew. Daniel and Ezra are not here, since much of them is Aramaic */
const BOOKS = /^(?:שם )?(?:בראשית|שמות|ויקרא|במדבר|דברים|יהושע|שופטים|שמואל|מלכים|ישעיהו?|ירמיהו?|יחזקאל|הושע|יואל|עמוס|עובדיה|יונה|מיכה|נחום|חבקוק|צפניה|חגי|זכריה|מלאכי|תהילים|תהלים|משלי|איוב|שיר השירים|רות|איכה|קהלת|אסתר|נחמיה|דברי הימים)(?![א-ת])/;
/* the words ks (normalized) that are Hebrew for sure, and whether each of the others may be */
function heOnly(ks) {
  if (!KNOW || ks.length < 2) return false; let sure = 0;
  const all = KNOW(ks.map(n => ({ t: n, n }))).every((u, i, l) => { const k = l.slice(0, i).reduce((s, x) => s + x.len, 0); if (u.heb || !u.he.length && !trOdd(ks[k]) && !/יננ$/.test(ks[k])) { sure += u.len; return true; } return ks.slice(k, k + u.len).every(n => VERSE.has(n)); });
  return all && sure * 2 >= ks.length;
}
/* the verses in a text of the commentary: [{ a, z: its letters, ks: its words, normalized, book: whether the book stands after it }] */
function versesIn(t) {
  const out = []; if (!t.includes('"')) return out;
  for (const m of t.matchAll(/(^|[\s(:~,.\-־])"([^"[\]]*(?:[א-ת]"[א-ת][^"[\]]*)*)"(?![א-ת])/g)) {
    const ks = trTokens(m[2].replace(/~/g, '')).map(x => x.n); if (ks.length < 2) continue;
    const a = m.index + m[1].length, z = a + m[2].length + 2, r = /^[\s.,:;?!]*\(([^)]*)\)/.exec(t.slice(z, z + 60)), book = !!r && BOOKS.test(r[1]); if (book || heOnly(ks)) out.push({ a, z, ks, book });
  }
  return out;
}
/* parts as biurParts gives them, each with the verses it has words of (v), so that a cut knows them too */
function verseMark(parts) {
  const vs = versesIn(parts.map(p => p.t).join('')); if (!vs.length) return parts; let at = 0;
  for (const p of parts) { const end = at + p.t.length, l = vs.filter(v => v.a < end && v.z > at); if (p.g && l.length) p.v = l.map(v => ' ' + v.ks.join(' ') + ' ').join('|'); at = end; }
  return parts;
}
/* whether word i of ks, the words of one part, stands in one of its verses: with the word beside it, or alone */
const inVerse = (v, ks, i) => !!v && (ks.length === 1 ? v.includes(' ' + ks[0] + ' ') : i > 0 && v.includes(' ' + ks[i - 1] + ' ' + ks[i] + ' ') || i + 1 < ks.length && v.includes(' ' + ks[i] + ' ' + ks[i + 1] + ' '));
/* and a word that the commentary leaves as it is between Hebrew words, with no quotes ("דל\"ת ויו\"ד ה\"י, שדי, צבאות") */
const NAMES = new Set(['שדי']), inHebrew = (ks, i) => NAMES.has(ks[i]) && heOnly(ks.slice(Math.max(0, i - 2), i + 3));
const asHebrew = u => Object.assign({}, u, { i: -1, he: '', o: [], d: false, plain: true, kept: true, verse: true });
/* a text that is found nowhere in the Talmud: when all of it is Hebrew or may be, it is a verse. Names and "אמר" prove nothing ("אמר רבא עבד") */
const NO_PROOF = new Set('אמר אומר רב רבי רבא רבה אביי רבינא אשי פפא בר בנ נחמנ יוחננ שמואל הונא יהודה יוספ ששת חסדא זירא לא הוא היא אבל גמרא משנה'.split(' '));
function trVerse(us, tokens) {
  const ks = tokens.map(t => t.n), maybe = u => !u.plain && !u.own && ks.slice(u.k, u.k + u.len).every(n => VERSE.has(n));
  return us.some(maybe) && ks.filter(n => !NO_PROOF.has(n) && !VERSE.has(n)).length > 1 && heOnly(ks) ? us.map(u => maybe(u) ? asHebrew(u) : u) : us;
}
/* whether a word of the text may be the Hebrew of a verse */
const trMaybeVerse = (us, tokens) => us.some(u => !u.plain && !u.own && VERSE.has(tokens[u.k].n));
/* a translation in brackets right after words of the Gemara, with the marks before it */
const BR_AFTER = /^([\s.,:;?!"'״׳()\-]*)\[([^\]]*)\]?/;
/* the words q against the words g, in order: for each of q the place of its word in g, or -1. A stretch that differs between two
   words that agree, as long here as there, is a change of spelling only (להו, להן) and goes word by word */
function trAlign(q, g, eq) {
  const n = q.length, m = g.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), to = new Array(n).fill(-1);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = eq(q[i], g[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) if (eq(q[i], g[j]) && L[i][j] === L[i + 1][j + 1] + 1) to[i++] = j++; else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  for (let i = 0, last = -1; i < n; i++) {
    if (to[i] >= 0) { last = to[i]; continue; }
    let e = i; while (e < n && to[e] < 0) e++;
    const next = e < n ? to[e] : m; if (next - last - 1 === e - i) for (let k = i; k < e; k++) to[k] = last + 1 + k - i;
    i = e - 1;
  }
  return to;
}
/* the commentary cut to the words i0..i1 of its segment (src): { parts, a, z: where the cut begins and ends in all the parts
   ({ p part, c letter }), before, after: whether something was left out, more: { before, after } the words of the Gemara next to
   those asked for that came along, or null }. One [..] may translate more words than were asked for, and it cannot be divided: then the
   cut takes all the words it translates, and a part of the Gemara says which of its letters were asked for (on: [from, to]).
   The words of the Gemara in the commentary are matched to the segment in order, so an abbreviation or a changed spelling
   does not move the cut; when an end is not found, the cut goes on to the nearest word that is */
function biurCut(src, biur, i0, i1) {
  const all = verseMark(biurParts(biur)), SRC = trTokens(src), S = SRC.map(x => trKey(x.n)), end = { p: all.length - 1, c: all.length ? all[all.length - 1].t.length : 0 }, whole = { parts: all, a: { p: 0, c: 0 }, z: end, pre: '', before: false, after: false, more: null };
  /* the words of the Gemara in the commentary, with the part and the place in it, and whether a translation holds them */
  const G = [];
  all.forEach((p, k) => {
    if (!p.g) return;
    const br = all[k + 1] && !all[k + 1].g && BR_AFTER.exec(all[k + 1].t), from = br ? biurAt(p.t, br[2]) : Infinity;
    for (const m of p.t.matchAll(/[א-ת][א-ת"'״׳]*/g)) trTokens(m[0]).forEach(x => G.push({ n: x.n, k: trKey(x.n), p: k, b: m.index, e: m.index + m[0].length, br: m.index >= from }));
  });
  const m = G.length, to = trAlign(S, G, (x, y) => x === y.k);
  /* lost: the letters before the first word of a part that the commentary says in words of its own ("דכמה": שכל {כמה}, "כבית": כ{בית}), for litParts */
  to.forEach((j, i) => { const w = G[j], n = SRC[i].n; if (w && (!j || G[j - 1].p !== w.p) && n.length > w.n.length && n.endsWith(w.n) && /^[ודלבכמהשא]{1,3}$/.test(n.slice(0, -w.n.length))) all[w.p].lost = n.slice(0, -w.n.length); });
  if (i0 <= 0 && i1 >= S.length - 1) return whole;
  let x = -1, y = -1;
  for (let i = i0; i <= i1; i++) if (to[i] >= 0) { if (x < 0) x = to[i]; y = to[i]; }
  if (x < 0) return whole;
  /* an end that is written otherwise there: up to the next word that is found */
  if (to[i0] < 0) { let i = i0; while (i >= 0 && to[i] < 0) i--; const f = i < 0 ? 0 : to[i] + 1; if (x - f <= 3) x = f; }
  if (to[i1] < 0) { let i = i1; while (i < S.length && to[i] < 0) i++; const f = i < S.length ? to[i] - 1 : m - 1; if (f - y <= 3) y = f; }
  const x0 = x, y0 = y, one = (u, v) => G[u].p === G[v].p && G[u].br && G[v].br;
  while (x > 0 && one(x - 1, x)) x--;
  while (y < m - 1 && one(y, y + 1)) y++;
  let a = whole.a, z = end;
  if (x > 0) {
    a = { p: G[x].p, c: G[x].b };
    /* the words of the commentary that lead into the passage come with it, from the end of the sentence or the translation before */
    if (!/[א-ת]/.test(all[a.p].t.slice(0, a.c)) && a.p > 0) { const t = all[a.p - 1].t, k = Math.max(0, t.search(/[^\].:?!]*$/)); a = { p: a.p - 1, c: k + (k ? /^[,;"'״׳)]*/.exec(t.slice(k))[0].length : 0) }; }
  }
  if (y < m - 1) {
    z = { p: G[y].p, c: G[y].e };
    const rest = all[z.p].t.slice(z.c);
    if (/^[^א-ת]*$/.test(rest)) {
      z.c = all[z.p].t.length;
      if (z.p + 1 < all.length) {
        /* up to the end of the sentence, and in any case the whole of the translation */
        const t = all[z.p + 1].t, k = Math.max(...['.', '?', '!', ']'].map(c => t.lastIndexOf(c))) + 1, br = G[y].br ? BR_AFTER.exec(t)[0].length : 0, c = Math.max(k, br);
        if (c > 0) z = { p: z.p + 1, c: c + /^[^א-ת\s[({]*/.exec(t.slice(c))[0].length };
      }
    } else z.c += /^[^א-ת\s~]*/.exec(rest)[0].length;
  }
  const parts = [];
  for (let k = a.p; k <= z.p; k++) {
    const from = k === a.p ? a.c : 0, t = all[k].t.slice(from, k === z.p ? z.c : undefined); if (!t) continue;
    const p = { g: all[k].g, t }, u = p.g ? G.slice(x, y + 1).filter(w => w.p === k) : [], v = u.filter(w => w.b >= G[x0].b && w.p === G[x0].p || w.p > G[x0].p).filter(w => w.p < G[y0].p || w.p === G[y0].p && w.e <= G[y0].e);
    if (all[k].v) p.v = all[k].v; if (all[k].lost && !/[א-ת]/.test(all[k].t.slice(0, from))) p.lost = all[k].lost;
    if (v.length < u.length) p.on = v.length ? [v[0].b - from, v[v.length - 1].e - from] : [0, 0];
    parts.push(p);
  }
  const say = (u, v) => G.slice(u, v).map(w => all[w.p].t.slice(w.b, w.e)).filter((w, k, l) => !k || w !== l[k - 1] || G[u + k].b !== G[u + k - 1].b).join(' ');
  return { parts, a, z, pre: all.slice(0, a.p).map(p => p.t).join('') + all[a.p].t.slice(0, a.c), before: x > 0, after: y < m - 1, more: x < x0 || y > y0 ? { before: say(x, x0), after: say(y0 + 1, y + 1) } : null };
}
/* the words of the commentary right before a term of the Gemara (its words, normalized), or '': parts as biurParts gives them */
function biurLead(parts, words) {
  const q = words.map(trKey);
  for (let i = 1; i < parts.length; i++) if (parts[i].g && !parts[i - 1].g) { const g = trTokens(parts[i].t).slice(0, q.length).map(x => trKey(x.n)); if (g.length === q.length && g.every((w, k) => trSame(w, q[k]))) return parts[i - 1].t; }
  return '';
}
/* where the source does not mark that only the end of the words is translated, the words before it would drop out of the running text
   ("{פירושה הוא זיל גמור} [לך ולמד]", 31a). The places of Shabbat, each read on its page: "~" stands where the translated words begin */
const BIUR_HEAD = new Map([
  `מנשק ~להו לאחוותיה אבי חדייהו|כובלת ~מאן דכר|שלשלת שבו ~משויא ליה מנא|לה ~חספא|לה ~פולסא|מקואות ~ביומי|מחברת ~דמי|ופה ~דתאני|והה ~דרימוני|ומשכן ~גופיה מנלן|כתלוש ~משוי ליה`,
  `מקורות ~הויין|אי אפשר ~דלא מדליא פורתא|קו"ף ~לגבי|שמעת ~להו|לה ~חביתא דחמרא|ובאדם אחד ~נמי|וחדשים ~נמי|משבור ~מלכא|לה ~קדושתיה|בריקן ~אזיל|זהיר ~טפי`,
  `מוגמר וגפרית ~נמי לגזור|רחת ומלגז ~מי מייחדי ליה|וטלטול ~גופיה לאו|ואף רב ~סבר לה להא|בגמילות חסדים ~שייכי|מר זוטרא ~מתני לקולא|אי אפשר ~דלא מימתחא פורתא|הערמה ~בדרבנן`,
  `לרבך ~עבידי ליה|מר עוקבא ~לבי באני|מר עוקבא ~דדש ביה|לה ~רירי|מלכתחילה ~מי אמור|במפורדות ~ורבנן|לעין יפה ~קמיכוין|"חלשים" ~לישנא דפורא|לחשוש ~דילמא אתי לאתויי`,
  `"שירא פרנדא" ~קרינן ליה|שמע לה ~להא|ספר קהלת ~לאו עיינינן ואשכחינן טעמא|פירושה הוא ~זיל גמור|מחזיקה) ~תרי כורי|הובערה ~הדרא לה למילתא קמייתא|מתבשיל ~דליפתא`,
  `העלן לגג ~אסוחי אסחי לדעתיה מינייהו|טילטל ~שרגא|נסורת של חרשין ~קאי|"שחוזות" ~לישנא דגלויי|"גימון" ~לישנא דמיכף|תפרו מבפנים ~הוי ליה|בפומבדיתא ~אמרין|ואף ר' יוחנן ~סבר להא`,
  `הקמיע ~איתמחי`,
].join('|').split('|').map(x => [x.replace('~', ''), x.indexOf('~')]));
/* where the words that the translation he stands for begin in g, the words of the Gemara before it: at the "~", or at the head of g
   when there is none. A negation that the translation repeats goes with them ("לא ~הוי" [אין זה]), and so does an Aramaic clause
   before them when the translation is much longer than its words */
/* the "~" of the source stands in the middle of the words that the translation tells, and the words before it would be told twice, or stay Aramaic beside
   their translation ("{לא מזיגנא רישי אבי סדיא, כמה ~דלא מהפיכנא בזכותיה} [איני מניח ראשי על הכר, עד...]", 119a). All the Talmud was scanned for them (2.0.7):
   what a rule can tell is in biurBack, and these were read one by one. Each opens where the translated words begin and ends right after the mark */
const BIUR_WRONG = new RegExp([
  `לא מזיגנא רישי אבי סדיא, כמה ~דלא מהפיכנא|כלפי ~לייא|אנא מינייהו אנא, ולא ~מסתפינא|וכולהו אערומי אסירי, בר ~מהאי ערמה|בר מיניה דההיא, ~דהתם|אי זכאי, ~גמירתיה|תיפשוט ליה מהא, ~דלרבנן`,
  `ליתי ביעתא דנעמיתא, וליקלי, ~וליסבה|ליתי חרנוגא דהיגתא רומיתא, וליקלי, ~וליסבה|אזיל ונאים במברא, ועבר להך גיסא וסייר פירי, ואמר: ~אנא למינם`,
  `וכי חזי שומשמנא גמלא דדרי מידי, לישקליה ולישדייה בגובתא דנחשא, וליסתמיה באברא, וליחתמי בשיתין גושפנקי, ולברזוליה, ולידריה, ~ולימא|כי היכי דלהוו להו בני שפירי כוותי, ~גמירי`,
  `דמפקת מיניה, עלי ~דידי|ואף על גב דנתרין זיתי מידע ידיע, ~דוכתא|אי קתא לגאו אי קתא לבר, ~אי|אנת גופייכו לא קפדיתו אהדדי, ~אנא|מי ~לימא|דחזינן, ~מחזקינן, דלא חזינן, לא ~מחזקינן`,
  `למיגדל אוהרי ~בחולא|הכא, ~דחל|~נחיתו|דעיילו, מעלו, ~וסמכינן|וההיא דקא מוקי לה ר' אושעיא כרבי, לא ~מוקמינא|מאחרינן ליה, ~כי|אמרי לה להאי גיסא ~ואמרי|וסימניך, ~נזייתא|אדרבא, ~איפכא|וקאמר ~לה`,
  `סיפא, ~חדא|דריש ~רבויי|ושקלו ציבי חדתי, ~ואפיקו|אנן דשכיחינן גביכון, ~רמינן|צחי, ~מאי|דזימנין דמנחא ליה ידא אפותא וקטלא ליה, ולא ~מתחזי|בטלפחי דמיא ~כולי|~דרדיפי|טעמא ~מאי`,
  `והא הני נשי דשקלן חצבייהו, ואזלן ויתבן אפומא דמבואה, ולא ~אמרינן|למימרא ~בעי|גאים ~ליה|רמא קלא, ~אתו|קירי, ~קירי|תתאה אינקיב, ~עילאה|הכא) ~מידי|שריגי ליבני והדרי הודרי ומחתי כשורי, ~מאי`,
  `כי מעיינו חזו לי, ~כי|חלש, ~אינגיד|הכא הא תשמישתא לחוד ~והא|לימא, ~מתניתין|והני מילי הוא, ~דקיצי|לאסהודי ~עליה|סך מקרי דרדקי, ~עשרין|התם הא תשמישתא לחוד ~והא|דהא תשמישתא לחוד ~והא`,
  `הניחא אי לא סבירא ליה הא דרבה, אלא ~אי|לרבנן, דאמרי: לא ~אמרינן|לרבנן דאמרי: לא ~אמרינן|ידע ~מאי תהייא|וקא משמע לן כחומרין דמר, ~וכי|ושמע מינה: ~אולודי|אדרבה, ~איפכא|התם היכי ליעביד, ~הדומי`,
  `כי קא מרוח, ~בההוא|הא, דידיה, הא, ~דרביה|מהא, ~ואנא|בהאי ~קרא|וקא תבע ~מיניה|פשיטא, כל ~כמיניה|כי מטא לגבה, ~הות|כל מיא דצערי לה, ~בלעתיה|אגב אורחך, לבעל ~דבבך|נדרא נדרי, מן ~יומא|תוב, ~דאנא`,
  `דאזיל ~מיניה|מסהיד ~האי|אנן דמהלינן לא מצינן מיהוי כוותייכו, ~אתון|ואיידי דדמיא לה, ערבה ~בהדייהו|את בראי דידי את, ~ולית|את, בראי דידי את, ~ולית|קדמנא ~לבי|טפי ~פורתא|חבורתא ~משמיה`,
  `אטו ברא ירית אבא, ~אבא|אדרבה, ~ניפוך|הוו ~אמרי|הוה ~משתעי|דכולי עלמא ~עבדי|עד דאתי ואזיל לבי רב, ~שכיבה|ואנן קא מצערינן נפשין ומצוח קא צוחינן, ~ולית|מדסליק האי מרבנן ממערבא, גס ~ליה`,
  `דמקדמינן ליה, ~עדיף|דמאחרינן ליה, ~עדיף|בנך ובנתך נפישין, את אמרת לקריבך והיא אמרה לקריבה, ואכפה לך ויהבת להון לקריבה, ~דהוי|תקיף חמרך, ~ואתו|אדמי ליה כאיניש, ~ואסהיד|הא קא משמע לן, ~דהא`,
  `אנא ~אמינא|עבד הכי, ~עייל|מיבעיא ~קא|גיורא ~הוה|דאי בעיתו למיהדר, לא ~מציתו|תוב את, ~דאיזיל|קרא ~בעי|מדמינן ~לה|וקמו ~להו|קתני לה, ~דקא|וקא אמר ~לה|וקא אמר ~להא|וקא אמר ~משמיה|ודקארי לה, ~מאי`,
  `אנן, ~דדרשינן|דמוקיר רבנן, ~הוו|שקלי דורדייא דחמרא ושדאי לה בשיפולה, ואמרי: ~דיסתנא|בפניא, כי הוה מנקט ציבי, דרא ציבי ומרא בחד כתפא, ~וגלימא|להכי, שאלי, ולהכי, ~לא`,
  `אתיא למיפתח בבא דאכלבא, חזת אכלבא דמליא חיטי וקא נפקא בצינורא דדשא, ולא ~מיפתח|מיקרי דרדקי אנא, ~ומקרינא|דכל ~יומא|פירחי נפשיך מכרו משא, דאיהו הוא דקטיל לאבוך, ~וקטיל`,
  `וכדו הוות, דכד שדרו לך עילויה, לא ~מטי|ענני חלחולי מחלחלי, ואתי זיקא ומנשב אפומייהו, ~ודמי|בהדי דאתית, ~אייתינהו|דמטפי ביה, ~או|מאן דמזמין גברא לבי הילולא, לשלח ~גלימא|קפא קפא, ~דכירנא`,
  `דאתן עלה, ~מיהת|כיון דלדידיה לא מצער ליה ~מאי|אתרע ליה, ~וחיישינן|האי דמסריך אבתרה, ~משום|לצניעותא עבידא לה, לא ~הויא|אדמוקדך יקיד, ~זיל|ושדי עלוואי, ~ואיקום|אי קלשת, ~הוי`,
  `סיכי דיקנא הויא ~ליה|דאפי לה, ~נפחה|זלדקן, ~קורטמן, עבדקן, ~סכסן|~ולהך לישנא|~ומהא מתניתא|הא, ~דידיה, הא, ~דרביה`,
].join('|').split('|').map(x => x.replace(/^~/, '').replace(/[()?.]/g, '\\$&')).join('|'));
function biurAt(g, he) {
  const wrong = BIUR_WRONG.exec(g), told = wrong ? wrong.index : Infinity, at = biurMark(g, he); if (!KNOW) return Math.min(at, told);
  const key = g + '|' + he; let k = AT.get(key); if (k === undefined) { if (AT.size > 4000) AT.clear(); k = biurHead(g, he, at);
    /* קא belongs to the verb after it ("~דקא בעי" [שרוצה]) */
    const now = k < at && /(?:^|\s)([וד]?קא\s+)$/.exec(g.slice(0, k)); if (now) k -= now[1].length;
    /* and so does הוה, when the translation tells it in the time of the verb ("לא הוה ~ידענא" [ידעתי], 63a) */
    const was = /(?:^|\s)(הוה\s+)$/.exec(g.slice(0, k)); if (was && /^(?:[ושהכ]{0,2}[א-ת]{2,}תי(?![א-ת])|נתנ|נתן)/.test(he.trim())) k -= was[1].length;
    k = Math.min(biurBack(g, he, k), told); AT.set(key, k); }
  return k;
}
/* a mark that stands too late: the translation opens with the words before it, so they would be told twice ("אנא, ~להא מלתא" [אני, לענין זה], chullin 105a), or cut from their
   verb ("קא ~חשיב" [הוא מונה], "ספוקי ~מספקא ליה" [מסופק לו]). All the Talmud was read for these (2.0.7) */
function biurBack(g, he, k) {
  if (!k || !g.includes('~')) return k;
  const H = heWords(he.replace(/\([^)]*\)/g, ' ')); if (!H.length || H.length > 40) return k;
  const ka = /(?:^|\s)((ו?לא\s+)?([וד]?קא[\s~]+))$/.exec(g.slice(0, k)); if (ka) k -= ka[ka[2] && /^\s*[ושהכד]{0,2}(?:אין|אינ|לא(?:\s|$))/.test(he) ? 1 : 3].length;
  const read = t => { const l = []; for (const m of t.matchAll(/[א-ת][א-ת"'״׳]*/g)) for (const x of trTokens(m[0])) l.push(Object.assign(x, { at: m.index })); return l; };
  const pre = read(g.slice(0, k)).slice(-14), tail = read(g.slice(k)).slice(0, 4); if (!pre.length || !tail.length) return k;
  /* the verb that is said twice ("מידע ~ידיע" [ידוע]) */
  const w = pre[pre.length - 1], v = tail.find(x => x.n !== 'קא'); if (v && w.n.length > 3 && /^ו?מ|י$/.test(w.n) && /^[א-ת'׳]+[\s~]+$/.test(g.slice(w.at, k)) && !KNOW([w])[0].heb && trKin(w.n, H[0]) && trKin(v.n, H[0])) return w.at;
  /* and an opening that is told word by word */
  const units = l => { let i = 0; return KNOW(l).map(u => { const o = { at: l[i].at, he: u.he, heb: u.heb, ways: u.he.length ? u.he : [u.t] }; i += u.len; return o; }); }, us = units(pre), first = units(tail)[0];
  let from = k; for (let j = us.length - 1; j >= 0; j--) {
    const u = us[j], p = trPlace(us.slice(j).map(x => x.ways), H), told = p.filter(Boolean); if (u.heb || !u.he.length || !p[0] || p[0][0]) continue;
    const end = told[told.length - 1][1], q = trPlace([first.ways], H)[0]; if (told.length < (us.length - j) * .6 || end >= H.length || told.length === 1 && q && !q[0]) continue;
    from = u.at;
  }
  return from;
}
/* the marks of the source are sometimes in the wrong place, and the words then stand twice in the running text ("{מאן דיזיף שבתא, ~פרעיה שבתא}
   [מי שלווה לשבת, השבת פורעת לו]", 119a) or drop out of it ("{נפל תורא חדד לסכינא}" with [את הסכין], 32a). With the translations that the box
   knows (trKnow) the place is checked against the translation itself: read(tokens) gives units [{ t, len, he: [..], heb }] */
let KNOW = null; const AT = new Map();
function trKnow(read) { KNOW = read; AT.clear(); }
/* a few words that read as Hebrew too, with what they are in Aramaic, and the ways to say no */
const HEAD_TOO = { 'בר': ['בן', 'חוץ'], 'שב': ['שבע'], 'יהי': ['יהיה'], 'לא': ['אל', 'אין', 'אינו', 'אינה', 'אינם', 'איננו', 'אינך', 'איני'], 'גמור': ['ולמד', 'למד', 'תלמד'], 'כרבי': ['חורשים'], 'בריה': ['בנו', 'בנה'], 'תמצא': ['תרצה'], 'משני': ['מתרץ', 'עונה'], 'עבדו': ['עשו'],
  'דדייר': ['דר'], 'דדיירי': ['חיים'], 'והאי': ['ואדם'], 'דשקיל': ['שיטול'],
  'ולא': ['ואל', 'ואין', 'ואינו', 'ואינה', 'ואינם', 'ואיני'], 'דלא': ['שאין', 'שאינו', 'שאינה', 'שאינם', 'שאיני', 'שלא'], 'היכא': ['מקום'], 'על': ['נכנס'], 'דלאו': ['שאין', 'שאינו', 'שאינה', 'שלא'] };
/* Aramaic, though no list has them, and a verb that stands twice ("חסורי מיחסרא", "נגודי נמי מנגדינן") and is told once */
const HEAD_NOT = new Set(['כבי', 'בהדינ', 'בהדא', 'מיזל', 'לדידי']);
const heDouble = (a, b) => {
  const roots = (x, off) => { const p = x.replace(/[אהוי]/g, '').replace(/^[דק](?=..)/, ''); return [p, p.replace(off, '')].filter(y => y.length > 1); }, q = roots(b, /^[מנת]/);
  return roots(a, /^[מל]/).some(x => q.some(y => x === y || x.length > 2 && y.startsWith(x) && y.length < x.length + 3));
};
function biurHead(g, he, at) {
  const H = heWords(he.replace(/\([^)]*\)/g, ' ')); if (!H.length || H.length > 40) return at;
  const toks = []; for (const m of g.matchAll(/[א-ת][א-ת"'״׳]*/g)) for (const x of trTokens(m[0])) toks.push(Object.assign(x, { at: m.index }));
  const cut = toks.findIndex(x => x.at >= at); if (cut < 0) return at;
  /* an expression whose own translation is not there is read word by word ("זיל הכא": [תלך לכאן], 91a; "ליה לבריה": [את בנו], 154b) */
  const units = l => { let k = 0; return KNOW(l).flatMap(u => { const ws = l.slice(k, k += u.len), o = Object.assign({ x: ws[0] }, u); if (u.len < 2 || trPlace([u.he], H)[0]) return o; const one = ws.map(x => Object.assign({ x }, KNOW([x])[0])); return trPlace(one.map(v => v.he.concat(HEAD_TOO[v.x.n] || [])), H).some(Boolean) ? one : o; }); };
  const of = l => l.map(u => (u.he.length ? u.he : [u.t]).concat(u.heb || u.len > 1 ? [] : H.filter(h => trKin(u.x.n, h)), HEAD_TOO[u.x.n] || [])), said = w => !HE_THIN.has(trNorm(w));
  /* the mark stands inside an expression that says just this ("האי ~מאן" [מי]) */
  for (let b = 1; b < 3 && b <= cut; b++) { const u = units(toks.slice(cut - b))[0]; if (u && u.len > b && !units(toks.slice(cut - b, cut)).some(v => v.heb || !v.he.length) && u.he.some(h => heWords(h).map(trNorm).join(' ') === H.map(trNorm).join(' '))) return toks[cut - b].at; }
  const tail = units(toks.slice(cut)), put = trPlace(of(tail), H), first = put.findIndex(Boolean);
  /* the first word that is told may stand later as well ("שתלי" is "שותל" and not "ששתלו"): what is before its last place is not its own */
  let start = first < 0 ? H.length : put[first][0];
  if (first >= 0) { const next = put.slice(first + 1).find(Boolean), c = of([tail[first]])[0].map(heWords); for (let k = (next ? next[0] : H.length) - 1; k > start; k--) if (c.some(ws => ws.length && k + ws.length <= (next ? next[0] : H.length) && ws.every((w, j) => heSame(w, H[k + j])))) start = k; }
  /* and all of them together ("איכא שיעורא, וזיל הכא, ~איכא שיעורא" [יש שיעור..., ואם תלך לכאן..., יש שיעור]) */
  if (first >= 0) { const c = of(tail), n = put.filter(Boolean).length; if (n > 1) for (let k = H.length - 1; k > start; k--) { const p = trPlace(c, H.slice(k)); if (p[first] && !p[first][0] && p.filter(Boolean).length === n) { start = k; break; } } }
  const lead = H.slice(0, start);
  /* a translation of a word or two is not of a whole sentence: it stands for its own word ("כלה מזנה בתוך חופתה. אמר רב מרי ~ברה" [בנה], 88b), or for the last one, after Hebrew
     words ("ושבעה ~כופרי" [מיני זפת], 67a) */
  if (!cut && !g.includes('~') && H.length < 4) {
    if (first > 0 && put.filter(Boolean).length === 1 && toks.length > 3 * H.length + 3 && first === tail.length - 1) return tail[first].x.at;
    const l = tail[tail.length - 1]; if (first < 0 && tail.length > 1 && !l.heb && tail.slice(0, -1).every(u => u.heb && said(u.t) && !H.some(h => trKin(u.x.n, h)))) return l.x.at;
  }
  /* 1. words of the translation before its first word that is told belong to the words before the mark */
  if (cut && lead.some(said)) {
    const head = units(toks.slice(0, cut)), end = u => u.x.at + g.slice(u.x.at).search(/[^א-ת"'״׳]|$/), way = of(head).map((c, i) => {
      const u = head[i], last = i === head.length - 1; if (!last && u.x.n === 'בר') return [u.t];
      /* a Hebrew word is no proof over a mark that the translation does not have ('"זאת התורה", ~דאי כתב רחמנא') */
      return u.heb && !u.he.length && !HEAD_TOO[u.x.n] && [...g.slice(end(u), at)].some(c => /[",:;.?]/.test(c) && !he.includes(c)) ? [] : c;
    });
    /* the fewest words that tell the most of it, up to two that are not told between them */
    let from = -1, best = 0;
    for (let i = head.length - 1, gap = 0; i >= 0; i--) {
      const was = trPlace(way.slice(i), lead), told = was.reduce((n, p) => n + (p ? lead.slice(...p).filter(said).length : 0), 0), left = was.find(Boolean);
      if (told > best) { best = told; from = i; gap = 0; continue; }
      if (++gap > 2 || first < 0 && from < 0 || !lead.slice(0, left ? left[0] : lead.length).some(said)) break;
      /* an Aramaic one goes along while the translation still has words before it */
      if (from >= 0 && from === i + 1 && !head[i].heb && (head[i].he.length || trOdd(head[i].x.n))) from = i;
    }
    /* a small word that opens the translation ("הם" for "אינהו") comes with them */
    for (let k = from - 1; from > 0 && k >= 0 && k > from - 3; k--) { const was = trPlace(way.slice(k), lead); if (trPlace(way.slice(from), lead).find(Boolean)[0]) { if (was[0] && !was[0][0]) from = k; } else break; }
    /* a Hebrew word with two or more other words of the translation before it, and the first words after the mark not told: those are theirs ("ר' שמעון ~סבר לה כאבוה" [סבור הוא כאביו ר' שמעון]) */
    if (from >= 0 && first && head[from].heb && lead.slice(0, trPlace(way.slice(from), lead).find(Boolean)[0]).filter(said).length > 1) from = -1;
    if (from >= 0) return head[from].x.at;
  }
  /* 2. Hebrew words at the head that the translation does not have stay beside it. Word by word, since an expression was learned with what fell out of it */
  if (first >= 0 && !H.slice(0, put[first][0]).some(said)) {
    if (/^[ודשכ]?לא$/.test(tail[0].x.n) && HE_NOT.test(trNorm(H[put[first][0]]))) return at; /* "לא ~סבר לה מר" [אין אדוני סבור]: the expression was learned with its negation */
    const one = tail[0].len > 1 ? toks.slice(cut, cut + tail[0].len).flatMap(x => units([x])).concat(tail.slice(1)) : tail, was = one === tail ? put : trPlace(of(one), H), f = was.findIndex(Boolean);
    const same = (u, i) => !HEAD_NOT.has(u.x.n) && !one.slice(i + 1).some(v => heDouble(u.x.n, v.x.n)) && (u.heb || (u.he.length ? u.he.some(h => heSame(h, u.t)) : !trOdd(u.x.n) && !H.some(h => trKin(u.x.n, h))));
    /* a small word between them and the translation goes with it ("משפשף ~ליה לבריה" [את בנו]) */
    let e = f; while (e > 1 && /^(?:ליה|להו?|להנ|לי|לכ)$/.test(one[e - 1].x.n)) e--;
    let i = 0; while (i < e && same(one[i], i)) i++;
    if (e > 0 && i === e && one.slice(0, e).some(u => said(u.t)) && !H.slice(0, was[f][0]).some(said)) return one[e].x.at;
    /* and an Aramaic one too, when every word of the translation is told by the words after it ("אסמכתא לא קניא" [אינה קונה], "התם כל ~היכא דמנח ליה" [מקום שהוא מניח אותו, את
       החפץ]); what stands after a comma explains */
    const there = n => /^[ודל]?(התמ|הכא|השתא)$/.test(n), other = u => (u.x.n.length > 3 || there(u.x.n)) && u.he.length && !/(האי|ההוא|ההיא|הני|הנהו|הנכ|הינו|היינו|צורבא)$/.test(u.x.n) && !HEAD_NOT.has(u.x.n) && (!THIN.has(u.x.n) || there(u.x.n)) && !H.some(h => trKin(u.x.n, h)) && !one.slice(f).some(v => heDouble(u.x.n, v.x.n));
    if (tail.slice(0, first).some(u => u.he.length && !u.heb && trPlace([u.he], H)[0])) return at;
    const last = Math.max(...was.map(p => p ? p[1] : 0)), end = H.stop[last - 1] ? last : H.length;
    if (f > 0 && one.slice(0, f).every((u, k) => other(u) || same(u, k)) && !H.slice(0, end).some((w, k) => said(w) && !HE_BEFORE.has(trNorm(w)) && !was.some(p => p && k >= p[0] && k < p[1]))) return one[f].x.at;
  }
  return at;
}
function biurMark(g, he) {
  let at = g.lastIndexOf('~'); if (at < 0) { const t = g.trim(), k = BIUR_HEAD.get(t) || 0; return k && g.indexOf(t) + k; }
  if (!at) return 0;
  let n = g.slice(at + 1).trim().split(/\s+/).length; const words = he.trim().split(/\s+/).length;
  for (let m; words > n * 1.2 + 1 && (m = /(?:^|[.,:;?!])([^.,:;?!]*[.,:;?!]\s*)$/.exec(g.slice(0, at))) && trTokens(m[1]).some(x => trOdd(x.n)); ) { n += m[1].trim().split(/\s+/).length; at -= m[1].length; }
  const no = /^\s*[שוהכד]{0,2}(?:אין|אינ|לא(?:\s|$)|אל\s)/.test(he) && /(^|\s)([וד]?)לא\s*$/.exec(g.slice(0, at));
  return no ? no.index + no[1].length : at;
}
/* the words of the Gemara before a translation in brackets that stay beside it */
function biurKeep(g, he) { const at = biurAt(g, he), k = g.slice(0, at); return at < g.lastIndexOf('~') ? k.replace(/([^\s])$/, '$1 ') : k; }
/* the explanation may write a prefix letter that the translation after it writes again: "ו{לאו עלי דידי סמכת} [ולא עלי אתה סומך]" is "ולא עלי", and
   "של ה{~קמא} [הראשון]" is "של הראשון". One of them goes, unless the letter belongs to the word itself ("ש{תניא} [שנינו]" is "ששנינו") */
const LETTER = 'א-ת"\'״׳', HE_HANG = new RegExp('(?:^|[^' + LETTER + '])[א-ת]{0,2}([ובהכלמש])$');
const HE_OWN = {
  ב: 'בית בתי בשר בן בני בת בנות בעל בהמה בגד בור', ה: 'הוא היא הם הן היו היה היתה הריהו הרי הלכה', ל: 'לילה לב לחם לשון לא לו לה להם לי',
  ש: 'שנו שנה שנינו שנויה שנוייה שונה שונים שאל שאלה שאלו שני שניים שניהם שתי שתים שתיים שם שמו שמות שור שה שדה שטר שיור שייר שלוש שלושה שלש שלשה שש ששה שישים שולט שגיאה שיעבוד שיעור שחיטה שחט שתק שתה שומן שומע שמע שליח שבת שבע שבעה שלום שוה שווה שחור שער שלם',
};
const HE_TWICE = { מ: /^(?:מן|מדברי|מגזירת|ממ[א-ת]+)$/, כ: /^(?:כפי|כמו|כעין|כאחד|כאשר)$/ };
function heTwice(before, he) {
  const m = HE_HANG.exec(before), w = m && (/^[א-ת]+/.exec(he) || [''])[0]; if (!w || w[0] !== m[1] || w.length < 2) return false;
  return HE_TWICE[m[1]] ? HE_TWICE[m[1]].test(w) : !(HE_OWN[m[1]] || '').split(' ').includes(w);
}
/* the commentary as a running Hebrew text: words of the Gemara that have a translation in brackets give way to it.
   [{ t, g: true for the Gemara or its translation (he: true), false for the explanation, v: the verses in words that stay, on: whether it stands between a and z, the ends of a cut (biurCut) }] */
function biurFlow(parts, a, z) {
  const out = [], put = (t, g, on, x) => { t = t.replace(g ? /[~[\]]/g : /~/g, ''); if (t) out.push(Object.assign(a ? { t, g, on } : { t, g }, x)); };
  const past = (p, c, e) => p > e.p || p === e.p && c >= e.c;
  /* the piece t that begins at letter c of part p, taken apart where the cut begins or ends */
  const push = (t, g, p, c) => {
    const x = g && parts[p].v ? { v: parts[p].v } : null; if (!a) return put(t, g, undefined, x);
    const cuts = [0, t.length]; for (const e of [a, z]) if (e.p === p && e.c > c && e.c < c + t.length) cuts.push(e.c - c);
    cuts.sort((x, y) => x - y).forEach((x, k) => k && put(t.slice(cuts[k - 1], x).replace(g ? /$^/ : /[[\]]/g, ''), g, past(p, c + cuts[k - 1], a) && !past(p, c + cuts[k - 1], z), x));
  };
  parts.forEach((p, k) => {
    const next = parts[k + 1], prev = parts[k - 1];
    if (p.g) { const m = next && !next.g && BR_AFTER.exec(next.t), keep = m ? biurKeep(p.t, m[2]) : p.t; push(keep, true, k, 0); return; }
    let t = p.t, c = 0; const m = prev && prev.g && BR_AFTER.exec(t);
    if (m) {
      const on = !!a && past(k, m[1].length, a) && !past(k, m[1].length, z), mark = m[1].trim() || (/[.,:;?!]+$/.exec(prev.t.trim()) || [''])[0];
      const last = out[out.length - 1]; if (last && !last.g && heTwice(last.t, m[2].replace(/~/g, ''))) { last.t = last.t.slice(0, -1); if (!last.t) out.pop(); }
      put(m[2], true, on, { he: true }); c = m[0].length; t = t.slice(c); put(/^\s*[.,:;?!]/.test(t) ? '' : mark, true, on, { he: true });
    }
    if (a) push(t, false, k, c); else put(t.replace(/[[\]]/g, ''), false);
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
  const cut = t => String(t).replace(/\([^)]*\)/g, '').split(/[;,]/).map(x => x.trim().replace(/־$/, '')).filter(x => x && !x.includes(':') && x.split(' ').length <= 4);
  return [...new Set(heMark(cut(g).concat(Array.isArray(ways) ? ways.flatMap(x => cut(x[0])) : [])))].map(x => trJoin(pre, x).replace(/\s+/g, ' '));
}
/* the words of the commentary as pieces: the words of the Gemara (keys) that one [..] translates, and that translation */
function biurPieces(parts) {
  const out = []; let last = null, v;
  for (const p of parts) {
    if (p.g) { if (last !== null) out.push({ w: last, he: '', v }); last = p.t; v = p.v; continue; }
    if (last === null) continue;
    const m = /^[\s.,:;?!"'״׳()\-]*\[([^\]]*)\]?/.exec(p.t), at = m ? biurAt(last, m[1]) : 0;
    if (at > 0) out.push({ w: last.slice(0, at), he: '', v });
    out.push({ w: last.slice(at), he: m ? m[1].replace(/\([^)]*\)/g, ' ') : '', v }); last = null;
  }
  if (last !== null) out.push({ w: last, he: '', v });
  return out.map(x => { const tk = trTokens(x.w.replace(/~/g, '')); return Object.assign({ tk, k: tk.map(t => trKey(t.n)), he: x.he }, x.v ? { v: x.v } : null); }).filter(x => x.k.length);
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
/* the same, letter by letter: heIn takes "שונא" for "שנוא". pre: the Hebrew of the prefix letters, which may stand apart there. bare: the
   words of the translation, also without their own prefix letters */
const heBare = w => { const out = [w]; for (let k = 0; k < 3 && w.length > 3 && /^[ושהלבכ]/.test(w); k++) out.push(w = w.slice(1)); return out; };
function heExact(t, bag, pre) {
  const ws = String(t).split(/[^א-ת"'״׳]+/).map(trNorm).filter(Boolean), full = ws.filter(w => !HE_THIN.has(w));
  if (!full.length) return ws.length > 0 && ws.every(w => bag.words.has(w));
  return full.every(w => bag.bare.has(w)) || !!pre && t.startsWith(pre) && heExact(t.slice(pre.length), bag);
}
/* ---------- the translation of one word out of the translation of a whole phrase ---------- */
/* the words of a Hebrew text; stop[k]: a comma or another mark stands after word k */
function heWords(s) {
  const out = []; out.stop = [];
  for (const m of String(s).matchAll(/([א-ת"'״׳]*[א-ת][א-ת"'״׳]*)([^א-ת]*)/g)) { out.push(m[1].replace(/^["'״׳]+|["״׳]+$/g, '')); out.stop.push(/[,;:.?!]/.test(m[2])); }
  return out;
}
const heSame = (a, b) => { if (trNorm(a) === trNorm(b)) return true; const B = heStems(b); for (const x of heStems(a)) if (x.length > 1 && B.has(x)) return true; return false; };
/* where the translations of the units of a phrase stand in its Hebrew words H, in order: for each unit [from, to] or null.
   cands[i]: the translations unit i may have, the likelier first */
function trPlace(cands, H) {
  const n = cands.length, W = H.length + 1, memo = new Map();
  const at = cands.map(cs => {
    for (const c of cs) {
      const ws = heWords(c), full = ws.filter(w => !HE_THIN.has(trNorm(w)));
      for (const u of full.length && full.length < ws.length ? [ws, full] : [ws]) { const l = []; if (u.length) for (let s = 0; s + u.length <= H.length; s++) if (u.every((w, k) => heSame(w, H[s + k]))) l.push([s, s + u.length]); if (l.length) return l; }
    }
    return [];
  });
  const go = (i, j) => {
    if (i === n) return [0, null]; const k = i * W + j; if (memo.has(k)) return memo.get(k);
    let b = [go(i + 1, j)[0], null];
    for (const x of at[i]) if (x[0] >= j) { const v = x[1] - x[0] + go(i + 1, x[1])[0]; if (v > b[0] || v === b[0] && !b[1]) b = [v, x]; }
    memo.set(k, b); return b;
  };
  const out = []; for (let i = 0, j = 0; i < n; i++) { const x = go(i, j)[1]; out.push(x); if (x) j = x[1]; } return out;
}
/* the Hebrew that is left for unit i between the units around it that have found theirs: { ws, near: these stand right beside it, so all of
   it belongs to the unit (up to three words, and only up to a comma, since the commentary explains after it: [להביאם, לטלטלם]); otherwise only
   a word of the same root is its own, only: the unit is the whole phrase, so there is nothing to guess }, or null */
function trLeft(place, i, H) {
  let a = i - 1, z = i + 1; while (a >= 0 && !place[a]) a--; while (z < place.length && !place[z]) z++;
  const from = a < 0 ? 0 : place[a][1], to = z < place.length ? place[z][0] : H.length, beside = a === i - 1 && z === i + 1; let e = from + 1;
  while (e < to && !(H.stop && H.stop[e - 1])) e++;
  const near = beside && e - from <= 3, ws = H.slice(from, near ? e : to);
  return ws.length ? { ws, near, only: near && place.length === 1 } : null;
}
/* whether an Aramaic word and one Hebrew word are of one root (עיגלי, העגלים), so the leftover is no accident: the same letters
   without those that join and end a word, with the letters that change between the two languages (דהבא, זהב). letters: how many of the
   root must be there, 3 where a meaning is known already ("כיון" is not "מוכנה") */
const KIN = { 'ד': 'ז', 'ת': 'ש', 'ט': 'צ', 'ס': 'ש' };
function trKin(n, w, letters = 0) {
  const bone = x => x.replace(/[אהוי]/g, '').replace(/[דתטס]/g, c => KIN[c]), A = new Set(), put = (x, min) => { const b = bone(x); if (b.length >= Math.max(min, letters)) A.add(b); if (/[תנ]$/.test(x) && b.length > 3) A.add(b.slice(0, -1)); };
  /* two letters are enough only when nothing doubtful was taken off */
  let x = n, min = 2; for (let k = 0; k < 4; k++) { put(x, min); if (x.length > 3 && /^[ודלבכמשהאקתנ]/.test(x)) { if (/^[אקתנ]/.test(x)) min = 3; x = x.slice(1); } else break; }
  let y = trNorm(w); if (y.length < 3) return false;
  for (let k = 0; k < 4; k++) {
    for (const [e, least] of [[y, 2], [y.replace(/(ימ|ות)$/, ''), 2], [y.replace(/(נו|תי|תמ|ת|מ|נ|כ)$/, ''), 3]]) { const b = bone(e); if (b.length >= least && A.has(b)) return true; }
    if (y.length > 3 && /^[והשלבכמנתי]/.test(y)) y = y.slice(1); else break;
  }
  return false;
}
/* the translation of the word n from what is left for it (trLeft): { he, d: in doubt } or null. A word of the same root settles it, with the
   small words that go with it ("את העגלים", "ליווה אותו"), and what else stands there goes ("באמת נענשה" for איענשה). Without one it is a guess.
   A negation is left out: the commentary answers a question with it ("צריכיתו" [אין אתם צריכים לכך]). "דמשכן" when only "משכן" is left: "של משכן" */
const heSet = s => new Set(s.split(' ').map(trNorm)), HE_NOT = /^[ושהכ]{0,2}(לא|אין|אינ|אינו|אינה|אינכ|אינמ|אל)$/;
const HE_BEFORE = heSet('את של היה היתה היו יהיה תהיה יהיו הוא היא הם הן אני אנו אתה אתם שהוא שהיא שהם שהן שאני שאתה כמו על'), HE_AFTER = heSet('אותו אותה אותם אותן אותך אותי לו לה לי לך לנו להם להן בו בה בהם הוא היא הם הן אני אנו אתה אתם שלו שלה שלהם שלהן שלי שלך שלנו ממנו ממנה'), HE_TAIL = heSet('את של מן על אל עם כי');
function trRest(n, left) {
  /* אין: "yes" in Aramaic, "no" in Hebrew */
  if (n === 'אינ') return trNorm(left.ws[0]) === 'כנ' ? { he: left.ws[0], d: false } : null;
  /* what is left for a negation or for a single letter ("לא אפשר" [אי אפשר]) is not its translation */
  if (n.length < 2 || /^[ודשכ]?(לא|אל)$/.test(n)) return null;
  const ws = left.ws.filter(w => !HE_NOT.test(trNorm(w))), said = left.only && ws.length === left.ws.length; if (said) return { he: ws.join(' '), d: false };
  const kin = ws.map(w => !HE_BEFORE.has(trNorm(w)) && !HE_AFTER.has(trNorm(w)) && trKin(n, w));
  if (kin.includes(true)) {
    let a = kin.indexOf(true), z = a; while (kin[z + 1]) z++;
    for (let k = 0; k < 2 && a > 0 && HE_BEFORE.has(trNorm(ws[a - 1])); k++) { a--; if (/^(את|של)$/.test(ws[a])) break; }
    if (z < ws.length - 1 && HE_AFTER.has(trNorm(ws[z + 1]))) z++;
    const he = ws.slice(a, z + 1).join(' '); return { he: n[0] === 'ד' && trNorm(he) === n.slice(1) ? 'של ' + he : he, d: false };
  }
  if (!left.near) return null;
  while (ws.length && HE_TAIL.has(trNorm(ws[ws.length - 1]))) ws.pop();
  return ws.length && !ws.every(w => HE_BEFORE.has(trNorm(w)) || HE_AFTER.has(trNorm(w)) || HE_THIN.has(trNorm(w))) ? { he: ws.join(' '), d: true } : null;
}

/* the words of a translation as the commentary writes them there, in their tense and with or without the article: "העם" there is "עם", "שנותן" is
   "שנתן". ws: the words of the commentary that it was found in. The prefix letters are those of the Aramaic word, except for the article */
function heAs(now, ws, n = '') {
  const V = /[וי]/g, cores = w => { const out = [['', w]]; for (let k = 0, y = w; k < 2 && y.length > 3 && /^[השלבכמ]/.test(y); k++) out.push([w.slice(0, k + 1), y = y.slice(1)]); return out; };
  const as = (w, there) => {
    if (HE_AFTER.has(trNorm(w)) || trNorm(w) === trNorm(there)) return w;
    /* "his" is in the Aramaic word, though the commentary says it otherwise ("מסכתיה" [המסכת שלמד]) */
    if (/יה$/.test(n) && /[^ו]ו$/.test(w) && !/ו$/.test(there)) return w;
    const and = /^ו.../.test(w) && !(there.length > w.length && trNorm(there).endsWith(trNorm(w))) ? 'ו' : '', a = w.slice(and.length), b = /^ו.../.test(there) && !/^ו/.test(a) ? there.slice(1) : there; let best = null;
    for (const [p, x] of cores(a)) for (const [q, y] of cores(b)) {
      const same = trNorm(x) === trNorm(y); if (!same && !(x.length > 2 && y.length > 2 && Math.abs(x.length - y.length) < 2 && trNorm(x).replace(V, '') === trNorm(y).replace(V, '') && trNorm(x).replace(V, '').length > 1)) continue;
      /* the infinitive before its own verb stays one ("מידכר דכיר" [זוכר]: לזכור, and not "לזוכר") */
      if (!same && p.endsWith('ל') && !q.includes('ל')) continue;
      /* a letter that only one of them has is a form of the verb ("הגיע", "מגיע"), but for the article of a name */
      const odd = p.endsWith('מ') !== q.endsWith('מ') || p.endsWith('ה') !== q.endsWith('ה') && !(same && !/ש/.test(p + q)); if (odd) continue;
      if (!best || p.length + q.length < best[0].length + best[1].length) best = [p, q, y];
    }
    if (!best) return w; const pre = best[0].replace(/ה$/, ''); return and + pre + (best[1].endsWith('ה') && !/[לבכ]$/.test(pre) ? 'ה' : '') + best[2];
  };
  const all = heWords(now), full = all.filter(w => !HE_THIN.has(trNorm(w))), from = ws.length === all.length ? all : ws.length === full.length ? full : null; if (!from) return now;
  let i = 0; return now.replace(/[א-ת"'״׳]*[א-ת][א-ת"'״׳]*/g, w => from === all || !HE_THIN.has(trNorm(w)) ? as(w, ws[i++] || w) : w);
}
/* small words of Aramaic, which a leftover does not tell */
const THIN = new Set('האי הא ההוא ההיא הני הנהו הנך הך הוה הוו הות הוי דמי דמו דמיא קא דקא וקא להו לה ליה ביה בה בהו בי דבי דהא והא מאי ומאי אי ואי נמי כי דכי וכי השתא מידי היכי מאן ומאן איהו איהי אינהו אנא אנן ואנן ואנא אלא ולא דלא איכא דאיכא איתא ליתא אית לית הכי והכי הכא התם דהתם והתם מיניה מינה מינייהו כיון דכיון נפשיה לנפשיה ניהליה ניהלה בהאי בהא בהני טפי ותו תו עד גבי לגבי מי ומי'.split(' ').map(trNorm));
/* the units of trWords settled by the commentary on that very place (parts of biurCut): a unit whose translation is not in the
   commentary's, while another meaning of it is, takes that meaning; one that is there is no longer in doubt. senses(u): the
   meanings the dictionary gives the unit. read(tokens): the units of other words with all their translations ([{ len, he: [..] }], none for
   a word that is not known); with it a word that nothing translates takes what the commentary has left for it when the words beside
   it have found theirs (rest: true), and when that cannot be told, all: the translation of the whole phrase, and the word is not known;
   kept: the commentary leaves the word as it is.
   Returns new units, k by k; settled: the commentary decided */
const HE_GOD = ["ה'", 'הקדוש ברוך הוא', 'השם'];
function trSettle(us, tokens, parts, senses, read) {
  const ps = biurPieces(parts), G = ps.flatMap((p, x) => p.k.map((k, w) => ({ k, x, w }))), to = trAlign(tokens.map(t => trKey(t.n)), G, (q, g) => trSame(q, g.k)).map(j => j < 0 ? null : G[j]);
  const bags = ps.map(p => { const ws = p.he.split(/[^א-ת"'״׳]+/).map(trNorm).filter(Boolean); return { n: ws.length, words: new Set(ws), stems: new Set(ws.flatMap(w => [...heStems(w)])), bare: new Set(ws.flatMap(heBare)) }; });
  /* some words in a row that are not told, and as many words of the translation: one for each, in their order ("ועינא דמיא" [ומעין מים]) */
  const pair = (pl, vs, i, H) => {
    if (pl[i]) return null; let a = i, z = i; while (a > 0 && !pl[a - 1]) a--; while (z + 1 < pl.length && !pl[z + 1]) z++; if (z === a || vs.slice(a, z + 1).some(v => v.len > 1)) return null;
    const from = a ? pl[a - 1][1] : 0, ws = H.slice(from, z + 1 < pl.length ? pl[z + 1][0] : H.length); return ws.length === z - a + 1 ? { ws: [ws[i - a]], near: true, alone: true, pair: true } : null;
  };
  /* the piece x word by word, each with what is left for it */
  const told = new Map(), tell = x => {
    if (told.has(x)) return told.get(x);
    const H = heWords(ps[x].he), vs = read(ps[x].tk), pl = H.length > 40 ? vs.map(() => null) : trPlace(vs.map((v, i) => { const t = ps[x].tk[vs.slice(0, i).reduce((s, y) => s + y.len, 0)]; return v.he.length ? (/רחמנא$/.test(t.n) ? HE_GOD : []).concat(v.he, v.len > 1 ? [] : H.filter(h => trKin(t.n, h))) : [t.t].concat(HEAD_TOO[t.n] || []); }), H), out = [];
    vs.forEach((v, i) => { const own = pl.map((y, j) => j === i ? null : y), left = trLeft(own, i, H), alone = own.filter(y => !y).length === 1, run = left && !left.near && pair(pl, vs, i, H); for (let k = 0; k < v.len; k++) out.push({ left: v.he.length || pl[i] ? null : left, miss: run || left && Object.assign({ alone }, left), on: k ? null : pl[i] && H.slice(...pl[i]), told: v.he.length > 0 && !!pl[i], len: v.len }); }); told.set(x, out); return out;
  };
  /* a word whose meaning is not there, though the commentary tells it: all the others have found theirs, and one word is left for it. It is the
     translation when the root is the same ("דכתיבי"), and otherwise most likely ("בפוריא" [בפורים], "קלא" [אבן]) */
  const missed = (u, x, w, now) => {
    const m = read && u.len === 1 && x >= 0 && tell(x)[w], n = tokens[u.k].n; if (!m || m.len !== 1 || !m.miss) return null;
    const r = trRest(n, m.miss), kin = r && !r.d && m.miss.ws.some(h => trKin(n, h, now ? 3 : 0)); if (!r) return null;
    if (!kin && m.miss.pair && now && !u.d) return null;
    /* a guess out of a place that has another form of the word ("איניש" for "אינשי") does not take the place of what is known */
    const like = y => trKey(y).replace(/^(..+)[אה]$/, '$1'); if (!kin && now && !u.d && ![n, 'ד' + n, 'ו' + n].some(y => like(y) === like(ps[x].tk[w].n))) return null;
    let he = n[0] === 'ו' ? r.he : r.he.replace(/^ו(?!דאי|ילון|תיק)(?=[א-ת]{3})/, ''); if (!kin && now && heBare(trNorm(he)).includes(trNorm(now))) return Object.assign({}, u, { d: false, settled: true });
    if (!kin) while (/ /.test(he) && HE_BEFORE.has(trNorm(he.split(' ')[0])) && !(n[0] === 'ד' && /^של /.test(he))) he = he.slice(he.indexOf(' ') + 1); if (!kin && (!(m.miss.alone || m.miss.near) || THIN.has(n) || heWords(he).filter(h => !HE_BEFORE.has(trNorm(h)) && !HE_AFTER.has(trNorm(h))).length !== 1)) return null;
    return Object.assign({}, u, { he, o: now ? [now].concat(u.o) : [], d: !kin, settled: true, rest: !kin });
  };
  const tooIn = (n, bag) => n !== 'לא' && HEAD_TOO[n] && !bag.words.has(n) ? HEAD_TOO[n].find(h => bag.words.has(trNorm(h))) : '';
  const one = u => {
    if (u.own) return u;
    const g0 = to[u.k], p0 = g0 && ps[g0.x]; if (!u.plain && p0 && !p0.he) { const ks = p0.tk.map(t => t.n); if (inVerse(p0.v, ks, g0.w) || inHebrew(ks, g0.w)) return asHebrew(u); }
    if (u.plain) {
      const p = to[u.k], n = tokens[u.k].n; if (!p || !bags[p.x].n || u.len > 1 || heIn(u.t, bags[p.x]) || n[0] === 'ד' && heIn(n.slice(1), bags[p.x])) return u;
      const h = tooIn(n, bags[p.x]); if (h) return Object.assign({}, u, { plain: false, he: h, d: false, settled: true });
      const r = missed(u, p.x, p.w, ''); return r ? Object.assign(r, { plain: false }) : u;
    }
    const at = to.slice(u.k, u.k + u.len), x = at.length && at[0] && at.every(g => g && g.x === at[0].x) ? at[0].x : -1, bag = x < 0 ? null : bags[x], ms = senses(u), now = u.he || ms[0] || '';
    const n = tokens[u.k].n;
    if (read && bag && !now && (bag.n ? heIn(u.t, bag) || n[0] === 'ד' && n.length > 2 && heIn(n.slice(1), bag) : !u.d)) return Object.assign({}, u, { d: false, kept: true });
    if (!bag || !bag.n) return u;
    /* a doubtful translation that was itself learned from such a leftover is read again out of this place, and proves nothing */
    if (!now || u.form && u.d) {
      if (!read || u.len > 1) return u;
      const spot = tell(x)[at[0].w], left = spot.left, r = left && trRest(n, left);
      /* the text spells it otherwise ("ליליא" for "לילא"), and there it is known */
      if (spot.told && spot.len === 1) return Object.assign({}, u, { he: spot.on.join(' '), d: false, settled: true });
      /* a common Hebrew word is told otherwise in the translation only when that is clear, or when it is one that Aramaic has too ("גמור" [ולמד]) */
      if (u.heb && !(r && !r.d)) { const h = tooIn(n, bag); return Object.assign({}, u, h ? { he: h, d: false, settled: true } : { kept: true }); }
      return r ? Object.assign({}, u, r, { settled: true, rest: true }) : now ? u : Object.assign({}, u, { d: true, all: ps[x].he.replace(/\s+/g, ' ').trim() });
    }
    /* the pronoun of קא is the one that stands there ("דקא כרבי": שהם חורשים) */
    if (/^[וד]?קא$/.test(n) && !heExact(now, bag, u.pre)) { const pre = n.length > 2 ? now[0] : '', he = ['הוא', 'היא', 'הם', 'הן', 'אני', 'אתה', 'אנו', 'אתם'].find(h => bag.words.has(trNorm(pre + h))); if (he) return Object.assign({}, u, { he: pre + he, d: false, settled: true }); }
    /* רחמנא is the Torah, and the commentary may say that it is He Himself ("בריך רחמנא" [ברוך ה']) */
    if (/רחמנא$/.test(n) && !['התורה', 'הכתוב'].some(w => bag.words.has(w) || bag.words.has('ש' + w))) { const h = [["ה'", "ה'"], ['ברוכ', 'הקדוש ברוך הוא'], ['השמ', 'השם']].find(h => bag.words.has(trNorm(h[0]))); if (h) return Object.assign({}, u, { he: trJoin(u.pre, h[1]), o: [now].concat(u.o), d: false, settled: true }); }
    /* "שונא" is not what "שנוא" says: when another meaning stands there letter by letter, it is the one */
    const near = heIn(now, bag), told_ = near && !heExact(now, bag, u.pre) ? ms.concat(u.o).find(t => t !== now && t.length > 2 && heExact(t, bag, u.pre)) : '';
    if (near && !told_) {
      const on = read && tell(x)[at[0].w], he = on && on.on && on.len === u.len ? heAs(now, on.on, n) : now;
      return Object.assign({}, u, { d: false, settled: true }, he === now ? null : { he });
    }
    /* and among the others too: "וקנה" there is "קנה" before it is "קונה" */
    const near_ = ms.concat(u.o).filter(t => t !== now && heIn(t, bag)), other = told_ || near_.find(t => heExact(t, bag, u.pre)) || near_[0], thin = other ? other.split(' ').filter(w => !HE_THIN.has(trNorm(w)) || bag.words.has(trNorm(w))).join(' ') : '';
    if (other) { const on = read && tell(x)[at[0].w]; return Object.assign({}, u, { he: on && on.on && on.len === u.len ? heAs(thin || other, on.on, n) : thin || other, o: [now].concat(u.o.filter(t => t !== other)), d: false, settled: true }); }
    return missed(u, x, at[0].w, now) || u;
  };
  /* typed without the ד that the word has there ("דא ביה", in the place "דדא ביה" [שזו]): its translation goes without it too */
  return us.map(u => {
    const r = one(u), g = to[u.k], n = tokens[u.k].n; if (r === u || !r.settled || !r.he || !g || ps[g.x].tk[g.w].n !== 'ד' + n) return r;
    const he = litStart(r.he, n, 'ד' + n), now = u.he || senses(u)[0] || ''; return he === r.he ? r : Object.assign({}, r, { he, d: r.d && he !== now });
  });
}
/* the running line begins as the words that were typed do: without the "ש", the "של" or the "ו" of a letter that only the place has ("שמעתא", there
   "דשמעתא" [שההלכה]) */
function litStart(t, typed, there) {
  if (there === 'ו' + typed) return /^ו[א-ת]{2}/.test(t) ? t.slice(1) : t;
  if (there !== 'ד' + typed || trNorm((/^[א-ת]+/.exec(t) || [''])[0]) === typed) return t;
  if (/^של /.test(t)) return t.slice(3);
  return /^ש[א-ת]{2}/.test(t) && !HE_OWN.ש.split(' ').includes(/^[א-ת]+/.exec(t)[0]) ? t.slice(1) : t;
}
/* a question that asks where a saying comes from, or why, has its mark after the saying itself ("מנא הא מילתא דאמרי אינשי: בתר עניא אזלא עניותא?").
   Without that question the saying is no question, and the mark goes. One that asks whether it is so ("וכי", "מי", "שמא") keeps it.
   pre: the commentary before the passage */
const ASK_WHY = new Set('מנא מנין מניין מנלן מהיכן מדוע אמאי ואמאי למה ולמה שנא שונה טעמא טעם'.split(' ').map(trNorm)), ASK_IF = new Set('מי ומי האם והאם וכי אטו שמא דלמא דילמא'.split(' ').map(trNorm)),
  ASK_HOW = new Set('איך כיצד היכי היכן היכא מהו מה מאי איזה איזו כמה מתי'.split(' ').map(trNorm));
function litAsk(t, pre, whole) {
  const words = s => s.split(/[^א-ת"'״׳]+/).map(trNorm).map(w => w.length > 3 && /^[ושבלכ]/.test(w) && !ASK_WHY.has(w) ? w.slice(1) : w), asks = s => words(s).filter(w => ASK_WHY.has(w) || ASK_IF.has(w));
  if (!/\?$/.test(t) || asks(whole).length || words(whole).some(w => ASK_HOW.has(w))) return t;
  const l = asks(pre.slice(Math.max(pre.lastIndexOf('.'), pre.lastIndexOf('?'), pre.lastIndexOf('!')) + 1)); return l.length && ASK_WHY.has(l[l.length - 1]) ? t.slice(0, -1) : t;
}

/* one translation may take in words beside those looked up ("נפקא מינה לגירסא דינקותא" [יוצא מכאן, הבדל, לגבי גרסת הילדות]). The part of it that
   tells the words at the letters on = [from, to] of g, or null when it cannot be told apart: the words at the seam must have found their translation,
   on both of its sides, and no word that is left over may belong to the other side */
function biurTrim(g, he, on) {
  if (!KNOW || !on || on[0] >= on[1] || /[(]/.test(he)) return null; const at = biurAt(g, he);
  const toks = []; for (const m of g.matchAll(/[א-ת][א-ת"'״׳]*/g)) if (m.index >= at) for (const x of trTokens(m[0])) toks.push(Object.assign(x, { at: m.index, end: m.index + m[0].length }));
  const H = heWords(he); if (!toks.length || !H.length || H.length > 40) return null;
  const pos = [...he.matchAll(/([א-ת"'״׳]*[א-ת][א-ת"'״׳]*)([^א-ת]*)/g)].map(m => [m.index, m.index + m[1].length]);
  let k = 0; const us = KNOW(toks).map(u => { const a = toks[k], z = toks[k += u.len, k - 1]; return Object.assign({ x: a, a: a.at, z: z.end }, u); });
  const kin = u => u.len > 1 ? [] : H.filter(h => trKin(u.x.n, h)), pl = trPlace(us.map(u => u.he.length ? u.he.concat(kin(u)) : [u.t].concat(kin(u), HEAD_TOO[u.x.n] || [])), H);
  let i = us.findIndex(u => u.z > on[0]), j = us.length - 1; while (j >= 0 && us[j].a >= on[1]) j--; if (i < 0 || j < i || us[i].a < on[0] || us[j].z > on[1]) return null;
  const own = (l, side) => l.some((w, q) => !HE_THIN.has(trNorm(w)) && side.some(u => u.he.concat(u.t).some(h => heWords(h).some(x => !HE_THIN.has(trNorm(x)) && heSame(x, w))) || trKin(u.x.n, w)));
  let from = 0, to = H.length;
  if (i > 0) {
    /* what stands before a comma still explains the words before; one word that is not told may stand at the seam, after such a comma */
    if (!pl[i - 1]) return null; from = pl[i - 1][1]; const f = pl[i] ? i : H.stop[from - 1] && pl[i + 1] && i < j ? i + 1 : -1; if (f < 0) return null;
    for (let q = pl[f][0] - 1; f === i && q >= from; q--) if (H.stop[q]) { if (q - from > 2) return null; from = q + 1; }
    const gap = H.slice(from, pl[f][0]);
    if (gap.length > 2 || f === i && gap.length && !HE_LEAD.has(trNorm(gap[gap.length - 1])) || own(H.slice(0, from), us.slice(i, j + 1)) && !own(H.slice(0, from), us.slice(0, i))) return null;
  }
  if (j < us.length - 1) {
    /* what follows is not told, but it begins with "and" in both ("ובדחי רבנן" [והיו מתבדחים החכמים]) */
    const and = pl[j] && !pl[j + 1] && us[j + 1].x.n[0] === 'ו' && /^ו../.test(H[pl[j][1]] || '');
    if (!pl[j] || !pl[j + 1] && !and) return null; to = and ? pl[j][1] : pl[j + 1][0]; while (to > pl[j][1] && HE_LEAD.has(trNorm(H[to - 1])) && !H.stop[to - 1]) to--;
    if (to - pl[j][1] > 2) return null;
  }
  if (from >= to || !from && to === H.length) return null;
  return he.slice(from ? pos[from][0] : 0, to < H.length ? pos[to - 1][1] : undefined).replace(/^[\s,;:.]+/, '');
}
/* words that lead into the word after them */
const HE_LEAD = heSet('כך הרי את של על אל כי אם לגבי בענין לענין מן עם כמו אצל שהוא שהיא שהם הוא היא הם הן לא אין זה זו היה היתה היו');
const LIT_OWN = /^[ושהבלכמ]{0,2}(?:עצמו|שלו|ממנו|אותו|אביו|בנו|אחיו|רבו|ידו|אצלו|לפניו|עליו|אליו|אחריו|מצאנו|זוגו|אמרו)$/;
/* the literal translation out of the commentary itself: the words of the Gemara, with those that have a translation in brackets
   replaced by it, and without the explanation: [{ t, he: true for a translation }] */
/* the short words with which the commentary joins the words of the Gemara are part of the sentence ("רגיל היה בפיו של אביי", "מה יש בו") */
const LIT_JOIN = /^(?:(?:של|את|כי|אם|או|הוא|היא|היה|היו|היתה|הם|הן|שהוא|שהיא|שהם|שהן|שהיה|שהיו|שהיתה|על|אל|יש|שיש|של מסכת|שנולד|(?:שעת )?מזל)(?: [השב])?|[ושהבלכמ]|כש|שה)$/;
/* a letter that the Gemara has before a word and the commentary says in its own words before it ("דכמה": "ובכל זאת שכל {כמה}"; "לאדא": "רב יהודה אל {אדא}"; "דתערובת":
   "שהאיסור ב{תערובת}"): what of those words says it, { t, glue: it is written together with the next word }, or null. rest: the words of the commentary, p: the
   part of the Gemara after them (lost, biurCut), next: the part after it, he: the translation that stands before the words */
const LEAD_AND = heSet('ואולם וכן ואילו ואף וגם ואם ועוד וכי ואפילו והרי ואין ולא ואז ואל ואת ועל ועם והוא והיא והם');
const LEAD_ON = { ל: /^(?:אל|את|עד|על|לגבי|ל[א-ת]{2,})$/, ב: /^(?:עם|לגבי|ב[א-ת]{2,})$/, כ: /^(?:ו?כפי|ו?כמו|ו?כ[א-ת]{3,})$/, מ: /^(?:מן|מאת|מ[א-ת]{3,})$/, א: /^(?:על|אל|לגבי|ב[א-ת]{2,}|ל[א-ת]{2,})$/, ש: /^ש[א-ת]+$/ };
function litLead(rest, p, next, he) {
  const L = p.lost, c = L.replace(/^ו(?=.)/, '')[0], t = rest.replace(/^.*[.,:;?!"()]/s, ''), glued = (/(?:^|\s)([ושהבלכמ]{1,3}|[ושבלכ]{0,2}מ(?=\s+$))\s*$/.exec(/\s$/.test(t) && !/מ\s+$/.test(t) ? '' : t) || ['', ''])[1], ws = t.trim().split(/\s+/).filter(Boolean); if (glued) ws.pop();
  const told = !!(next && !next.g && BR_AFTER.test(next.t) && biurAt(p.t, BR_AFTER.exec(next.t)[2]) <= p.t.search(/[א-ת]/)), was = heWords(he).pop() || '';
  const from = (re, n) => { for (let k = ws.length - 1; k >= 0 && k >= ws.length - n; k--) if (re.test(ws[k])) return k; return -1; }, say = k => ({ t: ws.slice(k).join(' ') + (glued ? ' ' + glued : ''), glue: !!glued });
  if (L === 'ו') { if (glued) return { t: glued, glue: true }; const w = ws[ws.length - 1]; return w && LEAD_AND.has(trNorm(w)) ? { t: w } : ws.length && !told ? { t: 'ו', glue: true } : null; }
  if (c === 'ד') {
    if (/ש/.test(glued)) return { t: glued, glue: true };
    const k = from(/^(?:ש[א-ת]+|[בלמכ]?של)$/, 4), y = k < 0 ? from(/^[בלמכ]?(?:שיטת|דברי|דעת|שיטתו|דבריו)$/, 1) : k; if (y < 0) return null;
    return say(y && k < 0 && /^על$/.test(ws[y - 1]) ? y - 1 : y);
  }
  if (glued && glued.includes(c)) return { t: glued, glue: true };
  const k = LEAD_ON[c] ? from(LEAD_ON[c], glued ? 3 : 1) : -1; if (k >= 0 && !(was && heSame(was, ws[k]))) return say(k);
  return !told && ws.length && /^[בכלה]$/.test(L) && !/^(?:אל|את|של|על|עם|לפני|אחרי|בין|לגבי|אצל|מן)$/.test(ws[ws.length - 1]) ? { t: L, glue: true } : null;
}
function litParts(parts, pre = '') {
  const said = heWords((/\[([^\]]*)\][^\]]*$/.exec(pre) || ['', ''])[1]);
  const out = []; let last = null, v, on, gem = '', first = true; out.cut = { before: false, after: false };
  const push = (t, he) => { t = t.replace(he ? /~/g : /[~[\]]/g, '').replace(/\s+/g, ' ').trim(); if (t) out.push(!he && v ? { t, he, v } : { t, he }); };
  for (const [k, p] of parts.entries()) {
    if (p.g) {
      if (last !== null) push(last, false); last = gem = p.t; v = p.v; on = p.on; const b = parts[k + 1], y = parts[k - 1];
      /* the article that the commentary writes before the first word is its own ("ה{תנא} של משנתנו"), when no translation follows it */
      if (k === 1 && KNOW && /(?:^|[\s"'(])ה$/.test(y.t) && !(b && !b.g && BR_AFTER.test(b.t)) && (KNOW(trTokens(p.t))[0] || { he: [] }).he.length) out.push({ t: 'ה', he: true, join: true });
      continue;
    }
    let rest = p.t;
    const m = last !== null && /^[\s.,:;?!"'״׳()\-]*\[([^\]]*)\]?([.,:;?!]*)/.exec(p.t);
    if (m) {
      /* only the part of the translation that tells the words that were asked for */
      const part = on && biurTrim(last, m[1], on); let all = part || m[1];
      /* it begins with what the words before the passage were told already ("נפקו" [יצאו] מהמערה... "חזו אינשי" [יצאו, ראו אנשים]) */
      if (first && !part && said.length && said.length < 3 && KNOW) { const H = heWords(all), u = KNOW(trTokens(last))[0]; if (H.length > said.length && said.every((w, j) => w === H[j]) && H.stop[said.length - 1] && u && u.he.some(h => heSame(heWords(h)[0] || '', H[said.length]))) all = all.slice(all.indexOf(H[said.length], all.indexOf(H[said.length - 1]) + H[said.length - 1].length)); }
      first = false;
      if (part) { if (/[א-ת]/.test(last.slice(0, on[0]))) out.cut.before = true; if (/[א-ת]/.test(last.slice(on[1]))) out.cut.after = true; }
      if (!part || on[0] < biurAt(last, m[1])) push(biurKeep(last, m[1]), false);
      const join = out[out.length - 1]; if (join && join.join && heTwice(join.t, all)) { if (/ .$/.test(join.t)) join.glue = false; join.t = join.t.slice(0, -1).trim(); if (!join.t) out.pop(); }
      push(all.replace(/\([^)]*\)/g, ' ') + (m[2] || (/[.,:;?!]+$/.exec(last.trim()) || [''])[0]), true); last = null; rest = p.t.slice(m[0].length);
    }
    if (last !== null && rest.trim()) {
      /* the mark that ends the words of the Gemara may stand after them, in the plain text */
      const e = /^\s*([.,:;?!]+)/.exec(rest); push(last + (e && !/[.,:;?!]$/.test(last.trim()) ? e[1] : ''), false); last = null;
    }
    const lead = last === null && k + 1 < parts.length && !(k && LIT_JOIN.test(rest.trim())) && parts[k + 1].lost ? litLead(rest, parts[k + 1], parts[k + 2], m ? m[1] : '') : null;
    if (lead) out.push(Object.assign({ he: true, join: true }, lead));
    else if (last === null && k && k + 1 < parts.length && (LIT_JOIN.test(rest.trim()) || m && !m[2] && /^ש?(?:זה|זו|זהו|אלו)$/.test(rest.trim()))) {
      /* "{שחטיה} [שחטו] את {ר' זירא}": the pronoun goes, since the name comes after it */
      const w = out[out.length - 1]; if (w && w.he && !w.join && /^את( ה)?$/.test(rest.trim()) && /[^ו]יה$/.test(trNorm(gem.trim().split(/\s+/).pop()))) w.t = w.t.replace(/([א-ת]{3,})$/, x => LIT_OWN.test(x) ? x : /^ו?ש?ראהו$/.test(x) ? x.slice(0, -2) : x.replace(/([^וה])ו$/, '$1'));
      out.push({ t: rest.trim(), he: true, join: true });
    }
  }
  if (last !== null) push(last, false);
  return out;
}

export { wordFind, wordOn, wordShard, wordStarts, trSage, heAs, heSame, litStart, litAsk, biurTrim, inHebrew, trNot, inVerse, trMaybeVerse, trVerse, verseMark, versesIn, trJoin, biurAt, biurCut, biurFlow, biurLead, biurParts, biurPieces, ctxAround, ctxAt, ctxFold, ctxRead, gemIndex, gemSpans, glossRead, heWords, litParts, shasAlign, shasAt, shasExact, shasFind, shasHash, shasNear, shasPlace, shasPlan, shasSearch, shasStarts, trIndex, trKey, trEnding, trKnow, trLike, trNorm, trOdd, trKin, trLeft, trPlace, trPlain, trRest, trSame, trSenses, trSettle, trShort, trSpell, trTerms, trTokens, trWords, verbPick, verbRead, verbStrip };
