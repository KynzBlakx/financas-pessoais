/* ============================================================
   Finanças Pessoais — i18n (JS único, síncrono, sem build)
   ============================================================ */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'financas.lang';
  const DEFAULT_LANG = 'pt-BR';
  const SUPPORTED = ['pt-BR', 'en-US', 'es-ES'];

  const translations = {
    /* ---------- Navegação / UI geral ---------- */
    'nav.dashboard':       { 'pt-BR': 'Visão geral', 'en-US': 'Overview', 'es-ES': 'Resumen' },
    'nav.transactions':    { 'pt-BR': 'Lançamentos', 'en-US': 'Transactions', 'es-ES': 'Movimientos' },
    'nav.budget':          { 'pt-BR': 'Orçamento', 'en-US': 'Budget', 'es-ES': 'Presupuesto' },
    'nav.subscriptions':   { 'pt-BR': 'Assinaturas', 'en-US': 'Subscriptions', 'es-ES': 'Suscripciones' },
    'nav.reports':         { 'pt-BR': 'Relatórios', 'en-US': 'Reports', 'es-ES': 'Informes' },
    'nav.settings':        { 'pt-BR': 'Configurações', 'en-US': 'Settings', 'es-ES': 'Ajustes' },

    /* ---------- Ações comuns ---------- */
    'action.new':          { 'pt-BR': 'Novo', 'en-US': 'New', 'es-ES': 'Nuevo' },
    'action.save':         { 'pt-BR': 'Salvar', 'en-US': 'Save', 'es-ES': 'Guardar' },
    'action.cancel':       { 'pt-BR': 'Cancelar', 'en-US': 'Cancel', 'es-ES': 'Cancelar' },
    'action.edit':         { 'pt-BR': 'Editar', 'en-US': 'Edit', 'es-ES': 'Editar' },
    'action.delete':       { 'pt-BR': 'Excluir', 'en-US': 'Delete', 'es-ES': 'Eliminar' },
    'action.export':       { 'pt-BR': 'Exportar', 'en-US': 'Export', 'es-ES': 'Exportar' },
    'action.import':       { 'pt-BR': 'Importar', 'en-US': 'Import', 'es-ES': 'Importar' },
    'action.print':        { 'pt-BR': 'Imprimir', 'en-US': 'Print', 'es-ES': 'Imprimir' },
    'action.search':       { 'pt-BR': 'Buscar', 'en-US': 'Search', 'es-ES': 'Buscar' },
    'action.filter':       { 'pt-BR': 'Filtrar', 'en-US': 'Filter', 'es-ES': 'Filtrar' },
    'action.duplicate':    { 'pt-BR': 'Duplicar', 'en-US': 'Duplicate', 'es-ES': 'Duplicar' },
    'action.sync':         { 'pt-BR': 'Sincronizar com a nuvem', 'en-US': 'Sync with cloud', 'es-ES': 'Sincronizar con la nube' },
    'action.new_launch':   { 'pt-BR': 'Novo lançamento', 'en-US': 'New transaction', 'es-ES': 'Nuevo movimiento' },
    'action.login_google': { 'pt-BR': 'Entrar com Google', 'en-US': 'Sign in with Google', 'es-ES': 'Entrar con Google' },
    'action.logout':       { 'pt-BR': 'Sair', 'en-US': 'Sign out', 'es-ES': 'Salir' },

    /* ---------- Tipos ---------- */
    'type.income':         { 'pt-BR': 'Receita', 'en-US': 'Income', 'es-ES': 'Ingreso' },
    'type.expense':        { 'pt-BR': 'Despesa', 'en-US': 'Expense', 'es-ES': 'Gasto' },
    'type.all':            { 'pt-BR': 'Todos', 'en-US': 'All', 'es-ES': 'Todos' },

    /* ---------- Formas de pagamento ---------- */
    'payment.credito':     { 'pt-BR': 'Crédito', 'en-US': 'Credit', 'es-ES': 'Crédito' },
    'payment.debito':      { 'pt-BR': 'Débito', 'en-US': 'Debit', 'es-ES': 'Débito' },
    'payment.pix':         { 'pt-BR': 'PIX', 'en-US': 'PIX', 'es-ES': 'PIX' },
    'payment.dinheiro':    { 'pt-BR': 'Dinheiro', 'en-US': 'Cash', 'es-ES': 'Efectivo' },
    'payment.transferencia': { 'pt-BR': 'Transferência', 'en-US': 'Transfer', 'es-ES': 'Transferencia' },
    'payment.outro':       { 'pt-BR': 'Outro', 'en-US': 'Other', 'es-ES': 'Otro' },

    /* ---------- Formulários ---------- */
    'field.description':   { 'pt-BR': 'Descrição', 'en-US': 'Description', 'es-ES': 'Descripción' },
    'field.amount':        { 'pt-BR': 'Valor', 'en-US': 'Amount', 'es-ES': 'Importe' },
    'field.date':          { 'pt-BR': 'Data', 'en-US': 'Date', 'es-ES': 'Fecha' },
    'field.category':      { 'pt-BR': 'Categoria', 'en-US': 'Category', 'es-ES': 'Categoría' },
    'field.notes':         { 'pt-BR': 'Observações', 'en-US': 'Notes', 'es-ES': 'Notas' },
    'field.payment':       { 'pt-BR': 'Forma de pagamento', 'en-US': 'Payment method', 'es-ES': 'Forma de pago' },
    'field.installments':  { 'pt-BR': 'Parcelas', 'en-US': 'Installments', 'es-ES': 'Cuotas' },
    'field.day':           { 'pt-BR': 'Dia do mês', 'en-US': 'Day of month', 'es-ES': 'Día del mes' },
    'field.start':         { 'pt-BR': 'Início', 'en-US': 'Start', 'es-ES': 'Inicio' },
    'field.end':           { 'pt-BR': 'Fim', 'en-US': 'End', 'es-ES': 'Fin' },
    'field.name':          { 'pt-BR': 'Nome', 'en-US': 'Name', 'es-ES': 'Nombre' },
    'field.active':        { 'pt-BR': 'Ativo', 'en-US': 'Active', 'es-ES': 'Activo' },

    /* ---------- Status ---------- */
    'status.active':       { 'pt-BR': 'Ativa', 'en-US': 'Active', 'es-ES': 'Activa' },
    'status.paused':       { 'pt-BR': 'Pausada', 'en-US': 'Paused', 'es-ES': 'Pausada' },
    'status.ended':        { 'pt-BR': 'Encerrada', 'en-US': 'Ended', 'es-ES': 'Finalizada' },
    'status.scheduled':    { 'pt-BR': 'Agendada', 'en-US': 'Scheduled', 'es-ES': 'Programada' },
    'status.disconnected': { 'pt-BR': 'Não conectado', 'en-US': 'Not connected', 'es-ES': 'No conectado' },

    /* ---------- Dashboard / Resumo ---------- */
    'dash.monthly_balance': { 'pt-BR': 'Saldo do mês', 'en-US': 'Monthly balance', 'es-ES': 'Saldo del mes' },
    'dash.income':         { 'pt-BR': 'Receitas', 'en-US': 'Income', 'es-ES': 'Ingresos' },
    'dash.expense':        { 'pt-BR': 'Despesas', 'en-US': 'Expenses', 'es-ES': 'Gastos' },
    'dash.total_balance':  { 'pt-BR': 'Saldo acumulado', 'en-US': 'Total balance', 'es-ES': 'Saldo acumulado' },
    'dash.savings_rate':   { 'pt-BR': 'Taxa de poupança', 'en-US': 'Savings rate', 'es-ES': 'Tasa de ahorro' },
    'dash.credit_total':   { 'pt-BR': 'Cartão de crédito', 'en-US': 'Credit card', 'es-ES': 'Tarjeta de crédito' },
    'dash.installments':   { 'pt-BR': 'Parcelas no mês', 'en-US': 'Installments this month', 'es-ES': 'Cuotas del mes' },
    'dash.subscriptions':  { 'pt-BR': 'Assinaturas ativas', 'en-US': 'Active subscriptions', 'es-ES': 'Suscripciones activas' },
    'dash.monthly_sub':    { 'pt-BR': 'Resumo do mês', 'en-US': 'Monthly summary', 'es-ES': 'Resumen del mes' },

    /* ---------- Relatórios ---------- */
    'report.monthly':      { 'pt-BR': 'Relatório do mês', 'en-US': 'Monthly report', 'es-ES': 'Informe del mes' },
    'report.yearly':       { 'pt-BR': 'Resumo anual', 'en-US': 'Yearly summary', 'es-ES': 'Resumen anual' },
    'report.by_category':  { 'pt-BR': 'Por categoria', 'en-US': 'By category', 'es-ES': 'Por categoría' },
    'report.evolution':    { 'pt-BR': 'Evolução', 'en-US': 'Evolution', 'es-ES': 'Evolución' },

    /* ---------- Configurações ---------- */
    'settings.title':      { 'pt-BR': 'Configurações', 'en-US': 'Settings', 'es-ES': 'Ajustes' },
    'settings.account':    { 'pt-BR': 'Conta (Firebase)', 'en-US': 'Account (Firebase)', 'es-ES': 'Cuenta (Firebase)' },
    'settings.appearance': { 'pt-BR': 'Aparência', 'en-US': 'Appearance', 'es-ES': 'Apariencia' },
    'settings.theme':      { 'pt-BR': 'Tema', 'en-US': 'Theme', 'es-ES': 'Tema' },
    'settings.language':   { 'pt-BR': 'Idioma', 'en-US': 'Language', 'es-ES': 'Idioma' },
    'settings.glass':      { 'pt-BR': 'Modo Glass', 'en-US': 'Glass mode', 'es-ES': 'Modo Glass' },
    'settings.glass_intensity': { 'pt-BR': 'Intensidade do vidro', 'en-US': 'Glass intensity', 'es-ES': 'Intensidad del vidrio' },
    'settings.backup':     { 'pt-BR': 'Backup e restauração', 'en-US': 'Backup & restore', 'es-ES': 'Copia de seguridad' },
    'settings.export_json': { 'pt-BR': 'Exportar JSON', 'en-US': 'Export JSON', 'es-ES': 'Exportar JSON' },
    'settings.import_json': { 'pt-BR': 'Importar JSON', 'en-US': 'Import JSON', 'es-ES': 'Importar JSON' },
    'settings.clear_data': { 'pt-BR': 'Apagar todos os dados', 'en-US': 'Clear all data', 'es-ES': 'Borrar todos los datos' },
    'settings.demo_data':  { 'pt-BR': 'Carregar dados de exemplo', 'en-US': 'Load demo data', 'es-ES': 'Cargar datos de ejemplo' },
    'settings.about':      { 'pt-BR': 'Sobre', 'en-US': 'About', 'es-ES': 'Acerca de' },
    'settings.version':    { 'pt-BR': 'Versão', 'en-US': 'Version', 'es-ES': 'Versión' },

    /* ---------- Categorias ---------- */
    'cat.new':             { 'pt-BR': 'Nova categoria', 'en-US': 'New category', 'es-ES': 'Nueva categoría' },
    'cat.edit':            { 'pt-BR': 'Editar categoria', 'en-US': 'Edit category', 'es-ES': 'Editar categoría' },
    'cat.name':            { 'pt-BR': 'Nome', 'en-US': 'Name', 'es-ES': 'Nombre' },
    'cat.icon':            { 'pt-BR': 'Emoji', 'en-US': 'Emoji', 'es-ES': 'Emoji' },
    'cat.color':           { 'pt-BR': 'Cor', 'en-US': 'Color', 'es-ES': 'Color' },
    'cat.type_income':     { 'pt-BR': 'Receita', 'en-US': 'Income', 'es-ES': 'Ingreso' },
    'cat.type_expense':    { 'pt-BR': 'Despesa', 'en-US': 'Expense', 'es-ES': 'Gasto' },

    /* ---------- Orçamento ---------- */
    'budget.title':        { 'pt-BR': 'Orçamento', 'en-US': 'Budget', 'es-ES': 'Presupuesto' },
    'budget.total':        { 'pt-BR': 'Orçamento total', 'en-US': 'Total budget', 'es-ES': 'Presupuesto total' },
    'budget.by_category':  { 'pt-BR': 'Por categoria', 'en-US': 'By category', 'es-ES': 'Por categoría' },
    'budget.used':         { 'pt-BR': 'Usado', 'en-US': 'Used', 'es-ES': 'Usado' },
    'budget.remaining':    { 'pt-BR': 'Restante', 'en-US': 'Remaining', 'es-ES': 'Restante' },

    /* ---------- Assinaturas ---------- */
    'sub.title':           { 'pt-BR': 'Assinaturas', 'en-US': 'Subscriptions', 'es-ES': 'Suscripciones' },
    'sub.new':             { 'pt-BR': 'Nova assinatura', 'en-US': 'New subscription', 'es-ES': 'Nueva suscripción' },
    'sub.monthly_value':   { 'pt-BR': 'Valor mensal', 'en-US': 'Monthly value', 'es-ES': 'Valor mensual' },
    'sub.recurring_expense': { 'pt-BR': 'Despesas recorrentes', 'en-US': 'Recurring expenses', 'es-ES': 'Gastos recurrentes' },
    'sub.recurring_income':  { 'pt-BR': 'Receitas recorrentes', 'en-US': 'Recurring income', 'es-ES': 'Ingresos recurrentes' },

    /* ---------- Mensagens / Toast ---------- */
    'msg.saved':           { 'pt-BR': 'Salvo com sucesso', 'en-US': 'Saved successfully', 'es-ES': 'Guardado correctamente' },
    'msg.deleted':         { 'pt-BR': 'Excluído', 'en-US': 'Deleted', 'es-ES': 'Eliminado' },
    'msg.created':         { 'pt-BR': 'Criado', 'en-US': 'Created', 'es-ES': 'Creado' },
    'msg.updated':         { 'pt-BR': 'Atualizado', 'en-US': 'Updated', 'es-ES': 'Actualizado' },
    'msg.error':           { 'pt-BR': 'Erro', 'en-US': 'Error', 'es-ES': 'Error' },
    'msg.confirm_delete':  { 'pt-BR': 'Tem certeza? Essa ação não pode ser desfeita.', 'en-US': 'Are you sure? This cannot be undone.', 'es-ES': '¿Seguro? Esta acción no se puede deshacer.' },
    'msg.no_data':         { 'pt-BR': 'Nenhum dado', 'en-US': 'No data', 'es-ES': 'Sin datos' },
    'msg.loading':         { 'pt-BR': 'Carregando...', 'en-US': 'Loading...', 'es-ES': 'Cargando...' },
    'msg.confirm_clear':   { 'pt-BR': 'Apagar TUDO? Isso remove lançamentos, orçamentos e categorias personalizadas.', 'en-US': 'Delete EVERYTHING? This removes transactions, budgets and custom categories.', 'es-ES': '¿Borrar TODO? Esto elimina movimientos, presupuestos y categorías personalizadas.' },
    'msg.type_confirm':    { 'pt-BR': 'Para confirmar, digite APAGAR', 'en-US': 'To confirm, type DELETE', 'es-ES': 'Para confirmar, escriba BORRAR' },
    'msg.sidebar_note':    { 'pt-BR': 'Seus dados ficam neste navegador e na nuvem (Firebase).', 'en-US': 'Your data stays in this browser and in the cloud (Firebase).', 'es-ES': 'Sus datos permanecen en este navegador y en la nube (Firebase).' },
    'msg.account_settings':  { 'pt-BR': 'Abrir configurações da conta', 'en-US': 'Open account settings', 'es-ES': 'Abrir configuración de la cuenta' },
    'app.name':          { 'pt-BR': 'Finanças Pessoais', 'en-US': 'Personal Finance', 'es-ES': 'Finanzas Personales' },
    'drive.syncing':     { 'pt-BR': 'Sincronizando…', 'en-US': 'Syncing…', 'es-ES': 'Sincronizando…' },
    'drive.connecting':  { 'pt-BR': 'Conectando…', 'en-US': 'Connecting…', 'es-ES': 'Conectando…' },
    'drive.error':       { 'pt-BR': 'Erro no Drive', 'en-US': 'Drive error', 'es-ES': 'Error en Drive' },
    'drive.connected':   { 'pt-BR': 'Conectado', 'en-US': 'Connected', 'es-ES': 'Conectado' },
    'drive.disconnected': { 'pt-BR': 'Não conectado', 'en-US': 'Not connected', 'es-ES': 'No conectado' },
    'drive.syncing':     { 'pt-BR': 'Sincronizando', 'en-US': 'Syncing', 'es-ES': 'Sincronizando' },
    'drive.connecting':  { 'pt-BR': 'Conectando', 'en-US': 'Connecting', 'es-ES': 'Conectando' },
    'drive.sync_failed': { 'pt-BR': 'falha ao sincronizar', 'en-US': 'sync failed', 'es-ES': 'fallo al sincronizar' },
    'status.disconnected': { 'pt-BR': 'Não conectado', 'en-US': 'Not connected', 'es-ES': 'No conectado' },
    'msg.never':           { 'pt-BR': 'nunca', 'en-US': 'never', 'es-ES': 'nunca' },
    'msg.now':             { 'pt-BR': 'agora', 'en-US': 'now', 'es-ES': 'ahora' },
    'msg.just_now':        { 'pt-BR': 'agora mesmo', 'en-US': 'just now', 'es-ES': 'ahora mismo' },
    'msg.min_ago':         { 'pt-BR': 'há {0} min', 'en-US': '{0} min ago', 'es-ES': 'hace {0} min' },
    'msg.hours_ago':       { 'pt-BR': 'há {0} h', 'en-US': '{0} h ago', 'es-ES': 'hace {0} h' },
    'msg.yesterday':       { 'pt-BR': 'ontem', 'en-US': 'yesterday', 'es-ES': 'ayer' },
    'msg.days_ago':        { 'pt-BR': 'há {0} dias', 'en-US': '{0} days ago', 'es-ES': 'hace {0} días' },
    'action.sync':         { 'pt-BR': 'Sincronizar com a nuvem', 'en-US': 'Sync with cloud', 'es-ES': 'Sincronizar con la nube' },
    'action.new_launch':   { 'pt-BR': 'Novo lançamento', 'en-US': 'New transaction', 'es-ES': 'Nuevo movimiento' },
    'msg.appearance_sub':  { 'pt-BR': 'Escolha como o app deve ser exibido.', 'en-US': 'Choose how the app should look.', 'es-ES': 'Elige cómo se ve la app.' },
    'msg.language_sub':    { 'pt-BR': 'Idioma da interface', 'en-US': 'Interface language', 'es-ES': 'Idioma de la interfaz' },
    'msg.glass_sub':       { 'pt-BR': 'Efeito de vidro translúcido nas superfícies', 'en-US': 'Translucent glass effect on surfaces', 'es-ES': 'Efecto de vidrio translúcido en superficies' },
    'msg.glass_intensity_sub': { 'pt-BR': 'Controla a opacidade e o desfoque das superfícies', 'en-US': 'Controls surface opacity and blur', 'es-ES': 'Controla la opacidad y el desenfoque de las superficies' },
    'theme.light':         { 'pt-BR': 'Claro', 'en-US': 'Light', 'es-ES': 'Claro' },
    'theme.dark':          { 'pt-BR': 'Escuro', 'en-US': 'Dark', 'es-ES': 'Oscuro' },
    'theme.auto':          { 'pt-BR': 'Sistema', 'en-US': 'System', 'es-ES': 'Sistema' },
    'glass.solid':         { 'pt-BR': 'Sólido', 'en-US': 'Solid', 'es-ES': 'Sólido' },
    'glass.light':         { 'pt-BR': 'Leve', 'en-US': 'Light', 'es-ES': 'Ligero' },
    'glass.medium':        { 'pt-BR': 'Médio', 'en-US': 'Medium', 'es-ES': 'Medio' },
    'glass.strong':        { 'pt-BR': 'Forte', 'en-US': 'Strong', 'es-ES': 'Fuerte' },
    'dash.monthly_sub':    { 'pt-BR': 'Resumo do mês', 'en-US': 'Monthly summary', 'es-ES': 'Resumen del mes' },
    'msg.transactions_sub': { 'pt-BR': 'Todos os lançamentos', 'en-US': 'All transactions', 'es-ES': 'Todos los movimientos' },
    'msg.sub_help':        { 'pt-BR': 'Adicione contas recorrentes como Netflix, Spotify, aluguel, etc. Elas serão lançadas automaticamente todo mês.', 'en-US': 'Add recurring bills like Netflix, Spotify, rent, etc. They are posted automatically every month.', 'es-ES': 'Añade facturas recurrentes como Netflix, Spotify, alquiler, etc. Se registran automáticamente cada mes.' },
    'msg.expenses_appear': { 'pt-BR': 'Quando você registrar despesas, a distribuição por categoria aparece aqui.', 'en-US': 'When you log expenses, the category breakdown appears here.', 'es-ES': 'Cuando registres gastos, la distribución por categoría aparece aquí.' },
    'msg.no_expenses':     { 'pt-BR': 'Sem despesas neste mês', 'en-US': 'No expenses this month', 'es-ES': 'Sin gastos este mes' },
    'msg.history_appears': { 'pt-BR': 'Os últimos meses aparecerão aqui conforme você lançar receitas e despesas.', 'en-US': 'Recent months will appear here as you log income and expenses.', 'es-ES': 'Los últimos meses aparecerán aquí conforme registres ingresos y gastos.' },
    'msg.no_history':      { 'pt-BR': 'Ainda sem histórico', 'en-US': 'No history yet', 'es-ES': 'Sin historial aún' },
    'msg.no_demo':         { 'pt-BR': 'Nenhum dado de exemplo', 'en-US': 'No demo data', 'es-ES': 'Sin datos de ejemplo' },
    'msg.adjust_filters':  { 'pt-BR': 'Tente ajustar a busca ou os filtros.', 'en-US': 'Try adjusting the search or filters.', 'es-ES': 'Intenta ajustar la búsqueda o los filtros.' },
    'msg.add_first':       { 'pt-BR': 'Adicione sua primeira receita ou despesa para começar.', 'en-US': 'Add your first income or expense to get started.', 'es-ES': 'Añade tu primer ingreso o gasto para empezar.' },
    'msg.set_budget':      { 'pt-BR': 'Defina limites por categoria e acompanhe quanto ainda pode gastar.', 'en-US': 'Set limits by category and track how much you can still spend.', 'es-ES': 'Define límites por categoría y controla cuánto aún puedes gastar.' },
    'msg.no_budget':       { 'pt-BR': 'Nenhum orçamento definido', 'en-US': 'No budget set', 'es-ES': 'Sin presupuesto definido' },
    'msg.no_subscriptions': { 'pt-BR': 'Nenhuma assinatura', 'en-US': 'No subscriptions', 'es-ES': 'Sin suscripciones' },
    'msg.no_categories':   { 'pt-BR': 'Nenhuma categoria', 'en-US': 'No categories', 'es-ES': 'Sin categorías' },
    'msg.no_results':      { 'pt-BR': 'Nenhum resultado', 'en-US': 'No results', 'es-ES': 'Sin resultados' },
    'msg.add_category_first': { 'pt-BR': 'Cadastre uma categoria antes de lançar.', 'en-US': 'Add a category before creating a transaction.', 'es-ES': 'Añade una categoría antes de crear un movimiento.' },
    'msg.valid_amount':    { 'pt-BR': 'Informe um valor válido.', 'en-US': 'Enter a valid amount.', 'es-ES': 'Ingresa un importe válido.' },
    'msg.amount_positive': { 'pt-BR': 'Informe um valor maior que zero.', 'en-US': 'Enter an amount greater than zero.', 'es-ES': 'Ingresa un importe mayor que cero.' },
    'msg.sub_name_required': { 'pt-BR': 'Informe o nome da assinatura.', 'en-US': 'Enter the subscription name.', 'es-ES': 'Ingresa el nombre de la suscripción.' },
    'msg.sub_not_found':   { 'pt-BR': 'Assinatura não encontrada.', 'en-US': 'Subscription not found.', 'es-ES': 'Suscripción no encontrada.' },
    'msg.end_before_start': { 'pt-BR': 'A data final não pode ser anterior à inicial.', 'en-US': 'End date cannot be before start date.', 'es-ES': 'La fecha final no puede ser anterior a la inicial.' },
    'msg.tx_not_found':    { 'pt-BR': 'Lançamento não encontrado.', 'en-US': 'Transaction not found.', 'es-ES': 'Movimiento no encontrado.' },
    'msg.confirm_delete_sub': { 'pt-BR': 'Excluir "{0}" ({1}/mês)? Os lançamentos deste mês em diante serão removidos; os meses anteriores permanecem.', 'en-US': 'Delete "{0}" ({1}/mo)? Future posts will be removed; past months remain.', 'es-ES': 'Eliminar "{0}" ({1}/mes)? Los lanzamientos de este mes en adelante se eliminarán; los meses anteriores permanecen.' },
    'msg.confirm_delete_tx': { 'pt-BR': 'Excluir "{0}" ({1})? Essa ação não pode ser desfeita.', 'en-US': 'Delete "{0}" ({1})? This cannot be undone.', 'es-ES': 'Eliminar "{0}" ({1})? Esta acción no se puede deshacer.' },
    'msg.confirm_delete_cat': { 'pt-BR': 'Excluir a categoria "{0}"?', 'en-US': 'Delete category "{0}"?', 'es-ES': '¿Eliminar la categoría "{0}"?' },
    'msg.delete_cat_moves': { 'pt-BR': 'A categoria "{0}" será excluída e {1} lançamento(s) serão movidos para "{2}".', 'en-US': 'Category "{0}" will be deleted and {1} transaction(s) moved to "{2}".', 'es-ES': 'La categoría "{0}" se eliminará y {1} movimiento(s) se moverán a "{2}".' },
    'msg.keep_category':   { 'pt-BR': 'É preciso manter ao menos uma categoria deste tipo.', 'en-US': 'At least one category of this type must be kept.', 'es-ES': 'Debe mantenerse al menos una categoría de este tipo.' },
    'msg.cat_deleted_moved': { 'pt-BR': 'Categoria excluída e {0} lançamento(s) movidos.', 'en-US': 'Category deleted and {0} transaction(s) moved.', 'es-ES': 'Categoría eliminada y {0} movimiento(s) movidos.' },
    'msg.cat_deleted':     { 'pt-BR': 'Categoria excluída.', 'en-US': 'Category deleted.', 'es-ES': 'Categoría eliminada.' },
    'msg.clear_all_warning': { 'pt-BR': 'Todos os lançamentos, orçamentos e categorias personalizadas serão removidos deste navegador.', 'en-US': 'All transactions, budgets and custom categories will be removed from this browser.', 'es-ES': 'Todos los movimientos, presupuestos y categorías personalizadas se eliminarán de este navegador.' },
    'msg.type_confirm':    { 'pt-BR': 'Para confirmar, digite APAGAR', 'en-US': 'To confirm, type DELETE', 'es-ES': 'Para confirmar, escriba BORRAR' },
    'msg.backup_created':  { 'pt-BR': 'Cópia de segurança criada na nuvem.', 'en-US': 'Backup created in the cloud.', 'es-ES': 'Copia de seguridad creada en la nube.' },
    'msg.backup_failed':   { 'pt-BR': 'Não foi possível criar a cópia de segurança na nuvem.', 'en-US': 'Could not create backup in the cloud.', 'es-ES': 'No se pudo crear la copia de seguridad en la nube.' },
    'msg.delete_error':    { 'pt-BR': 'Erro ao apagar: ', 'en-US': 'Delete error: ', 'es-ES': 'Error al borrar: ' },
    'msg.syncing':         { 'pt-BR': 'Sincronizando...', 'en-US': 'Syncing...', 'es-ES': 'Sincronizando...' },
    'msg.synced':          { 'pt-BR': 'Sincronizado.', 'en-US': 'Synced.', 'es-ES': 'Sincronizado.' },
    'msg.sync_error':      { 'pt-BR': 'Erro na sincronização: ', 'en-US': 'Sync error: ', 'es-ES': 'Error de sincronización: ' },
    'msg.login_first':     { 'pt-BR': 'Entre com sua conta Google primeiro.', 'en-US': 'Sign in with Google first.', 'es-ES': 'Inicia sesión con Google primero.' },
    'msg.data_synced':     { 'pt-BR': 'Dados sincronizados.', 'en-US': 'Data synced.', 'es-ES': 'Datos sincronizados.' },
    'msg.import_error':    { 'pt-BR': 'Não foi possível importar: ', 'en-US': 'Could not import: ', 'es-ES': 'No se pudo importar: ' },
    'msg.invalid_file':    { 'pt-BR': 'Arquivo inválido.', 'en-US': 'Invalid file.', 'es-ES': 'Archivo inválido.' },
    'msg.json_invalid':    { 'pt-BR': 'JSON inválido.', 'en-US': 'Invalid JSON.', 'es-ES': 'JSON inválido.' },
    'msg.imported':        { 'pt-BR': 'Dados importados ({0} lançamentos, {1} categorias).', 'en-US': 'Data imported ({0} transactions, {1} categories).', 'es-ES': 'Datos importados ({0} movimientos, {1} categorías).' },
    'msg.restore_error':   { 'pt-BR': 'Erro ao restaurar backup: ', 'en-US': 'Backup restore error: ', 'es-ES': 'Error al restaurar copia: ' },
    'msg.backup_restored': { 'pt-BR': 'Backup restaurado.', 'en-US': 'Backup restored.', 'es-ES': 'Copia de seguridad restaurada.' },
    'msg.demo_loaded':     { 'pt-BR': 'Dados de exemplo carregados ({0} lançamentos).', 'en-US': 'Demo data loaded ({0} transactions).', 'es-ES': 'Datos de ejemplo cargados ({0} movimientos).' },
    'msg.csv_exported':    { 'pt-BR': 'CSV exportado.', 'en-US': 'CSV exported.', 'es-ES': 'CSV exportado.' },
    'msg.csv_month_exported': { 'pt-BR': 'CSV do mês exportado.', 'en-US': 'Monthly CSV exported.', 'es-ES': 'CSV del mes exportado.' },
    'msg.no_export_data':  { 'pt-BR': 'Não há lançamentos para exportar com esses filtros.', 'en-US': 'No transactions to export with these filters.', 'es-ES': 'Sin movimientos para exportar con estos filtros.' },
    'msg.no_export_month': { 'pt-BR': 'Não há lançamentos para exportar neste mês.', 'en-US': 'No transactions to export this month.', 'es-ES': 'Sin movimientos para exportar este mes.' },
    'msg.save_failed':     { 'pt-BR': 'Não foi possível salvar no navegador.', 'en-US': 'Could not save in browser.', 'es-ES': 'No se pudo guardar en el navegador.' },
    'msg.config_saved':    { 'pt-BR': 'Configuração salva. Clique em "Entrar com Google".', 'en-US': 'Config saved. Click "Sign in with Google".', 'es-ES': 'Configuración guardada. Haz clic en "Entrar con Google".' },
    'placeholder.sub_name': { 'pt-BR': 'Ex.: Netflix, Spotify, Aluguel...', 'en-US': 'Ex.: Netflix, Spotify, Rent...', 'es-ES': 'Ej.: Netflix, Spotify, Alquiler...' },
    'placeholder.notes':   { 'pt-BR': 'Alguma anotação...', 'en-US': 'Some note...', 'es-ES': 'Alguna nota...' },
    'placeholder.search':  { 'pt-BR': 'Buscar descrição ou observação...', 'en-US': 'Search description or note...', 'es-ES': 'Buscar descripción o nota...' },
    'placeholder.cat_name': { 'pt-BR': 'Ex.: Pets', 'en-US': 'Ex.: Pets', 'es-ES': 'Ej.: Mascotas' },
    'empty.no_transactions': { 'pt-BR': 'Nenhum lançamento', 'en-US': 'No transactions', 'es-ES': 'Sin movimientos' },
    'empty.no_budget':     { 'pt-BR': 'Nenhum orçamento', 'en-US': 'No budget', 'es-ES': 'Sin presupuesto' },
    'empty.no_subscriptions': { 'pt-BR': 'Nenhuma assinatura', 'en-US': 'No subscriptions', 'es-ES': 'Sin suscripciones' },
    'empty.no_categories': { 'pt-BR': 'Nenhuma categoria', 'en-US': 'No categories', 'es-ES': 'Sin categorías' },
    'empty.no_results':    { 'pt-BR': 'Nenhum resultado', 'en-US': 'No results', 'es-ES': 'Sin resultados' },

    /* ---------- Meses (para formatação) ---------- */
    'months': {
      'pt-BR': ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],
      'en-US': ['January','February','March','April','May','June','July','August','September','October','November','December'],
      'es-ES': ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
    },
    'months.short': {
      'pt-BR': ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],
      'en-US': ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
      'es-ES': ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic']
    }
  };

  let currentLang = DEFAULT_LANG;

  function detectLanguage() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED.includes(saved)) return saved;
    const nav = navigator.language || navigator.userLanguage || DEFAULT_LANG;
    // Prefer pt-BR for Portuguese speakers, otherwise use detected language
    const base = nav.split('-')[0];
    if (base === 'pt') return 'pt-BR';
    const match = SUPPORTED.find(l => l === nav || l.startsWith(base + '-'));
    return match || DEFAULT_LANG;
  }

  function setLanguage(lang) {
    if (!SUPPORTED.includes(lang)) lang = DEFAULT_LANG;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  function getLanguage() { return currentLang; }

  function t(key, params) {
    const entry = translations[key];
    if (!entry) return key;
    let text = entry[currentLang] || entry[DEFAULT_LANG] || key;
    if (params && Array.isArray(params)) {
      params.forEach((p, i) => { text = text.replace(new RegExp(`\\{${i}\\}`, 'g'), p); });
    }
    return text;
  }

  function getMonths(short) {
    const key = short ? 'months.short' : 'months';
    return translations[key][currentLang] || translations[key][DEFAULT_LANG];
  }

  function formatDate(iso, short) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const months = getMonths(short);
    return short ? `${months[m-1]}/${String(y).slice(2)}` : `${d}/${String(m).padStart(2,'0')}/${y}`;
  }

  function formatMoney(value) {
    return new Intl.NumberFormat(currentLang, { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
  }

  function formatNumber(value, opts) {
    return new Intl.NumberFormat(currentLang, opts).format(Number(value) || 0);
  }

  setLanguage(detectLanguage());

  global.FinancasI18n = {
    t,
    getLanguage,
    setLanguage,
    getMonths,
    formatDate,
    formatMoney,
    formatNumber,
    SUPPORTED,
    DEFAULT_LANG
  };
})(window);