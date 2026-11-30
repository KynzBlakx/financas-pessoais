/* ============================================================
   Finanças Pessoais — Firebase (Auth + Firestore)
   Sincronização em tempo real entre dispositivos.
   ============================================================ */
(function (global) {
  'use strict';

  const Store = global.FinancasStore;
  const LS_CONFIG = 'financas.firebase.config';
  const LS_USER = 'financas.firebase.user';
  const LS_LASTSYNC = 'financas.firebase.lastSync';

  let app = null;
  let auth = null;
  let db = null;
  let currentUser = null;
  let unsubscribeAuth = null;
  let unsubscribeDoc = null;
  let syncTimer = null;
  let isSyncing = false;
  let isConnected = false;
  let status = { state: 'disconnected', message: 'Não conectado', error: null };
  let notifyFn = function (msg, type) { if (type === 'error') console.warn(msg); };
  const statusListeners = new Set();

  function notifyStatus() {
    for (const fn of statusListeners) {
      try { fn(getStatus()); } catch (e) { console.error(e); }
    }
  }

  function setStatus(state, message, error) {
    status = { state, message, error: error || null };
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

  function notify(msg, type, ms) {
    try { notifyFn(msg, type, ms); } catch (_) { }
  }

  // ---------- Config ----------
  function getConfig() {
    try {
      const raw = localStorage.getItem(LS_CONFIG);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  function setConfig(config) {
    try {
      localStorage.setItem(LS_CONFIG, JSON.stringify(config));
    } catch (_) { }
  }

  function hasConfig() {
    const c = getConfig();
    return !!(c && c.apiKey && c.authDomain && c.projectId);
  }

  // ---------- Firebase SDK loader ----------
  function loadFirebaseSDK() {
    if (global.firebase) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const scripts = [
        'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
        'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
        'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
      ];
      let loaded = 0;
      const check = () => {
        loaded++;
        if (loaded === scripts.length) {
          if (global.firebase) resolve();
          else reject(new Error('Firebase SDK não carregou.'));
        }
      };
      scripts.forEach(src => {
        if (document.querySelector(`script[src="${src}"]`)) { check(); return; }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = check;
        s.onerror = () => reject(new Error('Falha ao carregar ' + src));
        document.head.appendChild(s);
      });
    });
  }

  // ---------- Initialize ----------
  async function init() {
    const config = getConfig();
    if (!config) {
      setStatus('disconnected', 'Firebase não configurado');
      return;
    }
    try {
      await loadFirebaseSDK();
      if (!global.firebase.apps.length) {
        app = global.firebase.initializeApp(config);
      } else {
        app = global.firebase.app();
      }
      auth = global.firebase.auth();
      db = global.firebase.firestore();

      // Listen to auth state
      unsubscribeAuth = auth.onAuthStateChanged(async (user) => {
        if (user) {
          currentUser = user;
          isConnected = true;
          setStatus('connecting', 'Carregando dados...');
          try {
            await loadFromFirestore(user.uid);
            setStatus('connected', `Conectado: ${user.displayName || user.email}`);
            notify(`Bem-vindo, ${user.displayName || user.email}!`, 'success');
            startDocListener(user.uid);
          } catch (err) {
            setStatus('error', err.message, err);
            notify('Erro ao carregar dados: ' + err.message, 'error', 7000);
          }
        } else {
          currentUser = null;
          isConnected = false;
          stopDocListener();
          setStatus('disconnected', 'Não conectado');
        }
      });
    } catch (err) {
      setStatus('error', err.message, err);
      notify('Erro ao inicializar Firebase: ' + err.message, 'error', 7000);
    }
  }

  // ---------- Firestore operations ----------
  async function loadFromFirestore(uid) {
    const docRef = db.collection('users').doc(uid);
    const snap = await docRef.get();
    if (snap.exists) {
      const data = snap.data();
      if (data && data.state) {
        const normalized = Store.normalizeState(data.state);
        Store.replaceState(normalized, 'sync');
        localStorage.setItem(LS_LASTSYNC, normalized.updatedAt);
      }
    } else {
      // First time: upload local data
      await saveToFirestore(uid, Store.get());
    }
  }

  async function saveToFirestore(uid, state) {
    if (isSyncing) return;
    isSyncing = true;
    try {
      const docRef = db.collection('users').doc(uid);
      await docRef.set({
        state: state,
        updatedAt: state.updatedAt,
        lastDevice: navigator.userAgent.slice(0, 80)
      }, { merge: true });
      localStorage.setItem(LS_LASTSYNC, state.updatedAt);
      setStatus('connected', 'Sincronizado');
    } catch (err) {
      setStatus('error', err.message, err);
      notify('Erro ao sincronizar: ' + err.message, 'error', 6000);
    } finally {
      isSyncing = false;
    }
  }

  function startDocListener(uid) {
    stopDocListener();
    const docRef = db.collection('users').doc(uid);
    unsubscribeDoc = docRef.onSnapshot((snap) => {
      if (isSyncing) return;
      if (!snap.exists) return;
      const data = snap.data();
      if (!data || !data.state) return;
      const remoteUpdatedAt = data.state.updatedAt;
      const localUpdatedAt = Store.get().updatedAt;
      if (remoteUpdatedAt === localUpdatedAt) return;
      // Remote is newer — apply
      try {
        const normalized = Store.normalizeState(data.state);
        Store.replaceState(normalized, 'sync');
        localStorage.setItem(LS_LASTSYNC, normalized.updatedAt);
        setStatus('connected', 'Atualizado do servidor');
        notify('Dados atualizados de outro dispositivo.', 'info', 4000);
      } catch (err) {
        console.error('Erro ao aplicar dados remotos:', err);
      }
    }, (err) => {
      console.error('Firestore listener error:', err);
      setStatus('error', err.message, err);
    });
  }

  function stopDocListener() {
    if (unsubscribeDoc) {
      unsubscribeDoc();
      unsubscribeDoc = null;
    }
  }

  // ---------- Public API ----------
  async function signIn() {
    const config = getConfig();
    if (!config) throw new Error('Firebase não configurado. Vá em Configurações.');
    if (!auth) await init();
    if (!auth) throw new Error('Firebase não inicializado.');
    setStatus('connecting', 'Conectando...');
    try {
      const provider = new global.firebase.auth.GoogleAuthProvider();
      const result = await auth.signInWithPopup(provider);
      // onAuthStateChanged will handle the rest
      return result.user;
    } catch (err) {
      setStatus('error', err.message, err);
      throw err;
    }
  }

  async function signOut() {
    if (auth) {
      await auth.signOut();
    }
    currentUser = null;
    isConnected = false;
    stopDocListener();
    setStatus('disconnected', 'Desconectado');
  }

  function getUser() {
    return currentUser;
  }

  function isConnectedFn() {
    return isConnected;
  }

  function scheduleSync(delay) {
    if (!isConnected || !currentUser) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      saveToFirestore(currentUser.uid, Store.get());
    }, typeof delay === 'number' ? delay : 1500);
  }

  async function syncNow() {
    if (!isConnected || !currentUser) {
      throw new Error('Não conectado ao Firebase.');
    }
    setStatus('syncing', 'Sincronizando...');
    await saveToFirestore(currentUser.uid, Store.get());
    return { action: 'uploaded' };
  }

  function start() {
    setStatus('disconnected', 'Não conectado');
    if (hasConfig()) {
      init();
    }
  }

  const FILE_NAME = 'Firestore (nuvem)';
  // ... (rest of module)

  // Add to public API:
  global.FinancasFirebase = {
    FILE_NAME,
    configure,
    start,
    signIn,
    signOut,
    getUser,
    isConnected: isConnectedFn,
    getStatus,
    subscribe,
    scheduleSync,
    syncNow,
    getConfig,
    setConfig,
    hasConfig,
    applyRemote: function(raw) {
      const normalized = Store.normalizeState(raw);
      Store.replaceState(normalized, 'sync');
      return normalized;
    },
    uploadLocal: async function() {
      if (currentUser) await saveToFirestore(currentUser.uid, Store.get());
    },
    backupState: async function(raw, label) {
      if (!currentUser || !db) return;
      const backupRef = db.collection('users').doc(currentUser.uid).collection('backups').doc();
      await backupRef.set({ state: raw, label: label || 'backup', createdAt: new Date().toISOString() });
    },
    // Compatibility with old Drive API
    getClientId: function() { return hasConfig() ? 'Configurado' : ''; },
    setClientId: function(id) { /* config is set via setConfig */ },
    getAutoSync: function() { return localStorage.getItem('financas.firebase.autoSync') !== '0'; },
    setAutoSync: function(v) { localStorage.setItem('financas.firebase.autoSync', v ? '1' : '0'); },
    getAutoConnect: function() { return localStorage.getItem('financas.firebase.autoConnect') !== '0'; },
    setAutoConnect: function(v) { localStorage.setItem('financas.firebase.autoConnect', v ? '1' : '0'); }
  };

  // Alias for compatibility
  global.FinancasDrive = global.FinancasFirebase;
})(window);
