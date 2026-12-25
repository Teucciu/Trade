/*
 * Réglages → « Relier l'iPhone et le PC » : le Journal, les positions, le capital et le mode ALL IN sont partagés par une note
 * secrète (gist) du compte GitHub de la personne. Chaque appareil a son code d'accès, gardé ici seulement (droit « gist », rien d'autre).
 * Lu à l'ouverture, au retour sur l'app et toutes les 45 s ; écrit 1,5 s après un changement. Fusion : sync.js.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const KEY = 'zones-sync', FILE = 'zones-trading.json', API = 'https://api.github.com', EVERY = 45000;
  let link = null, busy = false, again = false, timer = null, due = 0, state = ['', ''], agreed = null; // agreed : contenu au dernier accord
  try { link = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* pas encore relié */ }
  if (!link || typeof link.token !== 'string') link = null;

  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(link)); } catch (e) { /* stockage indisponible */ } };
  const mine = () => Sync.snapshot({ journal: prefs.journal, held: prefs.held, capital: prefs.capital, allIn: !!prefs.allIn, orders: prefs.orders });

  async function api(token, method, path, body) {
    const c = new AbortController(), stop = setTimeout(() => c.abort(), 15000);
    try {
      const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
      if (body) headers['Content-Type'] = 'application/json';
      const r = await fetch(API + path, { method, headers, cache: 'no-store', signal: c.signal, body: body ? JSON.stringify(body) : undefined });
      if (!r.ok) throw Object.assign(new Error('http'), { code: r.status });
      return await r.json();
    } finally { clearTimeout(stop); }
  }
  /** La note déjà créée par un autre appareil (la plus ancienne, si deux se sont reliés en même temps). */
  async function find(token) {
    const all = [];
    for (let p = 1; p <= 10; p++) {
      const l = await api(token, 'GET', `/gists?per_page=100&page=${p}`);
      all.push(...l.filter(g => g.files && g.files[FILE]));
      if (l.length < 100) break;
    }
    all.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    return all.length ? all[0].id : null;
  }
  const files = s => ({ files: { [FILE]: { content: Sync.text(s) } } });

  /** Met le contenu fusionné dans l'app (mêmes objets gardés : le Journal peut être en train de les compléter). */
  function apply(m) {
    const was = mine();
    if (Sync.text(Object.assign({}, m, { marks: {} })) === Sync.text(was)) return;
    const old = new Map(prefs.journal.concat(...App.SYMBOLS.map(s => App.held(s))).map(x => [x.id, x])), same = x => Object.assign(old.get(x.id) || {}, x);
    prefs.journal = m.journal.map(same);
    for (const s of App.SYMBOLS) prefs.held[s] = m.held[s].map(same);
    prefs.orders = Object.assign({}, m.orders);
    const cfg = m.capital !== was.capital || m.allIn !== was.allIn;
    if (m.capital > 0) prefs.capital = m.capital;
    prefs.allIn = m.allIn;
    App.save();
    if (cfg) App.emit('capital');
    HomeView.render(); App.emit('journal');
  }

  async function run() {
    clearTimeout(timer); timer = null;
    if (!link || (busy && (again = true))) return;
    if (document.querySelector('dialog[open]')) return later(4000); // saisie en cours
    busy = true; again = false;
    const l = link;
    try {
      let theirs = null;
      if (l.gist) {
        try {
          const f = (await api(l.token, 'GET', '/gists/' + l.gist)).files[FILE];
          if (!f || f.truncated) throw new Error('format');
          theirs = Sync.parse(f.content);
        } catch (e) { if (e.code !== 404) throw e; l.gist = null; l.base = null; } // note effacée sur GitHub : on en refait une
      }
      if (!l.gist) { l.gist = await find(l.token); if (l.gist) { again = true; keep(); return; } }
      if (l !== link) return; // délié entre-temps
      const m = Sync.merge(mine(), theirs, l.base, l.marks || {}, Math.floor(Date.now() / 1000)), base = Sync.baseOf(m);
      apply(m);
      l.marks = m.marks; l.base = Object.assign(base, l.base ? { capital: l.base.capital, allIn: l.base.allIn } : {}); keep(); // réglages : d'accord seulement une fois envoyés
      if (!theirs) {
        l.gist = (await api(l.token, 'POST', '/gists', Object.assign({ description: 'Zones : journal et positions', public: false }, files(m)))).id;
        const first = await find(l.token); // les deux appareils reliés au même instant : la plus ancienne note sert aux deux
        if (first && first !== l.gist) { l.gist = first; again = true; }
      }
      else if (Sync.text(theirs) !== Sync.text(m)) await api(l.token, 'PATCH', '/gists/' + l.gist, files(m));
      l.base = Sync.baseOf(m); l.at = Date.now(); agreed = Sync.text(Object.assign({}, m, { marks: {} }));
      if (l === link) keep();
      say('sy.ok');
    } catch (e) {
      say(e.code === 401 ? 'sy.bad' : e.code === 403 || e.code === 404 ? 'sy.scope' : e.message === 'format' || e instanceof SyntaxError ? 'sy.format' : !l.at ? 'sy.retry' : e.code ? 'sy.github' : 'sy.net');
    } finally { busy = false; if (again) later(300); }
  }
  /** Prochain passage dans ms au plus. Un passage déjà prévu plus tôt est gardé : des enregistrements répétés ne le repoussent pas. */
  function later(ms) {
    const at = Date.now() + ms;
    if (timer && due <= at) return;
    clearTimeout(timer); due = at; timer = setTimeout(run, ms);
  }

  // ---------- réglages ----------
  function say(k) { state = [k, k === 'sy.ok' ? 'ok' : k ? 'warn' : '']; render(); }
  function render() {
    if (!$('sync')) return;
    $('sync-off').hidden = !!link; $('sync-on').hidden = !link;
    $('sv-sync').textContent = t(!link ? 'sv.off' : state[1] === 'warn' && state[0] !== 'sy.work' ? 'sv.check' : 'sv.linked');
    const p = $('sync-status'), k = state[0];
    p.textContent = k === 'sy.ok' ? t(k, { d: new Date(link ? link.at : Date.now()).toLocaleTimeString(I18n.locale(), { hour: '2-digit', minute: '2-digit' }) }) : k ? t(k) : '';
    p.className = 'fine push-status ' + state[1];
  }
  async function connect(e) {
    e.preventDefault();
    const token = $('sync-code').value.trim(), b = $('sync-go');
    if (!/^(ghp_|github_pat_)\w{20,}$/.test(token)) return say('sy.shape');
    b.disabled = true; say('sy.work');
    link = { token, gist: null, base: null, marks: {}, at: 0 };
    await run();
    if (again) await run(); // note d'un autre appareil trouvée : lue tout de suite
    b.disabled = false;
    if (!link.at) { link = null; try { localStorage.removeItem(KEY); } catch (e2) { /* rien à retirer */ } render(); return; }
    $('sync-code').value = ''; render();
  }
  function unlink() {
    if (!window.confirm(t('sy.sure'))) return;
    link = null; agreed = null; clearTimeout(timer); timer = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* rien à retirer */ }
    say('');
  }

  App.on('start', () => {
    $('sync-form').addEventListener('submit', connect);
    $('sync-stop').addEventListener('click', unlink);
    render(); run();
    setInterval(() => { if (!document.hidden) run(); }, EVERY);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) later(200); });
    window.addEventListener('online', () => later(500));
  });
  App.on('saved', () => { if (link && link.at && !busy && Sync.text(mine()) !== agreed) later(1500); else if (busy) again = true; });
  I18n.onChange(render);
})();
