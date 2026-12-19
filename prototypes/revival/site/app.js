// Revival prototype. Everything about a theorem (whether it checks, axiom or inference, what it proves, what it
// rests on) comes from Unilog (unilog.js, built from Unilog's own source). This file only draws it and edits it.
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEY = 'revival-prototype-v2';
  const OLD_KEY = 'revival-prototype-files-v1';

  const sample = window.SAMPLE;
  const byName = new Map(sample.packages.map((p) => [p.name, p]));
  const FIRST = sample.folders[0].name; // the folder this sample starts in
  // Package folders on this computer: the sources Revival opens, each as a belief set, and writes to. Every one is
  // opened the same way: Revival doesn't know whose is whose. What they depend on is fixed by its CID.
  const locals = new Map();
  const freshLocals = () => {
    locals.clear();
    for (const f of sample.folders) locals.set(f.name, { ...f, deps: [...f.deps], files: { ...f.files } });
  };
  freshLocals();
  const DEFAULT_OPEN = sample.folders.map((f) => f.name);
  let MINE = FIRST; // the root of the belief set being worked in: one of the open ones
  const isLocal = (n) => locals.has(n);
  const filesOf = (n) => (isLocal(n) ? locals.get(n).files : byName.get(n).files);
  const editable = () => isLocal(MINE);
  const known = (n) => isLocal(n) || byName.has(n);
  const base = (name) => `/p/${name}`;
  const PALETTE = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)', 'var(--p5)', 'var(--p6)', 'var(--p7)'];

  const state = {
    files: filesOf(FIRST), // the files of the package being worked in (written only if it is local)
    open: [...DEFAULT_OPEN], // the belief sets open side by side: each a root package
    loads: new Map(), // root -> its last load that checked
    view: 'beliefs',
    mode: 'graph', // graph | cards
    scope: { kind: 'all' }, // all | module | package | browse
    kindFilter: 'all',
    sel: null, // selected theorem's key
    modSel: null, // selected module (or name part, like Ethics), from a region's label
    pkgSel: MINE,
    loaded: null, // the last load that checked
    browse: new Map(), // package name -> its load, for packages outside the tree
    form: null, // { mode: 'new' | 'edit' | 'module' | 'open' | 'package', key? } while a form is open
    lastModule: null, // where the last theorem or module was added
    shown: [], // the belief sets the graph shows: [{ r, L }]
  };
  const writing = () => state.form && (state.form.mode === 'new' || state.form.mode === 'edit');
  // Graph ids: each belief set has its own copy of a theorem, so ids say which set: "root::Module.name".
  const gid = (k, r = MINE) => `${r}::${k}`;
  const splitId = (id) => { const i = id.indexOf('::'); return [id.slice(0, i), id.slice(i + 2)]; };
  let draft = null; // the form's result, once it checks

  // ---------- Packages and loading ----------

  const depsOf = (n) => (isLocal(n) ? locals.get(n).deps : byName.get(n).deps);
  /** The packages in a tree: the package and everything it depends on, transitively. */
  function treeOf(root) {
    const seen = [];
    const visit = (n) => { if (!seen.includes(n)) { seen.push(n); depsOf(n).forEach(visit); } };
    visit(root);
    return seen;
  }
  const cidOf = (name) => (isLocal(name) ? null : byName.get(name).cid);
  const pkgOfFile = (file) => file.split('/')[2];
  const pkgOf = (d) => pkgOfFile(d.file);
  const localPath = (file) => file.split('/').slice(3).join('/');
  const relFile = (file) => {
    const name = pkgOfFile(file);
    return name === MINE ? localPath(file) : isLocal(name) ? `${name}/${localPath(file)}` : `deps/${cidOf(name)}/${localPath(file)}`;
  };
  const moduleOfPath = (f) => f.replace(/\.ul$/, '').split('/').join('.');
  // A package has no name of its own, only its CID, so Revival names it by the modules it holds. (This page's
  // sample data gives each package a short id, like "kant", but only to tie the sample together: it is never shown.)
  const modulesOf = (name) => Object.keys(filesOf(name)).map(moduleOfPath).sort();
  const titleOf = (name) => {
    if (isLocal(name)) return name;
    const ms = modulesOf(name);
    return ms.length > 2 ? `${ms[0]} + ${ms.length - 1} more` : ms.join(', ');
  };
  const shortCid = (name) => (isLocal(name) ? 'package folder' : `${cidOf(name).slice(0, 12)}…`);
  const colorOf = (name) => name === FIRST ? 'var(--fire)'
    : PALETTE[(isLocal(name) ? sample.packages.length + [...locals.keys()].filter((n) => n !== FIRST).indexOf(name) : sample.packages.findIndex((p) => p.name === name)) % PALETTE.length];

  /** Loads a tree with Unilog: every module in every package of it is held, not only what is imported. */
  function loadTree(root, mine = state.files) {
    const names = treeOf(root);
    const files = {};
    for (const n of names) for (const [f, t] of Object.entries(n === MINE ? mine : filesOf(n))) files[`${base(n)}/${f}`] = t;
    const L = Unilog.load(files, names.map(base));
    L.files = files;
    L.names = names;
    L.byKey = new Map(L.decls.map((d) => [d.key, d]));
    L.usedBy = new Map();
    for (const d of L.decls) for (const u of d.uses) (L.usedBy.get(u) || L.usedBy.set(u, []).get(u)).push(d.key);
    for (const d of L.decls) Object.assign(d, spanOf(files[d.file], d));
    return L;
  }

  /**
   * Where a theorem is in its file: its declaration's lines, the comment lines right above it (its description),
   * and its parts as written. Revival edits a theorem by replacing exactly these lines.
   */
  function spanOf(text, d) {
    const lines = text.split('\n');
    const start = d.line - 1;
    let end = start;
    while (end < lines.length - 1 && !lines[end].replace(/#.*/, '').includes(';')) end++;
    // Its description: every comment line between the code above it (the previous theorem, or the imports) and
    // the theorem itself, however many there are. Blank lines between comments separate paragraphs.
    let top = start;
    while (top > 0 && (/^\s*#/.test(lines[top - 1]) || !lines[top - 1].trim())) top--;
    while (top < start && !lines[top].trim()) top++;
    const desc = lines.slice(top, start).map((l) => (l.trim() ? l.replace(/^\s*# ?/, '') : '')).join('\n').trim();
    const src = lines.slice(start, end + 1).join('\n');
    const code = src.replace(/#.*$/gm, '').trim();
    const m = /^([a-z0-9][\w']*)\s*(?::\s*([\s\S]*?))?\s*(?:=(?!>)\s*([\s\S]*?))?\s*;$/.exec(code);
    const editable = !!m && m[1] === d.name && code.indexOf(';') === code.length - 1;
    return { top, start, end, desc, src, parts: editable ? { prop: m[2] || '', proof: m[3] || '' } : null };
  }

  function reload() {
    const L = loadTree(MINE);
    if (L.problems.length && state.loaded) {
      showBanner(L.problems.find((p) => p.file && pkgOfFile(p.file) === MINE) || L.problems[0]);
      return false; // keep showing the last state that checked
    }
    state.loaded = L;
    state.loads.set(MINE, L);
    if (L.problems.length) showBanner(L.problems[0]);
    else $('banner').hidden = true;
    return true;
  }

  function showBanner(p) {
    const where = p.file ? `${relFile(p.file)}${p.line ? `, line ${p.line}` : ''}` : '';
    $('banner').innerHTML = `<b>${esc(where)} doesn't check.</b> Revival is showing the last version that did, and won't write to the file until it checks again.\n${esc(clean(p.message))}`;
    $('banner').hidden = false;
  }
  const clean = (msg) => msg.replace(/^\/p\/[^:]+:\d+:\d+: /, '').replace(/\n {2}/g, '\n');

  function browseLoad(name) {
    if (!state.browse.has(name)) state.browse.set(name, loadTree(name));
    return state.browse.get(name);
  }
  const currentLoad = () => (state.scope.kind === 'browse' ? browseLoad(state.scope.name) : state.loaded);
  /** An open belief set's load: the one being worked in is reloaded on every edit; the others load once. */
  function loadOf(r) {
    if (!state.loads.has(r)) state.loads.set(r, loadTree(r));
    return state.loads.get(r);
  }

  /** Works in another belief set: opens it beside the others if it isn't open yet. */
  function activate(r) {
    if (!state.open.includes(r)) state.open.push(r);
    if (r === MINE) return;
    MINE = r;
    state.files = filesOf(r);
    state.loaded = loadOf(r);
    $('banner').hidden = true;
    state.sel = null;
    state.modSel = null;
    state.pkgSel = r;
    if (state.scope.kind !== 'all') state.scope = { kind: 'all' };
    persist();
  }

  function renderTop() {
    const l = locals.get(MINE);
    $('pkg').innerHTML = `<b>${esc(titleOf(MINE))}</b><span>${l ? `${esc(l.namespace)} · package folder` : esc(shortCid(MINE))}</span>`;
  }

  // ---------- Propositions in words ----------

  const isFalse = (e) => e.k === 'atom' && e.name === 'false';
  /**
   * A quantifier other than "for every": a symbol handed a proposition with a gap, as in `exists \X. loves X lois`.
   * Unilog builds none in; any symbol can be one (exists, none, most…), so it is shown by its own name.
   */
  const quant = (e) => e.k === 'app' && e.arg.k === 'lam';
  const gapOf = (e) => { const ps = []; let b = e.arg; while (b.k === 'lam') { ps.push(b.param); b = b.body; } return { ps, body: b }; };
  const vars = (ps) => ps.map((n) => `<span class="var">${esc(n)}</span>`).join(', ');
  function words(e) {
    switch (e.k) {
      case 'atom': return `<span class="sym">${esc(e.name)}</span>`;
      case 'var': return `<span class="var">${esc(e.name)}</span>`;
      case 'app': {
        if (quant(e)) { const { ps, body } = gapOf(e); return `<span class="q">${words(e.fn)}</span> ${vars(ps)}: ${words(body)}`; }
        const arg = e.arg.k === 'app' || e.arg.k === 'imp' ? `(${words(e.arg)})` : words(e.arg);
        const fn = e.fn.k === 'lam' || e.fn.k === 'imp' || quant(e.fn) ? `(${words(e.fn)})` : words(e.fn);
        return `${fn} ${arg}`;
      }
      case 'imp': {
        if (isFalse(e.to)) return `<span class="kw">not</span> ${wrap(e.from)}`;
        // A => B => ... => false: these can't all be true, whichever comes last.
        const all = [];
        let f = e;
        while (f.k === 'imp') { all.push(f.from); f = f.to; }
        if (isFalse(f) && all.length === 2) return `<span class="kw">not both</span> ${wrap(all[0])} <span class="kw">and</span> ${wrap(all[1])}`;
        if (isFalse(f)) return `<span class="kw">not all of</span>: ${all.map(wrap).join('; ')}`;
        const premises = [];
        let c = e;
        while (c.k === 'imp' && !isFalse(c.to)) { premises.push(c.from); c = c.to; }
        return `<span class="kw">if</span> ${premises.map(wrap).join(' <span class="kw">and</span> ')}, <span class="kw">then</span> ${words(c)}`;
      }
      case 'lam': {
        const names = [];
        let b = e;
        while (b.k === 'lam') { names.push(b.param); b = b.body; }
        return `<span class="kw">for every</span> ${vars(names)}: ${words(b)}`;
      }
    }
    return '';
  }
  const wrap = (e) => (e.k === 'imp' || e.k === 'lam' || quant(e) ? `(${words(e)})` : words(e));
  function reading(prop) {
    try {
      return words(Unilog.syntax(prop)).replace(/^(<span class="kw">)(\w)/, (m, a, c) => a + c.toUpperCase());
    } catch {
      return esc(prop);
    }
  }
  const phrase = (prop) => { try { return words(Unilog.syntax(prop)); } catch { return esc(prop); } };
  const plain = (html) => html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  /**
   * A proposition laid out: each "for every", or other quantifier, opens an indented block, and a chain
   * of implications is a rule, one line per antecedent, a bar, and the conclusion under it. Antecedents that are
   * rules themselves are laid out the same way, inside. `names` labels the top antecedents with the names the
   * proof gives them.
   */
  const simple = (e) => e.k === 'atom' || e.k === 'var' || (e.k === 'app' && !quant(e));
  const block = (head, body) => `<div class="pv-for"><div class="pv-q">${head}</div><div class="pv-in">${layout(body)}</div></div>`;
  function layout(e, names = []) {
    if (simple(e)) return `<div class="pv-line">${words(e)}</div>`;
    if (quant(e)) { const { ps, body } = gapOf(e); return block(`<span class="q">${words(e.fn)}</span> ${vars(ps)}`, body); }
    if (e.k === 'lam') {
      const ps = [];
      let b = e;
      while (b.k === 'lam') { ps.push(b.param); b = b.body; }
      return block(`<span class="kw">for every</span> ${vars(ps)}`, b);
    }
    const prem = [];
    let c = e;
    while (c.k === 'imp') { prem.push(c.from); c = c.to; }
    if (isFalse(c) && prem.length === 1 && simple(prem[0])) return `<div class="pv-line"><span class="kw">not</span> ${words(prem[0])}</div>`;
    const part = (x) => (simple(x) ? words(x) : layout(x));
    const row = (x, i) => `<span class="pv-k">${i === 0 ? 'if' : 'and'}</span><div class="pv-b">${part(x)}${names[i] ? `<code class="pv-name" title="Its name in the proof">${esc(names[i])}</code>` : ''}</div>`;
    const concl = isFalse(c)
      ? `<span class="pv-k">then</span><div class="pv-b"><span class="pv-false">⊥ false</span> <span class="pv-note">${prem.length === 1 ? 'so it is not true' : `so ${prem.length === 2 ? 'not both' : 'not all of them'} can be true`}</span></div>`
      : `<span class="pv-k">then</span><div class="pv-b">${part(c)}</div>`;
    return `<div class="pv-rule">${prem.map(row).join('')}<div class="pv-bar"></div>${concl}</div>`;
  }

  /**
   * A proof, step by step, forwards: each step that applies a rule shows the rule as applied here (its "for every"s
   * filled in, as Unilog matched them), then what it is applied to, each its own step, indented, then "so" and
   * what follows. A step that is a theorem or an assumption on its own is one line. Assumptions open a scope,
   * marked down its side, which ends by proving the implication they make.
   */
  function steps(n, L, root = true) {
    const line = (prop, by, cls = '') => `<div class="st-line${cls}"><span class="st-prop">${prop}</span>${by ? `<span class="st-by">${by}</span>` : ''}</div>`;
    const so = (prop, by) => line(`<span class="kw st-so">so</span> ${prop}`, by, ' st-concl');
    if (n.k === 'lam') {
      const lams = [];
      let b = n;
      while (b.k === 'lam') { lams.push(b); b = b.body; }
      const assumed = (l) => {
        try { let e = Unilog.syntax(l.prop); while (e.k === 'lam') e = e.body; return e.k === 'imp' ? words(e.from) : esc(l.prop); } catch { return esc(l.prop); }
      };
      const scope = `<div class="st-scope">${lams.map((l) => line(`<span class="kw">assume</span> ${assumed(l)}`, `as <code>${esc(l.param)}</code>`, ' st-assume')).join('')}${steps(b, L, false)}</div>`;
      return root ? scope : `<div class="st-node">${scope}${so(phrase(n.prop), `discharging ${lams.map((l) => `<code>${esc(l.param)}</code>`).join(', ')}`)}</div>`;
    }
    let h = n;
    const args = [];
    while (h.k === 'app') { args.unshift(h.arg); h = h.fn; }
    let by = 'a step';
    if (h.k === 'use') {
      const d = L.byKey.get(h.key);
      const general = d ? plain(reading(d.view || d.prop)) : h.key;
      by = `by ${d?.kind === 'axiom' ? '<span class="st-kind">axiom</span> ' : ''}<button type="button" class="st-ref" data-key="${esc(h.key)}" title="${esc(h.key)}: ${esc(general)}">${esc(h.key.slice(h.key.lastIndexOf('.') + 1))}</button>`;
    } else if (h.k === 'var') by = `by assumption <code>${esc(h.name)}</code>`;
    if (!args.length) return `<div class="st-node">${line(phrase(n.prop), by)}</div>`;
    // The rule as "if …, then …", even when it ends in false, so that it lines up with the steps under it.
    const rule = (() => {
      try {
        const e = Unilog.syntax(h.prop);
        if (e.k !== 'imp') return phrase(h.prop);
        const prem = [];
        let c = e;
        while (c.k === 'imp' && prem.length < args.length) { prem.push(c.from); c = c.to; }
        return `<span class="kw">if</span> ${prem.map(wrap).join(' <span class="kw">and</span> ')}, <span class="kw">then</span> ${isFalse(c) ? '<span class="pv-false">⊥ false</span>' : words(c)}`;
      } catch { return phrase(h.prop); }
    })();
    return `<div class="st-node">${line(rule, by, ' st-rule')}<div class="st-args">${args.map((a) => steps(a, L, false)).join('')}</div>${so(n.prop === 'false' ? '<span class="pv-false">⊥ false</span>' : phrase(n.prop))}</div>`;
  }

  function atomsOf(e, out = new Set()) {
    if (e.k === 'atom') out.add(e.name);
    if (e.k === 'app') { atomsOf(e.fn, out); atomsOf(e.arg, out); }
    if (e.k === 'imp') { atomsOf(e.from, out); atomsOf(e.to, out); }
    if (e.k === 'lam') atomsOf(e.body, out);
    return out;
  }

  // ---------- Scopes ----------

  function inScope(d) {
    const s = state.scope;
    if (s.kind === 'module') return d.module === s.name || d.module.startsWith(`${s.name}.`);
    if (s.kind === 'package' || s.kind === 'browse') return pkgOf(d) === s.name;
    return true;
  }

  const dot = (n) => `<i class="dot" style="--c:${colorOf(n)}"></i>`;

  function renderScopes() {
    const L = state.loaded;
    const count = (f) => L.decls.filter(f).length;
    const s = state.scope;
    const on = (k, n) => (s.kind === k && (n === undefined || s.name === n) ? ' on' : '');
    const mineMods = Object.keys(state.files).map(moduleOfPath).sort();
    const deps = L.names.filter((n) => n !== MINE);
    const outside = sample.packages.map((p) => p.name).filter((n) => !L.names.includes(n));
    $('scopes').innerHTML =
      `<h3>Open belief sets</h3>` +
      state.open.map((r) => `<button type="button" data-ws="${esc(r)}" class="ws${r === MINE ? ' cur' : ''}"${r === MINE ? ' aria-current="true"' : ''}>${dot(r)}${esc(titleOf(r))} <span>${loadOf(r).decls.length}</span></button>`).join('') +
      `<button type="button" class="add" data-act="open-ws">+ Open or create</button>` +
      `<h3>In ${esc(titleOf(MINE))}</h3>` +
      `<button type="button" data-scope="all" class="${on('all')}">Complete belief set <span>${L.decls.length}</span></button>` +
      `<h3>This package</h3>` +
      mineMods.map((m) => `<button type="button" data-scope="module" data-name="${esc(m)}" class="${on('module', m)}">${dot(MINE)}${esc(m)} <span>${count((d) => d.module === m)}</span></button>`).join('') +
      (editable() ? `<button type="button" class="add" data-act="new-module">+ New module</button>` : '') +
      `<h3>Dependencies</h3>` +
      deps.map((n) => `<button type="button" data-scope="package" data-name="${esc(n)}" class="${on('package', n)}" title="${esc(cidOf(n))}">${dot(n)}${esc(titleOf(n))} <span>${count((d) => pkgOf(d) === n)}</span></button>`).join('') +
      `<h3>Pinned, outside the set</h3>` +
      outside.map((n) => `<button type="button" data-scope="browse" data-name="${esc(n)}" class="browse${on('browse', n)}" title="${esc(cidOf(n))}">${esc(titleOf(n))} <span>browse</span></button>`).join('');
  }

  function scopeTitle() {
    const s = state.scope;
    if (s.kind === 'all' && state.open.length > 1)
      return ['Open belief sets', `${state.open.length} belief sets side by side, each in a dashed box: a package and everything it depends on. You are working in ${titleOf(MINE)}: click another box's name, or a theorem in it, to work there.`];
    if (s.kind === 'all') return ['Complete belief set', `Everything ${titleOf(MINE)} holds: its own theorems, and everything in the packages it depends on.`];
    if (s.kind === 'module') {
      const pkgs = [...new Set(state.loaded.decls.filter((d) => underModule(d, s.name)).map(pkgOf))];
      const mods = new Set(state.loaded.decls.filter((d) => underModule(d, s.name)).map((d) => d.module));
      const what = mods.size === 1 && mods.has(s.name) ? 'A module' : `${mods.size} modules under this name`;
      return [s.name, pkgs.length === 1 && pkgs[0] === MINE ? `${what} of ${titleOf(MINE)}.` : `${what}, from ${pkgs.length === 1 ? 'one package' : `${pkgs.length} packages`}.`];
    }
    if (s.kind === 'package') return [titleOf(s.name), `A dependency, so all of it is in the set: deps/${cidOf(s.name)}`];
    return [titleOf(s.name), `Pinned on this computer (${cidOf(s.name)}) but not a dependency: nothing here is in the set.`];
  }

  function renderHead() {
    const [title, sub] = scopeTitle();
    $('scope-title').textContent = title;
    $('scope-sub').textContent = sub;
    const kinds = [['all', 'All'], ['axiom', 'Axioms'], ['inference', 'Inferences']];
    $('kinds').innerHTML = kinds.map(([k, l]) => `<button type="button" data-kind="${k}" class="${state.kindFilter === k ? 'on' : ''}">${l}</button>`).join('');
    for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === state.mode);
    $('stage').classList.toggle('off', state.mode !== 'graph');
    $('stage-hint').hidden = state.mode !== 'graph';
    $('cards').hidden = state.mode !== 'cards';
  }

  /** What the selected theorem rests on, and what uses it, transitively. */
  function related(L = currentLoad()) {
    const rel = new Map();
    const d = state.sel && L.byKey.get(state.sel);
    if (!d) return rel;
    const down = (k) => { for (const u of L.byKey.get(k)?.uses || []) if (!rel.has(u)) { rel.set(u, 'rests on'); down(u); } };
    const up = (k) => { for (const u of L.usedBy.get(k) || []) if (!rel.has(u)) { rel.set(u, 'uses it'); up(u); } };
    down(d.key);
    up(d.key);
    return rel;
  }

  // ---------- Theorems graph ----------

  const tgraph = new ForceGraph($('stage'), {
    linkDistance: 34, charge: 320, anchor: 0.2, collide: 16, labelRoom: 30,
    renderNode(g, n, make) {
      if (n.empty) {
        make('circle', { class: 'body', r: n.r }, g);
        make('text', { class: 'plus', y: 4.5 }, g).textContent = '+';
        make('text', { class: 'label', y: n.r + 14 }, g).textContent = 'no theorems yet';
        return;
      }
      const d = n.d;
      if (d.prop === 'false') {
        make('circle', { class: 'body', r: n.r }, g);
        make('text', { class: 'falsum', y: 5 }, g).textContent = '⊥';
      } else if (d.kind === 'axiom') make('circle', { class: 'body', r: n.r }, g);
      else {
        make('circle', { class: 'body', r: n.r - 1.5 }, g);
        make('text', { class: 'therefore', y: 4.5 }, g).textContent = '∴';
      }
      make('text', { class: 'label', y: n.r + 14 }, g).textContent = d.name;
    },
    onClick: graphClick,
    onGroupClick: groupClick,
    onHover: tip,
  });

  const radius = (d, L) => 9 + 2.4 * Math.sqrt((L.usedBy.get(d.key) || []).length);

  /**
   * A region for each module, nested by its dotted name: Ethics.Kant and Ethics.Core are circles inside an
   * Ethics circle. A name part with a single module under it, and no theorems of its own, is folded into that
   * module (Logic.Prelude is one circle). Returns the regions, and where each module's theorems gather.
   */
  function moduleRegions(decls, browse, owner = MINE, prefix = '', boxed = false, empties = []) {
    const pkgOfModule = new Map(decls.map((d) => [d.module, pkgOf(d)]));
    for (const m of empties) pkgOfModule.set(m, owner);
    const root = { path: '', kids: new Map(), mod: false };
    for (const m of pkgOfModule.keys()) {
      let t = root;
      m.split('.').forEach((part, i, parts) => {
        if (!t.kids.has(part)) t.kids.set(part, { path: parts.slice(0, i + 1).join('.'), kids: new Map(), mod: false });
        t = t.kids.get(part);
      });
      t.mod = true;
    }
    const fold = (t) => {
      const kids = [...t.kids.values()].map(fold);
      return !t.mod && kids.length === 1 && t.path ? kids[0] : { path: t.path, mod: t.mod, kids };
    };
    const top = fold(root).kids;
    const modsUnder = (t) => [...(t.mod ? [t.path] : []), ...t.kids.flatMap(modsUnder)];
    const groups = [];
    const anchors = new Map();
    const count = new Map();
    for (const d of decls) count.set(d.module, (count.get(d.module) || 0) + 1);
    const spread = (t) => (t.kids.length > 1 || t.mod ? 40 + 20 * t.kids.length : 0);
    // Roughly how big a region will be, so that regions start far enough apart.
    const size = (t) => {
      const own = 24 + 16 * Math.sqrt(t.mod ? count.get(t.path) || 0 : 0);
      return t.kids.length ? Math.max(own, spread(t) * 1.2 + Math.max(...t.kids.map(size)) + 20) : own;
    };
    const visit = (t, parent, x, y) => {
      const pkgs = new Set(modsUnder(t).map((m) => pkgOfModule.get(m)));
      const one = pkgs.size === 1 ? [...pkgs][0] : null;
      const mine = one === owner && !browse;
      groups.push({
        id: prefix + t.path, parent: parent ? prefix + parent.path : boxed ? `${prefix}#box` : undefined,
        label: (parent ? t.path.slice(parent.path.length + 1) : t.path) + (mine && !parent && !boxed ? ' · this package' : ''),
        style: `--c:${one ? colorOf(one) : 'var(--soft)'}`, cls: `${t.mod ? 'module' : 'ns'}${mine ? ' mine' : ''}`,
      });
      anchors.set(t.path, { x, y, s: 1 });
      const n = t.kids.length;
      const rr = spread(t);
      t.kids.forEach((k, i) => {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2 + 0.3;
        visit(k, t, x + rr * Math.cos(a) * 1.2, y + rr * Math.sin(a));
      });
    };
    // This package's modules in the middle, the rest around them.
    const isMine = (t) => !browse && modsUnder(t).every((m) => pkgOfModule.get(m) === owner);
    const centre = top.find(isMine) || (top.length === 1 ? top[0] : null);
    const ring = top.filter((t) => t !== centre);
    if (centre) visit(centre, null, 0, 0);
    const R = ring.length ? Math.max(200 + 40 * ring.length, (centre ? size(centre) : 0) + Math.max(...ring.map(size)) + 40) : 0;
    let halfW = centre ? size(centre) : 0, halfH = halfW;
    ring.forEach((t, i) => {
      const a = (i / ring.length) * 2 * Math.PI - Math.PI / 2 + (centre ? 0.5 : 0);
      const x = R * Math.cos(a) * 1.3, y = R * Math.sin(a);
      visit(t, null, x, y);
      halfW = Math.max(halfW, Math.abs(x) + size(t));
      halfH = Math.max(halfH, Math.abs(y) + size(t));
    });
    return { groups, anchors, halfW, halfH };
  }

  /**
   * The graph. In the complete view every open belief set is drawn, each in a dashed box, side by side: a theorem
   * two sets both hold is drawn in each. Narrower views show only the set being worked in.
   */
  function renderGraph(fit = false) {
    const browse = state.scope.kind === 'browse';
    const boxed = state.scope.kind === 'all';
    const roots = boxed ? state.open : [MINE];
    const nodes = [], links = [], groups = [], placed = [];
    state.shown = [];
    for (const r of roots) {
      const L = r === MINE ? currentLoad() : loadOf(r);
      const pre = `${r}::`;
      const core = L.decls.filter(r === MINE ? inScope : () => true);
      const ids = new Set(core.map((d) => d.key));
      // Theorems outside the scope that link to it come along, small, so the links have somewhere to go.
      const ghosts = new Set();
      for (const d of core) for (const k of [...d.uses, ...(L.usedBy.get(d.key) || [])]) if (!ids.has(k)) ghosts.add(k);
      const all = [...core, ...[...ghosts].map((k) => L.byKey.get(k)).filter(Boolean)];
      // Modules with no theorems yet still get a circle, with a placeholder in it.
      const s = state.scope;
      const empties = browse ? [] : modulesOf(r).filter((m) => !L.decls.some((d) => d.module === m) &&
        (s.kind === 'all' || (s.kind === 'module' && (m === s.name || m.startsWith(`${s.name}.`)))));
      const reg = moduleRegions(all, browse, r, pre, boxed, empties);
      const box = boxed && { id: `${pre}#box`, box: true, label: titleOf(r), style: `--c:${colorOf(r)}`, cls: `ws${r === MINE ? ' cur' : ''}` };
      if (box) groups.push(box);
      groups.push(...reg.groups);
      placed.push({ r, L, all, ghosts, empties, reg, box });
      state.shown.push({ r, L });
    }
    // Belief sets side by side, left to right, in the order they were opened.
    const gap = 180;
    let x = -(placed.reduce((a, p) => a + 2 * p.reg.halfW, 0) + gap * (placed.length - 1)) / 2;
    for (const { r, L, all, ghosts, empties, reg, box } of placed) {
      const off = x + reg.halfW;
      x += 2 * reg.halfW + gap;
      // A box's own anchors are relative to it (lx): the graph moves boxes so that they sit side by side.
      if (box) box.off = off;
      const anchor = (m) => { const a = reg.anchors.get(m); return { x: a.x + off, y: a.y, s: 1, lx: box ? a.x : undefined }; };
      for (const d of all) {
        const ghost = ghosts.has(d.key);
        const p = pkgOf(d);
        nodes.push({
          id: gid(d.key, r), d, ws: r, key: d.key, group: `${r}::${d.module}`, r: ghost ? 7 : radius(d, L), anchor: anchor(d.module), labelWidth: d.name.length * 7,
          cls: `t ${d.kind === 'axiom' ? 'ax' : 'inf'}${d.prop === 'false' ? ' contra' : ''}${p === r && !browse ? ' mine' : ''}${ghost ? ' ghost' : ''}${browse ? ' outside' : ''}`,
          style: `--c:${colorOf(p)}`,
          aria: `${d.prop === 'false' ? 'Contradiction' : d.kind === 'axiom' ? 'Axiom' : 'Inference'} ${d.name}: ${d.prop}${boxed && state.open.length > 1 ? `, in ${titleOf(r)}` : ''}`,
        });
      }
      for (const m of empties) {
        nodes.push({ id: gid(`+${m}`, r), empty: true, ws: r, module: m, group: `${r}::${m}`, r: 10, anchor: anchor(m), labelWidth: 100,
          cls: 'empty', style: `--c:${colorOf(r)}`, aria: `${m}: a module with no theorems yet` });
      }
      // Links across modules pull gently, so each module's theorems stay together in their region.
      const moduleOf = new Map(all.map((d) => [d.key, d.module]));
      for (const d of all) for (const u of d.uses) links.push({ source: gid(d.key, r), target: gid(u, r), strength: moduleOf.get(u) === d.module ? undefined : 0.03 });
    }
    tgraph.setData(nodes, links, groups, { fit });
    highlightGraph();
  }

  /** A click in the graph. A theorem in another box moves the work there, unless a theorem is being written. */
  function graphClick(id) {
    if (!id) return state.form ? null : select(null);
    const [r, key] = splitId(id);
    if (key.startsWith('+')) {
      if (state.form) return;
      activate(r);
      render();
      return selectModule(key.slice(1));
    }
    if (r === MINE) return pick(key);
    if (writing()) {
      // A theorem shown in another set can go in the proof only if this set holds it too.
      if (state.loaded.byKey.has(key)) return pick(key);
      $('f-status').className = 'status bad';
      $('f-status').textContent = `${key} isn't in ${titleOf(MINE)}'s belief set, so a proof there can't use it. Open it and use "Edit a copy" to write your own version.`;
      return;
    }
    if (state.form) return;
    activate(r);
    render();
    select(key);
  }

  function groupClick(id) {
    if (state.form) return;
    const [r, path] = splitId(id);
    if (path === '#box') {
      activate(r);
      state.sel = null;
      state.modSel = null;
      return render();
    }
    if (r !== MINE) { activate(r); render(); }
    selectModule(path);
  }

  function highlightGraph() {
    const L = currentLoad();
    const off = new Set();
    if (state.kindFilter !== 'all') for (const { r, L: l } of state.shown) for (const d of l.decls) if (d.kind !== state.kindFilter) off.add(gid(d.key, r));
    tgraph.markGroup(state.sel || !state.modSel ? null : gid(state.modSel));
    if (!state.sel && state.modSel) {
      // A module is selected: its theorems stay lit, and so does what they link to.
      const lit = new Set(L.decls.filter((d) => underModule(d, state.modSel)).map((d) => gid(d.key)));
      return tgraph.highlight('', lit, off);
    }
    const rel = new Set([...related(L).keys()].map((k) => gid(k)));
    // The same theorem in the other open sets lights up too: they hold it as well.
    if (state.sel) for (const { r, L: l } of state.shown) if (r !== MINE && l.byKey.has(state.sel)) rel.add(gid(state.sel, r));
    tgraph.highlight(state.sel ? gid(state.sel) : null, rel, off);
  }

  function tip(n, e) {
    const t = $('tip');
    if (!n) { t.hidden = true; return; }
    if (n.pkg) t.innerHTML = `<b>${esc(modulesOf(n.id).join(', '))}</b><small>${n.count} theorems · ${esc(n.status)} · ${esc(isLocal(n.id) ? 'not published' : cidOf(n.id))}</small>`;
    else if (n.empty) t.innerHTML = `<b>${esc(n.module)}</b><small>A module of ${esc(titleOf(n.ws))} with no theorems yet. Click to see it.</small>`;
    else {
      const d = n.d;
      const usable = n.ws === MINE || state.loaded.byKey.has(n.key);
      t.innerHTML = `<b>${reading(d.view || d.prop)}</b>${d.desc ? `<p>${esc(d.desc)}</p>` : ''}<small>${d.prop === 'false' ? 'Contradiction' : d.kind === 'axiom' ? 'Axiom' : '∴ Inference'} · ${esc(d.key)}${state.open.length > 1 ? ` · in ${esc(titleOf(n.ws))}` : ''}</small>` +
        (writing() ? (usable ? `<em>Click to use it in the proof</em>` : `<em>Not in ${esc(titleOf(MINE))}'s belief set</em>`) : '');
    }
    t.hidden = false;
    let x = e.clientX, y = e.clientY;
    if (x === undefined) { const r = e.target.getBoundingClientRect(); x = r.right; y = r.bottom; }
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`;
    t.style.top = `${y + 16 + h > innerHeight ? y - h - 12 : y + 16}px`;
  }

  // ---------- Cards ----------

  function renderCards() {
    const L = currentLoad();
    const browse = state.scope.kind === 'browse';
    let list = L.decls.filter(inScope);
    if (state.kindFilter !== 'all') list = list.filter((d) => d.kind === state.kindFilter);
    const groups = new Map();
    for (const d of list) (groups.get(d.module) || groups.set(d.module, []).get(d.module)).push(d);
    const mineFirst = (m) => (pkgOf(groups.get(m)[0]) === MINE ? 0 : 1);
    const order = [...groups.keys()].sort((a, b) => mineFirst(a) - mineFirst(b) || a.localeCompare(b));
    const rel = related(L);
    $('cards').className = state.sel && !browse ? 'dim' : '';
    $('cards').innerHTML =
      (order.length === 0 ? `<p class="empty">Nothing here yet.</p>` : '') +
      order.map((m) => {
        const ds = groups.get(m);
        const pkg = pkgOf(ds[0]);
        const where = pkg === MINE ? MINE : `${browse ? 'pinned' : 'deps'}/${shortCid(pkg)}`;
        return `<section class="mod"><div class="mod-head">${dot(pkg)}<b>${esc(m)}</b><span>${esc(where)}</span></div><div class="grid">` +
          ds.map((d) => card(d, browse, rel)).join('') + `</div></section>`;
      }).join('');
  }

  function card(d, browse, rel) {
    const cls = browse ? 'browse' : d.kind === 'axiom' ? 'ax' : 'inf';
    const kind = browse ? `Outside the set · ${d.kind}` : d.kind === 'axiom' ? 'Axiom' : `∴ Inference · rests on ${d.restsOn.length}`;
    const r = rel.get(d.key);
    return `<button type="button" class="card ${cls}${state.sel === d.key ? ' sel' : ''}${r ? ' rel' : ''}" style="--c:${colorOf(pkgOf(d))}" data-key="${esc(d.key)}"${r ? ` data-rel="${r}"` : ''}>` +
      `<span class="kind">${esc(kind)}</span><span class="say">${reading(d.view || d.prop)}</span>` +
      (d.desc ? `<span class="desc">${esc(d.desc)}</span>` : '') + `<span class="nm">${esc(d.name)}</span></button>`;
  }

  // ---------- Side panel: a module ----------

  const underModule = (d, m) => d.module === m || d.module.startsWith(`${m}.`);

  function selectModule(m) {
    state.modSel = state.modSel === m && !state.sel ? null : m;
    state.sel = null;
    highlightGraph();
    renderSide();
  }

  /** A module, or a name part like Ethics with modules under it: where it comes from, what it imports, its theorems. */
  function renderModuleSide(m) {
    const L = currentLoad();
    const decls = L.decls.filter((d) => underModule(d, m));
    const mods = [...new Set(decls.map((d) => d.module))].sort();
    const own = decls.filter((d) => d.module === m);
    const mineFile = state.scope.kind !== 'browse' && fileOfModule(m);
    const isModule = own.length > 0 || (mods.length === 1 && mods[0] === m) || !!mineFile;
    const pkgs = decls.length ? [...new Set(decls.map(pkgOf))] : [MINE];
    const ax = decls.filter((d) => d.kind === 'axiom').length;
    const pkgLine = (p) => `${dot(p)}${p === MINE ? `${esc(titleOf(MINE))} (this package)` : isLocal(p) ? esc(p) : `<code>${esc(shortCid(p))}</code>`}`;
    const link = (d) => `<li><button type="button" data-key="${esc(d.key)}">${dot(pkgOf(d))}<span>${reading(d.view || d.prop)}<small>${esc(d.name)}${d.kind === 'axiom' ? '' : ' · ∴'}</small></span></button></li>`;
    let body = '';
    if (isModule) {
      const d0 = own[0] || decls[0];
      const file = d0 ? d0.file : `${base(MINE)}/${mineFile}`;
      const text = L.files[file];
      const lines = text.split('\n');
      const head = [];
      for (const l of lines) { if (/^\s*#/.test(l)) head.push(l.replace(/^\s*# ?/, '')); else if (l.trim()) break; else if (head.length) head.push(''); }
      // The comment at the top of the file describes the module, unless it is the first theorem's description.
      const firstDesc = own.length ? own.reduce((a, b) => (a.line < b.line ? a : b)).desc : '';
      const about = head.join('\n').trim();
      const imports = importsOf(text);
      const importedBy = [...new Set(L.decls.filter((d) => importsOf(L.files[d.file]).includes(m)).map((d) => d.module))];
      const modBtn = (x) => `<button type="button" class="chip" data-module="${esc(x)}">${esc(x)}</button>`;
      body =
        (about && about !== firstDesc ? `<p class="desc">${esc(about)}</p>` : '') +
        `<dl class="facts"><dt>Package</dt><dd>${pkgs.map(pkgLine).join('<br>')}</dd><dt>File</dt><dd><code>${esc(relFile(file))}</code></dd>` +
        `<dt>Axioms</dt><dd>${ax}</dd><dt>Inferences</dt><dd>${decls.length - ax}</dd></dl>` +
        `<h3>Imports</h3>${imports.length ? `<div class="chips">${imports.map(modBtn).join('')}</div>` : '<p class="note">Nothing.</p>'}` +
        `<h3>Imported by</h3>${importedBy.length ? `<div class="chips">${importedBy.map(modBtn).join('')}</div>` : '<p class="note">No module in what is loaded.</p>'}`;
    } else {
      body =
        `<p class="note">Not a module itself: a name that ${mods.length} modules share. Modules with one name can come from different packages.</p>` +
        `<dl class="facts"><dt>Modules</dt><dd><div class="chips">${mods.map((x) => `<button type="button" class="chip" data-module="${esc(x)}">${esc(x.slice(m.length + 1))}</button>`).join('')}</div></dd>` +
        `<dt>Packages</dt><dd>${pkgs.map(pkgLine).join('<br>')}</dd><dt>Axioms</dt><dd>${ax}</dd><dt>Inferences</dt><dd>${decls.length - ax}</dd></dl>`;
    }
    const mineModule = isModule && pkgs.length === 1 && pkgs[0] === MINE && state.scope.kind !== 'browse' && editable();
    $('side').innerHTML =
      `<div class="side-head"><span class="badge mod">${isModule ? 'Module' : 'Modules'}</span><span class="grow"></span>` +
      `<button type="button" class="x" data-act="close" aria-label="Close">×</button></div>` +
      `<h2><code class="modname">${esc(m)}</code></h2>` + body +
      `<div class="btn-row">${state.scope.kind === 'module' && state.scope.name === m ? '' : `<button type="button" class="primary" data-act="scope-module" data-name="${esc(m)}">Show only ${isModule ? 'this module' : 'these modules'}</button>`}` +
      (mineModule ? `<button type="button" class="ghost" data-act="new-in" data-name="${esc(m)}">+ New theorem here</button>` : '') + `</div>` +
      `<h3>${decls.length} theorem${decls.length === 1 ? '' : 's'}</h3><ul class="links">${decls.map(link).join('')}</ul>`;
  }

  // ---------- New module ----------

  /** Adding a module to this package: a new file, named by its module name, with an optional description. */
  function openModuleForm() {
    state.form = { mode: 'module' };
    if (state.view !== 'beliefs') setView('beliefs');
    const ns = locals.get(MINE).namespace;
    $('side').innerHTML = `<form id="form" autocomplete="off" spellcheck="false">
      <div class="side-head"><h2>New module in ${esc(titleOf(MINE))}</h2><button type="button" class="x" data-act="cancel" aria-label="Close">×</button></div>
      <p class="tipline">A module is one Unilog file in this package. Theorems go in modules, and a module can import others.</p>
      <label for="m-name">Name</label>
      <input id="m-name" value="${esc(ns)}.">
      <p class="reading" id="m-file"></p>
      <label for="m-desc">Description <span>optional, kept as a comment at the top of the file</span></label>
      <textarea id="m-desc" rows="3" placeholder="What this module is for"></textarea>
      <p class="status" id="m-status" aria-live="polite"></p>
      <div class="actions"><button type="button" class="ghost" data-act="cancel">Cancel</button>
        <button type="submit" class="primary" id="m-add" disabled>Add module</button></div>
    </form>`;
    $('form').addEventListener('input', checkModuleForm);
    $('form').addEventListener('submit', (e) => { e.preventDefault(); addModule(); });
    document.body.classList.add('composing');
    checkModuleForm();
    const i = $('m-name');
    i.focus();
    i.selectionStart = i.selectionEnd = i.value.length;
  }

  let moduleDraft = null;
  function checkModuleForm() {
    const name = $('m-name').value.trim();
    const ns = locals.get(MINE).namespace;
    const st = $('m-status');
    const set = (cls, text) => { st.className = `status ${cls}`; st.textContent = text; };
    moduleDraft = null;
    $('m-add').disabled = true;
    const parts = name.split('.');
    const file = `${parts.join('/')}.ul`;
    $('m-file').textContent = parts.every((p) => p) ? `File: ${file}` : '';
    if (!name || name === `${ns}.`) return set('', `Give it a name, such as ${ns}.Stances.`);
    const bad = parts.find((p) => !/^[A-Za-z0-9_']+$/.test(p));
    if (bad !== undefined) return set('bad', bad ? `'${bad}' can't be part of a module name: use letters, digits, _ and ', with dots between parts.` : 'A module name has no empty parts: no dot at the start or end, and no two dots together.');
    const taken = Object.keys(state.files).includes(file) || state.loaded.decls.some((d) => d.module === name);
    if (taken) return set('bad', `There is already a module ${name}.`);
    const desc = $('m-desc').value.trim();
    const text = desc ? `${desc.split('\n').map((l) => `# ${l.trim()}`.trimEnd()).join('\n')}\n` : '';
    const L = check(file, text);
    if (L.problems.length) return set('bad', clean(L.problems[0].message));
    moduleDraft = { name, file, text };
    $('m-add').disabled = false;
    set('ok', parts[0] === ns ? 'Ready.' : `Ready. Modules in this package usually start with ${ns}, so that their names can't clash with modules in other packages.`);
  }

  function addModule() {
    if (!moduleDraft) return;
    const { name, file, text } = moduleDraft;
    state.files[file] = text;
    persist();
    reload();
    state.form = null;
    moduleDraft = null;
    document.body.classList.remove('composing');
    state.sel = null;
    state.modSel = name;
    state.lastModule = name;
    render();
  }

  // ---------- Side panel: a theorem ----------

  function renderSide() {
    if (state.form) return; // the form stays as it is while it is open
    $('side').scrollTop = 0;
    if (!state.sel && state.modSel) return renderModuleSide(state.modSel);
    const L = currentLoad();
    const d = state.sel && L.byKey.get(state.sel);
    if (!d) return renderSetSide();
    const browse = state.scope.kind === 'browse';
    const pkg = pkgOf(d);
    const mine = pkg === MINE && !browse && editable();
    const contra = d.prop === 'false';
    // Where a copy, or a refutation, can go: the person's own packages that are open.
    const targets = state.open.filter(isLocal);
    const link = (k) => {
      const x = L.byKey.get(k);
      return `<li><button type="button" data-key="${esc(k)}">${x ? dot(pkgOf(x)) : ''}<span>${x ? reading(x.view || x.prop) : esc(k)}<small>${esc(k)}</small></span></button></li>`;
    };
    const rests = d.restsOn.filter((k) => k !== d.key);
    const usedBy = L.usedBy.get(d.key) || [];
    const source = (d.desc ? `${d.desc.split('\n').map((l) => `# ${l}`.trimEnd()).join('\n')}\n` : '') + d.src;
    const written = d.parts?.prop;
    const proof = d.parts ? d.parts.proof : d.kind === 'inference' ? d.src : '';
    const box = (label, code, note = '') => `<h3>${label}</h3><div class="formal"><code>${esc(code)}</code><button type="button" data-copy="${esc(code)}">Copy</button></div>${note}`;
    $('side').innerHTML =
      `<div class="side-head"><span class="badge ${contra ? 'contra' : browse ? 'browse' : d.kind === 'axiom' ? 'ax' : 'inf'}" style="--c:${colorOf(pkg)}">${browse ? 'Outside the set · ' : ''}${contra ? '⊥ Contradiction' : d.kind === 'axiom' ? 'Axiom' : '∴ Inference'}</span>` +
      `<span class="grow"></span>${mine ? `<button type="button" class="ghost small" data-act="edit">Edit</button>` : ''}` +
      `<button type="button" class="x" data-act="close" aria-label="Close">×</button></div>` +
      statement(d) +
      (d.desc ? `<p class="desc">${esc(d.desc)}</p>` : '') +
      (contra && !browse ? refuteSection(d, L, rests, targets) : '') +
      (d.proof ? `<h3>Proof, step by step</h3><div class="steps">${steps(d.proof, L)}</div>` : '') +
      box('Proposition', written || d.prop, written ? '' : `<p class="note">Not written in the file: Unilog works it out from the proof.</p>`) +
      (d.kind === 'inference' ? box('Proof', proof) : '') +
      `<div class="btn-row">${mine ? `<button type="button" class="primary" data-act="edit">Edit theorem</button>` : ''}` +
      `<button type="button" class="ghost" data-copy="${esc(source)}">Copy source</button>` +
      (mine ? '' : targets.map((t) => `<button type="button" class="ghost" data-act="copy-in" data-ws="${esc(t)}">Edit a copy in ${esc(titleOf(t))}</button>`).join('')) + `</div>` +
      (mine ? '' : `<p class="note">${browse ? 'It is in a package outside the set.' : isLocal(pkg) ? '' : 'It is in a published package, fixed by its CID, so it can\'t be changed.'}${targets.length ? ` <b>Edit a copy</b> starts a new theorem from it in an open belief set.` : ''}</p>`) +
      `<h3>About</h3>` +
      `<dl class="facts"><dt>Name</dt><dd><code>${esc(d.name)}</code></dd><dt>Module</dt><dd>${esc(d.module)}</dd>` +
      `<dt>Package</dt><dd>${dot(pkg)}${isLocal(pkg) ? `${esc(pkg)}${mine ? ' (this package)' : ''}` : `<code>${esc(shortCid(pkg))}</code>`}</dd><dt>File</dt><dd><code>${esc(relFile(d.file))}:${d.line}</code></dd></dl>` +
      (d.kind === 'axiom' ? `<p class="note">Stated without proof.${browse ? '' : ' It is in the set because its package is.'}</p>` :
        `<h3>Rests on ${rests.length} axiom${rests.length === 1 ? '' : 's'}</h3><ul class="links">${rests.map(link).join('')}</ul>`) +
      `<h3>Used by ${usedBy.length}</h3>` + (usedBy.length ? `<ul class="links">${usedBy.map(link).join('')}</ul>` : `<p class="note">Nothing uses it yet.</p>`) +
      '';
  }

  /** The belief set being worked in, when nothing in it is selected. */
  function renderSetSide() {
    const r = MINE, L = state.loaded, all = L.decls;
    const ax = all.filter((x) => x.kind === 'axiom').length;
    const own = all.filter((d) => pkgOf(d) === r).length;
    const contras = all.filter((d) => d.prop === 'false');
    const l = locals.get(r);
    const link = (d) => `<li><button type="button" data-key="${esc(d.key)}">${dot(pkgOf(d))}<span>${esc(d.name)}<small>${esc(d.key)} · rests on ${d.restsOn.length} axiom${d.restsOn.length === 1 ? '' : 's'}</small></span></button></li>`;
    $('side').innerHTML =
      `<div class="side-head"><span class="badge root" style="--c:${colorOf(r)}">Belief set</span><span class="grow"></span></div>` +
      `<h2>${esc(titleOf(r))}</h2>` +
      `<p class="note">A package folder on this computer, which Revival shows and writes to. Everything in it, and in every package it depends on, is in the set.</p>` +
      `<dl class="facts"><dt>Folder</dt><dd><code>${esc(r)}/</code></dd>${l ? `<dt>Namespace</dt><dd>${esc(l.namespace)}</dd>` : ''}` +
      `<dt>Theorems</dt><dd>${all.length}: ${own} in this package, ${all.length - own} from its dependencies</dd>` +
      `<dt>Axioms</dt><dd>${ax}: stated without proof</dd><dt>Inferences</dt><dd>${all.length - ax}: proved from others</dd>` +
      `<dt>Depends on</dt><dd>${depsOf(r).map((m) => esc(titleOf(m))).join('; ') || 'nothing'}</dd></dl>` +
      `<div class="legend"><span><svg viewBox="-10 -10 20 20"><circle r="8" class="lg-ax"/></svg>Axiom</span><span><svg viewBox="-10 -10 20 20"><circle r="7" class="lg-inf"/><text y="3.5">∴</text></svg>Inference</span><span><svg viewBox="-10 -10 20 20"><circle r="8" class="lg-contra"/><text y="3.5">⊥</text></svg>Contradiction</span></div>` +
      (contras.length
        ? `<h3>${contras.length === 1 ? 'A contradiction' : `${contras.length} contradictions`}</h3><p class="note">This set proves <b>false</b>: the beliefs ${contras.length === 1 ? 'it rests' : 'they rest'} on can't all be true together. Click one to see which, and to keep a refutation in another open set.</p><ul class="links">${contras.map(link).join('')}</ul>`
        : `<p class="note">No theorem in it proves <b>false</b>.</p>`) +
      `<div class="btn-row"><button class="primary" type="button" data-act="new">+ New theorem</button>` +

      (state.open.length > 1 ? `<button class="ghost" type="button" data-act="close-ws" data-ws="${esc(r)}">Close this belief set</button>` : '') + `</div>` +
      `<p class="note">Click a theorem to see what it rests on, what uses it, and its source.${l ? ' A theorem in this package can be edited there.' : ''} Unilog decides which kind each one is: a theorem with no proof is an axiom.</p>`;
  }

  /** On a contradiction: what keeping a refutation of it in each of the person's open packages would say. */
  function refuteSection(d, S, rests, targets) {
    const R = refutation(d, S);
    const intro = `<p class="note contra-note">This set proves <b>false</b>, so the ${rests.length} axiom${rests.length === 1 ? '' : 's'} it rests on can't all be true together. ` +
      `Any belief set can keep that as one theorem: <i>if all of these, then false</i>. It is true by logic alone, so keeping it believes none of them, and needs no import or dependency.</p>`;
    const premises = `<ol class="premises">${R.hyps.map((k) => `<li>${reading(S.byKey.get(k).view || S.byKey.get(k).prop)}<small>${esc(k)}</small></li>`).join('')}</ol>`;
    const others = targets.filter((t) => t !== MINE);
    const buttons = others.map((t) => `<button type="button" class="primary small" data-act="refute" data-ws="${esc(t)}">Keep it in ${esc(titleOf(t))}</button>`).join('');
    return intro + `<div class="refute"><span>These can't all be true:</span>${premises}` +
      (others.length ? `<div class="btn-row">${buttons}</div>` : `<p class="note">Open another package folder beside this one to keep it there.</p>`) + `</div>`;
  }

  /**
   * A contradiction as one theorem that rests on nothing: every axiom the contradiction rests on becomes a premise
   * (an assumption), and every inference it goes through is written out in full, down to those axioms. It proves
   * "(A1) => ... => (An) => false": constructively, that A1..An can't all be true. It is true by logic alone, so
   * keeping it adopts none of the Ai, and it needs no import. With one premise, it is "not A1".
   */
  function refutation(d, S) {
    const hyps = new Map(); // key -> the assumption's name
    const params = new Set();
    const conv = (p) => {
      if (p.k === 'use') return expand(p.key);
      if (p.k === 'var') return p;
      if (p.k === 'app') return { k: 'app', fn: conv(p.fn), arg: conv(p.arg) };
      params.add(p.param);
      return { k: 'lam', param: p.param, body: conv(p.body) };
    };
    const expand = (key) => {
      const x = S.byKey.get(key);
      if (x.kind === 'axiom' || !x.proof) { hyps.set(key, null); return { k: 'h', key }; }
      return conv(x.proof);
    };
    const body = expand(d.key);
    for (const key of hyps.keys()) {
      const nm = S.byKey.get(key).name;
      let n = /^[a-z]/.test(nm) ? nm[0].toUpperCase() + nm.slice(1) : `H${nm}`;
      while (params.has(n) || [...hyps.values()].includes(n)) n += "'";
      hyps.set(key, n);
    }
    const pr = (n) => {
      if (n.k === 'h') return hyps.get(n.key);
      if (n.k === 'var') return n.name;
      if (n.k === 'lam') { const ps = []; let b = n; while (b.k === 'lam') { ps.push(b.param); b = b.body; } return `\\${ps.join(' ')}. ${pr(b)}`; }
      const fn = n.fn.k === 'lam' ? `(${pr(n.fn)})` : pr(n.fn);
      const arg = n.arg.k === 'app' || n.arg.k === 'lam' ? `(${pr(n.arg)})` : pr(n.arg);
      return `${fn} ${arg}`;
    };
    const keys = [...hyps.keys()];
    const premise = (k) => { const p = S.byKey.get(k).prop; return /=>|\\/.test(p) ? `(${p})` : p; };
    return {
      hyps: keys,
      prop: [...keys.map(premise), 'false'].join(' => '),
      proof: (keys.length ? `\\${keys.map((k) => hyps.get(k)).join(' ')}. ` : '') + pr(body),
    };
  }

  /** Keeps a refutation of the selected contradiction in belief set t: opens New theorem there, filled in. */
  function keepRefutation(t) {
    const S = currentLoad(), src = MINE;
    const d = S.byKey.get(state.sel);
    const R = refutation(d, S);
    activate(t);
    render();
    const mods = modulesOf(t);
    const tm = mods.includes(state.lastModule) ? state.lastModule : mods[0];
    const pkgs = [...new Set(R.hyps.map((k) => pkgOf(S.byKey.get(k))))].map((p) => isLocal(p) ? p : `${modulesOf(p).join(', ')} (${cidOf(p)})`);
    const one = R.hyps.length === 1;
    const name = one ? `not_${S.byKey.get(R.hyps[0]).name}` : `${d.name}_refuted`;
    const desc = one
      ? `${S.byKey.get(R.hyps[0]).key}, from ${pkgs[0]}, is false: on its own it proves false (${d.key}, in ${titleOf(src)}).`
      : `These ${R.hyps.length} beliefs can't all be true: together they prove false (${d.key}, in ${titleOf(src)}). They come from ${pkgs.join(', ')}.`;
    openForm('new', { name, parts: { prop: R.prop, proof: R.proof }, prop: R.prop, desc }, tm);
  }

  /** What a theorem says, laid out. */
  function statement(d) {
    let e;
    const prop = d.view || d.prop;
    try { e = Unilog.syntax(prop); } catch { return `<h2>${esc(prop)}</h2>`; }
    const sentence = reading(prop);
    if (simple(e) || (e.k === 'imp' && isFalse(e.to) && simple(e.from))) return `<h2>${sentence}</h2>`;
    // The proof's own names for the antecedents, when it starts by assuming them.
    const names = [];
    for (let p = d.proof; p?.k === 'lam'; p = p.body) names.push(p.param);
    return `<h2 class="vh">${esc(plain(sentence))}</h2><div class="pretty">${layout(e, e.k === 'imp' ? names : [])}</div>`;
  }

  // ---------- Writing a theorem: new, or editing one ----------

  const fileOfModule = (mod) => Object.keys(state.files).find((f) => moduleOfPath(f) === mod);

  /** New theorem, in the set being worked in (or, when browsing outside every set, in the first open one). */
  function openNew() {
    if (!editable()) {
      const t = state.open.find(isLocal) || FIRST;
      loadOf(t);
      activate(t);
      render();
    }
    openForm('new');
  }

  function openForm(mode, from, inModule) {
    const d = mode === 'edit' ? state.loaded.byKey.get(state.sel) : null;
    if (mode === 'edit' && !d?.parts) {
      alert('This theorem shares its lines with another, so Revival cannot edit it on its own. Edit the file in a text editor.');
      return;
    }
    state.form = { mode, key: d?.key };
    if (state.view !== 'beliefs') setView('beliefs');
    const mods = Object.keys(state.files).map(moduleOfPath);
    const selMod = state.sel && state.loaded.byKey.get(state.sel)?.module;
    // It goes where the person is looking: the module they picked, are viewing, or last added to.
    const prefer = [inModule, state.modSel, state.scope.kind === 'module' && state.scope.name, selMod, state.lastModule].find((m) => m && mods.includes(m));
    const curMod = d ? d.module : prefer || mods[0];
    $('side').innerHTML = `<form id="form" autocomplete="off" spellcheck="false">
      <div class="side-head"><h2>${mode === 'new' ? `New theorem in ${esc(titleOf(MINE))}` : 'Edit theorem'}</h2><button type="button" class="x" data-act="cancel" aria-label="Close">×</button></div>
      <p class="tipline">The graph stays live while you write: click a theorem in it to put its name in the proof.</p>
      <label for="f-name">Name</label>
      <input id="f-name" placeholder="lying_harms_trust">
      <label for="f-prop">Proposition <span>what it claims. Given a proof, Unilog can work it out.</span></label>
      <input id="f-prop" placeholder="\\X. lies X => harms_trust X">
      <div class="ins-row"><button type="button" data-ins="\\X. ">for every X</button><button type="button" data-ins=" => ">if … then</button><button type="button" data-ins=" => false">not</button></div>
      <p class="reading" id="f-reading"></p>
      <div id="f-infer"></div>
      <label for="f-proof">Proof <span>leave empty for an axiom</span></label>
      <textarea id="f-proof" rows="2" placeholder="Empty: an axiom"></textarea>
      <div id="f-imports"></div>
      <label for="f-desc">Description <span>optional, kept as a comment above it</span></label>
      <textarea id="f-desc" rows="2" placeholder="What it means, in your words"></textarea>
      <label for="f-module">Module</label>
      ${mode === 'new' ? `<select id="f-module">${mods.map((m) => `<option${m === curMod ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>` : `<p class="fixed" id="f-module" data-value="${esc(d.module)}">${esc(d.module)} <span>${esc(localPath(d.file))}</span></p>`}
      <div id="f-symbols"></div>
      <p class="status" id="f-status" aria-live="polite"></p>
      <details class="gen"><summary>Source Revival will write</summary><pre class="src" id="f-src"></pre></details>
      <div class="actions">${mode === 'edit' ? '<button type="button" class="ghost danger" data-act="delete">Delete</button><span class="grow"></span>' : ''}
        <button type="button" class="ghost" data-act="cancel">Cancel</button>
        <button type="submit" class="primary" id="f-add" disabled>${mode === 'new' ? 'Add theorem' : 'Save'}</button></div>
    </form>`;
    if (d) {
      $('f-name').value = d.name;
      $('f-prop').value = d.parts.prop;
      $('f-proof').value = d.parts.proof;
      $('f-desc').value = d.desc;
    }
    if (from) {
      // A copy of a theorem from another package, to change here. Its proof may need that module imported.
      $('f-name').value = state.loaded.byKey.has(`${formModule()}.${from.name}`) ? `my_${from.name}` : from.name;
      $('f-prop').value = from.parts?.prop || from.prop;
      $('f-proof').value = from.parts?.proof || '';
      $('f-desc').value = from.desc;
    }
    $('form').addEventListener('input', checkForm);
    $('form').addEventListener('submit', (e) => { e.preventDefault(); saveForm(); });
    document.body.classList.add('composing');
    checkForm();
    $('f-name').focus();
  }

  function closeForm() {
    state.form = null;
    draft = null;
    document.body.classList.remove('composing');
    renderSide();
  }

  const formModule = () => $('f-module').value ?? $('f-module').dataset.value;
  function declText(name, prop, proof, desc) {
    const lines = desc.trim() ? desc.trim().split('\n').map((l) => `# ${l.trim()}`.trimEnd()) : [];
    lines.push(prop && proof ? `${name} : ${prop} = ${proof};` : prop ? `${name} : ${prop};` : `${name} = ${proof};`);
    return lines.join('\n');
  }

  /** The file with the theorem being edited replaced by `text` (or removed, for null), or with `text` added at the end. */
  function withDecl(file, text) {
    const cur = state.files[file];
    if (state.form.mode === 'edit') {
      const d = state.loaded.byKey.get(state.form.key);
      const lines = cur.split('\n');
      if (text === null) {
        lines.splice(d.top, d.end - d.top + 1);
        if (d.top > 0 && lines[d.top - 1].trim() === '' && (lines[d.top] ?? '').trim() === '') lines.splice(d.top - 1, 1);
      } else lines.splice(d.top, d.end - d.top + 1, ...text.split('\n'));
      return lines.join('\n');
    }
    return cur.replace(/\s*$/, '\n') + (text.startsWith('#') ? '\n' : '') + text + '\n';
  }

  const check = (file, text) => loadTree(MINE, { ...state.files, [file]: text });

  function checkForm() {
    const name = $('f-name').value.trim(), prop = $('f-prop').value.trim(), proof = $('f-proof').value.trim(), desc = $('f-desc').value;
    const mod = formModule();
    const file = fileOfModule(mod);
    const st = $('f-status');
    draft = null;
    $('f-add').disabled = true;
    $('f-reading').innerHTML = prop ? reading(prop) : '';
    $('f-symbols').innerHTML = '';
    $('f-infer').innerHTML = '';
    $('f-imports').innerHTML = '';
    $('f-src').textContent = name && (prop || proof) ? declText(name, prop, proof, desc) : '';
    const set = (cls, text) => { st.className = `status ${cls}`; st.textContent = text; };
    if (!name && !prop && !proof) return set('', 'Give it a name, then a proposition, a proof, or both. Unilog checks it as you type.');
    if (!/^[a-z0-9][A-Za-z0-9_']*$/.test(name)) return set('bad', 'A name starts with a lowercase letter or a digit, then letters, digits, _ or \'.');
    const key = `${mod}.${name}`;
    if (key !== state.form.key && state.loaded.byKey.has(key)) return set('bad', `${mod} already has a theorem named ${name}.`);
    if (!prop && !proof) return set('', 'Now the proposition, or a proof for Unilog to work it out from.');
    if (prop) {
      const perr = Unilog.propositionError(prop);
      if (perr) return set('bad', perr.replace(/^<query>:/, 'At '));
      symbols(prop);
    }
    const text = withDecl(file, declText(name, prop, proof, desc));
    const L = check(file, text);
    const err = L.problems[0];
    if (err) {
      set('bad', clean(err.message));
      if (proof) {
        suggestImports(proof, file, mod);
        if (prop) {
          // The proof may check on its own and prove something other than what was written.
          const alt = check(file, withDecl(file, declText(name, '', proof, desc)));
          const p = !alt.problems.length && alt.byKey.get(key)?.prop;
          if (p) inferred(p, 'The proof checks, but it proves something else:', 'Use that instead');
        }
      }
      return;
    }
    const d = L.byKey.get(key);
    draft = { file, text, key };
    $('f-add').disabled = false;
    if (!prop) {
      inferred(d.prop, 'Unilog works out that it proves:', 'Fill it in');
      symbols(d.prop);
    }
    if (d.kind === 'axiom') set('ok', 'Unilog: an axiom. It has no proof, so it is held without argument.');
    else if (!d.restsOn.length) set('ok', 'Unilog: an inference that rests on no axioms. It is true by logic alone, whatever anyone believes.');
    else set('ok', `Unilog: an inference. The proof checks, and it rests on ${d.restsOn.length} axiom${d.restsOn.length === 1 ? '' : 's'}: ${d.restsOn.join(', ')}.`);
  }

  function inferred(prop, label, button) {
    $('f-infer').innerHTML = `<div class="infer"><span>${esc(label)}</span><b>${reading(prop)}</b><code>${esc(prop)}</code>` +
      `<button type="button" class="ghost small" data-fill="${esc(prop)}">${esc(button)}</button></div>`;
  }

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
  function symbols(prop) {
    const known = knownAtoms();
    let atoms;
    try { atoms = [...atomsOf(Unilog.syntax(prop))]; } catch { return; }
    $('f-symbols').innerHTML = atoms.map((a) => {
      if (known.has(a)) return `<span>${esc(a)} · in ${known.get(a)}</span>`;
      const near = [...known.keys()].find((k) => dist(k, a) <= 2 && k !== a);
      return `<span class="new">${esc(a)} · new${near ? `: did you mean ${esc(near)}?` : ', used nowhere else'}</span>`;
    }).join('');
  }

  const importsOf = (text) => [...text.matchAll(/^\s*import\s+([\w.]+)\s*;/gm)].map((m) => m[1]);

  /** Modules the proof names but the module being written in doesn't import, each with a button to import it. */
  function suggestImports(proof, file, mod) {
    const L = state.loaded;
    const imported = new Set([mod, ...importsOf(state.files[file])]);
    const modules = new Set(L.decls.map((d) => d.module));
    const want = new Map(); // module -> the names that need it
    const need = (m, tok) => (want.get(m) || want.set(m, new Set()).get(m)).add(tok);
    for (const tok of proof.match(/[A-Za-z0-9_'.]+/g) || []) {
      const parts = tok.split('.');
      if (parts.length > 1) {
        const m = parts.slice(0, -1).join('.');
        if (modules.has(m) && !imported.has(m)) need(m, tok);
        continue;
      }
      const has = L.decls.filter((d) => d.name === tok);
      if (has.length && !has.some((d) => imported.has(d.module))) for (const d of has) need(d.module, tok);
    }
    $('f-imports').innerHTML = [...want].map(([m, names]) =>
      `<div class="imp"><span><code>${esc([...names].join(', '))}</code> is in <b>${esc(m)}</b>, which ${esc(mod)} doesn't import.</span>` +
      `<button type="button" class="ghost small" data-import="${esc(m)}">Import ${esc(m)}</button></div>`).join('');
  }

  /** Adds `import m;` to the module being written in, after its other imports (Unilog wants them before declarations). */
  function withImport(text, m) {
    const lines = text.split('\n');
    let at = -1;
    lines.forEach((l, i) => { if (/^\s*import\s/.test(l)) at = i; });
    if (at >= 0) lines.splice(at + 1, 0, `import ${m};`);
    else {
      const first = lines.findIndex((l) => l.trim() && !/^\s*#/.test(l));
      lines.splice(first < 0 ? lines.length : first, 0, `import ${m};`, '');
    }
    return lines.join('\n');
  }
  function addImport(m) {
    const file = fileOfModule(formModule());
    const text = withImport(state.files[file], m);
    const L = check(file, text);
    if (L.problems.length) {
      $('f-status').className = 'status bad';
      $('f-status').textContent = `Importing ${m} doesn't check: ${clean(L.problems[0].message)}`;
      return;
    }
    state.files[file] = text;
    persist();
    reload();
    checkForm();
    $('f-status').insertAdjacentHTML('afterbegin', `<span class="done">Added <code>import ${esc(m)};</code> to ${esc(file)}.</span>\n`);
  }

  /** A click on a theorem: while writing one, it puts the name in the proof; otherwise it selects it. */
  function pick(key) {
    if (!state.form) return select(key);
    if (!writing()) return;
    const d = currentLoad().byKey.get(key);
    if (!d) return;
    const f = $('f-proof');
    const s = f.selectionStart ?? f.value.length, e = f.selectionEnd ?? s;
    const before = f.value.slice(0, s), after = f.value.slice(e);
    const ins = (before && !/[\s(]$/.test(before) ? ' ' : '') + d.name + (after && !/^[\s)]/.test(after) ? ' ' : '');
    f.value = before + ins + after;
    f.focus();
    f.selectionStart = f.selectionEnd = s + ins.length;
    tgraph.flash(gid(key));
    checkForm();
  }

  function saveForm() {
    if (!draft) return;
    const { file, text, key } = draft;
    const wasNew = state.form.mode === 'new';
    state.files[file] = text;
    persist();
    reload();
    state.form = null;
    draft = null;
    document.body.classList.remove('composing');
    state.sel = key;
    state.lastModule = key.slice(0, key.lastIndexOf('.'));
    if (state.scope.kind === 'browse' || !inScope(state.loaded.byKey.get(key))) state.scope = { kind: 'all' };
    render();
    tgraph.focus(gid(key));
    if (wasNew) tgraph.flash(gid(key));
    const el = document.querySelector(`.card[data-key="${CSS.escape(key)}"]`);
    if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  function deleteTheorem(btn) {
    const d = state.loaded.byKey.get(state.form.key);
    const users = state.loaded.usedBy.get(d.key) || [];
    const say = (text) => { $('f-status').className = 'status bad'; $('f-status').textContent = text; };
    if (users.length) return say(`Can't delete it: ${users.join(', ')} ${users.length === 1 ? 'uses' : 'use'} it. Change or delete ${users.length === 1 ? 'that' : 'those'} first.`);
    if (btn.dataset.sure !== 'yes') { btn.dataset.sure = 'yes'; btn.textContent = 'Click again to delete'; return; }
    const file = localPath(d.file);
    const text = withDecl(file, null);
    const L = check(file, text);
    if (L.problems.length) return say(clean(L.problems[0].message));
    state.files[file] = text;
    persist();
    reload();
    state.form = null;
    state.sel = null;
    document.body.classList.remove('composing');
    render();
  }

  // ---------- Opening belief sets, and new packages ----------

  function openOpenPanel() {
    state.form = { mode: 'open' };
    if (state.view !== 'beliefs') setView('beliefs');
    const row = (n) => `<li><button type="button" data-act="open-pkg" data-pkg="${esc(n)}">${dot(n)}<span>${esc(titleOf(n))}<small>${esc(n)}/ · ${loadOf(n).decls.length} theorems in its set</small></span></button></li>`;
    const closed = [...locals.keys()].filter((n) => !state.open.includes(n));
    $('side').innerHTML = `<div id="form">
      <div class="side-head"><h2>Open a belief set</h2><button type="button" class="x" data-act="cancel" aria-label="Close">×</button></div>
      <p class="tipline">Each belief set opens in a box of its own, beside the others: a package folder, and everything it depends on. Revival opens every one the same way.</p>
      <h3>Package folders on this computer</h3>${closed.length ? `<ul class="links">${closed.map(row).join('')}</ul>` : '<p class="note">All of them are open.</p>'}
      <div class="btn-row"><button type="button" class="ghost" data-act="new-pkg">+ New package</button></div>
      <p class="note">In the app, this is a folder picker. A package someone has published is opened the same way, once DPM has put its source in a folder. Opening a set makes it a dependency of nothing, so none of it joins another set.</p></div>`;
  }

  const BIRDS = ['Wren', 'Kite', 'Tern', 'Finch', 'Lark', 'Rook', 'Swift', 'Plover'];
  function openPackageForm(dep) {
    state.form = { mode: 'package' };
    if (state.view !== 'beliefs') setView('beliefs');
    const ns = BIRDS[Math.floor(Math.random() * BIRDS.length)] + Math.random().toString(16).slice(2, 6);
    const name = dep ? `critique-of-${modulesOf(dep)[0].split('.').pop().toLowerCase()}` : '';
    $('side').innerHTML = `<form id="form" autocomplete="off" spellcheck="false">
      <div class="side-head"><h2>New package</h2><button type="button" class="x" data-act="cancel" aria-label="Close">×</button></div>
      <p class="tipline">A package of your own: a folder on this computer, with a module to write in. ${dep ? 'Depending on the package you critique puts all of it in this one\'s set, so you can derive a contradiction from it, then keep the refutation in your main package.' : ''}</p>
      <label for="k-name">Name <span>the folder's name, until it is published</span></label>
      <input id="k-name" value="${esc(name)}" placeholder="my-arguments">
      <label for="k-ns">Namespace <span>the first part of its modules' names, so they can't clash with others'</span></label>
      <input id="k-ns" value="${esc(ns)}">
      <label>Depends on <span>all of each is in the new package's set</span></label>
      <div class="checks">${sample.packages.map((p) => `<label><input type="checkbox" value="${esc(p.name)}"${p.name === dep ? ' checked' : ''}>${dot(p.name)}${esc(titleOf(p.name))} <small>${esc(shortCid(p.name))}</small></label>`).join('')}</div>
      <p class="status" id="k-status" aria-live="polite"></p>
      <p class="note">In the app, Revival would ask DPM to create the package and fetch what it depends on.</p>
      <div class="actions"><button type="button" class="ghost" data-act="cancel">Cancel</button>
        <button type="submit" class="primary" id="k-add">Create package</button></div>
    </form>`;
    $('form').addEventListener('input', checkPackageForm);
    $('form').addEventListener('submit', (e) => { e.preventDefault(); createPackage(); });
    checkPackageForm();
    $('k-name').focus();
  }

  function packageDraft() {
    const name = $('k-name').value.trim(), namespace = $('k-ns').value.trim();
    const deps = [...document.querySelectorAll('.checks input:checked')].map((i) => i.value);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return { error: name ? 'A name is lowercase letters, digits and -.' : 'Give it a name.' };
    if (known(name)) return { error: `There is already a package named ${name}.` };
    if (!/^[A-Za-z][A-Za-z0-9_']*$/.test(namespace)) return { error: 'A namespace is one name part: letters, digits, _ and \', starting with a letter.' };
    if ([...locals.values()].some((l) => l.namespace === namespace)) return { error: `Another of your packages uses the namespace ${namespace}.` };
    return { name, namespace, deps, files: { [`${namespace}/Beliefs.ul`]: `# ${name}'s own theorems.\n` } };
  }
  function checkPackageForm() {
    const k = packageDraft();
    $('k-status').className = `status ${k.error ? 'bad' : 'ok'}`;
    $('k-status').textContent = k.error || `Ready: ${k.namespace}/Beliefs.ul, to write in${k.deps.length ? `, with ${k.deps.length} dependenc${k.deps.length === 1 ? 'y' : 'ies'}` : ''}.`;
    $('k-add').disabled = !!k.error;
  }
  function createPackage() {
    const k = packageDraft();
    if (k.error) return;
    locals.set(k.name, k);
    const L = loadTree(k.name);
    if (L.problems.length) {
      locals.delete(k.name);
      $('k-status').className = 'status bad';
      $('k-status').textContent = `Its dependencies don't check together: ${clean(L.problems[0].message)}`;
      return;
    }
    state.loads.set(k.name, L);
    state.form = null;
    activate(k.name);
    persist();
    render(true);
  }

  function closeSet(r) {
    state.open = state.open.filter((x) => x !== r);
    if (r === MINE) activate(state.open[0]);
    persist();
    render(true);
  }

  // ---------- Packages graph ----------

  const pgraph = new ForceGraph($('pstage'), {
    linkDistance: 80, charge: 1800, anchor: 0.2, collide: 34, labelRoom: 44,
    renderNode(g, n, make) {
      make('circle', { class: 'body', r: n.r }, g);
      make('text', { class: 'count', y: 5 }, g).textContent = n.count;
      make('text', { class: 'label', y: n.r + 18 }, g).textContent = n.title;
      make('text', { class: 'sub', y: n.r + 34 }, g).textContent = n.sub;
    },
    onClick: (id) => { if (id) { state.pkgSel = id; renderPkgSide(); pgraph.highlight(id, pkgRelated(id)); } },
    onHover: tip,
  });

  const holderOf = (n) => state.open.map(loadOf).find((L) => L.names.includes(n));
  function pkgCount(n) {
    return (holderOf(n) || browseLoad(n)).decls.filter((d) => pkgOf(d) === n).length;
  }
  function pkgRelated(n) {
    const all = [...locals.keys(), ...sample.packages.map((p) => p.name)];
    return new Set([...depsOf(n), ...all.filter((m) => depsOf(m).includes(n))]);
  }

  function renderPkgGraph(fit) {
    // Every open belief set's tree: their roots on the left, what they depend on to the right.
    const roots = state.open;
    const tree = [...new Set(roots.flatMap((r) => loadOf(r).names))];
    const pins = sample.packages.map((p) => p.name).filter((n) => !tree.includes(n));
    const depth = new Map(roots.map((r) => [r, 0]));
    const walk = (n) => depsOf(n).forEach((c) => { const d = depth.get(n) + 1; if ((depth.get(c) ?? -1) < d) { depth.set(c, d); walk(c); } });
    roots.forEach(walk);
    // Dependencies flow left to right by depth; pinned packages outside the tree float in a band above.
    const nodes = [...tree, ...pins].map((n) => {
      const inTree = tree.includes(n);
      const dp = inTree ? depth.get(n) : Math.max(0, ...depsOf(n).map((c) => depth.get(c) ?? 1)) - 0.5;
      const count = pkgCount(n);
      return {
        id: n, pkg: true, count, r: 20 + 3.2 * Math.sqrt(count), title: titleOf(n), labelWidth: titleOf(n).length * 8.5,
        anchor: { x: dp * 210, y: roots.includes(n) ? 60 + (roots.indexOf(n) - (roots.length - 1) / 2) * 170 : inTree ? 60 : -230, sx: 1, sy: roots.includes(n) ? 1 : inTree ? 0.35 : 1.5 },
        sub: shortCid(n),
        status: roots.includes(n) ? (n === MINE ? 'the set being worked in' : 'an open belief set') : inTree ? 'a dependency, in a set' : 'pinned, outside every open set',
        cls: `p ${roots.includes(n) ? `root${n === MINE ? ' cur' : ''}` : inTree ? 'tree' : 'pin'}`,
        style: `--c:${colorOf(n)}`,
        aria: `${titleOf(n)}, ${roots.includes(n) ? 'an open belief set' : inTree ? 'a dependency' : 'pinned, not a dependency'}`,
      };
    });
    const links = [];
    for (const n of nodes) for (const c of depsOf(n.id)) links.push({ source: n.id, target: c, cls: tree.includes(n.id) ? '' : 'pin', bend: tree.includes(n.id) ? 0 : 24 });
    pgraph.setData(nodes, links, [], { fit });
    pgraph.highlight(state.pkgSel, pkgRelated(state.pkgSel));
  }

  function renderPkgSide() {
    const n = state.pkgSel;
    const holder = holderOf(n);
    const decls = (holder || browseLoad(n)).decls.filter((d) => pkgOf(d) === n);
    const mods = [...new Set([...decls.map((d) => d.module), ...modulesOf(n)])].sort();
    const sets = state.open.filter((r) => r !== n && loadOf(r).names.includes(n));
    const users = [...locals.keys(), ...sample.packages.map((p) => p.name)].filter((m) => depsOf(m).includes(n) && state.open.some((r) => loadOf(r).names.includes(m)));
    const ax = decls.filter((d) => d.kind === 'axiom').length;
    const open = state.open.includes(n);
    const status = open ? ['root', n === MINE ? 'The set being worked in' : 'An open belief set']
      : sets.length ? ['tree', `A dependency of ${sets.map(titleOf).join(', ')}`] : ['browse', 'Pinned, outside every open set'];
    $('pside').innerHTML =
      `<span class="badge ${status[0]}" style="--c:${colorOf(n)}">${esc(status[1])}</span><h2>${esc(titleOf(n))}</h2>` +
      `<dl class="facts">${isLocal(n) ? `<dt>Folder</dt><dd><code>${esc(n)}/</code></dd><dt>Namespace</dt><dd>${esc(locals.get(n).namespace)}</dd>` : `<dt>CID</dt><dd><code>${esc(cidOf(n))}</code></dd>`}` +
      `<dt>Axioms</dt><dd>${ax}</dd><dt>Inferences</dt><dd>${decls.length - ax}</dd>` +
      `<dt>Modules</dt><dd>${mods.map(esc).join(', ') || 'none'}</dd>` +
      `<dt>Depends on</dt><dd>${depsOf(n).map((m) => esc(titleOf(m))).join('; ') || 'nothing'}</dd>` +
      (users.length ? `<dt>Used by</dt><dd>${users.map((m) => esc(titleOf(m))).join('; ')}</dd>` : '') + `</dl>` +
      (isLocal(n) ? '' : `<p class="note">A package has no name, only its CID. Revival names it by the modules it holds.</p>`) +
      `<div class="btn-row"><button type="button" class="primary" data-act="show-pkg" data-pkg="${esc(n)}">Show its theorems</button>` +
      (open || !isLocal(n) ? '' : `<button type="button" class="ghost" data-act="open-pkg" data-pkg="${esc(n)}">Open it beside the others</button>`) +
      (isLocal(n) ? '' : `<button type="button" class="ghost" data-copy="${esc(cidOf(n))}">Copy CID</button>`) + `</div>`;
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
    const named = all.filter((d) => d.name.toLowerCase().includes(lower) || d.module.toLowerCase().includes(lower));
    if (named.length) groups.push(['Names', named]);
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
    const text = all.filter((d) => !groups.some(([, ds]) => ds.includes(d)) && `${d.desc} ${d.src}`.toLowerCase().includes(lower));
    if (text.length) groups.push(['In the text', text]);
    box.innerHTML = groups.length
      ? groups.map(([h, ds]) => `<h4>${esc(h)}</h4>` + ds.slice(0, 12).map((d) => `<button type="button" data-key="${esc(d.key)}">${dot(pkgOf(d))}<span>${reading(d.view || d.prop)}<small>${esc(d.key)}</small></span></button>`).join('')).join('')
      : `<p>No theorem matches. Try a name, a symbol such as <code>lies</code>, or a pattern such as <code>wrong X</code>.</p>`;
    box.hidden = false;
  }

  // ---------- Persistence ----------

  const snapshot = () => ({ locals: [...locals.values()], open: state.open, active: MINE, view: state.view, mode: state.mode });
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(snapshot())); } catch {}
  }
  function restore(saved) {
    let data = saved?.locals ? saved : null;
    if (!data) try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
    if (data?.locals?.length) {
      // Earlier versions of this page kept copies of published packages: they are dropped.
      for (const l of data.locals) if (!l.origin) locals.set(l.name, l);
      // A folder from an older saved state was a published package then: it is a folder now.
      if (!data.open?.includes(FIRST)) data.open = [...(data.open || []), FIRST];
      data.open = data.open.map((n) => (n.startsWith('copy-') ? n.slice(5) : n));
      if (data.active?.startsWith('copy-')) data.active = data.active.slice(5);
    } else {
      // An earlier version of this page kept only the one package's files.
      let files = saved?.files;
      if (!files) try { files = JSON.parse(localStorage.getItem(OLD_KEY) || 'null'); } catch {}
      if (files && typeof files === 'object') locals.get(FIRST).files = files;
      data = null;
    }
    const open = (data?.open || DEFAULT_OPEN).filter(isLocal);
    state.open = open.length ? open : [FIRST];
    MINE = state.open.includes(data?.active) ? data.active : state.open[0];
    state.files = filesOf(MINE);
    state.pkgSel = MINE;
    const view = saved?.view || data?.view, mode = saved?.mode || data?.mode;
    if (view) state.view = view;
    if (mode) state.mode = mode;
  }

  // ---------- Wiring ----------

  function setView(v) {
    state.view = v;
    $('v-beliefs').classList.toggle('on', v === 'beliefs');
    $('v-packages').classList.toggle('on', v === 'packages');
    $('beliefs').hidden = v !== 'beliefs';
    $('packages').hidden = v !== 'packages';
    $('tip').hidden = true;
    render(true);
  }
  function render(fit = false) {
    renderTop();
    if (state.view === 'beliefs') {
      renderScopes();
      renderHead();
      if (state.mode === 'graph') renderGraph(fit);
      else renderCards();
      renderSide();
    } else {
      renderPkgGraph(fit);
      renderPkgSide();
    }
  }
  function select(key) {
    if (state.view !== 'beliefs') setView('beliefs');
    if (key && !currentLoad().byKey.has(key)) {
      state.scope = { kind: 'all' };
      state.sel = key;
      render(true);
    } else {
      state.sel = state.sel === key ? null : key;
      state.modSel = null;
      if (state.mode === 'graph') highlightGraph();
      else renderCards();
      renderSide();
    }
    if (state.sel && state.mode === 'graph') tgraph.focus(gid(state.sel));
  }

  function act(el) {
    const a = el.dataset.act;
    if (a === 'new') openNew();
    if (a === 'edit') openForm('edit');
    if (a === 'copy-in') {
      const from = currentLoad().byKey.get(state.sel);
      if (el.dataset.ws !== MINE) { activate(el.dataset.ws); render(); }
      openForm('new', from);
    }
    if (a === 'refute') keepRefutation(el.dataset.ws);
    if (a === 'open-ws') openOpenPanel();
    if (a === 'new-pkg') openPackageForm(el.dataset.dep);
    if (a === 'close-ws') closeSet(el.dataset.ws);
    if (a === 'open-pkg') {
      state.form = null;
      document.body.classList.remove('composing');
      activate(el.dataset.pkg);
      state.scope = { kind: 'all' };
      setView('beliefs');
      render(true);
    }
    if (a === 'cancel') closeForm();
    if (a === 'delete') deleteTheorem(el);
    if (a === 'close') { state.modSel = null; select(null); }
    if (a === 'scope-module') { state.scope = { kind: 'module', name: el.dataset.name }; render(true); }
    if (a === 'new-module') openModuleForm();
    if (a === 'add-module') addModule();
    if (a === 'new-in') {
      openForm('new');
      $('f-module').value = el.dataset.name;
      checkForm();
    }
    if (a === 'reset') {
      freshLocals();
      state.open = [...DEFAULT_OPEN];
      state.loads.clear();
      state.browse.clear();
      MINE = FIRST;
      state.files = filesOf(FIRST);
      state.pkgSel = FIRST;
      state.scope = { kind: 'all' };
      state.form = null;
      state.sel = null;
      state.modSel = null;
      state.lastModule = null;
      document.body.classList.remove('composing');
      state.loaded = null;
      reload();
      persist();
      render(true);
    }
    if (a === 'show-pkg') {
      const n = el.dataset.pkg;
      if (state.open.includes(n)) activate(n);
      state.scope = state.open.includes(n) ? { kind: 'all' } : state.loaded.names.includes(n) ? { kind: 'package', name: n } : { kind: 'browse', name: n };
      state.sel = null;
      setView('beliefs');
    }
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) { if (!e.target.closest('.search')) $('results').hidden = true; return; }
    if (t.dataset.copy !== undefined) {
      navigator.clipboard?.writeText(t.dataset.copy).then(() => { const was = t.textContent; t.textContent = 'Copied'; setTimeout(() => { t.textContent = was; }, 1200); }, () => {});
      return;
    }
    if (t.dataset.act) return act(t);
    if (t.dataset.ws) {
      if (writing() || state.form?.mode === 'module') return;
      state.form = null;
      activate(t.dataset.ws);
      return render();
    }
    if (t.closest('#results')) {
      $('results').hidden = true;
      $('q').value = '';
      if (state.form) return pick(t.dataset.key);
      state.sel = null;
      return select(t.dataset.key);
    }
    if (t.dataset.key) return pick(t.dataset.key);
    if (t.dataset.module) return selectModule(t.dataset.module);
    if (t.dataset.scope) {
      state.scope = { kind: t.dataset.scope, name: t.dataset.name };
      state.modSel = null;
      if (!state.form) state.sel = null;
      return render(true);
    }
    if (t.dataset.kind) { state.kindFilter = t.dataset.kind; renderHead(); return state.mode === 'graph' ? highlightGraph() : renderCards(); }
    if (t.dataset.mode) { state.mode = t.dataset.mode; return render(true); }
    if (t.dataset.fill !== undefined) { $('f-prop').value = t.dataset.fill; return checkForm(); }
    if (t.dataset.import) return addImport(t.dataset.import);
    if (t.dataset.ins !== undefined) {
      const i = $('f-prop'), s = i.selectionStart ?? i.value.length;
      i.value = i.value.slice(0, s) + t.dataset.ins + i.value.slice(i.selectionEnd ?? s);
      i.focus();
      i.selectionStart = i.selectionEnd = s + t.dataset.ins.length;
      return checkForm();
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('q').focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && state.form) { e.preventDefault(); if (state.form.mode === 'module') addModule(); else if (writing()) saveForm(); }
    if (e.key === 'Escape') { $('results').hidden = true; $('tip').hidden = true; }
  });
  // The side panel's width. Drag its left edge (or use the arrow keys on it) to resize it; its button widens it to
  // half the window, or puts it back. Kept in this browser, apart from the belief sets.
  const SIDE_KEY = 'revival-side-width';
  const sideDefault = () => (matchMedia('(max-width: 1100px)').matches ? 320 : 360);
  const sideMax = (view) => {
    const scopes = $('scopes');
    const left = view.id === 'beliefs' && scopes.offsetWidth && scopes.offsetHeight > view.clientHeight / 2 ? scopes.offsetWidth : 0;
    return Math.max(sideDefault(), view.clientWidth - left - 300); // leave the graph at least 300px
  };
  let sideW = null; // null: the default width
  try { sideW = JSON.parse(localStorage.getItem(SIDE_KEY) || 'null'); } catch {}
  function setSide(w, keep = true) {
    const view = document.querySelector('.view:not([hidden])') || $('beliefs');
    sideW = w == null ? null : Math.round(Math.min(Math.max(w, 280), sideMax(view)));
    if (sideW == null || sideW === sideDefault()) document.documentElement.style.removeProperty('--side-w');
    else document.documentElement.style.setProperty('--side-w', sideW + 'px');
    const now = sideW ?? sideDefault();
    for (const g of document.querySelectorAll('.grip')) {
      const wide = now > sideDefault() + 40;
      g.classList.toggle('wide', wide);
      g.setAttribute('aria-valuenow', now);
      const b = g.querySelector('.widen');
      b.title = b.ariaLabel = wide ? 'Put the panel back to its usual width' : 'Widen the panel';
    }
    if (keep) try { localStorage.setItem(SIDE_KEY, JSON.stringify(sideW)); } catch {}
  }
  setSide(sideW, false);
  addEventListener('resize', () => setSide(sideW, false));
  for (const g of document.querySelectorAll('.grip')) {
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.widen')) return;
      e.preventDefault();
      const view = g.parentElement, right = view.getBoundingClientRect().right;
      g.setPointerCapture(e.pointerId);
      g.classList.add('drag');
      document.body.classList.add('resizing');
      const move = (ev) => setSide(right - ev.clientX, false);
      const up = () => {
        g.removeEventListener('pointermove', move);
        g.classList.remove('drag');
        document.body.classList.remove('resizing');
        setSide(sideW);
      };
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', up, { once: true });
      g.addEventListener('pointercancel', up, { once: true });
    });
    g.addEventListener('dblclick', (e) => { if (!e.target.closest('.widen')) setSide(null); });
    g.addEventListener('keydown', (e) => {
      if (e.target !== g) return;
      const now = sideW ?? sideDefault(), step = e.shiftKey ? 120 : 40;
      if (e.key === 'ArrowLeft') setSide(now + step);
      else if (e.key === 'ArrowRight') setSide(now - step);
      else if (e.key === 'Home') setSide(null);
      else if (e.key === 'End') setSide(Infinity);
      else return;
      e.preventDefault();
    });
    g.querySelector('.widen').addEventListener('click', () => {
      const view = g.parentElement;
      if (g.classList.contains('wide')) setSide(null);
      else setSide(Math.max(560, view.clientWidth * 0.5));
    });
  }
  $('v-beliefs').addEventListener('click', () => setView('beliefs'));
  $('v-packages').addEventListener('click', () => setView('packages'));
  $('new-btn').addEventListener('click', openNew);
  $('q').addEventListener('input', (e) => search(e.target.value));
  $('q').addEventListener('focus', (e) => search(e.target.value));
  $('stage').addEventListener('dblclick', () => tgraph.refit());
  $('pstage').addEventListener('dblclick', () => pgraph.refit());

  addEventListener('claude:export', (e) => e.detail.setRows('#canvas', state.loaded.decls.map((d) => ({
    Theorem: d.name, Module: d.module, Kind: d.kind, Proposition: d.prop, Description: d.desc, 'Rests on': d.restsOn.join(', '),
  }))));

  function start(saved) {
    restore(saved);
    reload();
    setView(state.view);
  }
  window.claude?.hot?.snapshot?.(snapshot);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? {});
}
