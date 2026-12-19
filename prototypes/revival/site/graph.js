// A small force-directed graph in SVG, with no libraries: nodes repel each other, links pull like springs, and
// each node drifts toward an anchor (its package's region). Drag a node to move it and the rest follow; drag the
// background to pan; scroll to zoom. Used for both the theorems graph and the packages graph.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  class ForceGraph {
    constructor(svg, options) {
      this.svg = svg;
      this.o = {
        linkDistance: 70, linkStrength: 0.25, charge: 500, anchor: 0.035, collide: 10, labelRoom: 26,
        renderNode() {}, onClick() {}, onHover() {}, ...options,
      };
      this.nodes = [];
      this.links = [];
      this.groups = [];
      this.byId = new Map();
      this.k = 1; this.tx = 0; this.ty = 0;
      this.autoFit = true;
      this.alpha = 0; this.alphaTarget = 0;
      this.frame = 0;
      this.W = 0; this.H = 0;
      const defs = make('defs', {}, svg);
      for (const hl of ['', 'hl']) {
        const m = make('marker', { id: `${svg.id}-arrow${hl}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' }, defs);
        make('path', { d: 'M0,1 L10,5 L0,9 z', class: `arrowhead ${hl}` }, m);
      }
      this.view = make('g', { class: 'viewport' }, svg);
      this.hullLayer = make('g', { class: 'hulls' }, this.view);
      this.labelLayer = make('g', { class: 'hull-labels' }, this.view);
      this.linkLayer = make('g', { class: 'links' }, this.view);
      this.nodeLayer = make('g', { class: 'nodes' }, this.view);
      this.bindPointer();
      new ResizeObserver(() => this.resize()).observe(svg);
      this.resize();
    }

    resize() {
      this.W = this.svg.clientWidth;
      this.H = this.svg.clientHeight;
      if (!this.W) return;
      this.svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
      if (this.autoFit) this.fit(true);
      this.draw();
    }

    /** Replaces the graph. Nodes that were already there keep their place; new ones start beside what they link to. */
    setData(nodes, links, groups = [], { fit = false } = {}) {
      const old = this.byId;
      this.byId = new Map(nodes.map((n) => [n.id, n]));
      let added = 0;
      for (const n of nodes) {
        const was = old.get(n.id);
        if (was) Object.assign(n, { x: was.x, y: was.y, vx: was.vx, vy: was.vy });
      }
      this.links = links.filter((l) => this.byId.has(l.source) && this.byId.has(l.target))
        .map((l) => ({ ...l, s: this.byId.get(l.source), t: this.byId.get(l.target) }));
      for (const n of nodes) {
        if (n.x !== undefined) continue;
        added++;
        const near = this.links.filter((l) => l.s === n || l.t === n).map((l) => (l.s === n ? l.t : l.s)).filter((m) => m.x !== undefined);
        const jitter = () => (Math.random() - 0.5) * 60;
        if (near.length) {
          n.x = near.reduce((a, m) => a + m.x, 0) / near.length + jitter();
          n.y = near.reduce((a, m) => a + m.y, 0) / near.length + jitter();
        } else {
          n.x = (n.anchor?.x ?? 0) + jitter() * 2;
          n.y = (n.anchor?.y ?? 0) + jitter() * 2;
        }
        n.vx = n.vy = 0;
      }
      this.nodes = nodes;
      // A box keeps where it had moved to.
      for (const g of groups) { const was = this.groupById?.get(g.id); if (g.box && was?.off !== undefined) g.off = was.off; }
      this.groups = groups;
      this.groupById = new Map(groups.map((g) => [g.id, g]));
      this.build();
      if (fit) { this.autoFit = true; this.focusId = null; }
      // A new view (fit) settles afresh; an edit only nudges what is there.
      this.reheat(added === nodes.length ? 1 : fit ? 0.7 : added ? 0.5 : 0.08);
    }

    build() {
      this.hullLayer.textContent = '';
      this.labelLayer.textContent = '';
      this.linkLayer.textContent = '';
      this.nodeLayer.textContent = '';
      // Outer groups first, so the circles inside them are drawn on top.
      const depth = (g) => (g.parent && this.groupById.get(g.parent) ? 1 + depth(this.groupById.get(g.parent)) : 0);
      for (const g of this.groups) g.depth = depth(g);
      const within = (g, a) => g === a || (g.parent != null && within(this.groupById.get(g.parent) || {}, a));
      for (const g of this.groups) {
        g.members = this.nodes.filter((n) => { const ng = this.groupById.get(n.group); return ng && within(ng, g); });
        g.lineage = this.groups.filter((a) => within(g, a) || within(a, g));
      }
      for (const g of [...this.groups].sort((a, b) => a.depth - b.depth)) {
        g.el = make('g', { class: `hull ${g.box ? 'box ' : ''}${g.cls || ''}`, style: g.style || '' }, this.hullLayer);
        // A group with `box` is drawn as a dashed box (a whole belief set); the others as circles (modules).
        g.circle = make(g.box ? 'rect' : 'circle', g.box ? { rx: 22 } : {}, g.el);
        // Labels sit in a layer of their own, above every region, so no circle covers one.
        g.text = make('text', { style: g.style || '', class: `hull-label ${g.box ? 'box-label ' : ''}${g.cls || ''}`, 'text-anchor': g.box ? 'start' : 'middle', tabindex: 0, role: 'button', 'aria-label': `${g.label}: ${g.box ? 'about this belief set' : 'about this module'}`, 'data-group': g.id }, this.labelLayer);
        g.text.textContent = g.label;
      }
      for (const l of this.links) l.el = make('path', { class: `link ${l.cls || ''}`, 'marker-end': `url(#${this.svg.id}-arrow)` }, this.linkLayer);
      for (const n of this.nodes) {
        n.el = make('g', { class: `node ${n.cls || ''}`, style: n.style || '', tabindex: 0, role: 'button', 'aria-label': n.aria || n.id, 'data-id': n.id }, this.nodeLayer);
        this.o.renderNode(n.el, n, make);
      }
    }

    reheat(a) {
      if (still.matches) {
        // Reduced motion: settle at once, then draw the result without animating.
        this.alpha = Math.max(this.alpha, a);
        for (let i = 0; i < 300 && this.alpha > 0.002; i++) this.tick();
        if (this.autoFit) this.fit(true);
        this.draw();
        return;
      }
      this.alpha = Math.max(this.alpha, a);
      this.start();
    }

    start() {
      if (!this.frame) this.frame = requestAnimationFrame(() => this.loop());
    }

    loop() {
      this.frame = 0;
      if (this.alpha > 0.002 || this.alphaTarget) this.tick();
      const moving = this.alpha > 0.002 || this.alphaTarget;
      const viewMoving = this.autoFit ? this.fit(false) : this.focusId ? this.follow() : false;
      this.draw();
      if (moving || viewMoving) this.start();
    }

    tick() {
      const ns = this.nodes, a = this.alpha, o = this.o;
      for (let i = 0; i < ns.length; i++) {
        const p = ns[i];
        for (let j = i + 1; j < ns.length; j++) {
          const q = ns[j];
          let dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
          if (d2 > 250000) continue;
          const f = (o.charge * a) / d2;
          p.vx -= dx * f; p.vy -= dy * f;
          q.vx += dx * f; q.vy += dy * f;
        }
      }
      for (const l of this.links) {
        const s = l.s, t = l.t;
        const dx = t.x + t.vx - s.x - s.vx, dy = t.y + t.vy - s.y - s.vy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const want = o.linkDistance + s.r + t.r;
        const f = ((d - want) / d) * a * (l.strength ?? o.linkStrength);
        t.vx -= dx * f * 0.5; t.vy -= dy * f * 0.5;
        s.vx += dx * f * 0.5; s.vy += dy * f * 0.5;
      }
      for (const n of ns) {
        const an = n.anchor || { x: 0, y: 0, s: 0.3 };
        const sx = (an.sx ?? an.s ?? 1) * o.anchor, sy = (an.sy ?? an.s ?? 1) * o.anchor;
        n.vx += (an.x - n.x) * sx * a;
        n.vy += (an.y - n.y) * sy * a;
      }
      for (let i = 0; i < ns.length; i++) {
        const p = ns[i];
        for (let j = i + 1; j < ns.length; j++) {
          const q = ns[j];
          const dx = q.x + q.vx - p.x - p.vx, dy = q.y + q.vy - p.y - p.vy;
          const min = p.r + q.r + o.collide;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || 1, f = ((min - d) / d) * 0.35;
          p.vx -= dx * f; p.vy -= dy * f;
          q.vx += dx * f; q.vy += dy * f;
        }
      }
      // Regions that aren't nested in one another keep apart: each pushes the other's theorems away.
      if (this.groups.length > 1) {
        const hs = this.hulls();
        this.pack(hs);
        for (let i = 0; i < hs.length; i++) {
          for (let j = i + 1; j < hs.length; j++) {
            const p = hs[i], q = hs[j];
            if (p.g.lineage.includes(q.g)) continue;
            if (p.box || q.box) {
              // Boxes keep apart from each other: the one with less overlap gives way, along that axis.
              if (!p.box || !q.box) continue;
              const ox = Math.min(p.box.x1, q.box.x1) - Math.max(p.box.x0, q.box.x0) + 48;
              const oy = Math.min(p.box.y1, q.box.y1) - Math.max(p.box.y0, q.box.y0) + 48;
              if (ox <= 0 || oy <= 0) continue;
              const alongX = ox / (p.box.x1 - p.box.x0 + q.box.x1 - q.box.x0) < oy / (p.box.y1 - p.box.y0 + q.box.y1 - q.box.y0);
              const sx = alongX ? Math.sign(q.cx - p.cx || 1) * ox : 0, sy = alongX ? 0 : Math.sign(q.cy - p.cy || 1) * oy;
              const f = a * 0.3;
              for (const n of p.g.members) { n.vx -= sx * f; n.vy -= sy * f; }
              for (const n of q.g.members) { n.vx += sx * f; n.vy += sy * f; }
              continue;
            }
            const dx = q.cx - p.cx, dy = q.cy - p.cy, d = Math.hypot(dx, dy) || 1;
            const over = p.R + q.R + 24 - d;
            if (over <= 0) continue;
            const f = (over / d) * a * 1.5;
            for (const n of p.g.members) { n.vx -= dx * f; n.vy -= dy * f; }
            for (const n of q.g.members) { n.vx += dx * f; n.vy += dy * f; }
          }
        }
      }
      for (const n of ns) {
        if (n.fx != null) { n.x = n.fx; n.y = n.fy; n.vx = n.vy = 0; continue; }
        n.vx *= 0.6; n.vy *= 0.6;
        n.x += n.vx; n.y += n.vy;
      }
      this.alpha += (this.alphaTarget - this.alpha) * 0.0228;
    }

    /**
     * Boxes sit side by side, left to right, a gap apart, by the size they really are: each box's nodes are anchored
     * relative to it (`anchor.lx`), and the box's offset moves toward where its neighbours leave room for it.
     */
    pack(hs) {
      const boxes = hs.filter((h) => h.box && h.g.off !== undefined);
      if (boxes.length < 1) return;
      const gap = 90;
      const width = boxes.reduce((a, h) => a + h.box.x1 - h.box.x0, 0) + gap * (boxes.length - 1);
      let x = -width / 2;
      for (const h of boxes) {
        const g = h.g, w = h.box.x1 - h.box.x0;
        const want = g.off + (x - h.box.x0);
        g.off += (want - g.off) * 0.08;
        x += w + gap;
        for (const n of g.members) if (n.anchor && n.anchor.lx !== undefined) n.anchor.x = n.anchor.lx + g.off;
      }
    }

    bounds() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const n of this.nodes) {
        const w = Math.max(n.r + 30, (n.labelWidth || 0) / 2 + 6);
        x0 = Math.min(x0, n.x - w); x1 = Math.max(x1, n.x + w);
        y0 = Math.min(y0, n.y - n.r - 30); y1 = Math.max(y1, n.y + n.r + this.o.labelRoom);
      }
      for (const h of this.hulls()) {
        if (h.box) {
          x0 = Math.min(x0, h.box.x0 - 12); x1 = Math.max(x1, h.box.x1 + 12, h.box.x0 + h.g.label.length * 8 + 30);
          y0 = Math.min(y0, h.box.y0 - 12); y1 = Math.max(y1, h.box.y1 + 12);
          continue;
        }
        const w = (h.g.label.length * 7.6) / 2;
        x0 = Math.min(x0, h.cx - h.R - 4, h.cx - w); x1 = Math.max(x1, h.cx + h.R + 4, h.cx + w);
        y0 = Math.min(y0, h.cy - h.R - 26); y1 = Math.max(y1, h.cy + h.R + 4);
      }
      return { x0, y0, x1, y1 };
    }

    /** Moves the view toward one that shows everything. Returns whether it is still moving. */
    fit(now) {
      if (!this.nodes.length || this.W < 20) return false;
      const b = this.bounds();
      const k = Math.min(1.4, Math.max(0.25, Math.min(this.W / (b.x1 - b.x0), this.H / (b.y1 - b.y0))));
      return this.ease(k, this.W / 2 - ((b.x0 + b.x1) / 2) * k, this.H / 2 - ((b.y0 + b.y1) / 2) * k, now);
    }

    follow() {
      const n = this.byId.get(this.focusId);
      if (!n) { this.focusId = null; return false; }
      const k = Math.max(this.k, 0.8);
      const moving = this.ease(k, this.W / 2 - n.x * k, this.H / 2 - n.y * k, false);
      if (!moving && this.alpha < 0.01) this.focusId = null;
      return moving || this.alpha > 0.01;
    }

    ease(k, tx, ty, now) {
      const r = now || still.matches ? 1 : 0.12;
      this.k += (k - this.k) * r; this.tx += (tx - this.tx) * r; this.ty += (ty - this.ty) * r;
      return Math.abs(k - this.k) > 0.002 || Math.abs(tx - this.tx) > 0.5 || Math.abs(ty - this.ty) > 0.5;
    }

    /** Pans to a node and keeps it in the middle while the graph settles. */
    focus(id) {
      if (!this.byId.has(id)) return;
      this.autoFit = false;
      this.focusId = id;
      if (still.matches) { this.follow(); this.ease(Math.max(this.k, 0.8), this.W / 2 - this.byId.get(id).x * Math.max(this.k, 0.8), this.H / 2 - this.byId.get(id).y * Math.max(this.k, 0.8), true); this.draw(); }
      else this.start();
    }

    /**
     * Each group's region: a circle round its own nodes and round the circles of the groups inside it
     * (a group's `parent`), so groups nest.
     */
    hulls() {
      const out = new Map();
      for (const g of [...this.groups].sort((a, b) => b.depth - a.depth)) {
        const items = this.nodes.filter((n) => n.group === g.id).map((n) => ({ x: n.x, y: n.y, r: n.r }));
        const inner = this.groups.filter((c) => c.parent === g.id && out.has(c.id)).map((c) => out.get(c.id));
        for (const h of inner) items.push({ x: h.cx, y: h.cy, r: h.R + 12 });
        if (!items.length) continue;
        if (g.box) {
          // Room round what it holds, and above it for its name and the names of the circles at its top.
          const box = {
            x0: Math.min(...items.map((i) => i.x - i.r)) - 26, x1: Math.max(...items.map((i) => i.x + i.r)) + 26,
            y0: Math.min(...items.map((i) => i.y - i.r)) - 60, y1: Math.max(...items.map((i) => i.y + i.r)) + 26,
          };
          const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
          out.set(g.id, { g, cx, cy, R: Math.hypot(box.x1 - cx, box.y1 - cy), box });
          continue;
        }
        // Centred on the middle of what it holds, which keeps the circle close to the smallest that fits.
        const cx = (Math.min(...items.map((i) => i.x - i.r)) + Math.max(...items.map((i) => i.x + i.r))) / 2;
        const cy = (Math.min(...items.map((i) => i.y - i.r)) + Math.max(...items.map((i) => i.y + i.r))) / 2;
        const R = Math.max(...items.map((i) => Math.hypot(i.x - cx, i.y - cy) + i.r)) + (inner.length ? 8 : 26);
        out.set(g.id, { g, cx, cy, R });
      }
      return [...out.values()];
    }

    draw() {
      this.view.setAttribute('transform', `translate(${this.tx},${this.ty}) scale(${this.k})`);
      this.svg.classList.toggle('far', this.k < 0.6);
      for (const g of this.groups) g.el.style.display = g.text.style.display = 'none';
      for (const { g, cx, cy, R, box } of this.hulls()) {
        g.el.style.display = g.text.style.display = '';
        if (box) {
          g.circle.setAttribute('x', box.x0); g.circle.setAttribute('y', box.y0);
          g.circle.setAttribute('width', box.x1 - box.x0); g.circle.setAttribute('height', box.y1 - box.y0);
          g.text.setAttribute('x', box.x0 + 20); g.text.setAttribute('y', box.y0 + 26);
          continue;
        }
        g.circle.setAttribute('cx', cx); g.circle.setAttribute('cy', cy); g.circle.setAttribute('r', R);
        g.text.setAttribute('x', cx); g.text.setAttribute('y', cy - R - 8);
      }
      for (const l of this.links) {
        const s = l.s, t = l.t;
        const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        const x1 = s.x + ux * s.r, y1 = s.y + uy * s.r, x2 = t.x - ux * (t.r + 3), y2 = t.y - uy * (t.r + 3);
        if (l.bend) {
          const mx = (x1 + x2) / 2 - uy * l.bend, my = (y1 + y2) / 2 + ux * l.bend;
          l.el.setAttribute('d', `M${x1},${y1} Q${mx},${my} ${x2},${y2}`);
        } else l.el.setAttribute('d', `M${x1},${y1} L${x2},${y2}`);
      }
      for (const n of this.nodes) n.el.setAttribute('transform', `translate(${n.x},${n.y})`);
    }

    /** Marks one group's region as selected (or none). */
    markGroup(id) {
      for (const g of this.groups) { g.el?.classList.toggle('on', g.id === id); g.text?.classList.toggle('on', g.id === id); }
    }

    /** Marks the selected node and the ones related to it; the rest fade. `off` fades nodes a filter hides. */
    highlight(sel, related = new Set(), off = new Set()) {
      const lit = (id) => id === sel || related.has(id);
      for (const n of this.nodes) {
        n.el.classList.toggle('sel', n.id === sel);
        n.el.classList.toggle('hl', related.has(n.id));
        n.el.classList.toggle('dim', (sel != null && !lit(n.id)) || off.has(n.id));
      }
      for (const l of this.links) {
        const on = sel != null && lit(l.source) && lit(l.target);
        l.el.classList.toggle('hl', on);
        l.el.classList.toggle('dim', (sel != null && !on) || off.has(l.source) || off.has(l.target));
        l.el.setAttribute('marker-end', `url(#${this.svg.id}-arrow${on ? 'hl' : ''})`);
      }
    }

    flash(id) {
      const n = this.byId.get(id);
      if (!n) return;
      n.el.classList.remove('born');
      void n.el.getBBox();
      n.el.classList.add('born');
    }

    world(e) {
      const r = this.svg.getBoundingClientRect();
      return [(e.clientX - r.left - this.tx) / this.k, (e.clientY - r.top - this.ty) / this.k];
    }

    bindPointer() {
      const svg = this.svg;
      let drag = null;
      svg.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const label = e.target.closest('.hull-label');
        if (label) { e.preventDefault(); this.o.onGroupClick?.(label.dataset.group); return; }
        const g = e.target.closest('.node');
        const n = g && this.byId.get(g.dataset.id);
        drag = { n, x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, moved: false, id: e.pointerId };
        svg.setPointerCapture(e.pointerId);
        svg.classList.add(n ? 'dragging-node' : 'panning');
      });
      svg.addEventListener('pointermove', (e) => {
        if (!drag) {
          const g = e.target.closest('.node');
          this.o.onHover(g ? this.byId.get(g.dataset.id) : null, e);
          return;
        }
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
        if (!drag.moved) { drag.moved = true; this.autoFit = false; this.focusId = null; this.o.onHover(null, e); }
        if (drag.n) {
          const [x, y] = this.world(e);
          drag.n.fx = x; drag.n.fy = y;
          if (still.matches) { drag.n.x = x; drag.n.y = y; this.draw(); }
          else { this.alphaTarget = 0.3; this.alpha = Math.max(this.alpha, 0.3); this.start(); }
        } else {
          this.tx = drag.tx + e.clientX - drag.x;
          this.ty = drag.ty + e.clientY - drag.y;
          this.draw();
        }
      });
      const end = (e) => {
        if (!drag) return;
        const d = drag;
        drag = null;
        svg.classList.remove('dragging-node', 'panning');
        if (d.n) { d.n.fx = d.n.fy = null; this.alphaTarget = 0; this.start(); }
        if (!d.moved && e.type === 'pointerup') this.o.onClick(d.n ? d.n.id : null, e);
      };
      svg.addEventListener('pointerup', end);
      svg.addEventListener('pointercancel', end);
      svg.addEventListener('pointerleave', (e) => { if (!drag) this.o.onHover(null, e); });
      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = svg.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        const k = Math.min(4, Math.max(0.2, this.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
        const f = k / this.k;
        this.tx = mx - (mx - this.tx) * f;
        this.ty = my - (my - this.ty) * f;
        this.k = k;
        this.autoFit = false;
        this.focusId = null;
        this.draw();
      }, { passive: false });
      svg.addEventListener('keydown', (e) => {
        const g = e.target.closest?.('.node');
        if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.o.onClick(g.dataset.id, e); }
        const label = e.target.closest?.('.hull-label');
        if (label && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.o.onGroupClick?.(label.dataset.group); }
      });
      svg.addEventListener('focusin', (e) => {
        const g = e.target.closest?.('.node');
        if (g) this.o.onHover(this.byId.get(g.dataset.id), e);
      });
      svg.addEventListener('focusout', (e) => this.o.onHover(null, e));
    }

    /** Fits everything in view again. */
    refit() {
      this.autoFit = true;
      this.focusId = null;
      if (still.matches) { this.fit(true); this.draw(); } else this.start();
    }
  }

  window.ForceGraph = ForceGraph;
})();
