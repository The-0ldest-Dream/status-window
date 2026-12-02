/* Status Window - SVG charts. Each function returns a markup string; colours come from CSS classes/variables. */
(function () {
  'use strict';
  const SW = window.SW, U = SW.util, esc = U.esc;
  const C = (SW.charts = {});

  /* progress ring */
  C.ring = (pct, size) => {
    size = size || 84;
    const stroke = 8, r = (size - stroke) / 2, c = 2 * Math.PI * r;
    const off = c * (1 - U.clamp(pct, 0, 100) / 100), h = size / 2;
    return (
      `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${Math.round(pct)} percent">` +
      `<circle class="ring-bg" cx="${h}" cy="${h}" r="${r}" fill="none" stroke-width="${stroke}"/>` +
      `<circle class="ring-fg" cx="${h}" cy="${h}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" ` +
      `stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${h} ${h})"/>` +
      `<text class="ring-text" x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${Math.round(pct)}%</text></svg>`
    );
  };

  /* pentagon radar; items = [{axis,label,value}] ; labels are tappable */
  C.radar = (items) => {
    const W = 360, H = 330, cx = 180, cy = 160, R = 98, n = items.length;
    const pt = (i, r) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    const f = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
    let g = '';
    [0.25, 0.5, 0.75, 1].forEach((k) => {
      g += `<polygon class="rd-ring" points="${items.map((_, i) => f(pt(i, R * k))).join(' ')}"/>`;
    });
    items.forEach((it, i) => {
      const o = pt(i, R);
      g += `<line class="rd-spoke" x1="${cx}" y1="${cy}" x2="${o[0].toFixed(1)}" y2="${o[1].toFixed(1)}"/>`;
    });
    const data = items.map((it, i) => f(pt(i, (R * U.clamp(it.value, 0, 100)) / 100)));
    g += `<polygon class="rd-data" points="${data.join(' ')}"/>`;
    items.forEach((it, i) => {
      const p = pt(i, (R * U.clamp(it.value, 0, 100)) / 100);
      g += `<circle class="rd-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5"/>`;
    });
    items.forEach((it, i) => {
      const lp = pt(i, R + 30);
      const anchor = lp[0] < cx - 8 ? 'end' : lp[0] > cx + 8 ? 'start' : 'middle';
      g +=
        `<g class="rd-label" data-action="openStat" data-stat="${it.axis}" tabindex="0" role="link" aria-label="${esc(it.label)} ${it.value}">` +
        `<text class="rd-name" x="${lp[0].toFixed(1)}" y="${(lp[1] - 2).toFixed(1)}" text-anchor="${anchor}">${esc(it.label)}</text>` +
        `<text class="rd-val" x="${lp[0].toFixed(1)}" y="${(lp[1] + 14).toFixed(1)}" text-anchor="${anchor}">${it.value}</text></g>`;
    });
    return (
      `<svg class="radar" viewBox="0 0 ${W} ${H}" role="img" aria-label="Attribute pentagon">` +
      `<defs><linearGradient id="rdg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.55"/>` +
      `<stop offset="1" style="stop-color:var(--accent-2);stop-opacity:.22"/></linearGradient></defs>${g}</svg>`
    );
  };

  /* line + area chart; points = [{v,label}] */
  C.line = (points, opt) => {
    opt = opt || {};
    const suffix = opt.suffix || '', dec = opt.decimals || 0, gid = opt.id || 'lg';
    const W = 600, H = 220, pl = 44, pr = 16, pt = 22, pb = 28;
    const max = Math.max(1, ...points.map((p) => p.v));
    const n = points.length, step = n > 1 ? (W - pl - pr) / (n - 1) : 0;
    const X = (i) => pl + i * step, Y = (v) => H - pb - (v / max) * (H - pt - pb);
    const line = points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
    const area = `${line} L${X(n - 1).toFixed(1)},${H - pb} L${X(0).toFixed(1)},${H - pb} Z`;
    let g = '';
    [0, 0.5, 1].forEach((k) => {
      const y = H - pb - k * (H - pt - pb);
      g += `<line class="ch-grid" x1="${pl}" y1="${y.toFixed(1)}" x2="${W - pr}" y2="${y.toFixed(1)}"/>`;
      g += `<text class="ch-axis" x="${pl - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${(max * k).toFixed(dec)}${suffix}</text>`;
    });
    g += `<path d="${area}" fill="url(#${gid})"/><path class="ch-line" d="${line}"/>`;
    points.forEach((p, i) => {
      g += `<circle class="${i === n - 1 ? 'ch-dot last' : 'ch-dot'}" cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${i === n - 1 ? 5 : 3}"/>`;
    });
    [0, 1, 2, 3, 4].forEach((k) => {
      const i = Math.round((k * (n - 1)) / 4);
      g += `<text class="ch-axis" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="${k === 0 ? 'start' : k === 4 ? 'end' : 'middle'}">${esc(points[i].label)}</text>`;
    });
    const lx = X(n - 1), ly = Y(points[n - 1].v);
    g += `<text class="ch-call" x="${Math.min(lx, W - pr - 6).toFixed(1)}" y="${(ly - 12).toFixed(1)}" text-anchor="end">${points[n - 1].v}${suffix}</text>`;
    return (
      `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">` +
      `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.35"/>` +
      `<stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>${g}</svg>`
    );
  };

  /* GitHub-style calendar year: one cell per day. runMap = {date: km}; start/today are "YYYY-MM-DD" */
  C.heatmap = (year, runMap, startKey, todayKey) => {
    const cell = 11, pitch = 14, left = 30, top = 20;
    const jan1 = new Date(year, 0, 1), offset = jan1.getDay(), total = U.daysInYear(year);
    const weeks = Math.ceil((offset + total) / 7);
    const W = left + weeks * pitch, H = top + 7 * pitch;
    let g = '';
    for (let m = 0; m < 12; m++) {
      const idx = Math.round((new Date(year, m, 1) - jan1) / 86400000);
      g += `<text class="hm-label" x="${left + Math.floor((offset + idx) / 7) * pitch}" y="12">${U.MON3[m]}</text>`;
    }
    ['Mon', 'Wed', 'Fri'].forEach((d, k) => {
      g += `<text class="hm-label" x="0" y="${top + (1 + k * 2) * pitch + 9}">${d}</text>`;
    });
    for (let i = 0; i < total; i++) {
      const d = new Date(year, 0, 1 + i), key = U.dateKey(d);
      const col = Math.floor((offset + i) / 7), row = (offset + i) % 7;
      const km = runMap[key] || 0;
      let cls = 'idle', tip = key;
      if (key > todayKey) cls = 'future';
      else if (key >= startKey) { cls = km > 0 ? 'ran' : 'missed'; tip += km > 0 ? ' · ran ' + km + ' km' : ' · no run'; }
      g += `<rect class="hm-cell ${cls}" x="${left + col * pitch}" y="${top + row * pitch}" width="${cell}" height="${cell}" rx="3"><title>${tip}</title></rect>`;
    }
    return `<svg class="heatmap" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Running calendar ${year}">${g}</svg>`;
  };
})();
