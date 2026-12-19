# Design: the Revival experience

Status: proposal. Nothing here is implemented. This is the user-facing half of [Revival](revival.md): what
people see, what they can do, and what Revival tells them. The architecture is in that document. This one
replaces its "The interface" section.

## Starting points

1. **Revival is not an editor.** Writing Unilog is possible from Revival, but it is not what Revival is for.
   Revival is for seeing what you believe, what follows from it, who agrees, who doesn't, and why. Unilog is
   always one click away ("Show formal") for anyone who wants to check, and never required.
2. **Agreement and disagreement come first. Contradiction is the rare case.** Two belief sets can only
   contradict each other when they use the same symbols. People talk about very different things, in
   different words, so early on most belief sets won't touch at all. Most of what Revival shows will be
   *who holds this*, *who rejects it*, *what follows from it* and *what it rests on*. A contradiction is a
   significant event when it happens, not the main thing on screen.
3. **Shared vocabulary is what makes everything else work.** Nothing connects until people use the same
   symbols for the same ideas. So Revival must pull people toward existing vocabulary, show where vocabularies
   connect and where they don't, and make it easy to bridge two of them. This is as important to the
   experience as the analysis.
4. **Plain language on top, formal underneath.** Every belief is shown as a sentence (its gloss) with the
   formal version a click away. People who never read Unilog can follow and take part. People who do can
   check every step.
5. **Private until published.** Beliefs about politics, religion or health are sensitive, and publishing to
   IPFS is permanent: a published package can't be taken back. Everything a user does stays on their computer
   until they publish it, explicitly. Revival can compare a user's private beliefs with everything public,
   because all analysis runs locally, without revealing anything.

## Words the user sees

The interface uses everyday words. Each maps onto something in [the debate model](revival.md#the-debate-model).

| The user sees | What it is |
|---|---|
| **Belief** | A proposition someone holds without argument: an axiom. Shown as a card with its sentence. |
| **Argument** | Reasons leading to a conclusion: an inference, shown as steps. |
| **Worldview** | Everything one person holds: their position. One per person, revised over time. |
| **Topic** | A shared vocabulary: a package of symbols with their meanings (glosses), such as `Ethics.Core`. Beliefs belong to the topics whose words they use. |
| **Question** | A proposition put up for discussion: a motion. |
| **Agrees / disagrees** | Holds or is committed to a proposition / holds or is committed to its denial. |
| **Conflict** | A proof of contradiction: a refutation if within one worldview, a clash if across several. |
| **Crux** | The beliefs a conflict rests on, at least one of which has to go. |
| **Consequence** | Something a worldview is committed to that its owner never stated. |

### What "agree" and "disagree" mean

For a worldview *W* and a proposition *P*, Revival shows one of three stances, all computed from checked
proofs:

- **Agrees:** *W* states *P* (the same proposition, whatever it is called, by `unilog find --exact`), or some
  published proof of *P* rests only on beliefs in *W*. The second case is a **consequence**: *W* agrees
  without having said so.
- **Disagrees:** the same, for *P* `=> false`. Or *P* together with *W* proves `false`.
- **Silent:** neither is known. This is the usual case, and the UI never treats it as a lean either way.

"Known" matters. Agreement is found from proofs that exist. A worldview may well be committed to things
nobody has proved yet, and Revival says "no agreement found", never "doesn't agree". Revival can search for
proofs itself in the background (later, with AI or a proof searcher), and what it finds becomes known.

Two different acts are both "agreeing", and the UI keeps them apart:

- **Agree with a belief or conclusion:** "I hold *P*". Revival adds *P* to the user's worldview as their own
  belief. They don't take on anyone's reasons.
- **Accept an argument:** "I'm convinced by this". Revival endorses the argument, which brings its premises
  into the user's worldview. Before confirming, the UI lists exactly which beliefs that adds, so nobody
  accepts premises without seeing them.

Disagreeing adds the denial (`P => false`) to the worldview. **Not sure** is kept only on the user's computer
and never published: it decides what Revival asks about next.

## What the user sees

### First launch

Setup (IPFS node, servers) is automatic, with defaults that work. After that:

1. **Welcome.** One sentence: *"Revival shows what you believe, what follows from it, and where you agree and
   disagree with others, with every step checked."* Then: *"Nothing you do here is shared until you
   choose to publish it."*
2. **Pick topics.** A grid of topics, each with a sentence and a sample belief: ethics, physics, economics,
   nutrition, a programming language's design, the rules of a game. Search finds more.
3. **Where do I stand?** Belief cards from the chosen topics, one at a time, with **Agree**, **Disagree**,
   **Not sure** and **Skip**. Each card has **Why?**, which shows arguments for and against it, and
   **It depends**, which opens the composer to write the version the user does hold. Cards are ordered to be
   informative: beliefs many worldviews take sides on, and those that would produce a consequence or a
   conflict with what the user already chose, come first.
4. **Your first map.** After a dozen cards, the home screen fills in, with a short tour of its parts.

No step needs Unilog. Someone can stop after three cards and already see something.

### Home: your worldview

```
┌───────────────────────────────────────────────────────────────────────────────────────────────┐
│  Revival      [ Search beliefs, topics, people…                     ]       + New    ⚙        │
├──────────────────────────────────────────────────────────┬────────────────────────────────────┤
│  YOUR WORLDVIEW          42 beliefs · 3 topics · private │  WHAT'S NEW FOR YOU                │
│                                                          │                                    │
│     ( Ethics )───────( Economics )        ( Nutrition )  │  ⚠ Conflict found                  │
│      ● ● ●  ●          ● ●   ●              ● ●          │    Two of your beliefs can't both  │
│       ●  ●               ●                    ●          │    hold.                Review →   │
│                                                          │  ✓ New consequence                 │
│  Click a cluster to open it, a dot to open a belief.     │    Your beliefs imply "Minimum     │
│  Lines: one belief supports another.                     │    wages reduce hiring".  See →    │
│                                                          │  ✕ Someone disagrees               │
│  ──────────────────────────────────────────────────────  │    with "Lying is always wrong".   │
│  NEAREST WORLDVIEWS        agree · disagree, of shared   │                                    │
│  @ana          18 · 2     ▓▓▓▓▓▓▓▓▓░                     │  ↻ A worldview you agree with      │
│  @kant-bot     12 · 9     ▓▓▓▓▓░░░░░                     │    changed. Your agreement still   │
│  (anonymous)    7 · 0     ▓▓▓▓▓▓▓▓▓▓                     │    holds.                          │
└──────────────────────────────────────────────────────────┴────────────────────────────────────┘
```

- **Your worldview** is a map, not a list. Beliefs are dots, grouped by topic, with lines where one supports
  another. Size shows how much rests on a belief. A belief in a conflict is marked. The same map can be shown
  as a list for people who prefer one.
- **What's new for you** is the feed. It holds logical events about *your* beliefs, never popularity:

  | Event | Means |
  |---|---|
  | Conflict found | A proof of `false` from your beliefs, or from yours and someone else's. |
  | New consequence | A newly published proof shows your beliefs imply something you never stated. |
  | Someone agrees / disagrees | A worldview now holds, or denies, one of your beliefs. |
  | New argument for / against | Something newly argues for, or against, one of your beliefs. |
  | Redundant belief | One of your beliefs follows from your others. You could hold it as a conclusion instead. |
  | Gap closed | An argument you marked as "missing a step" now checks, because someone published the step. |
  | A worldview you agree with changed | Revival rechecked what you took from it. Your agreement still holds, or it doesn't, and why. |
  | Question answered | A question you follow has a new argument. |

- **Nearest worldviews** compares the user with others, counting only propositions both have a stance on. The
  bar is agreement among those, never a score of who is right.

### The belief page

The most important page. Every proposition has one, however many people stated it and under whatever names.

```
┌───────────────────────────────────────────────────────────────────────────────────────────────┐
│  "Every lie is wrong, whatever its consequences."                     Ethics · Show formal ▾  │
│   You: Agree  [change]                                                                        │
├──────────────────────────────────┬────────────────────────────────────────────────────────────┤
│  WHO HOLDS IT                    │  ARGUMENTS FOR                                             │
│  Agree      12 worldviews  ▸     │  ▸ From "persons are ends in themselves"  (Kant, 3 steps)  │
│  Disagree    9 worldviews  ▸     │  ARGUMENTS AGAINST                                         │
│  As a consequence  4       ▸     │  ▸ The murderer at the door  (conflicts with "Saving lives │
│                                  │    permits lying")                                         │
│  WHAT IT SUPPORTS                │                                                            │
│  ▸ "Lying to the murderer is     │  CONFLICTS                                                 │
│    wrong"  and 6 more            │  ⚠ With "Saving lives permits lying"                       │
│                                  │    Crux: this belief or that one. Shared ground: 3.        │
│  CLOSE VARIANTS                  │                                    Compare the two sides → │
│  ▸ "Lies that harm are wrong"    │                                                            │
│    (weaker: follows from this)   │                                                            │
└──────────────────────────────────┴────────────────────────────────────────────────────────────┘
```

- **Close variants** are stronger versions (beliefs that prove this one: `unilog find` without `--exact`) and
  weaker ones (beliefs this one proves: the reverse search, which Unilog doesn't have yet). They are often where people actually meet: two people who
  disagree on the strong version may agree on a weaker one.
- Counts are of worldviews, which anyone can create, so the page says so on hover. Worldviews of people the
  user follows are listed first.

### Compare

Any two worldviews side by side, or the user against one: what both hold, what only one holds, what they
disagree on, and every conflict with its crux, shared ground in the middle. Each disagreement has **Debate
this**, which opens a question on it. This is the page to send someone after an argument: "here is exactly
where we differ".

### An argument

Steps from premises to conclusion, each as a sentence, with the formal version beside it. Premises show
who holds them. For each step, **Why does this follow?** names the rule used. An argument that doesn't check
shows where it breaks, and **What's missing?** suggests the premise that would fix it, which would then
appear as a belief like any other.

### A topic

What a community talks about: its vocabulary (each symbol with its meaning, and disputes about meanings),
its questions, its most contested beliefs (most evenly split), and a **map of worldviews**: every worldview
that takes stances in the topic, placed so that those that agree are close together. Clusters show schools of
thought, discovered from stances rather than labels.

### The composer

Writing a belief, argument or question:

1. The user writes in plain language.
2. AI drafts the formal version, **reusing existing vocabulary** wherever it fits. Each symbol used is shown
   with its meaning and topic: *"wrong: an act ought not to be done (Ethics.Core, used by 140 worldviews)"*.
   Inventing a new symbol is allowed, but the composer says it will connect to nothing yet, and suggests the
   closest existing ones.
3. A second, independent translation back into plain language shows what the formal version actually says.
4. A preview shows what adding it would do: new consequences, new agreements and disagreements, and any
   conflict, all before anything is saved.
5. Save keeps it private. Publish is a separate step (below).

### Publishing

Publishing is permanent, so it is deliberate. The publish screen lists exactly what will become public,
which of it is new since the last version, and says plainly that it can't be deleted afterwards, only
revised. A user can publish anonymously (a new key each time) or under a pseudonym that lets others follow
their revisions. Not-sure marks, private notes and unpublished drafts are never published.

## What Revival detects

Ordered from what will happen constantly to what will be rare. Each entry says what Unilog provides now,
and what is still needed.

| Detection | What the user sees | From |
|---|---|---|
| **Same proposition** | Two people's beliefs merged onto one belief page, however named. | `find --exact` |
| **Agreement and disagreement** | Who holds or denies a belief. | `find --exact` on `P` and `P => false` |
| **Weaker and stronger versions** | "Close variants". "You agree on the weaker version." | `find` for stronger; weaker needs a reverse `find` |
| **Consequences** | "Your beliefs imply…" | `rests-on` on published proofs |
| **What rests on what** | Size on the map; "what it supports"; "if you dropped this, you'd lose…" | `rests-on`, reversed |
| **Redundant beliefs** | "This follows from your other beliefs." | A published proof of it from the rest; later, proof search |
| **Unused symbols and islands** | "This belief shares no words with anyone yet." | Atom index across packages |
| **Vocabulary overlap** | Topics two worldviews share; "you and @ana talk about the same things in 2 topics". | Atom index |
| **Possible synonyms** | "`dishonest` and `lies` may mean the same. Add a bridge?" | AI and gloss comparison; only a suggestion |
| **Same word, different meanings** | "People use `harm` in two incompatible ways." | Conflicts that go away when a symbol is split; AI |
| **Gaps** | "This argument is one step short." | Checker errors; AI suggests the step |
| **Conflicts, cruxes, repairs** | See [the analysis engine](revival.md#the-analysis-engine). | `find false` with `rests-on` |
| **Discriminating questions** | "You and @ana would agree on everything here if this one question were settled." | Cruxes, grouped |
| **Changes upstream** | "A worldview you took from changed; your agreement still holds." | Rechecking against the new CID |

**Bridges** connect vocabularies. A bridge is a small package of beliefs linking symbols from two topics, such
as `\X. dishonest X => lies X`. Anyone can publish one, AI can propose them, and they are beliefs like any
other: someone who rejects a bridge doesn't hold it. Bridges are how separate conversations come to touch,
and so how agreement and conflict between them become possible at all.

## User stories

By kind of user. **Core** stories make the first useful version; **later** ones build on them.

### Newcomers and readers

- *Core.* As a newcomer, I want to take a side on a few beliefs in topics I care about, so that I see
  something about my own views within minutes, without learning anything first.
- *Core.* As a reader, I want to open any belief and see who holds it, who rejects it, and the best arguments
  each way, so that I understand a dispute without reading every post.
- *Core.* As a reader, I want every argument in plain language with each step justified, so that I can follow
  it without knowing Unilog.
- *Core.* As a skeptical reader, I want to see the formal version and that it checks, so that I don't have to
  trust the plain-language version.
- *Later.* As a reader of a topic, I want a map of the schools of thought in it, so that I see the landscape
  before diving in.

### Anyone keeping a worldview

- *Core.* As a user, I want my beliefs kept privately on my computer, so that I can think freely before
  deciding what to share.
- *Core.* As a user, I want to be told what my beliefs imply that I never stated, so that I discover my
  commitments, including surprising ones.
- *Core.* As a user, I want to be told when my beliefs conflict, with the crux, so that I know which beliefs
  I'd have to choose between.
- *Core.* As a user, I want to see which of my beliefs the most rests on, so that I know which ones matter
  most to get right.
- *Later.* As a user, I want to be told when a belief of mine follows from my others, so that I can hold it
  as a conclusion rather than an assumption.
- *Later.* As a user, I want to compare my worldview with my past versions, so that I see how my views
  changed and why.

### People in a disagreement

- *Core.* As someone in a disagreement, I want to compare my worldview with the other person's, so that we
  find exactly where we differ and what we already agree on.
- *Core.* As someone in a disagreement, I want a link to that comparison I can send, so that the other person
  sees the same thing I do.
- *Core.* As someone challenged on a belief, I want to answer "why?" with an argument from deeper beliefs, so
  that the disagreement moves to where it really is.
- *Later.* As someone who conceded a point, I want to revise my worldview and see which arguments against me
  no longer apply, so that conceding costs me only what it should.
- *Later.* As a debater, I want a live room with turns, an audience and a published record, so that a debate
  produces something permanent and citable.

### Writers

- *Core.* As a writer, I want to write in plain language and get a checked formal version, so that I can take
  part without writing Unilog.
- *Core.* As a writer, I want to be shown existing words for what I mean, so that my beliefs connect with
  other people's.
- *Core.* As a writer, I want to see what publishing would do before I publish, so that there are no
  surprises about conflicts or what I'm committing to.
- *Later.* As a writer whose argument doesn't check, I want the missing step suggested, so that I can decide
  whether I really believe it.

### Scientists

- *Core.* As a scientist, I want to state a theory and the observations it predicts, so that it can be checked
  against the observations others publish.
- *Core.* As a scientist, I want to know when published observations contradict a theory, with the proof, so
  that a refuted theory is plainly marked as refuted.
- *Later.* As a scientist comparing two theories, I want the questions they answer differently, so that I know
  which observation would decide between them.
- *Later.* As a scientist, I want to see everything that rests on a given experimental result, so that if it
  fails to replicate, I know what is affected.

### Engineers

- *Core.* As an engineer, I want to state requirements from several people and be told if they conflict, with
  the crux, so that conflicts surface before the design does.
- *Later.* As an engineer, I want to trace each design decision back to the requirements it rests on, so that
  I know what a change to one requirement affects.
- *Later.* As an engineer, I want to show that a design satisfies a requirement, as a checked argument, so that
  reviewers can confirm it rather than take it on trust.

### Mathematicians and logicians

- *Core.* As a mathematician, I want to search for theorems by statement, so that I find what's already been
  proved, whatever it was called.
- *Core.* As a logician, I want to see which axioms a theorem rests on, such as whether it needs excluded
  middle, so that I know what it really depends on.
- *Later.* As a mathematician, I want to open a theorem's proof as a tree and expand any step, so that I can
  read a proof at the depth I need.

### Groups making a decision

- *Later.* As a member of a group, I want everyone's stances on a question collected and compared, so that we
  see what we agree on and argue only about the rest.
- *Later.* As a facilitator, I want the smallest set of disagreements that, if settled, would settle the
  decision, so that discussion goes where it matters.

### Teachers and students

- *Later.* As a teacher, I want to set an argument to formalize and have students' attempts checked, so that
  feedback on validity is immediate and exact.
- *Later.* As a student, I want to see where my argument fails and why, so that I learn from the mistake.

### Vocabulary stewards

- *Core.* As someone who maintains a topic's vocabulary, I want to see which symbols are used, by how many
  worldviews, and where meanings are disputed, so that I can keep the vocabulary clear.
- *Later.* As a steward, I want suggested synonyms and bridges between my topic and others, so that
  separate conversations can connect.

### Bot and server operators

- *Later.* As a bot operator, I want to run a program that searches for conflicts and publishes them, so that
  errors in public worldviews are found quickly.
- *Later.* As a server operator, I want to run a server with one command and share its address, so that my
  community doesn't depend on the project's servers.

## Later: degrees of belief

Holding a belief need not be all or nothing. A user could give each belief a confidence, from "certain" to
"leaning", and Revival can use it when beliefs conflict, as long as it stays separate from the logic, which
remains all or nothing.

When a conflict rests on beliefs *a₁ … aₙ*, they can't all be true. Probability theory then requires that
their doubts add up to at least 1:

> (1 − c(a₁)) + … + (1 − c(aₙ)) ≥ 1, where c(a) is the confidence in *a*.

This follows from the union bound: if the doubts summed to less than 1, the chance that all the beliefs
hold would be above 0, but they can't all hold. So Revival can tell a user, precisely: *"You're 95% sure of
each of these two beliefs, and they conflict. That can't be: your doubts sum to 10%, and they need to sum to
at least 100%."* It can then suggest which to lower: the belief held with least confidence, or the one whose
lowering costs least in what rests on it. The same bound gives each conclusion a floor: an argument from
beliefs with confidences *c₁ … cₙ* gives its conclusion at least 1 − Σ(1 − cᵢ).

Confidences are personal and stay local unless the user publishes them. They never affect what checks.

## Open questions

1. **One worldview per person, or several?** One is simplest and makes "you" meaningful. Several allow
   exploring ("suppose I were a utilitarian"). Recommended: one, plus private "what if" copies that are never
   published.
2. **Following people.** Following makes counts and feeds more meaningful, and requires pseudonymous keys.
   Recommended: optional, and never required to publish.
3. **Holder counts.** Showing "12 worldviews agree" invites popularity contests, and anyone can inflate it.
   Recommended: show counts with that caveat, list followed worldviews first, and never rank beliefs by count.
4. **Where topics come from.** Anyone can publish a vocabulary. Does Revival show every one, or curate a
   starting set? Recommended: a starting set from the default servers, with anything else found by search.
