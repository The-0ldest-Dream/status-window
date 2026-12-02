/* Status Window - screens. Each view = { title, render(params) -> html, after() }. */
(function () {
  'use strict';
  const SW = window.SW, U = SW.util, G = SW.game, ST = SW.store, C = SW.charts, UI = SW.ui, S = SW.state;
  const esc = U.esc, ic = UI.icon;
  const V = UI.views;

  /* ---------- helpers ---------- */
  const greeting = () => {
    const h = new Date().getHours();
    return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  };
  const dateLabel = () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  /* last 14 days of a {date: number} map; `carry` keeps the last known value for days with no entry */
  function series14(map, carry) {
    const out = [], today = new Date();
    const startKey = U.dateKey(U.addDays(today, -13));
    let last = 0;
    if (carry) Object.keys(map).sort().forEach((k) => { if (k < startKey) last = map[k]; });
    for (let i = 13; i >= 0; i--) {
      const d = U.addDays(today, -i), k = U.dateKey(d);
      if (carry && map[k] !== undefined) last = map[k];
      out.push({ v: carry ? last : map[k] || 0, label: d.getMonth() + 1 + '/' + d.getDate() });
    }
    return out;
  }

  const tile = (label, value, sub) =>
    `<div class="tile"><span class="tile-label">${label}</span><b class="tile-value">${value}</b>${sub ? `<span class="tile-sub">${sub}</span>` : ''}</div>`;

  const itemRow = (it, i, opts) => {
    const target = it.target || 1, unit = it.unit ? ' ' + esc(it.unit) : '';
    const link = it.statLink ? `<span class="badge link">${esc(G.meta(it.statLink).label)}</span>` : '';
    const attrs = opts.toggle;
    return (
      `<div class="q-item${it.done ? ' done' : ''}${it.boss ? ' boss' : ''}">` +
      `<button class="check${it.done ? ' on' : ''}" ${attrs} aria-label="${it.done ? 'Mark incomplete' : 'Mark complete'}" aria-pressed="${it.done}"${opts.locked ? ' data-locked="1"' : ''}>${ic('check')}</button>` +
      `<div class="q-body"><div class="q-name">${esc(it.name)}${it.boss ? ' <span class="badge boss">BOSS</span>' : ''}</div>` +
      `<div class="q-meta"><span>${it.done ? target : 0} / ${target}${unit}</span><span class="badge">${esc(it.category)}</span>${link}</div></div>` +
      `<div class="q-actions">${opts.actions}</div></div>`
    );
  };

  /* ---------- setup ---------- */
  V.setup = {
    title: 'Create status',
    render() {
      const editing = ST.hasProfile(), c = S.character;
      const v = (k, d) => esc(editing ? c[k] : d);
      return (
        `<div class="setup">` +
        `<button class="corner left" data-action="wipeAsk" data-tip="Erase data" aria-label="Erase all data">${ic('trash')}</button>` +
        `<button class="corner right" data-action="toggleTheme" data-tip="${ST.getTheme() === 'light' ? 'Darkness' : 'Light'}" aria-label="Change appearance">${ic('contrast')}</button>` +
        `<div class="setup-card"><div class="brand-mark">${ic('hex', 'big')}</div>` +
        `<h1>${editing ? 'Edit status' : 'Create your status'}</h1>` +
        `<p class="muted">All five stats start at <b>0</b>. The only way up is doing the work.</p>` +
        `<form data-form="setup">` +
        `<div class="field"><label for="s-name">Name</label><input id="s-name" name="name" maxlength="30" autocomplete="off" value="${v('name', 'Shadow')}"></div>` +
        `<div class="field-row"><div class="field"><label for="s-age">Age</label><input id="s-age" name="age" type="number" min="0" inputmode="numeric" value="${v('age', '25')}"></div>` +
        `<div class="field"><label for="s-cls">Class / job</label><input id="s-cls" name="cls" maxlength="24" autocomplete="off" value="${v('cls', 'Assassin')}"></div></div>` +
        `<div class="field"><label for="s-title">Title</label><input id="s-title" name="title" maxlength="30" autocomplete="off" value="${v('title', 'Lost In Dark')}"></div>` +
        `<button class="btn primary block">${editing ? 'Save' : 'Generate status'}</button>` +
        (editing ? `<button type="button" class="btn ghost block" data-action="go" data-to="home">Cancel</button>` : '') +
        `<p class="hint center">Name + age work like a login: use a new pair to start fresh, or an old one to restore that profile.</p></form></div></div>`
      );
    },
  };

  /* ---------- home ---------- */
  function statRow(s) {
    const m = G.meta(s.axis), tier = G.tier(s.value), can = S.pointPool > 0 && s.value < G.MAXV;
    return (
      `<div class="stat-row" data-action="openStat" data-stat="${s.axis}" tabindex="0" role="link">` +
      `<span class="dot" style="background:${m.color};box-shadow:0 0 12px ${m.color}66"></span>` +
      `<div class="stat-body"><div class="stat-line"><b>${m.label}</b><span class="tier t-${tier.toLowerCase()}">${tier}</span></div>` +
      `<div class="bar"><i style="width:${s.value}%;background:linear-gradient(90deg,${m.color},${m.color}99)"></i></div></div>` +
      `<span class="stat-num">${s.value}<small>/100</small></span>` +
      `<button class="plus" data-action="spend" data-stat="${s.axis}" aria-label="Spend a point on ${m.label}"${can ? '' : ' disabled'}>${ic('plus')}</button></div>`
    );
  }

  V.home = {
    title: 'Home',
    render() {
      const c = S.character, g = G.completion(), sum = G.statSum();
      const radar = S.stats.map((s) => ({ axis: s.axis, label: G.meta(s.axis).label, value: s.value }));
      const rt = G.todayRoutine(), day = G.todayDayKey();
      return (
        `<section class="hero card"><div class="hero-id"><div class="avatar">${esc((c.name || '?').charAt(0).toUpperCase())}</div>` +
        `<div><p class="eyebrow">${greeting()}</p><h1 class="hero-name">${esc(c.name)}</h1>` +
        `<p class="muted">${esc(c.cls)}${c.title ? ' · ' + esc(c.title) : ''}</p></div></div>` +
        `<button class="rank-chip${S.playerRank >= 6 ? ' crimson' : ''}" data-action="tapRank" aria-label="Rank ${G.rankLabel()}"><span>RANK</span><b>${G.rankLabel()}</b></button></section>` +

        `<div class="grid kpis">` +
        `<button class="card kpi" data-action="go" data-to="quests"><div class="kpi-ring">${C.ring(g.pct)}</div><div><span class="kpi-label">Today</span><b class="kpi-value">${g.done}/${g.total}</b><span class="kpi-sub">quests done</span></div></button>` +
        `<button class="card kpi" data-action="go" data-to="progress/running"><div><span class="kpi-label">Streak</span><b class="kpi-value">${S.streak}</b><span class="kpi-sub">day${S.streak === 1 ? '' : 's'} · best ${S.longestStreak}</span></div></button>` +
        `<div class="card kpi"><div><span class="kpi-label">Points</span><b class="kpi-value">${S.pointPool}</b><span class="kpi-sub">to spend on stats</span></div></div>` +
        `<div class="card kpi"><div class="kpi-ring">${C.ring(sum / 5)}</div><div><span class="kpi-label">Rank progress</span><b class="kpi-value">${sum}</b><span class="kpi-sub">of 500 to rank up</span></div></div></div>` +

        `<div class="grid cols-2"><section class="card"><div class="card-head"><h2>Attributes</h2><span class="muted small">Tap a name to open it</span></div>${C.radar(radar)}</section>` +
        `<section class="card"><div class="card-head"><h2>Stats</h2><span class="muted small">${S.pointPool} point${S.pointPool === 1 ? '' : 's'} available</span></div>` +
        `<div class="stat-list">${S.stats.map(statRow).join('')}</div></section></div>` +

        `<section class="card"><div class="card-head"><h2>Today&rsquo;s routine</h2><button class="link-btn" data-action="go" data-to="routine">Open ${ic('chev-r')}</button></div>` +
        (rt.length
          ? `<div class="q-list">${rt.slice(0, 5).map((it, i) => itemRow(it, i, { toggle: `data-action="toggleRoutine" data-day="${day}" data-i="${i}"`, actions: '' })).join('')}</div>`
          : `<p class="muted">Nothing planned for ${U.DAYS_LONG[day]}. Add tasks in Routine.</p>`) +
        `</section>`
      );
    },
  };

  /* ---------- quests ---------- */
  V.quests = {
    title: 'Daily quests',
    render() {
      const g = G.completion();
      const rows = S.quests.map((q, i) =>
        itemRow(q, i, {
          toggle: `data-action="toggleQuest" data-i="${i}"`,
          actions: `<button class="icon-btn" data-action="renameQuest" data-i="${i}" aria-label="Rename">${ic('edit')}</button>` +
                   `<button class="icon-btn" data-action="removeQuest" data-i="${i}" aria-label="Remove">${ic('trash')}</button>`,
        })).join('');
      return (
        `<div class="page-head"><div><h1>Daily quests</h1><p class="muted">${dateLabel()} · ${g.done} of ${g.total} complete</p></div>` +
        `<button class="btn primary" data-action="newQuest">${ic('plus')} New quest</button></div>` +
        `<div class="bar big"><i style="width:${g.pct}%"></i></div>` +
        `<div class="q-list spaced">${rows || '<p class="empty">No quests yet. Add one to get started.</p>'}</div>` +
        `<section class="card danger-card"><div><h2>Fail today&rsquo;s quests</h2><p class="muted">Simulates missing your quests and starts the penalty countdown.</p></div>` +
        `<button class="btn danger" data-action="failQuest">${ic('alert')} Trigger timeout</button></section>`
      );
    },
  };

  /* ---------- routine ---------- */
  const ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  V.routine = {
    title: 'Routine',
    render() {
      const today = G.todayDayKey(), day = UI.routineDay, list = S.routines[day] || [], isToday = day === today;
      const tabs = ORDER.map((d) =>
        `<button class="day-tab${d === day ? ' active' : ''}${d === today ? ' today' : ''}" data-action="routineDay" data-day="${d}">${d}</button>`).join('');
      const rows = list.map((it, i) =>
        itemRow(it, i, {
          locked: !isToday,
          toggle: isToday ? `data-action="toggleRoutine" data-day="${day}" data-i="${i}"` : `disabled`,
          actions: `<button class="icon-btn" data-action="removeTask" data-day="${day}" data-i="${i}" aria-label="Remove">${ic('trash')}</button>`,
        })).join('');
      return (
        `<div class="page-head"><div><h1>Weekly routine</h1><p class="muted">Plan each day. Tasks reset when their day comes around.</p></div>` +
        `<button class="btn primary" data-action="newTask">${ic('plus')} Add task</button></div>` +
        `<div class="day-tabs">${tabs}</div>` +
        `<h2 class="sec">${U.DAYS_LONG[day]}${isToday ? ' <span class="badge link">Today</span>' : ''}</h2>` +
        (!isToday ? `<p class="muted small">Planning view — tasks can be completed on the day itself.</p>` : '') +
        `<div class="q-list spaced">${rows || '<p class="empty">No tasks for this day yet.</p>'}</div>`
      );
    },
  };

  /* ---------- progress (Strength -> overview, Agility -> running) ---------- */
  V.progress = {
    title: 'Progress',
    render(params) {
      const tab = params[0] === 'running' ? 'running' : 'overview';
      const seg =
        `<div class="seg"><button class="seg-btn${tab === 'overview' ? ' active' : ''}" data-action="go" data-to="progress/overview">Overview</button>` +
        `<button class="seg-btn${tab === 'running' ? ' active' : ''}" data-action="go" data-to="progress/running">Running</button></div>`;
      const startY = +S.startDate.slice(0, 4), thisY = new Date().getFullYear();

      if (tab === 'overview') {
        const r = UI.recap, ms = G.monthStats(r.y, r.m), n = new Date();
        const startD = U.parseKey(S.startDate);
        const canPrev = r.y * 12 + r.m > startD.getFullYear() * 12 + startD.getMonth();
        const canNext = r.y * 12 + r.m < n.getFullYear() * 12 + n.getMonth();
        return (
          `<div class="page-head"><div><h1>Progress</h1><p class="muted">Strength · total growth and monthly recap</p></div>${seg}</div>` +
          `<section class="card"><div class="card-head"><h2>Total stats</h2><span class="muted small">last 14 days · max 500</span></div>${C.line(series14(S.statSumHistory, true), { id: 'lg-total' })}</section>` +
          `<section class="card"><div class="card-head"><h2>Monthly recap</h2><div class="stepper">` +
          `<button class="icon-btn" data-action="monthNav" data-d="-1" aria-label="Previous month"${canPrev ? '' : ' disabled'}>${ic('chev-l')}</button>` +
          `<b>${U.MONTHS[r.m]} ${r.y}</b>` +
          `<button class="icon-btn" data-action="monthNav" data-d="1" aria-label="Next month"${canNext ? '' : ' disabled'}>${ic('chev-r')}</button></div></div>` +
          `<div class="tiles">` +
          tile('Quests completed', ms.quests) + tile('Days fully completed', `${ms.fullDays}<small> / ${ms.tracked}</small>`) +
          tile('Distance run', ms.km + '<small> km</small>') + tile('Points earned', ms.points) +
          tile('Current streak', S.streak + '<small> d</small>') + tile('Best streak', S.longestStreak + '<small> d</small>') +
          `</div></section>`
        );
      }

      const yearRuns = Object.keys(S.runHistory).filter((k) => k.indexOf(UI.year + '-') === 0 && S.runHistory[k] > 0);
      const km = U.round1(yearRuns.reduce((a, k) => a + S.runHistory[k], 0));
      return (
        `<div class="page-head"><div><h1>Progress</h1><p class="muted">Agility · running and consistency</p></div>${seg}</div>` +
        `<div class="tiles three">${tile('Current streak', S.streak + '<small> d</small>')}${tile('Best streak', S.longestStreak + '<small> d</small>')}` +
        `${tile('Run in ' + UI.year, yearRuns.length + '<small> days</small>', km + ' km')}</div>` +
        `<section class="card"><div class="card-head"><h2>Running</h2><span class="muted small">last 14 days</span></div>${C.line(series14(S.runHistory, false), { suffix: 'km', decimals: 1, id: 'lg-run' })}</section>` +
        `<section class="card"><div class="card-head"><h2>Calendar</h2><div class="stepper">` +
        `<button class="icon-btn" data-action="yearNav" data-d="-1" aria-label="Previous year"${UI.year > startY ? '' : ' disabled'}>${ic('chev-l')}</button><b>${UI.year}</b>` +
        `<button class="icon-btn" data-action="yearNav" data-d="1" aria-label="Next year"${UI.year < thisY ? '' : ' disabled'}>${ic('chev-r')}</button></div></div>` +
        `<div class="heat-scroll">${C.heatmap(UI.year, S.runHistory, S.startDate, U.todayStr())}</div>` +
        `<div class="legend"><span><i class="sw ran"></i>Ran</span><span><i class="sw missed"></i>No run</span><span><i class="sw idle"></i>Before you started</span><span><i class="sw future"></i>Upcoming</span></div></section>`
      );
    },
    after() {
      const sc = document.querySelector('.heat-scroll');
      if (sc && UI.year === new Date().getFullYear()) {
        const w = sc.scrollWidth, frac = (new Date().getMonth() + 0.5) / 12;
        sc.scrollLeft = Math.max(0, w * frac - sc.clientWidth / 2);
      }
    },
  };

  /* ---------- logs (Wealth / Skills / Knowledge) ---------- */
  V.logs = {
    title: 'Logs',
    render(params) {
      const key = ['wealth', 'skills', 'knowledge'].indexOf(params[0]) >= 0 ? params[0] : 'wealth';
      const m = G.meta(key.toUpperCase()), list = S.customLists[key];
      const seg = '<div class="seg">' + ['wealth', 'skills', 'knowledge'].map((k) =>
        `<button class="seg-btn${k === key ? ' active' : ''}" data-action="go" data-to="logs/${k}">${G.meta(k.toUpperCase()).label}</button>`).join('') + '</div>';
      return (
        `<div class="page-head"><div><h1>${m.label} log</h1><p class="muted">${m.blurb} Each entry earns a point.</p></div>${seg}</div>` +
        `<form class="log-form" data-form="addLog" data-key="${key}"><input name="text" maxlength="120" autocomplete="off" placeholder="Add an entry…" aria-label="New entry">` +
        `<button class="btn primary">${ic('plus')} Add</button></form>` +
        `<div class="list">${list.map((t, i) =>
          `<div class="list-row"><span>${esc(t)}</span><button class="icon-btn" data-action="removeLog" data-key="${key}" data-i="${i}" aria-label="Remove entry">${ic('trash')}</button></div>`).join('') ||
          '<p class="empty">Nothing logged yet.</p>'}</div>`
      );
    },
  };

  /* ---------- growth tree ---------- */
  const HOTSPOTS = [
    ['UPPER BRANCH', 'The upper central branch of the World Tree.', 'left:32%;top:0%;width:36%;height:30%'],
    ['LEFT BRANCH', 'A major branch extending from the central trunk.', 'left:2%;top:8%;width:40%;height:46%'],
    ['RIGHT BRANCH', 'A major branch extending toward the right side of the tree.', 'left:58%;top:8%;width:40%;height:46%'],
    ['CENTRAL TRUNK', 'The central core of the World Tree.', 'left:38%;top:36%;width:24%;height:34%'],
    ['ROOTS', 'The foundation of the World Tree.', 'left:14%;top:66%;width:72%;height:34%'],
  ];
  V.tree = {
    title: 'Growth Tree',
    render() {
      let particles = '';
      for (let i = 0; i < 14; i++) {
        particles += `<span style="left:${(2 + Math.random() * 96).toFixed(1)}%;animation-duration:${(4 + Math.random() * 4).toFixed(2)}s;animation-delay:${(Math.random() * 5).toFixed(2)}s"></span>`;
      }
      return (
        `<div class="page-head"><div><h1>Growth Tree</h1><p class="muted">Tap a part of the tree to learn about it.</p></div></div>` +
        `<div class="tree-frame"><img class="tree-img" src="assets/tree.webp" alt="Glowing World Tree" draggable="false">` +
        `<div class="tree-particles">${particles}</div>` +
        HOTSPOTS.map((h) => `<div class="tree-hot" style="${h[2]}" data-action="treeSelect" data-name="${h[0]}" data-desc="${esc(h[1])}" tabindex="0" role="button" aria-label="${h[0]}"></div>`).join('') +
        `</div><div class="chips tree-chips">${HOTSPOTS.map((h) => `<button class="chip tree-chip" data-action="treeSelect" data-name="${h[0]}" data-desc="${esc(h[1])}">${h[0]}</button>`).join('')}</div>` +
        `<div class="tree-info" id="tree-info"></div>`
      );
    },
  };

  /* ---------- notifications ---------- */
  V.notifications = {
    title: 'Notifications',
    render() {
      const g = G.completion(), items = [];
      const open = g.total - g.done;
      if (g.total && open) items.push(['warn', 'Quests pending', `${open} of ${g.total} daily quests are still open today.`, 'quests']);
      else if (g.total) items.push(['good', 'All quests complete', 'Nice work — today is done.', 'quests']);
      const rt = G.todayRoutine(), rtOpen = rt.filter((t) => !t.done).length;
      if (rtOpen) items.push(['info', 'Routine tasks open', `${rtOpen} task${rtOpen === 1 ? '' : 's'} planned for today.`, 'routine']);
      if (S.pointPool > 0) items.push(['info', 'Unspent points', `You have ${S.pointPool} point${S.pointPool === 1 ? '' : 's'} to spend on stats.`, 'home']);
      items.push(['info', 'Streak', `Current streak: ${S.streak} day${S.streak === 1 ? '' : 's'} (best ${S.longestStreak}).`, 'progress/running']);
      items.push(['info', 'Rank', `Rank ${G.rankLabel()} — ${G.statSum()} of 500 stat points toward the next one.`, 'home']);
      items.push(['warn', 'Reminder', 'Missing a day triggers the penalty countdown.', null]);
      const icon = { warn: 'alert', good: 'check', info: 'info' };
      return (
        `<div class="page-head"><div><h1>Notifications</h1><p class="muted">What needs your attention.</p></div></div>` +
        `<div class="list">${items.map((n) =>
          `<${n[3] ? `button data-action="go" data-to="${n[3]}"` : 'div'} class="notif ${n[0]}"><span class="notif-ic">${ic(icon[n[0]])}</span>` +
          `<span><b>${n[1]}</b><span class="muted">${n[2]}</span></span></${n[3] ? 'button' : 'div'}>`).join('')}</div>`
      );
    },
  };

  /* ---------- settings ---------- */
  V.settings = {
    title: 'Settings',
    render() {
      const c = S.character, light = ST.getTheme() === 'light', A = SW.audio;
      return (
        `<div class="page-head"><div><h1>Settings</h1><p class="muted">Profile, appearance and your data.</p></div></div>` +
        `<section class="card set"><h2>Profile</h2><div class="set-row"><div><b>${esc(c.name)}</b><span class="muted">${esc(c.cls)} · age ${esc(c.age)} · rank ${G.rankLabel()}</span></div>` +
        `<button class="btn ghost" data-action="editProfile">${ic('edit')} Edit / switch</button></div></section>` +
        `<section class="card set"><h2>Appearance</h2><div class="seg wide"><button class="seg-btn${light ? '' : ' active'}" data-action="setTheme" data-value="dark">Darkness</button>` +
        `<button class="seg-btn${light ? ' active' : ''}" data-action="setTheme" data-value="light">Light &middot; Divine</button></div></section>` +
        `<section class="card set"><h2>Sound</h2><div class="set-row"><div><b>Background music</b><span class="muted">Soft ambient loop. Starts after your first tap.</span></div>` +
        `<button class="switch-btn${A.musicOn ? ' on' : ''}" data-action="toggleMusic" role="switch" aria-checked="${A.musicOn}" aria-label="Background music"><i></i></button></div></section>` +
        `<section class="card set"><h2>Data</h2><div class="set-row"><div><b>Backup</b><span class="muted">Export everything as a file, or restore one.</span></div>` +
        `<div class="btn-row"><button class="btn ghost" data-action="exportData">${ic('download')} Export</button>` +
        `<button class="btn ghost" data-action="importPick">${ic('upload')} Import</button></div></div>` +
        `<input type="file" id="import-file" accept="application/json,.json" hidden>` +
        `<div class="set-row"><div><b>Erase all data</b><span class="muted">Removes every profile on this device.</span></div>` +
        `<button class="btn danger" data-action="wipeAsk">${ic('trash')} Erase</button></div></section>` +
        `<section class="card set"><h2>Help</h2><div class="set-row"><div><b>Instructions</b><span class="muted">How every feature works.</span></div>` +
        `<button class="btn ghost" data-action="go" data-to="help">Open ${ic('chev-r')}</button></div>` +
        `<div class="set-row"><div><b>Install as an app</b><span class="muted">When hosted over https, use your browser&rsquo;s Install or Add to Home Screen option. It appears as &ldquo;System&rdquo;.</span></div></div></section>`
      );
    },
  };

  /* ---------- instructions ---------- */
  const HELP = [
    ['Home', 'Your status at a glance: today&rsquo;s quests, streak, points and the attribute pentagon.'],
    ['Stats &amp; points', 'Every stat and your point pool start at 0. Spend points with the + buttons. Earn them from quests (+1), a finished day (+2) and log entries (+1).'],
    ['Rank', 'Get all five stats to 100 to rank up (E → SSS). Each rank-up clears the pentagon so you can climb again, until SSS which stays maxed. SS and above glow crimson.'],
    ['Wealth · Skills · Knowledge', 'Tap those names on the pentagon (or the stat rows) to open their logs. Adding an entry earns a point.'],
    ['Strength', 'Tap Strength to open Progress → Overview: total-stats chart and the monthly recap.'],
    ['Agility &amp; running', 'Tap Agility to open Progress → Running: streaks, a 14-day chart and a full-year calendar. Any quest with &ldquo;run&rdquo; or &ldquo;jog&rdquo; in its name feeds Agility and the running chart; several on one day add together.'],
    ['Daily quests', 'Tick quests as you finish them. They reset at your local midnight; finishing them all extends your streak.'],
    ['New quest', 'Set a name, target, unit, category and optionally a crimson Boss quest. If the category is a stat name, the quest feeds that stat directly (and for Wealth, Skills or Knowledge it also adds a log entry). Other categories earn a general point.'],
    ['Routine', 'Plan different tasks for each weekday, with the same options as quests. Only today&rsquo;s tasks can be completed; they reset the next time that day comes around.'],
    ['Growth Tree', 'Tap the trunk, branches or roots to read about each part.'],
    ['Penalty', 'Missing a day starts a 4-hour countdown. You can also trigger it manually from Quests to see how it works.'],
    ['Backup', 'Settings → Export saves your data to a file; Import restores it (including backups from the earlier single-file version).'],
    ['Name + age', 'These work like a login. A new pair starts a fresh character; an old pair restores that profile.'],
    ['Appearance &amp; music', 'Switch between Darkness and Light · Divine in Settings (or the top-right button on the create screen). The note icon in the top bar toggles music.'],
    ['Erase data', 'The trash button on the create screen, or Settings → Erase, wipes everything on this device after a warning.'],
  ];
  V.help = {
    title: 'Instructions',
    render() {
      return (
        `<div class="page-head"><div><h1>Instructions</h1><p class="muted">Everything the system does, briefly.</p></div>` +
        `<button class="btn ghost" data-action="go" data-to="settings">${ic('chev-l')} Settings</button></div>` +
        `<div class="list">${HELP.map((h) => `<div class="help-item"><b>${h[0]}</b><p>${h[1]}</p></div>`).join('')}</div>`
      );
    },
  };
})();
