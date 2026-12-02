/* Status Window - boot. */
(function () {
  'use strict';
  const SW = window.SW, ST = SW.store, G = SW.game, A = SW.audio, UI = SW.ui;

  function boot() {
    A.initPrefs();
    UI.applyTheme(ST.getTheme());
    const last = ST.lastKey();
    if (last) ST.load(last);
    const res = G.dailyReset();
    UI.mount();
    UI.route();
    if (res.penalty) UI.showPenalty();

    const tick = () => {
      const r = G.dailyReset();
      if (r.changed) UI.refresh();
      if (r.penalty) UI.showPenalty();
    };
    setInterval(tick, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    // the welcome screen closes on its own timer, whatever happens during boot
    const splash = document.getElementById('splash');
    const hide = () => { splash.classList.add('hide'); setTimeout(() => splash.classList.add('gone'), 1200); };
    const t = setTimeout(hide, 1900);
    splash.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(t); hide(); });
    try { boot(); } catch (e) { console.error('boot failed', e); }
  });
})();
