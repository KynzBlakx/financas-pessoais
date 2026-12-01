/* ============================================================
   Finanças Pessoais — interface
   ============================================================ */
(function () {
  'use strict';

  const Store = window.FinancasStore;
  const Charts = window.FinancasCharts;
  const Drive = window.FinancasDrive;
  const I18n = window.FinancasI18n;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const brl = new Intl.NumberFormat(I18n.getLanguage(), { style: 'currency', currency: 'BRL' });
  const PAYMENT_LABELS = { dinheiro: I18n.t('payment.dinheiro'), debito: I18n.t('payment.debito'), credito: I18n.t('payment.credito'), pix: I18n.t('payment.pix'), transferencia: I18n.t('payment.transferencia'), outro: I18n.t('payment.outro') };
  const PAYMENT_SHORT = { dinheiro: I18n.t('payment.dinheiro'), debito: I18n.t('payment.debito'), credito: I18n.t('payment.credito'), pix: I18n.t('payment.pix'), transferencia: I18n.t('payment.transferencia'), outro: '' };

  const ui = {
    view: 'dashboard',
    month: Store.smartMonthKey(),
    txFilter: { search: '', type: 'all', category: 'all', payment: 'all', installments: 'all' }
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
  function money(n) { return I18n.formatMoney(n); }
  function compact(n) {
    const v = Number(n) || 0;
    if (Math.abs(v) >= 1000) return (v / 1000).toLocaleString(I18n.getLanguage(), { maximumFractionDigits: 1 }) + 'k';
    return v.toLocaleString(I18n.getLanguage(), { maximumFractionDigits: 0 });
  }
  function pct(n, digits) {
    const v = Number(n) || 0;
    return v.toLocaleString(I18n.getLanguage(), { maximumFractionDigits: digits == null ? 0 : digits }) + '%';
  }
  function monthName(key, short) {
    const parts = String(key).split('-').map(Number);
    const months = I18n.getMonths(short);
    const name = months[(parts[1] || 1) - 1] || '';
    if (short) return `${name} ${parts[0]}`;
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${parts[0]}`;
  }
  function monthTick(key) {
    const parts = String(key).split('-').map(Number);
    const months = I18n.getMonths(true);
    return `${months[(parts[1] || 1) - 1]}/${String(parts[0]).slice(2)}`;
  }
  function monthInputValue(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return '';
    return `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;
  }
  function parseMonthInput(value) {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 6);
    if (digits.length !== 6) return '';
    const month = Number(digits.slice(0, 2));
    if (month < 1 || month > 12) return '';
    return `${digits.slice(2)}-${String(month).padStart(2, '0')}`;
  }
  function maskMonthInput(el) {
    el.addEventListener('input', () => {
      const digits = el.value.replace(/\D/g, '').slice(0, 6);
      el.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      el.classList.remove('is-invalid');
    });
  }
  function dateBR(iso) {
    if (!iso || typeof iso !== 'string') return '';
    return I18n.formatDate(iso, false);
  }
  function dateShort(iso) {
    if (!iso || typeof iso !== 'string') return '';
    return I18n.formatDate(iso, true);
  }
  function relativeTime(iso) {
    if (!iso) return I18n.t('msg.never') || 'nunca';
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 0 || isNaN(diff)) return I18n.t('msg.now') || 'agora';
    if (diff < 60000) return I18n.t('msg.just_now') || 'agora mesmo';
    const min = Math.floor(diff / 60000);
    if (min < 60) return I18n.t('msg.min_ago', [min]) || 'há ' + min + ' min';
    const hours = Math.floor(min / 60);
    if (hours < 24) return I18n.t('msg.hours_ago', [hours]) || 'há ' + hours + ' h';
    const days = Math.floor(hours / 24);
    if (days === 1) return I18n.t('msg.yesterday') || 'ontem';
    if (days < 30) return I18n.t('msg.days_ago', [days]) || 'há ' + days + ' dias';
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
    applyGlassSettings();
  }

  function applyGlassSettings() {
    const s = Store.get().settings;
    const enabled = s.glass !== false;
    const intensity = s.glassIntensity ?? 2;
    document.documentElement.dataset.glass = enabled ? 'true' : 'false';
    document.documentElement.dataset.glassIntensity = String(intensity);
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
  /* ---------- chrome / navegação ---------- */
  function updateChrome() {
    const titles = {
      dashboard: I18n.t('nav.dashboard'),
      transactions: I18n.t('nav.transactions'),
      budget: I18n.t('nav.budget'),
      subscriptions: I18n.t('nav.subscriptions'),
      reports: I18n.t('nav.reports'),
      settings: I18n.t('nav.settings')
    };
    const subs = {
      dashboard: I18n.t('dash.monthly_sub', [monthName(ui.month, true)]),
      transactions: I18n.t('msg.transactions_sub', [monthName(ui.month, true)]),
      budget: I18n.t('budget.title') + ' ' + monthName(ui.month, true),
      subscriptions: I18n.t('sub.title'),
      reports: I18n.t('report.monthly') + ' ' + monthName(ui.month, true),
      settings: I18n.t('settings.title')
    };
    $('#view-title').textContent = titles[ui.view] || I18n.t('nav.dashboard');
    $('#view-subtitle').textContent = subs[ui.view] || '';
    $('#month-label').textContent = monthName(ui.month, true);
    $('#month-picker').style.display = ui.view === 'settings' ? 'none' : '';
    $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.view === ui.view));
    $$('.view').forEach((v) => { v.hidden = v.id !== `view-${ui.view}`; });
    document.title = `${titles[ui.view] || I18n.t('nav.dashboard')} · ${I18n.t('app.name') || 'Finanças Pessoais'}`;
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
    else if (ui.view === 'subscriptions') renderSubscriptions(root);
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
    const pm = t.paymentMethod && t.paymentMethod !== 'outro' ? PAYMENT_SHORT[t.paymentMethod] : '';
    const inst = t.installment ? ` (${t.installment.current}/${t.installment.total})` : '';
    return `<button class="tx-row" type="button" data-tx-edit="${esc(t.id)}">
      <span class="tx-avatar">${esc(cat.icon)}</span>
      <span class="tx-main">
        <span class="tx-desc">${esc(t.description)}</span>
        <span class="tx-meta">${dateShort(t.date)}<i class="dot-sep"></i>${esc(cat.name)}${pm ? `<i class="dot-sep"></i>${esc(pm)}` : ''}${inst}</span>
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

  function creditSummary(list) {
    const expenses = list.filter((t) => t.type === 'despesa');
    const credit = expenses.filter((t) => t.paymentMethod === 'credito');
    const installments = expenses.filter((t) => t.installment && t.installment.total > 1);
    return {
      creditTotal: credit.reduce((a, b) => a + b.amount, 0),
      creditCount: credit.length,
      installmentTotal: installments.reduce((a, b) => a + b.amount, 0),
      installmentCount: installments.length
    };
  }

  function activeSubscriptionsTotal(monthKey) {
    const ref = monthKey || Store.currentMonthKey();
    const active = Store.getSubscriptions().filter((s) => {
      if (!s.active || s.type !== 'despesa') return false;
      const start = s.startDate.slice(0, 7);
      const end = s.endDate ? s.endDate.slice(0, 7) : null;
      return start <= ref && (!end || end >= ref);
    });
    return { total: active.reduce((a, b) => a + b.amount, 0), count: active.length };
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
    const credit = creditSummary(s.transactions);
    const subsInfo = activeSubscriptionsTotal(ui.month);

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
          <p class="muted">Registre receitas e despesas, defina orçamentos e acompanhe a evolução. Os dados ficam salvos neste navegador e podem ser sincronizados com a nuvem.</p>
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
    </div>

    <div class="quick-stats">
      <button class="quick-stat" type="button" data-go="transactions" data-go-payment="credito">
        <span class="quick-ico red">${icon('card')}</span>
        <span class="quick-info">
          <span class="quick-label">Cartão de crédito</span>
          <span class="quick-value">${money(credit.creditTotal)}</span>
          <span class="quick-foot">${credit.creditCount ? `${credit.creditCount} compra(s) no crédito` : 'Nenhuma compra no crédito'}</span>
        </span>
      </button>
      <button class="quick-stat" type="button" data-go="transactions" data-go-installments="yes">
        <span class="quick-ico amber">${icon('receipt')}</span>
        <span class="quick-info">
          <span class="quick-label">Parcelas no mês</span>
          <span class="quick-value">${money(credit.installmentTotal)}</span>
          <span class="quick-foot">${credit.installmentCount ? `${credit.installmentCount} parcela(s) em andamento` : 'Sem parcelamentos neste mês'}</span>
        </span>
      </button>
      <button class="quick-stat" type="button" data-go="subscriptions">
        <span class="quick-ico green">${icon('refresh')}</span>
        <span class="quick-info">
          <span class="quick-label">Assinaturas ativas</span>
          <span class="quick-value">${money(subsInfo.total)}<small>/mês</small></span>
          <span class="quick-foot">${subsInfo.count ? `${subsInfo.count} recorrência(s)` : 'Nenhuma assinatura ativa'}</span>
        </span>
      </button>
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
      el.addEventListener('click', () => {
        if (el.dataset.goPayment || el.dataset.goInstallments) {
          ui.txFilter = {
            search: '',
            type: 'all',
            category: 'all',
            payment: el.dataset.goPayment || 'all',
            installments: el.dataset.goInstallments || 'all'
          };
        }
        setView(el.dataset.go);
      });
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
      if (f.payment !== 'all' && (t.paymentMethod || 'outro') !== f.payment) return false;
      if (f.installments === 'yes' && !t.installment) return false;
      if (f.installments === 'no' && t.installment) return false;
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
        <select class="select" id="tx-payment-filter" style="max-width:180px">
          <option value="all">Todas as formas</option>
          <option value="credito" ${ui.txFilter.payment === 'credito' ? 'selected' : ''}>Cartão de crédito</option>
          <option value="debito" ${ui.txFilter.payment === 'debito' ? 'selected' : ''}>Débito</option>
          <option value="pix" ${ui.txFilter.payment === 'pix' ? 'selected' : ''}>PIX</option>
          <option value="dinheiro" ${ui.txFilter.payment === 'dinheiro' ? 'selected' : ''}>Dinheiro</option>
          <option value="transferencia" ${ui.txFilter.payment === 'transferencia' ? 'selected' : ''}>Transferência</option>
          <option value="outro" ${ui.txFilter.payment === 'outro' ? 'selected' : ''}>Outro</option>
        </select>
        <select class="select" id="tx-installment-filter" style="max-width:170px">
          <option value="all">Todas as compras</option>
          <option value="yes" ${ui.txFilter.installments === 'yes' ? 'selected' : ''}>Parceladas</option>
          <option value="no" ${ui.txFilter.installments === 'no' ? 'selected' : ''}>À vista</option>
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
    const paymentSelect = $('#tx-payment-filter');
    const instSelect = $('#tx-installment-filter');
    searchInput.value = ui.txFilter.search;
    catSelect.value = ui.txFilter.category;
    paymentSelect.value = ui.txFilter.payment;
    instSelect.value = ui.txFilter.installments;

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
    paymentSelect.addEventListener('change', (e) => {
      ui.txFilter.payment = e.target.value;
      renderTxList();
    });
    instSelect.addEventListener('change', (e) => {
      ui.txFilter.installments = e.target.value;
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
    const credit = list.filter((t) => t.type === 'despesa' && t.paymentMethod === 'credito').reduce((a, b) => a + b.amount, 0);
    const installments = list.filter((t) => t.type === 'despesa' && t.installment).length;
    summaryEl.innerHTML = `<div class="mini-stats">
      <span><strong>${list.length}</strong> lançamento(s)</span><span class="sep"></span>
      <span>Receitas <strong class="green">${money(income)}</strong></span>
      <span>Despesas <strong class="red">${money(expense)}</strong></span>
      <span>Saldo <strong>${money(income - expense)}</strong></span>
      ${credit > 0 ? `<span class="sep"></span><span>Cartão de crédito <strong class="red">${money(credit)}</strong></span>` : ''}
      ${installments > 0 ? `<span><strong>${installments}</strong> parcela(s)</span>` : ''}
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
      const pm = t.paymentMethod || 'outro';
      const payBadge = pm !== 'outro' ? `<span class="payment-badge ${pm}">${PAYMENT_LABELS[pm]}</span>` : '<span class="muted">—</span>';
      const instBadge = t.installment ? `<span class="installment-badge">${t.installment.current}/${t.installment.total}</span>` : '';
      return `<tr>
        <td class="date-cell">${dateBR(t.date)}</td>
        <td class="desc-cell">
          <div style="font-weight:550">${esc(t.description)}</div>
          ${t.notes ? `<div class="muted" style="font-size:10.5px;margin-top:1px">${esc(t.notes)}</div>` : ''}
        </td>
        <td><span class="chip"><i style="background:${esc(cat.color)}"></i>${esc(cat.name)}</span></td>
        <td>${payBadge}${instBadge}</td>
        <td class="num"><span class="${t.type === 'receita' ? 'amount-income' : 'amount-expense'}">${t.type === 'receita' ? '+' : '−'} ${money(t.amount)}</span></td>
        <td class="actions-cell">
          <button class="icon-btn" data-edit="${esc(t.id)}" title="Editar">${icon('pencil')}</button>
          <button class="icon-btn danger" data-del="${esc(t.id)}" title="Excluir">${icon('trash')}</button>
        </td>
      </tr>`;
    }).join('');

    listEl.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Pagamento</th><th class="num">Valor</th><th class="actions-cell"></th></tr></thead>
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
    const paymentOptions = [['dinheiro','Dinheiro'],['debito','Débito'],['credito','Crédito'],['pix','PIX'],['transferencia','Transferência'],['outro','Outro']].map(([v,l]) =>
      `<option value="${v}" ${tx && tx.paymentMethod === v ? 'selected' : ''}>${l}</option>`
    ).join('');

    openModal({
      title: editing ? 'Editar lançamento' : 'Novo lançamento',
      body: `<form id="tx-form" class="form-grid" novalidate>
        <div class="segmented">
          <label>${icon('trend-up')}<input type="radio" name="tx-type" value="receita" ${initialType === 'receita' ? 'checked' : ''}>Receita</label>
          <label>${icon('trend-down')}<input type="radio" name="tx-type" value="despesa" ${initialType === 'despesa' ? 'checked' : ''}>Despesa</label>
        </div>
        <div class="field-row">
          <div class="field"><span>Valor <span class="muted">(por parcela, se parcelado)</span></span><div class="money-input"><span class="prefix">R$</span><input class="input" id="tx-amount" inputmode="decimal" placeholder="0,00" value="${tx ? String(tx.amount).replace('.', ',') : ''}" required></div></div>
          <div class="field"><span>Data</span><input class="input" type="date" id="tx-date" value="${esc(date)}" required></div>
        </div>
        <div class="field"><span>Descrição</span><input class="input" id="tx-desc" maxlength="120" placeholder="Ex.: Supermercado, salário..." value="${tx ? esc(tx.description) : ''}" required></div>
        <div class="field"><span>Categoria</span><select class="select" id="tx-cat">${catOptions(initialType, tx && tx.categoryId)}</select></div>
        <div class="field"><span>Forma de pagamento</span><select class="select" id="tx-payment">${paymentOptions}</select></div>
        <div class="field-row">
          <div class="field"><span>Parcelas <span class="muted">(${tx ? 'definido na criação' : 'opcional'})</span></span><input class="input" type="number" id="tx-installments" min="1" max="48" placeholder="1" value="${tx && tx.installment ? tx.installment.total : ''}" ${tx ? 'disabled title="O parcelamento é definido ao criar o lançamento"' : ''}></div>
          <div class="field"><span>Observações <span class="muted">(opcional)</span></span><textarea class="textarea" id="tx-notes" maxlength="500" placeholder="Alguma anotação...">${tx ? esc(tx.notes) : ''}</textarea></div>
        </div>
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
          const installmentsCount = Math.max(1, Math.min(48, Number(modal.querySelector('#tx-installments').value) || 1));
          const payload = {
            type,
            amount: value,
            description,
            date: dateValue,
            categoryId: catSelect.value,
            paymentMethod: modal.querySelector('#tx-payment').value,
            installment: installmentsCount > 1 ? { total: installmentsCount } : null,
            notes: modal.querySelector('#tx-notes').value.trim()
          };
          try {
            if (editing) Store.updateTransaction(tx.id, payload);
            else Store.addTransaction(payload);
            ui.month = dateValue.slice(0, 7);
            modalOnClose = null;
            closeModal();
            toast(editing ? 'Lançamento atualizado.' : installmentsCount > 1 ? `${installmentsCount} parcelas adicionadas.` : 'Lançamento adicionado.', 'success');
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

  /* ---------- assinaturas / recorrentes ---------- */
  function renderSubscriptions(root) {
    const subs = Store.getSubscriptions();
    const current = ui.month;
    const activeExpenses = subs.filter((s) => s.active && s.type === 'despesa' && s.startDate.slice(0, 7) <= current && (!s.endDate || s.endDate.slice(0, 7) >= current));
    const activeIncomes = subs.filter((s) => s.active && s.type === 'receita' && s.startDate.slice(0, 7) <= current && (!s.endDate || s.endDate.slice(0, 7) >= current));
    const monthlyExpense = activeExpenses.reduce((a, b) => a + b.amount, 0);
    const monthlyIncome = activeIncomes.reduce((a, b) => a + b.amount, 0);

    const rows = subs.map((s) => {
      const cat = Store.categoryById(s.categoryId) || { name: 'Outros', icon: '📦', color: '#94a3b8' };
      const ended = s.endDate && s.endDate.slice(0, 7) < current;
      const scheduled = s.startDate.slice(0, 7) > current;
      const status = !s.active ? 'Pausada' : ended ? 'Encerrada' : scheduled ? 'Agendada' : 'Ativa';
      const statusClass = status === 'Ativa' ? 'green' : status === 'Pausada' ? 'amber' : 'muted';
      return `<tr>
        <td><div style="font-weight:550">${esc(s.name)}</div><div class="muted" style="font-size:10.5px">${PAYMENT_LABELS[s.paymentMethod] || s.paymentMethod}</div></td>
        <td><span class="chip"><i style="background:${esc(cat.color)}"></i>${esc(cat.name)}</span></td>
        <td class="num"><span class="${s.type === 'receita' ? 'amount-income' : 'amount-expense'}">${s.type === 'receita' ? '+' : '−'} ${money(s.amount)}</span></td>
        <td class="num">${s.dayOfMonth}</td>
        <td>${esc(monthName(s.startDate.slice(0, 7), true))}</td>
        <td>${s.endDate ? esc(monthName(s.endDate.slice(0, 7), true)) : '<span class="muted">Sem fim</span>'}</td>
        <td><span class="badge ${statusClass}">${status}</span></td>
        <td class="actions-cell">
          <button class="icon-btn" data-sub-toggle="${esc(s.id)}" title="${s.active ? 'Pausar' : 'Retomar'}">${icon(s.active ? 'pause' : 'play')}</button>
          <button class="icon-btn" data-sub-edit="${esc(s.id)}" title="Editar">${icon('pencil')}</button>
          <button class="icon-btn danger" data-sub-del="${esc(s.id)}" title="Excluir">${icon('trash')}</button>
        </td>
      </tr>`;
    }).join('');

    const emptyHtml = subs.length === 0
      ? emptyState('refresh', 'Nenhuma assinatura', 'Adicione contas recorrentes como Netflix, Spotify, aluguel, etc. Elas serão lançadas automaticamente todo mês.', `<button class="btn btn-primary btn-sm" id="sub-empty-new">${icon('plus')}Nova assinatura</button>`)
      : '';

    root.innerHTML = `<div class="page-actions">
      <div></div>
      <div class="actions">
        <button class="btn btn-primary" id="sub-new">${icon('plus')}Nova assinatura</button>
      </div>
    </div>
    ${subs.length > 0 ? `<div class="mini-stats">
      <span><strong>${subs.length}</strong> assinatura(s)</span><span class="sep"></span>
      <span>Despesas recorrentes <strong class="red">${money(monthlyExpense)}/mês</strong></span>
      ${monthlyIncome > 0 ? `<span>Receitas recorrentes <strong class="green">${money(monthlyIncome)}/mês</strong></span>` : ''}
    </div>` : ''}
    ${subs.length > 0 ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Nome</th><th>Categoria</th><th class="num">Valor</th><th class="num">Dia</th><th>Início</th><th>Fim</th><th>Status</th><th class="actions-cell"></th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>` : emptyHtml}
    <div class="note" style="margin-top:16px">${icon('info')}<span>Assinaturas geram lançamentos automaticamente a partir do mês de início. Sem retroatividade. Defina uma data final se a recorrência tiver prazo.</span></div>`;

    const newBtn = $('#sub-new');
    if (newBtn) newBtn.onclick = () => openSubscriptionModal();
    const emptyNewBtn = $('#sub-empty-new');
    if (emptyNewBtn) emptyNewBtn.onclick = () => openSubscriptionModal();
    root.querySelectorAll('[data-sub-edit]').forEach((btn) => {
      btn.onclick = () => openSubscriptionModal(Store.getSubscription(btn.dataset.subEdit));
    });
    root.querySelectorAll('[data-sub-toggle]').forEach((btn) => {
      btn.onclick = () => handleToggleSubscription(btn.dataset.subToggle);
    });
    root.querySelectorAll('[data-sub-del]').forEach((btn) => {
      btn.onclick = () => handleDeleteSubscription(btn.dataset.subDel);
    });
  }

  function openSubscriptionModal(sub) {
    const editing = !!sub;
    const cats = Store.get().categories;
    const expenseCats = cats.filter((c) => c.type === 'despesa');
    const incomeCats = cats.filter((c) => c.type === 'receita');
    const catOptions = (type, selected) => cats.filter((c) => c.type === type).map((c) =>
      `<option value="${esc(c.id)}" ${c.id === selected ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`
    ).join('');
    const initialType = sub ? sub.type : 'despesa';
    const paymentOptions = [['dinheiro','Dinheiro'],['debito','Débito'],['credito','Crédito'],['pix','PIX'],['transferencia','Transferência'],['outro','Outro']].map(([v,l]) =>
      `<option value="${v}" ${sub && sub.paymentMethod === v ? 'selected' : ''}>${l}</option>`
    ).join('');

    openModal({
      title: editing ? 'Editar assinatura' : 'Nova assinatura',
      body: `<form id="sub-form" class="form-grid" novalidate>
        <div class="segmented">
          <label>${icon('trend-up')}<input type="radio" name="sub-type" value="receita" ${initialType === 'receita' ? 'checked' : ''}>Receita</label>
          <label>${icon('trend-down')}<input type="radio" name="sub-type" value="despesa" ${initialType === 'despesa' ? 'checked' : ''}>Despesa</label>
        </div>
        <div class="field"><span>Nome</span><input class="input" id="sub-name" maxlength="80" placeholder="Ex.: Netflix, Spotify, Aluguel..." value="${sub ? esc(sub.name) : ''}" required></div>
        <div class="field-row">
          <div class="field"><span>Valor mensal</span><div class="money-input"><span class="prefix">R$</span><input class="input" id="sub-amount" inputmode="decimal" placeholder="0,00" value="${sub ? String(sub.amount).replace('.', ',') : ''}" required></div></div>
          <div class="field"><span>Dia do mês</span><input class="input" type="number" id="sub-day" min="1" max="31" value="${sub ? sub.dayOfMonth : 1}"></div>
        </div>
        <div class="field"><span>Categoria</span><select class="select" id="sub-cat">${catOptions(initialType, sub && sub.categoryId)}</select></div>
        <div class="field"><span>Forma de pagamento</span><select class="select" id="sub-payment">${paymentOptions}</select></div>
        <div class="field-row">
          <div class="field"><span>Início (mês)</span><input class="input" id="sub-start" inputmode="numeric" placeholder="MM/AAAA" maxlength="7" autocomplete="off" value="${monthInputValue(sub ? sub.startDate.slice(0, 7) : Store.smartMonthKey())}" required></div>
          <div class="field"><span>Fim (opcional)</span><input class="input" id="sub-end" inputmode="numeric" placeholder="MM/AAAA" maxlength="7" autocomplete="off" value="${sub && sub.endDate ? monthInputValue(sub.endDate.slice(0, 7)) : ''}"></div>
        </div>
      </form>`,
      foot: `<button class="btn btn-ghost" data-cancel>Cancelar</button><button class="btn btn-primary" id="sub-save">${editing ? 'Salvar' : 'Criar assinatura'}</button>`,
      onMount: (modal) => {
        const catSelect = modal.querySelector('#sub-cat');
        const typeInputs = modal.querySelectorAll('input[name="sub-type"]');
        typeInputs.forEach((radio) => {
          radio.addEventListener('change', () => {
            const selectedType = modal.querySelector('input[name="sub-type"]:checked').value;
            const current = catSelect.value;
            const cats = Store.get().categories.filter((c) => c.type === selectedType);
            catSelect.innerHTML = cats.map((c) => `<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
            if (cats.some((c) => c.id === current)) catSelect.value = current;
          });
        });
        modal.querySelector('[data-cancel]').onclick = () => closeModal();
        maskMonthInput(modal.querySelector('#sub-start'));
        maskMonthInput(modal.querySelector('#sub-end'));
        modal.querySelectorAll('input, select, textarea').forEach((el) => {
          el.addEventListener('input', () => el.classList.remove('is-invalid'));
        });
        const submit = () => {
          const nameInput = modal.querySelector('#sub-name');
          const amountInput = modal.querySelector('#sub-amount');
          const name = nameInput.value.trim();
          const amount = parseMoney(amountInput.value);
          if (!name) { nameInput.classList.add('is-invalid'); nameInput.focus(); return; }
          if (!isFinite(amount) || amount <= 0) { amountInput.classList.add('is-invalid'); amountInput.focus(); toast('Informe um valor maior que zero.', 'error'); return; }
          const type = modal.querySelector('input[name="sub-type"]:checked').value;
          const startInput = modal.querySelector('#sub-start');
          const startVal = parseMonthInput(startInput.value);
          if (!startVal) {
            startInput.classList.add('is-invalid');
            startInput.focus();
            toast('Informe o mês inicial no formato MM/AAAA.', 'error');
            return;
          }
          const endInput = modal.querySelector('#sub-end');
          let endVal = null;
          if (endInput.value.trim()) {
            endVal = parseMonthInput(endInput.value);
            if (!endVal) {
              endInput.classList.add('is-invalid');
              endInput.focus();
              toast('Informe o mês final no formato MM/AAAA.', 'error');
              return;
            }
          }
          if (endVal && endVal < startVal) {
            endInput.classList.add('is-invalid');
            toast('A data final não pode ser anterior à inicial.', 'error');
            return;
          }
          const payload = {
            name,
            type,
            amount,
            categoryId: catSelect.value,
            paymentMethod: modal.querySelector('#sub-payment').value,
            startDate: startVal + '-01',
            endDate: endVal ? endVal + '-01' : null,
            dayOfMonth: Number(modal.querySelector('#sub-day').value) || 1,
            active: true
          };
          try {
            if (editing) Store.updateSubscription(sub.id, payload);
            else Store.addSubscription(payload);
            modalOnClose = null;
            closeModal();
            toast(editing ? 'Assinatura atualizada.' : 'Assinatura criada.', 'success');
          } catch (err) {
            toast(err.message, 'error');
          }
        };
        modal.querySelector('#sub-save').onclick = submit;
        modal.querySelector('#sub-form').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
      }
    });
  }

  async function handleToggleSubscription(id) {
    const sub = Store.getSubscription(id);
    if (!sub) return;
    const pausing = sub.active;
    const ok = await confirmDialog({
      title: pausing ? 'Pausar assinatura' : 'Retomar assinatura',
      message: pausing
        ? `Pausar "${sub.name}"? Os lançamentos deste mês em diante serão removidos até você retomar.`
        : `Retomar "${sub.name}"? Os lançamentos deste mês em diante serão recriados.`,
      confirmLabel: pausing ? 'Pausar' : 'Retomar',
      danger: pausing
    });
    if (!ok) return;
    try {
      Store.updateSubscription(id, { active: !pausing });
      toast(pausing ? 'Assinatura pausada.' : 'Assinatura retomada.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function handleDeleteSubscription(id) {
    const sub = Store.getSubscription(id);
    if (!sub) return;
    const ok = await confirmDialog({
      title: 'Excluir assinatura',
      message: `Excluir "${sub.name}" (${money(sub.amount)}/mês)? Os lançamentos deste mês em diante serão removidos; os meses anteriores permanecem.`,
      confirmLabel: 'Excluir',
      danger: true
    });
    if (!ok) return;
    Store.deleteSubscription(id);
    toast('Assinatura excluída.', 'success');
  }
  function renderReports(root) {
    const s = Store.getMonth(ui.month);
    const series = Store.getSeries(ui.month, 12);
    const year = Number(ui.month.slice(0, 4));
    const ys = Store.getYearSummary(year);
    const maxCat = Math.max(1, ...s.byCategory.map((c) => c.total));
    const seriesTotal = series.reduce((a, b) => a + b.income + b.expense, 0);
    const savings = s.savingsRate == null ? '—' : pct(s.savingsRate, 1);
    const credit = creditSummary(s.transactions);
    const subsInfo = activeSubscriptionsTotal(ui.month);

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
          <div><div class="card-title">Cartão de crédito e recorrências</div><div class="card-sub">Separação de gastos do mês</div></div>
          <button class="card-link" data-rep-credit>Ver compras no crédito</button>
        </div>
        <div class="quick-stats" style="margin:0">
          <div class="quick-stat static">
            <span class="quick-ico red">${icon('card')}</span>
            <span class="quick-info">
              <span class="quick-label">Cartão de crédito (besteira)</span>
              <span class="quick-value">${money(credit.creditTotal)}</span>
              <span class="quick-foot">${credit.creditCount ? `${credit.creditCount} compra(s) no crédito` : 'Nenhuma compra no crédito'}</span>
            </span>
          </div>
          <div class="quick-stat static">
            <span class="quick-ico amber">${icon('receipt')}</span>
            <span class="quick-info">
              <span class="quick-label">Parcelas no mês</span>
              <span class="quick-value">${money(credit.installmentTotal)}</span>
              <span class="quick-foot">${credit.installmentCount ? `${credit.installmentCount} parcela(s) em andamento` : 'Sem parcelamentos neste mês'}</span>
            </span>
          </div>
          <div class="quick-stat static">
            <span class="quick-ico green">${icon('refresh')}</span>
            <span class="quick-info">
              <span class="quick-label">Assinaturas ativas</span>
              <span class="quick-value">${money(subsInfo.total)}<small>/mês</small></span>
              <span class="quick-foot">${subsInfo.count ? `${subsInfo.count} recorrência(s)` : 'Nenhuma assinatura ativa'}</span>
            </span>
          </div>
        </div>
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
    const repCredit = $('[data-rep-credit]');
    if (repCredit) repCredit.onclick = () => {
      ui.txFilter = { search: '', type: 'all', category: 'all', payment: 'credito', installments: 'all' };
      setView('transactions');
    };
  }

  /* ---------- configurações ---------- */
  function renderSettings(root) {
    const state = Store.get();
    const usage = Store.categoryUsage();
    const st = Drive.getStatus();
    const connected = Drive.isConnected();
    const user = Drive.getUser();
    const sizeKb = Math.max(1, Math.round(new Blob([Store.exportJSON()]).size / 1024));
    const expenseCats = state.categories.filter((c) => c.type === 'despesa');
    const incomeCats = state.categories.filter((c) => c.type === 'receita');
    const statusClass = st.state === 'connected' ? 'ok' : st.state === 'syncing' ? 'sync' : st.state === 'error' ? 'err' : '';
    const statusLabel = st.state === 'connected' ? 'Conectado' : st.state === 'syncing' ? 'Sincronizando' : st.state === 'error' ? 'Erro' : st.state === 'connecting' ? 'Conectando' : 'Desconectado';
    const theme = state.settings.theme;
    const glassEnabled = state.settings.glass !== false;
    const glassIntensity = state.settings.glassIntensity ?? 2;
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
          <div><h2>Conta (Firebase)</h2><p class="card-sub">Sincronize seus dados entre dispositivos.</p></div>
          <span class="status-pill ${statusClass}" data-drive-pill><span class="dot"></span>${statusLabel}</span>
        </div>
        <div class="drive-status-box">
          <div><strong data-drive-status-text>${esc(st.state === 'error' ? (st.error && st.error.message) || 'Erro' : st.message)}</strong>
            <div>Última sincronização: <span data-drive-last-sync>${st.lastSyncAt ? relativeTime(st.lastSyncAt) : 'nunca'}</span></div>
          </div>
          <div class="mono">${esc(connected && user ? user.email || user.uid : 'Não conectado')}</div>
        </div>
        ${connected && user ? `<div class="settings-row" style="margin-bottom:12px">
          <div class="settings-row-info"><strong>${esc(user.displayName || user.email)}</strong><span>Conta conectada ao Firebase</span></div>
          <div class="btn-row"><button class="btn btn-danger-ghost btn-sm" id="firebase-signout">${icon('x')}Sair</button></div>
        </div>` : `<div class="field">
          <span>Configuração do Firebase</span>
          <textarea class="textarea" id="firebase-config" rows="5" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}' style="font-family:monospace;font-size:11px">${esc(Drive.getConfig() ? JSON.stringify(Drive.getConfig()) : '')}</textarea>
          <small>Aceita JSON puro ou o código completo: <code>const firebaseConfig = { ... }</code>. Copie do <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">Firebase Console → Configurações do projeto</a>.</small>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-ghost" id="firebase-save-config">Salvar configuração</button>
          <button class="btn btn-primary" id="firebase-signin" ${Drive.hasConfig() ? '' : 'disabled'}>${icon('cloud')}Entrar com Google</button>
          <button class="btn btn-ghost" id="firebase-sync" ${connected ? '' : 'disabled'}>${icon('refresh')}Sincronizar agora</button>
        </div>`}
        <label class="check" style="margin-top:12px"><input type="checkbox" id="drive-autosync" ${Drive.getAutoSync() ? 'checked' : ''}> Sincronizar automaticamente após alterações</label>
        <details class="help">
          <summary>Como configurar o Firebase (passo a passo)</summary>
          <ol>
            <li>Acesse <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">console.firebase.google.com</a> e crie um projeto.</li>
            <li>Em <strong>Authentication → Sign-in method</strong>, ative <strong>Google</strong>.</li>
            <li>Em <strong>Firestore Database</strong>, crie um banco de dados (modo produção).</li>
            <li>Em <strong>Project Settings → General</strong>, role até <strong>Your apps</strong> e clique em <strong>&lt;/&gt;</strong> (Web).</li>
            <li>Copie o objeto <code>firebaseConfig</code> e cole no campo acima.</li>
            <li>Clique em <strong>Salvar configuração</strong> e depois em <strong>Entrar com Google</strong>.</li>
          </ol>
          <p>As regras de segurança do Firestore devem permitir que cada usuário acesse apenas seus dados:</p>
          <pre style="font-size:10px;background:var(--surface-2);padding:8px;border-radius:6px;overflow-x:auto">rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      match /backups/{backupId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
}</pre>
          <p>O login com Google funciona em qualquer domínio. Os dados são sincronizados em tempo real entre todos os seus dispositivos.</p>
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
        <div class="note">${icon('info')}<span>Com a conta conectada, o app cria uma cópia de segurança na nuvem antes de apagar ou substituir os dados.</span></div>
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
        <div class="settings-divider"></div>
        <div class="settings-row">
          <div class="settings-row-info">
            <strong>Idioma</strong>
            <span>Idioma da interface</span>
          </div>
          <select class="select" id="lang-select">
            ${I18n.SUPPORTED.map(l => `<option value="${l}" ${l === I18n.getLanguage() ? 'selected' : ''}>${l === 'pt-BR' ? 'Português (BR)' : l === 'en-US' ? 'English (US)' : 'Español'}</option>`).join('')}
          </select>
        </div>
        <div class="settings-divider"></div>
        <div class="settings-row">
          <div class="settings-row-info">
            <strong>Modo Glass</strong>
            <span>Efeito de vidro translúcido nas superfícies</span>
          </div>
          <label class="toggle">
            <input type="checkbox" id="glass-enabled" ${glassEnabled ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="settings-row" id="glass-intensity-row" style="${glassEnabled ? '' : 'display:none'}">
          <div class="settings-row-info">
            <strong>Intensidade do vidro</strong>
            <span>Controla a opacidade e o desfoque das superfícies</span>
          </div>
          <div class="glass-intensity-slider">
            <input type="range" id="glass-intensity" min="0" max="3" value="${glassIntensity}" step="1">
            <div class="intensity-labels">
              <span>Sólido</span>
              <span>Leve</span>
              <span>Médio</span>
              <span>Forte</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card settings-card">
        <div class="card-head"><div><h2>Sobre</h2><p class="card-sub">Finanças Pessoais · versão 1.8</p></div></div>
        <dl class="kv">
          <dt>Lançamentos</dt><dd>${state.transactions.length}</dd>
          <dt>Assinaturas</dt><dd>${state.subscriptions.length}</dd>
          <dt>Categorias</dt><dd>${state.categories.length}</dd>
          <dt>Formato dos dados</dt><dd>JSON v${Store.VERSION}, independente de plataforma</dd>
          <dt>Armazenamento</dt><dd>localStorage + Firebase (opcional)</dd>
          <dt>Portabilidade</dt><dd>O mesmo JSON poderá ser usado na futura versão para Windows.</dd>
        </dl>
        <div class="note" style="margin-top:14px">${icon('info')}<span>Este app não envia seus dados para nenhum servidor além do seu próprio Firebase. Não há anúncios nem rastreamento.</span></div>
      </section>
    </div>`;

    /* eventos do Firebase */
    const saveConfigBtn = $('#firebase-save-config');
    if (saveConfigBtn) {
      saveConfigBtn.onclick = () => {
        const input = $('#firebase-config');
        let text = input.value.trim();
        if (!text) {
          input.classList.add('is-invalid');
          toast('Cole a configuração do Firebase.', 'error');
          return;
        }
        // Accept both raw JSON and "const firebaseConfig = {...}" format
        try {
          let config;
          // Try direct JSON parse first
          try {
            config = JSON.parse(text);
          } catch {
            // Try to extract firebaseConfig object from "const firebaseConfig = {...}"
            const match = text.match(/firebaseConfig\s*=\s*(\{[\s\S]*?\})/);
            if (!match) throw new Error('Não foi encontrado um objeto firebaseConfig válido.');
            // Parse as JavaScript object literal (allows unquoted keys)
            config = new Function('return ' + match[1])();
          }
          if (!config.apiKey || !config.authDomain || !config.projectId) {
            throw new Error('Configuração incompleta: faltam apiKey, authDomain ou projectId.');
          }
          Drive.setConfig(config);
          toast('Configuração salva. Clique em "Entrar com Google".', 'success');
          render();
        } catch (err) {
          input.classList.add('is-invalid');
          toast('Erro na configuração: ' + err.message, 'error');
        }
      };
    }
    const signinBtn = $('#firebase-signin');
    if (signinBtn) {
      signinBtn.onclick = async () => {
        try {
          await Drive.signIn();
        } catch (err) {
          toast(err.message, 'error', 7000);
        }
      };
    }
    const signoutBtn = $('#firebase-signout');
    if (signoutBtn) {
      signoutBtn.onclick = async () => {
        const ok = await confirmDialog({
          title: 'Sair da conta',
          message: 'Seus dados continuam salvos neste navegador. Deseja sair?',
          confirmLabel: 'Sair'
        });
        if (!ok) return;
        await Drive.signOut();
        toast('Desconectado do Firebase.', 'info');
        render();
      };
    }
    const syncBtn = $('#firebase-sync');
    if (syncBtn) {
      syncBtn.onclick = async () => {
        try {
          await Drive.syncNow();
          toast('Dados sincronizados.', 'success');
        } catch (err) {
          toast(err.message, 'error', 7000);
        }
      };
    }
    const autosyncCb = $('#drive-autosync');
    if (autosyncCb) {
      autosyncCb.onchange = (e) => {
        Drive.setAutoSync(e.target.checked);
        toast(e.target.checked ? 'Sincronização automática ativada.' : 'Sincronização automática desativada.', 'info');
      };
    }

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
    const glassToggle = $('#glass-enabled');
    if (glassToggle) {
      glassToggle.onchange = () => {
        const enabled = glassToggle.checked;
        Store.updateSettings({ glass: enabled });
        applyGlassSettings();
        const intensityRow = $('#glass-intensity-row');
        if (intensityRow) intensityRow.style.display = enabled ? '' : 'none';
      };
    }
    const glassIntensityInput = $('#glass-intensity');
    if (glassIntensityInput) {
      glassIntensityInput.oninput = () => {
        const intensity = parseInt(glassIntensityInput.value, 10);
        Store.updateSettings({ glassIntensity: intensity });
        applyGlassSettings();
      };
    }
    const langSelect = $('#lang-select');
    if (langSelect) {
      langSelect.onchange = () => {
        I18n.setLanguage(langSelect.value);
      };
    }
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

  /* ---------- ações de sincronização ---------- */
  async function handleDriveSync() {
    if (!Drive.isConnected()) {
      toast('Entre com sua conta Google primeiro.', 'info');
      setView('settings');
      return;
    }
    try {
      await Drive.syncNow();
      toast('Dados sincronizados.', 'success');
    } catch (err) {
      toast(err.message, 'error', 7000);
    }
  }

  function handleSyncClick() {
    if (!Drive.isConnected()) {
      toast('Entre com sua conta Google para sincronizar.', 'info');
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
      toast(`Não foi possível criar a cópia de segurança na nuvem (${err.message}). A operação foi cancelada para não perder dados.`, 'error', 8000);
      return false;
    }
  }

  async function handleLoadDemo() {
    const count = Store.get().transactions.length;
    const driveNote = Drive.isConnected() ? ' Uma cópia dos dados atuais será salva na nuvem antes.' : '';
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
      message: 'Todos os lançamentos, orçamentos e categorias personalizadas serão removidos deste navegador. Se a nuvem estiver conectada, uma cópia de segurança será criada antes de apagar. Para confirmar, digite APAGAR.',
      confirmLabel: 'Apagar tudo',
      danger: true,
      requireText: 'APAGAR'
    });
    if (!ok) return;
    if (!(await backupBeforeReplace('antes-de-apagar'))) return;
    Store.clearAll();
    ui.month = Store.smartMonthKey();
    ui.txFilter = { search: '', type: 'all', category: 'all', payment: 'all', installments: 'all' };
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
      const driveNote = Drive.isConnected() ? ' Uma cópia dos dados atuais será salva na nuvem antes.' : '';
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
        text.textContent = st.state === 'syncing' ? I18n.t('drive.syncing') || 'Sincronizando…'
          : st.state === 'connecting' ? I18n.t('drive.connecting') || 'Conectando…'
          : st.state === 'error' ? I18n.t('drive.error') || 'Erro no Drive'
          : connected ? I18n.t('drive.connected') || 'Conectado'
          : I18n.t('drive.disconnected') || 'Não conectado';
      }
    }
    const topSync = $('#btn-sync');
    if (topSync) {
      topSync.classList.toggle('is-spinning', st.state === 'syncing');
      topSync.title = st.state === 'error'
        ? `Erro: ${(st.error && st.error.message) || I18n.t('drive.sync_failed') || 'falha ao sincronizar'}`
        : I18n.t('action.sync');
    }
    const statusPill = $('[data-drive-pill]');
    if (statusPill) {
      const cls = st.state === 'connected' ? 'ok' : st.state === 'syncing' ? 'sync' : st.state === 'error' ? 'err' : '';
      const label = st.state === 'connected' ? I18n.t('drive.connected') || 'Conectado'
        : st.state === 'syncing' ? I18n.t('drive.syncing') || 'Sincronizando'
        : st.state === 'error' ? I18n.t('drive.error') || 'Erro'
        : st.state === 'connecting' ? I18n.t('drive.connecting') || 'Conectando'
        : I18n.t('drive.disconnected') || 'Desconectado';
      statusPill.className = `status-pill ${cls}`;
      statusPill.innerHTML = `<span class="dot"></span>${label}`;
    }
    const statusText = $('[data-drive-status-text]');
    if (statusText) statusText.textContent = st.state === 'error' ? ((st.error && st.error.message) || I18n.t('drive.error') || 'Erro') : st.message;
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
      Store.ensureSubscriptionTransactions(ui.month);
      render();
    });
    $('#month-next').addEventListener('click', () => {
      ui.month = Store.addMonths(ui.month, 1);
      Store.ensureSubscriptionTransactions(ui.month);
      render();
    });
    $('#month-label').addEventListener('click', () => {
      ui.month = Store.smartMonthKey();
      Store.ensureSubscriptionTransactions(ui.month);
      render();
    });
    $('#btn-theme').addEventListener('click', () => {
      const resolved = resolveTheme(Store.get().settings.theme);
      Store.updateSettings({ theme: resolved === 'dark' ? 'light' : 'dark' });
    });
    $('#btn-sync').addEventListener('click', handleSyncClick);
    $('#drive-pill').addEventListener('click', () => setView('settings'));

    // Language picker in topbar
    const langBtn = $('#lang-btn');
    const langDropdown = $('#lang-dropdown');
    if (langBtn && langDropdown) {
      const isOpen = () => langDropdown.style.display === 'flex';
      const open = () => { langDropdown.style.display = 'flex'; };
      const close = () => { langDropdown.style.display = 'none'; };
      const toggle = () => { if (isOpen()) close(); else open(); };

      langBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggle();
      });
      document.addEventListener('click', (e) => {
        if (!langBtn.contains(e.target) && !langDropdown.contains(e.target)) {
          close();
        }
      });
      $$('.lang-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          I18n.setLanguage(btn.dataset.lang);
          close();
        });
      });
    }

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

    // Language change handler
    window.addEventListener('langchange', () => {
      applyTheme(Store.get().settings.theme);
      updateStaticTexts();
      updateLangButton();
      render();
    });

    // Update language button in topbar
    function updateLangButton() {
      const langCurrent = $('#lang-current');
      if (langCurrent) {
        const lang = I18n.getLanguage();
        langCurrent.textContent = lang === 'pt-BR' ? 'BR' : lang === 'en-US' ? 'EN' : 'ES';
      }
    }

    // Initial static texts update
    updateStaticTexts();
    updateLangButton();

    // Update static texts with data-i18n attributes
    function updateStaticTexts() {
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        const translation = I18n.t(key);
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.placeholder = translation;
        } else {
          el.innerHTML = translation;
        }
      });
      document.querySelectorAll('[data-i18n-title]').forEach(el => {
        el.title = I18n.t(el.dataset.i18nTitle);
      });
      // Update view title and subtitle based on current view
      const viewTitle = $('#view-title');
      const viewSubtitle = $('#view-subtitle');
      if (viewTitle) {
        viewTitle.textContent = I18n.t('nav.' + ui.view) || I18n.t('nav.dashboard');
      }
      if (viewSubtitle) {
        const subs = {
          dashboard: 'dash.monthly_sub',
          transactions: 'msg.transactions_sub',
          budget: 'budget.title',
          subscriptions: 'sub.title',
          reports: 'report.monthly',
          settings: 'settings.title'
        };
        viewSubtitle.textContent = I18n.t(subs[ui.view] || '');
      }
    }

    Drive.configure({ notify: toast });
    Drive.subscribe(updateDriveUI);
    Drive.start();
    Store.ensureSubscriptionTransactions(ui.month);
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
