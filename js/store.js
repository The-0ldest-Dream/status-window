/* Status Window - state and persistence.
   One profile = one save, keyed by name + age (like a login). Save format is backwards compatible
   with backups exported from the earlier single-file version. */
(function () {
  'use strict';
  const SW = window.SW, U = SW.util;
  const ST = (SW.store = {});

  const AXES = ['STRENGTH', 'WEALTH', 'SKILLS', 'KNOWLEDGE', 'AGILITY'];
  const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LOG_KEYS = ['wealth', 'skills', 'knowledge'];
  const PREFIX = 'shadowProfile_';
  const LAST = 'shadowLastProfile';
  ST.AXES = AXES;
  ST.DAY_KEYS = DAY_KEYS;
  ST.LOG_KEYS = LOG_KEYS;

  /* ---- safe localStorage (some browsers throw on file:// or in private mode) ---- */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsRemove(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  ST.getPref = lsGet;
  ST.setPref = lsSet;

  /* ---- defaults ---- */
  function quest(name, target, unit, category, statLink, isRunLog) {
    return { name, target, unit, category, boss: false, statLink: statLink || null, isRunLog: !!isRunLog, logKey: null, done: false, counted: false };
  }
  function defaultQuests() {
    return [
      quest('Push-ups', 100, '', 'Strength', 'STRENGTH'),
      quest('Sit-ups', 100, '', 'Strength', 'STRENGTH'),
      quest('Squats', 100, '', 'Strength', 'STRENGTH'),
      quest('Running', 10, 'km', 'Agility', 'AGILITY', true),
    ];
  }
  function emptyRoutines() {
    const r = {};
    DAY_KEYS.forEach((d) => (r[d] = []));
    return r;
  }
  function freshState() {
    return {
      character: { name: '', age: '', cls: '', title: '' },
      stats: AXES.map((a) => ({ axis: a, value: 0 })),
      quests: defaultQuests(),
      customLists: { wealth: [], skills: [], knowledge: [] },
      routines: emptyRoutines(),
      pointPool: 0,
      streak: 0,
      longestStreak: 0,
      history: {},
      runHistory: {},
      pointsHistory: {},
      questsDoneHistory: {},
      statSumHistory: {},
      startDate: U.todayStr(),
      lastResetDate: U.todayStr(),
      playerRank: 0,
      playerRankMaxed: false,
    };
  }

  const S = (SW.state = freshState());
  SW.meta = { profileKey: null };

  /* ---- normalisation (also migrates older saves/backups) ---- */
  const num = (v, d) => { v = Number(v); return isFinite(v) ? v : d; };
  const arr = (a) => (Array.isArray(a) ? a.map((x) => String(x)) : []);
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.assign({}, o) : {});

  function normItem(q) {
    q = q || {};
    return {
      name: String(q.name || 'Task'),
      target: num(q.target, 1) > 0 ? num(q.target, 1) : 1,
      unit: String(q.unit || ''),
      category: String(q.category || 'General'),
      boss: !!q.boss,
      statLink: AXES.indexOf(q.statLink) >= 0 ? q.statLink : null,
      isRunLog: !!q.isRunLog,
      logKey: LOG_KEYS.indexOf(q.logKey) >= 0 ? q.logKey : null,
      done: !!q.done,
      counted: !!q.counted,
    };
  }

  function earliestKey(o) {
    const keys = [].concat(
      Object.keys(o.history), Object.keys(o.runHistory), Object.keys(o.pointsHistory),
      Object.keys(o.questsDoneHistory), Object.keys(o.statSumHistory)
    ).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    return keys[0] || null;
  }

  function normalize(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const out = {
      character: Object.assign({ name: '', age: '', cls: '', title: '' }, obj(raw.character)),
      stats: AXES.map((a) => {
        const s = (Array.isArray(raw.stats) ? raw.stats : []).find((x) => x && x.axis === a);
        return { axis: a, value: U.clamp(num(s && s.value, 0), 0, 100) };
      }),
      quests: Array.isArray(raw.quests) ? raw.quests.map(normItem) : defaultQuests(),
      customLists: {
        wealth: arr(raw.customLists && raw.customLists.wealth),
        skills: arr(raw.customLists && raw.customLists.skills),
        knowledge: arr(raw.customLists && raw.customLists.knowledge),
      },
      routines: emptyRoutines(),
      pointPool: Math.max(0, num(raw.pointPool, 0)),
      streak: Math.max(0, num(raw.streak, 0)),
      longestStreak: Math.max(0, num(raw.longestStreak, 0)),
      history: obj(raw.history),
      runHistory: obj(raw.runHistory),
      pointsHistory: obj(raw.pointsHistory),
      questsDoneHistory: obj(raw.questsDoneHistory),
      statSumHistory: obj(raw.statSumHistory),
      lastResetDate: /^\d{4}-\d{2}-\d{2}$/.test(raw.lastResetDate) ? raw.lastResetDate : U.todayStr(),
      playerRank: U.clamp(Math.round(num(raw.playerRank, 0)), 0, 7),
      playerRankMaxed: !!raw.playerRankMaxed,
    };
    DAY_KEYS.forEach((d) => {
      out.routines[d] = Array.isArray(raw.routines && raw.routines[d]) ? raw.routines[d].map(normItem) : [];
    });
    out.longestStreak = Math.max(out.longestStreak, out.streak);
    const known = earliestKey(out);
    out.startDate = /^\d{4}-\d{2}-\d{2}$/.test(raw.startDate) ? raw.startDate : (known && known < out.lastResetDate ? known : out.lastResetDate);
    // self-heal: a save stuck at "all stats maxed" below the top rank gets its pentagon cleared
    if (out.playerRankMaxed && out.playerRank < 7 && out.stats.every((s) => s.value >= 100)) {
      out.stats.forEach((s) => (s.value = 0));
      out.pointPool = 10;
      out.playerRankMaxed = false;
    }
    return out;
  }

  function replace(next) {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, next);
  }
  ST.reset = () => replace(freshState());

  /* ---- profiles ---- */
  ST.profileKey = (name, age) =>
    (String(name || '').trim().toLowerCase() || 'unknown') + '_' + (String(age || '').trim().toLowerCase() || '0');
  ST.hasProfile = () => !!SW.meta.profileKey;
  ST.exists = (key) => !!lsGet(PREFIX + key);
  ST.lastKey = () => lsGet(LAST);

  ST.save = () => {
    if (!SW.meta.profileKey) return;
    lsSet(PREFIX + SW.meta.profileKey, JSON.stringify(S));
    lsSet(LAST, SW.meta.profileKey);
  };

  ST.load = (key) => {
    const raw = lsGet(PREFIX + key);
    if (!raw) return false;
    try {
      replace(normalize(JSON.parse(raw)));
      SW.meta.profileKey = key;
      return true;
    } catch (e) {
      return false;
    }
  };

  ST.listProfiles = () => {
    const out = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) {
          try {
            const s = JSON.parse(window.localStorage.getItem(k));
            const c = (s && s.character) || {};
            out.push({ key: k.slice(PREFIX.length), name: c.name || '?', age: c.age || '', cls: c.cls || '', rank: s.playerRank || 0 });
          } catch (e) { /* skip corrupt */ }
        }
      }
    } catch (e) { /* storage blocked */ }
    return out;
  };

  /* Create or switch profile from the setup form. Same name+age edits the current profile in place. */
  ST.applyCharacter = (ch) => {
    const key = ST.profileKey(ch.name, ch.age);
    let created = false;
    if (key !== SW.meta.profileKey) {
      if (ST.exists(key) && ST.load(key)) {
        /* restored existing profile */
      } else {
        replace(freshState());
        created = true;
      }
      SW.meta.profileKey = key;
    }
    Object.assign(S.character, { name: ch.name, age: ch.age, cls: ch.cls, title: ch.title });
    ST.save();
    return { created, key };
  };

  ST.wipeAll = () => {
    const drop = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.indexOf(PREFIX) === 0 || k === LAST)) drop.push(k);
      }
    } catch (e) { /* ignore */ }
    drop.forEach(lsRemove);
    replace(freshState());
    SW.meta.profileKey = null;
  };

  ST.exportJSON = () => JSON.stringify(S, null, 2);

  ST.importJSON = (text) => {
    let raw;
    try { raw = JSON.parse(text); } catch (e) { return { ok: false, error: 'That file is not valid JSON.' }; }
    if (!raw || typeof raw !== 'object' || (!raw.stats && !raw.character)) {
      return { ok: false, error: 'That file does not look like a Status Window backup.' };
    }
    const next = normalize(raw);
    replace(next);
    SW.meta.profileKey = ST.profileKey(next.character.name, next.character.age);
    ST.save();
    return { ok: true };
  };

  /* ---- appearance ---- */
  ST.getTheme = () => (lsGet('appTheme') === 'light' ? 'light' : 'dark');
  ST.setTheme = (t) => lsSet('appTheme', t === 'light' ? 'light' : 'dark');
})();
