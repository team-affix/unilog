# Design: Revival

Status: proposal. Nothing here is implemented. What the first version does is in
[Revival version 1](revival-v1.md), which wins where the two differ.

Revival is a platform for formal debate built on Unilog and DPM. People state beliefs, argue from them and
attack each other's arguments, and every argument is checked. Nobody has to trust a server, and nobody's
identity counts toward anything.

## The short version

- **Revival is a desktop application, not a site.** You install it and it runs on your computer, on top of
  the same DPM, IPFS node and Unilog you would use from the command line. It is the friendly face of those
  tools: it shows what they find and does what you'd otherwise type. Your computer is a full IPFS peer, so it
  can publish, keep copies and check everything itself. There is no Revival server.
- **Every debate move is a DPM package.** Beliefs, arguments, attacks and revisions are packages that depend
  on the packages they answer, by CID. There is no debate database. A debate is the graph that packages
  form by citing each other.
- **Analysis is computed, never declared.** Whether a package has been refuted, where two positions clash,
  and what a position commits its author to all follow from Unilog's verdicts. Since a CID never changes, each
  verdict holds for good: it is computed once, cached forever, and anyone can recompute it.
- **Servers can leave things out, but they can't lie.** Finding packages needs indexes, which are servers.
  Every result an index returns is re-checked by the client, so a dishonest index can hide an attack but
  cannot invent one. Querying several indexes makes hiding hard.
- **No built-in AI.** Revival must allow heresy, and most AI is run by a few providers whose records
  governments can demand, so Revival never sends anyone's beliefs to one. Version 1 has no AI. Later, users
  can plug in a model of their own choosing, and then AI proposes and Unilog decides.

```
 ┌──────────────────────────────── Revival (desktop application) ────────────────────────────────┐
 │  UI: arenas, argument maps, crux view, composer     AI assistant (optional, the user's own)   │
 │  Analysis engine: basis, refutations, clashes, cruxes, repairs  ── built on ──▶ Unilog        │
 │  Local cache of verdicts, keyed by CID (never invalidated)                                    │
 └───────────┬───────────────────────────────────────────────┬───────────────────────────────────┘
             │ fetch / publish by CID (DPM)                  │ "what cites this CID?" (several, in parallel)
             ▼                                               ▼
   IPFS: the user's own node (Kubo), on              Indexers: unilog-servers that also answer queries
   the same computer                                 about the packages they keep. Anyone can run one.
             │                                               │
             └──────────── the same content, checked against its CID everywhere ─────────────┘
```

## What to drop or reframe

- **"Is this package consistent?" can't be answered.** Consistency is undecidable for this logic. What Revival
  can say for certain, and for good, is *"this package has been refuted, and here is the proof"*. The other
  answer is always *"no contradiction found yet"*, never "consistent". The UI should keep the two visibly
  different.
- **AI must not judge.** An AI that decides who won a debate would bring back the unaccountable authority the
  formal approach exists to remove. AI is a fast, tireless participant whose work is checked like anyone
  else's.
- **No votes, likes or reputation.** Publishing is anonymous, so anyone can inflate any count for free. This
  matches DPM's principles: rank by logical facts (refuted or not, how many axioms a position needs, which
  attacks it is part of), never by popularity.
- **No website as the platform.** A website would be a central point that can be blocked, changed or taken
  down, and a browser tab can't be a full IPFS peer: other nodes can't connect to it, so it can't serve the
  packages it publishes. A desktop application avoids both. A read-only web viewer may come later, as a
  convenience for people who only want to look (see the roadmap), but the platform is the application.

## The debate model

Everything below maps onto what Unilog and DPM already have. Only the vocabulary is new.

| Term | What it is |
|---|---|
| **Claim** | A declaration in a package: `cid:Module.name`. Global and permanent. |
| **Position** | A package that states what its author holds: their own axioms, plus inferences that endorse other people's claims (`agree = Kant.Ethics.lying_is_wrong;` endorses an axiom without restating it). |
| **Basis** of a position | Every axiom that the position's own declarations rest on (`unilog rests-on`, taken over the package). This is exactly what the author is committed to, and no more. Importing a module does not commit you to everything in it, only to what you use. |
| **Commitment** | Any proposition proved, by anyone, from axioms all in a position's basis. "Your beliefs commit you to X" is a package proving X with a basis inside yours. |
| **Refutation** of a position | A checked declaration proving `false` that rests only on axioms in the position's basis. It is permanent and anyone can verify it. |
| **Clash** between positions | A checked proof of `false` that rests on axioms from two or more positions, but from no single one. They can't all be right. |
| **Crux** | The set of axioms a clash rests on. At least one of them has to go. It shows exactly where two people disagree. |
| **Common ground** | A package both sides build on, such as shared definitions (`wrong_excludes_permitted`) or agreed facts. Shown apart from the crux, so a clash reads "given what we agree on, you and I conflict on these". |
| **Motion** | A proposition put up for debate. Arguments *for* prove it. Arguments *against* prove `motion => false`. |

A proof of the atom `false` is the one form of contradiction. Atoms are global, so `false` means the same in
every package. `A` together with `A => false` gives `false` by modus ponens, with no library needed.

### Moves

A move is a package. Revival classifies it from its structure, never from what its author calls it:

| Move | Its structure | In a debate it means |
|---|---|---|
| **Assert** | Declares new axioms | "I hold this." |
| **Derive** | No new axioms; proves something from another position's basis | "Your beliefs commit you to this." |
| **Refute** | Derive, where the conclusion is `false` | "Your beliefs contradict each other." |
| **Deny** | An axiom `A => false`, where `A` is someone's claim | "I reject your premise." This creates a clash with every position that holds `A`. |
| **Clash** | No new axioms; proves `false` from several positions | "We can't both be right, and here's where." |
| **Ground** | Turns one of the author's axioms into an inference from deeper axioms (a new version of the position) | Answering "why do you believe that?" |
| **Revise** | A new version of a position with an axiom dropped or weakened | Conceding a point. |
| **Endorse** | An inference that only references someone else's claim | "I agree with this." |

**Grounding** is what keeps a debate going after the first clash. "Why?" asked of an axiom has two answers.
You can stand on it, which keeps it a primitive belief and is a legitimate choice. Or you can derive it from
something deeper. Repeated grounding pushes both sides toward their foundations, where the real
disagreement, or agreement, usually is.

**Revisions and old attacks.** When a position is revised, Revival rechecks each old attack against the new
version, locally, by swapping the dependency CID. If the attack still checks, it carries over, and the UI says
so. If it doesn't, the checker shows exactly which step depended on what was given up. That is what DPM's
[future directions](https://github.com/team-affix/dpm/blob/main/docs/philosophy/future.md) describes as
"take this argument, but with my version of C".

### Worked example: the murderer at the door

The existing examples already form a debate:

1. *Assert*: the Kant package (`lying_is_wrong`) and the Mill package (`saving_lives_permitted`), each on the
   common ground `Ethics.Core` (`wrong_excludes_permitted`) and the scenario facts.
2. *Clash*: `Debate.Clash` declares no axioms (`unilog axioms Debate.Clash --count` is 0) and proves `false`.
   Its crux, from `unilog rests-on`, is `lying_is_wrong` and `saving_lives_permitted`, against the common
   ground `wrong_excludes_permitted`, `lie_to_murderer` and `lie_saves_friend`.
3. Revival shows: *Kant and Mill each have no contradiction found. They clash. Given the shared definitions
   and scenario, one of `lying_is_wrong` or `saving_lives_permitted` has to give.*
4. *Revise*: the Kantian weakens the belief to `\X. lies X => harms X => wrong X`. Revival rechecks the clash
   against the new version, which no longer checks, and shows why: it needs `harms answering_the_murderer`.
   The debate moves on to whether that lie harms anyone.

## The analysis engine

A library in the client, built on Unilog's existing JSON output (`summary --json`, `rests-on --json`,
`find --json`). Given a set of CIDs, it computes:

- **Status of each package:** does it check, and has it been refuted (shown with the refutation)?
- **Basis and commitments of each position.**
- **Clashes and cruxes** among any positions on screen, with common ground set apart.
- **Shared beliefs:** axioms in different packages that state the same proposition (Unilog's
  `find --exact` comparison), so "these 40 positions all hold this" doesn't depend on who copied whose text.
- **Repairs:** the smallest sets of axioms whose removal would undo every known refutation and clash of a
  position (a minimum hitting set of its cruxes; small in practice). "To survive every known attack, give up
  `a`, or both `b` and `c`."
- **Weak points:** axioms that appear in the most cruxes. These are where attacks concentrate and where
  grounding helps most.
- **Equivocation warnings:** the same atom used in ways that only clash because of how it's used, and
  different atoms that seem to mean the same thing. This uses heuristics and AI, so it only ever warns.

**Verdicts are cached forever.** A verdict about a CID (it checks, it proves X, it rests on S) can never
change, so the cache is keyed by CID and never invalidated. Users can share caches for speed, but a client
only trusts a verdict it has computed itself, or one it rechecks.

**Honesty rules for the UI:** "refuted" always links to the proof. "No contradiction found" never becomes
"consistent". A clash never marks either side as the loser. Popularity numbers, if ever shown, say that anyone
can inflate them.

## AI: it proposes, Unilog decides

Not in version 1. When it comes, it is an optional plug-in that each user points at a model of their own
choosing, which can run on their own computer, with no default provider and no Revival service in between
(see [AI later](revival-v1.md#ai-later)). The uses below are what such a plug-in could do.

AI fits here safely because everything it produces is checked. Each use, from most to least important:

1. **Formalizing.** The user writes an argument in plain language, the AI drafts Unilog, and the checker
   reports what it actually proves. A second, independent pass translates the formal version back into plain
   language, so the user can see if the meaning drifted. Nothing is published until the user accepts the
   back-translation.
2. **Finding attacks.** The AI searches for proofs of `false` from a position's basis, or from several
   positions together. Every find is checked, so a hit is a real refutation. A miss proves nothing. A
   deterministic proof searcher (for example, the MCTS work in `team-affix/mcts`) can do the same job.
3. **Finding missing premises.** When an argument fails to check, the AI suggests the smallest premises that
   would make it go through. Adding them makes them axioms, visible in the basis, so a weak assumption is
   exposed rather than hidden.
4. **Checking glosses.** The AI flags plain-language descriptions that don't match what a declaration says.
5. **Summarizing** a debate graph for readers who don't read Unilog.

AI runs with the user's own key or a local model. Revival has no central AI service. Attack bots are ordinary
participants: anyone can run one that crawls packages and publishes refutations. Since every refutation is
checked, a flood of them is useful.

## Decentralization

| Layer | Who provides it | What can go wrong, and what limits it |
|---|---|---|
| Content | IPFS, through DPM | Content can vanish if nobody keeps it. Everyone who reads a package can keep a verified copy; any yes to "do you have this CID?" is a perfect copy. |
| Validity gate | unilog-servers (pinning services that only keep packages that check) | A server can refuse a valid package. Push to several; anyone can run one. |
| Discovery | Indexers: the project's default servers and any others the user adds (below) | An indexer can hide results. It can't fake them: the client rechecks everything. Query several. |
| Checking | The application itself, running Unilog on the user's computer | None. This is why the application must run Unilog itself. |
| The app | Installers, published to IPFS as well as to ordinary download sites | A download site can be blocked. The same installers can be had by CID from anyone who keeps them. |
| Identity | Optional pseudonymous keys | Not required to publish. Nothing logical depends on it. |

### Default servers

Like matrix.org for Matrix, the project runs public servers that Revival connects to out of the box, so it
works on first launch with nothing to set up. Each one is an ordinary unilog-server with the indexer API:
it keeps packages that check, and answers "what cites this CID?" and the other queries below. Using them is
optional. In settings, users can add their own or anyone else's servers, or remove the defaults.

These servers are less central than matrix.org is to Matrix. A Matrix homeserver holds your account, and its
copy of your rooms. A Revival server holds no accounts and nothing that exists only there: every package is
addressed by its CID and also kept by its author's node, and by every reader's. Leaving a server loses
nothing. A server also can't fake an answer, because Revival rechecks everything it gets. The worst a server
can do is leave things out.

To keep the defaults from becoming the platform in practice:

- **Several defaults, run by different people where possible,** and Revival queries all of them, merging the
  answers. One server going down or hiding something doesn't hide it from users.
- **Publishing pushes to every configured server,** so a package isn't kept only by the project's servers.
- **Revival works without any server** for everything already on the user's computer: reading, checking,
  analysis and writing. Servers are only for finding new packages and keeping copies online.
- **Running a server should take one command,** so a community or a university can run its own and share
  its address.

### Discovery

IPFS has no global index by design, and DPM dependencies point backwards in time: a package names what it
answers, but nothing names its replies. Revival needs "what cites this CID?", so it needs indexes, built so
that no one index matters:

- **Indexers are unilog-servers that answer queries.** A unilog-server already fetches and checks every
  package it keeps. An indexer adds a read API over them: reverse dependencies (`what depends on <cid>?`),
  refutations and clashes involving a CID, `find` across all kept packages, atom search, and a feed of newly
  kept CIDs with a cursor. Clients query several and merge, like Nostr clients and relays.
- **Index snapshots are content too.** An index is a deterministic function of the set of CIDs it covers, so
  an indexer can publish it as an IPFS DAG. Two honest indexers with the same packages produce the same
  snapshot CID. Snapshots can be shared offline and merged, and any of them can be audited by recomputing it.
- **Feeds (optional).** A pseudonymous key publishes an IPNS name pointing to a list of CIDs it follows or
  recommends. Following feeds lets people find things without any indexer, and a throwaway key keeps them
  anonymous.
- **Gossip (optional).** Announcing new CIDs over IPFS pubsub speeds things up, but nothing depends on it:
  pubsub is unreliable.

### The application

Revival is a window onto tools that already exist, running on the user's computer:

- **IPFS:** the user's own node. Revival uses one already running if there is one, and otherwise starts the
  one it ships with. Because the node can be reached, publishing works the way DPM intends: `dpm push` tells
  servers a CID, and they fetch it from the user's node. No change to DPM is needed.
- **Packages:** DPM. Revival installs a debate into an ordinary folder (`deps/<cid>/`, as `dpm install` does),
  creates packages with `dpm pack` and publishes them with `dpm push`. Anything Revival does, the user can
  also do, or check, from the command line.
- **Checking:** Unilog, run on those folders exactly as `unilog check` would. Its JSON output (`summary`,
  `rests-on`, `find`) feeds the analysis engine.
- **Editing:** the existing language server (`unilog-lsp`) behind the composer's editor, so writing a move
  gets the same live errors and hovers as VS Code.
- **Keeping:** whatever the user reads stays in their node, so every reader helps keep debates available.

A debate on disk is therefore just a DPM project. Revival adds a good interface, the analysis, discovery and
AI, and never a format of its own that the command line can't read.

## The interface

Superseded by [the Revival experience](revival-experience.md), which works out what users see, the user
stories, and what Revival detects. The notes below were the first sketch.

The aim is that someone who has never read Unilog can follow and join a debate, and someone who has can see
every step.

- **Arena (a motion).** Two columns: arguments for and arguments against, each with its basis shown as belief
  cards. Below them, the clashes between the two sides, each with its crux. Nothing says who is winning. The
  page says what you'd have to believe to accept each side.
- **Position.** The author's beliefs as cards, each with its plain-language gloss, badges ("in 3 clashes",
  "refuted"), and what follows from them. A refuted position shows the refutation first.
- **Argument map.** A graph of declarations: axioms at the leaves, `false` in red, colored by package. Selecting
  a node opens its proof (`unilog proof`), step by step, in plain language with the formal version beside it.
- **Crux view.** Two positions side by side, their common ground in the middle, and the axioms that clash
  highlighted. Each crux has a "debate this" button, which opens a new arena on it.
- **Composer.** First pick what you're doing: assert, challenge, deny, ground, revise. Then write in plain
  language (with AI drafting) or in Unilog, with live checking. Before publishing, it shows how the move will
  be classified and what it rests on, including whose axioms. Publishing packs the package and pushes it to
  the user's chosen servers.
- **Where do I stand?** A way in for newcomers: go through belief cards from existing positions and accept or
  reject each. Revival builds a position from the choices (endorsements and denials), then shows its
  commitments, which clashes it's part of, and any refutation. This is DPM's "search for the axioms that
  generate one's worldview", made into something you can do in a few minutes.

### Live debates

Asynchronous debate is the base. A live mode adds a room: two or more debaters, an audience, and optionally
a moderator. Rooms use a real-time channel (WebRTC or libp2p) for drafts and chat, but only published packages
count as moves. Turns follow formal dialogue games (Lorenzen's, or Walton and Krabbe's persuasion dialogues),
whose moves map onto the ones above: *claim* is assert, *why?* asks for grounding, *since* is derive,
*concede* is endorse, *retract* is revise. At the end, the room publishes a transcript package: the ordered
list of move CIDs and the final cruxes. It is a permanent, citable record of exactly what was established.

## Package conventions

A Revival package is an ordinary DPM package containing `.ul` files. Unilog ignores other files, and DPM
places no restrictions on them, so Revival adds one optional file:

```json
// revival.json
{
    "title": "Lying is always wrong",
    "motion": "permitted answering_the_murderer",
    "readings": {
        "lies": "{1} is a lie",
        "wrong": "{1} is wrong"
    },
    "glosses": {
        "Ethics.Kant.lying_is_wrong": "Every lie is wrong, whatever its consequences."
    },
    "summary": "summary.md"
}
```

**Readings** say how each symbol is read, with a slot for each argument. Revival builds the exact sentence
for any proposition from them, mechanically, so the sentence can't drift from the formula (see
[wording you can trust](revival-experience.md#wording-you-can-trust)). The readings across all packages form
a shared vocabulary that anyone can browse, and one where disputes about meaning are visible.

**Glosses** are optional, smoother sentences for particular declarations. They are not checked, and can
misdescribe what they gloss, so the UI always shows the exact reading with them, and AI gloss checking flags
mismatches.

## What each piece needs

**Unilog**

- The checker and the analysis queries usable as a library, not only as a CLI, so Revival can call them
  without starting a process for each query. Most of this exists: `Workspace` and the commands are already
  exported functions.
- In `rests-on`, `summary` and `find` JSON, the search root each axiom was found under. Under `deps/*` roots,
  that folder name is the package's CID, so Revival can identify axioms by package while Unilog stays unaware
  of DPM.
- **Different versions of the same module.** A clash package depends on both sides. If they build on
  different versions of the same common ground (two CIDs that both provide `Ethics.Core`), Unilog reports the
  module as ambiguous, and the two positions can't even be loaded together. Debates will hit this often. Until
  there is a fix in Unilog (for example, letting a project say which package a module comes from), Revival can
  only point out the conflict and offer to rebase one position onto the other's version.
- Optionally, doc comments (for example `##`) as an alternative to glosses in `revival.json`.

**DPM**

- No protocol changes.
- Its commands callable from another program, as a library or with machine-readable output, so Revival can
  install, pack and push without scraping text.

**unilog-server**

- An optional read API that makes it an indexer: reverse dependencies, refutations and clashes, `find`, atom
  search, a feed of new CIDs, and index snapshots. The data is already there: every package it keeps has been
  fetched and checked.

**A new `revival` repository** for the application: UI, analysis engine, prover and AI assistant, with installers
for each operating system published on every release, including to IPFS.

## Roadmap

Each phase is useful on its own.

1. **Explorer (read-only).** Paste a CID and browse it: modules, argument map, proof trees, bases,
   `find false`. The application, on the user's own IPFS node.
2. **Analysis.** Refutations, clashes, cruxes and repairs across a set of packages. The indexer API in
   unilog-server.
3. **Composer.** Writing and checking moves, publishing them with DPM, and AI formalization with the user's
   own key or a local model.
4. **Debate.** Arenas, the "Where do I stand?" flow, AI and bot attack search, feeds, and live rooms.
5. **Further out.** Installers published to IPFS, index snapshots, and perhaps a read-only web viewer for
   people who only want to look, with a link to install Revival to take part.

## Open decisions

1. **How Revival is built.** Electron would let it use Unilog (TypeScript) and the language server directly,
   at the cost of a larger download. Tauri is smaller, but would run Unilog and DPM as separate programs. The
   choice depends partly on what DPM is written in and whether it can be used as a library.
2. **Bundle the tools or require them.** Ship DPM, Unilog and an IPFS node inside Revival so it works after
   one install (recommended), or require them to be installed first. Either way, Revival should use a node
   the user already runs rather than start a second one.
3. **Readings and glosses.** In `revival.json` (recommended: no language change needed), or as doc comments in `.ul` files
   (they would sit beside the code they describe, but Unilog would need to learn them).
4. **Identity.** Whether to have optional pseudonymous keys and feeds from the start, or leave them for later.
   They help discovery and let a reader follow one author's revisions. Publishing never requires one.
5. **What a position is.** A whole package (recommended: simplest, and it matches CIDs), a module, or an
   explicit list of declarations.
6. **Different versions of the same module** (above): whether Unilog should resolve it, and how.
