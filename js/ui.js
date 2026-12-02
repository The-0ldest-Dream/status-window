/* Status Window - UI shell. Views live in views.js; this file owns routing, overlays and every action. */
(function () {
  'use strict';
  const SW = window.SW, U = SW.util, G = SW.game, ST = SW.store, A = SW.audio, S = SW.state;
  const $ = U.$, esc = U.esc;
  const UI = (SW.ui = {});

  UI.views = {};
  UI.view = 'home';
  UI.params = [];
  UI.routineDay = G.todayDayKey();
  const now = new Date();
  UI.year = now.getFullYear();
  UI.recap = { y: now.getFullYear(), m: now.getMonth() };

  UI.icon = (name, cls) => `<svg class="ic ${cls || ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  const NAV = [
    { id: 'home', label: 'Home', icon: 'home', tab: true },
    { id: 'quests', label: 'Quests', icon: 'check-square', tab: true },
    { id: 'routine', label: 'Routine', icon: 'calendar', tab: true },
    { id: 'progress', label: 'Progress', icon: 'trend', tab: true },
    { id: 'tree', label: 'Growth Tree', icon: 'branch', tab: true, tabLabel: 'Tree' },
    { id: 'logs', label: 'Logs', icon: 'book' },
    { id: 'notifications', label: 'Notifications', icon: 'bell' },
    { id: 'settings', label: 'Settings', icon: 'sliders' },
  ];

  /* ---------------- routing ---------------- */
  UI.parseHash = () => {
    const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    return { view: parts[0] || 'home', params: parts.slice(1) };
  };
  UI.go = (path) => {
    const target = '#/' + path;
    if (location.hash !== target) location.hash = target;
    UI.route(); // render right away; the hashchange listener below only handles back/forward
  };
  UI.route = () => {
    const h = UI.parseHash();
    let v = UI.views[h.view] ? h.view : 'home';
    if (!ST.hasProfile()) v = 'setup';
    if (v === 'progress' && UI.view !== 'progress') {
      const n = new Date();
      UI.year = n.getFullYear();
      UI.recap = { y: n.getFullYear(), m: n.getMonth() };
    }
    if (v === 'routine' && UI.view !== 'routine') UI.routineDay = G.todayDayKey();
    UI.view = v;
    UI.params = h.params;
    UI.render(true);
  };
  UI.refresh = () => UI.render(false);

  UI.render = (toTop) => {
    const y = window.scrollY;
    const view = UI.views[UI.view];
    const setup = UI.view === 'setup';
    $('#app').classList.toggle('setup-mode', setup);
    document.body.classList.toggle('is-setup', setup);
    const navView = UI.view === 'help' ? 'settings' : UI.view;
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === navView));
    $('#page-title').textContent = view.title;
    $('#view').innerHTML = view.render(UI.params);
    const hasProfile = ST.hasProfile();
    $('#side-name').textContent = hasProfile ? S.character.name : '';
    $('#side-rank').textContent = hasProfile ? G.rankLabel() : '';
    $('#side-rank').classList.toggle('crimson', S.playerRank >= 6);
    $('#side-avatar').textContent = hasProfile ? (S.character.name || '?').charAt(0).toUpperCase() : '';
    const pending = hasProfile && S.quests.some((q) => !q.done);
    $('#bell-dot').hidden = !pending;
    const mb = $('#music-btn');
    mb.classList.toggle('on', A.musicOn);
    mb.setAttribute('aria-pressed', A.musicOn ? 'true' : 'false');
    mb.innerHTML = UI.icon(A.musicOn ? 'music' : 'music-off');
    if (view.after) view.after(UI.params);
    window.scrollTo(0, toTop ? 0 : y);
  };

  UI.mount = () => {
    const sideNav = NAV.map((n) => `<button class="nav-item" data-nav="${n.id}" data-action="go" data-to="${n.id}">${UI.icon(n.icon)}<span>${n.label}</span></button>`).join('');
    $('#side-nav').innerHTML = sideNav;
    $('#tabbar').innerHTML = NAV.filter((n) => n.tab)
      .map((n) => `<button class="tab" data-nav="${n.id}" data-action="go" data-to="${n.id}">${UI.icon(n.icon)}<span>${n.tabLabel || n.label}</span></button>`).join('');

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', () => {
      const h = UI.parseHash();
      if (h.view !== UI.view || h.params.join('/') !== UI.params.join('/')) UI.route();
    });

    SW.on('change', UI.refresh);
    SW.on('gain', (d) => UI.toast(d.text));
    SW.on('rankup', (d) => UI.rankToast(d.rank));
  };

  /* ---------------- theme ---------------- */
  UI.applyTheme = (t) => {
    if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
  };
  function setTheme(t) {
    ST.setTheme(t);
    UI.applyTheme(t);
    A.theme();
    UI.refresh();
  }

  /* ---------------- toasts ---------------- */
  UI.toast = (text) => {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1900);
    setTimeout(() => el.remove(), 2300);
  };

  UI.rankToast = (rank) => {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = 'rank-toast' + (G.RANKS.indexOf(rank) >= 6 ? ' crimson' : '');
    el.innerHTML = `<span>RANK UP</span><b>${rank}</b><p>Congratulations, ${esc(S.character.name || 'Hunter')}.</p>`;
    root.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2700);
    setTimeout(() => el.remove(), 3200);
  };

  /* ---------------- modals ---------------- */
  UI.openModal = (html) => {
    $('#modal-root').innerHTML = `<div class="modal-backdrop" data-action="closeModal"><div class="modal-card" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = $('#modal-root input:not([type=checkbox]), #modal-root button.btn');
    if (first) setTimeout(() => first.focus(), 30);
  };
  UI.closeModal = () => { $('#modal-root').innerHTML = ''; };
  let confirmCb = null;
  UI.confirm = (o) => {
    confirmCb = o.onOk;
    UI.openModal(
      `<div class="confirm">${o.danger ? `<div class="warn-ic">${UI.icon('alert')}</div>` : ''}<h2>${esc(o.title)}</h2><p class="muted">${esc(o.text)}</p>` +
      `<div class="modal-actions"><button class="btn ghost" data-action="closeModal">Cancel</button>` +
      `<button class="btn ${o.danger ? 'danger-solid' : 'primary'}" data-action="confirmOk">${esc(o.ok || 'Confirm')}</button></div></div>`
    );
  };

  UI.itemForm = (kind, day) => {
    const isQuest = kind === 'quest';
    return (
      `<form data-form="${isQuest ? 'addQuest' : 'addRoutine'}"${day ? ` data-day="${day}"` : ''}>` +
      `<h2>${isQuest ? 'New quest' : 'New task'}${day ? ` <span class="muted">· ${U.DAYS_LONG[day]}</span>` : ''}</h2>` +
      `<div class="field"><label for="f-name">Name</label><input id="f-name" name="name" required maxlength="60" autocomplete="off" placeholder="e.g. Morning run"></div>` +
      `<div class="field-row"><div class="field"><label for="f-target">Target</label><input id="f-target" name="target" type="number" min="1" step="any" value="1" inputmode="decimal"></div>` +
      `<div class="field"><label for="f-unit">Unit</label><input id="f-unit" name="unit" maxlength="12" placeholder="reps, km, pages" autocomplete="off"></div></div>` +
      `<div class="field"><label for="f-cat">Category</label><input id="f-cat" name="category" maxlength="24" placeholder="Strength, Skills, Body…" autocomplete="off">` +
      `<div class="chips">${G.STATS.map((s) => `<button type="button" class="chip" data-action="pickCategory" data-value="${s.label}">${s.label}</button>`).join('')}</div>` +
      `<p class="hint">A stat name links it to that stat. Anything else earns a general point.</p></div>` +
      `<label class="switch-row"><span><b>${isQuest ? 'Boss quest' : 'Boss task'}</b><small>Highlighted in crimson</small></span><input type="checkbox" name="boss" class="switch"></label>` +
      `<div class="modal-actions"><button type="button" class="btn ghost" data-action="closeModal">Cancel</button><button class="btn primary">Add</button></div></form>`
    );
  };

  /* ---------------- penalty overlay ---------------- */
  let penTimer = null;
  UI.showPenalty = () => {
    if ($('#penalty')) return;
    A.penalty();
    const el = document.createElement('div');
    el.id = 'penalty';
    el.className = 'penalty';
    el.innerHTML =
      `<div class="pen-box"><div class="pen-ic">${UI.icon('alert')}</div>` +
      `<p class="pen-warn">[WARNING: DAILY QUEST INCOMPLETION PENALTY INITIATED]</p>` +
      `<div class="pen-time" id="pen-time">04:00:00</div>` +
      `<button class="btn danger-solid" data-action="closePenalty">Return to dashboard</button></div>`;
    document.body.appendChild(el);
    let left = 4 * 3600;
    clearInterval(penTimer);
    penTimer = setInterval(() => {
      left = Math.max(0, left - 1);
      const t = $('#pen-time');
      if (t) t.textContent = U.pad(Math.floor(left / 3600)) + ':' + U.pad(Math.floor((left % 3600) / 60)) + ':' + U.pad(left % 60);
      if (!left) clearInterval(penTimer);
    }, 1000);
  };
  UI.closePenalty = () => {
    clearInterval(penTimer);
    const el = $('#penalty');
    if (el) el.remove();
    UI.go('home');
  };

  /* ---------------- glitch error windows (4 taps on empty space) ---------------- */
  let emptyClicks = 0;
  UI.spawnErrors = () => {
    const root = $('#err-root');
    for (let i = 0; i < 10; i++) {
      const w = document.createElement('div');
      w.className = 'err-window';
      w.style.top = 4 + Math.random() * 78 + '%';
      w.style.left = 2 + Math.random() * 72 + '%';
      w.style.transform = `rotate(${(Math.random() * 10 - 5).toFixed(1)}deg)`;
      w.innerHTML =
        `<svg class="err-tri" viewBox="0 0 40 36"><polygon points="20,2 38,34 2,34"/><text x="20" y="27" text-anchor="middle">!</text></svg>` +
        `<div class="err-text">[ ERROR ]</div>`;
      root.appendChild(w);
      setTimeout(() => w.classList.add('fade'), 2600 + i * 250);
      setTimeout(() => w.remove(), 3100 + i * 250);
    }
  };

  /* ---------------- events ---------------- */
  const INTERACTIVE = 'button, a, input, textarea, select, label, summary, [data-action], .modal-backdrop, .penalty, .err-window, .toast, .rank-toast';

  function formData(f) {
    const fd = new FormData(f);
    return {
      name: String(fd.get('name') || '').trim(),
      target: parseFloat(fd.get('target')) > 0 ? parseFloat(fd.get('target')) : 1,
      unit: String(fd.get('unit') || '').trim(),
      category: String(fd.get('category') || '').trim() || 'General',
      boss: fd.get('boss') === 'on',
    };
  }

  function onClick(e) {
    const t = e.target;
    A.firstGesture();
    if (t.closest('.err-window')) return;
    const el = t.closest('[data-action]');
    if (!t.closest(INTERACTIVE)) {
      emptyClicks++;
      if (emptyClicks > 3) { UI.spawnErrors(); A.glitch(); emptyClicks = 0; }
      return;
    }
    emptyClicks = 0;
    if (!el) { if (t.closest('button, a')) A.click(); return; }
    const fn = UI.actions[el.dataset.action];
    if (!fn) return;
    const own = fn(el, e);
    if (!own) A.click();
  }

  function onSubmit(e) {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = UI.forms[f.dataset.form];
    if (fn) fn(f);
  }

  function onChange(e) {
    if (e.target.id !== 'import-file') return;
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const r = ST.importJSON(String(reader.result));
      if (r.ok) { G.dailyReset(); UI.toast('Backup imported'); UI.go('home'); UI.refresh(); }
      else UI.toast(r.error);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if ($('#modal-root').firstChild) UI.closeModal();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-action]:not(button):not(input)')) {
      e.preventDefault();
      e.target.click();
    }
  }

  /* ---------------- actions ---------------- */
  UI.actions = {
    go: (el) => { UI.go(el.dataset.to); },
    openStat: (el) => { A.tap(); UI.go(G.meta(el.dataset.stat).go); return true; },
    spend: (el) => { G.spend(el.dataset.stat); return true; },
    toggleQuest: (el) => { G.toggleQuest(+el.dataset.i); return true; },
    toggleRoutine: (el) => { if (!G.toggleRoutine(el.dataset.day, +el.dataset.i)) UI.toast('Only today\u2019s tasks can be completed'); return true; },
    newQuest: () => UI.openModal(UI.itemForm('quest')),
    newTask: () => UI.openModal(UI.itemForm('task', UI.routineDay)),
    pickCategory: (el) => {
      const inp = $('#modal-root input[name=category]');
      if (inp) inp.value = el.dataset.value;
    },
    renameQuest: (el) => {
      const i = +el.dataset.i;
      UI.openModal(
        `<form data-form="renameQuest" data-i="${i}"><h2>Rename quest</h2><div class="field"><label for="f-rename">Name</label>` +
        `<input id="f-rename" name="name" required maxlength="60" value="${esc(S.quests[i].name)}" autocomplete="off"></div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" data-action="closeModal">Cancel</button><button class="btn primary">Save</button></div></form>`
      );
    },
    removeQuest: (el) => {
      const i = +el.dataset.i;
      UI.confirm({ title: 'Remove this quest?', text: `"${S.quests[i].name}" will be deleted.`, ok: 'Remove', danger: true, onOk: () => G.removeQuest(i) });
    },
    removeTask: (el) => { G.removeRoutine(el.dataset.day, +el.dataset.i); },
    routineDay: (el) => { UI.routineDay = el.dataset.day; UI.refresh(); },
    removeLog: (el) => { G.removeLog(el.dataset.key, +el.dataset.i); },
    failQuest: () => {
      UI.confirm({ title: 'Trigger the penalty?', text: 'This simulates failing your daily quests and starts the penalty countdown.', ok: 'Trigger penalty', danger: true, onOk: () => UI.showPenalty() });
    },
    closePenalty: () => { UI.closePenalty(); },
    yearNav: (el) => {
      const y = UI.year + (+el.dataset.d);
      const start = +S.startDate.slice(0, 4);
      if (y > new Date().getFullYear() || y < start) return true;
      UI.year = y;
      UI.refresh();
    },
    monthNav: (el) => {
      let m = UI.recap.m + (+el.dataset.d), y = UI.recap.y;
      if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
      const n = new Date();
      const startD = U.parseKey(S.startDate);
      if (y * 12 + m > n.getFullYear() * 12 + n.getMonth() || y * 12 + m < startD.getFullYear() * 12 + startD.getMonth()) return true;
      UI.recap = { y, m };
      UI.refresh();
    },
    treeSelect: (el) => {
      A.tap();
      document.querySelectorAll('.tree-hot, .tree-chip').forEach((h) => h.classList.toggle('active', h.dataset.name === el.dataset.name));
      $('#tree-info').innerHTML = `<h3>${esc(el.dataset.name)}</h3><p>${esc(el.dataset.desc)}</p>`;
      $('#tree-info').classList.add('open');
      return true;
    },
    tapRank: (el) => { A.tap(); el.classList.add('tap'); setTimeout(() => el.classList.remove('tap'), 600); return true; },
    toggleTheme: () => { setTheme(ST.getTheme() === 'light' ? 'dark' : 'light'); return true; },
    setTheme: (el) => { setTheme(el.dataset.value); return true; },
    toggleMusic: () => { A.setMusic(!A.musicOn); UI.refresh(); },
    exportData: () => {
      const blob = new Blob([ST.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'status-window-backup-' + U.todayStr() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    importPick: () => { const f = $('#import-file'); if (f) f.click(); },
    editProfile: () => { UI.go('setup'); },
    wipeAsk: () => {
      UI.confirm({
        title: 'Erase all data?',
        text: 'Every profile, stat, quest, streak, log and history will be lost. This cannot be undone.',
        ok: 'Erase everything', danger: true,
        onOk: () => { ST.wipeAll(); A.glitch(); UI.go('setup'); UI.refresh(); },
      });
    },
    closeModal: (el, e) => { if (el.classList.contains('modal-backdrop') && e.target !== el) return true; UI.closeModal(); },
    confirmOk: () => { const f = confirmCb; confirmCb = null; UI.closeModal(); if (f) f(); },
  };

  UI.forms = {
    setup: (f) => {
      const fd = new FormData(f);
      const ch = {
        name: String(fd.get('name') || '').trim() || 'Unknown',
        age: String(fd.get('age') || '').trim() || '0',
        cls: String(fd.get('cls') || '').trim() || 'None',
        title: String(fd.get('title') || '').trim() || 'None',
      };
      ST.applyCharacter(ch);
      G.dailyReset();
      UI.year = new Date().getFullYear();
      UI.go('home');
    },
    addQuest: (f) => { const d = formData(f); if (!d.name) return; if (d.boss) A.boss(); G.addQuest(d); UI.closeModal(); UI.toast('Quest added'); },
    renameQuest: (f) => { const n = String(new FormData(f).get('name') || '').trim(); G.renameQuest(+f.dataset.i, n); UI.closeModal(); },
    addRoutine: (f) => { const d = formData(f); if (!d.name) return; if (d.boss) A.boss(); G.addRoutine(f.dataset.day, d); UI.closeModal(); UI.toast('Task added'); },
    addLog: (f) => {
      const input = f.querySelector('input[name=text]');
      const v = input.value.trim();
      if (!v) return;
      A.point();
      G.addLog(f.dataset.key, v);
    },
  };
})();
