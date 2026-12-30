/* פשיטא: the search tab (2.1.0; the dictionary until then): one box for a word, a name, a concept or a sentence, the lists to browse, entries, own definitions.
   Inside the app its name stays 'dict' */
import './learn.js';   /* first: keeps the modules running in order */
import { norm, searchConcepts, searchWords } from './rules.js';
import { DICT_N, dictOk, bindFit, fitText, glossTxt, vw, meansHtml, $, markEv, BY, BYDAF, CN, CNBYDAF, D, ENTRIES, PEREKS, S, ST, TOPICS, altLine, bindSeg, bindStars, cSource, countLine, dafName, dafNum, dafShort, dotColor, esc, exHtml, gloss, hebNum, isFav, markKnown, nConcepts, ordPk, recallNow, save, shuffle, stageName, starHtml, toast, track, studyOk } from './state.js';
import { TERMS, termKey, termOf } from './terms.js';
import { makeQ } from './quiz.js';
import { openPrep, prepAt } from './learn.js';
import { closeSheet, openSheet } from './settings.js';
import { R, goBack, nav } from './main.js';

function drillOn(list, replace) {
  const go = () => { ST.quiz = { drill: true, qs: shuffle(list).map(e => makeQ(e, false, null)), pos: 0, right: 0, wrong: [], stage: 'ask', picked: null, again: go }; nav('quiz', 'run', replace || (R.tab === 'quiz' && R.sub === 'done')); replace = false; };
  go();
}

/* ---------- the search ----------
   What the owner chose on 28.12.2026: one box instead of the three parts "מילים וביטויים", "מושגים" and "תרגום". The results come in groups, and the group that
   holds what was written exactly comes first. A sentence shows its translation (translate.js), once it is sent. An empty box shows the page to begin from.
   Inner screens: 'l:words', 'l:concepts', 'l:fav' the lists, 'one' an entry that was opened from a translation, 'enc:<id>' a page of the encyclopedia */
/* the lists draw DICT_STEP rows at a time and draw the next ones when the reader scrolls near the end; a group of results begins with GROUP rows */
const DICT_STEP = 80, GROUP = 15, HINT = 'מילה, שם, מושג או משפט', TEXT_MAX = 1500;
/* sent: the text was sent and not only typed; places: the translation of a word or a name was asked for; few: how many rows of each group are shown */
const dict = { q: '', sort: 'freq', filter: 'all', from: 0, open: null, limit: DICT_STEP, editing: false, more: false, sent: false, places: false, few: {}, one: null };
const cdict = { sort: 'topic', topic: -1, open: null, editing: false };
/* the order of the results is in rules.js (searchWords, searchConcepts) */
const wordSearch = (list, q, mark) => searchWords(list, q, normGloss, mark), conceptSearch = (list, q) => searchConcepts(list, q, c => norm(gloss(c)));
/* the normalized gloss is kept with the entry and made again only when the gloss changes, so a search over thousands of entries stays quick */
function normGloss(e) { const g = gloss(e); if (e._g !== g) { e._g = g; e._ng = norm(g); } return e._ng; }
/* a text to look for from another screen (the box on the home screen) */
function openSearch(q) { fresh(q); dict.sent = true; recent(q); nav('dict'); }
/* another text: what was open, unfolded or asked for belongs to the text before */
function fresh(q) { dict.q = q; dict.open = null; cdict.open = null; dict.editing = false; cdict.editing = false; dict.places = false; dict.pl = ''; dict.few = {}; }
/* an entry opened from a translation, on a screen of its own, so "חזרה" leads back to the text */
function openEntry(e) { dict.one = e; dict.open = e.cn ? null : e.w; cdict.open = e.cn ? e.i : null; dict.editing = false; cdict.editing = false; nav('dict', 'one'); }

/* ---------- the encyclopedia (enc.js, loaded with the first visit here) ---------- */
let enc = null, encWait = null, encOff = false;
function encLoad() { return encWait || (encWait = import('./enc.js').then(async m => { await m.encReady(); enc = m; encOff = false; return m; }).catch(e => { encWait = null; encOff = true; throw e; })); }
/* draw: what to draw again once it is in; without it (offline before it was ever loaded) the search works with the dictionary alone */
function encNeed(draw) { if (enc) return true; if (!encOff) encLoad().then(draw, draw); return false; }
function bindEnc(root) { root.querySelectorAll('[data-enc]').forEach(b => { b.onclick = () => { if (!R.sub && dict.q) recent(dict.q); nav('dict', 'enc:' + b.dataset.enc); }; }); }
function renderEnc(id) {
  ST.view.innerHTML = '<p class="loading">טוען...</p>'; const box = ST.view;
  encLoad().then(m => { if (R.tab === 'dict' && R.sub === 'enc:' + id) m.renderEntry(box, id, bindEnc); }, () => { box.innerHTML = '<div class="row between"><button class="link start" id="encback">חזרה</button></div><p class="loading">לא הצלחתי לטעון את הסקירה. בדקו את החיבור לרשת ונסו שוב.</p>'; const b = box.querySelector('#encback'); if (b) b.onclick = goBack; });
}
/* the short overview over the screen, from a name in a sentence of the Gemara or from page prep. back: opens the sheet it was opened from */
function openEncSheet(id, back) {
  encLoad().then(m => {
    const e = m.encBy(id); if (!e) return;
    openSheet('<div class="row between shead"><h2 class="etitle">' + esc(e.w) + '</h2><button class="link" id="es-close">' + (back ? 'חזרה' : 'סגירה') + '</button></div><span class="ek">' + esc(e.kind) + '</span>' +
      '<p class="esum">' + esc(e.sum) + '</p><button class="btn wide" id="es-full">לערך המלא</button>', false, null, back);
    $('es-close').onclick = back || closeSheet; $('es-full').onclick = () => { closeSheet(); nav('dict', 'enc:' + id); };
    track('enc_peek', { id });
  }, () => toast('הסקירה נטענת מהרשת, וכרגע אין חיבור'));
}
/* the names in the sentences of the Gemara (exLine, state.js), wherever one stands: a card of the dictionary, a card of the study after its answer, the quiz */
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-name]'); if (b) openEncSheet(b.dataset.name); });
/* the names and the concepts of an amud, as buttons: 'sheet' over the screen, with the way back to the sheet under it */
function namesHtml(l) { return l.map(e => '<button class="chip nm" data-nm="' + e.id + '">' + esc(e.w) + '<small>' + esc(e.kind) + '</small></button>').join(''); }
function bindNames(root, back) { root.querySelectorAll('[data-nm]').forEach(b => { b.onclick = () => openEncSheet(b.dataset.nm, back); }); }
/* for page prep (learn.js): the entries of the encyclopedia that stand on these amudim */
function namesOn(amudim) { return encLoad().then(m => m.encOn(amudim)); }

/* ---------- the last searches, on this device only ---------- */
const QKEY = 'aramit-q', QMAX = 8;
function trHist(clear) {
  try { const o = JSON.parse(localStorage.getItem('aramit-tr') || 'null'); if (!o || !Array.isArray(o.hist)) return []; if (clear) { o.hist = []; localStorage.setItem('aramit-tr', JSON.stringify(o)); } return o.hist.map(h => h.q); } catch (e) { return []; }
}
/* the first time: the translations of the versions before */
function recents() { try { const o = JSON.parse(localStorage.getItem(QKEY) || 'null'); if (Array.isArray(o)) return o.filter(x => typeof x === 'string'); } catch (e) { /* none, or storage blocked */ } return trHist().slice(0, QMAX); }
function keepRecents(l) { try { localStorage.setItem(QKEY, JSON.stringify(l)); } catch (e) { /* storage full or blocked */ } }
function recent(q) { const t = String(q).trim().replace(/\s+/g, ' '); if (norm(t).length > 1) keepRecents([t].concat(recents().filter(x => norm(x) !== norm(t))).slice(0, QMAX)); }
function forget() { keepRecents([]); trHist(true); if (trMod) trMod.forget(); }

function wordItem(e) {
  const open = dict.open === e.w;
  return '<div class="item' + (open ? ' open' : '') + '" data-w="' + esc(e.w) + '"><span class="w">' + vw(e) + dotColor(e) + (e.rare ? '<span class="rare">נדיר</span>' : '') + '</span>' +
    '<span class="n"><b>' + (e.c === 1 ? '<small>הופעה אחת</small>' : (e.x ? '~' : '') + e.c + ' <small>הופעות</small>') + '</b>דף ' + dafShort(e.a) + '</span>' + starHtml(e) +
    '<span class="m">' + (open ? window.NIKUD ? meansHtml(e) : '<span data-means="' + e.i + '">' + meansHtml(e) + '</span>' : esc(glossTxt(e))) + (S.edits[e.w] ? ' <span class="edited">נערך</span>' : '') + (altLine(e) ? '<span class="small alt">' + esc(altLine(e)) + '</span>' : '') + '</span>' + (open ? detailHtml(e) : '') + '</div>';
}
function conceptItem(c) {
  const open = cdict.open === c.i;
  return '<div class="item' + (open ? ' open' : '') + '" data-i="' + c.i + '"><span class="w">' + esc(c.w) + dotColor(c) + '</span>' +
    '<span class="n"><b>דף ' + dafShort(c.a) + '</b>' + (c.mi ? 'משנה' : 'גמרא') + '</span>' + starHtml(c) +
    '<span class="m">' + esc(c.s) + (S.edits[c.key] ? ' <span class="edited">נערך</span>' : '') + '</span>' + (open ? cDetailHtml(c) : '') + '</div>';
}
/* the role of a term of the discussion and how it is used (terms.js); role: another one than its usual, in this place */
function roleHtml(t, role) { const r = role === undefined ? t.role : role; return '<p class="role">' + (r ? '<b>' + esc(r) + '.</b> ' : '') + esc(t.text) + '</p>'; }
/* the terms that are no entry of the dictionary are found by the search too, on top, as an explanation only: they are not studied
   and not counted */
let loneTerms = null;
function termRows(text) {
  const q = termKey(text); if (q.length < 2) return [];
  if (!loneTerms) { const has = new Set(D.concat(CN).map(e => termOf(e.w, ...(e.v || []))).filter(Boolean)); loneTerms = TERMS.filter(t => !has.has(t)); }
  return loneTerms.filter(t => [t.w].concat(t.alt).some(w => (' ' + termKey(w)).includes(' ' + q))).sort((a, b) => (termKey(b.w) === q) - (termKey(a.w) === q)).slice(0, 5);
}
function termsHtml(rows) { return rows.length ? '<div class="otherhead"><b>מונחי הסוגיה</b><span>' + rows.length + '</span></div>' + rows.map(t => '<div class="termrow"><b>' + esc(t.w) + '</b>' + roleHtml(t) + '</div>').join('') : ''; }
const EMPTY = 'לא נמצאו תוצאות במסכת שבת.';
const rowOf = n => n === 1 ? 'עוד תוצאה אחת' : 'עוד ' + n + ' תוצאות';
/* one group: its head with the number of results, the first rows, and a button for the next ones */
function groupHtml(k, name, rows, html, box) {
  const n = dict.few[k] || GROUP, left = rows.length - n;
  return '<section class="dgroup"><div class="otherhead"><b>' + name + '</b><span>' + rows.length + '</span></div><div class="' + box + '" id="' + ({ words: 'dlist', concepts: 'dother', sages: 'dsages' })[k] + '">' + rows.slice(0, n).map(html).join('') + '</div>' +
    (left > 0 ? '<button class="btn ghost wide" data-few="' + k + '">' + rowOf(left) + '</button>' : '') + '</section>';
}
/* what the text is: words, concepts, entries of the encyclopedia, and whether it is a sentence to translate: three words or more that are no entry as they stand, or two that
   nothing holds */
function find(text) {
  const q = norm(text), mark = /[א-ת]["״'׳]{1,2}[א-ת]\s*$/.test(text.trim()), all = wordSearch(ENTRIES, q, mark), short = mark ? all.filter(e => e.ab === q) : [],
    /* typed as an abbreviation that the dictionary has: only what it stands for */ words = short.length ? short : all, cs = CN.length ? conceptSearch(CN, q) : [], ready = encNeed(refill) || encOff, es = enc ? enc.encFind(q) : [];
  const same = { words: words.some(e => e.nw === q || e.ab === q || e.alt.some(v => v[0] === q)), concepts: cs.some(c => c.nw === q), sages: es.some(e => e.sage && e.k.includes(q)), over: es.some(e => !e.sage && e.k.includes(q)) };
  const n = q.split(' ').length, exact = same.words || same.concepts || same.sages || same.over, none = !words.length && !cs.length && !es.length;
  return { q, words, cs, es, terms: termRows(text), same, none, ready, long: n > 2 && !exact || n === 2 && none && ready };
}
function resultsHtml(f) {
  /* inside a sentence: the names and the concepts that stand in it */
  const es = f.long && enc ? enc.encIn(dict.q) : f.es, sages = es.filter(e => e.sage), over = es.filter(e => !e.sage);
  const con = ['concepts', 'מושגים', over.concat(f.cs), x => x.cn ? conceptItem(x) : enc.rowHtml(x), 'list'], ws = ['words', 'מילים וביטויים', f.words, wordItem, 'list'];
  /* what is written exactly so comes first; when nothing is, the words come before the concepts that only mention the text */
  const g = [['sages', 'חכמים', sages, e => enc.rowHtml(e), 'enclist'], ws, con], first = k => k === 'concepts' ? f.same.concepts || f.same.over : f.same[k];
  return termsHtml(f.terms) + g.filter(x => x[2].length).sort((a, b) => first(b[0]) - first(a[0])).map(x => groupHtml(...x)).join('');
}
let trMod = null;
/* the translation of the text, above the results or under them */
function drawTr(text) {
  const box = $('dtrbox');
  if (!$('trbox')) box.innerHTML = '<div class="trbox" id="trbox"><p class="loading">טוען...</p></div>';
  const root = $('trbox');
  import('./translate.js').then(m => { trMod = m; if (root.isConnected && dict.q.trim() === text) m.renderTranslate(root, text); }, () => { root.innerHTML = '<p class="loading">לא הצלחתי לטעון את התרגום. בדקו את החיבור לרשת ונסו שוב.</p>'; });
}
let found = 0;
function fillSearch() {
  if (!$('dres')) return;
  const text = dict.q.trim(), q = /[א-ת]/.test(text) ? norm(text) : '', res = $('dres'), box = $('dtrbox'), say = t => { const c = $('dcount'); if (c.textContent !== t) c.textContent = t; c.hidden = !t; };
  $('dq-x').hidden = !dict.q;
  if (!q) { dict.sent = false; found = 0; box.innerHTML = ''; say(text ? 'כתבו באותיות עבריות.' : ''); res.innerHTML = openHtml(); bindOpen(res); return; }
  const f = find(text), top = f.long || f.none, on = dict.places || (dict.sent && top && f.ready);
  found = f.words.length + f.cs.length + f.es.length;
  /* above the results for a sentence or for a word that has no entry, under them for a word or a name */
  if (top !== !!(box.compareDocumentPosition(res) & 4)) { if (top) res.before(box); else res.after(box); }
  if (on) drawTr(text);
  else if (!f.ready && f.none) box.innerHTML = '';
  else {
    box.innerHTML = top ? '<button class="btn wide" id="dtr">תרגום של "' + esc(text) + '"</button>'
      : '<button class="mrow" id="dtr"><span><b>תרגום ומקומות בכל הש״ס</b>' + esc(text) + '</span><i>פתיחה ‹</i></button>';
    $('dtr').onclick = () => { dict.pl = ''; /* one box at a time */ if (top) dict.sent = true; else dict.places = true; recent(text); fillSearch(); const t = $('trbox'); if (t && !top) t.scrollIntoView({ block: 'start' }); };
  }
  say(f.none && !f.terms.length && f.ready && !on && !f.long ? EMPTY + ' אפשר לתרגם מכל הש״ס.' : '');
  res.innerHTML = resultsHtml(f);
  res.querySelectorAll('[data-few]').forEach(b => { b.onclick = () => { const k = b.dataset.few; dict.few[k] = (dict.few[k] || GROUP) + DICT_STEP; fillSearch(); }; });
  bindItems();
}
/* the empty box: the last searches, the lists, and what stands on the amud in hand */
const TRY = ['רבי עקיבא', 'מוקצה', 'היכי דמי', 'דעלך סני לחברך לא תעביד'];
/* an amud can name thirty Sages: the opening page shows the first of them, and a button for the rest */
const NM_FEW = 8;
function openHtml() {
  const l = recents().slice(0, 5), mine = prepAt(), favs = D.concat(CN).filter(isFav).length, sages = encNeed(refill) ? enc.encList(true).length : 0;
  const tile = (go, name, n, sub) => '<button class="tile" data-go="' + go + '"><b>' + name + '</b><em>' + (n === null ? '&nbsp;' : n.toLocaleString('en-US')) + '</em><span>' + sub + '</span></button>';
  const on = mine && enc ? enc.encOn(mine.asked) : [];
  return '<div class="dopenh"><span class="label">' + (l.length ? 'חיפושים אחרונים' : 'לדוגמה') + '</span>' + (l.length ? '<button class="link" id="dforget">ניקוי</button>' : '') + '</div><div class="chips" id="drecent">' + (l.length ? l : TRY).map(x => '<button class="chip" data-q="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>' +
    '<div class="dopenh"><span class="label">לדפדוף</span></div><div class="tiles">' + tile('l:words', 'מילים וביטויים', DICT_N, 'לפי שכיחות או לפי דף') + (CN.length ? tile('l:concepts', 'מושגים', CN.length, 'לפי נושאים או לפי פרק') : '') +
      (encOff ? '' : tile('enc:@sages', 'חכמים', sages || null, 'תנאים ואמוראים')) + tile('l:fav', 'השמורים שלי', favs, 'כל מה שסומן בכוכב') + '</div>' +
    (on.length ? '<div class="dopenh"><span class="label">בעמוד שלך, ' + esc(mine.name) + '</span><button class="link" id="dprep">הכנה לדף ‹</button></div><div class="chips" id="dnames">' + namesHtml(on.slice(0, NM_FEW)) + (on.length > NM_FEW ? '<button class="chip nm" id="dmore">עוד ' + (on.length - NM_FEW) + '</button>' : '') + '</div>' : '');
}
function bindOpen(root) {
  root.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { setText(b.dataset.q); dict.sent = true; recent(dict.q); fillSearch(); ST.view.scrollTop = 0; }; });
  root.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { dict.open = null; cdict.open = null; dict.limit = DICT_STEP; nav('dict', b.dataset.go); }; });
  const f = $('dforget'), p = $('dprep'); if (f) f.onclick = () => { forget(); fillSearch(); toast('החיפושים האחרונים נמחקו'); }; if (p) p.onclick = () => openPrep();
  bindNames(root); const m = $('dmore'); if (m) m.onclick = () => { const b = $('dnames'); b.innerHTML = namesHtml(enc.encOn(prepAt().asked)); bindNames(b); b.children[NM_FEW].focus({ preventScroll: true }); };
}
function setText(t) { fresh(t); const el = $('dq'); if (el) { el.value = t; fitText(el); } }
/* a word tapped inside the translation box becomes the text of the search, open on its places */
function openText(t) { setText(t); dict.sent = dict.places = true; recent(t); fillSearch(); const b = $('trbox'); if (b) b.scrollIntoView({ block: 'start' }); }
function renderSearch() {
  encOff = false;   /* a new visit tries the encyclopedia again */
  ST.view.innerHTML = '<div class="dsearch one"><textarea id="dq" rows="1" maxlength="' + TEXT_MAX + '" aria-label="חיפוש ותרגום" placeholder="' + HINT + '" autocomplete="off" spellcheck="false" enterkeyhint="search">' + esc(dict.q) + '</textarea>' +
    '<button class="dqx" id="dq-x" aria-label="ניקוי" hidden>✕</button></div><p class="small muted" id="dcount" role="status" hidden></p><div id="dtrbox"></div><div id="dres"></div>';
  const el = $('dq'); bindFit(el);
  let tm = null, tq = null;
  el.oninput = () => {
    clearTimeout(tm); tm = setTimeout(() => { fresh(el.value); fillSearch(); }, 90);
    clearTimeout(tq); tq = setTimeout(trackSearch, 800);
  };
  /* Enter sends, as on the home screen; the translation of a sentence is asked for only then, so typing by itself loads nothing of the Talmud */
  el.onkeydown = ev => { if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return; ev.preventDefault(); clearTimeout(tm); if (el.value !== dict.q) fresh(el.value); dict.sent = true; recent(dict.q); el.blur(); fillSearch(); };
  $('dq-x').onclick = () => { clearTimeout(tm); setText(''); fillSearch(); el.focus(); };
  fillSearch();
}

/* ---------- the lists ---------- */
function dictRows() {
  return (dict.sort === 'daf' ? BYDAF : ENTRIES).filter(e => {
    if (dict.filter === 'words' && e.p) return false;
    if (dict.filter === 'phrases' && !e.p) return false;
    if (dict.filter === 'seen' && !S.prog[e.w]) return false;
    if (dict.filter === 'new' && S.prog[e.w]) return false;
    if (dict.filter === 'rare' && !e.rare) return false;
    if (dict.sort === 'daf' && dafNum(e.a) < dict.from) return false;
    return true;
  });
}
function cRows() { const l = cdict.sort === 'daf' ? CNBYDAF : CN; return cdict.topic >= 0 ? l.filter(c => c.t === cdict.topic) : l; }
const headHtml = (t, more) => '<div class="row between lhead"><button class="link start" id="dback">חזרה</button>' + (more || '') + '</div><h2>' + t + '</h2>';
const moreBtn = mark => '<button class="morebtn" id="dmore-opts" aria-expanded="' + !!dict.more + '">סינון ומיון ' + (dict.more ? '▴' : '▾') + (mark ? ' •' : '') + '</button>';
function bindHead(draw) { $('dback').onclick = goBack; const m = $('dmore-opts'); if (m) m.onclick = () => { dict.more = !dict.more; draw(); }; }
function renderCList() {
  const over = encNeed(refill) ? enc.encList(false).length : 0;
  ST.view.innerHTML = headHtml('מושגים', moreBtn(cdict.topic !== -1 || cdict.sort !== 'topic')) +
    (dict.more ? '<div class="dopts"><div class="seg" id="dsort"><button data-v="topic" aria-pressed="' + (cdict.sort === 'topic') + '">לפי נושאים</button><button data-v="daf" aria-pressed="' + (cdict.sort === 'daf') + '">לפי סדר הדפים</button></div>' +
    '<div class="chips" id="dchips"><button class="chip" data-v="-1" aria-pressed="' + (cdict.topic === -1) + '">הכול</button>' +
    TOPICS.map((t, k) => '<button class="chip" data-v="' + k + '" aria-pressed="' + (cdict.topic === k) + '">' + esc(t) + '</button>').join('') + '</div></div>' : '') +
    (over ? '<button class="mrow" data-enc="@over"><span><b>סקירות מלאות</b>' + over + ' מושגים, מועדים ודמויות, עם המקורות</span><i>פתיחה ‹</i></button>' : '') +
    '<p class="small muted" id="dcount"></p><div class="list" id="dother"></div>';
  bindHead(renderCList);
  bindSeg('dsort', v => { cdict.sort = v; cdict.open = null; renderCList(); });
  const dc = $('dchips');
  if (dc) { dc.querySelectorAll('button').forEach(b => { b.onclick = () => { cdict.topic = +b.dataset.v; cdict.open = null; renderCList(); }; });
    const on = dc.querySelector('[aria-pressed="true"]'); if (on && on.scrollIntoView && cdict.topic > 1) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  fillCList();
}
function fillCList() {
  const rows = cRows(); let h = '', last = -1;
  $('dcount').textContent = rows.length ? nConcepts(rows.length) + ' מן המשנה ומן הגמרא' : 'אין מושגים בנושא הזה.';
  for (const c of rows) {
    if (cdict.sort === 'topic' && cdict.topic === -1 && c.t !== last) { last = c.t; h += '<div class="dafhead">' + esc(TOPICS[c.t]) + '</div>'; }
    if (cdict.sort === 'daf' && c.pk !== last) { last = c.pk; h += '<div class="dafhead">פרק ' + ordPk(c.pk) + ': ' + esc(PEREKS[c.pk][0]) + '</div>'; }
    h += conceptItem(c);
  }
  $('dother').innerHTML = h; bindItems();
}
function renderWList() {
  const dafOpts = []; for (let n = 2; n <= 157; n++) dafOpts.push('<option value="' + n + '"' + (dict.from === n ? ' selected' : '') + '>מדף ' + hebNum(n) + '</option>');
  const chips = [['all', 'הכול'], ['words', 'מילים'], ['phrases', 'ביטויים'], ['rare', 'מילים נדירות'], ['seen', 'למדתי'], ['new', 'עוד לא למדתי']];
  ST.view.innerHTML = headHtml('מילים וביטויים', moreBtn(dict.filter !== 'all' || dict.sort !== 'freq')) +
    (dict.more ? '<div class="dopts"><div class="seg" id="dsort"><button data-v="freq" aria-pressed="' + (dict.sort === 'freq') + '">לפי שכיחות</button><button data-v="daf" aria-pressed="' + (dict.sort === 'daf') + '">לפי סדר הדפים</button></div>' +
    (dict.sort === 'daf' ? '<select id="dfrom" aria-label="התחלה מדף"><option value="0">מתחילת המסכת (דף ב)</option>' + dafOpts.join('') + '</select>' : '') +
    '<div class="chips" id="dchips">' + chips.map(c => '<button class="chip" data-v="' + c[0] + '" aria-pressed="' + (dict.filter === c[0]) + '">' + c[1] + '</button>').join('') + '</div></div>' : '') +
    '<p class="small muted" id="dcount"></p><div class="list" id="dlist"></div><div id="dmore"></div>';
  bindHead(renderWList);
  bindSeg('dsort', v => { dict.sort = v; dict.limit = DICT_STEP; renderWList(); });
  const df = $('dfrom'); if (df) df.onchange = () => { dict.from = +df.value; dict.limit = DICT_STEP; fillWList(); };
  const dc = $('dchips'); if (dc) dc.querySelectorAll('button').forEach(b => { b.onclick = () => { dict.filter = b.dataset.v; dict.limit = DICT_STEP; renderWList(); }; });
  fillWList();
}
let dictRowsNow = [], dictObs = null;
function dictHtml(from, to) {
  const grouped = dict.sort === 'daf'; let h = '', last = from > 0 ? dafNum(dictRowsNow[from - 1].a) : -1;
  for (let k = from; k < to; k++) {
    const e = dictRowsNow[k];
    if (grouped && dafNum(e.a) !== last) { last = dafNum(e.a); h += '<div class="dafhead">דף ' + hebNum(last) + '</div>'; }
    h += wordItem(e);
  }
  return h;
}
function fillWList() {
  const rows = dictRows(), n = rows.filter(dictOk).length;
  dictRowsNow = rows; dict.limit = Math.max(DICT_STEP, Math.min(dict.limit, rows.length));
  $('dcount').textContent = !n ? 'אין ערכים בסינון הזה.' : n === 1 ? 'ערך אחד' : n + ' ערכים';
  $('dlist').innerHTML = dictHtml(0, Math.min(dict.limit, rows.length));
  dictMore();
  bindItems();
}
/* the next rows are added below the ones on screen, without drawing the list again */
function dictGrow() {
  const list = $('dlist'), shown = Math.min(dict.limit, dictRowsNow.length);
  if (!list || shown >= dictRowsNow.length) return;
  dict.limit = Math.min(shown + DICT_STEP, dictRowsNow.length);
  list.insertAdjacentHTML('beforeend', dictHtml(shown, dict.limit));
  [...list.children].forEach(el => { if (el.classList.contains('item') && !el.onclick) bindItem(el); });
  bindStars(list, refill);
  dictMore();
}
function dictMore() {
  const box = $('dmore'); if (!box) return;
  const left = dictRowsNow.length - Math.min(dict.limit, dictRowsNow.length);
  if (dictObs) { dictObs.disconnect(); dictObs = null; }
  box.innerHTML = left > 0 ? '<button class="btn ghost wide" id="dmorebtn">עוד ' + left + ' ערכים</button>' : '';
  if (left <= 0) return;
  $('dmorebtn').onclick = dictGrow;
  if ('IntersectionObserver' in window) {
    dictObs = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) dictGrow(); }, { root: null, rootMargin: '0px 0px 600px 0px' });
    dictObs.observe(box);
  }
}
/* all that has a star: concepts and words together */
function renderFav() {
  const cs = CN.filter(isFav), ws = D.filter(isFav), head = (t, n) => '<div class="otherhead"><b>' + t + '</b><span>' + n + '</span></div>';
  ST.view.innerHTML = headHtml('השמורים שלי') + (cs.length + ws.length ? '' : '<p class="small muted" id="dcount">עוד לא סימנת כלום. לחיצה על הכוכב שליד מילה או מושג שומרת אותם כאן.</p>') +
    (ws.length ? head('מילים וביטויים', ws.length) + '<div class="list" id="dlist">' + ws.map(wordItem).join('') + '</div>' : '') + (cs.length ? head('מושגים', cs.length) + '<div class="list" id="dother">' + cs.map(conceptItem).join('') + '</div>' : '');
  $('dback').onclick = goBack; bindItems();
}
function renderOne() {
  const e = dict.one; if (!e) return renderSearch();
  ST.view.innerHTML = headHtml(e.cn ? 'מושג' : e.p ? 'ביטוי' : 'מילה') + '<div class="list" id="' + (e.cn ? 'dother' : 'dlist') + '">' + (e.cn ? conceptItem(e) : wordItem(e)) + '</div>';
  $('dback').onclick = goBack; bindItems();
}
/* which screen of the tab is drawn, and drawing its rows again after a card was opened, a star or an own definition */
const LISTS = { 'l:words': renderWList, 'l:concepts': renderCList, 'l:fav': renderFav, one: renderOne };
function renderDict() { const s = R.tab === 'dict' ? R.sub : null; if (s && s.startsWith('enc:')) return renderEnc(s.slice(4)); return (LISTS[s] || renderSearch)(); }
function refill() {
  const was = ST.view, s = R.tab === 'dict' ? R.sub : null; ST.view = document.getElementById('p-dict');
  try { if (!s) fillSearch(); else if (s === 'l:words') fillWList(); else if (s === 'l:concepts') { if ($('dother') && !(enc && !ST.view.querySelector('[data-enc="@over"]'))) fillCList(); else renderCList(); } else if (LISTS[s]) LISTS[s](); } finally { ST.view = was; }
}

/* ---------- the cards ---------- */
/* a tap on any card, from either store, opens it in place. One card is open at a time */
function bindItem(el) {
  /* the word of the card is its button for the keyboard and for a screen reader */
  const w = el.querySelector('.w'); w.tabIndex = 0; w.setAttribute('role', 'button'); w.setAttribute('aria-expanded', String(el.classList.contains('open')));
  w.onkeydown = ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault(); el.click();
    const again = [...ST.view.querySelectorAll('#dlist .item, #dother .item')].find(x => x.dataset.w === el.dataset.w && x.dataset.i === el.dataset.i); if (again) again.querySelector('.w').focus({ preventScroll: true });
  };
  el.onclick = ev => {
    /* a button inside that drew itself again is out of the page by now */
    if (!ev.target.isConnected || ev.target.closest('.detail,.star')) return;
    if (el.dataset.w !== undefined) { dict.open = dict.open === el.dataset.w ? null : el.dataset.w; cdict.open = null; }
    else { const i = +el.dataset.i; cdict.open = cdict.open === i ? null : i; dict.open = null; }
    dict.editing = false; cdict.editing = false; if (!R.sub && dict.q && !el.classList.contains('open')) recent(dict.q); refill();
  };
}
function bindItems() {
  ST.view.querySelectorAll('#dlist .item, #dother .item').forEach(bindItem); bindEnc(ST.view);
  bindStars(ST.view, refill);
  const det = ST.view.querySelector('.detail'); if (!det) return;
  if (det.parentNode.dataset.w !== undefined) bindDetail(det, BY.get(det.parentNode.dataset.w)); else bindCDetail(CN[+det.parentNode.dataset.i]);
}
/* dict_search (1.15): once the typing stops for 800 ms, for two letters or more. The word itself goes only when it is Hebrew
   letters alone and short (a search in the dictionary), never digits, Latin letters or an address, so nothing identifies anyone */
let lastSearch = '';
function trackSearch() {
  const q = String(dict.q || '').trim();
  if (q.length < 2 || q === lastSearch) return;
  lastSearch = q;
  const p = { q_len: q.length, kind: 'all', results: found };
  if (/^[א-ת֑-ׇ"' ]{2,20}$/.test(q)) p.search_term = q;
  track('dict_search', p);
}
/* the delete key draws its own mark: the ⌫ character is missing from some phone fonts (24.11.2026) */
const DEL_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function cDetailHtml(c) {
  const p = S.prog[c.key], term = termOf(c.w);
  let h = '<div class="detail">';
  if (cdict.editing) {
    h += '<div class="field"><label for="ded">ההסבר שלך (נשמר רק במכשיר הזה)</label><textarea id="ded" class="tall">' + esc(gloss(c)) + '</textarea></div>' +
      '<div class="row"><button class="btn" id="dsave">שמירה</button><button class="btn ghost" id="dcancel">ביטול</button>' +
      (S.edits[c.key] ? '<button class="link" id="drestore">שחזור ההסבר המקורי</button>' : '') + '</div>';
  } else {
    h += '<p class="cfull">' + esc(gloss(c)) + '</p>' + (term ? roleHtml(term) : '') + '<p class="small muted">' + esc(cSource(c)) + '.</p>' + (enc && enc.encOf(c.w) ? '<button class="link start encgo" data-enc="' + enc.encOf(c.w).id + '">לסקירה המלאה: ' + esc(enc.encOf(c.w).w) + '</button>' : '') + '<p class="small muted">' + esc(stageName(c)) + '.</p>' +
      '<div class="row"><button class="btn ghost" id="dedit">עריכת ההסבר</button>' +
      (p ? '<button class="link" id="dreset">איפוס ההתקדמות במושג</button>' : '<button class="link" id="dknown">סימון כמושג שאני יודע</button>') + '</div>';
  }
  return h + '</div>';
}
function bindCDetail(c) {
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('dedit', () => { cdict.editing = true; refill(); const t = $('ded'); if (t) t.focus(); });
  on('dcancel', () => { cdict.editing = false; refill(); });
  on('dsave', () => { const v = $('ded').value.trim(); if (v && v !== c.m0) S.edits[c.key] = v; else delete S.edits[c.key]; markEv('edits', c.key, !!S.edits[c.key]); save(); cdict.editing = false; toast('ההסבר נשמר'); refill(); });
  on('drestore', () => { delete S.edits[c.key]; markEv('edits', c.key, false); save(); cdict.editing = false; toast('ההסבר המקורי שוחזר'); refill(); });
  on('dknown', () => { markKnown(c); toast('סומן כמושג ידוע'); refill(); });
  on('dreset', () => { delete S.prog[c.key]; save(); toast('המושג חזר להתחלה'); refill(); });
}
/* another form of the expression that the entry tells too (2.1.4: מאי קא משמע לן on the card of קא משמע לן): its own role in the discussion */
function formsHtml(e) {
  const own = termOf(e.w, ...e.v);
  return (e.forms || []).map(f => [f, termOf(f.w)]).filter(x => x[1] && x[1] !== own).map(([f, t]) => '<p class="role"><b>' + esc(f.w) + ':</b> ' + (t.role ? esc(t.role) + '. ' : '') + esc(t.text) + '</p>').join('');
}
/* the places of the open word in all the Talmud, inside its own row (2.1.4); a phrase with three dots by its first part, and a joined letter at its end goes */
function drawPlaces(e) {
  const box = $('dplbox'), text = e.w.split('...')[0].trim().replace(/ ד$/, ''); box.innerHTML = '<p class="loading">טוען...</p>';
  import('./translate.js').then(m => { trMod = m; if (box.isConnected) m.renderTranslate(box, text, true); }, () => { box.innerHTML = '<p class="loading">המקומות נטענים מהרשת, וכרגע אין חיבור.</p>'; });
}
function detailHtml(e) {
  const p = S.prog[e.w];
  const rc = recallNow(e);
  const term = termOf(e.w, ...e.v);
  let h = '<div class="detail">' + (term ? roleHtml(term) : '') + formsHtml(e) + '<p class="small muted">' + esc(stageName(e)) + (rc === null ? '' : '. סיכוי לזכור היום: ' + Math.round(rc * 100) + '%') + '</p>' + exHtml(e, true) +
    '<button class="mrow in" id="dplaces" aria-expanded="' + (dict.pl === e.w) + '"><span><b>מקומות בכל הש״ס</b></span><i>' + (dict.pl === e.w ? 'סגירה ▴' : 'פתיחה ▾') + '</i></button><div class="trbox" id="dplbox"></div>';
  if (dict.editing) {
    h += '<div class="field"><label for="ded">הפירוש שלך (נשמר רק במכשיר הזה)</label><textarea id="ded">' + esc(gloss(e)) + '</textarea></div>' +
      '<div class="row"><button class="btn" id="dsave">שמירה</button><button class="btn ghost" id="dcancel">ביטול</button>' +
      (S.edits[e.w] ? '<button class="link" id="drestore">שחזור הפירוש המקורי</button>' : '') + '</div>' +
      (S.edits[e.w] ? '<p class="small muted">הפירוש המקורי: ' + esc(e.m0) + '</p>' : '');
  } else {
    h += '<div class="row"><button class="btn ghost" id="dedit">עריכת הפירוש</button>' +
      (p ? '<button class="link" id="dreset">איפוס ההתקדמות במילה</button>' : '<button class="link" id="dknown">סימון כמילה שאני יודע</button>') + '</div>';
  }
  return h + '</div>';
}
function bindDetail(det, e) {
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('dplaces', () => { dict.pl = dict.pl === e.w ? '' : e.w; if (dict.pl) dict.sent = dict.places = false; refill(); });
  if (dict.pl === e.w && $('dplbox')) drawPlaces(e);
  on('dedit', () => { dict.editing = true; refill(); const t = $('ded'); if (t) t.focus(); });
  on('dcancel', () => { dict.editing = false; refill(); });
  on('dsave', () => { const v = $('ded').value.trim(); if (v && v !== e.m0) S.edits[e.w] = v; else delete S.edits[e.w]; markEv('edits', e.w, !!S.edits[e.w]); save(); dict.editing = false; toast('הפירוש נשמר'); refill(); });
  on('drestore', () => { delete S.edits[e.w]; markEv('edits', e.w, false); save(); dict.editing = false; toast('הפירוש המקורי שוחזר'); refill(); });
  on('dreset', () => { delete S.prog[e.w]; save(); toast('המילה חזרה להתחלה'); refill(); });
  on('dknown', () => { markKnown(e); toast('סומנה כמילה ידועה'); refill(); });
}

export { DEL_SVG, bindNames, drillOn, namesHtml, namesOn, openEntry, openSearch, openText, renderDict, roleHtml };
