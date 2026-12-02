/* Status Window - rules of the system. No DOM in here: the UI listens to SW.emit('change' | 'gain' | 'rankup'). */
(function () {
  'use strict';
  const SW = window.SW, U = SW.util, ST = SW.store, S = SW.state;
  const G = (SW.game = {});
  const A = () => SW.audio;

  const MAXV = 100;
  G.MAXV = MAXV;
  G.RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  G.STATS = [
    { axis: 'STRENGTH', label: 'Strength', color: '#ff6b81', blurb: 'Raw power built through physical training.', go: 'progress/overview' },
    { axis: 'WEALTH', label: 'Wealth', color: '#f5c451', blurb: 'Money, resources and the habits behind them.', go: 'logs/wealth' },
    { axis: 'SKILLS', label: 'Skills', color: '#34d399', blurb: 'Abilities you practise and refine.', go: 'logs/skills' },
    { axis: 'KNOWLEDGE', label: 'Knowledge', color: '#5b8cff', blurb: 'What you learn and understand.', go: 'logs/knowledge' },
    { axis: 'AGILITY', label: 'Agility', color: '#c084fc', blurb: 'Speed and endurance, fed by running.', go: 'progress/running' },
  ];
  G.meta = (axis) => G.STATS.find((s) => s.axis === axis);
  G.stat = (axis) => S.stats.find((s) => s.axis === axis);
  G.tier = (v) => (v >= 75 ? 'LEGENDARY' : v >= 50 ? 'HEROIC' : v >= 25 ? 'RARE' : 'NORMAL');
  G.statSum = () => S.stats.reduce((a, s) => a + s.value, 0);
  G.todayDayKey = () => ST.DAY_KEYS[new Date().getDay()];
  G.rankLabel = () => G.RANKS[S.playerRank];

  /* ---- keyword / category detection ---- */
  G.isRunning = (name) => /run|jog/i.test(name || '');
  G.pentagon = (cat) => {
    const c = String(cat || '').trim().toUpperCase();
    return ST.AXES.indexOf(c) >= 0 ? c : null;
  };
  G.links = (name, category) => {
    const running = G.isRunning(name);
    const statLink = running ? 'AGILITY' : G.pentagon(category);
    const logKey = { WEALTH: 'wealth', SKILLS: 'skills', KNOWLEDGE: 'knowledge' }[statLink] || null;
    return { statLink, logKey, isRunLog: running };
  };

  /* ---- history trackers (feed the charts and the monthly recap) ---- */
  G.recalcStatSum = () => { S.statSumHistory[U.todayStr()] = G.statSum(); };
  G.recalcQuestsDone = () => { S.questsDoneHistory[U.todayStr()] = S.quests.filter((q) => q.done).length; };
  G.recalcRun = () => {
    const sum = (list) => list.filter((q) => q.isRunLog && q.done).reduce((a, q) => a + (parseFloat(q.target) || 0), 0);
    S.runHistory[U.todayStr()] = U.round1(sum(S.quests) + sum(S.routines[G.todayDayKey()] || []));
  };

  /* ---- points + stats ---- */
  G.addPoints = (n) => {
    S.pointPool += n;
    const k = U.todayStr();
    S.pointsHistory[k] = (S.pointsHistory[k] || 0) + n;
  };

  G.checkRankUp = () => {
    const allMax = S.stats.every((s) => s.value >= MAXV);
    if (allMax && !S.playerRankMaxed) {
      const prev = S.playerRank;
      S.playerRank = Math.min(S.playerRank + 1, G.RANKS.length - 1);
      S.playerRankMaxed = true;
      if (S.playerRank !== prev) {
        A().rankUp();
        SW.emit('rankup', { rank: G.RANKS[S.playerRank] });
      }
      if (S.playerRank < G.RANKS.length - 1) {
        // every rank-up clears the pentagon so there is always room to climb again (SSS stays maxed)
        S.stats.forEach((s) => (s.value = 0));
        S.pointPool = 10;
        S.playerRankMaxed = false;
      }
      G.recalcStatSum();
    } else if (!allMax) {
      S.playerRankMaxed = false;
    }
  };

  G.bumpStat = (axis, n) => {
    const s = G.stat(axis);
    if (!s) return;
    s.value = Math.min(MAXV, s.value + n);
    G.recalcStatSum();
    G.checkRankUp();
  };

  G.spend = (axis) => {
    const s = G.stat(axis);
    if (!s || S.pointPool <= 0 || s.value >= MAXV) return false;
    S.pointPool -= 1;
    s.value += 1;
    A().point();
    G.recalcStatSum();
    G.checkRankUp();
    ST.save();
    SW.emit('change');
    return true;
  };

  /* completing a quest/task: a linked stat gets the point directly, otherwise it goes to the general pool */
  function reward(item) {
    let text;
    if (item.statLink) {
      G.bumpStat(item.statLink, 1);
      text = '+1 ' + G.meta(item.statLink).label;
    } else {
      G.addPoints(1);
      text = '+1 point';
    }
    if (item.logKey) {
      S.customLists[item.logKey].push(item.name);
      text += ' · logged';
    }
    item.counted = true;
    SW.emit('gain', { text });
  }

  /* ---- daily quests ---- */
  G.completion = () => {
    const total = S.quests.length;
    const done = S.quests.filter((q) => q.done).length;
    return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
  };

  G.toggleQuest = (i) => {
    const q = S.quests[i];
    if (!q) return;
    q.done = !q.done;
    if (q.done) { A().complete(); if (!q.counted) reward(q); } else A().click();
    G.recalcQuestsDone();
    if (q.isRunLog) G.recalcRun();
    ST.save();
    SW.emit('change');
  };

  G.addQuest = (d) => {
    const l = G.links(d.name, d.category);
    S.quests.push({
      name: d.name, target: d.target, unit: d.unit, category: d.category || 'General', boss: !!d.boss,
      statLink: l.statLink, isRunLog: l.isRunLog, logKey: l.logKey, done: false, counted: false,
    });
    ST.save();
    SW.emit('change');
  };

  G.renameQuest = (i, name) => {
    const q = S.quests[i];
    if (!q || !name) return;
    q.name = name;
    const running = G.isRunning(name);
    q.isRunLog = running;
    q.statLink = running ? 'AGILITY' : q.statLink === 'AGILITY' ? null : q.statLink;
    G.recalcRun();
    ST.save();
    SW.emit('change');
  };

  G.removeQuest = (i) => {
    S.quests.splice(i, 1);
    G.recalcQuestsDone();
    G.recalcRun();
    ST.save();
    SW.emit('change');
  };

  /* ---- weekly routine (only today's tasks can be completed) ---- */
  G.todayRoutine = () => S.routines[G.todayDayKey()] || [];

  G.toggleRoutine = (day, i) => {
    if (day !== G.todayDayKey()) return false;
    const it = (S.routines[day] || [])[i];
    if (!it) return false;
    it.done = !it.done;
    if (it.done) { A().complete(); if (!it.counted) reward(it); } else A().click();
    if (it.isRunLog) G.recalcRun();
    ST.save();
    SW.emit('change');
    return true;
  };

  G.addRoutine = (day, d) => {
    const l = G.links(d.name, d.category);
    S.routines[day].push({
      name: d.name, target: d.target, unit: d.unit, category: d.category || 'General', boss: !!d.boss,
      statLink: l.statLink, isRunLog: l.isRunLog, logKey: l.logKey, done: false, counted: false,
    });
    ST.save();
    SW.emit('change');
  };

  G.removeRoutine = (day, i) => {
    S.routines[day].splice(i, 1);
    G.recalcRun();
    ST.save();
    SW.emit('change');
  };

  /* ---- logs (wealth / skills / knowledge) ---- */
  G.addLog = (key, text) => {
    if (!S.customLists[key] || !text) return;
    S.customLists[key].push(text);
    G.addPoints(1);
    SW.emit('gain', { text: '+1 point' });
    ST.save();
    SW.emit('change');
  };
  G.removeLog = (key, i) => {
    S.customLists[key].splice(i, 1);
    ST.save();
    SW.emit('change');
  };

  /* ---- daily rollover: streak, history, penalty ---- */
  G.dailyReset = () => {
    const out = { penalty: false, changed: false };
    if (!ST.hasProfile()) return out;
    const today = U.todayStr();
    if (!S.lastResetDate) { S.lastResetDate = today; return out; }
    if (S.lastResetDate === today) return out;
    if (S.lastResetDate > today) { S.lastResetDate = today; ST.save(); return out; } // clock moved back

    const last = S.lastResetDate;
    const hasQuests = S.quests.length > 0;
    const allDone = hasQuests && S.quests.every((q) => q.done);
    let gap = false;

    if (hasQuests) {
      S.history[last] = allDone;
      // days the app was never opened count as missed
      let d = U.addDays(U.parseKey(last), 1);
      while (U.dateKey(d) < today) { S.history[U.dateKey(d)] = false; gap = true; d = U.addDays(d, 1); }
      if (allDone) {
        const reached = S.streak + 1;
        S.longestStreak = Math.max(S.longestStreak, reached);
        S.streak = gap ? 0 : reached;
        S.lastResetDate = today; // so addPoints credits the new day
        G.addPoints(2);
        A().dayComplete();
      } else {
        S.streak = 0;
      }
    }

    S.quests.forEach((q) => { q.done = false; q.counted = false; });
    ST.DAY_KEYS.forEach((d) => S.routines[d].forEach((it) => { it.done = false; it.counted = false; }));
    S.lastResetDate = today;
    G.recalcQuestsDone();
    G.recalcStatSum();
    ST.save();
    SW.emit('change');
    out.changed = true;
    out.penalty = hasQuests && (!allDone || gap);
    return out;
  };

  /* ---- misc helpers for the UI ---- */
  G.monthStats = (y, m) => {
    const pre = y + '-' + U.pad(m + 1);
    const sum = (o) => Object.keys(o).filter((k) => k.indexOf(pre) === 0).reduce((a, k) => a + (Number(o[k]) || 0), 0);
    const today = U.todayStr();
    let fullDays = Object.keys(S.history).filter((k) => k.indexOf(pre) === 0 && S.history[k] === true).length;
    if (today.indexOf(pre) === 0 && S.history[today] === undefined && S.quests.length && S.quests.every((q) => q.done)) fullDays++;
    const monthStart = new Date(y, m, 1), monthEnd = new Date(y, m + 1, 0);
    const from = new Date(Math.max(monthStart, U.parseKey(S.startDate)));
    const to = new Date(Math.min(monthEnd, U.parseKey(today)));
    const tracked = Math.max(0, Math.round((to - from) / 86400000) + 1);
    return {
      quests: Math.round(sum(S.questsDoneHistory)), fullDays, tracked,
      km: U.round1(sum(S.runHistory)), points: Math.round(sum(S.pointsHistory)),
      daysRun: Object.keys(S.runHistory).filter((k) => k.indexOf(pre) === 0 && S.runHistory[k] > 0).length,
    };
  };
})();
