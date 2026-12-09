// Tout ce qui est personnel reste ici, dans le localStorage du téléphone.
const KEY = 'ishrak:v1';

const DEFAULTS = {
  settings: {
    mode: 'both',          // 'ar' | 'fr' | 'both'
    arFont: 'amiri',       // 'amiri' | 'scheherazade'
    tajwid: true,          // couleurs du tajwid sur le texte arabe
    arSize: 30,            // px
    frSize: 18,            // px
  },
  last: null,              // { s, a, o, t }  sourate, verset, décalage (0..1), date
  marks: {},               // "s:a" -> { c: couleur|null, note: '', t: créé, u: modifié }
};

/* ---------- Nettoyage ----------
   Tout ce qui entre (localStorage, fichier de sauvegarde importé) est revérifié
   champ par champ : seules des valeurs connues ressortent. Un fichier piégé ne peut
   donc rien glisser dans la page. */

export const COLORS = ['rose', 'sauge', 'lavande', 'beurre'];
export const NOTE_MAX = 10000;
const MODES = ['ar', 'fr', 'both'];
const FONTS = ['amiri', 'scheherazade'];

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const time = (v) => (Number.isFinite(v) && v > 0 && v < 1e14 ? v : 0);
const idOk = (id) => {
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(id);
  return !!m && int(+m[1], 1, 114) !== null && int(+m[2], 1, 286) !== null;
};

function cleanSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULTS.settings;
  return {
    mode: MODES.includes(r.mode) ? r.mode : d.mode,
    arFont: FONTS.includes(r.arFont) ? r.arFont : d.arFont,
    tajwid: typeof r.tajwid === 'boolean' ? r.tajwid : d.tajwid,
    arSize: int(r.arSize, 22, 44) ?? d.arSize,
    frSize: int(r.frSize, 14, 26) ?? d.frSize,
  };
}

function cleanLast(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = int(raw.s, 1, 114);
  const a = int(raw.a, 1, 286);
  if (s === null || a === null) return null;
  const o = Number.isFinite(raw.o) ? Math.min(1, Math.max(0, raw.o)) : 0;
  return { s, a, o, t: time(raw.t) };
}

function cleanMark(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const c = COLORS.includes(raw.c) ? raw.c : null;
  const note = typeof raw.note === 'string' ? raw.note.slice(0, NOTE_MAX).trim() : '';
  if (!c && !note) return null;
  const t = time(raw.t);
  return { c, note, t, u: time(raw.u) || t };
}

function cleanMarks(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, m] of Object.entries(raw)) {
    if (!idOk(id)) continue;
    const clean = cleanMark(m);
    if (clean) out[id] = clean;
  }
  return out;
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') {
      return { settings: cleanSettings(raw.settings), last: cleanLast(raw.last), marks: cleanMarks(raw.marks) };
    }
  } catch (e) { /* données illisibles : on repart des valeurs par défaut */ }
  return structuredClone(DEFAULTS);
}

let state = load();
const listeners = new Set();

// Si le téléphone refuse d'écrire (mémoire pleine, navigation privée…), on prévient
// l'app au lieu de perdre la note en silence.
const failListeners = new Set();
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch (e) { failListeners.forEach((fn) => fn(e)); return false; }
}

function save() {
  write();
  listeners.forEach((fn) => fn(state));
}

export const store = {
  get settings() { return state.settings; },
  get last() { return state.last; },
  get marks() { return state.marks; },

  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  onSaveError(fn) { failListeners.add(fn); },

  setSetting(key, value) {
    state.settings = cleanSettings({ ...state.settings, [key]: value });
    save();
  },

  // Appelé souvent pendant le défilement : on n'avertit pas les écouteurs.
  setLast(s, a, o) {
    const last = cleanLast({ s, a, o: Math.round(o * 1000) / 1000, t: Date.now() });
    if (!last) return;
    state.last = last;
    write();
  },

  mark(s, a) { return state.marks[`${s}:${a}`] || null; },

  updateMark(s, a, patch) {
    const id = `${s}:${a}`;
    const now = Date.now();
    if (!idOk(id)) return;
    const next = cleanMark({ c: null, note: '', t: now, ...state.marks[id], ...patch, u: now });
    if (!next) delete state.marks[id];
    else state.marks[id] = next;
    save();
  },

  exportJSON() {
    return JSON.stringify({ app: 'ishrak', version: 1, exported: new Date().toISOString(), ...state }, null, 2);
  },

  // Fusionne une sauvegarde : pour chaque verset, la version la plus récente gagne.
  importJSON(text) {
    const bad = new Error('Ce fichier ne ressemble pas à une sauvegarde Ishrak.');
    let data;
    try { data = JSON.parse(text); } catch (e) { throw bad; }
    if (!data || data.app !== 'ishrak' || !data.marks || typeof data.marks !== 'object') throw bad;
    let count = 0;
    for (const [id, m] of Object.entries(cleanMarks(data.marks))) {
      const mine = state.marks[id];
      if (!mine || m.u > mine.u) { state.marks[id] = m; count++; }
    }
    const last = cleanLast(data.last);
    if (last && (!state.last || last.t > state.last.t)) state.last = last;
    save();
    return count;
  },
};

// Demande au navigateur de ne pas effacer nos données quand l'espace manque.
export function askPersistence() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((ok) => { if (!ok) navigator.storage.persist(); }).catch(() => {});
  }
}
