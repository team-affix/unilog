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
- **Two belief sets** are open, each in a dashed box: yours, and a copy of `Debate.Clash`, someone else's
  package. Both can be written to. Click the red ⊥ node in `Debate.Clash`: it proves `false`. **Keep the
  refutation in my-beliefs** fills in New theorem with `not_saving_lives_permitted`, built from that proof:
  Mill's belief, given Kant's, leads to a contradiction. Add it, and your package records that without
  depending on Mill.
- Or derive a contradiction yourself: work in `Debate.Clash`, add an inference such as
  `wrong_excludes_permitted lie_is_wrong lie_is_permitted`, and keep the refutation from it. An axiom written
  there gets a warning: it would be a belief the package's author didn't state.
- **+ Open or create**, in the left column: open another pinned package beside the others (as a copy), or
  create a new package of your own. **Discard changes** and **Close this belief set** are in a set's panel.
- Search for `lying`, for the symbol `lies`, or for the pattern `wrong X`.
- **Cards** shows the same theorems as cards.
- **Packages**: the dependency graph, with pinned packages outside the tree around it. Drag those too.
