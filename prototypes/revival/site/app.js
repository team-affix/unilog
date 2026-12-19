// Revival prototype. Everything about a theorem (whether it checks, axiom or inference, what it rests on)
// comes from Unilog (unilog.js, built from Unilog's own source). This file only draws it.
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEY = 'revival-prototype-files-v1';

  const sample = window.SAMPLE;
  const byName = new Map(sample.packages.map((p) => [p.name, p]));
  const MINE = sample.mine.name;
  const base = (name) => `/p/${name}`;

  const state = {
    files: { ...sample.mine.files }, // my package's files: the only thing that can change
    view: 'beliefs',
    scope: { kind: 'all' }, // all | module | package | browse
    kindFilter: 'all',
    sel: null, // selected declaration key
    pkgSel: MINE,
    srcFile: Object.keys(sample.mine.files)[0],
    loaded: null, // last load that checked
    browse: new Map(), // package name -> its load, for packages outside the tree
  };

  // ---------- Packages and loading ----------

  /** The packages in my tree: my package and everything it depends on, transitively. */
  function treeOf(root) {
    const seen = [];
    const visit = (n) => {
      if (seen.includes(n)) return;
      seen.push(n);
      const deps = n === MINE ? sample.mine.deps : byName.get(n).deps;
      deps.forEach(visit);
    };
    visit(root);
    return seen;
  }
  const filesOf = (name) => (name === MINE ? state.files : byName.get(name).files);
  const cidOf = (name) => (name === MINE ? null : byName.get(name).cid);
  const pkgOfFile = (file) => file.split('/')[2];
  const relFile = (file) => {
    const name = pkgOfFile(file);
    const rel = file.split('/').slice(3).join('/');
    return name === MINE ? rel : `deps/${cidOf(name)}/${rel}`;
  };

  /** Loads a tree with Unilog: every module in every package of it is believed. */
  function loadTree(root) {
    const names = treeOf(root);
    const files = {};
    for (const n of names) for (const [f, t] of Object.entries(filesOf(n))) files[`${base(n)}/${f}`] = t;
    const L = Unilog.load(files, names.map(base));
    L.files = files;
    L.names = names;
    L.byKey = new Map(L.decls.map((d) => [d.key, d]));
    L.usedBy = new Map();
    for (const d of L.decls) for (const u of d.uses) (L.usedBy.get(u) || L.usedBy.set(u, []).get(u)).push(d.key);
    return L;
  }

  function reload() {
    const L = loadTree(MINE);
    const mineBroken = L.problems.filter((p) => p.file && pkgOfFile(p.file) === MINE);
    if (L.problems.length && state.loaded) {
      const p = mineBroken[0] || L.problems[0];
      showBanner(p);
      return false; // keep showing the last state that checked
    }
    state.loaded = L;
    if (L.problems.length) showBanner(L.problems[0]);
    else $('banner').hidden = true;
    return true;
  }

  function showBanner(p) {
    const where = p.file ? `${relFile(p.file)}${p.line ? `, line ${p.line}` : ''}` : '';
    const msg = p.message.replace(/^\/p\/[^:]+:\d+:\d+: /, '');
    $('banner').innerHTML = `<b>${esc(where)} doesn't check.</b> Revival is showing the last version that did, and won't write to the file until it checks again.\n${esc(msg)}`;
    $('banner').hidden = false;
  }

  function browseLoad(name) {
    if (!state.browse.has(name)) state.browse.set(name, loadTree(name));
    return state.browse.get(name);
  }

  // ---------- Propositions in words ----------

  const isFalse = (e) => e.k === 'atom' && e.name === 'false';
  function words(e) {
    switch (e.k) {
      case 'atom': return `<span class="sym">${esc(e.name)}</span>`;
      case 'var': return `<span class="var">${esc(e.name)}</span>`;
      case 'app': {
        const arg = e.arg.k === 'app' || e.arg.k === 'imp' ? `(${words(e.arg)})` : e.arg.k === 'lam' ? `(${gap(e.arg)})` : words(e.arg);
        const fn = e.fn.k === 'lam' || e.fn.k === 'imp' ? `(${words(e.fn)})` : words(e.fn);
        return `${fn} ${arg}`;
      }
      case 'imp': {
        if (isFalse(e.to)) return `<span class="kw">not</span> ${wrap(e.from)}`;
        const premises = [];
        let c = e;
        while (c.k === 'imp' && !isFalse(c.to)) { premises.push(c.from); c = c.to; }
        return `<span class="kw">if</span> ${premises.map(wrap).join(' <span class="kw">and</span> ')}, <span class="kw">then</span> ${words(c)}`;
      }
      case 'lam': {
        const names = [];
        let b = e;
        while (b.k === 'lam') { names.push(b.param); b = b.body; }
        return `<span class="kw">for every</span> ${names.map((n) => `<span class="var">${esc(n)}</span>`).join(', ')}: ${words(b)}`;
      }
    }
    return '';
  }
  const wrap = (e) => (e.k === 'imp' || e.k === 'lam' ? `(${words(e)})` : words(e));
  const gap = (e) => `<span class="var">${esc(e.param)}</span> ↦ ${words(e.body)}`;
  function reading(prop) {
    try {
      const html = words(Unilog.syntax(prop));
      return html.replace(/^(<span class="kw">)(\w)/, (m, a, c) => a + c.toUpperCase());
    } catch {
      return esc(prop);
    }
  }
  function atomsOf(e, out = new Set()) {
    if (e.k === 'atom') out.add(e.name);
    if (e.k === 'app') { atomsOf(e.fn, out); atomsOf(e.arg, out); }
    if (e.k === 'imp') { atomsOf(e.from, out); atomsOf(e.to, out); }
    if (e.k === 'lam') atomsOf(e.body, out);
    return out;
  }

  // ---------- Beliefs view ----------

  function visibleDecls() {
    const s = state.scope;
    let list, browse = false;
    if (s.kind === 'browse') { list = browseLoad(s.name).decls.filter((d) => pkgOfFile(d.file) === s.name); browse = true; }
    else {
      list = state.loaded.decls;
      if (s.kind === 'package') list = list.filter((d) => pkgOfFile(d.file) === s.name);
      if (s.kind === 'module') list = list.filter((d) => d.module === s.name);
    }
    if (state.kindFilter !== 'all') list = list.filter((d) => d.kind === state.kindFilter);
    return { list, browse };
  }

  function renderScopes() {
    const L = state.loaded;
    const count = (f) => L.decls.filter(f).length;
    const s = state.scope;
    const on = (k, n) => (s.kind === k && (n === undefined || s.name === n) ? ' on' : '');
    const mineMods = [...new Set(L.decls.filter((d) => pkgOfFile(d.file) === MINE).map((d) => d.module))];
    const deps = L.names.filter((n) => n !== MINE);
    const outside = sample.packages.map((p) => p.name).filter((n) => !L.names.includes(n));
    $('scopes').innerHTML =
      `<button data-scope="all" class="${on('all')}">What I believe <span>${L.decls.length}</span></button>` +
      `<h3>My package</h3>` +
      mineMods.map((m) => `<button data-scope="module" data-name="${esc(m)}" class="${on('module', m)}">${esc(m)} <span>${count((d) => d.module === m)}</span></button>`).join('') +
      `<h3>Dependencies</h3>` +
      deps.map((n) => `<button data-scope="package" data-name="${esc(n)}" class="${on('package', n)}">${esc(n)} <span>${count((d) => pkgOfFile(d.file) === n)}</span></button>`).join('') +
      `<h3>Browsing: not believed</h3>` +
      outside.map((n) => `<button data-scope="browse" data-name="${esc(n)}" class="browse${on('browse', n)}">${esc(n)} <span>pinned</span></button>`).join('');
  }

  function scopeTitle() {
    const s = state.scope;
    if (s.kind === 'all') return ['What I believe', 'Everything in my-beliefs and the packages it depends on.'];
    if (s.kind === 'module') return [s.name, 'A module of my package.'];
    if (s.kind === 'package') return [s.name, `A dependency, so all of it is believed. deps/${cidOf(s.name)}`];
    return [s.name, `Pinned on this computer, not in your tree: nothing here is believed.`];
  }

  function renderCards() {
    const { list, browse } = visibleDecls();
    const [title, sub] = scopeTitle();
    const kinds = [['all', 'All'], ['axiom', 'Axioms'], ['inference', 'Inferences']];
    const groups = new Map();
    for (const d of list) (groups.get(d.module) || groups.set(d.module, []).get(d.module)).push(d);
    const order = [...groups.keys()].sort((a, b) => (pkgOfFile(groups.get(a)[0].file) === MINE ? -1 : 0) - (pkgOfFile(groups.get(b)[0].file) === MINE ? -1 : 0) || a.localeCompare(b));
    const rel = related();
    $('cards').className = state.sel && !browse ? 'dim' : '';
    $('cards').innerHTML =
      `<div class="cards-head"><h1>${esc(title)}</h1><p>${esc(sub)}</p><div class="filters">` +
      kinds.map(([k, l]) => `<button data-kind="${k}" class="${state.kindFilter === k ? 'on' : ''}">${l}</button>`).join('') +
      `</div></div>` +
      (order.length === 0 ? `<p class="empty">Nothing here yet.</p>` : '') +
      order.map((m) => {
        const ds = groups.get(m);
        const pkg = pkgOfFile(ds[0].file);
        const where = pkg === MINE ? 'my-beliefs' : `${pkg} · ${browse ? 'pinned' : 'deps'}/${cidOf(pkg).slice(0, 14)}…`;
        return `<section class="mod"><div class="mod-head"><b>${esc(m)}</b><span>${esc(where)}</span></div><div class="grid">` +
          ds.map((d) => card(d, browse, rel)).join('') + `</div></section>`;
      }).join('');
  }

  function card(d, browse, rel) {
    const cls = browse ? 'browse' : d.kind === 'axiom' ? 'ax' : 'inf';
    const kind = browse ? `Not believed · ${d.kind}` : d.kind === 'axiom' ? 'Axiom' : `∴ Inference · rests on ${d.restsOn.length}`;
    const r = rel.get(d.key);
    const mine = !browse && pkgOfFile(d.file) === MINE ? '<span class="mine">Mine</span>' : '';
    return `<button type="button" class="card ${cls}${state.sel === d.key ? ' sel' : ''}${r ? ' rel' : ''}" data-key="${esc(d.key)}"${r ? ` data-rel="${r}"` : ''}>` +
      `${mine}<span class="kind">${esc(kind)}</span><span class="say">${reading(d.prop)}</span><span class="nm">${esc(d.name)}</span></button>`;
  }

  /** What the selected theorem rests on, and what uses it, transitively. */
  function related() {
    const rel = new Map();
    const L = state.loaded;
    const d = state.sel && L.byKey.get(state.sel);
    if (!d) return rel;
    const down = (k) => { for (const u of L.byKey.get(k)?.uses || []) if (!rel.has(u)) { rel.set(u, 'rests on'); down(u); } };
    const up = (k) => { for (const u of L.usedBy.get(k) || []) if (!rel.has(u)) { rel.set(u, 'uses it'); up(u); } };
    down(d.key);
    up(d.key);
    return rel;
  }

  function renderDetail() {
    const s = state.scope;
    const L = s.kind === 'browse' ? browseLoad(s.name) : state.loaded;
    const d = state.sel && L.byKey.get(state.sel);
    if (!d) {
      const ax = state.loaded.decls.filter((x) => x.kind === 'axiom').length;
      $('detail').innerHTML = `<h2>${state.loaded.decls.length} theorems believed</h2>
        <dl class="facts"><dt>Axioms</dt><dd>${ax}: stated without proof</dd><dt>Inferences</dt><dd>${state.loaded.decls.length - ax}: proved from others</dd></dl>
        <p class="note">Select a card to see what it rests on and what uses it. Unilog decides which kind each one is: a theorem with no proof is an axiom.</p>
        <div class="btn-row"><button class="primary" type="button" data-act="new">+ New theorem</button></div>`;
      return;
    }
    const browse = s.kind === 'browse';
    const pkg = pkgOfFile(d.file);
    const src = L.files[d.file].split('\n').slice(d.line - 1, d.endLine).join('\n');
    const link = (k) => {
      const x = L.byKey.get(k);
      return `<li><button type="button" data-key="${esc(k)}">${x ? reading(x.prop) : esc(k)}<small>${esc(k)}</small></button></li>`;
    };
    const rests = d.restsOn.filter((k) => k !== d.key);
    const usedBy = L.usedBy.get(d.key) || [];
    $('detail').innerHTML =
      `<span class="badge ${browse ? 'browse' : d.kind === 'axiom' ? 'ax' : 'inf'}">${browse ? 'Not believed · ' : ''}${d.kind === 'axiom' ? 'Axiom' : 'Inference'}</span>` +
      `<h2>${reading(d.prop)}</h2>` +
      `<div class="formal"><code>${esc(d.prop)}</code><button type="button" data-copy="${esc(d.prop)}">Copy</button></div>` +
      `<dl class="facts"><dt>Name</dt><dd><code>${esc(d.name)}</code></dd><dt>Module</dt><dd>${esc(d.module)}</dd>` +
      `<dt>Package</dt><dd>${esc(pkg)}${pkg === MINE ? ' (mine)' : ''}</dd><dt>File</dt><dd><code>${esc(relFile(d.file))}:${d.line}</code></dd></dl>` +
      (d.kind === 'axiom' ? `<p class="note">Stated without proof. ${browse ? '' : 'You believe it because it is in your tree.'}</p>` :
        `<h3>Rests on ${rests.length} axiom${rests.length === 1 ? '' : 's'}</h3><ul class="links">${rests.map(link).join('')}</ul>`) +
      `<h3>Used by ${usedBy.length}</h3>` + (usedBy.length ? `<ul class="links">${usedBy.map(link).join('')}</ul>` : `<p class="note">Nothing uses it yet.</p>`) +
      `<h3>Source</h3><pre class="src">${esc(src)}</pre>` +
      (pkg === MINE ? `<button type="button" class="ghost" data-act="source" data-file="${esc(d.file)}">Open in source</button>` : '');
  }

  // ---------- Packages view ----------

  function renderGraph() {
    const svg = $('graph');
    const W = Math.max(svg.clientWidth, 320);
    const L = state.loaded;
    const tree = L.names;
    const pins = sample.packages.map((p) => p.name).filter((n) => !tree.includes(n));
    const depsOf = (n) => (n === MINE ? sample.mine.deps : byName.get(n).deps);
    const depth = new Map([[MINE, 0]]);
    const walk = (n) => depsOf(n).forEach((c) => { const d = depth.get(n) + 1; if ((depth.get(c) ?? -1) < d) { depth.set(c, d); walk(c); } });
    walk(MINE);
    const layers = [];
    for (const n of tree) (layers[depth.get(n)] ||= []).push(n);
    const counts = (n) => (tree.includes(n) ? L.decls : browseLoad(n).decls).filter((d) => pkgOfFile(d.file) === n).length;
    const r = (n) => 20 + 3.2 * Math.sqrt(counts(n));
    const narrow = W < 640;
    const pinH = 150;
    const pos = new Map();
    if (!narrow) {
      const colW = (W - 120) / Math.max(layers.length - 1, 1);
      layers.forEach((ns, i) => ns.forEach((n, j) => pos.set(n, [60 + i * colW, pinH + 70 + (j + 0.5) * (300 / ns.length)])));
      pins.forEach((n, i) => pos.set(n, [W * (0.2 + 0.6 * (pins.length === 1 ? 0.5 : i / (pins.length - 1))), 80]));
    } else {
      layers.forEach((ns, i) => ns.forEach((n, j) => pos.set(n, [(j + 0.5) * (W / ns.length), pinH + 70 + i * 120])));
      pins.forEach((n, i) => pos.set(n, [(i + 0.5) * (W / pins.length), 80]));
    }
    const H = Math.max(...[...pos.values()].map(([, y]) => y)) + 80;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    const edge = (a, b, pin) => {
      const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b);
      const ang = Math.atan2(y2 - y1, x2 - x1), ra = r(a), rb = r(b) + 6;
      const sx = x1 + ra * Math.cos(ang), sy = y1 + ra * Math.sin(ang), ex = x2 - rb * Math.cos(ang), ey = y2 - rb * Math.sin(ang);
      // Edges from pinned packages bend aside, so they don't run through the tree's nodes.
      const bend = pin ? 90 : 0, mx = (sx + ex) / 2 - bend * Math.sin(ang), my = (sy + ey) / 2 + bend * Math.cos(ang);
      return `<path class="edge${pin ? ' pin' : ''}" d="M${sx},${sy} Q${mx},${my} ${ex},${ey}" marker-end="url(#arrow)"/>`;
    };
    let out = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>`;
    out += `<rect class="band" x="0" y="0" width="${W}" height="${pinH}" rx="14"/><text class="band-label" x="16" y="24">Pinned on this computer, not in your tree</text>`;
    for (const n of tree) for (const c of depsOf(n)) out += edge(n, c, false);
    for (const n of pins) for (const c of depsOf(n)) if (pos.has(c)) out += edge(n, c, true);
    for (const n of [...tree, ...pins]) {
      const [x, y] = pos.get(n);
      const cls = n === MINE ? 'root' : tree.includes(n) ? 'tree' : 'pin';
      const sub = n === MINE ? 'your package' : tree.includes(n) ? 'believed' : 'not believed';
      out += `<g class="node ${cls}${state.pkgSel === n ? ' sel' : ''}" data-pkg="${esc(n)}" tabindex="0" role="button" aria-label="${esc(n)}">` +
        `<circle cx="${x}" cy="${y}" r="${r(n)}"/><text class="count" x="${x}" y="${y + 5}">${counts(n)}</text>` +
        `<text x="${x}" y="${y + r(n) + 18}">${esc(n)}</text><text class="sub" x="${x}" y="${y + r(n) + 34}">${sub}</text></g>`;
    }
    svg.innerHTML = out;
  }

  function renderPkgDetail() {
    const n = state.pkgSel;
    const L = state.loaded;
    const inTree = L.names.includes(n);
    const decls = (inTree ? L : browseLoad(n)).decls.filter((d) => pkgOfFile(d.file) === n);
    const mods = [...new Set(decls.map((d) => d.module))];
    const deps = n === MINE ? sample.mine.deps : byName.get(n).deps;
    const users = L.names.filter((m) => (m === MINE ? sample.mine.deps : byName.get(m).deps).includes(n));
    const ax = decls.filter((d) => d.kind === 'axiom').length;
    const status = n === MINE ? ['root', 'Your package'] : inTree ? ['tree', 'In your tree: believed'] : ['browse', 'Pinned, not in your tree'];
    $('pkg-detail').innerHTML =
      `<span class="badge ${status[0]}">${status[1]}</span><h2>${esc(n)}</h2>` +
      `<dl class="facts">${n === MINE ? `<dt>Namespace</dt><dd>${esc(sample.mine.namespace)}</dd><dt>CID</dt><dd>not published yet</dd>` : `<dt>CID</dt><dd><code>${esc(cidOf(n))}</code></dd>`}` +
      `<dt>Axioms</dt><dd>${ax}</dd><dt>Inferences</dt><dd>${decls.length - ax}</dd>` +
      `<dt>Modules</dt><dd>${mods.map(esc).join(', ') || 'none'}</dd>` +
      `<dt>Depends on</dt><dd>${deps.map(esc).join(', ') || 'nothing'}</dd>` +
      (inTree && n !== MINE ? `<dt>Used by</dt><dd>${users.map(esc).join(', ')}</dd>` : '') + `</dl>` +
      `<div class="btn-row"><button type="button" class="primary" data-act="show-pkg" data-pkg="${esc(n)}">Show its theorems</button>` +
      (n !== MINE ? `<button type="button" class="ghost" data-copy="${esc(cidOf(n))}">Copy CID</button>` : '') + `</div>` +
      (inTree || n === MINE ? '' : `<p class="note">Adopting it, which would make all of it a belief, comes in a later step.</p>`);
  }

  // ---------- Search ----------

  function search(q) {
    q = q.trim();
    const box = $('results');
    if (!q) { box.hidden = true; return; }
    const L = state.loaded;
    const all = L.decls;
    const lower = q.toLowerCase();
    const groups = [];
    const byName = all.filter((d) => d.name.toLowerCase().includes(lower) || d.module.toLowerCase().includes(lower));
    if (byName.length) groups.push(['Names', byName]);
    if (/^[a-z0-9_']+$/.test(q)) {
      const sym = all.filter((d) => new RegExp(`(^|[^A-Za-z0-9_'])${q.replace(/'/g, "\\'")}($|[^A-Za-z0-9_'])`).test(d.prop));
      if (sym.length) groups.push([`Using the symbol ${q}`, sym]);
    }
    if (/[\s\\=]/.test(q) && Unilog.isProposition(q)) {
      const get = (keys) => keys.map((k) => L.byKey.get(k)).filter(Boolean);
      const proves = get(L.provesQuery(q));
      const match = get(L.matchQuery(q)).filter((d) => !proves.includes(d));
      const concl = get(L.concludesQuery(q)).filter((d) => !proves.includes(d) && !match.includes(d));
      if (proves.length) groups.push(['Proves this', proves]);
      if (match.length) groups.push(['Matches this pattern', match]);
      if (concl.length) groups.push(['Concludes this', concl]);
    }
    const text = all.filter((d) => !groups.some(([, ds]) => ds.includes(d)) && L.files[d.file].split('\n').slice(d.line - 1, d.endLine).join(' ').toLowerCase().includes(lower));
    if (text.length) groups.push(['In the text', text]);
    box.innerHTML = groups.length
      ? groups.map(([h, ds]) => `<h4>${esc(h)}</h4>` + ds.slice(0, 12).map((d) => `<button type="button" data-key="${esc(d.key)}">${reading(d.prop)}<small>${esc(d.key)}</small></button>`).join('')).join('')
      : `<p>No theorem matches. Try a name, a symbol such as <code>lies</code>, or a pattern such as <code>wrong X</code>.</p>`;
    box.hidden = false;
  }

  // ---------- New theorem ----------

  function knownAtoms() {
    const n = new Map();
    for (const d of state.loaded.decls) {
      try { for (const a of atomsOf(Unilog.syntax(d.prop))) n.set(a, (n.get(a) || 0) + 1); } catch {}
    }
    return n;
  }
  const dist = (a, b) => {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  };
  let draft = null;

  function checkDraft() {
    const name = $('f-name').value.trim(), prop = $('f-prop').value.trim(), proof = $('f-proof').value.trim();
    const mod = $('f-module').value;
    const file = Object.keys(state.files).find((f) => f.replace(/\.ul$/, '').split('/').join('.') === mod);
    const st = $('f-status');
    draft = null;
    $('f-add').disabled = true;
    $('f-reading').innerHTML = prop ? reading(prop) : '';
    $('f-symbols').innerHTML = '';
    const set = (cls, text) => { st.className = `status ${cls}`; st.textContent = text; };
    if (!name && !prop) return set('', 'Give it a name and a proposition. Unilog checks it as you type.');
    if (!/^[a-z0-9][A-Za-z0-9_']*$/.test(name)) return set('bad', 'A name starts with a lowercase letter or a digit, then letters, digits, _ or \'.');
    if (state.loaded.byKey.has(`${mod}.${name}`)) return set('bad', `${mod} already has a theorem named ${name}.`);
    if (!prop) return set('', 'Now the proposition.');
    const perr = Unilog.propositionError(prop);
    if (perr) return set('bad', perr.replace(/^<query>:/, 'At '));
    const known = knownAtoms();
    const atoms = [...atomsOf(Unilog.syntax(prop))];
    $('f-symbols').innerHTML = atoms.map((a) => {
      if (known.has(a)) return `<span>${esc(a)} · in ${known.get(a)}</span>`;
      const near = [...known.keys()].find((k) => dist(k, a) <= 2 && k !== a);
      return `<span class="new">${esc(a)} · new${near ? `: did you mean ${esc(near)}?` : ', used nowhere else'}</span>`;
    }).join('');
    const line = proof ? `${name} : ${prop} = ${proof};` : `${name} : ${prop};`;
    const text = state.files[file].replace(/\n*$/, '\n') + line + '\n';
    const files = { ...state.loaded.files, [`${base(MINE)}/${file}`]: text };
    const L = Unilog.load(files, state.loaded.names.map(base));
    const err = L.problems[0];
    if (err) return set('bad', err.message.replace(/^\/p\/[^:]+:\d+:(\d+): /, '').replace(/\n {2}/g, '\n'));
    const d = L.decls.find((x) => x.key === `${mod}.${name}`);
    draft = { file, text, key: d.key };
    $('f-add').disabled = false;
    if (d.kind === 'axiom') set('ok', 'Unilog: an axiom. It has no proof, so it is a belief you hold without argument.');
    else set('ok', `Unilog: an inference. The proof checks, and it rests on ${d.restsOn.length} axiom${d.restsOn.length === 1 ? '' : 's'}: ${d.restsOn.join(', ')}.`);
  }

  function openNew() {
    const mods = Object.keys(state.files).map((f) => f.replace(/\.ul$/, '').split('/').join('.'));
    $('f-module').innerHTML = mods.map((m) => `<option>${esc(m)}</option>`).join('');
    for (const id of ['f-name', 'f-prop', 'f-proof']) $(id).value = '';
    checkDraft();
    $('new-dialog').showModal();
    $('f-name').focus();
  }

  function addDraft() {
    if (!draft) return;
    state.files[draft.file] = draft.text;
    persist();
    reload();
    state.sel = draft.key;
    state.scope = { kind: 'all' };
    $('new-dialog').close();
    setView('beliefs');
    render();
    const el = document.querySelector(`.card[data-key="${CSS.escape(draft.key)}"]`);
    if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  // ---------- Source ----------

  function renderSource() {
    $('src-tabs').innerHTML = Object.keys(state.files).map((f) => `<button type="button" data-file="${esc(f)}" class="${f === state.srcFile ? 'on' : ''}">${esc(f)}</button>`).join('');
    $('src-text').value = state.files[state.srcFile];
  }
  function saveSource() {
    state.files[state.srcFile] = $('src-text').value;
    persist();
    if (reload()) render();
  }

  // ---------- Persistence ----------

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state.files)); } catch {}
  }
  function restore(saved) {
    let files = saved?.files;
    if (!files) try { files = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    if (files && typeof files === 'object') state.files = files;
    if (saved?.view) state.view = saved.view;
    if (!state.files[state.srcFile]) state.srcFile = Object.keys(state.files)[0];
  }

  // ---------- Wiring ----------

  function setView(v) {
    state.view = v;
    $('v-beliefs').classList.toggle('on', v === 'beliefs');
    $('v-packages').classList.toggle('on', v === 'packages');
    $('beliefs').hidden = v !== 'beliefs';
    $('packages').hidden = v !== 'packages';
    render();
  }
  function render() {
    if (state.view === 'beliefs') { renderScopes(); renderCards(); renderDetail(); }
    else { renderGraph(); renderPkgDetail(); }
  }
  function select(key) {
    state.sel = state.sel === key ? null : key;
    if (state.view !== 'beliefs') setView('beliefs');
    const L = state.scope.kind === 'browse' ? browseLoad(state.scope.name) : state.loaded;
    if (key && !L.byKey.has(key)) state.scope = { kind: 'all' };
    render();
  }

  function act(el) {
    const a = el.dataset.act;
    if (a === 'new') openNew();
    if (a === 'source') { state.srcFile = el.dataset.file.split('/').slice(3).join('/'); renderSource(); $('source').hidden = false; }
    if (a === 'show-pkg') {
      const n = el.dataset.pkg;
      state.scope = n === MINE ? { kind: 'all' } : state.loaded.names.includes(n) ? { kind: 'package', name: n } : { kind: 'browse', name: n };
      state.sel = null;
      setView('beliefs');
    }
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, g.node');
    if (!t) { if (!e.target.closest('.search')) $('results').hidden = true; return; }
    if (t.dataset.copy) { navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => {}); return; }
    if (t.dataset.act) return act(t);
    if (t.closest('#results')) { $('results').hidden = true; $('q').value = ''; state.sel = null; return select(t.dataset.key); }
    if (t.dataset.key) return select(t.dataset.key);
    if (t.dataset.scope) { state.scope = { kind: t.dataset.scope, name: t.dataset.name }; state.sel = null; return render(); }
    if (t.dataset.kind) { state.kindFilter = t.dataset.kind; return renderCards(); }
    if (t.dataset.pkg) { state.pkgSel = t.dataset.pkg; return render(); }
    if (t.dataset.ins !== undefined) {
      const i = $('f-prop'), s = i.selectionStart ?? i.value.length;
      i.value = i.value.slice(0, s) + t.dataset.ins + i.value.slice(i.selectionEnd ?? s);
      i.focus(); i.selectionStart = i.selectionEnd = s + t.dataset.ins.length;
      return checkDraft();
    }
    if (t.closest('#src-tabs')) { state.srcFile = t.dataset.file; return renderSource(); }
  });
  document.addEventListener('keydown', (e) => {
    const g = e.target.closest?.('g.node');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); state.pkgSel = g.dataset.pkg; render(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('q').focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('source').hidden) { e.preventDefault(); saveSource(); }
    if (e.key === 'Escape') $('results').hidden = true;
  });
  $('v-beliefs').addEventListener('click', () => setView('beliefs'));
  $('v-packages').addEventListener('click', () => setView('packages'));
  $('new-btn').addEventListener('click', openNew);
  $('source-btn').addEventListener('click', () => { renderSource(); $('source').hidden = false; $('src-text').focus(); });
  $('src-close').addEventListener('click', () => { $('source').hidden = true; });
  $('src-save').addEventListener('click', saveSource);
  $('src-reset').addEventListener('click', () => { state.files = { ...sample.mine.files }; persist(); renderSource(); if (reload()) render(); });
  $('q').addEventListener('input', (e) => search(e.target.value));
  $('q').addEventListener('focus', (e) => search(e.target.value));
  for (const id of ['f-name', 'f-prop', 'f-proof', 'f-module']) $(id).addEventListener('input', checkDraft);
  $('f-cancel').addEventListener('click', () => $('new-dialog').close());
  $('new-form').addEventListener('submit', (e) => { e.preventDefault(); addDraft(); });
  const ro = new ResizeObserver(() => { if (state.view === 'packages') renderGraph(); });
  ro.observe($('graph-wrap'));

  addEventListener('claude:export', (e) => e.detail.setRows('#cards', state.loaded.decls.map((d) => ({
    Theorem: d.name, Module: d.module, Kind: d.kind, Proposition: d.prop, 'Rests on': d.restsOn.join(', '),
  }))));

  function start(saved) {
    restore(saved);
    reload();
    if (!state.loaded) state.loaded = loadTree(MINE);
    setView(state.view);
  }
  window.claude?.hot?.snapshot?.(() => ({ files: state.files, view: state.view }));
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? {});
}
