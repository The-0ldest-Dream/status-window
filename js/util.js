/* Status Window - utilities. Everything hangs off window.SW (no build step, no modules). */
(function () {
  'use strict';
  const SW = (window.SW = window.SW || {});
  const U = (SW.util = {});

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.pad = (n) => String(n).padStart(2, '0');
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.round1 = (n) => Math.round(n * 10) / 10;

  // Dates are LOCAL (midnight rolls over at your midnight, not UTC's).
  U.dateKey = (d) => d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  U.todayStr = () => U.dateKey(new Date());
  U.parseKey = (k) => {
    const p = String(k).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  };
  U.addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  U.isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  U.daysInYear = (y) => (U.isLeap(y) ? 366 : 365);
  U.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  U.MON3 = U.MONTHS.map((m) => m.slice(0, 3));

  // tiny pub/sub so game logic never touches the DOM
  const handlers = {};
  SW.on = (ev, fn) => {
    (handlers[ev] = handlers[ev] || []).push(fn);
  };
  SW.emit = (ev, data) => {
    (handlers[ev] || []).forEach((fn) => {
      try {
        fn(data);
      } catch (e) {
        console.error(e);
      }
    });
  };
})();
