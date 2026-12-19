# Revival prototype

A clickable prototype of [Revival version 1](../../docs/design/revival-v1.md), steps 1 and 3: the viewer
(a live graph of theorems, the packages graph, search) and writing theorems one at a time. Stances, conflicts
and DPM come later.

It runs the real Unilog checker in the browser: `site/unilog.js` is Unilog's own source, bundled. Whether a
theorem checks, whether it is an axiom or an inference, and what it rests on all come from Unilog.

The packages are samples built from [`examples/`](../../examples), with made-up CIDs. Your edits are kept in
your browser only.

## Open it

Open `site/index.html` in a browser. Nothing needs installing or serving.

## Rebuild it

After changing Unilog or the sample packages, from the repository root:

```bash
npm ci
npm run grammar
node prototypes/revival/build.mjs
```

This regenerates `site/unilog.js` and `site/packages.js`. The page itself is `site/index.html`, `site/app.js`,
`site/graph.js` (the force-directed graph, with no library) and `site/style.css`, plain files with no build
step.

## Try

- Drag theorems around: the graph settles like a physical system. Drag the background to pan, scroll to zoom,
  double-click to fit everything again. Each package has its own colour and region; arrows point from a proof
  to what it uses.
- Click a theorem: what it rests on and what uses it light up, and the panel shows it in words, its
  description (the comment lines right above it in the file), and its source, which you can copy.
- **Edit theorem**, on one of your own: change its name, proposition, proof or description. Revival rewrites
  only that theorem's lines, after Unilog checks the result.
- **+ New theorem** opens beside the graph, not over it. Click theorems in the graph to put their names in the
  proof. Try the name `not_permitted`, then click `wrong_excludes_permitted` and `lie_is_wrong`: Revival offers
  to import `Ethics.Core`, and then offers to fill in the proposition Unilog works out from the proof.
- **+ New module**, in the left column: name it (say `Heron7f3a.Critiques`), describe it if you like, and it
  appears with no theorems yet. **+ New theorem here**, in its panel, starts a theorem in it.
- **Two belief sets** are open, each a package folder in a dashed box: `my-beliefs` and `kant-vs-mill`. Revival
  opens both the same way, and either can be written to. Work in `kant-vs-mill` and add an inference that
  derives a contradiction, such as `mill_vs_kant = wrong_excludes_permitted lie_is_wrong lie_is_permitted`
  (or use the red ⊥ `clash` already there). Its panel lists the five beliefs it rests on: they can't all be true.
  **Keep it in my-beliefs** fills in New theorem with `clash_refuted`, one implication: if all five, then
  false. It rests on no axioms, so adding it to `my-beliefs` adopts none of the five and imports nothing.
- **+ Open or create**, in the left column: open a package folder that isn't open, or create a new package.
  **Close this belief set** is in a set's panel.
- Select a theorem with implications in it, such as `tollens` or a kept refutation: the panel lays it out, one
  antecedent per line and the conclusion under a bar, and shows the proof step by step, forwards: the rule as
  applied, what it is applied to, then *so* and the conclusion.
- Browse **Logic.Quantifiers** (pinned, outside the set) for quantifiers other than "for every": `exists` and
  `none`, each laid out as a block, as in `everyone_loves_someone`.
- Drag the side panel's left edge, or click the button on it, to make the panel wider.
- Search for `lying`, for the symbol `lies`, or for the pattern `wrong X`.
- **Cards** shows the same theorems as cards.
- **Packages**: the dependency graph, with pinned packages outside the tree around it. Drag those too.
