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
3. **Your belief package is the whole state.** Everything Revival knows about what you believe is in one
   ordinary DPM package of Unilog files. Revival stores nothing else that matters. Open the same package on
   another computer, and Revival shows exactly the same thing.
4. **Files and Revival are two views of the same thing.** Whatever you do in Revival is written into the
   Unilog files, and whatever you save to the files from an editor shows up in Revival at once. Nobody has
   to leave Revival, and nobody is stopped from using an editor.
5. **Private until published.** No accounts, no telemetry. Nothing leaves your computer until you publish.

## Two kinds of use

Revival is for two things, and anyone can do both:

- **Creating:** writing statements, meaning beliefs, rules and arguments, for yourself and for others to take
  a stance on. Done with the **+** card (you write only the proposition), or in any editor.
- **Taking stances:** reading statements other people wrote, and clicking **Agree** or **Disagree**.

Both happen on the same screen. There is no separate creator mode.

## Your belief package

A DPM package laid out like any Unilog project:

```
my-beliefs/
├── unilog.json          { "roots": [".", "deps/*"], "check": ["Ana"] }
├── (DPM's manifest)     the packages you depend on, by CID
├── Ana/
│   ├── Beliefs.ul       beliefs you wrote yourself: the + card adds them here
│   └── Stances.ul       your Agree and Disagree on other people's statements
└── deps/<cid>/…         the packages you depend on, installed by DPM
```

`Ana` is your **namespace**: the name of your package's modules. Module names are global, so if everyone's
package used the same one, two of them couldn't be loaded together. When you create your package, Revival
suggests a random namespace (for example `Heron7f3a`). You can pick a pseudonym instead. Revival never
suggests your real name.

### Stances are lines of Unilog

Clicking Agree or Disagree on someone else's statement writes one line to `Stances.ul`:

```
# Written by Revival. You can edit this file: Revival picks up every change you save.
import Ethics.Kant;
import Ethics.MurdererAtTheDoor;

agree_lying_is_wrong = Ethics.Kant.lying_is_wrong;
agree_lie_to_murderer = Ethics.MurdererAtTheDoor.lie_to_murderer;
disagree_lie_saves_friend : saves_lives answering_the_murderer => false;
```

| You click | Revival writes | Which means |
|---|---|---|
| **Agree** | `agree_<name> = <Module>.<name>;`, plus the import, plus the package as a dependency | You hold this statement, as its author stated it. |
| **Disagree** | `disagree_<name> : (<proposition>) => false;`, plus the package as a dependency | You hold that it is false. |
| **No stance** | Removes the line, and any import nothing else needs | You hold neither. |

Switching between Agree and Disagree replaces one line with the other. **Undo** puts it back.

**Revival reads stances back from the files, never from anywhere else.** For any statement *P*, your stance
is:

- **Agree** if some declaration in your package proves exactly *P* (Unilog's `find --exact`). This covers a
  line Revival wrote, and also a belief you wrote yourself that says the same thing, under any name.
- **Disagree** if some declaration in your package proves exactly *P* `=> false`.
- **Both:** a conflict, shown as one (below).
- **No stance** otherwise.

So the files are the only record. If you edit `Stances.ul` by hand, or write a matching belief in
`Beliefs.ul`, your stances in Revival change to match.

Agreeing with an **argument** (a statement someone proved from other statements) links to it, so you also take
on what it rests on. The Agree button says so first: *"Agreeing with this also means agreeing with: for every X: if
lies X, then wrong X; lies answering_the_murderer."* A second option, **Agree with the statement only**, writes it
as your own belief instead (`agree_<name> : <proposition>;`), without taking on anyone's reasons.

### Depending on a package is not believing it

Your package depends on every package you have taken a stance on, including those you disagreed with. That
way your package carries what you were responding to, and opens the same way anywhere. But you can't
believe everything in a package you depend on: you may depend on Kant's package only to disagree with it.

So your beliefs are exactly:

- the statements you agreed with, and your own beliefs;
- everything those rest on: the premises of arguments you agreed with, and their premises in turn
  (Unilog's `rests-on`).

Revival shows the second kind as **held through** another belief: *"You hold this because you agreed with
`lie_is_wrong`, which rests on it."* Everything else in your dependencies is there, and
shown, but you hold no stance on it until you click.

## What you see

### The main window

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│  Revival   my-beliefs (Heron7f3a)        [ Search statements…           ]   +   Publish (3)    │
├──────────────────────┬─────────────────────────────────────────────┬───────────────────────────┤
│  SHOW                │  Ethics.Kant  ·  from QmKant…               │  lying_is_wrong           │
│  ● What I believe 12 │  ╭──────────────────────╮                   │  ─────────────────────    │
│  ○ Conflicts       1 │  │ For every X: if      │                   │  For every X: if lies X,  │
│  ○ Follows from    2 │  │ lies X, then wrong X │                   │  then wrong X.            │
│    my beliefs        │  │ ✓ Agree              │                   │  Ethics.Kant · QmKant…    │
│                      │  ╰──────────────────────╯                   │                           │
│  MY PACKAGE          │  Ethics.MurdererAtTheDoor  ·  from QmShared…│  [✓ Agree] [Disagree]     │
│    Heron7f3a.Beliefs │  ╭──────────────────────╮ ╭──────────────╮  │  [No stance]              │
│    Heron7f3a.Stances │  │ lies answering_the_  │ │ saves_lives  │  │                           │
│                      │  │ murderer             │ │ answering_…  │  │  SUPPORTS                 │
│  DEPENDENCIES        │  │ ✓ Agree              │ │ ✗ Disagree   │  │  · wrong answering_the_   │
│    Ethics (QmKant…)  │  ╰──────────────────────╯ ╰──────────────╯  │    murderer  (follows)    │
│    Ethics (QmShared…)│                                             │  CONFLICTS  none          │
│                      │  Heron7f3a.Beliefs                          │                           │
│  BROWSING            │  ╭──────────────────────╮                   │  Show source ▸            │
│    Mill (QmMill…)    │  │ For every X: if      │                   │                           │
│                      │  │ harms X, then wrong X│                   │                           │
│                      │  │ ✓ Mine               │                   │                           │
│                      │  ╰──────────────────────╯                   │                           │
└──────────────────────┴─────────────────────────────────────────────┴───────────────────────────┘
```

- **Left: what to show.** Scopes, so that a large belief set stays readable:
  - **What I believe**: every statement you hold, grouped by package and module. This is the default.
  - **Conflicts** and **Follows from my beliefs** (below).
  - **My package**, each **dependency** and each package you're **browsing**, down to single modules.
- **Middle: statements as bubbles,** rounded cards in sections, one section per module, headed by its
  package. A card shows the statement and your stance:

  | Card | Stance |
  |---|---|
  | Solid green, ✓ Agree | You agreed with it. |
  | Solid green, ✓ Mine | Your own belief, from the + card or an editor. |
  | Green outline | Held through another belief. |
  | Solid red, ✗ Disagree | You disagreed with it. |
  | Grey | No stance. |
  | Amber mark | Part of a conflict. |

  Arguments carry a small "∴ 2 premises" mark. Selecting a card dims everything except what it rests on
  and what rests on it, so support shows without drawing a tangle of lines.
- **Right: the selected statement.** The stance buttons, what it rests on and what it supports (each with
  your stance), any conflict it's in, and **Show source**: the Unilog, with its file and line, and **Open in
  editor**.

**How statements read.** Version 1 has no AI, so cards show the formula itself, made readable mechanically:
`\X. lies X => wrong X` reads *"For every X: if lies X, then wrong X."* Only the logic is put into words
(`\X.` is "for every X", `=>` is "if … then", `P => false` is "not P"). Symbols are shown as written, so the
card can't say anything the formula doesn't. Readings for symbols ("{1} is a lie") can come later.

### The + card

Clicking **+** opens a rounded card:

```
╭──────────────────────────────────────────────────────────╮
│  New belief                                              │
│                                                          │
│  Name        [ harm_is_wrong                         ]   │
│  I believe   [ \X. harms X => wrong X                ]   │
│              For every X: if harms X, then wrong X.      │
│              ✓ Well formed. Uses: wrong (in 3 packages), │
│                harms (new: used nowhere else)            │
│  Module      [ Heron7f3a.Beliefs ▾ ]                     │
│  ▸ Prove it from other statements                        │
│                                         [ Cancel ] [Add] │
╰──────────────────────────────────────────────────────────╯
```

- **Name** is the statement's tag. Revival suggests one from the proposition, and checks that it's a valid name
  and not taken in the module.
- **I believe** is the proposition, in Unilog. Under it, as you type: how the card will read, whether it is
  well formed (errors in plain words), and the symbols it uses.
- **Symbols.** Typing suggests symbols that are already in use, from your package and everything loaded, with
  how widely each is used. A symbol used nowhere else is marked **new**, and one that looks like a typo of an
  existing one gets *"Did you mean `wrong`?"* Shared symbols are what let beliefs meet, so this matters, and
  it needs no AI.
- **Buttons** insert "for every", "if … then" and "not", for people who don't know the syntax yet.
- **Prove it from other statements** (optional, for creators) opens a third field for a proof, checked live.
  With a proof, the statement is an argument rather than a belief.
- **Add** writes `harm_is_wrong : \X. harms X => wrong X;` (or `name : P = proof;`) at the end of the module,
  and the new card appears, selected. Revival checks the result before writing anything, so a card that
  doesn't check is never written: it stays open with the error.

The same card edits one of your beliefs (**Edit** on its card), and opens prefilled from **Disagree, and say
what I believe instead**.

### Conflicts

Version 1 finds conflicts without a prover:

1. **Direct:** you hold a statement and its denial. For example, you wrote *every harmful act is wrong*,
   and disagreed with someone else's statement of the same thing.
2. **Through an argument:** you hold every premise of an argument, in any loaded package, and disagree with
   its conclusion.
3. **Written:** a declaration in any loaded package proves `false`, and rests only on beliefs you hold.

Each conflict shows the statements involved, side by side, with their stance buttons: *"These can't all be
true. Change one?"* You can leave a conflict as it is. Revival marks it and never refuses a stance.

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

### Starting, opening and moving

The first screen offers:

- **Create a new belief package:** choose a folder and a namespace.
- **Open a folder:** any belief package on disk.
- **Open by CID:** Revival fetches the package and its dependencies into a folder you choose.

Since the package is the whole state, moving to another computer means opening the package there, from a copy
of the folder (a USB stick or git work fine) or from its CID, once published.

Revival may also keep caches, such as verdicts already computed, the last CID it published, and which
packages you were browsing. They save time, and losing them loses nothing.

### Finding statements to respond to

In version 1:

- **Open a package by CID** to browse it. Browsing changes nothing in your package. Taking a stance on one of
  its statements adds it as a dependency.
- **Browse a server:** a list of packages that the servers you've configured keep, newest first, with
  search by symbol and text.

Finding replies to a statement ("who disagreed with this?") needs the indexes in the main design, and is
later work.

### Publishing

**Publish** shows what changed since you last published, as statements and stances rather than code, says
plainly that published packages can't be deleted, only replaced by newer versions, then packs the package and
pushes it to your servers with DPM, and shows the new CID.

## Keeping the files and Revival in step

- **Watching.** Revival watches the package folder: the `.ul` files, `unilog.json` and DPM's manifest. When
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
- **Drafts only.** It fills in the + card's fields, for example a proposition from an English sentence. It
  never writes to the package itself: only the user's **Add** does, and Unilog checks everything.

## Not in version 1

- AI of any kind.
- Proof search beyond simple steps.
- Indexes, and finding replies to a statement.
- Comparing worldviews, topic maps and live debates (in [the Revival experience](revival-experience.md)).
- Identity, following and feeds.
- Readings for symbols, and glosses.

## What version 1 needs

**Unilog**

- Loading a project from a `SourceProvider` as a library (mostly there: `Workspace` and the commands are
  exported), with each declaration's proposition, source positions, `rests-on` and exact comparison.
- The readable rendering of a proposition ("for every X: if …, then …").
- Two dependencies providing the same module are an error today. Until Unilog can tell them apart, Revival
  must refuse a stance that would add such a dependency, and say why.

**DPM**

- Install by CID into `deps/`, add and remove dependencies, pack and push, all callable from Revival.

**unilog-server**

- A list of the packages it keeps, newest first, with simple search.

## Building it

Each step can be used on its own:

1. **Viewer.** Open a package folder, show cards by package and module, the detail panel, scopes, and live
   reload when files are saved.
2. **Stances.** Agree, Disagree and No stance, written to `Stances.ul`. Stances read back from the files.
   Held-through beliefs. Dependencies added with DPM.
3. **The + card.** Writing beliefs and arguments, with symbol suggestions.
4. **Conflicts and consequences.** The three kinds of conflict, and what follows from your beliefs, including
   the simple search.
5. **The network.** Create a package, open by CID, browse a server, publish.

## Open questions

1. **Agreeing with an argument.** Link to it, taking on its premises (recommended, and what the main button
   does), or restate only its conclusion.
2. **Namespaces.** A random one by default (recommended, for privacy) or a pseudonym the user picks.
3. **Removing dependencies.** Keep a dependency after its last stance is removed, or offer to drop it
   (recommended: offer).
4. **Electron or Tauri**, and bundling DPM, Unilog and an IPFS node (open decisions in [the main design](revival.md#open-decisions)).
