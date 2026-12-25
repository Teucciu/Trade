/*
 * Réglages → Notifications : abonne l'iPhone aux notifications Web Push (app installée sur l'écran d'accueil, iOS 16.4+).
 * Les clés d'envoi (VAPID) sont créées ici, sur l'appareil ; le code affiché (abonnement + clés) va dans le secret GitHub
 * PUSH_CONFIG : le serveur (GitHub Actions, scripts/alerts.js) peut alors prévenir même app fermée.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const KEYS = 'zones-push-keys';
  const SECRET_URL = 'https://github.com/Teucciu/Trade/settings/secrets/actions/new';
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.crypto && crypto.subtle;
  let last = null;
  const status = (key, cls) => { const p = $('push-status'); last = [key, cls]; p.textContent = t(key); p.className = 'fine push-status ' + (cls || ''); $('sv-push').textContent = t(cls === 'ok' ? 'sv.on' : 'sv.off2'); };

  async function keys() {
    try { const k = JSON.parse(localStorage.getItem(KEYS) || 'null'); if (k && k.pub && k.priv) return k; } catch (e) { /* nouvelles clés */ }
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const k = { pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)), priv: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d };
    localStorage.setItem(KEYS, JSON.stringify(k));
    return k;
  }

  async function enable() {
    if (!supported()) { status('push.unsupported', 'warn'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { status('push.denied', 'warn'); return; }
    status('push.working');
    try {
      const k = await keys();
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      const same = sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) === k.pub;
      if (sub && !same) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(k.pub) });
      const code = JSON.stringify({ v: 1, sub: sub.toJSON(), pub: k.pub, priv: k.priv, lang: I18n.getLang(), allIn: !!App.prefs.allIn });
      $('push-code').value = code;
      $('push-box').hidden = false;
      status('push.ready', 'ok');
    } catch (e) { status('push.error', 'warn'); }
  }

  async function test() {
    if (!supported() || Notification.permission !== 'granted') { status('push.denied', 'warn'); return; }
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(t('push.testTitle'), { body: t('push.testBody'), icon: 'icons/icon-192.png', tag: 'test' });
  }

  async function copy(btn) {
    const v = $('push-code').value;
    let ok = false;
    try { await navigator.clipboard.writeText(v); ok = true; } catch (e) { $('push-code').select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
    if (ok) { const old = btn.textContent; btn.textContent = t('copied'); setTimeout(() => { btn.textContent = old; }, 1500); }
  }

  App.on('start', () => {
    if (!$('push-on')) return;
    $('push-link').href = SECRET_URL; $('sv-push').textContent = t('sv.off2');
    $('push-on').addEventListener('click', enable);
    $('push-test').addEventListener('click', test);
    $('push-copy').addEventListener('click', e => copy(e.currentTarget));
    if (!supported()) status('push.unsupported', 'warn');
    else if (Notification.permission === 'granted') navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(s => { if (s) status('push.on', 'ok'); }).catch(() => {});
  });
  I18n.onChange(() => { if (last) status(...last); else if ($('sv-push')) $('sv-push').textContent = t('sv.off2'); });
})();
