/* ============================================================
   Finanças Pessoais — Google Drive
   OAuth via Google Identity Services + Drive API v3.
   Escopo drive.file: o app só acessa arquivos que ele mesmo cria.
   ============================================================ */
(function (global) {
  'use strict';

  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const FILE_NAME = 'financas-pessoais.json';
  const API = 'https://www.googleapis.com/drive/v3';
  const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
  const LS_CLIENT = 'financas.drive.clientId';
  const LS_LASTSYNC = 'financas.drive.lastSyncState';
  const LS_LASTTIME = 'financas.drive.lastSyncTime';
  const LS_FILEID = 'financas.drive.fileId';
  const LS_WASCONNECTED = 'financas.drive.wasConnected';
  const LS_AUTOSYNC = 'financas.drive.autoSync';
  const LS_AUTOCONNECT = 'financas.drive.autoConnect';

  const Store = global.FinancasStore;

  let clientId = read(LS_CLIENT) || '';
  let accessToken = null;
  let tokenExpiresAt = 0;
  let connected = false;
  let fileId = read(LS_FILEID) || null;
  let timer = null;
  let syncPromise = null;
  let queued = false;
  let gisPromise = null;
  let notifyFn = function (msg, type) { if (type === 'error') console.warn(msg); };
  let status = { state: 'disconnected', message: 'Drive desconectado', lastSyncAt: getLastSyncTime(), error: null };

  function read(key) {
    try { return global.localStorage.getItem(key); } catch (_) { return null; }
  }
  function write(key, value) {
    try { global.localStorage.setItem(key, value); } catch (_) { /* ignorado */ }
  }
  function remove(key) {
    try { global.localStorage.removeItem(key); } catch (_) { /* ignorado */ }
  }
  function getLastSyncTime() { return read(LS_LASTTIME) || null; }
  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }
  function notify(msg, type, ms) {
    try { notifyFn(msg, type, ms); } catch (_) { /* ignorado */ }
  }

  const statusListeners = new Set();
  function notifyStatus() {
    for (const fn of statusListeners) {
      try { fn(getStatus()); } catch (err) { console.error(err); }
    }
  }
  function setStatus(state, message, error) {
    status = { state, message, lastSyncAt: getLastSyncTime(), error: error || null };
    notifyStatus();
  }
  function getStatus() { return Object.assign({}, status); }
  function subscribe(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  }

  function configure(options) {
    if (options && typeof options.notify === 'function') notifyFn = options.notify;
  }

  /* ---------- Google Identity Services ---------- */
  function loadGis() {
    if (global.google && global.google.accounts && global.google.accounts.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    gisPromise = new Promise((resolve, reject) => {
      let done = false;
      const finish = (ok, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (ok) resolve(); else reject(err);
      };
      const timer = setTimeout(() => finish(false, new Error('Tempo esgotado ao carregar o login do Google. Verifique sua conexão.')), 15000);
      let script = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', () => {
        if (global.google && global.google.accounts && global.google.accounts.oauth2) finish(true);
        else finish(false, new Error('O login do Google não ficou disponível.'));
      }, { once: true });
      script.addEventListener('error', () => {
        finish(false, new Error('Não foi possível carregar o login do Google. Verifique sua conexão.'));
      }, { once: true });
      setTimeout(() => {
        if (!done && global.google && global.google.accounts && global.google.accounts.oauth2) finish(true);
      }, 0);
    }).catch((err) => { gisPromise = null; throw err; });
    return gisPromise;
  }

  function requestToken(prompt, timeoutMs) {
    if (!clientId) return Promise.reject(new Error('Informe o Client ID do Google nas configurações.'));
    return loadGis().then(() => new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error('Tempo esgotado ao conectar ao Google. Tente novamente.'));
      }, timeoutMs || 120000);
      const finish = (ok, value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (ok) resolve(value); else reject(value);
      };
      try {
        const client = global.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: SCOPE,
          callback: (resp) => {
            if (!resp || resp.error) {
              finish(false, new Error((resp && (resp.error_description || resp.error)) || 'Autorização do Google recusada.'));
              return;
            }
            accessToken = resp.access_token;
            tokenExpiresAt = Date.now() + ((Number(resp.expires_in) || 3600) * 1000) - 60000;
            connected = true;
            finish(true, accessToken);
          },
          error_callback: (err) => {
            finish(false, new Error((err && (err.message || err.type)) || 'Não foi possível concluir o login do Google.'));
          }
        });
        client.requestAccessToken({ prompt: prompt || '' });
      } catch (err) {
        finish(false, err);
      }
    }));
  }

  function ensureToken() {
    if (accessToken && Date.now() < tokenExpiresAt) return Promise.resolve(accessToken);
    return requestToken('', 45000).catch(() => {
      connected = false;
      throw new Error('Sua sessão do Google expirou. Vá em Configurações e conecte novamente.');
    });
  }

  async function api(url, options, retried) {
    const token = await ensureToken();
    const opts = Object.assign({}, options || {});
    opts.headers = Object.assign({}, opts.headers || {}, { Authorization: `Bearer ${token}` });
    const res = await fetch(url, opts);
    if (res.status === 401 && !retried) {
      accessToken = null;
      tokenExpiresAt = 0;
      return api(url, options, true);
    }
    if (!res.ok) {
      let msg = `Erro ${res.status} na API do Google Drive.`;
      try {
        const data = await res.json();
        if (data && data.error && data.error.message) msg = data.error.message;
      } catch (_) { /* sem JSON */ }
      throw new Error(msg);
    }
    return res;
  }

  /* ---------- arquivos ---------- */
  async function findFile() {
    const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
    const fields = encodeURIComponent('files(id,name,modifiedTime,size)');
    const order = encodeURIComponent('modifiedTime desc');
    const res = await api(`${API}/files?spaces=drive&q=${q}&fields=${fields}&orderBy=${order}&pageSize=10`);
    const data = await res.json();
    return Array.isArray(data.files) && data.files.length ? data.files[0] : null;
  }

  async function downloadFile(id) {
    const res = await api(`${API}/files/${encodeURIComponent(id)}?alt=media`);
    const text = await res.text();
    let raw;
    try { raw = JSON.parse(text); } catch (_) {
      throw new Error('O arquivo no Google Drive não é um JSON válido.');
    }
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.transactions) || !Array.isArray(raw.categories)) {
      throw new Error('O arquivo no Google Drive não parece ser um backup do Finanças Pessoais.');
    }
    return raw;
  }

  async function createFile(state, name) {
    const boundary = `financas_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    const metadata = JSON.stringify({ name: name || FILE_NAME, mimeType: 'application/json' });
    const content = JSON.stringify(state);
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      content,
      `--${boundary}--`,
      ''
    ].join('\r\n');
    const res = await api(`${UPLOAD}/files?uploadType=multipart&fields=id,name,modifiedTime`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    });
    const data = await res.json();
    if (!data.id) throw new Error('O Google Drive não retornou o ID do arquivo criado.');
    return data;
  }

  async function updateFile(id, state) {
    const res = await api(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=id,modifiedTime`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(state)
    });
    return res.json();
  }

  async function uploadState(state) {
    let target = fileId;
    if (!target) {
      const found = await findFile();
      target = found ? found.id : null;
    }
    if (target) {
      try {
        const data = await updateFile(target, state);
        fileId = target;
        write(LS_FILEID, fileId);
        return data;
      } catch (err) {
        if (!/404|not found/i.test(err.message)) throw err;
        fileId = null;
        remove(LS_FILEID);
      }
    }
    const data = await createFile(state);
    fileId = data.id;
    write(LS_FILEID, fileId);
    return data;
  }

  function markSynced(stateUpdatedAt) {
    if (stateUpdatedAt) write(LS_LASTSYNC, stateUpdatedAt);
    write(LS_LASTTIME, new Date().toISOString());
    setStatus('connected', 'Sincronizado');
  }

  /* ---------- operações públicas ---------- */
  async function connect() {
    if (!clientId) throw new Error('Informe o Client ID do Google nas configurações.');
    setStatus('connecting', 'Conectando ao Google…');
    try {
      await requestToken('select_account', 180000);
      const found = await findFile();
      let remote = null;
      if (found) {
        fileId = found.id;
        write(LS_FILEID, fileId);
        remote = await downloadFile(found.id);
      }
      write(LS_WASCONNECTED, '1');
      setStatus('connected', 'Conectado ao Drive');
      return { fileId, remote, modifiedTime: found ? found.modifiedTime : null };
    } catch (err) {
      setStatus('error', err.message, err);
      throw err;
    }
  }

  async function uploadLocal() {
    setStatus('syncing', 'Enviando dados ao Drive…');
    try {
      const local = Store.get();
      await uploadState(local);
      markSynced(local.updatedAt);
      return { action: 'uploaded' };
    } catch (err) {
      setStatus('error', err.message, err);
      throw err;
    }
  }

  function applyRemote(raw) {
    const normalized = Store.normalizeState(raw);
    Store.replaceState(normalized, 'sync');
    markSynced(normalized.updatedAt);
    return normalized;
  }

  async function backupState(raw, label) {
    return createFile(raw, `financas-pessoais-${label || 'backup'}-${stamp()}.json`);
  }

  async function doSync(options) {
    const opts = options || {};
    setStatus('syncing', 'Sincronizando…');
    try {
      const local = Store.get();
      const found = await findFile();
      if (!found) {
        await uploadState(local);
        markSynced(local.updatedAt);
        return { action: 'uploaded' };
      }
      fileId = found.id;
      write(LS_FILEID, fileId);
      const remoteRaw = await downloadFile(found.id);
      const remote = Store.normalizeState(remoteRaw);
      const lastSyncRaw = read(LS_LASTSYNC);
      const lastSync = lastSyncRaw ? Date.parse(lastSyncRaw) : 0;
      const remoteTime = Date.parse(remote.updatedAt) || 0;
      const localTime = Date.parse(local.updatedAt) || 0;

      if (remote.updatedAt === local.updatedAt) {
        markSynced(local.updatedAt);
        return { action: 'noop' };
      }

      // Primeira sincronização neste navegador: evita perder o lado que já tem dados.
      if (!lastSync) {
        if (local.transactions.length === 0 && remote.transactions.length > 0) {
          Store.replaceState(remote, 'sync');
          markSynced(remote.updatedAt);
          if (!opts.manual) notify('Dados carregados do Google Drive.', 'success');
          return { action: 'downloaded' };
        }
        if (remote.transactions.length === 0) {
          await uploadState(local);
          markSynced(local.updatedAt);
          return { action: 'uploaded' };
        }
      }

      const remoteChanged = remoteTime > lastSync;
      const localChanged = localTime > lastSync;

      if (remoteTime > localTime && !localChanged) {
        Store.replaceState(remote, 'sync');
        markSynced(remote.updatedAt);
        if (!opts.manual) notify('Dados atualizados a partir do Google Drive.', 'success');
        return { action: 'downloaded' };
      }

      if (remoteChanged && localChanged) {
        await backupState(remoteRaw, 'conflito');
        await uploadState(local);
        markSynced(local.updatedAt);
        notify('Conflito detectado: uma cópia dos dados do Drive foi salva e os dados locais foram mantidos.', 'info', 7000);
        return { action: 'conflict' };
      }

      await uploadState(local);
      markSynced(local.updatedAt);
      return { action: 'uploaded' };
    } catch (err) {
      setStatus('error', err.message, err);
      throw err;
    }
  }

  function syncNow(options) {
    if (syncPromise) {
      queued = true;
      return syncPromise;
    }
    if (!connected) {
      return Promise.reject(new Error('Conecte ao Google Drive primeiro.'));
    }
    syncPromise = doSync(options || {}).finally(() => {
      syncPromise = null;
      if (queued) {
        queued = false;
        scheduleSync(800);
      }
    });
    return syncPromise;
  }

  function scheduleSync(delay) {
    if (!connected || !getAutoSync()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      syncNow({ quiet: true }).catch((err) => {
        notify(`Não foi possível sincronizar: ${err.message}`, 'error', 6000);
      });
    }, typeof delay === 'number' ? delay : 2500);
  }

  function disconnect() {
    if (accessToken && global.google && global.google.accounts && global.google.accounts.oauth2) {
      try { global.google.accounts.oauth2.revoke(accessToken, () => {}); } catch (_) { /* ignorado */ }
    }
    accessToken = null;
    tokenExpiresAt = 0;
    connected = false;
    fileId = null;
    remove(LS_WASCONNECTED);
    remove(LS_FILEID);
    setStatus('disconnected', 'Drive desconectado');
  }

  function setClientId(id) {
    const next = String(id || '').trim();
    if (next === clientId) return;
    clientId = next;
    if (next) write(LS_CLIENT, next); else remove(LS_CLIENT);
    accessToken = null;
    tokenExpiresAt = 0;
    connected = false;
    fileId = null;
    remove(LS_WASCONNECTED);
    setStatus('disconnected', 'Drive desconectado');
  }

  function getAutoSync() { return read(LS_AUTOSYNC) !== '0'; }
  function setAutoSync(value) {
    write(LS_AUTOSYNC, value ? '1' : '0');
    if (!value) clearTimeout(timer);
  }
  function getAutoConnect() { return read(LS_AUTOCONNECT) !== '0'; }
  function setAutoConnect(value) { write(LS_AUTOCONNECT, value ? '1' : '0'); }
  function isConnected() { return connected; }
  function getLastSync() { return getLastSyncTime(); }

  async function trySilentReconnect() {
    if (!clientId || !getAutoConnect() || read(LS_WASCONNECTED) !== '1') return;
    try {
      await requestToken('', 30000);
      const found = await findFile();
      if (found) {
        fileId = found.id;
        write(LS_FILEID, fileId);
      }
      setStatus('connected', 'Conectado ao Drive');
      await syncNow({ quiet: true });
    } catch (_) {
      connected = false;
      setStatus('disconnected', 'Drive desconectado');
    }
  }

  function start() {
    setStatus('disconnected', 'Drive desconectado');
    if (clientId && read(LS_WASCONNECTED) === '1' && getAutoConnect()) {
      setTimeout(trySilentReconnect, 1500);
    }
  }

  global.FinancasDrive = {
    FILE_NAME,
    configure,
    start,
    connect,
    disconnect,
    syncNow,
    uploadLocal,
    applyRemote,
    backupState,
    scheduleSync,
    markSynced,
    subscribe,
    getStatus,
    isConnected,
    getLastSync,
    getClientId: () => clientId,
    setClientId,
    getAutoSync,
    setAutoSync,
    getAutoConnect,
    setAutoConnect
  };
})(window);
