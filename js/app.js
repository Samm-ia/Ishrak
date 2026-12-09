import { store, askPersistence, COLORS, NOTE_MAX } from './store.js';
import { icons, tulip, sparkle } from './icons.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const sheet = $('#sheet');
const scrim = $('#scrim');

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
const SIZES = { ar: [22, 44, 2], fr: [14, 26, 1] }; // min, max, pas

// Typographie française (espaces fines avant : ; ! ? et dans les guillemets).
const frTypo = (t) => t
  .replace(/'/g, '’')
  .replace(/\s*([:;!?])/g, ' $1')
  .replace(/«\s*/g, '« ')
  .replace(/\s*»/g, ' »');

// Recherche tolérante : sans accents, sans voyelles arabes.
const fold = (t) => t.normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[ً-ٰٟۖ-ۭ]/g, '')
  .replace(/[ٱأإآ]/g, 'ا')
  .replace(/[’']/g, ' ')
  .toLowerCase();

/* ---------- Données ---------- */

let INDEX = null;
let S1 = null; // Al-Fâtiha, chargée au démarrage : sert d'exemple et pour la basmala
const surahCache = new Map();
const bismi = () => S1.ar[0].split(' ').slice(0, 2).join(' ');

async function getIndex() {
  if (!INDEX) {
    const res = await fetch('data/surahs.json');
    INDEX = (await res.json()).surahs;
  }
  return INDEX;
}

function getSurah(n) {
  if (!surahCache.has(n)) {
    const p = fetch(`data/s/${n}.json`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch((e) => { surahCache.delete(n); throw e; });
    surahCache.set(n, p);
  }
  return surahCache.get(n);
}

// Le texte Tanzil inclut la basmala au début du verset 1 (sauf sourates 1 et 9) :
// on l'affiche à part, en tête de sourate. Elle fait toujours quatre mots.
const basmalaLen = (n, i, t) => (i === 0 && n !== 1 && n !== 9 ? t.split(' ').slice(0, 4).join(' ').length + 1 : 0);
function verseAr(n, data, i) {
  return data.ar[i].slice(basmalaLen(n, i, data.ar[i]));
}

/* ---------- Tajwid en couleurs ----------
   Les règles viennent de data/s/<n>.json (tj : triplets début, fin, règle), dans
   l'ordre de tools/build-tajweed.py. On les regroupe en 7 couleurs. */

const RULE_COLOR = ['g', 'g', 'g', 'g', 'g', 'g', 'n', 'n', 'n', 'n', 'n', 'n', 'q', 'm2', 'm4', 'm4', 'm5', 'm6'];
const TAJWID_LEGEND = [
  ['g', 'gris', 'ne se prononce pas', 'hamzat al-wasl, lam shamsiyya…'],
  ['n', 'vert', 'ghunna, son nasal', 'ikhfa, idgham, iqlab'],
  ['q', 'bleu', 'qalqala, rebond', 'ق ط ب ج د'],
  ['m2', 'doré', 'madd, 2 temps', ''],
  ['m4', 'orange', 'madd, 2, 4 ou 6 temps', 'munfasil, ʿarid'],
  ['m5', 'rouge', 'madd, 4 ou 5 temps', 'muttasil'],
  ['m6', 'bordeaux', 'madd, 6 temps', 'lazim'],
];

// Safari (donc tout iPhone) détache les lettres arabes quand un mot est coupé en
// plusieurs couleurs. Un liant invisible (ZWJ) de chaque côté de la coupure les garde
// attachées. Les coupures tombent toujours entre deux lettres entières, jamais entre
// une lettre et ses voyelles, ni au milieu de la ligature lam-alif.
const ZWJ = '\u200D';
const isMark = (ch) => /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/.test(ch);
const isLetter = (ch) => /[\u0620-\u064A\u0671-\u06D3\u0640]/.test(ch);
const ALIFS = 'اأإآٱ';
const RIGHT_ONLY = ALIFS + 'دذرزوؤة';
const joinsBefore = (ch) => isLetter(ch) && ch !== 'ء';
const joinsAfter = (ch) => joinsBefore(ch) && !RIGHT_ONLY.includes(ch);
const baseIdx = (t, i) => { let k = i - 1; while (k >= 0 && isMark(t[k])) k--; return k; };
const nextBase = (t, i) => { let k = i; while (k < t.length && isMark(t[k])) k++; return k; };
const afterMarks = (t, i) => { let k = i + 1; while (k < t.length && isMark(t[k])) k++; return k; };

function cutStart(t, i) {
  while (i > 0 && isMark(t[i])) i--;
  const b = baseIdx(t, i);
  if (ALIFS.includes(t[i]) && t[b] === 'ل') i = b;
  return i;
}
function cutEnd(t, i) {
  i = nextBase(t, i);
  const b = baseIdx(t, i);
  if (i < t.length && ALIFS.includes(t[i]) && t[b] === 'ل') i = afterMarks(t, i);
  return i;
}
const glued = (t, i) => i > 0 && i < t.length && joinsAfter(t[baseIdx(t, i)] || '') && joinsBefore(t[nextBase(t, i)] || '');

function arHTML(t, tj, offset = 0) {
  if (!store.settings.tajwid || !tj || !tj.length) return esc(t);
  const segs = [];
  let pos = 0;
  for (let k = 0; k < tj.length; k += 3) {
    const s = Math.max(cutStart(t, Math.max(0, tj[k] - offset)), pos);
    const e = cutEnd(t, tj[k + 1] - offset);
    if (e <= s) continue;
    if (s > pos) segs.push([pos, s, '']);
    segs.push([s, e, RULE_COLOR[tj[k + 2]]]);
    pos = e;
  }
  if (pos < t.length) segs.push([pos, t.length, '']);
  return segs.map(([s, e, c]) => {
    const txt = (glued(t, s) ? ZWJ : '') + t.slice(s, e) + (glued(t, e) ? ZWJ : '');
    return c ? `<span class="tj-${c}">${esc(txt)}</span>` : esc(txt);
  }).join('');
}

// Verset arabe (sans la basmala en tête), en couleurs si le tajwid est activé.
function verseArHTML(n, data, i) {
  const off = basmalaLen(n, i, data.ar[i]);
  return arHTML(data.ar[i].slice(off), data.tj && data.tj[i], off);
}

// Rappelé quand on active ou coupe le tajwid : la page ouverte se recolore.
let retint = null;

/* ---------- Réglages d'affichage ---------- */

function applySettings() {
  const st = store.settings;
  const root = document.documentElement;
  root.style.setProperty('--ar-size', st.arSize + 'px');
  root.style.setProperty('--fr-size', st.frSize + 'px');
  root.dataset.arfont = st.arFont;
  root.dataset.mode = st.mode;
}

/* ---------- Petits outils d'interface ---------- */

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function setTab(page) {
  document.querySelectorAll('.tabbar a').forEach((a) => {
    a.classList.toggle('on', a.dataset.tab === (page || 'accueil'));
  });
  const last = store.last;
  $('.tabbar [data-tab="lire"]').href = last ? `#/lire/${last.s}/${last.a}` : '#/lire/1/1';
  document.body.dataset.page = page || 'accueil';
}

function modeSwitch(current) {
  const opts = [['ar', 'عربي'], ['both', 'les deux'], ['fr', 'français']];
  return `<div class="segmented" role="radiogroup" aria-label="Langue affichée">${opts.map(([v, l]) =>
    `<button role="radio" aria-checked="${v === current}" data-mode="${v}" class="${v === 'ar' ? 'is-ar' : ''}">${l}</button>`).join('')}</div>`;
}

function noteHTML(note) {
  return `<div class="note"><span class="tape" aria-hidden="true"></span><p dir="auto">${esc(note)}</p></div>`;
}

/* ---------- Feuille du bas (bottom sheet) ---------- */

let onSheetClose = null;

function openSheet(html, { onClose } = {}) {
  sheet.innerHTML = `<div class="grip" aria-hidden="true"></div>${html}`;
  sheet.hidden = false;
  scrim.hidden = false;
  onSheetClose = onClose || null;
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('sheet-open')));
  sheet.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeSheet()));
}

function closeSheet(instant) {
  if (sheet.hidden) return;
  document.body.classList.remove('sheet-open');
  const done = () => { sheet.hidden = true; scrim.hidden = true; sheet.innerHTML = ''; };
  if (instant) done(); else setTimeout(done, 260);
  if (onSheetClose) { const fn = onSheetClose; onSheetClose = null; fn(); }
}

scrim.addEventListener('click', () => closeSheet());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// Garde la feuille au-dessus du clavier sur iPhone.
if (window.visualViewport) {
  const vv = window.visualViewport;
  const fit = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.style.setProperty('--kb', kb + 'px');
  };
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
}

/* ---------- Routeur ---------- */

let cleanup = null;
let routeToken = 0;
let firstRoute = true;

async function route() {
  const token = ++routeToken;
  if (cleanup) { cleanup(); cleanup = null; }
  retint = null;
  closeSheet(true);

  let hash = location.hash || '';
  // À l'ouverture de l'app : on revient exactement où on s'était arrêtée.
  if (firstRoute) {
    firstRoute = false;
    if ((hash === '' || hash === '#' || hash === '#/' || hash.startsWith('#/lire')) && store.last) {
      hash = `#/lire/${store.last.s}/${store.last.a}`;
      history.replaceState(null, '', hash);
    }
  }
  const parts = hash.replace(/^#\/?/, '').split('/');
  const page = parts[0] || '';
  setTab(page);

  try {
    if (!S1) S1 = await getSurah(1);
    if (page === 'lire') {
      await renderReader(clamp(parseInt(parts[1], 10) || 1, 1, 114), parseInt(parts[2], 10) || 0, parts[3] === 'go', token);
    } else if (page === 'carnet') {
      await renderJournal(token);
    } else if (page === 'reglages') {
      renderSettings();
    } else {
      await renderHome(token);
    }
  } catch (err) {
    console.error(err);
    if (token !== routeToken) return;
    view.innerHTML = `<div class="empty">${tulip}<p>Oups, cette page n’a pas pu s’ouvrir.<br>Vérifie ta connexion pour ce premier chargement, puis réessaie.</p><a class="btn" href="#/">Retour aux sourates</a></div>`;
  }
}

/* ---------- Accueil : reprendre + liste des sourates ---------- */

async function renderHome(token) {
  const idx = await getIndex();
  const last = store.last;
  let lastData = null;
  if (last) lastData = await getSurah(last.s).catch(() => null);
  if (token !== routeToken) return;

  const now = new Date();
  const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  let hijri = '';
  try { hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (e) { /* ancien navigateur */ }

  let resume;
  if (last && lastData) {
    const meta = idx[last.s - 1];
    const i = Math.min(last.a, meta.v) - 1;
    const mode = store.settings.mode;
    const snippet = mode === 'fr'
      ? `<p class="snippet fr">${esc(frTypo(lastData.fr[i]))}</p>`
      : `<p class="snippet ar" lang="ar" dir="rtl">${esc(verseAr(last.s, lastData, i))}</p>`;
    const pct = Math.round((last.a / meta.v) * 100);
    resume = `
      <a class="resume" href="#/lire/${last.s}/${last.a}">
        <span class="label">là où tu t’es arrêtée</span>
        <span class="resume-title">${esc(meta.tr)}<small>${esc(meta.fr)}</small></span>
        <span class="resume-meta"><span class="mono">sourate ${meta.n} · verset ${last.a} / ${meta.v}</span><span class="ar-name" lang="ar">${esc(meta.ar)}</span></span>
        <span class="bar" aria-hidden="true"><i data-pct="${pct}"></i></span>
        ${snippet}
        <span class="btn btn-ink">Reprendre ${icons.next}</span>
        ${tulip}
      </a>`;
  } else {
    resume = `
      <a class="resume" href="#/lire/1/1">
        <span class="label">première page</span>
        <span class="resume-title">Commencer avec L’Ouverture</span>
        <p class="snippet ar" lang="ar" dir="rtl">${esc(bismi())}</p>
        <span class="btn btn-ink">Ouvrir ${icons.next}</span>
        ${tulip}
      </a>`;
  }

  const counts = {};
  for (const id of Object.keys(store.marks)) { const s = id.split(':')[0]; counts[s] = (counts[s] || 0) + 1; }

  const rows = idx.map((m) => `
    <a class="surah-row" href="#/lire/${m.n}" data-search="${esc(fold(`${m.n} ${m.tr} ${m.tr.replace(/-/g, ' ')} ${m.fr} ${m.ar}`))}">
      <span class="num">${m.n}</span>
      <span class="names">
        <span class="fr-name">${esc(m.tr)}</span>
        <span class="sub">${esc(m.fr)} · ${m.v} versets${counts[m.n] ? ` · <b>${counts[m.n]} ♥</b>` : ''}</span>
      </span>
      <span class="ar-name" lang="ar">${esc(m.ar)}</span>
    </a>`).join('');

  view.innerHTML = `
    <header class="home-head">
      <p class="mono date">${esc(day)}</p>
      <h1 class="logo">Ishrak<span class="logo-ar" lang="ar">إشراق</span></h1>
      ${hijri ? `<p class="hijri" lang="ar" dir="rtl">${esc(hijri)}</p>` : ''}
    </header>
    ${resume}
    <section class="index">
      <div class="index-head">
        <h2 class="section-title">Les 114 sourates ${sparkle}</h2>
        <label class="search">${icons.search}<input type="search" placeholder="Chercher : nom, numéro, اسم…" aria-label="Chercher une sourate" autocomplete="off"></label>
      </div>
      <div class="surah-list">${rows}</div>
      <p class="empty-search" hidden>Aucune sourate ne correspond.</p>
    </section>`;

  view.querySelectorAll('.bar i[data-pct]').forEach((el) => { el.style.width = `${el.dataset.pct}%`; });

  const input = $('.search input', view);
  input.addEventListener('input', () => {
    const q = fold(input.value.trim());
    let shown = 0;
    view.querySelectorAll('.surah-row').forEach((row) => {
      const ok = !q || row.dataset.search.includes(q);
      row.hidden = !ok;
      if (ok) shown++;
    });
    $('.empty-search', view).hidden = shown > 0;
  });
  window.scrollTo(0, 0);
}

/* ---------- Lecture ---------- */

function verseHTML(s, a, arHtml, fr, total) {
  const m = store.mark(s, a);
  return `<article class="verse${m && m.c ? ' hl-' + m.c : ''}" id="v${a}" data-a="${a}" tabindex="0">
    <p class="vnum mono"><b>${a}</b> / ${total}</p>
    <p class="ar" lang="ar" dir="rtl"><span class="t">${arHtml}</span>&nbsp;<span class="end">۝${arNum(a)}</span></p>
    <p class="fr" lang="fr"><span class="t">${esc(frTypo(fr))}</span></p>
    ${m && m.note ? noteHTML(m.note) : ''}
  </article>`;
}

async function renderReader(s, a, explicit, token) {
  const [idx, data] = await Promise.all([getIndex(), getSurah(s)]);
  const first = S1;
  if (token !== routeToken) return;
  const meta = idx[s - 1];
  const last = store.last;
  if (!a) a = last && last.s === s ? last.a : 1;
  a = clamp(a, 1, meta.v);

  const verses = data.ar.map((_, i) => verseHTML(s, i + 1, verseArHTML(s, data, i), data.fr[i], meta.v)).join('');
  const basmala = s === 1 || s === 9 ? '' : `
    <div class="basmala">
      <p class="ar" lang="ar" dir="rtl">${arHTML(first.ar[0], first.tj && first.tj[0])}</p>
      <p class="fr">${esc(frTypo(first.fr[0]))}</p>
    </div>`;
  const prev = idx[s - 2];
  const next = idx[s];

  view.innerHTML = `
    <header class="reader-head">
      <a class="icon-btn" href="#/" aria-label="Toutes les sourates">${icons.back}</a>
      <button class="reader-title" data-act="jump" aria-label="Aller à un verset">
        <span class="t">${esc(meta.tr)}</span>
        <span class="mono">verset <span class="cur">${a}</span> / ${meta.v}</span>
      </button>
      <button class="icon-btn" data-act="display" aria-label="Affichage">${icons.type}</button>
      <div class="progress" aria-hidden="true"><i></i></div>
    </header>
    <div class="reader">
      <section class="opening">
        <span class="tab mono">sourate ${String(s).padStart(3, '0')}</span>
        <h1>${esc(meta.tr)}</h1>
        <p class="opening-fr">${esc(meta.fr)}</p>
        <p class="opening-ar" lang="ar" dir="rtl">سُورَةُ ${esc(meta.ar)}</p>
        <p class="mono">${meta.type} · ${meta.v} versets · page ${meta.page}</p>
        ${tulip}
      </section>
      ${basmala}
      <div class="verses">${verses}</div>
      <nav class="surah-nav">
        ${prev ? `<a href="#/lire/${prev.n}/1/go"><span class="mono">${icons.back} précédente</span><span class="nm">${esc(prev.tr)}</span></a>` : '<span></span>'}
        ${next ? `<a class="nx" href="#/lire/${next.n}/1/go"><span class="mono">suivante ${icons.next}</span><span class="nm">${esc(next.tr)}</span></a>` : '<span></span>'}
      </nav>
    </div>`;

  window.scrollTo(0, 0);
  const head = $('.reader-head', view);
  const bar = $('.progress i', view);
  const cur = $('.cur', view);
  const list = [...view.querySelectorAll('.verse')];
  retint = () => {
    list.forEach((el, i) => { el.querySelector('.ar .t').innerHTML = verseArHTML(s, data, i); });
    const b = $('.basmala .ar', view);
    if (b) b.innerHTML = arHTML(first.ar[0], first.tj && first.tj[0]);
  };

  const headBottom = () => head.getBoundingClientRect().bottom;

  // Premier verset visible sous l'en-tête, et où on en est dedans (0..1).
  function current() {
    const top = headBottom();
    let lo = 0, hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].getBoundingClientRect().bottom <= top + 1) lo = mid + 1; else hi = mid;
    }
    const el = list[lo];
    const r = el.getBoundingClientRect();
    return { el, a: lo + 1, o: clamp((top - r.top) / r.height, 0, 1) };
  }

  function scrollToVerse(n, o = 0) {
    const el = list[n - 1];
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - headBottom() + o * el.offsetHeight + 1;
    window.scrollTo(0, Math.max(0, y));
  }

  let saveTimer = null;
  let ticking = false;
  let lastY = window.scrollY;
  let ready = false;

  // withUrl : on met aussi l'adresse à jour, sauf quand on quitte la page
  // (sinon on écraserait l'adresse de la page où l'on va).
  function save(withUrl = true) {
    if (!ready) return;
    const c = current();
    store.setLast(s, c.a, c.o);
    if (withUrl) {
      history.replaceState(null, '', `#/lire/${s}/${c.a}`);
      setTab('lire');
    }
  }
  const saveQuiet = () => save(false);

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? clamp(y / max, 0, 1) * 100 : 100) + '%';
      if (ready) {
        cur.textContent = current().a;
        // On cache la barre du bas en lisant, elle revient quand on remonte.
        if (y > lastY + 6 && y > 120) document.body.classList.add('immersive');
        else if (y < lastY - 6) document.body.classList.remove('immersive');
      }
      lastY = y;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 250);
    });
  }

  const onHide = () => { if (document.visibilityState === 'hidden') saveQuiet(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', saveQuiet);
  cleanup = () => {
    clearTimeout(saveTimer);
    saveQuiet();
    ready = false;
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', saveQuiet);
    document.body.classList.remove('immersive');
  };

  // Garde le même verset sous les yeux quand on change l'affichage.
  function keepPlace(change) {
    const c = current();
    change();
    scrollToVerse(c.a, c.o);
  }

  function refreshVerse(n) {
    const old = list[n - 1];
    const wrap = document.createElement('div');
    wrap.innerHTML = verseHTML(s, n, verseArHTML(s, data, n - 1), data.fr[n - 1], meta.v);
    const el = wrap.firstElementChild;
    old.replaceWith(el);
    list[n - 1] = el;
    return el;
  }

  view.querySelector('.verses').addEventListener('click', (e) => {
    const el = e.target.closest('.verse');
    if (!el || window.getSelection().toString()) return;
    openVerseSheet(+el.dataset.a);
  });
  view.querySelector('.verses').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('verse')) openVerseSheet(+e.target.dataset.a);
  });

  function openVerseSheet(n) {
    const m = store.mark(s, n) || {};
    list[n - 1].classList.add('selected');
    openSheet(`
      <div class="sheet-head">
        <span class="label">${esc(meta.tr)} · verset ${n}</span>
        <button class="icon-btn" data-close aria-label="Fermer">${icons.close}</button>
      </div>
      <p class="sheet-sub">Surligner</p>
      <div class="swatches">
        ${COLORS.map((c) => `<button class="swatch sw-${c}${m.c === c ? ' on' : ''}" data-color="${c}" aria-pressed="${m.c === c}"><i></i><span>${c}</span></button>`).join('')}
        <button class="swatch sw-none" data-color="" ${m.c ? '' : 'disabled'}><i>${icons.erase}</i><span>retirer</span></button>
      </div>
      <div class="sheet-actions">
        <button data-do="note">${icons.pen}<span>${m.note ? 'Modifier ma note' : 'Écrire une note'}</span></button>
        <button data-do="copy">${icons.copy}<span>Copier</span></button>
        ${navigator.share ? `<button data-do="share">${icons.share}<span>Partager</span></button>` : ''}
      </div>`, { onClose: () => list[n - 1] && list[n - 1].classList.remove('selected') });

    sheet.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      store.updateMark(s, n, { c: b.dataset.color || null });
      refreshVerse(n).classList.add('selected');
      setTimeout(() => closeSheet(), 180);
    }));

    const text = () => {
      const mode = store.settings.mode;
      const parts = [];
      if (mode !== 'fr') parts.push(`${verseAr(s, data, n - 1)} ۝${arNum(n)}`);
      if (mode !== 'ar') parts.push(frTypo(data.fr[n - 1]));
      parts.push(`— ${meta.tr}, ${meta.fr} (${s}:${n})`);
      return parts.join('\n\n');
    };
    sheet.querySelector('[data-do="note"]').addEventListener('click', () => { closeSheet(true); openNoteSheet(n); });
    sheet.querySelector('[data-do="copy"]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text()); toast('Verset copié'); } catch (e) { toast('Copie impossible ici'); }
      closeSheet();
    });
    const sh = sheet.querySelector('[data-do="share"]');
    if (sh) sh.addEventListener('click', () => { navigator.share({ text: text() }).catch(() => {}); closeSheet(); });
  }

  function openNoteSheet(n) {
    const m = store.mark(s, n) || {};
    list[n - 1].classList.add('selected');
    const preview = store.settings.mode === 'fr'
      ? `<p class="note-preview fr">${esc(frTypo(data.fr[n - 1]))}</p>`
      : `<p class="note-preview ar" lang="ar" dir="rtl">${esc(verseAr(s, data, n - 1))}</p>`;
    openSheet(`
      <div class="sheet-head">
        <span class="label">ma note · ${esc(meta.tr)} ${s}:${n}</span>
        <button class="icon-btn" data-close aria-label="Fermer">${icons.close}</button>
      </div>
      ${preview}
      <textarea class="paper" rows="5" dir="auto" maxlength="${NOTE_MAX}" placeholder="Ce que ce verset me dit, aujourd’hui…">${esc(m.note || '')}</textarea>
      <div class="sheet-row">
        ${m.note ? '<button class="btn btn-ghost" data-do="del">Supprimer</button>' : '<span></span>'}
        <button class="btn btn-ink" data-do="save">Garder ma note</button>
      </div>`, { onClose: () => list[n - 1] && list[n - 1].classList.remove('selected') });
    const ta = sheet.querySelector('textarea');
    setTimeout(() => ta.focus(), 280);
    sheet.querySelector('[data-do="save"]').addEventListener('click', () => {
      store.updateMark(s, n, { note: ta.value });
      refreshVerse(n);
      closeSheet();
      toast(ta.value.trim() ? 'Note gardée' : 'Note retirée');
    });
    const del = sheet.querySelector('[data-do="del"]');
    if (del) del.addEventListener('click', () => {
      store.updateMark(s, n, { note: '' });
      refreshVerse(n);
      closeSheet();
      toast('Note supprimée');
    });
  }

  head.querySelector('[data-act="display"]').addEventListener('click', () => openDisplaySheet(keepPlace));
  head.querySelector('[data-act="jump"]').addEventListener('click', () => {
    openSheet(`
      <div class="sheet-head">
        <span class="label">${esc(meta.tr)} · ${meta.v} versets</span>
        <button class="icon-btn" data-close aria-label="Fermer">${icons.close}</button>
      </div>
      <form class="jump">
        <label for="jump-n">Aller au verset</label>
        <input id="jump-n" type="number" inputmode="numeric" min="1" max="${meta.v}" placeholder="1 – ${meta.v}">
        <button class="btn btn-ink" type="submit">Y aller</button>
      </form>`);
    const form = sheet.querySelector('form');
    setTimeout(() => form.querySelector('input').focus(), 280);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = clamp(parseInt(form.querySelector('input').value, 10) || 1, 1, meta.v);
      closeSheet(true);
      scrollToVerse(n);
      flash(list[n - 1]);
    });
  });

  // Attendre les polices, sinon la position calculée serait fausse.
  void view.offsetHeight;
  await document.fonts.ready;
  if (token !== routeToken) return;
  const o = !explicit && last && last.s === s && last.a === a ? last.o : 0;
  if (a > 1 || o > 0) scrollToVerse(a, o);
  if (explicit && a > 1) flash(list[a - 1]);
  ready = true;
  lastY = window.scrollY;
  save();
  onScroll();
}

function flash(el) {
  if (!el) return;
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

/* ---------- Feuille « Affichage » (Aa) ---------- */

function displayControls() {
  const st = store.settings;
  return `
    <p class="sheet-sub">Langue</p>
    ${modeSwitch(st.mode)}
    <p class="sheet-sub">Police arabe</p>
    <div class="font-pick">
      <button data-font="amiri" aria-pressed="${st.arFont === 'amiri'}"><span class="sample f-amiri" lang="ar" dir="rtl">${esc(bismi())}</span><span class="mono">amiri quran</span></button>
      <button data-font="scheherazade" aria-pressed="${st.arFont === 'scheherazade'}"><span class="sample f-scheherazade" lang="ar" dir="rtl">${esc(bismi())}</span><span class="mono">scheherazade</span></button>
    </div>
    <p class="sheet-sub">Tajwid en couleurs</p>
    <div class="segmented two" role="radiogroup" aria-label="Tajwid en couleurs">
      <button role="radio" data-tajwid="1" aria-checked="${st.tajwid}">oui</button>
      <button role="radio" data-tajwid="0" aria-checked="${!st.tajwid}">non</button>
    </div>
    <details class="legend">
      <summary>Que veulent dire les couleurs ?</summary>
      <ul>${TAJWID_LEGEND.map(([c, name, what, ex]) => `<li><i class="dot dot-${c}"></i><span><b>${name}</b> · ${what}${ex ? `<small${/[\u0600-\u06FF]/.test(ex) ? ' lang="ar" dir="rtl"' : ''}>${ex}</small>` : ''}</span></li>`).join('')}</ul>
    </details>
    <p class="sheet-sub">Taille du texte</p>
    <div class="sizes">
      <div class="stepper"><span class="ar-label" lang="ar">عربي</span><button data-size="ar" data-d="-1" aria-label="Arabe plus petit">−</button><output data-out="ar">${st.arSize}</output><button data-size="ar" data-d="1" aria-label="Arabe plus grand">+</button></div>
      <div class="stepper"><span>français</span><button data-size="fr" data-d="-1" aria-label="Français plus petit">−</button><output data-out="fr">${st.frSize}</output><button data-size="fr" data-d="1" aria-label="Français plus grand">+</button></div>
    </div>`;
}

function bindDisplayControls(root, wrap = (fn) => fn()) {
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    wrap(() => { store.setSetting('mode', b.dataset.mode); applySettings(); });
    root.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-checked', x === b));
  }));
  root.querySelectorAll('[data-font]').forEach((b) => b.addEventListener('click', () => {
    wrap(() => { store.setSetting('arFont', b.dataset.font); applySettings(); });
    root.querySelectorAll('[data-font]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  }));
  root.querySelectorAll('[data-tajwid]').forEach((b) => b.addEventListener('click', () => {
    wrap(() => { store.setSetting('tajwid', b.dataset.tajwid === '1'); if (retint) retint(); });
    root.querySelectorAll('[data-tajwid]').forEach((x) => x.setAttribute('aria-checked', x === b));
  }));
  root.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.size;
    const key = k === 'ar' ? 'arSize' : 'frSize';
    const [min, max, step] = SIZES[k];
    const v = clamp(store.settings[key] + step * +b.dataset.d, min, max);
    wrap(() => { store.setSetting(key, v); applySettings(); });
    root.querySelector(`[data-out="${k}"]`).textContent = v;
  }));
}

function openDisplaySheet(keepPlace) {
  openSheet(`
    <div class="sheet-head">
      <span class="label">affichage</span>
      <button class="icon-btn" data-close aria-label="Fermer">${icons.close}</button>
    </div>
    ${displayControls()}`);
  bindDisplayControls(sheet, keepPlace);
}

/* ---------- Mon carnet : surlignages et notes ---------- */

const journal = { filter: 'all', sort: 'recent' };

async function renderJournal(token) {
  const idx = await getIndex();
  const all = Object.entries(store.marks).map(([id, m]) => {
    const [s, a] = id.split(':').map(Number);
    return { s, a, ...m };
  });
  const need = [...new Set(all.map((e) => e.s))];
  const loaded = await Promise.all(need.map((n) => getSurah(n).then((d) => [n, d]).catch(() => [n, null])));
  if (token !== routeToken) return;
  const texts = Object.fromEntries(loaded);

  const nHl = all.filter((e) => e.c).length;
  const nNotes = all.filter((e) => e.note).length;

  let entries = all.filter((e) => journal.filter === 'all' || (journal.filter === 'hl' ? e.c : e.note));
  entries.sort(journal.sort === 'recent'
    ? (x, y) => (y.u || 0) - (x.u || 0)
    : (x, y) => x.s - y.s || x.a - y.a);

  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
  const mode = store.settings.mode;
  const cards = entries.map((e) => {
    const meta = idx[e.s - 1];
    const d = texts[e.s];
    const ar = d && mode !== 'fr' ? `<p class="ar" lang="ar" dir="rtl"><span class="t">${verseArHTML(e.s, d, e.a - 1)}</span>&nbsp;<span class="end">۝${arNum(e.a)}</span></p>` : '';
    const fr = d && mode !== 'ar' ? `<p class="fr"><span class="t">${esc(frTypo(d.fr[e.a - 1]))}</span></p>` : '';
    return `<a class="entry${e.c ? ' hl-' + e.c : ''}" href="#/lire/${e.s}/${e.a}/go">
      <span class="entry-head"><span class="mono">${esc(meta.tr)} · ${e.s}:${e.a}</span><span class="mono">${fmt.format(new Date(e.u || e.t))}</span></span>
      <span class="entry-text">${ar}${fr}</span>
      ${e.note ? noteHTML(e.note) : ''}
    </a>`;
  }).join('');

  const chip = (v, label, n) => `<button class="chip" data-filter="${v}" aria-pressed="${journal.filter === v}">${label}<b>${n}</b></button>`;

  view.innerHTML = `
    <header class="page-head">
      <p class="mono">surlignages & notes</p>
      <h1>Mon carnet</h1>
    </header>
    ${all.length ? `
    <div class="journal-tools">
      <div class="chips">${chip('all', 'tout', all.length)}${chip('hl', 'surlignés', nHl)}${chip('notes', 'notes', nNotes)}</div>
      <button class="sort mono" data-sort>${journal.sort === 'recent' ? 'les plus récents' : 'ordre du Coran'} ↕</button>
    </div>
    <div class="entries">${cards || '<p class="empty-search">Rien dans cette catégorie pour l’instant.</p>'}</div>`
    : `<div class="empty">${tulip}<p>Ton carnet est encore vide.</p><p class="hint">Pendant ta lecture, touche un verset pour le surligner ou y écrire une note. Il apparaîtra ici.</p><a class="btn btn-ink" href="#/lire/${store.last ? store.last.s + '/' + store.last.a : '1/1'}">Lire ${icons.next}</a></div>`}`;

  view.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    journal.filter = b.dataset.filter; renderJournal(routeToken);
  }));
  const sortBtn = $('[data-sort]', view);
  if (sortBtn) sortBtn.addEventListener('click', () => {
    journal.sort = journal.sort === 'recent' ? 'coran' : 'recent'; renderJournal(routeToken);
  });
}

/* ---------- Réglages ---------- */

function renderSettings() {
  const n = Object.keys(store.marks).length;
  view.innerHTML = `
    <header class="page-head">
      <p class="mono">réglages</p>
      <h1>À ma façon</h1>
    </header>

    <section class="window">
      <div class="window-bar"><span class="mono">affichage</span><i></i><i></i><i></i></div>
      <div class="window-body">
        ${displayControls()}
        <div class="preview">
          <p class="ar" lang="ar" dir="rtl">${arHTML(S1.ar[1], S1.tj && S1.tj[1])}</p>
          <p class="fr">${esc(frTypo(S1.fr[1]))}</p>
        </div>
      </div>
    </section>

    <section class="window">
      <div class="window-bar"><span class="mono">mes données</span><i></i><i></i><i></i></div>
      <div class="window-body">
        <p>Tes surlignages, tes notes et ta page sont gardés <strong>uniquement sur ce téléphone</strong>. Rien n’est envoyé nulle part.</p>
        <p class="mono small">${n} verset${n > 1 ? 's' : ''} dans le carnet</p>
        <p>Pense à faire une sauvegarde de temps en temps : elle te permet de tout récupérer sur un nouveau téléphone.</p>
        <div class="sheet-row">
          <button class="btn btn-ink" data-do="export">${icons.download} Sauvegarder</button>
          <label class="btn btn-ghost">${icons.upload} Restaurer<input type="file" accept="application/json,.json" hidden></label>
        </div>
      </div>
    </section>

    <section class="window">
      <div class="window-bar"><span class="mono">à propos</span><i></i><i></i><i></i></div>
      <div class="window-body about">
        <p><strong>Ishrak</strong> — إشراق — sans publicité, sans compte, pour toujours.</p>
        <p>Texte arabe : <em>Tanzil Quran Text</em> (écriture uthmani, version 1.1), © 2007-2026 Tanzil Project, licence Creative Commons Attribution 3.0. Reproduit sans modification. <a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a></p>
        <p>Traduction française : Muhammad Hamidullah, telle que diffusée par Tanzil.</p>
        <p>Tajwid en couleurs : annotations <em>quran-tajweed</em> de Collin Fair, licence Creative Commons Attribution 4.0. Elles sont calculées automatiquement : en cas de doute, le mushaf et ton professeur font foi. <a href="https://github.com/cpfair/quran-tajweed" target="_blank" rel="noopener">github.com/cpfair/quran-tajweed</a></p>
        <p>Polices : Amiri Quran, Scheherazade New, Fraunces, DM Mono, Caveat (SIL Open Font License).</p>
      </div>
    </section>`;

  retint = () => { $('.preview .ar', view).innerHTML = arHTML(S1.ar[1], S1.tj && S1.tj[1]); };
  bindDisplayControls(view);

  $('[data-do="export"]', view).addEventListener('click', async () => {
    const date = new Date().toISOString().slice(0, 10);
    const file = new File([store.exportJSON()], `ishrak-sauvegarde-${date}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Sauvegarde Ishrak' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('input[type="file"]', view).addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error('Fichier trop gros pour une sauvegarde Ishrak');
      const count = store.importJSON(await f.text());
      toast(count ? `${count} verset${count > 1 ? 's' : ''} récupéré${count > 1 ? 's' : ''}` : 'Tout était déjà là');
      renderSettings();
    } catch (err) {
      toast(err.message || 'Fichier illisible');
    }
  });
  window.scrollTo(0, 0);
}

/* ---------- Démarrage ---------- */

applySettings();
document.querySelectorAll('.tabbar [data-icon]').forEach((el) => { el.innerHTML = icons[el.dataset.icon]; });
window.addEventListener('hashchange', route);
store.onSaveError(() => toast('Le téléphone n’a pas pu enregistrer. Mémoire pleine ?'));
document.addEventListener('pointerdown', askPersistence, { once: true });
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
