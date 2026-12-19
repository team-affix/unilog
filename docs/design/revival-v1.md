# Design: Revival version 1

Status: proposal. Nothing here is implemented.

This is what the first version of Revival does, and no more. [Revival](revival.md) and
[the Revival experience](revival-experience.md) describe where it may go later. Where they differ from this
document, this one wins.

## Principles

1. **Heresy is allowed.** Revival exists so that people can state what they actually believe, however
   unpopular. Nothing in Revival filters, judges or ranks beliefs by how acceptable they are, and nothing
   needs anyone's permission.
2. **No built-in AI.** Most AI people use is run by a few large providers, and what users tell them can be
   demanded by governments. A system for honest belief can't send people's beliefs there. Version 1 has no
   AI at all. A later version may let users plug in a model of their own choosing, including one on their
   own computer ([below](#ai-later)).
3. **Revival works on DPM packages.** DPM (the Distributed Package Manager) was built for Unilog: a package
   can be held by many nodes and registries at once, so ideas someone wants gone are hard to eradicate.
   Revival opens the source folder of a DPM package, and relies on DPM's layout.
4. **The package is the whole state.** Everything Revival knows about what you believe is in the package's
   Unilog files. Revival stores nothing else that matters. Open the same package on another computer, and
   Revival shows exactly the same thing.
5. **Most of Revival works offline, without DPM or IPFS.** Viewing, searching, taking stances, writing
   beliefs and finding conflicts need only the files. Publishing and fetching need DPM and a running IPFS
   node (Kubo), and Revival says so when they're missing. Version control is up to the user.
6. **Files and Revival are two views of the same thing.** Whatever you do in Revival is written into the
   Unilog files, and whatever you save to the files from an editor shows up in Revival at once. Nobody has
   to leave Revival, and nobody is stopped from using an editor.
7. **Private until published.** No accounts, no telemetry. Nothing leaves your computer until you publish.

## Two kinds of use

Revival is for two things, and anyone can do both:

- **Creating:** writing statements, meaning beliefs, rules and arguments, for yourself and for others to take
  a stance on. Done with **New theorem** (a name, a proposition and, optionally, a proof), or in any editor.
- **Taking stances:** reading statements other people wrote, and clicking **Agree** or **Disagree**.

Both happen on the same screen. There is no separate creator mode.

## Your belief package

Revival opens the source folder of a DPM package:

```
my-beliefs/
├── (DPM's manifest)     the package's dependencies, by CID
├── unilog.json          { "roots": [".", "deps/*"], "check": ["Ana"] }
├── Ana/
│   ├── Beliefs.ul       theorems you wrote yourself: New theorem adds them here
│   └── Stances.ul       your Agree and Disagree on other people's statements
└── deps/<cid>/…         the packages it depends on, installed by DPM
```

Revival expects this layout: the package's own modules, and its dependencies in `deps/`. Each package's
manifest says what it depends on, which is how Revival draws the dependency tree.

`Ana` is your **namespace**: the name of your modules. Module names are global, so if everyone used the same
one, two people's beliefs couldn't be loaded together. When you create a belief package, Revival suggests a
random namespace (for example `Heron7f3a`). You can pick a pseudonym instead. Revival never suggests your real
name.

### What you believe

**Everything in the package you have open, and in everything it depends on: every axiom and every theorem in
every Unilog file in the package folder, `deps/` included.** There is no other kind of belief. Hidden
folders, such as `.git`, are skipped.

Two reasons settle it:

- **Derivation forces it.** Anyone can infer a new theorem from what is in their dependencies, and the
  theorem then sits in their own package, so they believe it. A theorem is only as good as the axioms it
  rests on, so they believe those axioms too. Belief can't stop at the edge of their own files.
- **It is simple.** What you believe is exactly what is in your tree. Revival never has to guess, and you
  never have to remember which parts of a dependency you meant.

It holds for every package alike. Someone maintaining a mathematics library opens it in Revival, and what it
shows as believed is that library and everything it builds on.

**So you depend only on packages you accept entirely.** There is never a reason to depend on something you
disagree with:

- **Disagreeing needs no dependency.** A denial restates the proposition (`P => false`), and symbols are
  global, so it means the same with or without the other package.
- **Vocabulary needs no dependency.** Symbols are global too. You depend on a vocabulary package only if you
  accept what it says about its symbols, such as "nothing is both wrong and permitted".
- **Reasoning about a view you don't hold needs no dependency either.** State it conditionally. This holds
  without believing Kant's rule, and rests on no axioms at all:

  ```
  if_kant_then_wrong : (\X. lies X => wrong X) => lies answering_the_murderer => wrong answering_the_murderer
      = \K L. K L;
  ```

- **A package that shows that two others conflict**, such as `Debate.Clash`, believes a contradiction by
  this rule, which is exactly what it demonstrates. Opened in Revival, it shows as a conflict. Nobody's
  worldview depends on it.

This also asks something of authors: publish small packages that each say one thing, so that people can
accept exactly what they agree with.

### Stances are lines of Unilog

Clicking Agree or Disagree on a statement from a package you are browsing writes one line to `Stances.ul`:

```
# Written by Revival. You can edit this file: Revival picks up every change you save.

agree_lie_to_murderer : lies answering_the_murderer;
disagree_lie_saves_friend : saves_lives answering_the_murderer => false;
```

| You click | Revival writes | Which means |
|---|---|---|
| **Agree** | `agree_<name> : <proposition>;` | You hold this statement: not the rest of its package, and not its author's reasons. |
| **Agree with the argument** (arguments only) | The argument and its premises, copied into your package (from `unilog proof --flat`) | You hold this argument and exactly the premises it uses. |
| **Disagree** | `disagree_<name> : (<proposition>) => false;` | You hold that it is false. |
| **Adopt package** | The package, as a dependency (with DPM) | You believe everything in it, and in everything it depends on. |
| **No stance** | Removes the line | You hold neither. |

Agree, Disagree and No stance add no dependency. Only **Adopt package** does, and before it does, Revival
shows how many statements it would add (counting the package's own dependencies) and any conflict they would
create with what you already believe.

Switching between Agree and Disagree replaces one line with the other. **Undo** puts it back.

**Revival reads stances back from the files, never from anywhere else.** For any statement *P*, your stance
is:

- **Agree** if some declaration in your package or its dependencies proves exactly *P* (Unilog's
  `find --exact`). This covers a line Revival wrote, a belief you wrote yourself that says the same thing under
  any name, and anything in a package you adopted.
- **Disagree** if some such declaration proves exactly *P* `=> false`.
- **Both:** a conflict, shown as one (below).
- **No stance** otherwise.

So the files are the only record. If you edit `Stances.ul` by hand, or write a matching belief in
`Beliefs.ul`, your stances in Revival change to match.

### Changing your mind

- **About a statement in your own files:** Revival flips or removes its line. If your own arguments use it,
  they would no longer check, so Revival lists them first: *"2 of your arguments use this. Stop believing them
  too?"* Removing a premise removes what was built on it, and **Undo** brings everything back.
- **About a statement in a dependency:** it can't be edited, since its content is its CID. Revival
  offers to drop the package and keep the rest: it removes the dependency, and copies into your package every
  other statement from it that you still hold, as a checklist with everything ticked. You end up believing
  exactly what you did before, minus the one statement, and can then disagree with it.

## What you see

### The main window

Revival has two views, switched at the top of the window: **Beliefs**, the statements themselves (below), and
**Packages**, the packages they come from ([below](#packages)).

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│  Revival   my-beliefs (Heron7f3a)        [ Search statements…           ]   +   Publish (3)    │
├──────────────────────┬─────────────────────────────────────────────┬───────────────────────────┤
│  SHOW                │  Ethics.Kant  ·  dependency QmKant…         │  lying_is_wrong           │
│  ● Complete set   12 │  ╭──────────────────────╮                   │  ─────────────────────    │
│  ○ Conflicts       1 │  │ For every X: if      │                   │  For every X: if lies X,  │
│  ○ Follows from    2 │  │ lies X, then wrong X │                   │  then wrong X.            │
│    my beliefs        │  │ ✓ Adopted            │                   │  Ethics.Kant · QmKant…    │
│                      │  ╰──────────────────────╯                   │  Believed: you adopted    │
│  MY PACKAGE          │  Heron7f3a.Stances                          │  its package.             │
│    Heron7f3a.Beliefs │  ╭──────────────────────╮ ╭──────────────╮  │                           │
│    Heron7f3a.Stances │  │ lies answering_the_  │ │ saves_lives  │  │  [Drop the package…]      │
│                      │  │ murderer             │ │ answering_…  │  │                           │
│  DEPENDENCIES        │  │ ✓ Agree              │ │ ✗ Disagree   │  │  SUPPORTS                 │
│    Ethics (QmKant…)  │  ╰──────────────────────╯ ╰──────────────╯  │  · wrong answering_the_   │
│                      │                                             │    murderer  (follows)    │
│  BROWSING            │  Heron7f3a.Beliefs                          │  CONFLICTS  none          │
│    Ethics (QmShared…)│  ╭──────────────────────╮                   │                           │
│    Mill (QmMill…)    │  │ For every X: if      │                   │  Show source ▸            │
│                      │  │ harms X, then wrong X│                   │                           │
│                      │  │ ✓ Mine               │                   │                           │
│                      │  ╰──────────────────────╯                   │                           │
└──────────────────────┴─────────────────────────────────────────────┴───────────────────────────┘
```

- **Left: what to show.** Scopes, so that a large belief set stays readable:
  - **Complete belief set**: everything in the package and its dependencies, grouped by package and module.
    This is the default. It isn't called "what I believe": a package can just as well be someone else's
    position, written out to steelman it.
  - **Conflicts** and **Follows from my beliefs** (below).
  - **My package**, each **dependency** and each package you're **browsing**, down to single modules.
- **Middle: a live graph of the statements.** Each theorem is a node, and each proof links to what it uses,
  with an arrow. The graph is force-directed and alive, as in Obsidian: nodes push each other apart, links
  pull, and theorems gather in regions by module. Regions nest by the module's dotted name: `Ethics.Kant`
  and `Ethics.Core` are circles inside an `Ethics` circle, even when they come from different packages, and a
  name part with a single module under it is folded into it (`Logic.Prelude` is one circle). A node's colour
  says which package it comes from. Each region's name is clickable: it opens the module in the right-hand
  panel (its package and file, what it imports and what imports it, its theorems, and **Show only this
  module**). Clicking a name part like `Ethics` shows the modules under it, which can come from several
  packages: a package can hold several modules, and modules that share a name part can come from different
  packages. **+ New module**, under this package's modules in the left column, adds a module: a name
  (letters, digits, `_` and `'`, with dots between parts; it should start with the package's own name part,
  so that it can't clash with another package's modules) and an optional description. Revival creates the
  file the name maps to (`Heron7f3a.Critiques` → `Heron7f3a/Critiques.ul`), with the description as a
  comment at its top, and Unilog checks it. Modules are added only to the root package: a dependency is what
  someone else published. Drag a node and its neighbours
  follow; drag the background to pan; scroll to zoom. Axioms are solid dots, inferences are rings marked ∴,
  and a node grows with how much uses it. Hovering shows the statement in words. Selecting one lights up what
  it rests on and what uses it, and fades the rest. Theorems outside the current scope that link into it are
  shown small, so the links have somewhere to go.

  **Cards** shows the same statements as rounded cards in sections, one section per module, headed by its
  package (as in the sketch above). A card shows the statement and your stance:

  | Card | Stance |
  |---|---|
  | Solid green, ✓ Mine | Your own theorem, from New theorem or an editor. |
  | Solid green, ✓ Agree | You agreed with it, so it's in your package. |
  | Green outline, ✓ Adopted | In a package you depend on, so you believe it. |
  | Solid red, ✗ Disagree | You disagreed with it. |
  | Grey | In a package you are browsing, and no stance. |
  | Amber mark | Part of a conflict. |

  Arguments carry a small "∴ 2 premises" mark. Selecting a card dims everything except what it rests on
  and what rests on it.
- **Right: the selected statement.** What it says, **laid out**, and its description. Laid out, a "for every"
  opens an indented block, and so does any other quantifier. Unilog builds in only "for every"; another
  quantifier is a symbol handed a proposition with a gap (`exists \X. loves X lois`, `none \X. perfect X`),
  so it is shown by its own name, *exists X* or *none X*, with what follows indented under it. Unilog's
  printer would write `none \X. perfect X` as `none perfect`, the same proposition; Revival keeps the gap as
  written, so the quantifier still reads as one. A chain of implications is a rule: one line per antecedent (*if*, *and*), a
  bar, and the conclusion under it (*then*), so that a long implication, like a refutation with five
  antecedents, reads one antecedent at a time. An antecedent that is itself a rule is laid out the same way,
  inside it, and when the proof begins by assuming the antecedents, each carries the name the proof gives it.
  There is no one-sentence form in the panel: the layout is how a proposition is read there. (Lists, cards
  and tooltips, which have one line, still say it in one line.) For an
  inference, **Proof, step by step** follows, read forwards. A step that applies a rule shows the rule as
  applied there, its "for every"s filled in as Unilog matched them (*if loves lois superman, then exists X:
  loves X superman*, by `exists_intro`), then each thing it is applied to, indented, as a step of its own, then
  *so* and what follows. A theorem or an assumption used on its own is one line, saying which it is (*by axiom
  lois_loves_superman*, *by assumption H*); a theorem's name can be clicked, and shows its general statement on
  hover. Assumptions open a scope, marked down its side, which ends with *so* the implication they make. (The
  first version went from the conclusion down, and left out the rule as applied: a premise then seemed to come
  from nowhere, and an introduction read like an elimination.) Every line's proposition comes from Unilog, as it
  checked the proof. Then the **proposition**
  and, for an inference, the **proof**, each in a box of its own as Unilog source, to read or copy (when the
  file leaves the proposition out, the box shows what Unilog works out, and says so).
  The panel can be made wider, for a long proof: drag its left edge, or click the button on that edge to widen
  it to half the window (click again to put it back). Its width is kept from one session to the next. Then the stance
  buttons, what it rests on and what it supports (each with your stance), any conflict it's in, its module,
  package and file, and **Copy source** for the whole theorem. **Edit** changes one of your own theorems
  (below). A theorem in a dependency can't be changed, because its package is fixed by its CID; **Edit a
  copy** starts a new theorem in your package from it instead.

**Revival is not an editor of files.** It works one theorem at a time: there is no view of a whole file to
type into. Anything beyond one theorem (reordering a file, comments between theorems, moving a module) is
done in a text editor, and Revival picks the change up when the file is saved.

**Descriptions.** The comment lines above a theorem, however many, back to the code before it (the previous
theorem, or the imports), are its description; blank lines between them separate paragraphs. It is shown
under the statement and in its tooltip. New theorem and Edit write the description back as those comment
lines. So a description is plain Unilog, readable in any editor, and needs nothing new in the language.

**How statements read.** Version 1 has no AI, so cards show the formula itself, made readable mechanically:
`\X. lies X => wrong X` reads *"For every X: if lies X, then wrong X."* Only the logic is put into words
(`\X.` is "for every X", `=>` is "if … then", `P => false` is "not P"). Symbols are shown as written, so the
card can't say anything the formula doesn't. Readings for symbols ("{1} is a lie") can come later.

### New theorem

**+ New theorem** opens in the right-hand panel, beside the graph, not over it: the graph stays live while you
write, and clicking a theorem in it puts its name in the proof. That is how a proof gets built, by picking
what it uses.

```
╭──────────────────────────────────────────────────────────╮
│  New theorem                                             │
│                                                          │
│  Name         [ lie_harms                            ]   │
│  Proposition  [ harms answering_the_murderer         ]   │
│               (for every) (if … then) (not)              │
│               harms answering_the_murderer               │
│  Proof        [ honesty_matters lie_to_murderer      ]   │
│               optional: leave it empty for an axiom      │
│  Module       [ Heron7f3a.Beliefs ▾ ]                    │
│  harms · in 3    answering_the_murderer · in 4           │
│  ✓ Unilog: an inference. The proof checks, and it rests  │
│    on 2 axioms: lie_to_murderer, honesty_matters.        │
│                                         [ Cancel ] [Add] │
╰──────────────────────────────────────────────────────────╯
```

- **Name** is the theorem's tag. Revival checks that it's a valid name and not taken in the module.
- **Proposition** is what the theorem says, in Unilog. Under it, as you type: how the card will read, and
  errors in plain words. Buttons insert "for every", "if … then" and "not", for people who don't know the
  syntax yet.
- **Proof** is optional. Leave it empty and the theorem is an axiom: a belief held without argument. Fill it
  in and Unilog checks it, and the theorem is an inference.
- **The proposition can be left to Unilog.** Given a proof, Unilog works out what it proves (`name = proof;`
  is a valid declaration), so the proposition may be left empty. Revival shows what Unilog works out, in words,
  with **Fill it in**. And when a proposition is given but the proof proves something else, Revival says what
  the proof does prove, with **Use that instead**.
- **Imports in one click.** When the proof uses a theorem from a module that the module being written in
  doesn't import (Unilog: *"Module Ethics.Core is not imported"*), Revival offers **Import Ethics.Core**,
  which adds `import Ethics.Core;` after the module's other imports (Unilog wants imports before
  declarations), once Unilog has checked that the import itself is fine.
- **Description** is optional: a sentence or two in the author's own words, kept as comment lines above the
  theorem.
- **Revival never decides which kind a theorem is.** Unilog does, from whether it has a proof, and Revival
  shows what Unilog reports (as `unilog summary --json` gives each declaration's `kind`). Axioms and inferences
  are drawn differently everywhere: axioms as solid bubbles, inferences as outlined cards marked ∴ with what
  they rest on.
- **Symbols** used in the proposition are listed with how widely each is used in what's loaded. A symbol used
  nowhere else is marked **new**, and one that looks like a typo of an existing one gets *"Did you mean
  `harms`?"* Shared symbols are what let beliefs meet, so this matters, and it needs no AI.
- **Add** writes `name : proposition;`, `name = proof;` or `name : proposition = proof;` (with the
  description's comment lines above it) at the end of the module, and the new node appears, selected. Revival checks the result with Unilog before writing anything, so a theorem that
  doesn't check is never written: the card stays open with Unilog's error.

The same panel edits one of your theorems (**Edit**): its name, proposition, proof and description. Saving
replaces exactly that theorem's lines, and its description's, after Unilog checks the whole result, so a
change that would break something that uses the theorem is refused with Unilog's error. **Delete** removes it,
unless something uses it. The panel also opens prefilled from **Disagree, and say what I believe instead**.

### Search

One search box, at the top of the window (also **Ctrl+K**), over everything loaded: your package and its
dependencies, and any package you're browsing. Choosing a result selects its card. Results are grouped by how
they matched:

- **Names:** declarations whose name contains the words (`lying` finds `lying_is_wrong`), and modules and
  packages by name.
- **Symbols:** every statement that uses a symbol (`lies`), with how widely each symbol is used.
- **Text:** the words anywhere in the files, comments included.
- **Formal matches,** when what you type is a proposition. Uppercase names are variables, as in Unilog:
  - **Proves this:** statements that give it directly, the same or more general (Unilog's `find`).
    `wrong bob` finds `\X. wrong X`.
  - **Matches this pattern:** statements that are special cases of it (`find` the other way round).
    `wrong X` finds `wrong answering_the_murderer`.
  - **Concludes this:** rules whose conclusion matches, whatever their premises. `wrong X` finds
    `\X. lies X => wrong X`. This is how to ask "what argues that something is wrong?"

Filters narrow the results: where (what I believe, what I'm browsing, or both), kind (beliefs or arguments),
and stance.

### Conflicts

Version 1 finds conflicts without a prover:

1. **Direct:** you hold a statement and its denial. For example, you wrote *every harmful act is wrong*,
   and disagreed with someone else's statement of the same thing.
2. **Through an argument:** you hold every premise of an argument, in any loaded package, and disagree with
   its conclusion.
3. **Written:** a declaration in any loaded package proves `false`, and rests only on beliefs you hold.

Each conflict shows the statements involved, side by side, with their stance buttons: *"These can't all be
true. Change one?"* You can leave a conflict as it is. Revival marks it and never refuses a stance.

### Belief sets side by side

One Revival window can hold several belief sets: a belief set is a package together with everything it depends
on. Each is a package folder somewhere on your computer, and Revival is a view into its source. Your own is one;
another can be someone else's, opened to look for what's wrong with it. Revival opens them all the same way and
doesn't know which is yours: you do. Seeing them next to each other, in one window, is the
point: you reason about other people's beliefs and your own at the same time, and faults in theirs can show you
something about yours.

- **Every open set is a package folder, and Revival writes to each the same way.** A package someone else has
  published is opened the same way, once DPM has put its source in a folder. In every set, the dependencies stay
  as published: they are fixed by their CIDs.
- **Each open set is a dashed box** in the graph, around its module circles, labelled with the package and
  folder. The boxes sit side by side and never contain one another. A theorem that two sets both hold, like a shared
  dependency, is drawn in each box, and selecting it in one lights it up in the others.
- **You work in one set at a time.** The left column lists the open sets, and below them the scopes of the one
  you're working in; the panel, search, cards, New theorem and New module are about that set. Clicking another box's name,
  or a theorem in it, moves the work there. While you write a theorem, clicking one in another box puts its
  name in the proof only if your set holds it too: otherwise the panel says so, and **Edit a copy** is the way
  to bring it over.
- **Open or create** opens another package folder (a folder picker, in the app), or makes a **New package**:
  a name, a namespace, and what it depends on. Opening a set makes it a dependency of nothing, so none of it
  joins another set. (Revival asks DPM to create a new package.)
- The **Packages** view shows the trees of every open set together, so shared dependencies are visible as
  shared.
- Only the narrower scopes (a module, a dependency) show one set on its own.

### Keeping a refutation

This is how one shows that someone's beliefs are wrong. Step into their set, and derive a contradiction there
with **inferences**: an inference makes explicit what the set already holds, so it adds nothing to what it
believes. (An axiom would add a belief. Revival doesn't stop you, since it doesn't know whose set is whose, and
the refutation stays honest anyway: an axiom the other set doesn't hold becomes one of its premises.)

A theorem that proves `false` is a contradiction, drawn red with ⊥. It means the beliefs it rests on can't all
be true together. Another set can record that without believing any of them, and without depending on the
package they come from.

On a contradiction, the panel lists the axioms it rests on, under *These can't all be true*, and offers **Keep it
in** each other open set. Revival builds one theorem from the contradiction's proof, mechanically:

- each axiom the contradiction rests on becomes a premise, an assumption of the proof;
- each inference it goes through is written out in full, down to those axioms.

The result is a single implication, *if A1 and … and An, then false*, read as *not all of: A1; …; An*. It rests on
no axioms: it is true by logic alone, whatever anyone believes. So keeping it adopts none of A1…An, adds no
import and no dependency, and is one node in the graph, with no links. Having a proof by contradiction is not
believing its antecedents: it only says that all of them together force `false`. With one premise it is *not
A1*. This is constructive: it is not a proof of "the opposite" of each belief, which would need excluded middle.
For the sample's Kant-versus-Mill clash, it is

```
# These 5 beliefs can't all be true: together they prove false (Debate.Clash.clash, in kant-vs-mill).
# They come from Ethics.Core (bafybeigc0re7eth1cs), Ethics.Kant (bafybeik4ntl1ng1swr0ng),
# Ethics.MurdererAtTheDoor (bafybeimurd3r4tthed00r), Ethics.Mill (bafybeim1llut1l1ty).
clash_refuted : (\X. wrong X => permitted X => false) => (\X. lies X => wrong X) =>
    lies answering_the_murderer => (\X. saves_lives X => permitted X) => saves_lives answering_the_murderer => false =
    \Wrong_excludes_permitted Lying_is_wrong Lie_to_murderer Saving_lives_permitted Lie_saves_friend.
        Wrong_excludes_permitted (Lying_is_wrong Lie_to_murderer) (Saving_lives_permitted Lie_saves_friend);
```

Its description names where each premise comes from: by CID if published, by folder if not. It opens in New
theorem, filled in, in the module last written in, so it can be moved, renamed or reworded before it is added,
and Unilog checks it like anything else. Building it could later move into Unilog itself, as a command.

What it does for the set that keeps it: if that set holds all of the premises but one, Revival can find *not*
that one in a step (the refutation applied to the others), so it shows which belief of the other set is at odds
with this one. If the set holds every premise, it proves `false` itself, which is a conflict Revival shows.

"Absurd" in the everyday sense works the same way: *the sky is red* is absurd only given what you believe
about the sky. Write those beliefs as axioms in your own package, and their claim leads to `false` together
with yours.

### Follows from my beliefs

Statements you haven't taken a stance on that follow from what you hold:

- **Written arguments** in loaded packages whose premises you all hold.
- **Simple steps Revival finds itself:** your rules applied to your facts, a few steps deep. If you hold
  *every lie is wrong* and *answering the murderer falsely is a lie*, Revival finds *answering the murderer
  falsely is wrong*. This is a small, bounded search, not AI, and every proof it finds is checked by Unilog
  before it is shown.

Each comes with **Agree** and **Disagree**. Agreeing writes the proof into your package, so it is part of the
record. Disagreeing creates a conflict, which shows you which premise you'd have to give up. Going back and
forth like this is how someone refines their view without writing anything.

### Packages

A view of the packages themselves, drawn as a live graph you can move around in, not a list. Like the
theorems graph it is force-directed: drag a package and the rest follow, pan, zoom. Dependencies flow left to
right from the open package, and pinned packages outside the tree float in a band above it:

```
                 ON THIS COMPUTER (pinned, not in your tree)
                     ○ Mill.Ethics        ○ Physics.Basics
                          ○ Debate.Clash          ○ Arith.Peano

    ┌────────────────────┐
    │  ◉ my-beliefs      │──────▶ ● Ethics.Kant ───────▶ ● Ethics.Core
    │    Heron7f3a       │                                  ▲
    │    14 statements   │──────▶ ● Logic.Prelude           │
    └────────────────────┘──────▶ ● Ethics.Scenarios ────────┘
                                     ⚠ 1 conflict
```

- **Names.** A package has no name of its own: it is its CID. So Revival names a package by the modules it
  holds (`Ethics.Kant`), with the start of its CID under it. The open package is named by its folder.
- **Your tree.** The open package is the root, and every package it depends on is a node, with arrows from
  each package to what it depends on. Every node in the tree is believed. A node's size shows how many
  statements it holds, and a mark shows any conflict in it.
- **On this computer.** DPM packages pinned in your local IPFS node that contain Unilog (`.ul`) files, and
  aren't in your tree, float around it,
  dimmed: things you have, but don't believe. This part needs Kubo running. Without it, Revival shows your
  tree only.
- **Selecting a package** opens its details: name and CID, its modules, how many beliefs and arguments it
  holds, what it depends on, which packages in your tree depend on it, any conflict involving it, and its
  statements as cards.
- **Actions:** **Browse** (its statements, without believing them), **Adopt** (drag it into your tree, or the
  button: shows what it would add, then installs it with DPM), **Drop** (with the offer to keep the rest of
  what it says), **Open in Revival** (make it the root), and **Copy CID**.
- **Zooming in** on a package shows its modules as nodes, and zooming into a module shows its statements, so
  the same map goes from your whole tree down to a single belief.

### Starting, opening and moving

The first screen offers:

- **Create a new belief package:** choose a folder and a namespace.
- **Open a package:** a package source folder on disk. Further packages open beside it, each in a box of its
  own ([above](#belief-sets-side-by-side)).
- **Open by CID** (with DPM): Revival fetches a published package and its dependencies into a folder you
  choose.

Since the package is the whole state, moving to another computer means opening it there: a copy of the folder
(a USB stick or git work fine), or its CID, once published.

Revival may also keep caches, such as verdicts already computed, the last CID it published, and which
packages you were browsing. They save time, and losing them loses nothing.

### Finding statements to respond to

In version 1, **browse a package** from the packages view: one pinned on your computer, another package folder
on disk, or (with DPM) one fetched by CID into Revival's cache. Nothing you browse is believed, and browsing
changes nothing in your package. A stance on one of its statements writes a line in yours. Only **Adopt**
makes it a dependency.

Later: browsing over IPFS directly, without a local node, lists of what registries keep, and finding replies
to a statement ("who disagreed with this?"), which needs the indexes in the main design.

### Publishing

**Publish** runs `dpm pack` on the open package. Packing puts it into the IPFS node on your computer (Kubo)
and gives it its CID, and IPFS does the rest: anyone you give the CID to can fetch it. Dependencies are not
packed again. They are referred to by their CIDs, which DPM knows.

Before packing, Revival shows what changed since you last published, as statements and stances rather than
code, and says plainly that a published package can't be deleted, only replaced by newer versions. **Packing
is publishing:** once the package is in your node, anyone who learns its CID can fetch it while your node is
online. Revival then shows the new CID.

### Revival and DPM

Revival calls DPM for four things: packing the open package, fetching a package by CID, adding or removing a
dependency, and listing what is pinned on this computer (through Kubo). Everything else reads the files
directly, which is why most of Revival works without DPM or Kubo:

| Works with only the files | Needs DPM and a running Kubo |
|---|---|
| Viewing, search, the dependency tree, stances, New theorem, conflicts, what follows, changing your mind about your own statements | Publishing, opening and browsing by CID, adopting and dropping packages, packages pinned on this computer |

The four calls sit behind one small interface. If people later want another package manager, the commands
Revival runs for each can be made configurable.

## Keeping the files and Revival in step

- **Watching.** Revival watches the package folder: the `.ul` files, `unilog.json`, and the manifests. When
  something is saved, Revival reloads with Unilog (after a short pause, so a burst of saves counts as one) and
  updates the cards in place, keeping the selection.
- **Errors in a file.** If a saved file doesn't check, for example halfway through an edit, Revival keeps
  showing that file's last good state, with a banner naming the file and line. It doesn't write to that
  file until it checks again. Everything else keeps working.
- **Writing.** Revival changes as little as possible: it inserts or removes whole declarations and import lines
  at positions from Unilog's parser, and never reformats, reorders or drops comments. It checks the result in
  memory first, through Unilog's `SourceProvider`, and writes the file in one step.
- **Edits from both sides.** If a file changed on disk since Revival read it, Revival reads it again and
  applies its edit to the new version, rather than overwriting it. An editor with unsaved changes to the same
  file sees that the file changed on disk, and asks (VS Code does), so neither side silently overwrites the
  other.
- **Names Revival writes** are `agree_<name>` and `disagree_<name>`, with a number added if taken. A line you
  wrote by hand counts exactly like one Revival wrote. Revival asks before removing a line you wrote.

## Privacy

- **No accounts, no telemetry, no crash reports.** Revival talks only to your IPFS node and the servers you
  list.
- **A package that is never published never leaves your computer.**
- **Publishing reveals your network address.** When your IPFS node publishes, it announces to the network
  that it has your package, along with its address. Anyone watching can link the package to that address.
  Running the node behind a VPN or similar avoids this. Revival says so on the publish screen, and its
  settings should make routing the node through one easy.
- **Your namespace is the only name in your package.** Revival suggests a random one.

## AI later

Not in version 1. When it comes:

- **Off by default.** Nothing in Revival needs it.
- **Bring your own model.** The user points Revival at a model server of their choice: on their own computer,
  on a machine they control, or a provider they trust. Revival speaks a common interface that most local
  model servers already offer, and has no default provider, no bundled key and no service of its own in
  between. An offline model, such as the one you are building, would plug in here.
- **Shows what it sends,** before sending.
- **Drafts only.** It fills in New theorem's fields, for example a proposition from an English sentence. It
  never writes to the package itself: only the user's **Add** does, and Unilog checks everything.

## Not in version 1

- AI of any kind.
- Proof search beyond simple steps.
- Indexes, and finding replies to a statement.
- Topic maps and live debates (in [the Revival experience](revival-experience.md)). Belief sets side by side
  are the start of comparing worldviews.
- Identity, following and feeds.
- Readings for symbols, and glosses.

## What version 1 needs

**Unilog**

- Loading a project from a `SourceProvider` as a library (mostly there: `Workspace` and the commands are
  exported), with each declaration's proposition, source positions, `rests-on` and exact comparison.
- Loading **every** `.ul` file in a package and its `deps/`, not only those reached by imports, since all of
  it is believed. Today `unilog check` follows imports from the modules it is told to check. A file
  outside every root in `unilog.json` can't be loaded as a module, so Revival must point it out.
- For **Agree with the argument**: copying an argument with its premises into another module, renaming what
  would clash. `unilog proof --flat` already lists everything a proof relies on, in order.
- For search: `find` the other way round (statements that are special cases of a query). Matching only the
  conclusion of a rule is Revival's own, on top of the same matching.
- The readable rendering of a proposition ("for every X: if …, then …").
- Two dependencies providing the same module are an error today. Until Unilog can tell them apart, Revival
  must refuse to adopt a package that would add such a dependency, and say why.

**DPM**

- Packing, installing by CID into `deps/`, adding and removing dependencies, and listing the DPM packages
  pinned in the local node that contain `.ul` files, all callable from Revival.
- Manifests that Revival can read without DPM installed, for the dependency tree.

## Building it

Each step can be used on its own:

1. **Viewer.** Open a package, show cards by package and module, the detail panel, scopes, search, the
   dependency tree in the packages view, and live reload when files are saved.
2. **Stances.** Agree, Disagree and No stance, written to `Stances.ul`, and stances read back from the
   files. Changing your mind about your own statements.
3. **New theorem.** Writing axioms and inferences, with symbol suggestions.
4. **Conflicts and consequences.** The three kinds of conflict, and what follows from your beliefs, including
   the simple search.
5. **DPM.** Publish, open and browse by CID, adopt and drop packages, and packages pinned on this computer.

A clickable prototype of steps 1 and 3 is in [`prototypes/revival`](../../prototypes/revival), with sample
packages and the real Unilog checker running in the browser.

## Open questions

1. **Namespaces.** A random one by default (recommended, for privacy) or a pseudonym the user picks.
2. **Which folders to skip** when collecting beliefs: hidden ones only (recommended), or also what
   `.gitignore` lists.
3. **Electron or Tauri**, and bundling DPM, Unilog and an IPFS node (open decisions in [the main design](revival.md#open-decisions)).
4. **Introducing a symbol.** Unilog has no declaration for a new symbol: `harms` exists as soon as a
   proposition uses it. Revival flags a symbol used nowhere else as new, but a symbol can't carry a
   description of its own. A Unilog form for introducing a symbol (a name and a description, perhaps its
   arity) would give Revival something to show for it and catch typos for certain. A change to Unilog, so
   not decided here.
