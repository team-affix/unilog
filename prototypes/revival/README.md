# Revival prototype

A clickable prototype of [Revival version 1](../../docs/design/revival-v1.md), steps 1 and 3: the viewer
(beliefs as cards, the packages view, search, source with live reload) and New theorem. Stances, conflicts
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

This regenerates `site/unilog.js` and `site/packages.js`. The page itself is `site/index.html`, `site/app.js`
and `site/style.css`, plain files with no build step.

## Try

- Select a card: what it rests on and what uses it light up.
- **+ New theorem**: give a name and a proposition, and leave the proof empty for an axiom. Or try
  `harms answering_the_murderer` with the proof `honesty_matters lie_to_murderer`.
- Search for `lying`, for the symbol `lies`, or for the pattern `wrong X`.
- **Source**: edit `Heron7f3a/Beliefs.ul` and press Ctrl+S, as you would in your editor. Break it, and
  Revival keeps showing the last version that checked.
- **Packages**: your dependency tree, with pinned packages you don't believe around it.
