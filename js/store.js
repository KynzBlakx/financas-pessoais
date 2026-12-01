/* ============================================================
   Finanças Pessoais — Store
   Dados 100% locais (localStorage). O mesmo JSON é usado no Drive.
   ============================================================ */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'financas.v1';
  const VERSION = 1;
  const listeners = new Set();

  const DEFAULT_CATEGORIES = [
    { id: 'cat_moradia', name: 'Moradia', type: 'despesa', icon: '🏠', color: '#6366f1' },
    { id: 'cat_alimentacao', name: 'Alimentação', type: 'despesa', icon: '🍽️', color: '#f59e0b' },
    { id: 'cat_transporte', name: 'Transporte', type: 'despesa', icon: '🚗', color: '#06b6d4' },
    { id: 'cat_saude', name: 'Saúde', type: 'despesa', icon: '❤️', color: '#ef4444' },
    { id: 'cat_educacao', name: 'Educação', type: 'despesa', icon: '🎓', color: '#8b5cf6' },
    { id: 'cat_lazer', name: 'Lazer', type: 'despesa', icon: '🎮', color: '#ec4899' },
    { id: 'cat_compras', name: 'Compras', type: 'despesa', icon: '🛍️', color: '#14b8a6' },
    { id: 'cat_contas', name: 'Contas e serviços', type: 'despesa', icon: '💡', color: '#64748b' },
    { id: 'cat_dividas', name: 'Dívidas', type: 'despesa', icon: '💳', color: '#f97316' },
    { id: 'cat_outros-despesa', name: 'Outros', type: 'despesa', icon: '📦', color: '#94a3b8' },
    { id: 'cat_salario', name: 'Salário', type: 'receita', icon: '💼', color: '#22c55e' },
    { id: 'cat_freelance', name: 'Freelance', type: 'receita', icon: '💻', color: '#10b981' },
    { id: 'cat_investimentos', name: 'Investimentos', type: 'receita', icon: '📈', color: '#84cc16' },
    { id: 'cat_outros-receita', name: 'Outras receitas', type: 'receita', icon: '💰', color: '#a3e635' }
  ];

  const DEFAULT_SETTINGS = {
    theme: 'dark',
    monthlyBudget: 0,
    glass: true,
    glassIntensity: 2
  };

  /* ---------- utilitários ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function nowISO() { return new Date().toISOString(); }
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function currentMonthKey() { return todayISO().slice(0, 7); }
  function smartMonthKey() {
    const d = new Date();
    const day = d.getDate();
    if (day <= 10) {
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    }
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return `${next.getFullYear()}-${pad(next.getMonth() + 1)}`;
  }
  function addMonths(monthKey, delta) {
    const [y, m] = String(monthKey).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }
  function daysInMonth(monthKey) {
    const [y, m] = String(monthKey).split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }
  function validDate(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T12:00:00').getTime());
  }
  function slug(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 24) || 'categoria';
  }
  function cleanIcon(v) {
    const chars = Array.from(String(v || '').trim());
    return chars.slice(0, 2).join('') || '📦';
  }
  function cleanColor(v, fallback) {
    return /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : fallback;
  }

  /* ---------- normalização / importação ---------- */
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Arquivo de dados inválido.');
    }
    const settings = Object.assign({}, DEFAULT_SETTINGS, (raw.settings && typeof raw.settings === 'object') ? raw.settings : {});
    settings.theme = ['light', 'dark', 'auto'].includes(settings.theme) ? settings.theme : 'dark';
    settings.monthlyBudget = Math.max(0, round2(Number(settings.monthlyBudget) || 0));

    const categories = [];
    const ids = new Set();
    const rawCats = Array.isArray(raw.categories) ? raw.categories : [];
    for (const c of rawCats) {
      if (!c || typeof c !== 'object') continue;
      const type = c.type === 'receita' ? 'receita' : c.type === 'despesa' ? 'despesa' : null;
      if (!type) continue;
      const name = String(c.name || '').trim().slice(0, 40);
      if (!name) continue;
      let id = typeof c.id === 'string' && c.id ? c.id.slice(0, 80) : `cat_${slug(name)}_${type}`;
      while (ids.has(id)) id = `${id}_${Math.random().toString(36).slice(2, 5)}`;
      ids.add(id);
      categories.push({
        id, name, type,
        icon: cleanIcon(c.icon || (type === 'receita' ? '💰' : '📦')),
        color: cleanColor(c.color, type === 'receita' ? '#22c55e' : '#94a3b8')
      });
    }
    // Garante ao menos uma categoria de cada tipo.
    for (const type of ['despesa', 'receita']) {
      if (!categories.some((c) => c.type === type)) {
        const def = DEFAULT_CATEGORIES.find((c) => c.type === type && c.id.includes('outros'));
        categories.push(Object.assign({}, def, { id: `${def.id}_${Math.random().toString(36).slice(2, 5)}` }));
      }
    }
    const catById = new Map(categories.map((c) => [c.id, c]));

    const transactions = [];
    const txIds = new Set();
    const rawTxs = Array.isArray(raw.transactions) ? raw.transactions : [];
    for (const t of rawTxs) {
      if (!t || typeof t !== 'object') continue;
      const type = t.type === 'receita' ? 'receita' : 'despesa';
      const amount = round2(Number(t.amount));
      if (!isFinite(amount) || amount <= 0) continue;
      let cat = catById.get(t.categoryId);
      if (!cat || cat.type !== type) {
        cat = categories.find((c) => c.type === type && c.id.includes('outros')) || categories.find((c) => c.type === type);
      }
      if (!cat) continue;
      const date = validDate(t.date) ? t.date : todayISO();
      const created = typeof t.createdAt === 'string' ? t.createdAt : nowISO();
      let id = typeof t.id === 'string' && t.id ? t.id.slice(0, 100) : uid('tx');
      while (txIds.has(id)) id = `${id.slice(0, 90)}_${Math.random().toString(36).slice(2, 6)}`;
      txIds.add(id);
      const paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(t.paymentMethod) ? t.paymentMethod : 'outro';
      const installment = (t.installment && typeof t.installment === 'object' && t.installment.total > 1)
        ? { current: Math.max(1, Math.min(t.installment.total, Number(t.installment.current) || 1)), total: Math.max(2, Number(t.installment.total) || 2) }
        : null;
      const subscriptionId = (typeof t.subscriptionId === 'string' && t.subscriptionId) ? t.subscriptionId.slice(0, 80) : null;
      transactions.push({
        id,
        type,
        amount,
        categoryId: cat.id,
        description: String(t.description || t.desc || 'Sem descrição').trim().slice(0, 120) || 'Sem descrição',
        date,
        notes: String(t.notes || '').trim().slice(0, 500),
        paymentMethod,
        installment,
        subscriptionId,
        createdAt: created,
        updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : created
      });
    }

    const budgets = {};
    if (raw.budgets && typeof raw.budgets === 'object' && !Array.isArray(raw.budgets)) {
      for (const [catId, value] of Object.entries(raw.budgets)) {
        const cat = catById.get(catId);
        const n = round2(Number(value));
        if (cat && cat.type === 'despesa' && isFinite(n) && n > 0) budgets[catId] = n;
      }
    }

    // Subscriptions (recorrentes)
    const subscriptions = [];
    const subIds = new Set();
    const rawSubs = Array.isArray(raw.subscriptions) ? raw.subscriptions : [];
    for (const s of rawSubs) {
      if (!s || typeof s !== 'object') continue;
      const name = String(s.name || '').trim().slice(0, 80);
      if (!name) continue;
      const amount = round2(Number(s.amount));
      if (!isFinite(amount) || amount <= 0) continue;
      const type = s.type === 'receita' ? 'receita' : 'despesa';
      let cat = catById.get(s.categoryId);
      if (!cat || cat.type !== type) cat = categories.find((c) => c.type === type);
      if (!cat) continue;
      const paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(s.paymentMethod) ? s.paymentMethod : 'outro';
      const startDate = validDate(s.startDate) ? s.startDate.slice(0, 7) + '-01' : todayISO().slice(0, 7) + '-01';
      const endDate = (s.endDate && validDate(s.endDate)) ? s.endDate.slice(0, 7) + '-01' : null;
      const dayOfMonth = Math.max(1, Math.min(31, Number(s.dayOfMonth) || 1));
      const skippedMonths = Array.isArray(s.skippedMonths)
        ? s.skippedMonths.filter((m) => /^\d{4}-\d{2}$/.test(m)).slice(0, 120)
        : [];
      let id = typeof s.id === 'string' && s.id ? s.id.slice(0, 80) : `sub_${slug(name)}_${Math.random().toString(36).slice(2, 6)}`;
      while (subIds.has(id)) id = `${id}_${Math.random().toString(36).slice(2, 4)}`;
      subIds.add(id);
      subscriptions.push({
        id,
        name,
        type,
        amount,
        categoryId: cat.id,
        paymentMethod,
        startDate,
        endDate,
        dayOfMonth,
        skippedMonths,
        active: s.active !== false,
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : nowISO(),
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : nowISO()
      });
    }

    const updatedAt = (typeof raw.updatedAt === 'string' && !isNaN(Date.parse(raw.updatedAt))) ? raw.updatedAt : nowISO();
    return {
      app: 'financas-pessoais',
      version: VERSION,
      updatedAt,
      deviceId: typeof raw.deviceId === 'string' && raw.deviceId ? raw.deviceId : uid('dev'),
      settings,
      categories,
      transactions,
      budgets,
      subscriptions
    };
  }

  function defaultState() {
    return normalizeState({
      categories: DEFAULT_CATEGORIES,
      transactions: [],
      budgets: {},
      subscriptions: [],
      settings: {}
    });
  }

  /* ---------- estado / persistência ---------- */
  let state = load();

  function load() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch (err) {
      console.error('Não foi possível carregar os dados locais.', err);
      return defaultState();
    }
  }

  function emit(source) {
    for (const fn of listeners) {
      try { fn(state, { source }); } catch (err) { console.error(err); }
    }
  }

  function save(source, touch) {
    if (touch !== false) state.updatedAt = nowISO();
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Não foi possível salvar no navegador.', err);
    }
    emit(source || 'local');
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function get() { return state; }
  function categoryById(id) { return state.categories.find((c) => c.id === id) || null; }

  function replaceState(raw, source) {
    state = normalizeState(raw);
    save(source || 'sync', false);
    return state;
  }

  function importState(raw) {
    const normalized = normalizeState(raw);
    normalized.updatedAt = nowISO();
    state = normalized;
    save('local', false);
    return { transactions: state.transactions.length, categories: state.categories.length };
  }

  function clearAll() {
    const theme = state.settings.theme;
    state = defaultState();
    state.settings.theme = theme;
    save('local', true);
  }

  /* ---------- lançamentos ---------- */
  function addTransaction(data) {
    const type = data.type === 'receita' ? 'receita' : 'despesa';
    let cat = categoryById(data.categoryId);
    if (!cat || cat.type !== type) cat = state.categories.find((c) => c.type === type);
    if (!cat) throw new Error('Cadastre uma categoria antes de lançar.');
    const installments = (data.installment && data.installment.total > 1) ? Math.max(2, Number(data.installment.total)) : 1;
    const paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(data.paymentMethod) ? data.paymentMethod : 'outro';
    const baseDate = validDate(data.date) ? data.date : todayISO();
    const desc = String(data.description || '').trim().slice(0, 100) || 'Sem descrição';
    for (let i = 0; i < installments; i++) {
      const monthKey = addMonths(baseDate.slice(0, 7), i);
      const day = Math.min(Number(baseDate.slice(8, 10)) || 1, daysInMonth(monthKey));
      const txDate = `${monthKey}-${pad(day)}`;
      const tx = {
        id: uid('tx'),
        type,
        amount: Math.max(0.01, round2(Number(data.amount) || 0)),
        categoryId: cat.id,
        description: installments > 1 ? `${desc} (${i + 1}/${installments})` : desc.slice(0, 120),
        date: txDate,
        notes: String(data.notes || '').trim().slice(0, 500),
        paymentMethod,
        installment: installments > 1 ? { current: i + 1, total: installments } : null,
        createdAt: nowISO(),
        updatedAt: nowISO()
      };
      state.transactions.push(tx);
    }
    save('local', true);
    return state.transactions[state.transactions.length - 1];
  }

  function updateTransaction(id, patch) {
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) throw new Error('Lançamento não encontrado.');
    const type = patch.type === 'receita' ? 'receita' : patch.type === 'despesa' ? 'despesa' : tx.type;
    let cat = categoryById(patch.categoryId || tx.categoryId);
    if (!cat || cat.type !== type) cat = state.categories.find((c) => c.type === type);
    if (!cat) throw new Error('Categoria inválida.');
    if (patch.amount !== undefined) tx.amount = Math.max(0.01, round2(Number(patch.amount) || 0));
    if (patch.description !== undefined) tx.description = String(patch.description).trim().slice(0, 120) || 'Sem descrição';
    if (patch.date !== undefined && validDate(patch.date)) tx.date = patch.date;
    if (patch.notes !== undefined) tx.notes = String(patch.notes).trim().slice(0, 500);
    if (patch.paymentMethod !== undefined) tx.paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(patch.paymentMethod) ? patch.paymentMethod : tx.paymentMethod;
    tx.type = type;
    tx.categoryId = cat.id;
    tx.updatedAt = nowISO();
    save('local', true);
    return tx;
  }

  function deleteTransaction(id) {
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return false;
    if (tx.subscriptionId) {
      const sub = state.subscriptions.find((s) => s.id === tx.subscriptionId);
      if (sub) {
        if (!Array.isArray(sub.skippedMonths)) sub.skippedMonths = [];
        const month = tx.date.slice(0, 7);
        if (!sub.skippedMonths.includes(month)) sub.skippedMonths.push(month);
      }
    }
    state.transactions = state.transactions.filter((t) => t.id !== id);
    save('local', true);
    return true;
  }

  function getTransaction(id) { return state.transactions.find((t) => t.id === id) || null; }

  /* ---------- assinaturas / recorrentes ---------- */
  function addSubscription(data) {
    const type = data.type === 'receita' ? 'receita' : 'despesa';
    const name = String(data.name || '').trim().slice(0, 80);
    if (!name) throw new Error('Informe o nome da assinatura.');
    const amount = round2(Number(data.amount));
    if (!isFinite(amount) || amount <= 0) throw new Error('Informe um valor válido.');
    let cat = categoryById(data.categoryId);
    if (!cat || cat.type !== type) cat = state.categories.find((c) => c.type === type);
    if (!cat) throw new Error('Cadastre uma categoria antes.');
    const paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(data.paymentMethod) ? data.paymentMethod : 'outro';
    const startDate = validDate(data.startDate) ? data.startDate.slice(0, 7) + '-01' : todayISO().slice(0, 7) + '-01';
    const endDate = (data.endDate && validDate(data.endDate)) ? data.endDate.slice(0, 7) + '-01' : null;
    if (endDate && endDate < startDate) throw new Error('A data final não pode ser anterior à inicial.');
    const dayOfMonth = Math.max(1, Math.min(31, Number(data.dayOfMonth) || 1));
    const sub = {
      id: uid('sub'),
      name,
      type,
      amount,
      categoryId: cat.id,
      paymentMethod,
      startDate,
      endDate,
      dayOfMonth,
      skippedMonths: [],
      active: data.active !== false,
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
    state.subscriptions.push(sub);
    save('local', true);
    // Generate transactions for current and future months (no retroactivity)
    generateSubscriptionTransactions(sub, true);
    return sub;
  }

  function updateSubscription(id, patch) {
    const sub = state.subscriptions.find((s) => s.id === id);
    if (!sub) throw new Error('Assinatura não encontrada.');
    const nextStart = (patch.startDate !== undefined && validDate(patch.startDate)) ? patch.startDate.slice(0, 7) + '-01' : sub.startDate;
    let nextEnd = sub.endDate;
    if (patch.endDate !== undefined) {
      if (patch.endDate === null || patch.endDate === '') nextEnd = null;
      else if (validDate(patch.endDate)) nextEnd = patch.endDate.slice(0, 7) + '-01';
    }
    if (nextEnd && nextEnd < nextStart) throw new Error('A data final não pode ser anterior à inicial.');
    if (patch.name !== undefined) sub.name = String(patch.name).trim().slice(0, 80) || sub.name;
    if (patch.type !== undefined && (patch.type === 'receita' || patch.type === 'despesa')) sub.type = patch.type;
    if (patch.amount !== undefined) {
      const n = round2(Number(patch.amount));
      if (isFinite(n) && n > 0) sub.amount = n;
    }
    if (patch.categoryId !== undefined) {
      const cat = categoryById(patch.categoryId);
      if (cat && cat.type === sub.type) sub.categoryId = cat.id;
      else {
        const fallback = state.categories.find((c) => c.type === sub.type);
        if (fallback) sub.categoryId = fallback.id;
      }
    }
    if (patch.paymentMethod !== undefined) sub.paymentMethod = ['dinheiro', 'debito', 'credito', 'pix', 'transferencia', 'outro'].includes(patch.paymentMethod) ? patch.paymentMethod : sub.paymentMethod;
    sub.startDate = nextStart;
    sub.endDate = nextEnd;
    if (patch.dayOfMonth !== undefined) sub.dayOfMonth = Math.max(1, Math.min(31, Number(patch.dayOfMonth) || sub.dayOfMonth));
    if (patch.active !== undefined) sub.active = !!patch.active;
    sub.updatedAt = nowISO();

    // Keep current/future generated transactions in sync with the subscription
    const currentMonth = currentMonthKey();
    const startMonth = sub.startDate.slice(0, 7);
    const endMonth = sub.endDate ? sub.endDate.slice(0, 7) : null;
    state.transactions = state.transactions.filter((t) => {
      if (t.subscriptionId !== id) return true;
      const month = t.date.slice(0, 7);
      if (month < currentMonth) return true;
      if (!sub.active) return false;
      return month >= startMonth && (!endMonth || month <= endMonth);
    });
    for (const t of state.transactions) {
      if (t.subscriptionId !== id || t.date.slice(0, 7) < currentMonth) continue;
      t.type = sub.type;
      t.amount = sub.amount;
      t.categoryId = sub.categoryId;
      t.description = sub.name;
      t.paymentMethod = sub.paymentMethod;
      t.date = `${t.date.slice(0, 7)}-${String(Math.min(sub.dayOfMonth, daysInMonth(t.date.slice(0, 7)))).padStart(2, '0')}`;
      t.updatedAt = nowISO();
    }
    save('local', true);
    if (sub.active) generateSubscriptionTransactions(sub, true);
    return sub;
  }

  function deleteSubscription(id) {
    const before = state.subscriptions.length;
    state.subscriptions = state.subscriptions.filter((s) => s.id !== id);
    if (state.subscriptions.length === before) return false;
    // Remove future generated transactions for this subscription
    state.transactions = state.transactions.filter((t) => !(t.subscriptionId === id && t.date.slice(0, 7) >= currentMonthKey()));
    save('local', true);
    return true;
  }

  function getSubscription(id) { return state.subscriptions.find((s) => s.id === id) || null; }
  function getSubscriptions() { return state.subscriptions.slice(); }

  function generateSubscriptionTransactions(sub, onlyFuture) {
    if (!sub || !sub.active) return;
    const now = currentMonthKey();
    const startMonth = sub.startDate.slice(0, 7);
    const endMonth = sub.endDate ? sub.endDate.slice(0, 7) : null;
    // Generate for all months from startDate until endDate (or indefinitely if no endDate)
    // If onlyFuture is true, don't generate for months before the current month
    const months = [];
    let m = startMonth;
    // Limit to 5 years ahead to avoid infinite loops (60 months)
    const limit = endMonth ? endMonth : addMonths(now, 60);
    while (m <= limit) {
      if (m >= startMonth && (!endMonth || m <= endMonth)) {
        if (!onlyFuture || m >= now) {
          months.push(m);
        }
      }
      if (m >= limit) break;
      m = addMonths(m, 1);
    }
    let added = 0;
    for (const month of months) {
      if (sub.skippedMonths && sub.skippedMonths.includes(month)) continue;
      // Check if transaction already exists for this subscription in this month
      const exists = state.transactions.some((t) => t.subscriptionId === sub.id && t.date.slice(0, 7) === month);
      if (exists) continue;
      const day = Math.min(sub.dayOfMonth, daysInMonth(month));
      const date = `${month}-${String(day).padStart(2, '0')}`;
      const tx = {
        id: uid('tx'),
        type: sub.type,
        amount: sub.amount,
        categoryId: sub.categoryId,
        description: sub.name,
        date,
        notes: 'Assinatura recorrente',
        paymentMethod: sub.paymentMethod,
        installment: null,
        subscriptionId: sub.id,
        createdAt: nowISO(),
        updatedAt: nowISO()
      };
      state.transactions.push(tx);
      added++;
    }
    if (added > 0) save('local', true);
  }

  function generateAllSubscriptions() {
    for (const sub of state.subscriptions) {
      if (sub.active) generateSubscriptionTransactions(sub, true);
    }
  }

  function ensureSubscriptionTransactions(monthKey) {
    if (!monthKey) monthKey = currentMonthKey();
    const now = currentMonthKey();
    // Generate for all future months (no arbitrary limit).
    // Only skip past months (no retroactivity).
    if (monthKey < now) return 0;
    let added = 0;
    for (const sub of state.subscriptions) {
      if (!sub.active) continue;
      const startMonth = sub.startDate.slice(0, 7);
      const endMonth = sub.endDate ? sub.endDate.slice(0, 7) : null;
      if (monthKey < startMonth) continue;
      if (endMonth && monthKey > endMonth) continue;
      if (sub.skippedMonths && sub.skippedMonths.includes(monthKey)) continue;
      const exists = state.transactions.some((t) => t.subscriptionId === sub.id && t.date.slice(0, 7) === monthKey);
      if (exists) continue;
      const day = Math.min(sub.dayOfMonth, daysInMonth(monthKey));
      const date = `${monthKey}-${String(day).padStart(2, '0')}`;
      const tx = {
        id: uid('tx'),
        type: sub.type,
        amount: sub.amount,
        categoryId: sub.categoryId,
        description: sub.name,
        date,
        notes: 'Assinatura recorrente',
        paymentMethod: sub.paymentMethod,
        installment: null,
        subscriptionId: sub.id,
        createdAt: nowISO(),
        updatedAt: nowISO()
      };
      state.transactions.push(tx);
      added++;
    }
    if (added > 0) save('local', true);
    return added;
  }

  /* ---------- categorias ---------- */
  function addCategory(data) {
    const type = data.type === 'receita' ? 'receita' : 'despesa';
    const name = String(data.name || '').trim().slice(0, 40);
    if (!name) return { ok: false, error: 'Informe o nome da categoria.' };
    if (state.categories.some((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'Já existe uma categoria com esse nome.' };
    }
    let id = `cat_${slug(name)}_${Math.random().toString(36).slice(2, 6)}`;
    while (state.categories.some((c) => c.id === id)) id += Math.random().toString(36).slice(2, 4);
    const category = {
      id, name, type,
      icon: cleanIcon(data.icon || (type === 'receita' ? '💰' : '📦')),
      color: cleanColor(data.color, type === 'receita' ? '#22c55e' : '#94a3b8')
    };
    state.categories.push(category);
    save('local', true);
    return { ok: true, category };
  }

  function updateCategory(id, patch) {
    const cat = categoryById(id);
    if (!cat) return { ok: false, error: 'Categoria não encontrada.' };
    const name = String(patch.name !== undefined ? patch.name : cat.name).trim().slice(0, 40);
    if (!name) return { ok: false, error: 'Informe o nome da categoria.' };
    if (state.categories.some((c) => c.id !== id && c.type === cat.type && c.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: 'Já existe uma categoria com esse nome.' };
    }
    cat.name = name;
    if (patch.icon !== undefined) cat.icon = cleanIcon(patch.icon);
    if (patch.color !== undefined) cat.color = cleanColor(patch.color, cat.color);
    save('local', true);
    return { ok: true, category: cat };
  }

  function deleteCategory(id) {
    const cat = categoryById(id);
    if (!cat) return { ok: false, error: 'Categoria não encontrada.' };
    const sameType = state.categories.filter((c) => c.type === cat.type && c.id !== id);
    if (!sameType.length) return { ok: false, error: 'É preciso manter ao menos uma categoria deste tipo.' };
    const fallback = sameType.find((c) => c.id.includes('outros')) || sameType[0];
    let moved = 0;
    for (const t of state.transactions) {
      if (t.categoryId === id) {
        t.categoryId = fallback.id;
        t.updatedAt = nowISO();
        moved++;
      }
    }
    for (const s of state.subscriptions) {
      if (s.categoryId === id) {
        s.categoryId = fallback.id;
        s.updatedAt = nowISO();
      }
    }
    state.categories = state.categories.filter((c) => c.id !== id);
    delete state.budgets[id];
    save('local', true);
    return { ok: true, moved, fallback };
  }

  function categoryUsage() {
    const counts = {};
    for (const t of state.transactions) counts[t.categoryId] = (counts[t.categoryId] || 0) + 1;
    return counts;
  }

  /* ---------- orçamento / configurações ---------- */
  function setBudgets(total, map) {
    state.settings.monthlyBudget = Math.max(0, round2(Number(total) || 0));
    const budgets = {};
    const expenseIds = new Set(state.categories.filter((c) => c.type === 'despesa').map((c) => c.id));
    for (const [id, value] of Object.entries(map || {})) {
      const n = round2(Number(value));
      if (expenseIds.has(id) && isFinite(n) && n > 0) budgets[id] = n;
    }
    state.budgets = budgets;
    save('local', true);
  }

  function updateSettings(patch) {
    const keys = Object.keys(patch || {});
    const themeOnly = keys.length === 1 && keys[0] === 'theme';
    state.settings = Object.assign({}, state.settings, patch || {});
    state.settings.theme = ['light', 'dark', 'auto'].includes(state.settings.theme) ? state.settings.theme : 'light';
    state.settings.monthlyBudget = Math.max(0, round2(Number(state.settings.monthlyBudget) || 0));
    save(themeOnly ? 'ui' : 'local', !themeOnly);
  }

  /* ---------- consultas ---------- */
  function sortTxs(list) {
    return list.slice().sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  function getMonth(monthKey) {
    const txs = sortTxs(state.transactions.filter((t) => t.date.slice(0, 7) === monthKey));
    let income = 0;
    let expense = 0;
    const byCat = new Map();
    const counts = new Map();
    for (const t of txs) {
      if (t.type === 'receita') {
        income += t.amount;
      } else {
        expense += t.amount;
        byCat.set(t.categoryId, (byCat.get(t.categoryId) || 0) + t.amount);
        counts.set(t.categoryId, (counts.get(t.categoryId) || 0) + 1);
      }
    }
    const byCategory = Array.from(byCat.entries()).map(([catId, total]) => {
      const cat = categoryById(catId) || { id: catId, name: 'Outros', icon: '📦', color: '#94a3b8', type: 'despesa' };
      return { category: cat, total: round2(total), count: counts.get(catId) || 0, pct: expense > 0 ? (total / expense) * 100 : 0 };
    }).sort((a, b) => b.total - a.total);
    return {
      month: monthKey,
      transactions: txs,
      income: round2(income),
      expense: round2(expense),
      balance: round2(income - expense),
      count: txs.length,
      byCategory,
      savingsRate: income > 0 ? ((income - expense) / income) * 100 : null
    };
  }

  function getBudgetStatus(monthKey) {
    const summary = getMonth(monthKey);
    const spentByCat = new Map(summary.byCategory.map((x) => [x.category.id, x.total]));
    const items = state.categories.filter((c) => c.type === 'despesa').map((cat) => {
      const budget = round2(Number(state.budgets[cat.id]) || 0);
      const spent = round2(spentByCat.get(cat.id) || 0);
      return {
        category: cat,
        budget,
        spent,
        pct: budget > 0 ? (spent / budget) * 100 : null,
        remaining: round2(budget - spent)
      };
    }).sort((a, b) => (b.budget > 0 ? 1 : 0) - (a.budget > 0 ? 1 : 0) || b.spent - a.spent);
    const totalBudget = round2(Number(state.settings.monthlyBudget) || 0);
    return {
      month: monthKey,
      totalBudget,
      totalSpent: summary.expense,
      totalPct: totalBudget > 0 ? (summary.expense / totalBudget) * 100 : null,
      totalRemaining: round2(totalBudget - summary.expense),
      items
    };
  }

  function getSeries(endMonth, count) {
    const n = Math.max(1, Number(count) || 6);
    const map = new Map();
    for (const t of state.transactions) {
      const key = t.date.slice(0, 7);
      if (!map.has(key)) map.set(key, { income: 0, expense: 0 });
      const item = map.get(key);
      if (t.type === 'receita') item.income += t.amount;
      else item.expense += t.amount;
    }
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const key = addMonths(endMonth, -i);
      const item = map.get(key) || { income: 0, expense: 0 };
      out.push({
        key,
        income: round2(item.income),
        expense: round2(item.expense),
        balance: round2(item.income - item.expense)
      });
    }
    return out;
  }

  function getYearSummary(year) {
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const key = `${year}-${pad(m)}`;
      const s = getMonth(key);
      months.push({ key, income: s.income, expense: s.expense, balance: s.balance, count: s.count });
    }
    return {
      year,
      months,
      income: round2(months.reduce((a, b) => a + b.income, 0)),
      expense: round2(months.reduce((a, b) => a + b.expense, 0)),
      balance: round2(months.reduce((a, b) => a + b.balance, 0)),
      count: months.reduce((a, b) => a + b.count, 0)
    };
  }

  function getRecent(limit) {
    return sortTxs(state.transactions).slice(0, Math.max(1, Number(limit) || 6));
  }

  function getAllMonths() {
    const set = new Set(state.transactions.map((t) => t.date.slice(0, 7)));
    set.add(currentMonthKey());
    return Array.from(set).sort().reverse();
  }

  function getTotalBalance(includeSubscriptions) {
    let income = 0;
    let expense = 0;
    for (const t of state.transactions) {
      if (t.subscriptionId && includeSubscriptions !== true) continue;
      if (t.type === 'receita') income += t.amount;
      else expense += t.amount;
    }
    return round2(income - expense);
  }

  /* ---------- exportação ---------- */
  function csvCell(value) {
    const s = String(value == null ? '' : value);
    return `"${s.replace(/"/g, '""')}"`;
  }

  function transactionsToCSV(list) {
    const rows = [['Data', 'Descrição', 'Categoria', 'Tipo', 'Forma de pagamento', 'Parcelas', 'Valor', 'Observações']];
    const paymentLabels = { dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito', pix: 'PIX', transferencia: 'Transferência', outro: 'Outro' };
    const sorted = list.slice().sort((a, b) => a.date.localeCompare(b.date));
    for (const t of sorted) {
      const cat = categoryById(t.categoryId);
      rows.push([
        t.date.split('-').reverse().join('/'),
        t.description,
        cat ? cat.name : 'Outros',
        t.type === 'receita' ? 'Receita' : 'Despesa',
        paymentLabels[t.paymentMethod] || 'Outro',
        t.installment ? `${t.installment.current}/${t.installment.total}` : '',
        (t.type === 'receita' ? '' : '-') + t.amount.toFixed(2).replace('.', ','),
        t.notes || ''
      ]);
    }
    return '\uFEFF' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
  }

  function exportCSV(monthKey) {
    const list = monthKey ? state.transactions.filter((t) => t.date.slice(0, 7) === monthKey) : state.transactions;
    return transactionsToCSV(list);
  }

  function exportJSON() { return JSON.stringify(state, null, 2); }

  /* ---------- dados de exemplo ---------- */
  function loadDemo() {
    const current = smartMonthKey();
    const findCat = (type, name) => state.categories.find((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase()) || state.categories.find((c) => c.type === type);
    const txs = [];
    const add = (monthKey, day, type, catName, desc, amount, paymentMethod = 'outro') => {
      const cat = findCat(type, catName);
      if (!cat) return;
      const date = `${monthKey}-${pad(day)}`;
      txs.push({
        id: uid('tx'), type, amount: round2(amount), categoryId: cat.id,
        description: desc, date, notes: '',
        paymentMethod,
        installment: null,
        subscriptionId: null,
        createdAt: nowISO(), updatedAt: nowISO()
      });
    };
    for (let offset = 3; offset >= 0; offset--) {
      const m = addMonths(current, -offset);
      const f = 1 + ((3 - offset) % 3) * 0.04;
      add(m, 5, 'receita', 'Salário', 'Salário mensal', 5200, 'transferencia');
      if (offset % 2 === 0) add(m, 18, 'receita', 'Freelance', 'Projeto freelance', 650 + offset * 60, 'pix');
      add(m, 10, 'despesa', 'Moradia', 'Aluguel', 1500, 'transferencia');
      add(m, 8, 'despesa', 'Alimentação', 'Supermercado', 410 * f, 'debito');
      add(m, 14, 'despesa', 'Alimentação', 'Padaria e café', 38, 'pix');
      add(m, 21, 'despesa', 'Alimentação', 'Restaurante', 95, 'credito');
      add(m, 12, 'despesa', 'Transporte', 'Combustível', 220, 'debito');
      add(m, 16, 'despesa', 'Contas e serviços', 'Energia e internet', 185, 'pix');
      add(m, 19, 'despesa', 'Lazer', 'Streaming e cinema', 120, 'credito');
      if (offset !== 2) add(m, 23, 'despesa', 'Saúde', 'Farmácia', 85, 'dinheiro');
      add(m, 25, 'despesa', 'Compras', 'Itens para casa', 130, 'credito');
      if (offset === 0) add(m, 27, 'receita', 'Investimentos', 'Rendimento da poupança', 72, 'transferencia');
    }
    // Compra parcelada no cartão (3x)
    const comprasCat = findCat('despesa', 'Compras');
    if (comprasCat) {
      for (let i = 0; i < 3; i++) {
        txs.push({
          id: uid('tx'), type: 'despesa', amount: 349.9, categoryId: comprasCat.id,
          description: `Notebook (${i + 1}/3)`, date: `${addMonths(current, i)}-15`, notes: '',
          paymentMethod: 'credito',
          installment: { current: i + 1, total: 3 },
          subscriptionId: null,
          createdAt: nowISO(), updatedAt: nowISO()
        });
      }
    }
    const budgetMap = {};
    const setB = (name, value) => {
      const cat = state.categories.find((c) => c.type === 'despesa' && c.name.toLowerCase() === name.toLowerCase());
      if (cat) budgetMap[cat.id] = value;
    };
    setB('Moradia', 1600);
    setB('Alimentação', 800);
    setB('Transporte', 300);
    setB('Saúde', 250);
    setB('Educação', 200);
    setB('Lazer', 300);
    setB('Compras', 250);
    setB('Contas e serviços', 250);
    setB('Outros', 200);
    state.transactions = txs;
    state.budgets = budgetMap;
    state.subscriptions = [];
    const lazerCat = findCat('despesa', 'Lazer');
    if (lazerCat) {
      state.subscriptions.push({
        id: uid('sub'),
        name: 'Netflix',
        type: 'despesa',
        amount: 39.9,
        categoryId: lazerCat.id,
        paymentMethod: 'credito',
        startDate: `${current}-01`,
        endDate: null,
        dayOfMonth: 20,
        skippedMonths: [],
        active: true,
        createdAt: nowISO(),
        updatedAt: nowISO()
      });
    }
    state.settings.monthlyBudget = 4300;
    save('local', true);
    generateAllSubscriptions();
    return { count: state.transactions.length };
  }

  global.FinancasStore = {
    VERSION,
    STORAGE_KEY,
    get,
    subscribe,
    replaceState,
    importState,
    clearAll,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    getTransaction,
    addSubscription,
    updateSubscription,
    deleteSubscription,
    getSubscription,
    getSubscriptions,
    ensureSubscriptionTransactions,
    generateAllSubscriptions,
    addCategory,
    updateCategory,
    deleteCategory,
    categoryById,
    categoryUsage,
    setBudgets,
    updateSettings,
    getMonth,
    getBudgetStatus,
    getSeries,
    getYearSummary,
    getRecent,
    getAllMonths,
    getTotalBalance,
    transactionsToCSV,
    exportCSV,
    exportJSON,
    loadDemo,
    normalizeState,
    defaultState,
    todayISO,
    currentMonthKey,
    smartMonthKey,
    addMonths,
    round2,
    uid
  };
})(window);
