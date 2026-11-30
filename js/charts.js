/* ============================================================
   Finanças Pessoais — gráficos SVG (sem dependências)
   ============================================================ */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function num(v) { return Number.isFinite(Number(v)) ? Number(v) : 0; }

  function donut(el, options) {
    if (!el) return;
    const opts = options || {};
    const items = (opts.items || []).filter((i) => num(i.value) > 0);
    const total = num(opts.total != null ? opts.total : items.reduce((a, b) => a + num(b.value), 0));
    if (!items.length || total <= 0) { el.innerHTML = ''; return; }
    const format = typeof opts.format === 'function' ? opts.format : (v) => String(v);
    const size = 168;
    const center = size / 2;
    const radius = 64;
    const thickness = 23;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    let segments = '';
    for (const item of items) {
      const value = num(item.value);
      const rawLen = (value / total) * circumference;
      const gap = items.length > 1 ? Math.min(3, rawLen * 0.25) : 0;
      const len = Math.max(rawLen - gap, 0);
      segments += `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${esc(item.color || '#94a3b8')}" stroke-width="${thickness}" stroke-dasharray="${len.toFixed(2)} ${(circumference - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${center} ${center})"><title>${esc(item.label)}: ${esc(format(value))}</title></circle>`;
      offset += rawLen;
    }
    el.innerHTML = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Distribuição por categoria">
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" style="stroke:var(--surface-3)" stroke-width="${thickness}"></circle>
      ${segments}
    </svg>
    <div class="donut-center"><strong>${esc(opts.centerValue || '')}</strong><span>${esc(opts.centerLabel || '')}</span></div>`;
  }

  function niceStep(value) {
    const v = value > 0 ? value : 1;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / pow;
    const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nice * pow;
  }

  function bars(el, series, options) {
    if (!el) return;
    const opts = options || {};
    const data = Array.isArray(series) ? series : [];
    if (!data.length) { el.innerHTML = ''; return; }
    const formatAxis = typeof opts.formatAxis === 'function' ? opts.formatAxis : (v) => String(v);
    const formatFull = typeof opts.formatFull === 'function' ? opts.formatFull : (v) => String(v);
    const monthLabel = typeof opts.monthLabel === 'function' ? opts.monthLabel : (k) => k;
    const W = 640;
    const H = 248;
    const pad = { l: 46, r: 8, t: 12, b: 28 };
    const plotW = W - pad.l - pad.r;
    const plotH = H - pad.t - pad.b;
    let max = 1;
    for (const s of data) max = Math.max(max, num(s.income), num(s.expense));
    const step = niceStep(max / 4);
    const top = step * 4;
    const group = plotW / data.length;
    const barW = Math.max(4, Math.min(20, group * 0.26));
    const showEvery = data.length > 8 ? 2 : 1;
    let svg = `<svg class="bars-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Receitas e despesas por mês">`;

    for (let i = 0; i <= 4; i++) {
      const value = step * i;
      const y = pad.t + plotH * (1 - i / 4);
      svg += `<line class="grid-line" x1="${pad.l}" y1="${y.toFixed(2)}" x2="${W - pad.r}" y2="${y.toFixed(2)}"></line>`;
      svg += `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(2)}" text-anchor="end">${esc(formatAxis(value))}</text>`;
    }

    data.forEach((s, i) => {
      const cx = pad.l + group * (i + 0.5);
      const income = num(s.income);
      const expense = num(s.expense);
      const ih = plotH * (income / top);
      const eh = plotH * (expense / top);
      if (ih > 0) {
        svg += `<rect class="bar bar-income" x="${(cx - barW - 1.5).toFixed(2)}" y="${(pad.t + plotH - ih).toFixed(2)}" width="${barW.toFixed(2)}" height="${ih.toFixed(2)}" rx="4"><title>${esc(monthLabel(s.key))} — Receitas: ${esc(formatFull(income))}</title></rect>`;
      }
      if (eh > 0) {
        svg += `<rect class="bar bar-expense" x="${(cx + 1.5).toFixed(2)}" y="${(pad.t + plotH - eh).toFixed(2)}" width="${barW.toFixed(2)}" height="${eh.toFixed(2)}" rx="4"><title>${esc(monthLabel(s.key))} — Despesas: ${esc(formatFull(expense))}</title></rect>`;
      }
      if (i % showEvery === 0 || i === data.length - 1) {
        svg += `<text x="${cx.toFixed(2)}" y="${H - 8}" text-anchor="middle">${esc(monthLabel(s.key))}</text>`;
      }
    });

    svg += `<line x1="${pad.l}" y1="${pad.t + plotH}" x2="${W - pad.r}" y2="${pad.t + plotH}" style="stroke:var(--border-strong)"></line>`;
    svg += '</svg>';
    el.innerHTML = svg;
  }

  global.FinancasCharts = { donut, bars };
})(window);
