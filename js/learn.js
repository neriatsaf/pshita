/* פשיטא: the learn tab: the round of the day, the learning card, page prep (הכנה לדף), the daily hub */
import './state.js';   /* first: keeps the modules running in order */
import { pullTabs, glossTxt, strokes, ansHtml, canAsk, mainTxt, askOf, bindFit, fitText, vw, extraDue, $, BETA, CN, D, INTERVALS, KNOWN_BOX, KNOWN_RUN, S, SC, ST, TOPICS, afterHtml, altLine, cSource, countLine, dafName, dafNum, esc, exHtml, explainHtml, fsrsOf, grade, hebNum, isDue, isKnown, markKnown, dayRuns, studyDays, PEREKS, ordPk, CORE, newToday, noteAnswer, openProgress, openScope, optionsHtml, pid, promptHtml, save, saveSc, scopeItems, shuffle, srcHtml, stats, studyOk, toast, today, track, revCls, turned, turning, bindSeg, lazyWait, openDpModal } from './state.js';
import { bindNames, drillOn, namesHtml, namesOn, openSearch } from './dict.js';
import { makeQ } from './quiz.js';
import { dailyShareText, shareImageCard, shareResult, mmss, openArchive, startXWDaily, xwCardData, xwDailyBoard, xwEdition, xwLoad } from './xw.js';
import { WKEY, backupNote, shieldNotice, startWordle, streakInfo, streakOf } from './wordle.js';
import { closeSheet, localDay, openSheet, two } from './settings.js';
import { ROUND, answerOf, dayRound, learnedRange, prepWords, takeBack } from './core.js';
import { R, bindInstall, goBack, installHtml, nav, render } from './main.js';

/* ---------- learn ---------- */
ST.session = null;
function nounNew(n) { return SC.kind === 'words' ? 'מילים חדשות' : SC.kind === 'concepts' ? 'מושגים חדשים' : 'ערכים חדשים'; }
/* the order in which new entries are introduced. By page: words by first appearance and concepts by their source, together.
   By frequency: words from the most frequent down, and concepts in the order of the glossary, one concept after every three words */
function orderedScope() {
  const items = scopeItems();
  if (S.settings.order === 'daf') return items.slice().sort((x, y) => x.a - y.a || (x.cn ? 1 : 0) - (y.cn ? 1 : 0) || (x.cn ? x.i - y.i : y.c - x.c));
  const w = items.filter(e => !e.cn), c = items.filter(e => e.cn), out = [];
  let i = 0, j = 0;
  while (i < w.length || j < c.length) { for (let k = 0; k < 3 && i < w.length; k++) out.push(w[i++]); if (j < c.length) out.push(c[j++]); }
  return out;
}
function freshList(n) { const out = []; for (const e of orderedScope()) { if (out.length >= n) break; if (!S.prog[pid(e)]) out.push(e); } return out; }
/* what waits today in the chosen range (the numbers of the home screen and of the end of a round), and how much of it the next round takes */
function dayWait() {
  const list = scopeItems(), st = stats(list), due = st.due + extraDue(list).length, fresh = Math.min(Math.max(0, S.settings.newPerDay - newToday()), st.fresh);
  return { list, st, due, fresh, all: due + fresh, round: Math.min(ROUND, due + fresh) };
}
/* the line that tells of what a full round leaves for the next ones; '' when all of it fits */
function restLine(w) {
  const n = w.all - w.round; if (!n) return '';
  return ROUND + (w.due > ROUND ? ' הדחופים' : '') + ' עכשיו, ועוד ' + (n === 1 ? 'אחד' : n) + (n > ROUND ? ' בסבבים הבאים.' : ' בסבב הבא.');
}
function drillScope() { return SC.by === 'fav' || SC.by === 'miss'; }
/* days in a row with the daily crossword solved, counting back from today, or from yesterday while today is still open */
function dayOf(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
function xwStreak() { return streakOf(S.settings.xwDays, S.settings.xwDaily && S.settings.xwDaily.day); }
function xwStreakInfo() { return streakInfo(S.settings.xwDays, S.settings.xwDaily && S.settings.xwDaily.day); }
/* pre: before the names of its parts, for the games screen, which shows it too (2.1.0) */
function dailyCardHtml(pre) {
  const id = x => 'id="' + (pre || '') + x + '"';
  const day = localDay(), d = S.settings.xwDaily && S.settings.xwDaily.day === day ? S.settings.xwDaily : null, xi = xwStreakInfo(), n = xi.n, wi = streakInfo(S.settings.wdDays);
  const tb = xwDailyBoard(day), sv = xwLoad(), going = sv && sv.day === day && sv.b.anchor;
  const wl = S.settings.wdLast && S.settings.wdLast.day === day ? S.settings.wdLast : null, wn = wi.n;
  let wgo = false; try { const o = JSON.parse(localStorage.getItem(WKEY) || 'null'); wgo = !!(o && o.day === day && o.rows && o.rows.length && !o.done); } catch (x) { /* none */ }
  const ed = tb ? tb.ed : xwEdition(day);
  return '<div class="hub" ' + id('hub') + '><div class="hub-head"><p class="hubh">האתגרים של היום</p><div class="hub-act">' +
    (d && tb ? '<button class="hlink" ' + id('h-share') + '>שתף</button>' : '') +
    (ed > 1 || BETA ? '<button class="hlink" ' + id('h-arch') + '>ארכיון ‹</button>' : '') + '</div></div><div class="hubg">' +
    '<button class="hcard" ' + id('h-xw') + '><span class="hcard-top"><span class="hico xw" aria-hidden="true"><i class="y"></i><i></i><i class="y"></i><i></i><i class="y"></i><i></i><i class="y"></i><i></i><i class="y"></i></span><b>תשחץ #' + ed + '</b></span>' +
      '<span class="hs' + (d ? ' ok' : '') + '" dir="rtl">' + (d ? '\u200f✓ ' + mmss(d.secs) : going ? 'בתהליך' : 'פתור עכשיו') + '</span><span class="hf" dir="rtl">\u200f🔥 ' + n + '</span></button>' +
    '<button class="hcard" ' + id('h-wd') + '><span class="hcard-top"><span class="hico wd" aria-hidden="true"><i class="g"></i><i></i><i class="y"></i><i></i><i class="g"></i></span><b>וורדל #' + ed + '</b></span>' +
      '<span class="hs' + (wl && wl.won ? ' ok' : '') + '" dir="rtl">' + (wl ? '\u200f' + (wl.won ? '✓ ' + wl.n + '/6' : 'X/6') : wgo ? 'בתהליך' : 'פתור עכשיו') + '</span><span class="hf" dir="rtl">\u200f🔥 ' + wn + '</span></button>' +
    '</div></div>';
}
function bindDaily(pre) {
  const el = x => $((pre || '') + x); el('h-xw').onclick = startXWDaily; el('h-wd').onclick = startWordle;
  /* on the first day there is nothing in the archive yet */
  if (el('h-arch')) el('h-arch').onclick = openArchive;
  const hs = el('h-share'); if (hs) hs.onclick = () => { const day = localDay(), d = S.settings.xwDaily, tb = xwDailyBoard(day); if (d && d.day === day && tb) shareImageCard(xwCardData(tb, d.secs, d.hints || 0, xwStreak(), false)); };
}
/* compact label for the scope chip inside the home Hero card */
function scopeChipLabel() {
  if (SC.by === 'all') return SC.kind === 'words' ? 'כל המסכת' : SC.kind === 'concepts' ? 'כל המושגים' : 'מילים ומושגים';
  let w = 'כל המסכת';
  if (SC.by === 'perek') w = !SC.pereks.length ? 'כל הפרקים' : SC.pereks.length === 1 ? 'פרק ' + PEREKS[SC.pereks[0]][0] : SC.pereks.length + ' פרקים';
  else if (SC.by === 'daf') w = SC.d0 === SC.d1 ? 'דף ' + gem(SC.d0) : 'דפים ' + gem(SC.d0) + ' עד ' + gem(SC.d1);
  else if (SC.by === 'topic') w = SC.topic < 0 ? 'כל הנושאים' : TOPICS[SC.topic];
  else if (SC.by === 'seen') w = 'מה שלמדתי';
  else if (SC.by === 'fav') w = 'מועדפים';
  else if (SC.by === 'miss') w = 'טעויות חוזרות';
  return SC.kind === 'concepts' && SC.by !== 'topic' ? 'מושגים · ' + w : SC.kind === 'both' ? 'שניהם · ' + w : w;
}
function openLearnHelp() {
  const drill = drillScope();
  openSheet('<div class="row between shead"><h2>איך עובד הלימוד?</h2><button class="link" id="lh-close">סגירה</button></div>' +
    (drill ? '<p>' + (SC.by === 'fav' ? 'תרגול של הערכים שסימנת בכוכב.' : 'תרגול של הערכים שטעית בהם. ערך יוצא מהרשימה אחרי שתי תשובות נכונות ברצף.') + ' תשובה נכונה כאן לא משנה את לוח החזרות, וטעות מחזירה את הערך להתחלה.</p>' : '') +
    '<p>תשובה נכונה מרחיקה את החזרה הבאה לפי כמה הערך כבר יציב אצלך בזיכרון, מיום אחד ועד חצי שנה. טעות מחזירה את הערך להתחלה.</p>' +
    (drill ? '' : '<p>בכל סבב עד ' + ROUND + ' ערכים: קודם מה שהגיע זמנו לחזרה, מהדחוף ביותר, ואחר כך ערכים חדשים. מה שלא נכנס לסבב מחכה לסבב הבא, באותו יום או למחרת.</p>') +
    '<p class="muted">' + (studyMode() === 'mcq' ? 'ערך נחשב ידוע כשהוא יציב אצלך בזיכרון שבועיים ומעלה.' : 'ערך נחשב ידוע רק אחרי שזכרת אותו בעצמך לפחות פעם אחת, בכרטיס שהופכים.') + '</p>' +
    '<button class="btn wide" id="lh-ok">הבנתי</button>');
  $('lh-close').onclick = closeSheet;
  $('lh-ok').onclick = closeSheet;
}
/* where the learner holds in the tractate: a page range (מדף עד דף) chosen in "מה מתרגלים" or in the quiz.
   It filters the daily learning, the quiz and the personal crossword; "+ דף" moves the last page on by one */
function gem(n) { const h = hebNum(n); return h.length === 1 ? h + '׳' : h.slice(0, -1) + '״' + h.slice(-1); }
function holdLabel() { return SC.d0 === SC.d1 ? 'דף ' + gem(SC.d0) : 'דפים ' + gem(SC.d0) + '–' + gem(SC.d1); }
/* outside a page range (all the tractate, a chapter, a topic...): a compact row to open "הכנה לדף" for any page (1.9) */
function prepDaf() { const d = S.settings.prepDaf; return Number.isInteger(d) && d >= 2 && d <= 157 ? d : 2; }
/* which side is prepared: 0 ע"א, 1 ע"ב, 2 the whole page */
function prepSide() { const s = S.settings.prepSide; return s === 1 || s === 2 ? s : 0; }
/* another page opens at its ע"א, or whole for whoever prepares whole pages */
function setPrepDaf(d) { if (d !== S.settings.prepDaf && prepSide() === 1) S.settings.prepSide = 0; S.settings.prepDaf = d; }
function dafOptions(at) { let o = ''; for (let d = 2; d <= 157; d++) o += '<option value="' + d + '"' + (d === at ? ' selected' : '') + '>דף ' + gem(d) + '</option>'; return o; }
function holdHtml() {
  if (SC.by !== 'daf')
    return '<div class="hold prepq"><span class="holdl">הכנה לדף</span><select id="prep-d" aria-label="בחירת דף">' + dafOptions(prepDaf()) + '</select><button class="btn line" id="prep-go">פתיחה</button></div>';
  return '<div class="hold"><button class="holdl" id="hold-open"><span>אוחז ב' + esc(holdLabel()) + '</span><small>הכנה לדף ' + esc(gem(SC.d1)) + ' ‹</small></button><button class="btn line" id="hold-plus"' + (SC.d1 >= 157 ? ' disabled' : '') + '>+ דף</button></div>';
}
/* the next page in hand: the one that was in hand is learned now, also where the learned pages were chosen by hand and end just before it */
function holdNext() {
  const l = S.settings.learned; if (l && l.d1 === SC.d1 - 1) S.settings.learned = { d0: l.d0, d1: SC.d1 };
  SC.d1++; saveSc();
}

/* ---------- page prep ----------
   The words worth learning before an amud (owner, 28.12.2026): not one that stood more than three times in the pages the learner has
   learned, not one that is known in the app, and not one that is common in all the Talmud (prep.js). The rules are in core.js
   (learnedRange, prepWords). A long list is practised in rounds, the most frequent words first */
const PREP = ['occ', 'prep'];
let prepData = null;
function prepInit() {
  if (prepData) return prepData;
  const P = window.PREP || { common: [], more: {}, kin: [] }, kin = {}, more = {}, on = {};
  P.kin.forEach(([a, b]) => { (kin[a] = kin[a] || []).push(b); (kin[b] = kin[b] || []).push(a); });
  for (const i in P.more) more[i] = Object.fromEntries(P.more[i].split(' ').map(x => x.split(':').map(Number)));
  const pages = i => { if (on[i]) return on[i]; const e = D[i], l = []; if (!e.occ) l.push(e.a); else for (let a = 0; a < 312; a++) if (e.occ[a >> 3] & (1 << (a & 7))) l.push(a); return on[i] = l; };
  return prepData = { n: D.length, kin, common: new Set(P.common), pages, times: (i, a) => (more[i] && more[i][a]) || 1, count: i => D[i].c };
}
/* what is prepared for a page and a side: the amudim, the pages that count as learned, the words and the concepts */
function prepOf(d, side) {
  const a = (d - 2) * 2, asked = side === 2 ? [a, a + 1] : [a + side], range = learnedRange(S.settings.learned, SC, asked);
  const w = prepWords(Object.assign({ asked, range, known: i => isKnown(D[i]) || !studyOk(D[i]) }, prepInit()));
  return { asked, range, first: w.first.map(i => D[i]), few: w.few.map(i => D[i]), cs: CN.filter(e => asked.includes(e.a) && !isKnown(e)) };
}
/* the amud in hand, for the search tab: null until a page was chosen */
function prepAt() {
  const d = SC.by === 'daf' ? SC.d1 : S.settings.prepDaf; if (!Number.isInteger(d) || d < 2 || d > 157) return null;
  const side = prepSide(), a = (d - 2) * 2;
  return { d, side, asked: side === 2 ? [a, a + 1] : [a + side], name: gem(d) + (side === 2 ? '' : side ? ' ע״ב' : ' ע״א') };
}
/* one round of the practice: what was not begun yet comes first, so the next round goes on from there */
function prepRound(d, side) {
  const p = prepOf(d, side), all = p.first.concat(p.few, p.cs), begun = e => !!S.prog[pid(e)];
  return { list: all.filter(e => !begun(e)).concat(all.filter(begun)).slice(0, ROUND), left: Math.min(ROUND, all.filter(e => !begun(e)).length) };
}
function startPrep(d, side) { startSession('prep', prepRound(d, side).list.map(e => ({ e, isNew: !S.prog[pid(e)] }))); if (ST.session) ST.session.prep = [d, side]; }
/* the learned pages in words. In order: all that comes before the amud */
function learnedLabel(p) {
  const [a0, a1] = p.range;
  if (a1 < a0) return 'עוד אין דפים';
  if (a0 === 0 && a1 === p.asked[0] - 1) return 'כל מה שלפני ' + (p.asked.length > 1 ? 'הדף' : 'העמוד');
  const d0 = dafNum(a0), d1 = dafNum(a1);
  return d0 === d1 ? 'דף ' + gem(d0) : 'דפים ' + gem(d0) + ' עד ' + gem(d1);
}
/* the names and the concepts of the amud that have an entry in the encyclopedia: one folded row, so the new words stay in the middle (his words, 28.12.2026) */
let prepNames = false;
function drawPrepNames(d, side, asked) {
  namesOn(asked).then(l => {
    const box = $('pr-names'); if (!box || !l.length) return;
    const draw = () => {
      box.innerHTML = '<button class="mrow" id="pr-nm" aria-expanded="' + prepNames + '"><span><b>שמות ומושגים ב' + (side === 2 ? 'דף' : 'עמוד') + ' (' + l.length + ')</b>' + (prepNames ? '' : esc(l.slice(0, 2).map(e => e.w).join(', ') + (l.length > 2 ? ' ועוד' : ''))) + '</span><i>' + (prepNames ? '▴' : '▾') + '</i></button>' + (prepNames ? '<div class="chips">' + namesHtml(l) + '</div>' : '');
      $('pr-nm').onclick = () => { prepNames = !prepNames; draw(); $('pr-nm').focus({ preventScroll: true }); };
      bindNames(box, () => openPrep(d, side));
    };
    draw();
  }, () => { /* offline before the encyclopedia was ever loaded */ });
}
function openPrep(pick, pickSide) {
  if (lazyWait(PREP, openPrep, [pick, pickSide])) return;
  const d = Number.isInteger(pick) ? pick : SC.by === 'daf' ? SC.d1 : prepDaf();
  if (d !== S.settings.prepDaf || (Number.isInteger(pickSide) && pickSide !== prepSide())) { setPrepDaf(d); if (Number.isInteger(pickSide)) S.settings.prepSide = pickSide; save(); }
  const side = prepSide(), p = prepOf(d, side), ws = p.first.concat(p.few), n = ws.length + p.cs.length;
  const name = gem(d) + (side === 2 ? '' : side ? ' ע״ב' : ' ע״א'), here = side === 2 ? 'בדף הזה' : 'בעמוד הזה';
  /* a row: the word, then its gloss in a column of its own, and "נדיר" as a small tag at the end of the row (1.10.2) */
  const row = e => '<div><b>' + vw(e) + '</b><span class="pg">' + esc(e.cn ? e.s : glossTxt(e)) + '</span>' + (e.rare ? '<span class="rare">נדיר</span>' : '') + '</div>';
  const list = (h, l) => l.length ? '<h3>' + h + '</h3><div class="review prep">' + l.map(row).join('') + '</div>' : '';
  const next = side === 0 ? [d, 1] : d < 157 ? [d + 1, side === 2 ? 2 : 0] : null, inOrder = p.range[0] === 0 && p.range[1] === p.asked[0] - 1;
  openSheet('<div class="row between shead" id="pr-head"><h2>הכנה לדף ' + esc(name) + '</h2><button class="link" id="pr-close">סגירה</button></div>' +
    '<div class="prpick"><select id="pr-d" aria-label="בחירת דף">' + dafOptions(d) + '</select><div class="seg" id="pr-side">' +
      ['ע״א', 'ע״ב', 'כל הדף'].map((t, i) => '<button data-v="' + i + '" aria-pressed="' + (side === i) + '">' + t + '</button>').join('') + '</div></div>' +
    '<p class="small prlearned" id="pr-learned">כבר למדת: <b>' + esc(learnedLabel(p)) + '</b> <button class="link" id="pr-range">שינוי</button>' + (inOrder ? '' : ' <button class="link" id="pr-seq">לפי הסדר</button>') + '</p>' +
    (n ? '<button class="btn wide" id="pr-go">' + (n > ROUND ? 'תרגול ' + ROUND + ' הראשונות (מתוך ' + n + ')' : 'תרגול (' + n + ')') + '</button>' : '') +
    '<div id="pr-names"></div>' +
    list('עוד לא הופיעו במה שלמדת', p.first) + list('הופיעו עד שלוש פעמים במה שלמדת', p.few) + list('מושגים', p.cs) +
    (ws.length ? '' : '<p id="pr-none">אין ' + here + ' מילים שכדאי להכין מראש.</p>') +
    '<p class="small muted" id="pr-why">לא נכללות כאן מילים שכיחות בכל הש״ס, מילים שכבר ידועות לך ומילים שהופיעו יותר משלוש פעמים במה שלמדת.</p>' +
    (next ? '<button class="btn line wide" id="pr-next">הכנה ל' + (side === 0 ? 'ע״ב' : 'דף ' + esc(gem(next[0])) + (side === 2 ? '' : ' ע״א')) + '</button>' : ''));
  const go = (x, y) => { openPrep(x, y); const sl = ST.view.querySelector('#prep-d'); if (sl) sl.value = String(x); };
  const again = l => { S.settings.learned = l; save(); track('prep_learned', { seq: l.seq ? 1 : 0 }); openPrep(d, side); };
  drawPrepNames(d, side, p.asked);
  $('pr-close').onclick = closeSheet;
  $('pr-d').onchange = ev => go(+ev.target.value, side === 2 ? 2 : 0);
  bindSeg('pr-side', v => go(d, +v));
  $('pr-range').onclick = () => { const a1 = Math.max(p.range[1], p.range[0]); openDpModal({ d0: dafNum(p.range[0]), d1: dafNum(a1) }, 2, 157, (d0, d1) => again({ d0, d1 })); };
  const sq = $('pr-seq'); if (sq) sq.onclick = () => again({ seq: 1 });
  const pg = $('pr-go'); if (pg) pg.onclick = () => { closeSheet(); track('prep_start', { daf: d, side, n }); startPrep(d, side); };
  const nx = $('pr-next'); if (nx) nx.onclick = () => go(next[0], next[1]);
}
/* the folded intro at the end of the home screen (1.18.5); keep it the same as the one in index.html (t53 checks) */
const HOME_ABOUT = '<details class="home-about" id="home-about"><summary>מה זה פשיטא?</summary><p>פשיטא היא אפליקציית רשת חינמית מבית ישיבת הגולן ללימוד הארמית של מסכת שבת. במילון 4,632 מילים וביטויים ו־221 מושגים מכל 24 פרקי המסכת, ולכל ערך פירוש קצר, מספר ההופעות במסכת והדף שבו הוא מופיע לראשונה.</p><p>הלימוד בנוי על חזרות מרווחות, כך שכל מילה חוזרת בדיוק כשצריך לחזור עליה. לפני השיעור או החברותא אפשר להתכונן לעמוד: רק המילים שעוד לא פגשתם בדפים שלמדתם, בלי המילים השכיחות. יש גם תרגום מארמית לעברית לכל מילה, ביטוי או משפט, וחידון על מילים, מושגים ותוכן הסוגיות.</p><p>בכל יום מחכים תשחץ יומי, וורדל של מסכת שבת ומשחק "איפה בגמרא?". האפליקציה עובדת גם בלי אינטרנט, וההתקדמות נשמרת במכשיר עם גיבוי בענן לבחירה.</p></details>';
/* the box on the home screen (owner, 22.12.2026, for the translation; from 2.1.0 for every search). A text that is sent opens the search tab, and a sentence
   its translation: the home screen by itself loads nothing of the Talmud */
const HOME_TR = '<form class="hometr" id="home-tr"><label for="htr-q">חיפוש ותרגום</label><div class="hometr-row"><textarea id="htr-q" rows="1" maxlength="1500" placeholder="מילה, שם, מושג או משפט" autocomplete="off" spellcheck="false" enterkeyhint="search"></textarea><button class="btn" type="submit">חיפוש</button></div></form>';
function bindHomeTr() {
  const f = $('home-tr'), q = $('htr-q'), send = () => { const v = q.value.trim(); if (!v) { q.focus(); return; } q.value = ''; fitText(q); q.blur(); track('translate_home', {}); openSearch(v); };
  f.onsubmit = ev => { ev.preventDefault(); send(); };
  bindFit(q);
  q.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); send(); } };
}
function renderLearn() {
  const w = dayWait(), list = w.list, st = w.st, drill = drillScope(), fresh = w.fresh, due = drill ? st.due : w.due;
  const seg = [['var(--soft)', st.fresh], ['var(--gold)', st.boxes[0] + st.boxes[1]], ['var(--brand)', st.boxes[2] + st.boxes[3]], ['var(--good)', st.boxes[4] + st.boxes[5] + st.boxes[6]]];
  const todo = drill ? Math.min(list.length, 40) : w.round, rest = drill ? '' : restLine(w);
  const fem = SC.kind === 'words';
  /* unified hero card (study + scope chip + help ?), then the search, single-row page prep, daily challenges (page prep first from 2.1.0), and compact progress card */
  ST.view.innerHTML = '<div class="today">' +
    '<div class="today-head"><h2>הלימוד של היום</h2><div class="today-act">' +
      '<button class="scchip" id="sc-open" aria-label="מה מתרגלים: ' + esc(scopeChipLabel()) + '"><span>' + esc(scopeChipLabel()) + '</span><i>▾</i></button>' +
      '<button class="lhelp" id="learn-help" aria-label="איך עובד הלימוד?">?</button>' +
    '</div></div>' +
    '<div class="tlist">' +
      '<div><b>' + due + '</b><span>לחזרה היום</span></div>' +
      '<div><b>' + fresh + '</b><span>' + (fem ? 'חדשות להיום' : 'חדשים להיום') + '</span></div>' +
    '</div>' +
    '<button class="btn wide" id="go"' + (list.length ? '' : ' disabled') + '>' + (!list.length ? 'אין ערכים בבחירה הזו' : drill ? 'תרגול הרשימה (' + todo + ')' : todo ? 'התחלת הלימוד של היום (' + todo + ')' : 'להמשיך ללמוד') + '</button>' +
    (rest ? '<p class="small muted" id="go-rest">' + rest + '</p>' : '') + '</div>' +
    HOME_TR + '<div id="lh-slot"></div>' +
    (list.length ? '<button class="pgcard" id="pg-open"><span class="pgcard-top"><b>ההתקדמות שלי</b><span>' + st.learned.toLocaleString('en-US') + ' מתוך ' + st.total.toLocaleString('en-US') + ' ידועים ‹</span></span>' +
    '<span class="bar">' + seg.map(s => s[1] ? '<i style="background:' + s[0] + ';width:' + (s[1] / st.total * 100) + '%"></i>' : '').join('') + '</span></button>' : '');
  const slot = ST.view.querySelector('#lh-slot'); slot.insertAdjacentHTML('beforebegin', holdHtml() + dailyCardHtml()); slot.remove(); bindDaily();
  const hp = $('hold-plus'); if (hp) hp.onclick = () => { if (SC.d1 < 157) { holdNext(); render(false); toast('אוחז עד דף ' + hebNum(SC.d1)); } };
  const ho = $('hold-open'); if (ho) ho.onclick = () => openPrep();
  const pd = $('prep-d'); if (pd) pd.onchange = () => { setPrepDaf(+pd.value); save(); };
  const pgo = $('prep-go'); if (pgo) pgo.onclick = () => { const d = pd ? +pd.value : prepDaf(); track('prep_open', { daf: d, scope: SC.by }); openPrep(d); };
  shieldNotice(); backupNote();
  ST.view.insertAdjacentHTML('beforeend', installHtml()); bindInstall();
  /* a real link to about.html in the rendered home screen, for new and returning users and for search engines */
  ST.view.insertAdjacentHTML('beforeend', '<p class="small muted credit about-foot" id="about-foot"><a href="/about.html">אודות פשיטא ושאלות נפוצות</a></p>');
  /* 1.18.5: a short, folded "what is Pshita" under the about link, the same text as the static one in index.html, so the
     rendered home page holds real text for search engines (Search Console: crawled, currently not indexed) */
  ST.view.insertAdjacentHTML('beforeend', HOME_ABOUT);
  bindHomeTr();
  $('go').onclick = () => startSession();
  $('sc-open').onclick = () => openScope(renderLearn);
  $('learn-help').onclick = openLearnHelp;
  const pg = $('pg-open'); if (pg) pg.onclick = () => openMyProgress();
}
function buildQueue(kind) {
  const list = scopeItems();
  if (kind === 'more') return freshList(10).map(e => ({ e, isNew: true }));
  if (kind === 'free') {
    const seen = list.filter(e => S.prog[pid(e)]).sort((x, y) => (S.prog[pid(x)].b - S.prog[pid(y)].b) || (S.prog[pid(y)].x - S.prog[pid(x)].x));
    return shuffle(seen.slice(0, 20)).map(e => ({ e, isNew: false }));
  }
  if (drillScope()) return shuffle(list).slice(0, 40).map(e => ({ e, isNew: false }));
  /* shuffled first, so that entries as urgent as each other come in another order each time */
  const room = Math.max(0, S.settings.newPerDay - newToday()), r = dayRound(shuffle(list.filter(isDue).concat(extraDue(list))), freshList(room), e => S.prog[pid(e)], today(), window.FSRS || null);
  return r.due.map(e => ({ e, isNew: false })).concat(r.fresh.map(e => ({ e, isNew: true })));
}
function startSession(kind, list) {
  const q = groupQueue(list || buildQueue(kind));
  if (!q.length) {
    if (kind) { toast(kind === 'free' ? 'עוד לא למדת ערכים מהבחירה הזו' : 'כל הערכים בבחירה הזו כבר נלמדו'); return; }
    if (drillScope()) { toast('הרשימה ריקה'); return; }
    nav('learn', 'more', R.sub === 'done' || R.sub === 'review'); return;
  }
  ST.session = { kind: kind || (drillScope() ? 'free' : 'due'), queue: q, pos: 0, right: 0, wrong: 0, stage: 'ask', picked: null, mode: null, q: null, missed: [], review: null, list: list ? q.map(x => x.e) : null };
  nav('learn', 'session', R.sub === 'more' || R.sub === 'done' || R.sub === 'review');
}
function renderMore() {
  const st = stats(scopeItems());
  ST.view.innerHTML = '<div class="result"><h2>סיימת את מה שתוכנן להיום</h2>' +
    '<p class="muted">אין כרגע ערכים לחזרה בבחירה הזו, והמכסה היומית של ערכים חדשים נוצלה. אפשר להמשיך בכל זאת.</p>' +
    '<button class="btn wide" id="more"' + (st.fresh ? '' : ' disabled') + '>עוד 10 ' + nounNew() + '</button>' +
    '<button class="btn ghost wide" id="free"' + (st.seen ? '' : ' disabled') + '>חזרה חופשית על מה שלמדתי</button>' +
    '<p class="small muted">בחזרה חופשית, תשובה נכונה לא משנה את לוח החזרות. טעות מחזירה את הערך להתחלה.</p>' +
    '<button class="link" id="back">חזרה</button></div>';
  $('more').onclick = () => startSession('more');
  $('free').onclick = () => startSession('free');
  $('back').onclick = goBack;
}
/* how a review is asked, by the setting "אופן התרגול בלימוד" (S.settings.smode): 'mix' (the default) by the FSRS
   stability, below 3 days four answers to pick from and from 3 days a turned card; 'flip' always a turned card;
   'mcq' always four answers. In 'mix' a card one step before known with no free recall yet is turned, so the step can be taken */
const SMODES = ['mix', 'flip', 'mcq'], MIX_S = 3;
function studyMode() { return SMODES.indexOf(S.settings.smode) >= 0 ? S.settings.smode : 'mix'; }
function planMode(item) {
  if (item.isNew) return 'intro';
  const m = studyMode(); if (m !== 'mix') return m;
  const p = S.prog[pid(item.e)]; if (!p) return 'mcq';
  if (!p.fr && p.b < KNOWN_BOX && (p.b >= KNOWN_BOX - 1 || (p.r || 0) >= KNOWN_RUN - 1)) return 'flip';
  fsrsOf(p);
  return (p.s > 0 ? p.s : INTERVALS[Math.min(6, p.b | 0)]) >= MIX_S ? 'flip' : 'mcq';
}
function pickMode(item) { return { type: planMode(item) }; }
/* in 'mix' the round keeps one kind together: the turned cards first, then the questions with four answers and the new entries */
function groupQueue(q) {
  if (studyMode() !== 'mix') return q;
  const rank = { flip: 0, mcq: 1, intro: 2 };
  return q.map((x, i) => [rank[planMode(x)], i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]);
}
/* where the round stands, by entries: a new word comes back after two cards to be asked, and that card is not one more of the round */
function roundPos(s) {
  const at = new Set(), all = new Set(); s.queue.forEach((x, i) => { all.add(x.e); if (i <= s.pos) at.add(x.e); });
  return at.size + ' מתוך ' + all.size;
}
/* what a swipe does on this card (2.0.6): a new entry is taken to study to either side, a question with four answers takes only the
   upward swipe, and one already answered takes none */
function swTip(type, stage, cn) {
  const t = type === 'flip' ? 'החלקה ימינה: זוכר. שמאלה: לחזרה. למעלה: כבר מכיר' : type === 'intro' ? 'החלקה לצד: ללמוד ' + (cn ? 'אותו' : 'אותה') + '. למעלה: כבר מכיר'
    : stage === 'shown' ? '' : 'החלקה למעלה: כבר מכיר';
  return t ? '<p class="small muted center swtip">' + t + '</p>' : '';
}
function wordCls(t) { return 'word' + (t.length > 14 ? ' md' : ''); }
function renderSession() {
  const s = ST.session; turned();
  if (s.back) return renderBack();
  if (s.review) return renderSessionReview();
  const item = s.queue[s.pos];
  if (!item) {
    if (s.missed.length) { s.review = { qs: shuffle(s.missed).map(e => makeQ(e, false, null)), pos: 0, right: 0, stage: 'ask', picked: null }; ST.view.scrollTop = 0; return renderSessionReview(); }
    nav('learn', 'done', true); return;
  }
  const e = item.e, p = S.prog[pid(e)], cn = !!e.cn;
  if (!s.mode) {
    s.mode = pickMode(item);
    if (s.mode.type === 'mcq') s.q = makeQ(e, !!(p && p.b >= 3), null);
    if (s.mode.type === 'flip') s.rev = !!(p && p.b >= 2 && Math.random() < 0.4) && canAsk(e);
  }
  const m = s.mode; let inner = '';
  if (m.type === 'intro') {
    inner = cn
      ? '<span class="tag">מושג חדש, ' + esc(TOPICS[e.t]) + '</span><div class="' + wordCls(e.w) + '">' + esc(e.w) + '</div><div class="answer">' + esc(e.s) + '</div>' + explainHtml(e) +
        '<div class="two"><button class="btn ghost" id="known">כבר מכיר ✓</button><button class="btn" id="learn">ללמוד אותו</button></div>'
      : '<span class="tag">מילה חדשה</span><div class="' + wordCls(e.w) + '">' + vw(e, true) + '</div>' +
        ansHtml(e, 'he') + (e.v.length ? '<span class="src">' + esc(altLine(e)) + '</span>' : '') + srcHtml(e) + exHtml(e, 2) +
        '<div class="two"><button class="btn ghost" id="known">כבר מכיר ✓</button><button class="btn" id="learn">ללמוד אותה</button></div>';
  } else if (m.type === 'flip') {
    const asked = askOf(e);
    const front = s.rev ? '<span class="tag">' + (cn ? 'איזה מושג מתאים להגדרה?' : 'איזו מילה מתאימה לפירוש?') + '</span><div class="' + revCls(asked) + '">' + esc(asked) + '</div>'
                        : '<span class="tag">' + (cn ? 'מה פירוש המושג?' : 'מה הפירוש?') + '</span><div class="' + wordCls(e.w) + '">' + vw(e, true) + '</div>';
    const back = cn ? '<div class="answer">' + (s.rev ? '<span class="word md">' + esc(e.w) + '</span>' : esc(e.s)) + '</div>' + explainHtml(e)
                    : ansHtml(e, s.rev ? 'w' : 'he') + srcHtml(e) + exHtml(e, 2);
    inner = front + (s.stage === 'ask' ? '<button class="btn wide" id="show">הצגת התשובה</button>'
      : back + '<div class="two"><button class="btn bad" id="no">לא ידעתי</button><button class="btn good" id="yes">ידעתי</button></div>') +
      '<div class="knownrow"><button class="link" id="known">כבר מכיר ✓</button></div>';
  } else {
    const shown = s.stage === 'shown';
    inner = promptHtml(s.q, true) + optionsHtml(s.q, shown, s.picked, true) + (shown ? afterHtml(e) + '<button class="btn wide" id="next">הבא</button>' : '<div class="knownrow"><button class="link" id="known">כבר מכיר ✓</button></div>');
  }
  ST.view.innerHTML = '<div class="row between"><span class="small muted">' + roundPos(s) + (p ? ' · שלב ' + p.b + ' מתוך 6' : '') + '</span>' + headActs(s.last && s.last.pos < s.pos) + '</div>' +
    '<div class="progress"><i style="width:' + Math.round(s.pos / s.queue.length * 100) + '%"></i></div><section class="card" id="lcard">' + inner + '<i class="swhint"></i></section>' +
    swTip(m.type, s.stage, cn);
  bindHead();
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; }, act = how => () => { answer(item, how); advance(); };
  ['known', 'learn', 'yes', 'no'].forEach(how => on(how, act(how)));
  on('show', () => { s.stage = 'shown'; renderSession(); });
  on('next', advance);
  ST.view.querySelectorAll('.opt').forEach(b => { b.onclick = () => { answer(item, s.q.opts[+b.dataset.i] === e ? 'yes' : 'no'); s.picked = +b.dataset.i; s.stage = 'shown'; renderSession(); }; });
  /* the card follows the thumb. Right: remembered; left: back for review; up: already known. A question with four answers
     takes only the upward gesture, and one already answered takes none */
  const side = how => m.type === 'intro' ? act('learn') : m.type === 'flip' ? act(how) : null, acts = { known: act('known'), yes: side('yes'), no: side('no') };
  /* answered: the card lets go of touch altogether, and the screen scrolls so "הבא" is in sight above the tab bar (1.10.2) */
  if (m.type === 'mcq' && s.stage === 'shown') { $('lcard').classList.add('free'); keepNext(); return; }
  keepNext(); cardSwipe($('lcard'), acts, m.type === 'intro' ? { yes: 'ללמוד', no: 'ללמוד' } : null);
}
/* an answered card: "הבא" scrolled into sight (again once the context sentence arrives and makes the card taller) */
function keepNext() {
  const nx = document.querySelector('#lcard.free #next'); if (nx && nx.scrollIntoView) { nx.scrollIntoView({ block: 'nearest' }); return; }
  /* a turned card (2.1.0): its two answers too, as long as the word itself stays on the screen; a longer card is left at its top */
  const yes = document.querySelector('#lcard #yes, #bcard #yes'), word = yes && yes.closest('.card').querySelector('.word'), pane = yes && yes.closest('.panel'), bar = document.getElementById('tabs'); if (!pane || !word || !bar) return;
  const foot = bar.getBoundingClientRect(), y = yes.getBoundingClientRect(), need = y.bottom + 8 - (foot.top > y.top - 200 && foot.top > 200 ? foot.top : innerHeight), room = word.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8;
  if (need > 0 && need <= room) pane.scrollTop += need;
}
function cardSwipe(card, acts, label) {
  if (!card) return;
  const hint = card.querySelector('.swhint'), LABEL = Object.assign({ yes: 'זוכר', no: 'לחזרה', known: 'כבר מכיר ✓' }, label);
  /* the card takes horizontal moves only (touch-action: pan-y), so the screen always scrolls up and down under the thumb.
     A move that scrolled the screen is a scroll, never "כבר מכיר" (1.10.2) */
  const pane = card.closest('.panel') || document.scrollingElement;
  let x0 = 0, y0 = 0, dx = 0, dy = 0, on = false, kind = null, st0 = 0, gone = false;   /* gone: the card was answered and is on its way out */
  const scrolled = () => Math.abs(pane.scrollTop - st0) > 2;
  const which = () => scrolled() ? null : (-dy > 70 && -dy > Math.abs(dx)) ? 'known' : dx > 80 ? 'yes' : dx < -80 ? 'no' : null;
  card.addEventListener('touchstart', ev => { if (gone || turning() || ev.touches.length !== 1 || ev.target.closest('button,a,input')) return; const t = ev.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = dy = 0; st0 = pane.scrollTop; on = true; card.classList.add('drag'); }, { passive: true });
  card.addEventListener('touchmove', ev => {
    if (!on) return; const t = ev.touches[0]; dx = t.clientX - x0; dy = t.clientY - y0;
    if (scrolled()) { dx = dy = 0; }
    /* in a right-to-left page a move to the right is positive dx all the same */
    card.style.transform = 'translate(' + dx * 0.6 + 'px,' + Math.min(0, dy) * 0.6 + 'px) rotate(' + dx / 40 + 'deg)';
    kind = which(); if (kind && !acts[kind]) kind = null;
    hint.className = 'swhint' + (kind ? ' ' + kind : ''); hint.textContent = kind ? LABEL[kind] : ''; hint.style.opacity = kind ? 1 : Math.min(1, Math.max(Math.abs(dx), -dy) / 120) * 0.4;
  }, { passive: true });
  const end = () => {
    if (!on) return; on = false; card.classList.remove('drag');
    const k = which(), fn = k && acts[k];
    if (fn) { gone = true; turned(); card.classList.add('fly'); card.style.transform = k === 'known' ? 'translateY(-120%)' : 'translateX(' + (k === 'yes' ? 120 : -120) + '%)'; card.style.opacity = 0; setTimeout(fn, 170); }
    else { card.classList.add('fly'); card.style.transform = ''; hint.style.opacity = 0; setTimeout(() => card.classList.remove('fly'), 200); }
  };
  card.addEventListener('touchend', end); card.addEventListener('touchcancel', end);
}
/* a new entry marked "כבר מכיר" in a round of the day: the next new entry of the order joins the end of the round, up to a full round */
function topUpNew() {
  const s = ST.session; if (!s || s.kind === 'free' || s.kind === 'prep' || drillScope()) return;
  const inQ = new Set(s.queue.map(x => x.e)); if (s.kind === 'due' && inQ.size >= ROUND) return;   /* a full round: it waits for the next one */
  const next = orderedScope().find(e => !S.prog[pid(e)] && !inQ.has(e));
  if (next) s.queue.push({ e: next, isNew: true });
}
/* one answer: "כבר מכיר", "ללמוד", or known and not known. What stood before it is kept in s.last, for "הקודם" (renderBack) */
function answer(item, how) {
  const s = ST.session, type = s.mode.type;
  s.last = { item, how, type, pos: s.pos, queue: s.queue.slice(), right: s.right, wrong: s.wrong, missed: s.missed.slice(), was: answerOf(S, pid(item.e)) };
  give(item, how, type);
}
function give(item, how, type) {
  const e = item.e, last = ST.session.last;
  if (how === 'known') { markKnown(e); if (item.isNew) topUpNew(); }
  else if (how === 'learn') { const t = today(); S.prog[pid(e)] = { b: 0, d: t, n: 0, x: 0, f: t }; save(); requeue(item, 2); }
  else apply(item, how === 'yes', type === 'flip');
  last.was.after = answerOf(S, pid(e)).prog;
}
/* "הקודם" (owner, 28.12.2026): the card before, with its answer open. "המשך" goes on and changes nothing; another answer takes the place
   of the first (takeBack in core.js): the entry, the queue and the counts go back to what they were, and it is given again.
   One step back. It lives in the round only, so after a reload the first answer simply stands */
function headActs(prev) {
  return '<span class="shead">' + (prev ? '<button class="link" id="prev" aria-label="חזרה לכרטיס הקודם">הקודם</button>' : '') + '<button class="link" id="quit">סיום</button></span>';
}
function bindHead() {
  $('quit').onclick = () => nav('learn', 'done', true);
  const p = $('prev'); if (p) p.onclick = goPrev;
}
function goPrev() { const s = ST.session; s.back = true; ST.view.scrollTop = 0; track('study_back', {}); if (R.sub === 'session') renderSession(); else nav('learn', 'session', true); }
const SAID = { yes: 'סימנת: ידעתי', no: 'סימנת: לא ידעתי', known: 'סימנת: כבר מכיר', learn: 'בחרת: ללמוד' };
function renderBack() {
  const s = ST.session, L = s.last, e = L.item.e, cn = !!e.cn, said = L.type === 'mcq' && L.how === 'yes' ? 'ענית נכון' : L.type === 'mcq' && L.how === 'no' ? 'ענית לא נכון' : SAID[L.how];
  ST.view.innerHTML = '<div class="row between"><span class="small muted">הכרטיס הקודם</span><button class="link" id="fwd">המשך</button></div>' +
    '<div class="progress"><i style="width:' + Math.round(L.pos / L.queue.length * 100) + '%"></i></div><section class="card" id="bcard"><span class="tag" id="said">' + said + '</span><div class="' + wordCls(e.w) + '">' + vw(e, true) + '</div>' +
    (cn ? '<div class="answer">' + esc(e.s) + '</div>' + explainHtml(e) : ansHtml(e, 'he') + srcHtml(e) + exHtml(e, 2)) +
    (L.type === 'intro' ? '<div class="two"><button class="btn ghost" id="known">כבר מכיר ✓</button><button class="btn" id="learn">ללמוד ' + (cn ? 'אותו' : 'אותה') + '</button></div>'
      : '<div class="two"><button class="btn bad" id="no">לא ידעתי</button><button class="btn good" id="yes">ידעתי</button></div><div class="knownrow"><button class="link" id="known">כבר מכיר ✓</button></div>') + '</section>' +
    '<p class="small muted center">תשובה חדשה תחליף את הקודמת. "המשך" משאיר אותה כמו שהיא.</p>';
  keepNext(); $('fwd').onclick = () => { s.back = false; ST.view.scrollTop = 0; renderSession(); };
  ['known', 'learn', 'yes', 'no'].forEach(how => { const b = $(how); if (b) b.onclick = () => redo(how); });
}
function redo(how) {
  const s = ST.session, L = s.last; s.back = false; ST.view.scrollTop = 0;
  if (how !== L.how) {
    const cur = s.queue[s.pos];   /* the card that was open stays as it was, unless the new answer put another one in its place */
    pullTabs(); takeBack(S, L.was, Date.now());
    Object.assign(s, { queue: L.queue.slice(), pos: L.pos, right: L.right, wrong: L.wrong, missed: L.missed.slice(), review: null });
    give(L.item, how, L.type); L.how = how; s.pos++;
    if (s.queue[s.pos] !== cur) { s.mode = null; s.q = null; s.stage = 'ask'; s.picked = null; }
  }
  renderSession();
}
function apply(item, ok, recall) {
  const s = ST.session;
  noteAnswer(item.e, ok);
  if (!(s.kind === 'free' && ok)) grade(item.e, ok, recall); else save();
  if (ok) s.right++; else { s.wrong++; if (s.missed.indexOf(item.e) < 0) s.missed.push(item.e); }
}
/* the end of a round: what was marked as not known comes back once, as a question with four answers.
   This round is for practice only; the review schedule already counted the miss */
function renderSessionReview() {
  turned();
  const s = ST.session, r = s.review, q = r.qs[r.pos];
  if (!q) { nav('learn', 'done', true); return; }
  const shown = r.stage === 'shown';
  ST.view.innerHTML = '<div class="row between"><span class="small muted">חזרה על מה שלא ידעת: ' + (r.pos + 1) + ' מתוך ' + r.qs.length + '</span>' + headActs(s.last && !r.pos && !shown) + '</div>' +
    '<div class="progress"><i style="width:' + Math.round(r.pos / r.qs.length * 100) + '%"></i></div>' +
    '<section class="card">' + promptHtml(q, true) + optionsHtml(q, shown, r.picked, true) +
    (shown ? afterHtml(q.e) + '<button class="btn wide" id="next">' + (r.pos + 1 < r.qs.length ? 'הבא' : 'לסיכום') + '</button>' : '') + '</section>';
  bindHead();
  ST.view.querySelectorAll('.opt').forEach(b => { b.onclick = () => {
    s.last = null; r.picked = +b.dataset.i; r.stage = 'shown'; if (q.opts[r.picked] === q.e) r.right++;
    renderSessionReview();
    const ex = ST.view.querySelector('.explain, .answer'); if (ex && ex.scrollIntoView) ex.scrollIntoView({ block: 'nearest' });
  }; });
  const nx = $('next'); if (nx) nx.onclick = () => { r.pos++; r.stage = 'ask'; r.picked = null; ST.view.scrollTop = 0; renderSessionReview(); };
}
function requeue(item, gap) { const s = ST.session; if (s.queue.length > 400) return; s.queue.splice(Math.min(s.pos + 1 + gap, s.queue.length), 0, { e: item.e, isNew: false }); }
function advance() { const s = ST.session; s.pos++; s.mode = null; s.q = null; s.stage = 'ask'; s.picked = null; renderSession(); }
function renderSessionDone() {
  const s = ST.session, n = s.missed.length, r = s.review;
  /* the round of the day: what still waits today, and the button that goes on to it */
  const w = s.kind === 'due' && !drillScope() ? dayWait() : null, more = w && w.all;
  const pr = s.prep ? prepRound(...s.prep).left : 0;   /* page prep: words that were not begun yet */
  if (!s.tracked) { s.tracked = true; track('study_complete', { kind: s.kind, right: s.right, wrong: s.wrong, finished: !s.queue[s.pos] }); }
  ST.view.innerHTML = '<div class="result"><div class="big">' + s.right + '</div><p>תשובות נכונות, ' + s.wrong + ' טעויות</p>' +
    (r && r.pos ? '<p class="small">בחזרה בסוף הסבב: ' + r.right + ' נכונות מתוך ' + Math.min(r.pos, r.qs.length) + '.</p>' : '') +
    (n ? '<p class="muted small">ערכים שטעית בהם יחזרו בסבבים הבאים, ונכנסו לרשימת הטעויות החוזרות.</p>' : '') +
    (more ? '<p id="done-rest">' + (w.due && w.fresh ? 'נשארו להיום ' + w.all + ': ' + w.due + ' לחזרה ו־' + w.fresh + ' חדשים' :
      w.all === 1 ? 'נשאר להיום עוד ערך אחד' : 'נשארו להיום עוד ' + w.all + ' ערכים') + '.</p>' : '') +
    (s.last && !s.queue[s.pos] ? '<button class="link" id="prev">חזרה לכרטיס האחרון</button>' : '') +
    doneButtons(pr ? 'להמשך ההכנה (' + pr + ')' : more ? 'לסבב הבא (' + w.round + ')' : 'עוד סיבוב', n) + '<button class="link" id="home">חזרה למסך הלימוד</button></div>';
  $('again').onclick = () => { if (pr) { startPrep(...s.prep); return; } if (s.list) { startSession(s.kind, s.list.map(e => ({ e, isNew: !S.prog[pid(e)] }))); return; } const k = s.kind === 'due' ? undefined : s.kind; startSession(k); };
  const mb = $('mist'); if (mb) mb.onclick = () => nav('learn', 'review');
  const pv = $('prev'); if (pv) pv.onclick = goPrev;
  $('home').onclick = () => { ST.session = null; goBack(); };
}
function renderLearnReview() {
  const ms = ST.session.missed;
  ST.view.innerHTML = '<div class="row between"><h2>הטעויות בסבב</h2><button class="link" id="back">חזרה</button></div>' + reviewHtml(ms.map(e => ({ e }))) +
    '<button class="btn wide" id="drill">חידון קצר על הטעויות האלה</button>';
  $('back').onclick = goBack;
  $('drill').onclick = () => drillOn(ms);
}
/* the two buttons that close every round: another round on top, and the mistakes under it */
function doneButtons(againLabel, n) {
  return '<button class="btn wide" id="again">' + againLabel + '</button>' +
    (n ? '<button class="btn ghost wide" id="mist">מעבר על הטעויות (' + n + ')</button>' : '<p class="muted small">בלי טעויות בסיבוב הזה.</p>');
}
function reviewHtml(ms) {
  return '<div class="review">' + ms.map(m => '<div><b>' + esc(m.e.w) + '</b><br><span>' + esc(m.e.cn ? m.e.s : strokes(mainTxt(m.e))) + '</span>' +
    (m.picked ? '<br><span class="small muted">בחרת: ' + esc(m.e.cn ? m.picked : strokes(m.picked)) + '</span>' : '') +
    '<br><span class="src">' + esc(m.e.cn ? cSource(m.e) : countLine(m.e) + ' · לראשונה ב' + dafName(m.e.a)) + '</span></div>').join('') + '</div>';
}

/* ---------- "ההתקדמות שלי" (1.13): what is known of the entries of the chosen store (CORE_N), the streaks and the bests, and a
   bar for each of the 24 chapters; a chapter opens its words, with a round of them. Everything is read from the state that
   is already kept (S.prog, S.settings, S.best); nothing new is stored but the list of study days ---------- */
function coreOf(list) {
  let known = 0, learning = 0; list.forEach(e => { const p = S.prog[pid(e)]; if (!p) return; if (isKnown(e)) known++; else learning++; });
  return { known, learning, fresh: list.length - known - learning, total: list.length };
}
function dayNum(s) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000) : null; }
function bestRun(list) { return dayRuns((list || []).map(dayNum).filter(Number.isInteger)).best; }
function openMyProgress() {
  const core = CORE, c = coreOf(core), sd = dayRuns(studyDays()), B = S.best || {};
  const xi = streakInfo(S.settings.xwDays), wi = streakInfo(S.settings.wdDays), xb = bestRun(S.settings.xwDays), wb = bestRun(S.settings.wdDays);
  const pc = n => (c.total ? n / c.total * 100 : 0).toFixed(1);
  const days = n => n === 1 ? 'יום אחד' : n + ' ימים';
  const line = (name, val, sub) => '<div class="mprow"><span>' + name + '</span><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  const none = '<i class="mpnone">עוד אין</i>';
  const pkRows = PEREKS.map((pk, k) => {
    const l = core.filter(e => e.pk === k); if (!l.length) return '';
    const r = coreOf(l), w = r.known / r.total * 100;
    return '<button class="mppk" data-pk="' + k + '"><span class="mpn">' + ordPk(k) + '. ' + esc(pk[0]) + '</span><b>' + r.known + '/' + r.total + '</b>' +
      '<i class="pbar"><i style="width:' + w.toFixed(1) + '%"></i></i></button>';
  }).join('');
  openSheet('<div class="row between shead" id="mp-head"><h2>ההתקדמות שלי</h2><button class="link" id="mp-close">סגירה</button></div>' +
    '<section class="mpsec"><h3>מילות הליבה</h3><p class="small muted">מתוך ' + c.total.toLocaleString('en-US') + ' המילים והביטויים של המאגר הנבחר</p>' +
      '<div class="mptiles"><div class="t-k"><b>' + c.known + '</b><span>בשליטה</span></div><div class="t-l"><b>' + c.learning + '</b><span>בלמידה</span></div><div class="t-n"><b>' + c.fresh + '</b><span>חדשות</span></div></div>' +
      '<div class="bar mpbar"><i style="background:var(--good);width:' + pc(c.known) + '%"></i><i style="background:var(--gold);width:' + pc(c.learning) + '%"></i></div></section>' +
    '<section class="mpsec"><h3>רצפים ושיאים</h3>' +
      line('ימי לימוד ברצף', sd.cur ? days(sd.cur) : none, sd.best ? 'שיא: ' + days(sd.best) : '') +
      line('התשחץ היומי', xi.n ? 'רצף ' + days(xi.n) : none, xb ? 'שיא: ' + days(xb) : '') +
      line('הוורדל', wi.n ? 'רצף ' + days(wi.n) : none, wb ? 'שיא: ' + days(wb) : '') +
      line('איפה בגמרא?', Number.isInteger(B.locN) ? B.locN.toLocaleString('en-US') + '/1,000' : none) +
      line('התאמת זוגות', B.match ? B.match + ' שנ׳' : none) +
      line('אתגר 30 שניות', B.blitz30 ? String(B.blitz30) : none) +
      line('השלמת ביטויים', B.fill ? B.fill + '/10' : none) + '</section>' +
    '<section class="mpsec"><h3>לפי פרקים</h3><p class="small muted">כמה ממילות הליבה של כל פרק כבר בשליטה. כל מילה נספרת בפרק שבו היא מופיעה לראשונה. לחיצה על פרק פותחת את המילים שלו.</p>' +
      '<div class="mppks">' + pkRows + '</div></section>' +
    '<button class="btn line wide" id="mp-more">פירוט מלא, גם למושגים ולנושאים</button>');
  $('mp-close').onclick = closeSheet;
  $('mp-more').onclick = () => openProgress();
  document.querySelectorAll('#sheet-host .mppk').forEach(b => { b.onclick = () => openPkWords(+b.dataset.pk); });
  track('my_progress');
}
/* the words of one chapter: known, being learned and new, and a round of them (the range of "מה מתרגלים" moves to the chapter) */
function openPkWords(k) {
  const l = CORE.filter(e => e.pk === k), r = coreOf(l);
  const mark = e => isKnown(e) ? '<i class="mk k" aria-label="בשליטה">✓</i>' : S.prog[pid(e)] ? '<i class="mk l" aria-label="בלמידה">•</i>' : '<i class="mk n" aria-label="חדשה"></i>';
  openSheet('<div class="row between shead" id="mpk-head"><h2>פרק ' + ordPk(k) + ': ' + esc(PEREKS[k][0]) + '</h2><button class="link" id="mpk-back">חזרה</button></div>' +
    '<p class="small muted">' + r.known + ' בשליטה, ' + r.learning + ' בלמידה, ' + r.fresh + ' חדשות</p>' +
    '<button class="btn wide" id="mpk-go">תרגול מילות הפרק</button>' +
    '<div class="review prep mpwords">' + l.map(e => '<div>' + mark(e) + '<b>' + vw(e) + '</b><span class="pg">' + esc(glossTxt(e)) + '</span></div>').join('') + '</div>', false, null, () => openMyProgress());
  $('mpk-back').onclick = () => openMyProgress();
  $('mpk-go').onclick = () => { closeSheet(); SC.kind = 'words'; SC.by = 'perek'; SC.pereks = [k]; saveSc(); track('my_progress_chapter', { pk: k + 1 }); startSession(); };
}

export { bindDaily, dailyCardHtml, prepAt, dayOf, doneButtons, gem, openMyProgress, groupQueue, holdLabel, keepNext, openPrep, pickMode, planMode, renderLearn, renderLearnReview, renderMore, renderSession, renderSessionDone, reviewHtml, studyMode, xwStreak, xwStreakInfo };
