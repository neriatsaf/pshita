/* פשיטא: the entry point (index.html loads it as a module): navigation between the tabs, the offline cache and the
   update bar, adding to the home screen, and the boot. It imports every other module */
import './settings.js';   /* first: keeps the modules running in order */
import { answerInGloss, rootLeak } from './rules.js';
import { nkWait, nkText, $, BETA, BYID, CN, D, KEY, NATIVE, PANEL, RAIL, S, SC, ST, STANDALONE, SYNC, VERSION, WDN, XWD, exHtml, getGlossForMode, grade, isKnown, lazyHas, load, markKnown, need, newToday, pid, pullTabs, restoreSc, save, short, shuffle, stopTimers, studyOk, toast, today, track, turning, ver } from './state.js';
import { groupQueue, holdLabel, openPrep, pickMode, planMode, renderLearn, renderLearnReview, renderMore, renderSession, renderSessionDone, studyMode } from './learn.js';
import { renderDict } from './dict.js';
import { quizItems, renderQuiz, renderQuizDone, renderQuizReview, renderQuizSetup, restoreTq, startDaily } from './quiz.js';
import { gamePool, renderBlitz, renderFill, renderGames, renderMatch } from './games.js';
import { LOC_CHAL, dafPts, locLink, locSeedOf, locShareText, openLocChallenge, pkDafs, renderGameOver, renderLoc, renderLocIntro, renderLocOver } from './locator.js';
import { BK, XKEY, XW_ALL, XW_TWO, archMax, startXWDaily, xwInit, lazyFor, openArchWD, openArchXW, openArchive, renderGameReview, renderXW, renderXWReview, renderXWSetup, restoreXw, xwCfg, xwDailyBoard, xwEdition, xwEntry, xwFromRefs, xwGame, xwJoin, xwLoad, xwOpen, xwOv, xwPaint, xwPool, xwSave, xwSrc, xwStale, xwStopClock, xwTry } from './xw.js';
import { WDC, backupDue, renderWordle, startWordle, streakInfo, streakOf, wdDict, wdJoin, wdScore, wdShareText, wdToday, wdValid } from './wordle.js';
import { applyBackup, applyLook, askPersist, backupText, closeSheet, idbCheck, iosHint, localDay, openSettings, openWelcome, plug, sheetOpen, syncPut, syncRedraw, syncReminder, syncState } from './settings.js';

/* ---------- navigation ---------- */
const TABS = ['learn', 'dict', 'quiz', 'games'];
let R = { tab: 'learn', sub: null };
/* ---------- layers: a sheet or a window over the screen ----------
   Each has an entry of its own in the history, so "חזרה" of the browser or of the phone closes it and leaves the screen behind it
   as it was. Closed by a button, its entry is taken back (history.back), which ends only a moment later: whatever touches
   the history until then waits in later (hist). layers holds how each one closes */
const layers = [], later = [];
let popping = 0;
function hist(fn) { if (popping) later.push(fn); else try { fn(); } catch (e) { /* history unavailable */ } }
function popped() { clearTimeout(popping); popping = 0; while (later.length && !popping) hist(later.shift()); }
/* the timer: a browser that never answers must not hold back the entries after it */
function popBack(n) { popping = setTimeout(popped, 600); try { history.go(-n); } catch (e) { popped(); } }
function layerOn(close) { layers.push(close); const n = layers.length; hist(() => history.pushState(Object.assign({}, history.state, { layer: n }), '')); }
function layerOff() { if (!layers.length) return; layers.pop(); hist(() => popBack(1)); }
/* up: how many entries back the home screen stands (0 on it, none when it is not behind). A quiz left in the middle by a tab stays
   in the history between them, and one step back from "משחקים" to "לימוד" used to land on it (2.0.6) */
function entry(to, add) { const was = history.state && history.state.up, up = to.tab === 'learn' && !to.sub ? 0 : was === undefined || was === null ? null : was + add; return Object.assign({}, to, { up }); }
function nav(tab, sub, replace, keep) {
  stopTimers();
  const next = { tab, sub: sub || null };
  const top = !R.sub && !next.sub, from = history.state && history.state.tab, up = history.state && history.state.up;
  if (top && !replace && next.tab === 'learn' && from && from !== 'learn' && up) { hist(() => history.go(-up)); return; }
  R = next;
  hist(() => { const same = replace || (top && from && from !== 'learn'); history[same ? 'replaceState' : 'pushState'](entry(next, same ? 0 : 1), ''); });
  render(keep);
}
function goBack() { hist(() => { if (history.length > 1) history.back(); else nav('learn', null, true); }); }
window.addEventListener('popstate', ev => {
  if (popping) { popped(); return; }
  const to = ev.state && ev.state.tab ? { tab: ev.state.tab, sub: ev.state.sub || null } : { tab: 'learn', sub: null }, n = (ev.state && ev.state.layer) || 0;
  /* "חזרה" with a sheet or a window open closes it, and the screen stays; "קדימה" to one that was closed does nothing */
  const over = layers.length > n || n > 0;
  while (layers.length > n) layers.pop()();
  if (over && to.tab === R.tab && to.sub === R.sub) return;
  stopTimers(); if (sheetOpen) closeSheet();
  const was = R; R = to;
  render(!was.sub && !R.sub && was.tab !== R.tab);
});
/* what each panel shows now: the value of ver when it was drawn, and the inner screen if any */
const drawn = {};
/* what a screen shows while its files load (1.16.1): the Wordle its empty board, the daily crossword a clean loading state
   with its way back, any other screen "טוען..." */
function waitPaint(tab, sub) {
  if (tab === 'games' && sub === 'wordle') { renderWordle(true); return; }
  if (tab === 'xw' && sub === 'board') {
    ST.view.innerHTML = '<div class="row between"><b>תשחץ #' + xwEdition(localDay()) + '</b><button class="link" id="quit">חזרה</button></div><p class="loading">טוען את הלוח...</p>';
    $('quit').onclick = goBack; return;
  }
  ST.view.innerHTML = '<p class="loading">טוען...</p>';
}
function fresh(tab) { const d = drawn[tab]; return !!d && d.ver === ver && !d.sub && d.day === localDay(); }
function paint(tab) {
  const keepView = ST.view, sub = tab === R.tab ? R.sub : null;
  ST.view = PANEL[tab]; ST.view.className = 'panel'; ST.view.style.paddingBottom = '';
  const req = lazyFor(tab, sub);
  if (!lazyHas(req)) {
    try { waitPaint(tab, sub); } catch (e) { ST.view.innerHTML = '<p class="loading">טוען...</p>'; }
    delete drawn[tab]; ST.view = keepView;
    need(req, tab === R.tab ? 'high' : '').then(() => { if (!drawn[tab] || drawn[tab].ver !== ver) { if (tab === R.tab) render(false); else paint(tab); } },
      () => {
        PANEL[tab].innerHTML = '<p class="loading">לא הצלחתי לטעון את הנתונים. בדקו את החיבור לרשת ונסו שוב.</p>' + (sub ? '<button class="btn line wide" id="lz-back">חזרה</button>' : '');
        const bk = PANEL[tab].querySelector('#lz-back'); if (bk) bk.onclick = goBack;
      });
    return;
  }
  try {
    if (tab === 'dict') renderDict();
    else if (tab === 'quiz') { if (sub === 'run' && ST.quiz) renderQuiz(); else if (sub === 'done' && ST.quiz) renderQuizDone(); else if (sub === 'review' && ST.quiz) renderQuizReview(); else renderQuizSetup(); }
    else if (tab === 'xw') { if (sub === 'board' && ST.xg) renderXW(); else if (sub === 'board' && ST.xwWait) { startXWDaily(); if (!ST.xg) renderXWSetup(); } else if (sub === 'review' && ST.xg) renderXWReview(); else renderXWSetup(); }
    else if (tab === 'games') {
      if (sub === 'wordle') { if (!ST.wd || (!ST.wd.arch && ST.wd.day !== localDay())) ST.wd = wdToday(); if (ST.wd) renderWordle(); else renderGames(); }
      else if (sub === 'match' && ST.game) renderMatch();
      else if (sub === 'blitz' && ST.game) renderBlitz();
      else if (sub === 'fill' && ST.game) renderFill();
      else if (sub === 'locintro' || sub === 'locmode') renderLocIntro();
      else if (sub === 'loc' && ST.game && ST.game.type === 'loc') renderLoc();
      else if (sub === 'locover' && ST.game && ST.game.over && ST.game.type === 'loc') renderLocOver();
      else if (sub === 'over' && ST.game) renderGameOver();
      else if (sub === 'review' && ST.game) renderGameReview();
      else renderGames();
    }
    else if (sub === 'session' && ST.session) renderSession();
    else if (sub === 'done' && ST.session) renderSessionDone();
    else if (sub === 'review' && ST.session) renderLearnReview();
    else if (sub === 'more') renderMore();
    else renderLearn();
  } finally {
    drawn[tab] = { ver, sub: sub && R.tab === tab ? R.sub : null, day: localDay() };
    ST.view = tab === R.tab ? PANEL[tab] : keepView;
  }
}
/* keep: a plain move between two main screens, which keeps the panel as it is when nothing changed since it was drawn */
function render(keep) {
  if (R.tab === 'xw' && R.sub === 'board' && xwStale()) {
    xwStopClock(); ST.xg = null; R = { tab: 'learn', sub: null }; const home = R;
    hist(() => history.replaceState(entry(home, 0), ''));
    toast('התחיל יום חדש: הלוח היומי של היום מחכה'); keep = false;
  }
  const lit = R.tab === 'xw' ? 'games' : R.tab;   /* the crossword belongs to the games tab */
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === lit)));
  const from = shownTab;
  document.body.classList.toggle('xwmode', R.tab === 'xw' && R.sub === 'board');
  /* a screen with its own keyboard on the bottom edge (the crossword and the Wordle): the gold mark of the open tab would
     stick out from under the last row of keys, so it is not drawn there (reported 24.11.2026) */
  document.body.classList.toggle('kbmode', (R.tab === 'xw' && R.sub === 'board') || (R.tab === 'games' && R.sub === 'wordle'));
  if (!(R.tab === 'xw' && R.sub === 'board') && ST.xg && ST.xg.open) { ST.xg.open = false; xwSave(); }
  deepLeave();
  ST.view = PANEL[R.tab];
  if (!keep || !fresh(R.tab)) { paint(R.tab); if (!keep) ST.view.scrollTop = 0; }
  place(R.tab, !calm && from !== null && from !== R.tab);
  if (stale) { if (R.sub) updGone(); else setTimeout(takeNew, 0); }
}

/* moving between the four tabs: a tap or a sideways swipe slides the rail.
   The rail runs left to right in the order games, crossword, quiz, dictionary, learn, so the tab bar and the panels line up;
   each panel turns back to right to left inside. While a finger drags, the rail follows it with no transition */
const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rail = document.getElementById('rail'), railWrap = document.getElementById('rail-wrap');
/* the tab bar covers the bottom of every screen; its real height (a larger system font, the system's navigation bar) sets
   how much room the screens leave under their last item (--tabs-h), so nothing stays hidden behind it */
(function tabsHeight() {
  const bar = document.getElementById('tabs'); if (!bar) return;
  const set = () => { const h = Math.ceil(bar.getBoundingClientRect().height); if (h) document.documentElement.style.setProperty('--tabs-h', h + 'px'); };
  set(); window.addEventListener('resize', set); window.addEventListener('load', set);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(set);
  if (window.ResizeObserver) new ResizeObserver(set).observe(bar);
})();
/* the frame only clips the rail; if anything scrolls it (scrollIntoView, focus), put it back at once */
railWrap.addEventListener('scroll', () => { if (railWrap.scrollLeft || railWrap.scrollTop) { railWrap.scrollLeft = 0; railWrap.scrollTop = 0; } });
const EASE = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
let shownTab = null;
function railAt(tab, px) { return 'translate3d(calc(' + (-RAIL.indexOf(tab) * 100 / RAIL.length) + '% + ' + (px || 0) + 'px),0,0)'; }
function place(tab, animate) {
  rail.style.transition = animate ? EASE : 'none';
  rail.style.transform = railAt(tab, 0);
  if (shownTab !== tab) track('tab_switch', { tab_name: tab });
  shownTab = tab;
  RAIL.forEach(t => { const p = PANEL[t]; if (t === tab) { p.removeAttribute('inert'); p.removeAttribute('aria-hidden'); } else { p.setAttribute('inert', ''); p.setAttribute('aria-hidden', 'true'); } });
}
function turnTo(tab) {
  if (tab === R.tab && !R.sub) { place(tab, !calm); return; }
  nav(tab, null, !!R.sub, !R.sub);
}
railWrap.addEventListener('click', ev => { if (turning()) { ev.stopPropagation(); ev.preventDefault(); } }, true);
(function swipe() {
  let x0 = 0, y0 = 0, t0 = 0, dx = 0, active = false, tracking = false, blockClick = 0, target = null;
  const edge = 28;
  railWrap.addEventListener('touchstart', ev => {
    /* a swipe that never ended (the browser took the touch over) must not leave the rail between two screens */
    if (active) place(R.tab, false);
    tracking = false; active = false; dx = 0;
    if (R.sub || sheetOpen || ev.touches.length !== 1 || TABS.indexOf(R.tab) < 0) return;
    const t = ev.touches[0];
    if (t.clientX < edge || t.clientX > window.innerWidth - edge) return; /* leave the system back gesture alone */
    /* strips that scroll sideways themselves (the page picker) keep the swipe to themselves */
    if (ev.target.closest && ev.target.closest('.chips, .dpstrip, input, textarea, select')) return;
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); tracking = true;
  }, { passive: true });
  railWrap.addEventListener('touchmove', ev => {
    if (!tracking) return;
    const t = ev.touches[0]; dx = t.clientX - x0; const dy = t.clientY - y0;
    if (!active) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { tracking = false; return; }
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      active = true;
      const i = TABS.indexOf(R.tab);
      /* bring both neighbours up to date before they come into view */
      [TABS[i + 1], TABS[i - 1]].forEach(n => { if (n && !fresh(n)) paint(n); });
      rail.style.transition = 'none';
    }
    target = TABS[TABS.indexOf(R.tab) + (dx > 0 ? 1 : -1)] || null;
    rail.style.transform = railAt(R.tab, target ? dx : dx * 0.2);
  }, { passive: true });
  function end() {
    if (!tracking) return; tracking = false;
    if (!active) return; active = false; blockClick = Date.now();
    const fast = Math.abs(dx) > 40 && Math.abs(dx) / Math.max(1, Date.now() - t0) > 0.45;
    const far = Math.abs(dx) > Math.min(96, railWrap.clientWidth * 0.24);
    if (target && (far || fast)) turnTo(target); else place(R.tab, !calm);
  }
  railWrap.addEventListener('touchend', end, { passive: true });
  railWrap.addEventListener('touchcancel', end, { passive: true });
  railWrap.addEventListener('click', ev => { if (Date.now() - blockClick < 350) { ev.stopPropagation(); ev.preventDefault(); } }, true);
})();

/* ---------- the web version: offline cache and adding to the home screen ---------- */
/* fn after the page has loaded, wait ms more, and then when the browser is idle (at most 2 s later) */
function whenIdle(fn, wait) {
  const idle = () => setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(() => fn(), { timeout: 2000 }); else fn(); }, wait || 0);
  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
}
/* the offline cache in two steps (1.16.1, sw.js): everything a screen waits for on install, then the extras whose absence
   the app handles gracefully (big icons, context sentences, Hebrew guess words, the rectangular board's worker), when the
   page asks (once its own background load is done) or by themselves on an update. The worker fetches only what is missing */
function warmCache() {
  if (NATIVE || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.ready.then(reg => { if (reg.active) reg.active.postMessage({ type: 'warm' }); }).catch(() => { /* no offline cache */ });
}
let installEv = null;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IN_APP = /WhatsApp|FBAN|FBAV|Instagram|Line\/|; wv\)/.test(navigator.userAgent);
const IOS_OTHER = IOS && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
const INSTALL_HIDE = 'aramit-install-hide';
function installHidden() { try { return Date.now() < +(localStorage.getItem(INSTALL_HIDE) || 0); } catch (e) { return false; } }
/* shown only in a browser, never inside the Android app or once opened from the home screen, and not for 30 days after
   "סגירה". soft (1.15): the small form under the summary of a daily crossword or Wordle, with ids of its own so it never
   clashes with the card of the learning screen: the install button where the browser offers one, a link to the iPhone
   steps in Safari, and nothing at all elsewhere */
function installHtml(soft) {
  if (NATIVE || STANDALONE || installHidden()) return '';
  const p = soft ? 'ins-s' : 'ins';
  if (soft) {
    let how;
    if (installEv) how = '<button class="btn line wide" id="ins-s-go">התקנה למסך הבית</button>';
    else if (IOS && !IN_APP && !IOS_OTHER) how = '<button class="link" id="ins-s-ios">איך מוסיפים למסך הבית באייפון?</button>';
    else return '';
    return '<div class="install soft" id="install-s"><div class="row between"><b>משחקים כל יום? הוסיפו את פשיטא למסך הבית</b><button class="link" id="ins-s-x" aria-label="סגירה">סגירה</button></div>' + how + '</div>';
  }
  let how;
  if (installEv) how = '<button class="btn wide" id="' + p + '-go">התקנה כאפליקציה</button>';
  else if (IOS && (IN_APP || IOS_OTHER)) how = '<p class="small">באייפון: פתחו את הקישור בספארי, ושם: כפתור השיתוף ואז "הוסף למסך הבית".</p>';
  else if (IOS) how = '<p class="small">באייפון: כפתור השיתוף בתחתית ספארי, ואז "הוסף למסך הבית".</p>';
  else if (IN_APP) how = '<p class="small">פתחו את הקישור בדפדפן (בתפריט: פתיחה ב-Chrome), ושם בחרו "הוספה למסך הבית".</p>';
  else how = '<p class="small">בתפריט הדפדפן בחרו "הוספה למסך הבית" או "התקנת אפליקציה".</p>';
  return '<div class="install" id="install"><div class="row between"><b>הוסף כאפליקציה למסך הבית</b><button class="link" id="ins-x" aria-label="סגירה">סגירה</button></div>' +
    '<p class="small muted">כך היא נפתחת במסך מלא ועובדת גם בלי רשת.</p>' + how + '</div>';
}
function installGone() { document.querySelectorAll('.install').forEach(b => b.remove()); }
/* the browser's own install prompt, from the card, the summary or settings (where: which of them, for the measurement) */
function canInstall() { return !!installEv && !NATIVE && !STANDALONE; }
function promptInstall(where) {
  const ev = installEv; if (!ev) return;
  installEv = null; track('install_prompt_click', { where });
  ev.prompt(); ev.userChoice.then(c => { if (c && c.outcome === 'dismissed') track('install_dismiss', { where, how: 'prompt' }); installGone(); }).catch(() => { /* ignore */ });
}
function bindInstall(soft) {
  const p = soft ? 'ins-s' : 'ins', where = soft ? 'summary' : 'learn';
  const x = $(p + '-x'); if (x) x.onclick = () => { try { localStorage.setItem(INSTALL_HIDE, String(Date.now() + 30 * 86400000)); } catch (e) { /* ignore */ } track('install_dismiss', { where, how: 'close' }); installGone(); };
  const go = $(p + '-go'); if (go) go.onclick = () => promptInstall(where);
  const ios = $(p + '-ios'); if (ios) ios.onclick = () => { track('install_prompt_click', { where, how: 'ios' }); iosHint(true); };
}
/* a gentle cloud backup nudge on daily end screens when the reader has a streak of 2+ days and is not signed in */
const SYNC_NUDGE_HIDE = 'aramit-sync-nudge-hide';
function syncNudgeHidden() { try { return Date.now() < +(localStorage.getItem(SYNC_NUDGE_HIDE) || 0); } catch (e) { return false; } }
function syncNudgeHtml(streak, isDaily) {
  if (!isDaily || !(streak >= 2) || !SYNC || !SYNC.configured() || SYNC.status().user || syncNudgeHidden()) return '';
  return '<div class="sync-nudge" id="sync-nudge">' +
    '<p>' + streak + ' ימים ברצף! שמור על ההתקדמות והרצף בענן כדי שלא יאבדו</p>' +
    '<div class="sn-act"><button class="btn line sn-go" id="sn-go">גיבוי עם Google</button><button class="link sn-no" id="sn-no">לא עכשיו</button></div></div>';
}
function bindSyncNudge(game) {
  if (!$('sync-nudge')) return;
  const go = $('sn-go');
  if (go) go.onclick = () => {
    track('sync_nudge_click', { game });
    SYNC.signIn().then(ok => { if (ok) { track('sync_signin'); const b = $('sync-nudge'); if (b) b.remove(); } }, e => {
      if (e && (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request')) return;
      toast(e && e.code === 'offline' ? 'אין חיבור לרשת כרגע' : 'החיבור לגוגל לא הצליח');
    });
  };
  const no = $('sn-no');
  if (no) no.onclick = () => {
    try { localStorage.setItem(SYNC_NUDGE_HIDE, String(Date.now() + 30 * 86400000)); } catch (e) { /* ignore */ }
    track('sync_nudge_dismiss', { game });
    const b = $('sync-nudge'); if (b) b.remove();
  };
}
/* the bar "גרסה חדשה זמינה" (since 2.0.0 only when the page can't reload by itself, see takeNew) floats over the bottom of the screen: screens and open sheets get room under their content for
   it (body.has-upd and --upd-h in style.css), so it never hides the end of a sheet such as the version line of settings (1.10.2) */
function updBar(onTap) {
  document.body.insertAdjacentHTML('beforeend', '<button class="upd" id="upd" type="button">גרסה חדשה זמינה: לחצו לרענון</button>');
  const u = document.getElementById('upd'), fit = () => { if (u.isConnected) document.documentElement.style.setProperty('--upd-h', (u.offsetHeight + 12) + 'px'); };
  fit(); document.body.classList.add('has-upd'); window.addEventListener('resize', fit);
  u.onclick = onTap;
}
function updGone() { const u = document.getElementById('upd'); if (u) u.remove(); document.body.classList.remove('has-upd'); }
/* a new version loads by itself, with no tap (2.0.0, asked by the owner). Its worker has already taken over (sw.js), and this page
   goes on with the files of its own version until it reloads. It reloads on a main screen only: never in a round, a game, a
   board or over an open sheet, but as soon as the reader is back on a main screen (render), and not within two seconds of a tap
   or a key. An open card of the dictionary and text typed into a search or the translation box are left alone: then the bar offers it.
   UPD keeps the open tab over the reload, and the moment of the last one: a second within ten minutes waits for the bar, so a
   server that hands out two versions in turn can never make the page reload in a circle */
const UPD = 'pshita-upd', UPD_GAP = 600000;
let stale = false, lastAct = 0, takeTimer = 0;
const updRead = () => { try { return JSON.parse(sessionStorage.getItem(UPD) || '{}') || {}; } catch (e) { return {}; } };
function midRead() { const p = PANEL[R.tab]; return !!p.querySelector('.item.open') || [...p.querySelectorAll('input[type=search],input[type=text],input:not([type]),textarea')].some(x => x.value.trim()); }
function loadNew() { try { sessionStorage.setItem(UPD, JSON.stringify({ at: Date.now(), tab: R.tab })); } catch (e) { /* ignore */ } location.reload(); }
function takeNew() {
  clearTimeout(takeTimer);
  if (!stale || R.sub || sheetOpen) return;
  if (midRead() || Date.now() - (updRead().at || 0) < UPD_GAP) { if (!document.getElementById('upd')) updBar(loadNew); return; }
  const wait = 2000 - (Date.now() - lastAct);
  if (wait > 0) { takeTimer = setTimeout(takeNew, wait + 50); return; }
  loadNew();
}
if (!NATIVE) {
  window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installEv = ev; if (R.tab === 'learn' && !R.sub) { const keep = ST.view; ST.view = PANEL.learn; const b = $('install'); if (b) b.remove(); const af = $('about-foot'); if (af) af.insertAdjacentHTML('beforebegin', installHtml()); else PANEL.learn.insertAdjacentHTML('beforeend', installHtml()); bindInstall(); ST.view = keep; } });
  window.addEventListener('appinstalled', () => { track('appinstalled'); installGone(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let had = !!navigator.serviceWorker.controller;   /* the first worker of a first visit is no new version */
    /* registered once the page has loaded and the browser is idle (1.16.1), so its install never competes with the first
       screen or a first tap; the browser checks for a new version on every opening, on every return to the front (xw.js) and
       here once an hour while the app stays open */
    whenIdle(() => navigator.serviceWorker.register('sw.js').then(reg => {
      if (reg.waiting) reg.waiting.postMessage({ type: 'skip-waiting' });
      setInterval(() => { if (!document.hidden) reg.update().catch(() => { /* offline */ }); }, 3600000);
    }).catch(() => { /* no offline cache in this browser */ }), 0);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; takeNew(); } had = true; });
    document.addEventListener('visibilitychange', () => takeNew());
    ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { lastAct = Date.now(); }, { capture: true, passive: true }));
    ST.sheetClosed = () => setTimeout(takeNew, 300);
  }
}

/* a link from a shared result (1.18.2): ?wordle opens the daily Wordle, ?xw the daily crossword, at once, even on a first
   visit. The parameter stays in the address while that game is open, so the analytics read it and a reload keeps the reader
   in the game; it goes when the reader leaves for another tab or the home screen, and a first visitor meets the welcome on
   the home screen then */
const DEEP = /[?&]wordle\b/i.test(location.search) ? 'wordle' : /[?&]xw\b/i.test(location.search) ? 'crossword' : null;
let deepOn = false, deepWelcome = false;
function deepLeave() {
  if (deepOn && !(DEEP === 'wordle' ? R.tab === 'games' && R.sub === 'wordle' : R.tab === 'xw' && R.sub === 'board')) {
    deepOn = false;
    const q = location.search.slice(1).split('&').filter(p => p && !/^(wordle|xw)(=|$)/i.test(p)).join('&');
    hist(() => history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash));
  }
  if (deepWelcome && R.tab === 'learn' && !R.sub) {
    deepWelcome = false;
    setTimeout(() => { if (!S.onboarded && !sheetOpen && R.tab === 'learn' && !R.sub) openWelcome(0); }, 0);
  }
}

/* ---------- boot ---------- */
let lsEmpty = false; try { lsEmpty = localStorage.getItem(KEY) === null; } catch (e) { /* storage blocked */ }
load(); applyLook(); restoreSc(); restoreTq(); restoreXw();
if (BETA) { const h = document.querySelector('header h1'); if (h) { const sm = h.querySelector('small'); (sm || h).insertAdjacentHTML(sm ? 'beforebegin' : 'beforeend', '<span class="beta">BETA</span>'); } }
document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => turnTo(b.dataset.tab); });
$('btn-settings').onclick = () => openSettings();
$('btn-theme').onclick = () => {
  S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; save(); applyLook();
  if (R.tab === 'xw' && R.sub === 'board' && ST.xg) { ST.xg._fsAt = null; xwPaint(); }
};
/* after a new version loaded by itself: the same tab opens again, and a line says why the page blinked */
{ const u = updRead(); if (u.tab) {
  try { sessionStorage.setItem(UPD, JSON.stringify({ at: u.at })); } catch (e) { /* ignore */ }
  if (TABS.includes(u.tab) && !DEEP && !LOC_CHAL) R = { tab: u.tab, sub: null };
  setTimeout(() => toast('פשיטא התעדכנה לגרסה ' + VERSION), 600);
} }
/* a page loaded again while a sheet was open stands on the entry of that sheet: back to the entry of its screen first */
{ const n = history.state && history.state.layer; if (n) popBack(n); const first = R; hist(() => history.replaceState(entry(first, 0), '')); }
/* a link to a game (DEEP) draws the game first, not the home screen: no flash of the learning screen and no tab_switch to
   it; the home screen stays the history entry under the game, so "חזרה" leads there */
if (!DEEP || LOC_CHAL) render();
/* the other tabs are drawn when the browser is idle, not on the way to the first screen (1.16.1); a tab whose files are not
   in yet (the dictionary needs occ.js) waits for the background load, or is drawn when it is opened or swiped to */
const paintRest = () => TABS.forEach(t => { if (t !== R.tab && !fresh(t) && lazyHas(lazyFor(t, null))) paint(t); });
if ('requestIdleCallback' in window) requestIdleCallback(paintRest, { timeout: 1500 }); else setTimeout(paintRest, 300);
if (!S.onboarded && D.concat(CN).some(isKnown)) { S.onboarded = true; save(); }
/* a friend's challenge opens the game right away; a first visit sees the welcome on the next visit */
if (LOC_CHAL) openLocChallenge(LOC_CHAL);
else if (DEEP) {
  track('deep_link_open', { game: DEEP, new_user: S.onboarded ? 0 : 1 });
  deepOn = true; deepWelcome = !S.onboarded; if (DEEP === 'wordle') startWordle(); else startXWDaily();
  if (R.tab === 'learn' && !R.sub) render();   /* the game could not open (no board for today): the home screen, the address cleaned, a first visit welcomed */
}
else if (!S.onboarded) openWelcome(0);
else if (/"open":true/.test((() => { try { return localStorage.getItem(XKEY) || ''; } catch (e) { return ''; } })())) need(XWD, 'high').then(() => { const sv = xwLoad(); if (sv && sv.open && !R.sub && !sheetOpen) { ST.xg = sv; nav('xw', 'board'); } });
/* the files of the main screens load in the background, in two steps (1.16.1), at a low priority so a tap's file goes first:
   1. right after the page has loaded, the Wordle's two small files (daily-boards.js, wdclues.js: about 18 KB, almost no
      work for the processor), so the daily Wordle and the board count open at once;
   2. after 6 seconds, the rest (occ.js, prep.js, bank.js, xwclues.js), then the other tabs and the word pools of the personal
      crossword (xwInit) each on its own idle moment, outside Lighthouse's TBT window, and then the rest of the offline cache.
   A tap before that loads what it needs right away (lazyWait, paint) */
const idleDo = fn => { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 3000 }); else setTimeout(fn, 200); };
/* a scope of chapters or pages (SC.by) counts every place a word appears, so occ.js comes in this first step too */
whenIdle(() => need(WDN.concat(SC.by === 'perek' || SC.by === 'daf' ? ['occ'] : []), 'low').catch(() => { /* offline before the first visit ended */ }), 0);
whenIdle(nkWait, 6000);
whenIdle(() => need(['occ', 'prep', 'bank', 'xwclues'], 'low').then(() => {
  if (!R.sub && !sheetOpen && !(drawn[R.tab] && drawn[R.tab].ver === ver)) render(false);
  idleDo(() => { paintRest(); idleDo(() => { xwInit(); warmCache(); }); });
}, () => warmCache()), 6000);
idbCheck(lsEmpty); askPersist();
if (SYNC) {
  if (/[?&]test\b/.test(location.search) && /[?&]syncfake\b/.test(location.search)) SYNC._test.fake();
  SYNC.init({ get: syncState, put: syncPut, changed: syncRedraw, version: VERSION });
}
try { if (sessionStorage.getItem('pshita-restored')) { sessionStorage.removeItem('pshita-restored'); toast('ההתקדמות שוחזרה מהעותק השמור במכשיר'); } } catch (e) { /* ignore */ }
setTimeout(iosHint, 2500);
/* midnight with the app open in front (1.13.2): a main screen drawn yesterday is drawn again for the new day (the daily
   crossword and Wordle, what is due today). Coming back from the background already does this (xw.js); an inner screen
   (a round, a game, a board) is left alone, and the crossword and the Wordle check the day on every key themselves */
setInterval(() => {
  if (document.hidden || sheetOpen || R.sub || !drawn[R.tab] || drawn[R.tab].day === localDay()) return;
  render(false);
}, 60000);
/* the site open in two tabs or windows: what one of them saved comes into the other at once, or when the reader is back in it, so
   the later one never writes an older copy over it (pullTabs, state.js; save itself looks once more before it writes) */
function otherTab() {
  if (document.hidden) return;
  const st = pullTabs(), xg = R.tab === 'xw' && R.sub === 'board' && xwJoin(), wd = R.tab === 'games' && R.sub === 'wordle' && wdJoin();
  if ((st && !R.sub && !sheetOpen) || xg || wd) render(!xg && !wd);
}
window.addEventListener('storage', ev => { if (ev.key === KEY) otherTab(); });
document.addEventListener('visibilitychange', otherTab);
window.addEventListener('pageshow', ev => { if (ev.persisted) otherTab(); });
/* a read-only look inside, for the automated tests only */
if (/[?&]test\b/.test(location.search)) window.__t = { pools: () => { const r = { quiz: quizItems(), xw: xwPool() }; r.games = gamePool(0); r.xwSrc = xwCfg.src; r.by = SC.by; r.kind = SC.kind; return r; }, wdScore: (a, b) => wdScore(a, b), wdClues: () => window.DAILY.wordle.map(r => { const e = xwEntry(r[0], r[1]), c = WDC[xwSrc(e) + ':' + e.w] || ''; return [e.w, c, c && rootLeak(e.w, c.replace(/_+/g, ' ')), !!c && answerInGloss(e.w, c)]; }), wdShare: () => wdShareText(), streak: l => streakOf(l), streakInfo: l => streakInfo(l), hold: () => holdLabel(), grade: (w, ok, rc) => grade(BYID.get(w), ok, rc), newToday: () => newToday(), backupDue: () => backupDue(), prog: w => S.prog[pid(BYID.get(w))], known: w => isKnown(BYID.get(w)), game: () => ST.game, xw: () => ST.xg, wd: () => ST.wd, wdDict: () => [...wdDict()], wdValid: w => wdValid(w), heLoaded: () => !!window.HE_WORDS5, openDaily: day => { const b = xwDailyBoard(day); const g = xwGame(b); g.day = day; xwOpen(g); }, R: () => R, quiz: () => ST.quiz, shown: () => shownTab, session: () => ST.session, edition: d => xwEdition(d || localDay()), allDaily: () => window.DAILY.boards.map((d, i) => !!xwFromRefs(d.R, d.C, d.words)).filter(x => !x).length, glossFor: (w, m) => { const e = BYID.get(w) || BK.find(b => b.w === w); return e ? getGlossForMode(e, m) : ''; }, xwTry: () => xwTry(shuffle(xwPool())), xwPool: () => xwPool(), xwCfg: () => xwCfg, xwGloss: e => getGlossForMode(e, 'crossword'), archXW: n => openArchXW(n), archWD: n => openArchWD(n), archMax: () => archMax(), openArchive: () => openArchive(), openSettings: () => openSettings(), updBar: () => updBar(() => {}), openPrep: (d, side) => openPrep(d, side), leak: e => { const o = xwOv(e); return !o && rootLeak(e.w, String(e.cn || e.xe ? e.s : short(e)).replace(/\s*\([^)]*\)/g, '')); }, cards: () => [...BYID.keys()], pkDafs: k => pkDafs(k), locShare: () => locShareText(), locLink: () => locLink(ST.game), locSeed: () => locSeedOf(ST.game.qs), dafPts: d => dafPts(d), xwTwo: () => (xwInit(), XW_TWO.map(e => e.w)), xwExt: () => (xwInit(), XW_ALL.concat(XW_TWO)).filter(e => e.ext).map(e => [e.w, e.m0, e.i]),
  today: () => today(), applyBackup: o => applyBackup(o), backupText: () => backupText(), setProg: (w, p) => { S.prog[pid(BYID.get(w))] = p; save(); }, pickMode: w => pickMode({ e: BYID.get(w), isNew: false }), markKnown: w => markKnown(BYID.get(w)), studyOk: w => studyOk(BYID.get(w)), exHtml: (i, all) => exHtml(D[i], all), nkText: i => nkText(D[i]), studyMode: () => studyMode(), groupQueue: l => groupQueue(l.map(x => ({ e: BYID.get(x.w), isNew: !!x.n }))), planMode: (w, isNew) => planMode({ e: BYID.get(w), isNew: !!isNew }), nav: (t, s) => nav(t, s),
  /* every lazy file in and the crossword pools built (1.16.1), for tests that look at the data before a screen asked for it */
  ready: () => need(['occ', 'prep', 'bank', 'xwclues', 'daily', 'wdclues']).then(() => { xwInit(); return true; }) };

/* hardware back button inside the Android app */
try {
  const cap = window.Capacitor, App = cap && cap.Plugins && cap.Plugins.App;
  if (App && App.addListener) App.addListener('backButton', () => {
    if (layers.length) { history.back(); return; } if (sheetOpen) { if (S.onboarded) closeSheet(); return; }
    if (R.sub || R.tab !== 'learn') { history.back(); return; }
    if (App.exitApp) App.exitApp();
  });
} catch (e) { /* running in a plain browser */ }
/* the daily reminder: keep it scheduled, and open the short round when it is tapped */
try {
  const LN = plug('LocalNotifications');
  if (LN && LN.addListener) LN.addListener('localNotificationActionPerformed', () => { if (S.onboarded) startDaily(); });
  syncReminder(false);
  /* the web reminder: a tap on it opens the app with ?daily, or sends a message to the app already open */
  if (/[?&]daily\b/.test(location.search) && S.onboarded) startDaily();
  if (!NATIVE && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.daily && S.onboarded) startDaily(); });
} catch (e) { /* no notifications here */ }

export { IN_APP, IOS, IOS_OTHER, R, bindInstall, bindSyncNudge, calm, canInstall, drawn, goBack, installHtml, layerOff, layerOn, nav, promptInstall, render, syncNudgeHtml };
