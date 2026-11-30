/* ============================================================
   Finanças Pessoais — interface
   ============================================================ */
(function () {
  'use strict';

  const Store = window.FinancasStore;
  const Charts = window.FinancasCharts;
  const Drive = window.FinancasDrive;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  const ui = {
    view: 'dashboard',
    month: Store.smartMonthKey(),
    txFilter: { search: '', type: 'all', category: 'all' }
  };

  let modalOnClose = null;
  let modalGen = 0;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function icon(name, cls) {
    return `<svg class="ico ${cls || ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  }
  function money(n) { return brl.format(Number(n) || 0); }
  function compact(n) {
    const v = Number(n) || 0;
    if (Math.abs(v) >= 1000) return (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
    return v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }
  function pct(n, digits) {
    const v = Number(n) || 0;
    return v.toLocaleString('pt-BR', { maximumFractionDigits: digits == null ? 0 : digits }) + '%';
  }
  function monthName(key, short) {
    const parts = String(key).split('-').map(Number);
    const name = MONTHS[(parts[1] || 1) - 1] || '';
    if (short) return `${name.slice(0, 3)} ${parts[0]}`;
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${parts[0]}`;
  }
  function monthTick(key) {
    const parts = String(key).split('-').map(Number);
    return `${(MONTHS[(parts[1] || 1) - 1] || '').slice(0, 3)}/${String(parts[0]).slice(2)}`;
  }
  function dateBR(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const p = iso.slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
  }
  function dateShort(iso) {
    const p = String(iso || '').slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}` : iso;
  }
  function relativeTime(iso) {
    if (!iso) return 'nunca';
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 0 || isNaN(diff)) return 'agora';
    if (diff < 60000) return 'agora mesmo';
    const min = Math.floor(diff / 60000);
    if (min < 60) return `há ${min} min`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `há ${hours} h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'ontem';
    if (days < 30) return `há ${days} dias`;
    return dateBR(iso.slice(0, 10));
  }
  function parseMoney(value) {
    let s = String(value == null ? '' : value).trim().replace(/R\$\s?/g, '').replace(/\s/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return isFinite(n) ? n : NaN;
  }
  function download(filename, content, mime) {
    const blob = new Blob([content], { type: (mime || 'application/json') + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  /* ---------- tema ---------- */
  function resolveTheme(theme) {
    if (theme === 'auto') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return theme === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(theme) {
    const resolved = resolveTheme(theme);
    document.documentElement.dataset.theme = resolved;
    const btn = $('#btn-theme');
    if (btn) btn.innerHTML = icon(resolved === 'dark' ? 'sun' : 'moon');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'dark' ? '#0b1020' : '#4f46e5';
    $$('.theme-choice').forEach((el) => el.classList.toggle('is-active', el.dataset.themeChoice === theme));
  }

  /* ---------- toast ---------- */
  function toast(message, type, ms) {
    const wrap = $('#toasts');
    if (!wrap) return;
    while (wrap.children.length >= 4) wrap.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    const ico = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check';
    el.innerHTML = `${icon(ico)}<div>${esc(message)}</div>`;
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 220);
    }, ms || 4000);
  }

  /* ---------- modal ---------- */
  function openModal(options) {
    const opts = options || {};
    const backdrop = $('#modal-backdrop');
    modalGen++;
    $('#modal-title').textContent = opts.title || '';
    $('#modal-body').innerHTML = opts.body || '';
    $('#modal-foot').innerHTML = opts.foot || '';
    $('#modal').classList.toggle('modal-lg', !!opts.large);
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('is-open'));
    document.body.classList.add('modal-open');
    modalOnClose = opts.onClose || null;
    if (typeof opts.onMount === 'function') opts.onMount($('#modal'));
    setTimeout(() => {
      const focus = $('#modal-body input:not([type="hidden"]), #modal-body select, #modal-body textarea');
      if (focus) focus.focus();
    }, 40);
  }
  function closeModal() {
    const backdrop = $('#modal-backdrop');
    if (!backdrop || backdrop.hidden) return;
    const gen = modalGen;
    backdrop.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    const cb = modalOnClose;
    modalOnClose = null;
    setTimeout(() => {
      if (gen === modalGen) backdrop.hidden = true;
    }, 170);
    if (cb) cb(null);
  }
  function confirmDialog(options) {
    const opts = options || {};
    return new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        modalOnClose = null;
        closeModal();
        resolve(value);
      };
      openModal({
        title: opts.title || 'Confirmar',
        body: `<p class="modal-text">${esc(opts.message || '')}</p>` +
          (opts.requireText
            ? `<div class="field" style="margin-top:14px"><span>Digite <strong>${esc(opts.requireText)}</strong> para confirmar</span><input class="input" id="confirm-text" autocomplete="off"></div>`
            : ''),
        foot: `<button class="btn btn-ghost" data-cancel>Cancelar</button><button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok">${esc(opts.confirmLabel || 'Confirmar')}</button>`,
        onClose: () => { if (!done) { done = true; resolve(false); } },
        onMount: (modal) => {
          modal.querySelector('[data-cancel]').onclick = () => finish(false);
          const input = modal.querySelector('#confirm-text');
          const ok = modal.querySelector('#confirm-ok');
          ok.onclick = () => {
            if (opts.requireText && input.value.trim() !== opts.requireText) {
              input.classList.add('is-invalid');
              input.focus();
              return;
            }
            finish(true);
          };
          if (input) {
            input.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') { e.preventDefault(); ok.click(); }
            });
          }
        }
      });
    });
  }
  function driveChoiceDialog(localCount, remoteCount, remoteDate) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (done) return;
        done = true;
        modalOnClose = null;
        closeModal();
        resolve(value);
      };
      openModal({
        title: 'Dados encontrados no Google Drive',
        body: `<p class="modal-text">O arquivo do Drive já tem <strong>${remoteCount} lançamento(s)</strong>, atualizado em ${esc(dateBR(remoteDate))}. Este navegador tem <strong>${localCount}</strong>.</p>
          <p class="modal-text muted" style="margin-top:8px">Escolha qual conjunto deve continuar. O outro será preservado como cópia de segurança no Drive.</p>`,
        foot: `<button class="btn btn-ghost" data-later>Decidir depois</button>
          <button class="btn btn-ghost" data-local>Manter locais</button>
          <button class="btn btn-primary" data-remote>Usar dados do Drive</button>`,
        onClose: () => { if (!done) { done = true; resolve(null); } },
        onMount: (modal) => {
          modal.querySelector('[data-later]').onclick = () => finish(null);
          modal.querySelector('[data-local]').onclick = () => finish('local');
          modal.querySelector('[data-remote]').onclick = () => finish('remote');
        }
      });
    });
  }

  /* ---------- chrome / navegação ---------- */
  function updateChrome() {
    const titles = {
      dashboard: 'Visão geral',
      transactions: 'Lançamentos',
      budget: 'Orçamento',
      reports: 'Relatórios',
      settings: 'Configurações'
    };
    const subs = {
      dashboard: `Resumo de ${monthName(ui.month)}`,
      transactions: `Todos os lançamentos de ${monthName(ui.month)}`,
      budget: `Planejamento de ${monthName(ui.month)}`,
      reports: `Análise de ${monthName(ui.month)}`,
      settings: 'Preferências, backup e Google Drive'
    };
    $('#view-title').textContent = titles[ui.view] || 'Finanças';
    $('#view-subtitle').textContent = subs[ui.view] || '';
    $('#month-label').textContent = monthName(ui.month, true);
    $('#month-picker').style.display = ui.view === 'settings' ? 'none' : '';
    $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.view === ui.view));
    $$('.view').forEach((v) => { v.hidden = v.id !== `view-${ui.view}`; });
    document.title = `${titles[ui.view] || 'Finanças'} · Finanças Pessoais`;
  }
  function setView(view) {
    ui.view = view;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function render() {
    updateChrome();
    const root = $(`#view-${ui.view}`);
    if (!root) return;
    if (ui.view === 'dashboard') renderDashboard(root);
    else if (ui.view === 'transactions') renderTransactions(root);
    else if (ui.view === 'budget') renderBudget(root);
    else if (ui.view === 'reports') renderReports(root);
    else if (ui.view === 'settings') renderSettings(root);
    updateDriveUI();
  }

  /* ---------- componentes ---------- */
  function statCard(opts) {
    return `<article class="card stat">
      <div class="stat-top"><span class="stat-ico ${opts.tone || ''}">${icon(opts.icon)}</span><span>${esc(opts.label)}</span></div>
      <div class="stat-value ${opts.negative ? 'negative' : ''}">${esc(money(opts.value))}</div>
      <div class="stat-foot">${opts.foot || ''}</div>
    </article>`;
  }
  function emptyState(ic, title, text, action) {
    return `<div class="empty">
      <div class="empty-ico">${icon(ic)}</div>
      <strong>${esc(title)}</strong>
      <p>${esc(text)}</p>
      ${action || ''}
    </div>`;
  }
  function txRow(t) {
    const cat = Store.categoryById(t.categoryId) || { name: 'Outros', icon: '📦', color: '#94a3b8' };
    const sign = t.type === 'receita' ? '+' : '−';
    return `<button class="tx-row" type="button" data-tx-edit="${esc(t.id)}">
      <span class="tx-avatar">${esc(cat.icon)}</span>
      <span class="tx-main">
        <span class="tx-desc">${esc(t.description)}</span>
        <span class="tx-meta">${dateShort(t.date)}<i class="dot-sep"></i>${esc(cat.name)}</span>
      </span>
      <span class="tx-amount ${t.type === 'receita' ? 'income' : 'expense'}">${sign} ${money(t.amount)}</span>
    </button>`;
  }
  function budgetTone(item) {
    if (item.pct == null) return '';
    if (item.pct > 100) return 'red';
    if (item.pct >= 80) return 'amber';
    return 'green';
  }

  /* ---------- dashboard ---------- */
  function renderDashboard(root) {
    const state = Store.get();
    const s = Store.getMonth(ui.month);
    const total = Store.getTotalBalance();
    const budget = Store.getBudgetStatus(ui.month);
    const series = Store.getSeries(ui.month, 6);
    const budgetItems = budget.items.filter((i) => i.budget > 0);
    const hasAny = state.transactions.length > 0;
    const recent = s.transactions.slice(0, 6);

    const budgetFoot = budget.totalBudget > 0
      ? `${pct(budget.totalPct)} do orçamento de ${money(budget.totalBudget)}`
      : 'Saídas do mês';
    const balanceFoot = s.savingsRate == null
      ? 'Sem receitas neste mês'
      : `Taxa de poupança: <span class="${s.savingsRate >= 0 ? 'up' : 'down'}">${pct(s.savingsRate)}</span>`;

    let html = '';
    if (!hasAny) {
      html += `<div class="card welcome">
        <div>
          <div class="eyebrow">Comece agora</div>
          <h2>Organize suas finanças em minutos</h2>
          <p class="muted">Registre receitas e despesas, defina orçamentos e acompanhe a evolução. Os dados ficam salvos neste navegador e podem ser sincronizados com o Google Drive.</p>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="new">${icon('plus')}Novo lançamento</button>
          <button class="btn btn-ghost" data-action="demo">${icon('sparkles')}Ver dados de exemplo</button>
        </div>
      </div>`;
    }

    html += `<div class="grid stats-grid">
      ${statCard({ label: 'Saldo do mês', value: s.balance, icon: 'wallet', negative: s.balance < 0, foot: balanceFoot })}
      ${statCard({ label: 'Receitas', value: s.income, icon: 'trend-up', tone: 'green', foot: `Entradas de ${monthName(ui.month, true)}` })}
      ${statCard({ label: 'Despesas', value: s.expense, icon: 'trend-down', tone: 'red', foot: budgetFoot })}
      ${statCard({ label: 'Saldo acumulado', value: total, icon: 'database', negative: total < 0, foot: 'Receitas menos despesas desde o início' })}
    </div>`;

    const donutItems = s.byCategory.slice(0, 5).map((x) => ({ label: x.category.name, value: x.total, color: x.category.color }));
    if (s.byCategory.length > 5) {
      const rest = s.byCategory.slice(5).reduce((a, b) => a + b.total, 0);
      donutItems.push({ label: 'Outras categorias', value: rest, color: '#94a3b8' });
    }
    const donutHtml = s.expense > 0
      ? `<div class="donut-wrap">
          <div class="donut" id="dash-donut"></div>
          <div class="legend">
            ${donutItems.map((i) => `<div class="legend-row">
              <span class="legend-dot" style="background:${esc(i.color)}"></span>
              <span class="legend-name">${esc(i.label)}</span>
              <span class="legend-val">${money(i.value)}</span>
              <span class="legend-pct">${pct((i.value / s.expense) * 100)}</span>
            </div>`).join('')}
          </div>
        </div>`
      : emptyState('chart', 'Sem despesas neste mês', 'Quando você registrar despesas, a distribuição por categoria aparece aqui.');

    const seriesTotal = series.reduce((a, b) => a + b.income + b.expense, 0);
    const barsHtml = seriesTotal > 0
      ? `<div id="dash-bars"></div>`
      : emptyState('chart', 'Ainda sem histórico', 'Os últimos meses aparecerão aqui conforme você lançar receitas e despesas.');

    let budgetHtml = '';
    if (budget.totalBudget > 0 || budgetItems.length > 0) {
      budgetHtml = `${budget.totalBudget > 0 ? `
        <div class="budget-summary">
          <div class="row-between"><span class="muted">Usado</span><strong>${money(budget.totalSpent)} de ${money(budget.totalBudget)}</strong></div>
          <div class="progress ${budget.totalPct > 100 ? 'red' : budget.totalPct >= 80 ? 'amber' : 'green'}"><span style="width:${Math.min(100, budget.totalPct)}%"></span></div>
          <div class="row-between small muted"><span>${pct(budget.totalPct)}</span><span>${budget.totalRemaining >= 0 ? money(budget.totalRemaining) + ' restantes' : money(Math.abs(budget.totalRemaining)) + ' acima do orçamento'}</span></div>
        </div>` : `<div class="note">${icon('info')}<span>Defina um orçamento total para acompanhar o limite do mês.</span></div>`}
        <div class="budget-mini-list">
          ${budgetItems.slice(0, 4).map((item) => `<div class="budget-mini">
            <div class="row-between"><span class="budget-mini-name">${esc(item.category.icon)} ${esc(item.category.name)}</span><span class="muted">${money(item.spent)} / ${money(item.budget)}</span></div>
            <div class="progress thin ${budgetTone(item)}"><span style="width:${Math.min(100, item.pct)}%"></span></div>
          </div>`).join('')}
        </div>`;
    } else {
      budgetHtml = emptyState('target', 'Nenhum orçamento definido', 'Defina limites por categoria e acompanhe quanto ainda pode gastar.', `<button class="btn btn-soft btn-sm" data-go="budget">${icon('target')}Definir orçamento</button>`);
    }

    const recentHtml = recent.length
      ? `<div class="tx-list">${recent.map(txRow).join('')}</div>`
      : emptyState('receipt', 'Nenhum lançamento neste mês', 'Adicione sua primeira receita ou despesa para começar.', `<button class="btn btn-primary btn-sm" data-action="new">${icon('plus')}Novo lançamento</button>`);

    html += `<div class="dash-grid">
      <article class="card col-5">
        <div class="card-head">
          <div><div class="card-title">Despesas por categoria</div><div class="card-sub">${monthName(ui.month)}</div></div>
          <button class="card-link" data-go="reports">Relatório completo</button>
        </div>
        ${donutHtml}
      </article>
      <article class="card col-7">
        <div class="card-head">
          <div><div class="card-title">Receitas x Despesas</div><div class="card-sub">Últimos 6 meses</div></div>
          <div class="chart-legend"><span><i style="background:var(--green)"></i>Receitas</span><span><i style="background:var(--red)"></i>Despesas</span></div>
        </div>
        ${barsHtml}
      </article>
      <article class="card col-4">
        <div class="card-head">
          <div><div class="card-title">Orçamento</div><div class="card-sub">${monthName(ui.month)}</div></div>
          <button class="card-link" data-go="budget">Ver orçamento</button>
        </div>
        ${budgetHtml}
      </article>
      <article class="card col-8">
        <div class="card-head">
          <div><div class="card-title">Últimos lançamentos</div><div class="card-sub">${monthName(ui.month)}</div></div>
          <button class="card-link" data-go="transactions">Ver todos</button>
        </div>
        ${recentHtml}
      </article>
    </div>`;

    root.innerHTML = html;

    if (s.expense > 0) {
      Charts.donut($('#dash-donut'), {
        items: donutItems,
        total: s.expense,
        centerValue: money(s.expense),
        centerLabel: 'em despesas',
        format: money
      });
    }
    if (seriesTotal > 0) {
      Charts.bars($('#dash-bars'), series, {
        formatAxis: compact,
        formatFull: money,
        monthLabel: monthTick
      });
    }

    root.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => setView(el.dataset.go));
    });
    root.querySelectorAll('[data-action="new"]').forEach((el) => {
      el.addEventListener('click', () => openTransactionModal());
    });
    root.querySelectorAll('[data-action="demo"]').forEach((el) => {
      el.addEventListener('click', handleLoadDemo);
    });
    root.querySelectorAll('[data-tx-edit]').forEach((el) => {
      el.addEventListener('click', () => openTransactionModal(Store.getTransaction(el.dataset.txEdit)));
    });
  }

  /* ---------- lançamentos ---------- */
  function filteredTransactions() {
    const s = Store.getMonth(ui.month);
    const f = ui.txFilter;
    const search = f.search.trim().toLowerCase();
    return s.transactions.filter((t) => {
      if (f.type !== 'all' && t.type !== f.type) return false;
      if (f.category !== 'all' && t.categoryId !== f.category) return false;
      if (search) {
        const cat = Store.categoryById(t.categoryId);
        const hay = `${t.description} ${t.notes} ${cat ? cat.name : ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  function renderTransactions(root) {
    const state = Store.get();
    const cats = state.categories;
    if (ui.txFilter.category !== 'all' && !cats.some((c) => c.id === ui.txFilter.category)) ui.txFilter.category = 'all';
    const typeOptions = ['receita', 'despesa'].map((type) => {
      const label = type === 'receita' ? 'Receitas' : 'Despesas';
      return `<optgroup label="${label}">${cats.filter((c) => c.type === type).map((c) => `<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</optgroup>`;
    }).join('');

    root.innerHTML = `<div class="page-actions">
      <div class="filters">
        <div class="search-box">${icon('search')}<input class="input" id="tx-search" placeholder="Buscar descrição ou observação..." value="${esc(ui.txFilter.search)}"></div>
        <select class="select" id="tx-type" style="max-width:160px">
          <option value="all">Todos os tipos</option>
          <option value="receita" ${ui.txFilter.type === 'receita' ? 'selected' : ''}>Receitas</option>
          <option value="despesa" ${ui.txFilter.type === 'despesa' ? 'selected' : ''}>Despesas</option>
        </select>
        <select class="select" id="tx-category" style="max-width:210px">
          <option value="all">Todas as categorias</option>
          ${typeOptions}
        </select>
      </div>
      <div class="actions">
        <button class="btn btn-ghost" id="tx-export">${icon('download')}Exportar CSV</button>
        <button class="btn btn-primary" id="tx-new">${icon('plus')}Novo</button>
      </div>
    </div>
    <div id="tx-summary"></div>
    <div id="tx-list"></div>`;

    const searchInput = $('#tx-search');
    const typeSelect = $('#tx-type');
    const catSelect = $('#tx-category');
    searchInput.value = ui.txFilter.search;
    catSelect.value = ui.txFilter.category;

    searchInput.addEventListener('input', (e) => {
      ui.txFilter.search = e.target.value;
      renderTxList();
    });
    typeSelect.addEventListener('change', (e) => {
      ui.txFilter.type = e.target.value;
      const selectedCat = cats.find((c) => c.id === ui.txFilter.category);
      if (selectedCat && ui.txFilter.type !== 'all' && selectedCat.type !== ui.txFilter.type) {
        ui.txFilter.category = 'all';
        catSelect.value = 'all';
      }
      renderTxList();
    });
    catSelect.addEventListener('change', (e) => {
      ui.txFilter.category = e.target.value;
      renderTxList();
    });
    $('#tx-new').onclick = () => openTransactionModal();
    $('#tx-export').onclick = () => {
      const list = filteredTransactions();
      if (!list.length) { toast('Não há lançamentos para exportar com esses filtros.', 'info'); return; }
      download(`financas-${ui.month}${ui.txFilter.search ? '-filtrado' : ''}.csv`, Store.transactionsToCSV(list), 'text/csv');
      toast('CSV exportado.', 'success');
    };
    renderTxList();
  }

  function renderTxList() {
    const list = filteredTransactions();
    const summaryEl = $('#tx-summary');
    const listEl = $('#tx-list');
    if (!summaryEl || !listEl) return;
    const income = list.filter((t) => t.type === 'receita').reduce((a, b) => a + b.amount, 0);
    const expense = list.filter((t) => t.type === 'despesa').reduce((a, b) => a + b.amount, 0);
    summaryEl.innerHTML = `<div class="mini-stats">
      <span><strong>${list.length}</strong> lançamento(s)</span><span class="sep"></span>
      <span>Receitas <strong class="green">${money(income)}</strong></span>
      <span>Despesas <strong class="red">${money(expense)}</strong></span>
      <span>Saldo <strong>${money(income - expense)}</strong></span>
    </div>`;

    if (!list.length) {
      const monthHas = Store.getMonth(ui.month).count > 0;
      listEl.innerHTML = emptyState(
        'receipt',
        monthHas ? 'Nenhum resultado' : 'Nenhum lançamento neste mês',
        monthHas ? 'Tente ajustar a busca ou os filtros.' : 'Adicione sua primeira receita ou despesa para começar.',
        monthHas ? '' : `<button class="btn btn-primary btn-sm" id="tx-empty-new">${icon('plus')}Novo lançamento</button>`
      );
      const btn = $('#tx-empty-new');
      if (btn) btn.onclick = () => openTransactionModal();
      return;
    }

    const rows = list.map((t) => {
      const cat = Store.categoryById(t.categoryId) || { name: 'Outros', icon: '📦', color: '#94a3b8' };
      return `<tr>
        <td class="date-cell">${dateBR(t.date)}</td>
        <td class="desc-cell">
          <div style="font-weight:550">${esc(t.description)}</div>
          ${t.notes ? `<div class="muted" style="font-size:10.5px;margin-top:1px">${esc(t.notes)}</div>` : ''}
        </td>
        <td><span class="chip"><i style="background:${esc(cat.color)}"></i>${esc(cat.name)}</span></td>
        <td class="num"><span class="${t.type === 'receita' ? 'amount-income' : 'amount-expense'}">${t.type === 'receita' ? '+' : '−'} ${money(t.amount)}</span></td>
        <td class="actions-cell">
          <button class="icon-btn" data-edit="${esc(t.id)}" title="Editar">${icon('pencil')}</button>
          <button class="icon-btn danger" data-del="${esc(t.id)}" title="Excluir">${icon('trash')}</button>
        </td>
      </tr>`;
    }).join('');

    listEl.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="num">Valor</th><th class="actions-cell"></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;

    listEl.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.onclick = () => openTransactionModal(Store.getTransaction(btn.dataset.edit));
    });
    listEl.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = () => handleDeleteTransaction(btn.dataset.del);
    });
  }

  async function handleDeleteTransaction(id) {
    const tx = Store.getTransaction(id);
    if (!tx) return;
    const ok = await confirmDialog({
      title: 'Excluir lançamento',
      message: `Excluir "${tx.description}" (${money(tx.amount)})? Essa ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!ok) return;
    Store.deleteTransaction(id);
    toast('Lançamento excluído.', 'success');
  }

  function openTransactionModal(tx) {
    const editing = !!tx;
    const initialType = tx ? tx.type : 'despesa';
    const defaultDate = ui.month === Store.currentMonthKey() ? Store.todayISO() : `${ui.month}-01`;
    const date = tx ? tx.date : defaultDate;
    const catsFor = (type) => Store.get().categories.filter((c) => c.type === type);
    const catOptions = (type, selected) => catsFor(type).map((c) =>
      `<option value="${esc(c.id)}" ${c.id === selected ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`
    ).join('');

    openModal({
      title: editing ? 'Editar lançamento' : 'Novo lançamento',
      body: `<form id="tx-form" class="form-grid" novalidate>
        <div class="segmented">
          <label>${icon('trend-up')}<input type="radio" name="tx-type" value="receita" ${initialType === 'receita' ? 'checked' : ''}>Receita</label>
          <label>${icon('trend-down')}<input type="radio" name="tx-type" value="despesa" ${initialType === 'despesa' ? 'checked' : ''}>Despesa</label>
        </div>
        <div class="field-row">
          <div class="field"><span>Valor</span><div class="money-input"><span class="prefix">R$</span><input class="input" id="tx-amount" inputmode="decimal" placeholder="0,00" value="${tx ? String(tx.amount).replace('.', ',') : ''}" required></div></div>
          <div class="field"><span>Data</span><input class="input" type="date" id="tx-date" value="${esc(date)}" required></div>
        </div>
        <div class="field"><span>Descrição</span><input class="input" id="tx-desc" maxlength="120" placeholder="Ex.: Supermercado, salário..." value="${tx ? esc(tx.description) : ''}" required></div>
        <div class="field"><span>Categoria</span><select class="select" id="tx-cat">${catOptions(initialType, tx && tx.categoryId)}</select></div>
        <div class="field"><span>Observações <span class="muted">(opcional)</span></span><textarea class="textarea" id="tx-notes" maxlength="500" placeholder="Alguma anotação...">${tx ? esc(tx.notes) : ''}</textarea></div>
      </form>`,
      foot: `<button class="btn btn-ghost" data-cancel>Cancelar</button><button class="btn btn-primary" id="tx-save">${editing ? 'Salvar alterações' : 'Adicionar lançamento'}</button>`,
      onMount: (modal) => {
        const catSelect = modal.querySelector('#tx-cat');
        const amountInput = modal.querySelector('#tx-amount');
        const descInput = modal.querySelector('#tx-desc');
        const dateInput = modal.querySelector('#tx-date');
        const typeInputs = modal.querySelectorAll('input[name="tx-type"]');
        typeInputs.forEach((radio) => {
          radio.addEventListener('change', () => {
            const selectedType = modal.querySelector('input[name="tx-type"]:checked').value;
            const current = catSelect.value;
            const cats = catsFor(selectedType);
            catSelect.innerHTML = cats.map((c) => `<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
            if (cats.some((c) => c.id === current)) catSelect.value = current;
          });
        });
        modal.querySelector('[data-cancel]').onclick = () => closeModal();
        modal.querySelectorAll('input, select, textarea').forEach((el) => {
          el.addEventListener('input', () => el.classList.remove('is-invalid'));
        });
        const submit = () => {
          const type = modal.querySelector('input[name="tx-type"]:checked').value;
          const value = parseMoney(amountInput.value);
          const description = descInput.value.trim();
          const dateValue = dateInput.value;
          if (!isFinite(value) || value <= 0) {
            amountInput.classList.add('is-invalid');
            amountInput.focus();
            toast('Informe um valor maior que zero.', 'error');
            return;
          }
          if (!description) {
            descInput.classList.add('is-invalid');
            descInput.focus();
            return;
          }
          if (!dateValue) {
            dateInput.classList.add('is-invalid');
            dateInput.focus();
            return;
          }
          const payload = {
            type,
            amount: value,
            description,
            date: dateValue,
            categoryId: catSelect.value,
            notes: modal.querySelector('#tx-notes').value.trim()
          };
          try {
            if (editing) Store.updateTransaction(tx.id, payload);
            else Store.addTransaction(payload);
            ui.month = dateValue.slice(0, 7);
            modalOnClose = null;
            closeModal();
            toast(editing ? 'Lançamento atualizado.' : 'Lançamento adicionado.', 'success');
          } catch (err) {
            toast(err.message, 'error');
          }
        };
        modal.querySelector('#tx-save').onclick = submit;
        modal.querySelector('#tx-form').addEventListener('submit', (e) => {
          e.preventDefault();
          submit();
        });
      }
    });
  }

  /* ---------- orçamento ---------- */
  function renderBudget(root) {
    const b = Store.getBudgetStatus(ui.month);
    const tone = b.totalPct == null ? '' : b.totalPct > 100 ? 'red' : b.totalPct >= 80 ? 'amber' : 'green';
    const cards = b.items.map((item) => {
      const itemTone = budgetTone(item);
      const over = item.budget > 0 && item.spent > item.budget;
      return `<article class="card budget-card ${item.budget === 0 ? 'unbudgeted' : ''} ${over ? 'over' : ''}">
        <div class="budget-card-head">
          <span class="tx-avatar">${esc(item.category.icon)}</span>
          <span class="budget-card-name">${esc(item.category.name)}</span>
          ${item.budget > 0
            ? `<span class="badge ${itemTone === 'red' ? 'red' : itemTone === 'amber' ? 'amber' : 'green'}">${pct(item.pct)}</span>`
            : '<span class="badge">Sem limite</span>'}
        </div>
        <div class="budget-card-values"><strong>${money(item.spent)}</strong><span>${item.budget > 0 ? 'de ' + money(item.budget) : 'gasto no mês'}</span></div>
        ${item.budget > 0 ? `<div class="progress thin ${itemTone}"><span style="width:${Math.min(100, item.pct)}%"></span></div>` : ''}
        <div class="budget-card-foot">
          <span>${item.budget > 0 ? (item.remaining >= 0 ? money(item.remaining) + ' restantes' : money(Math.abs(item.remaining)) + ' acima do limite') : 'Defina um limite'}</span>
        </div>
      </article>`;
    }).join('');

    root.innerHTML = `<div class="card budget-hero">
      <div class="budget-hero-main">
        <div class="eyebrow">Orçamento total do mês</div>
        <div class="big-value">${b.totalBudget > 0 ? money(b.totalBudget) : 'Não definido'}</div>
        <div class="muted">${b.totalBudget > 0
          ? `${money(b.totalSpent)} usados · ${b.totalRemaining >= 0 ? money(b.totalRemaining) + ' disponíveis' : money(Math.abs(b.totalRemaining)) + ' acima do limite'}`
          : 'Defina um limite total e limites por categoria.'}</div>
        ${b.totalBudget > 0 ? `<div class="progress ${tone}"><span style="width:${Math.min(100, b.totalPct)}%"></span></div>` : ''}
      </div>
      <div class="budget-hero-side">
        <div class="budget-kpi"><span>Gasto no mês</span><strong>${money(b.totalSpent)}</strong></div>
        <div class="budget-kpi"><span>Restante</span><strong>${b.totalBudget > 0 ? money(b.totalRemaining) : '—'}</strong></div>
        <button class="btn btn-primary" id="budget-edit">${icon('pencil')}Editar orçamentos</button>
      </div>
    </div>
    <div class="budget-grid">${cards}</div>
    <div class="note" style="margin-top:16px">${icon('info')}<span>Os orçamentos se repetem todos os meses. Ajuste os valores quando sua realidade mudar.</span></div>`;

    $('#budget-edit').onclick = openBudgetModal;
  }

  function openBudgetModal() {
    const b = Store.getBudgetStatus(ui.month);
    const cats = Store.get().categories.filter((c) => c.type === 'despesa');
    const budgetMap = Store.get().budgets;
    openModal({
      title: 'Editar orçamentos',
      large: true,
      body: `<form id="budget-form" class="form-grid">
        <div class="field">
          <span>Orçamento total do mês</span>
          <div class="money-input"><span class="prefix">R$</span><input class="input" id="budget-total" inputmode="decimal" placeholder="0,00" value="${b.totalBudget > 0 ? String(b.totalBudget).replace('.', ',') : ''}"></div>
          <small>Opcional. Serve como referência geral do mês.</small>
        </div>
        <div class="field">
          <span>Limites por categoria</span>
          <div class="budget-form-grid">
            ${cats.map((c) => `<label class="budget-form-item">
              <span>${esc(c.icon)} ${esc(c.name)}</span>
              <div class="money-input"><span class="prefix">R$</span><input class="input" data-cat="${esc(c.id)}" inputmode="decimal" placeholder="0,00" value="${budgetMap[c.id] ? String(budgetMap[c.id]).replace('.', ',') : ''}"></div>
            </label>`).join('')}
          </div>
          <small>Deixe em branco ou zero para não definir limite.</small>
        </div>
      </form>`,
      foot: `<button class="btn btn-ghost" data-cancel>Cancelar</button><button class="btn btn-primary" id="budget-save">Salvar orçamentos</button>`,
      onMount: (modal) => {
        modal.querySelector('[data-cancel]').onclick = () => closeModal();
        modal.querySelectorAll('.input').forEach((el) => el.addEventListener('input', () => el.classList.remove('is-invalid')));
        modal.querySelector('#budget-save').onclick = () => {
          const totalInput = modal.querySelector('#budget-total');
          const total = parseMoney(totalInput.value);
          if (totalInput.value.trim() && (!isFinite(total) || total < 0)) {
            totalInput.classList.add('is-invalid');
            totalInput.focus();
            toast('Orçamento total inválido.', 'error');
            return;
          }
          const map = {};
          let invalid = false;
          modal.querySelectorAll('[data-cat]').forEach((input) => {
            if (!input.value.trim()) return;
            const value = parseMoney(input.value);
            if (!isFinite(value) || value < 0) {
              invalid = true;
              input.classList.add('is-invalid');
              return;
            }
            if (value > 0) map[input.dataset.cat] = value;
          });
          if (invalid) {
            toast('Há valores inválidos nos limites.', 'error');
            return;
          }
          Store.setBudgets(isFinite(total) ? total : 0, map);
          modalOnClose = null;
          closeModal();
          toast('Orçamentos atualizados.', 'success');
        };
      }
    });
  }

  /* ---------- categorias ---------- */
  function openCategoryModal(category) {
    const editing = !!category;
    const initialType = category ? category.type : 'despesa';
    openModal({
      title: editing ? 'Editar categoria' : 'Nova categoria',
      body: `<form id="cat-form" class="form-grid">
        ${editing
          ? `<div class="note">${icon('info')}<span>Categoria de ${initialType === 'receita' ? 'receita' : 'despesa'}. O tipo não pode ser alterado.</span></div>`
          : `<div class="segmented">
              <label>${icon('trend-up')}<input type="radio" name="cat-type" value="receita" ${initialType === 'receita' ? 'checked' : ''}>Receita</label>
              <label>${icon('trend-down')}<input type="radio" name="cat-type" value="despesa" ${initialType === 'despesa' ? 'checked' : ''}>Despesa</label>
            </div>`}
        <div class="field-row">
          <div class="field"><span>Nome</span><input class="input" id="cat-name" maxlength="40" placeholder="Ex.: Pets" value="${editing ? esc(category.name) : ''}" required></div>
          <div class="field"><span>Emoji</span><input class="input" id="cat-icon" maxlength="4" placeholder="📦" value="${editing ? esc(category.icon) : '📦'}"></div>
        </div>
        <div class="field"><span>Cor</span><input type="color" class="color-input" id="cat-color" value="${editing ? esc(category.color) : '#6366f1'}"></div>
      </form>`,
      foot: `<button class="btn btn-ghost" data-cancel>Cancelar</button><button class="btn btn-primary" id="cat-save">${editing ? 'Salvar' : 'Criar categoria'}</button>`,
      onMount: (modal) => {
        modal.querySelector('[data-cancel]').onclick = () => closeModal();
        modal.querySelectorAll('input').forEach((el) => el.addEventListener('input', () => el.classList.remove('is-invalid')));
        modal.querySelector('#cat-save').onclick = () => {
          const nameInput = modal.querySelector('#cat-name');
          const name = nameInput.value.trim();
          if (!name) {
            nameInput.classList.add('is-invalid');
            nameInput.focus();
            return;
          }
          const type = editing ? initialType : (modal.querySelector('input[name="cat-type"]:checked') || {}).value || 'despesa';
          const payload = {
            name,
            icon: modal.querySelector('#cat-icon').value.trim() || '📦',
            color: modal.querySelector('#cat-color').value
          };
          const result = editing ? Store.updateCategory(category.id, payload) : Store.addCategory(Object.assign({ type }, payload));
          if (!result.ok) {
            toast(result.error, 'error');
            return;
          }
          modalOnClose = null;
          closeModal();
          toast(editing ? 'Categoria atualizada.' : 'Categoria criada.', 'success');
        };
      }
    });
  }

  /* ---------- relatórios ---------- */
  function renderReports(root) {
    const s = Store.getMonth(ui.month);
    const series = Store.getSeries(ui.month, 12);
    const year = Number(ui.month.slice(0, 4));
    const ys = Store.getYearSummary(year);
    const maxCat = Math.max(1, ...s.byCategory.map((c) => c.total));
    const seriesTotal = series.reduce((a, b) => a + b.income + b.expense, 0);
    const savings = s.savingsRate == null ? '—' : pct(s.savingsRate, 1);

    const catRows = s.byCategory.map((c) => `<div class="category-report-row">
      <div class="category-report-name"><i style="background:${esc(c.category.color)}"></i><span>${esc(c.category.name)}</span></div>
      <div class="category-report-bar"><span style="width:${Math.max(2, (c.total / maxCat) * 100)}%;background:${esc(c.category.color)}"></span></div>
      <div class="category-report-val">${money(c.total)}</div>
      <div class="category-report-pct">${pct(c.pct)}</div>
    </div>`).join('');

    const yearRows = ys.months.map((m) => `<tr class="${m.key === ui.month ? 'current' : ''}">
      <td>${monthName(m.key, true)}</td>
      <td class="num">${m.count ? `<span class="amount-income">${money(m.income)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="num">${m.count ? `<span class="amount-expense">${money(m.expense)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="num ${m.balance < 0 ? 'amount-expense' : m.balance > 0 ? 'amount-income' : ''}">${m.count ? money(m.balance) : '<span class="muted">—</span>'}</td>
    </tr>`).join('');

    root.innerHTML = `<div class="print-only">
      <h1>Finanças Pessoais</h1>
      <p>Relatório de ${monthName(ui.month)} · gerado em ${dateBR(Store.todayISO())}</p>
    </div>
    <div class="report-head">
      <div class="report-title">
        <h2>Relatório de ${monthName(ui.month)}</h2>
        <p>${s.count} lançamento(s) no mês · dados salvos localmente</p>
      </div>
      <div class="btn-row">
        <button class="btn btn-ghost" id="rep-csv">${icon('download')}Exportar CSV</button>
        <button class="btn btn-ghost" id="rep-print">${icon('printer')}Imprimir / PDF</button>
      </div>
    </div>
    <div class="grid stats-grid">
      ${statCard({ label: 'Receitas', value: s.income, icon: 'trend-up', tone: 'green', foot: 'Entradas do mês' })}
      ${statCard({ label: 'Despesas', value: s.expense, icon: 'trend-down', tone: 'red', foot: 'Saídas do mês' })}
      ${statCard({ label: 'Saldo do mês', value: s.balance, icon: 'wallet', negative: s.balance < 0, foot: s.balance >= 0 ? 'Sobrou no mês' : 'Gastou mais do que recebeu' })}
      <article class="card stat">
        <div class="stat-top"><span class="stat-ico amber">${icon('target')}</span><span>Taxa de poupança</span></div>
        <div class="stat-value">${savings}</div>
        <div class="stat-foot">${s.savingsRate == null ? 'Sem receitas no mês' : 'Parte da receita que sobrou'}</div>
      </article>
    </div>
    <div class="dash-grid">
      <article class="card col-5">
        <div class="card-head"><div><div class="card-title">Despesas por categoria</div><div class="card-sub">${monthName(ui.month)}</div></div></div>
        ${s.byCategory.length ? `<div class="category-report">${catRows}</div>` : emptyState('chart', 'Sem despesas no mês', 'Registre despesas para ver a análise por categoria.')}
      </article>
      <article class="card col-7">
        <div class="card-head">
          <div><div class="card-title">Evolução mensal</div><div class="card-sub">Últimos 12 meses até ${monthName(ui.month, true)}</div></div>
          <div class="chart-legend"><span><i style="background:var(--green)"></i>Receitas</span><span><i style="background:var(--red)"></i>Despesas</span></div>
        </div>
        ${seriesTotal > 0 ? '<div id="rep-bars"></div>' : emptyState('chart', 'Ainda sem histórico', 'Os gráficos aparecem conforme você registra lançamentos.')}
      </article>
      <article class="card col-12">
        <div class="card-head">
          <div><div class="card-title">Resumo de ${year}</div><div class="card-sub">Receitas, despesas e saldo mês a mês</div></div>
          <span class="badge ${ys.balance >= 0 ? 'green' : 'red'}">Saldo anual: ${money(ys.balance)}</span>
        </div>
        <div class="table-wrap">
          <table class="table year-table">
            <thead><tr><th>Mês</th><th class="num">Receitas</th><th class="num">Despesas</th><th class="num">Saldo</th></tr></thead>
            <tbody>${yearRows}</tbody>
            <tfoot><tr>
              <td>Total ${year}</td>
              <td class="num amount-income">${money(ys.income)}</td>
              <td class="num amount-expense">${money(ys.expense)}</td>
              <td class="num ${ys.balance < 0 ? 'amount-expense' : 'amount-income'}">${money(ys.balance)}</td>
            </tr></tfoot>
          </table>
        </div>
      </article>
    </div>`;

    if (seriesTotal > 0) {
      Charts.bars($('#rep-bars'), series, {
        formatAxis: compact,
        formatFull: money,
        monthLabel: monthTick
      });
    }
    $('#rep-csv').onclick = () => {
      if (!s.count) { toast('Não há lançamentos para exportar neste mês.', 'info'); return; }
      download(`financas-${ui.month}.csv`, Store.exportCSV(ui.month), 'text/csv');
      toast('CSV do mês exportado.', 'success');
    };
    $('#rep-print').onclick = () => window.print();
  }

  /* ---------- configurações ---------- */
  function renderSettings(root) {
    const state = Store.get();
    const usage = Store.categoryUsage();
    const st = Drive.getStatus();
    const connected = Drive.isConnected();
    const sizeKb = Math.max(1, Math.round(new Blob([Store.exportJSON()]).size / 1024));
    const expenseCats = state.categories.filter((c) => c.type === 'despesa');
    const incomeCats = state.categories.filter((c) => c.type === 'receita');
    const statusClass = st.state === 'connected' ? 'ok' : st.state === 'syncing' ? 'sync' : st.state === 'error' ? 'err' : '';
    const statusLabel = st.state === 'connected' ? 'Conectado' : st.state === 'syncing' ? 'Sincronizando' : st.state === 'error' ? 'Erro' : st.state === 'connecting' ? 'Conectando' : 'Desconectado';
    const theme = state.settings.theme;
    const catRows = (cats) => cats.map((c) => `<div class="cat-row">
      <span class="cat-emoji">${esc(c.icon)}</span>
      <span class="cat-name">${esc(c.name)}</span>
      <span class="cat-count">${usage[c.id] || 0} uso(s)</span>
      <span class="cat-actions">
        <button class="icon-btn" data-cat-edit="${esc(c.id)}" title="Editar categoria">${icon('pencil')}</button>
        <button class="icon-btn danger" data-cat-del="${esc(c.id)}" title="Excluir categoria">${icon('trash')}</button>
      </span>
    </div>`).join('');

    root.innerHTML = `<div class="settings-grid">
      <section class="card settings-card">
        <div class="card-head">
          <div><h2>Google Drive</h2><p class="card-sub">Guarde uma cópia dos dados na sua conta Google.</p></div>
          <span class="status-pill ${statusClass}" data-drive-pill><span class="dot"></span>${statusLabel}</span>
        </div>
        <div class="drive-status-box">
          <div><strong data-drive-status-text>${esc(st.state === 'error' ? (st.error && st.error.message) || 'Erro' : st.message)}</strong>
            <div>Última sincronização: <span data-drive-last-sync>${st.lastSyncAt ? relativeTime(st.lastSyncAt) : 'nunca'}</span></div>
          </div>
          <div class="mono">${esc(Drive.FILE_NAME)}</div>
        </div>
        <div class="field">
          <span>Client ID do OAuth</span>
          <input class="input" id="drive-client-id" value="${esc(Drive.getClientId())}" placeholder="1234567890-abc...apps.googleusercontent.com" autocomplete="off" spellcheck="false">
          <small>Salve o ID antes de conectar. Alterar o ID desconecta a conta atual.</small>
        </div>
        <div class="btn-row">
          <button class="btn btn-ghost" id="drive-save-id">Salvar Client ID</button>
          <button class="btn btn-primary" id="drive-connect" style="${connected ? 'display:none' : ''}">${icon('cloud')}Conectar ao Drive</button>
          <button class="btn btn-ghost" id="drive-sync" ${connected ? '' : 'disabled'}>${icon('refresh')}Sincronizar agora</button>
          <button class="btn btn-danger-ghost" id="drive-disconnect" style="${connected ? '' : 'display:none'}">Desconectar</button>
        </div>
        <label class="check" style="margin-top:12px"><input type="checkbox" id="drive-autosync" ${Drive.getAutoSync() ? 'checked' : ''}> Sincronizar automaticamente após alterações</label>
        <label class="check" style="margin-top:8px"><input type="checkbox" id="drive-autoconnect" ${Drive.getAutoConnect() ? 'checked' : ''}> Reconectar ao abrir o app</label>
        <details class="help">
          <summary>Como configurar o Google Drive (passo a passo)</summary>
          <ol>
            <li>Acesse o <a href="https://console.cloud.google.com/" target="_blank" rel="noopener">Google Cloud Console</a> e crie um projeto.</li>
            <li>Em <strong>APIs e serviços → Biblioteca</strong>, ative a <strong>Google Drive API</strong>.</li>
            <li>Configure a <strong>Tela de consentimento OAuth</strong> (tipo Externo) e adicione seu e-mail em <strong>Usuários de teste</strong>.</li>
            <li>Em <strong>Credenciais</strong>, crie um <strong>ID do cliente OAuth</strong> do tipo <strong>Aplicativo da Web</strong>.</li>
            <li>Em <strong>Origens JavaScript autorizadas</strong>, adicione <code>http://localhost:8080</code>.</li>
            <li>Copie o Client ID, cole no campo acima e clique em <strong>Conectar ao Drive</strong>.</li>
          </ol>
          <p>O app usa o escopo <code>drive.file</code>: ele só enxerga os arquivos que ele mesmo cria. O Client ID não é uma senha e pode ficar salvo neste navegador.</p>
          <p>Abra o app por <code>http://localhost:8080</code> usando o <code>iniciar.bat</code>. O Google não aceita login em páginas abertas como arquivo local.</p>
        </details>
      </section>

      <section class="card settings-card">
        <div class="card-head">
          <div><h2>Backup e dados</h2><p class="card-sub">Seus dados ficam no navegador. Exporte cópias com regularidade.</p></div>
          <span class="badge primary">${sizeKb} KB</span>
        </div>
        <div class="settings-row">
          <div class="settings-row-info"><strong>Exportar backup</strong><span>Baixe um JSON completo ou uma planilha CSV.</span></div>
          <div class="btn-row">
            <button class="btn btn-ghost btn-sm" id="data-export-json">${icon('download')}JSON</button>
            <button class="btn btn-ghost btn-sm" id="data-export-csv">${icon('download')}CSV</button>
          </div>
        </div>
        <div class="settings-row">
          <div class="settings-row-info"><strong>Importar backup</strong><span>Substitui os dados atuais por um arquivo JSON exportado.</span></div>
          <div class="btn-row"><button class="btn btn-ghost btn-sm" id="data-import">${icon('upload')}Importar JSON</button></div>
        </div>
        <div class="settings-row">
          <div class="settings-row-info"><strong>Dados de exemplo</strong><span>Preenche o app com lançamentos fictícios para explorar.</span></div>
          <div class="btn-row"><button class="btn btn-ghost btn-sm" id="data-demo">${icon('sparkles')}Carregar exemplo</button></div>
        </div>
        <div class="settings-row">
          <div class="settings-row-info"><strong>Apagar dados locais</strong><span>Remove lançamentos, orçamentos e categorias deste navegador.</span></div>
          <div class="btn-row"><button class="btn btn-danger-ghost btn-sm" id="data-clear">${icon('trash')}Apagar tudo</button></div>
        </div>
        <div class="note">${icon('info')}<span>Com o Google Drive conectado, o app cria uma cópia de segurança no Drive antes de apagar ou substituir os dados. O arquivo principal é atualizado na sincronização seguinte.</span></div>
      </section>

      <section class="card settings-card">
        <div class="card-head">
          <div><h2>Categorias</h2><p class="card-sub">Personalize os grupos usados nos lançamentos.</p></div>
          <button class="btn btn-ghost btn-sm" id="cat-new">${icon('plus')}Nova categoria</button>
        </div>
        <div class="cat-columns">
          <div class="cat-group"><h3>Despesas</h3>${catRows(expenseCats)}</div>
          <div class="cat-group"><h3>Receitas</h3>${catRows(incomeCats)}</div>
        </div>
      </section>

      <section class="card settings-card">
        <div class="card-head"><div><h2>Aparência</h2><p class="card-sub">Escolha como o app deve ser exibido.</p></div></div>
        <div class="theme-choices">
          ${[['light', 'Claro', 'sun'], ['dark', 'Escuro', 'moon'], ['auto', 'Sistema', 'settings']].map((t) =>
            `<button class="theme-choice ${theme === t[0] ? 'is-active' : ''}" data-theme-choice="${t[0]}">${icon(t[2])}${t[1]}</button>`
          ).join('')}
        </div>
      </section>

      <section class="card settings-card">
        <div class="card-head"><div><h2>Sobre</h2><p class="card-sub">Finanças Pessoais · versão 1.2</p></div></div>
        <dl class="kv">
          <dt>Lançamentos</dt><dd>${state.transactions.length}</dd>
          <dt>Categorias</dt><dd>${state.categories.length}</dd>
          <dt>Formato dos dados</dt><dd>JSON v${Store.VERSION}, independente de plataforma</dd>
          <dt>Armazenamento</dt><dd>localStorage + Google Drive (opcional)</dd>
          <dt>Portabilidade</dt><dd>O mesmo JSON poderá ser usado na futura versão para Windows.</dd>
        </dl>
        <div class="note" style="margin-top:14px">${icon('info')}<span>Este app não envia seus dados para nenhum servidor além do seu próprio Google Drive. Não há anúncios nem rastreamento.</span></div>
      </section>
    </div>`;

    /* eventos do Drive */
    $('#drive-save-id').onclick = () => {
      const input = $('#drive-client-id');
      const id = input.value.trim();
      if (!id) {
        input.classList.add('is-invalid');
        input.focus();
        toast('Cole o Client ID criado no Google Cloud.', 'error');
        return;
      }
      Drive.setClientId(id);
      toast('Client ID salvo. Agora clique em conectar.', 'success');
      updateDriveUI();
    };
    $('#drive-connect').onclick = handleDriveConnect;
    $('#drive-sync').onclick = handleDriveSync;
    $('#drive-disconnect').onclick = async () => {
      const ok = await confirmDialog({
        title: 'Desconectar do Google Drive',
        message: 'Os dados continuam salvos neste navegador e o arquivo permanece no seu Drive. Deseja desconectar?',
        confirmLabel: 'Desconectar'
      });
      if (!ok) return;
      Drive.disconnect();
      toast('Google Drive desconectado.', 'info');
      render();
    };
    $('#drive-autosync').onchange = (e) => {
      Drive.setAutoSync(e.target.checked);
      toast(e.target.checked ? 'Sincronização automática ativada.' : 'Sincronização automática desativada.', 'info');
    };
    $('#drive-autoconnect').onchange = (e) => {
      Drive.setAutoConnect(e.target.checked);
      toast(e.target.checked ? 'Reconexão automática ativada.' : 'Reconexão automática desativada.', 'info');
    };

    /* backup */
    $('#data-export-json').onclick = () => {
      download(`financas-backup-${Store.todayISO()}.json`, Store.exportJSON());
      toast('Backup JSON exportado.', 'success');
    };
    $('#data-export-csv').onclick = () => {
      if (!state.transactions.length) { toast('Ainda não há lançamentos para exportar.', 'info'); return; }
      download(`financas-completo-${Store.todayISO()}.csv`, Store.exportCSV(null), 'text/csv');
      toast('Planilha CSV exportada.', 'success');
    };
    $('#data-import').onclick = () => $('#file-import').click();
    $('#data-demo').onclick = handleLoadDemo;
    $('#data-clear').onclick = handleClearData;

    /* categorias */
    $('#cat-new').onclick = () => openCategoryModal();
    root.querySelectorAll('[data-cat-edit]').forEach((btn) => {
      btn.onclick = () => openCategoryModal(Store.categoryById(btn.dataset.catEdit));
    });
    root.querySelectorAll('[data-cat-del]').forEach((btn) => {
      btn.onclick = () => handleDeleteCategory(btn.dataset.catDel);
    });

    /* aparência */
    root.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.onclick = () => {
        const choice = btn.dataset.themeChoice;
        Store.updateSettings({ theme: choice });
        applyTheme(choice);
      };
    });
  }

  async function handleDeleteCategory(id) {
    const cat = Store.categoryById(id);
    if (!cat) return;
    const sameType = Store.get().categories.filter((c) => c.type === cat.type && c.id !== id);
    if (!sameType.length) {
      toast('É preciso manter ao menos uma categoria deste tipo.', 'error');
      return;
    }
    const fallback = sameType.find((c) => c.id.includes('outros')) || sameType[0];
    const count = Store.categoryUsage()[id] || 0;
    const ok = await confirmDialog({
      title: 'Excluir categoria',
      message: count
        ? `A categoria "${cat.name}" será excluída e ${count} lançamento(s) serão movidos para "${fallback.name}".`
        : `Excluir a categoria "${cat.name}"?`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!ok) return;
    const result = Store.deleteCategory(id);
    if (!result.ok) { toast(result.error, 'error'); return; }
    toast(result.moved ? `Categoria excluída e ${result.moved} lançamento(s) movidos.` : 'Categoria excluída.', 'success');
  }

  /* ---------- ações do Google Drive ---------- */
  async function handleDriveConnect() {
    const input = $('#drive-client-id');
    const id = input ? input.value.trim() : Drive.getClientId();
    if (!id) {
      toast('Informe o Client ID do Google antes de conectar.', 'error');
      if (input) { input.classList.add('is-invalid'); input.focus(); }
      return;
    }
    Drive.setClientId(id);
    try {
      const res = await Drive.connect();
      if (!res.remote) {
        await Drive.uploadLocal();
        toast('Conectado! Seus dados foram salvos no Google Drive.', 'success');
        render();
        return;
      }
      let remoteState;
      try {
        remoteState = Store.normalizeState(res.remote);
      } catch (err) {
        toast('O arquivo do Drive é inválido e não foi alterado. ' + err.message, 'error', 7000);
        return;
      }
      const local = Store.get();
      const localCount = local.transactions.length;
      const remoteCount = remoteState.transactions.length;

      if (remoteCount === 0) {
        await Drive.uploadLocal();
        toast('Conectado! O arquivo no Google Drive foi atualizado.', 'success');
      } else if (localCount === 0) {
        Drive.applyRemote(remoteState);
        toast('Conectado! Os dados do Google Drive foram carregados.', 'success');
      } else {
        const choice = await driveChoiceDialog(localCount, remoteCount, remoteState.updatedAt);
        if (choice === 'remote') {
          await Drive.backupState(local, 'local-antes-de-sincronizar');
          Drive.applyRemote(remoteState);
          toast('Dados do Drive carregados. O estado local anterior foi preservado em uma cópia no Drive.', 'success', 7000);
        } else if (choice === 'local') {
          await Drive.backupState(remoteState, 'conflito');
          await Drive.uploadLocal();
          toast('Dados locais enviados. O arquivo anterior do Drive foi preservado em uma cópia.', 'success', 7000);
        } else {
          toast('Conectado. Nenhuma troca de dados foi feita.', 'info');
        }
      }
      render();
    } catch (err) {
      toast(err.message, 'error', 7000);
    }
  }

  async function handleDriveSync() {
    if (!Drive.isConnected()) {
      toast('Conecte o Google Drive primeiro.', 'info');
      return;
    }
    try {
      const result = await Drive.syncNow({ manual: true });
      if (result.action === 'noop') toast('Tudo já está sincronizado.', 'success');
      else if (result.action === 'uploaded') toast('Dados enviados ao Google Drive.', 'success');
      else if (result.action === 'downloaded') toast('Dados atualizados a partir do Google Drive.', 'success');
      else if (result.action === 'conflict') toast('Conflito resolvido: os dados do Drive foram preservados em uma cópia e os locais foram mantidos.', 'info', 7000);
    } catch (err) {
      toast(err.message, 'error', 7000);
    }
  }

  function handleSyncClick() {
    if (!Drive.isConnected()) {
      toast('Conecte o Google Drive para sincronizar.', 'info');
      setView('settings');
      return;
    }
    handleDriveSync();
  }

  /* ---------- backup / dados ---------- */
  async function backupBeforeReplace(label) {
    if (!Drive.isConnected()) return true;
    const current = Store.get();
    const hasData = current.transactions.length > 0 ||
      Object.keys(current.budgets).length > 0 ||
      current.settings.monthlyBudget > 0 ||
      current.categories.length > 14;
    if (!hasData) return true;
    try {
      await Drive.backupState(current, label);
      return true;
    } catch (err) {
      toast(`Não foi possível criar a cópia de segurança no Google Drive (${err.message}). A operação foi cancelada para não perder dados.`, 'error', 8000);
      return false;
    }
  }

  async function handleLoadDemo() {
    const count = Store.get().transactions.length;
    const driveNote = Drive.isConnected() ? ' Uma cópia dos dados atuais será salva no Google Drive antes.' : '';
    const ok = await confirmDialog({
      title: 'Carregar dados de exemplo',
      message: count
        ? `Isso substituirá os ${count} lançamento(s) atuais por dados fictícios.${driveNote} Deseja continuar?`
        : `Isso criará lançamentos fictícios para você explorar o app.${driveNote} Continuar?`,
      confirmLabel: 'Carregar exemplo',
      danger: count > 0
    });
    if (!ok) return;
    if (!(await backupBeforeReplace('antes-de-carregar-exemplo'))) return;
    const result = Store.loadDemo();
    ui.month = Store.smartMonthKey();
    toast(`Dados de exemplo carregados (${result.count} lançamentos).`, 'success');
    render();
  }

  async function handleClearData() {
    const ok = await confirmDialog({
      title: 'Apagar todos os dados',
      message: 'Todos os lançamentos, orçamentos e categorias personalizadas serão removidos deste navegador. Se o Google Drive estiver conectado, uma cópia de segurança será criada antes de apagar. Para confirmar, digite APAGAR.',
      confirmLabel: 'Apagar tudo',
      danger: true,
      requireText: 'APAGAR'
    });
    if (!ok) return;
    if (!(await backupBeforeReplace('antes-de-apagar'))) return;
    Store.clearAll();
    ui.month = Store.smartMonthKey();
    ui.txFilter = { search: '', type: 'all', category: 'all' };
    toast('Dados locais apagados. Você pode começar de novo.', 'success');
    render();
  }

  async function handleImportFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const normalized = Store.normalizeState(raw);
      const driveNote = Drive.isConnected() ? ' Uma cópia dos dados atuais será salva no Google Drive antes.' : '';
      const ok = await confirmDialog({
        title: 'Importar backup',
        message: `O arquivo "${file.name}" tem ${normalized.transactions.length} lançamento(s) e ${normalized.categories.length} categoria(s). Isso substituirá todos os dados atuais.${driveNote}`,
        confirmLabel: 'Importar',
        danger: true
      });
      if (!ok) return;
      if (!(await backupBeforeReplace('antes-de-importar'))) return;
      const latest = normalized.transactions.map((t) => t.date.slice(0, 7)).sort().pop();
      if (latest) ui.month = latest;
      Store.importState(raw);
      toast('Backup importado com sucesso.', 'success');
    } catch (err) {
      toast('Não foi possível importar: ' + err.message, 'error', 7000);
    }
  }

  /* ---------- status do Drive na interface ---------- */
  function updateDriveUI() {
    const st = Drive.getStatus();
    const connected = Drive.isConnected();
    const pill = $('#drive-pill');
    if (pill) {
      pill.classList.remove('is-connected', 'is-syncing', 'is-error');
      if (st.state === 'syncing') pill.classList.add('is-syncing');
      else if (st.state === 'error') pill.classList.add('is-error');
      else if (connected) pill.classList.add('is-connected');
      const text = $('#drive-pill-text');
      if (text) {
        text.textContent = st.state === 'syncing' ? 'Sincronizando…'
          : st.state === 'connecting' ? 'Conectando…'
          : st.state === 'error' ? 'Erro no Drive'
          : connected ? 'Drive conectado' : 'Drive desconectado';
      }
    }
    const topSync = $('#btn-sync');
    if (topSync) {
      topSync.classList.toggle('is-spinning', st.state === 'syncing');
      topSync.title = st.state === 'error'
        ? `Erro: ${(st.error && st.error.message) || 'falha ao sincronizar'}`
        : 'Sincronizar com o Google Drive';
    }
    const statusPill = $('[data-drive-pill]');
    if (statusPill) {
      const cls = st.state === 'connected' ? 'ok' : st.state === 'syncing' ? 'sync' : st.state === 'error' ? 'err' : '';
      const label = st.state === 'connected' ? 'Conectado' : st.state === 'syncing' ? 'Sincronizando' : st.state === 'error' ? 'Erro' : st.state === 'connecting' ? 'Conectando' : 'Desconectado';
      statusPill.className = `status-pill ${cls}`;
      statusPill.innerHTML = `<span class="dot"></span>${label}`;
    }
    const statusText = $('[data-drive-status-text]');
    if (statusText) statusText.textContent = st.state === 'error' ? ((st.error && st.error.message) || 'Erro') : st.message;
    const last = $('[data-drive-last-sync]');
    if (last) last.textContent = st.lastSyncAt ? relativeTime(st.lastSyncAt) : 'nunca';
    const connectBtn = $('#drive-connect');
    if (connectBtn) connectBtn.style.display = connected ? 'none' : '';
    const disconnectBtn = $('#drive-disconnect');
    if (disconnectBtn) disconnectBtn.style.display = connected ? '' : 'none';
    const syncBtn = $('#drive-sync');
    if (syncBtn) syncBtn.disabled = !connected;
    const autosync = $('#drive-autosync');
    if (autosync) autosync.checked = Drive.getAutoSync();
    const autoconnect = $('#drive-autoconnect');
    if (autoconnect) autoconnect.checked = Drive.getAutoConnect();
    const clientInput = $('#drive-client-id');
    if (clientInput && document.activeElement !== clientInput) clientInput.value = Drive.getClientId();
  }

  function init() {
    applyTheme(Store.get().settings.theme);

    // Sidebar collapse state
    const sidebarCollapsed = localStorage.getItem('financas.sidebarCollapsed') === '1';
    if (sidebarCollapsed) document.querySelector('.app-shell').classList.add('sidebar-collapsed');

    $$('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });
    $('#btn-new').addEventListener('click', () => openTransactionModal());
    $('#sidebar-toggle').addEventListener('click', () => {
      const shell = document.querySelector('.app-shell');
      const collapsed = shell.classList.toggle('sidebar-collapsed');
      localStorage.setItem('financas.sidebarCollapsed', collapsed ? '1' : '0');
      const btn = $('#sidebar-toggle');
      if (btn) btn.title = collapsed ? 'Expandir menu' : 'Minimizar menu';
    });
    $('#month-prev').addEventListener('click', () => {
      ui.month = Store.addMonths(ui.month, -1);
      render();
    });
    $('#month-next').addEventListener('click', () => {
      ui.month = Store.addMonths(ui.month, 1);
      render();
    });
    $('#month-label').addEventListener('click', () => {
      ui.month = Store.smartMonthKey();
      render();
    });
    $('#btn-theme').addEventListener('click', () => {
      const resolved = resolveTheme(Store.get().settings.theme);
      Store.updateSettings({ theme: resolved === 'dark' ? 'light' : 'dark' });
    });
    $('#btn-sync').addEventListener('click', handleSyncClick);
    $('#drive-pill').addEventListener('click', () => setView('settings'));
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal-backdrop').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
    $('#file-import').addEventListener('change', handleImportFile);

    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      if (Store.get().settings.theme === 'auto') applyTheme('auto');
    };
    if (scheme.addEventListener) scheme.addEventListener('change', onSchemeChange);
    else if (scheme.addListener) scheme.addListener(onSchemeChange);

    Store.subscribe((state, meta) => {
      applyTheme(state.settings.theme);
      render();
      if (meta.source === 'local') Drive.scheduleSync();
    });

    Drive.configure({ notify: toast });
    Drive.subscribe(updateDriveUI);
    Drive.start();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
