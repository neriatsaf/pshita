/* פשיטא: the encyclopedia (2.1.0): overviews of the concepts and the people of the tractate, opened from the search
   of the dictionary. Loaded on demand, like translate.js. The entries are written in tools/enc/ and built by tools/make-enc.js:
   ENC [id, name, kind, other names, summary, file, concepts of concepts.js, names for the search only]; ENCB[file][id] { s: sections [heading, [kind, pieces]], rel, n } */
import { norm, searchEntries, stripPrefix } from './rules.js';
import { $, dafName, esc, loadScript } from './state.js';
import { goBack } from './main.js';

const SAGE = /^(תנא|אמורא|חכם)$/;
/* names that alone say too little inside a sentence: רב is also "many" and "teacher", רבה is "great" */
const LONE = /^(רב|רבי|רבה|הלל)$/;
let NAMES = null, L = null, BY = null, CON = null;
async function encReady() {
  if (L) return; await Promise.all([loadScript('enc/ix.js', 'high'), loadScript('enc/on.js', 'high').catch(() => { /* the names on the pages: the entries work without them */ })]);
  L = window.ENC.map(x => ({ id: x[0], w: x[1], kind: x[2], alt: x[3], sum: x[4], f: x[5], k: [x[1], ...x[3], ...x[7]].map(norm), ks: norm(x[4]), sage: SAGE.test(x[2]) }));
  NAMES = new Map(); L.forEach(e => e.k.forEach(n => { if (n.includes(' ') || (n === norm(e.w) && !LONE.test(n))) NAMES.set(n, e); }));
  BY = new Map(L.map(e => [e.id, e])); CON = new Map(window.ENC.flatMap(x => x[6].map(c => [c, BY.get(x[0])])));
}
const encFind = q => searchEntries(L, q), encOf = concept => CON.get(concept);
function rowHtml(e) { return '<button class="encrow" data-enc="' + e.id + '"><span class="ek">' + esc(e.kind) + '</span><b>' + esc(e.w) + '</b><span class="es">' + esc(e.sum) + '</span></button>'; }
/* the entries of a list: the Sages, or the concepts and the days */
const encList = sages => L.filter(e => e.sage === !!sages), encBy = id => BY.get(id);
/* what stands on these amudim (enc/on.js): the Sages by how often they are named, then the concepts */
function encOn(amudim) {
  const P = window.ENCON ? window.ENCON.p : {}, n = e => (P[e.id] || '').split(' ').reduce((s, x) => { const [p, c] = x.split(':'); return s + (amudim.includes(+p) && x ? +c : 0); }, 0);
  return L.map(e => [e, n(e)]).filter(x => x[1]).sort((a, b) => b[0].sage - a[0].sage || b[1] - a[1]).map(x => x[0]);
}
/* the names and the concepts inside a sentence, the longest first; a name that goes on (רב נחמן בר גוריא) is another Sage */
function encIn(text) {
  const ws = norm(text).split(' '), out = new Set();
  for (let i = 0; i < ws.length;) {
    let k = Math.min(5, ws.length - i), e = null;
    for (; k; k--) { const w = ws[i], rest = ws.slice(i + 1, i + k).map(x => ' ' + x).join(''); for (const h of [w, stripPrefix(w)].concat(k > 1 ? [w.slice(1), w.slice(2)] : [])) if (h && (e = NAMES.get(h + rest))) break; if (e) break; }
    if (e && !(e.sage && /^(בר|בן|בריה|ברבי)$/.test(ws[i + k] || ''))) out.add(e);
    i += e ? k : 1;
  }
  return [...out];
}

/* one piece of a paragraph. r a place in the Talmud and R Rashi there: a tap opens the words themselves under the paragraph */
function piece(x) {
  if (typeof x === 'string') return esc(x);
  if (x[0] === 'q') return '<b class="eq">' + esc(x[1]) + '</b>';
  if (x[0] === 'e') return '<button class="elink" data-enc="' + x[1] + '">' + esc(x[2]) + '</button>';
  if (x[0] === 'x') return '<span class="esrc">(' + esc(x[1]) + ')</span>';
  return '<button class="eref" aria-expanded="false" data-ref="' + [x[0], x[2], x[3], x[4]].join(',') + '"' + (x[5] ? ' data-q="' + esc(x[5]) + '"' : '') + '>' + esc(x[1]) + '</button>';
}
function blocks(l) {
  let h = '', list = false;
  for (const [k, ps] of l) {
    if ((k === 'l') !== list) { h += list ? '</ul>' : '<ul>'; list = k === 'l'; }
    const t = ps.map(piece).join('');
    h += k === 'l' ? '<li>' + t + '</li>' : k === 'd' ? '<div class="edis"><span class="label">יש בזה מחלוקת</span><p>' + t + '</p></div>' : '<p>' + t + '</p>';
  }
  return h + (list ? '</ul>' : '');
}
async function renderEntry(box, id, bind) {
  const head = '<div class="row between"><button class="link start" id="encback">חזרה</button></div>';
  if (id[0] === '@') {
    const sages = id === '@sages', l = encList(sages), PL = { 'תנא': 'תנאים', 'אמורא': 'אמוראים', 'חכם': 'בין התנאים לאמוראים, ומי שזהותו לא ברורה', 'מושג': 'מושגים', 'מועד': 'מועדים', 'דמות': 'דמויות' }, kinds = Object.keys(PL).filter(k => l.some(e => e.kind === k));
    box.innerHTML = head + '<h2 class="etitle">' + (sages ? 'חכמים' : 'סקירות מלאות') + '</h2>' + kinds.map(k => '<div class="dafhead">' + esc(PL[k]) + '</div><div class="enclist bykind">' + l.filter(e => e.kind === k).map(rowHtml).join('') + '</div>').join('');
    $('encback').onclick = goBack; bind(box); return;
  }
  const e = BY.get(id); if (!e) { box.innerHTML = head + '<p class="loading">הערך לא נמצא.</p>'; $('encback').onclick = goBack; return; }
  if (!window.ENCB || !window.ENCB[e.f]) await loadScript('enc/' + e.f + '.js', 'high');
  const d = window.ENCB[e.f][id], rel = d.rel.map(r => BY.get(r)).filter(Boolean);
  box.innerHTML = head + '<article class="enc"><header><span class="ek">' + esc(e.kind) + '</span><h2 class="etitle">' + esc(e.w) + '</h2>' +
    (e.alt.length ? '<p class="small muted ealt">נקרא גם: ' + esc(e.alt.join(', ')) + '</p>' : '') + '</header>' +
    '<p class="esum">' + esc(e.sum) + '</p>' + (d.n ? '<p class="small muted ecount">נזכר במסכת שבת ' + (d.n[0] === 1 ? 'פעם אחת' : d.n[0] === 2 ? 'פעמיים' : 'כ־' + d.n[0] + ' פעמים') + (d.n[1] > 2 ? ', ב־' + d.n[1] + ' עמודים' : '') + '.</p>' : '') +
    (d.s.length > 1 ? '<nav class="etoc" aria-label="תוכן הערך">' + d.s.map((s, i) => '<button class="chip" data-to="' + i + '">' + esc(s[0]) + '</button>').join('') + '</nav>' : '') +
    d.s.map((s, i) => '<section id="es' + i + '"><h3>' + esc(s[0]) + '</h3>' + blocks(s[1]) + '</section>').join('') +
    (rel.length ? '<section><h3>ערכים קשורים</h3><div class="enclist">' + rel.map(rowHtml).join('') + '</div></section>' : '') +
    '<p class="small muted enote">הסקירה נכתבה בפשיטא מתוך המקורות המצוינים בה. היא נועדה ללימוד, ולא לפסיקת הלכה.</p></article>';
  $('encback').onclick = goBack; bind(box);
  box.querySelectorAll('[data-to]').forEach(b => { b.onclick = () => $('es' + b.dataset.to).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  box.querySelectorAll('.eref').forEach(b => { b.onclick = () => openRef(b); });
}
/* the quoted words inside a text [the start, the end], by their letters alone; null when they are not there as one run */
function quoteAt(t, q) {
  const cut = x => [...x.matchAll(/[א-ת][א-ת"'״׳]*/g)].map(m => [norm(m[0]), m.index, m.index + m[0].length]), ws = cut(t), qs = cut(q).map(w => w[0]);
  for (let k = 0; qs.length && k + qs.length <= ws.length; k++) if (qs.every((w, i) => ws[k + i][0] === w)) return [ws[k][1], ws[k + qs.length - 1][2]];
  return null;
}
function biurAt(gem, biur, q) {
  const at = q && quoteAt(gem, q); if (!at) return null;
  const qs = norm(q).split(' '), part = at[0] / gem.length, all = [...biur.matchAll(/[א-ת][א-ת"'״׳]*/g)].map(m => [norm(m[0]), m.index]);
  const score = k => { let n = 0, i = k; for (const w of qs.slice(0, 5)) { const z = all.slice(i, i + 12).findIndex(x => x[0] === w); if (z >= 0) { n++; i += z + 1; } } return n * 10 - Math.abs(all[k][1] / biur.length - part); };
  let best = null; all.forEach((x, k) => { if (x[0] !== qs[0]) return; const v = score(k); if (!best || v > best[0]) best = [v, x[1]]; });
  return best && [best[1]];
}
/* a long segment begins a few words before the quoted ones; the whole of it opens on a tap */
function near(t, q, words) {
  const at = q && quoteAt(t, q); if (!at) return [esc(t), false];
  const before = t.slice(0, at[0]).trimEnd().split(' ').filter(Boolean), cut = before.length > words + 4, from = cut ? before.slice(-words).join(' ') : before.join(' ');
  return [(cut ? '... ' : '') + esc(from) + (from ? ' ' : '') + '<mark>' + esc(t.slice(at[0], at[1])) + '</mark>' + esc(t.slice(at[1])), cut];
}
/* the words of a place: the Gemara and the commentary on it, or Rashi. One is open in a paragraph at a time */
async function openRef(b) {
  const par = b.closest('p,li'), was = par.nextElementSibling && par.nextElementSibling.classList.contains('epass') ? par.nextElementSibling : par.querySelector('.epass'), on = b.getAttribute('aria-expanded') === 'true';
  if (was) was.remove(); par.querySelectorAll('.eref').forEach(x => x.setAttribute('aria-expanded', 'false')); if (on) return;
  b.setAttribute('aria-expanded', 'true');
  const [kind, t, p, s] = b.dataset.ref.split(','), quote = b.dataset.q || '', box = document.createElement('div'); box.className = 'epass'; box.innerHTML = '<p class="small muted">טוען...</p>';
  if (par.tagName === 'LI') par.append(box); else par.after(box);
  try {
    await loadScript('gemara/toc.js', 'high'); const step = window.SHAS.step, k = t + '/' + Math.floor(p / step); if (!window.GEM || !window.GEM[k]) await loadScript('gemara/' + k + '.js', 'high');
    const g = window.GEM[k], i = p % step, info = window.SHAS.list.find(x => x[0] === t), biur = String(g.b[i][s] || '').replace(/~/g, '');
    const dafN = Math.floor(p / 2) + 2, sf = 'https://www.sefaria.org/' + info[1] + '.' + dafN + (p % 2 ? 'b' : 'a') + '.' + (+s + 1);
    const gem = g.t[i].split('\n')[s], bh = x => esc(x).replace(/\{([^}]*)\}/g, '<b>$1</b>').replace(/\[([^\]]*)\]/g, '<em>[$1]</em>');
    /* the commentary is told from the sentence that holds the quoted words: its explanations stand between them, so they are looked for by the first word, near the same part of the text */
    const hit = biurAt(gem, biur, quote), st = hit ? Math.max(biur.lastIndexOf('. ', hit[0]), biur.lastIndexOf('! ', hit[0]), biur.lastIndexOf('? ', hit[0])) + 1 : 0;
    const draw = all => {
      const [gh, cut] = all ? [near(gem, quote, 1e4)[0], false] : near(gem, quote, 8), bt = all || !st ? biur : '... ' + (biur.slice(0, st).split('{').length > biur.slice(0, st).split('}').length ? '{' : '') + biur.slice(st).trim(), long = !all && (cut || st > 0 || gem.length > 220 || biur.length > 420);
      box.innerHTML = '<span class="label">מסכת ' + esc(info[2]) + ', ' + dafName(+p) + '</span>' +
        (kind === 'R' ? '<p class="egem">' + esc(g.r[i][s]).replace(/(^|\n)([^\n]*?) - /g, '$1<b>$2</b> ').replace(/\n/g, '<br>') + '</p><span class="esrc">פירוש רש"י</span>' :
          '<p class="egem' + (long ? ' clamp' : '') + '">' + gh + '</p>' + (biur ? '<p class="ebiur' + (long ? ' clamp' : '') + '">' + bh(bt) + '</p><span class="esrc">ביאור שטיינזלץ, קורן, דרך ספריא</span>' : '')) +
        '<div class="tracts">' + (long && kind !== 'R' ? '<button class="link" data-all>הקטע המלא</button>' : '') + '<a class="sflink" href="' + esc(sf) + '" target="_blank" rel="noopener">לפתיחה בספריא ↗</a></div>';
      const m = box.querySelector('[data-all]'); if (m) m.onclick = () => draw(true);
    };
    draw(false);
  } catch (e) { box.innerHTML = '<p class="small muted">כדי לפתוח את המקור צריך חיבור לרשת, או הורדה של הש"ס בחלק התרגום.</p>'; }
}

export { encBy, encFind, encIn, encList, encOf, encOn, encReady, renderEntry, rowHtml };
