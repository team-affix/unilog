# Design: the Revival experience

Status: proposal. Nothing here is implemented. This is the user-facing half of [Revival](revival.md): what
people see, what they can do, and what Revival tells them. The architecture is in that document. This one
replaces its "The interface" section.

**Version 1 is [Revival version 1](revival-v1.md), and it has no AI.** This document describes where Revival
may go after that. Everything it says about AI is for later, and then only as an optional plug-in that each
user points at a model of their own choosing, possibly on their own computer. Where this document and
version 1 differ, version 1 wins.

## Starting points

1. **Most people only click.** Most users will never write anything formal, and many will write nothing at
   all. They read statements as plain sentences and click **Agree** or **Disagree**, and their worldview is
   built from those clicks. Revival writes the Unilog for them.
2. **Authors supply the statements, Unilog checks them, and people decide.** Later, a user's own AI, if they
   plug one in, can help turn what they say into statements. No statement joins anyone's worldview without
   that person's click.
3. **Changing your mind is one click.** Any stance can go from Agree to Disagree, to no stance, and back, at
   any time. Revival shows what the change does.
4. **Formal is optional, never hidden.** Revival is not an editor. The Unilog behind any statement or argument
   is one click away ("Show formal") for anyone who wants to check it.
5. **Agreement and disagreement come first. Contradiction is the rare case.** Two belief sets can only
   contradict each other when they use the same symbols. People talk about very different things, in
   different words, so early on most belief sets won't touch at all. Most of what Revival shows will be
   *who holds this*, *who rejects it*, *what follows from it* and *what it rests on*.
6. **Shared vocabulary is what makes everything else work.** Nothing connects until people use the same
   symbols for the same ideas. So Revival suggests existing symbols whenever someone writes, and marks new
   ones.
7. **Private until published.** Beliefs about politics, religion or health are sensitive, and publishing to
   IPFS is permanent. Everything a user does stays on their computer until they publish it, explicitly.
   Revival can compare a user's private stances with everything public, because all analysis runs locally,
   without revealing anything.

## Who does what

| Who | What they do | What they see of the formal side |
|---|---|---|
| **Most people** | Read statements and click Agree or Disagree. Change their minds. Publish their stances when they choose. | Nothing, unless they open "Show formal". |
| **People with something to say** | Say it in their own words, in a conversation with the AI, which turns it into statements they confirm with a click. | The statement's exact reading (below). |
| **Authors** | Write vocabulary, rules and arguments in Unilog, or review and fix what AI drafts. | All of it. |
| **Vocabulary stewards** | Keep a topic's symbols and their readings clear. | All of it. |
| **AI (later, optional, the user's own)** | Drafts statements and searches for proofs. | Its work counts only as statements someone clicks on and proofs Unilog checks. |

A few people and the AI produce statements, and everyone else reacts to them. The reactions are not a side
feature: they are what each person holds, and most of the analysis is about them.

## Words the user sees

The interface uses everyday words. Each maps onto something in [the debate model](revival.md#the-debate-model).

| The user sees | What it is |
|---|---|
| **Statement** | A proposition, shown as a card with its sentence. Anyone can take a stance on it. |
| **Stance** | Agree, Disagree, or none (the default). |
| **Belief** | A statement someone agrees with. |
| **Worldview** | All of one person's stances: their position, a package Revival writes for them. One per person, revised over time. |
| **Argument** | Statements leading to a conclusion: an inference, shown as steps. |
| **Topic** | A shared vocabulary: a package of symbols with their readings, such as `Ethics.Core`. |
| **Question** | A statement put up for discussion: a motion. |
| **Follows from your beliefs** | A consequence: something a worldview is committed to that its owner never clicked. |
| **Conflict** | A proof of contradiction: a refutation if within one worldview, a clash if across several. |
| **Crux** | The beliefs a conflict rests on, at least one of which has to go. |

## Stances

Each statement has one of three stances for each user:

- **Agree** adds the statement to the user's worldview as one of their beliefs (an axiom stating it).
- **Disagree** adds its denial (`P => false`).
- **No stance** adds nothing. It's the default, and what **Skip** and **Not sure** leave. Not-sure marks stay
  on the user's computer, to decide what Revival asks about next.

Rules are statements too. "Every lie is wrong" is a card just like "Lying to the murderer is wrong", and
takes a stance the same way. So agreeing with an argument isn't a separate act. An argument is shown with the
user's stance on each of its premises. If they agree with every premise, the conclusion follows from their
beliefs, and Revival says so.

Revival also works out stances nobody clicked, and keeps them visibly apart from clicked ones:

- **Follows from your beliefs:** some checked proof of *P* rests only on your beliefs.
- **Conflicts with your beliefs:** some checked proof of `false` rests on *P* and your beliefs.

Both are found from proofs that exist, so Revival says "nothing found", never "doesn't follow".

### Changing your mind

A stance changes with one click, wherever the card appears, in any direction. The change applies at once,
with **Undo**, and Revival shows what it did:

- **Consequences gained or lost:** *"'Lying to the murderer is wrong' no longer follows from your beliefs. It
  depended on 'Every lie is wrong'."*
- **Conflicts created or resolved.**
- **Agreement with others:** *"You now agree with @ana on this."*

Changes stay on the user's computer until they publish. Publishing makes a new version of their worldview.
Old versions stay on IPFS, since nothing there can be deleted, but Revival always shows the current one, with
its history a click away: *"changed from Agree to Disagree on 3 March"*. Changing one's mind is shown as
ordinary, never as a mark against anyone.

Revival never refuses a stance because it conflicts with others. People hold inconsistent beliefs and need
room to explore. Revival marks the conflict and asks about it.

### The loop

This is the heart of using Revival:

1. Revival shows a statement. You click Agree or Disagree.
2. Revival works out what follows from all your stances together.
3. When something follows that you haven't taken a stance on, it asks: *"Your beliefs imply this. Do you
   agree?"* Agree confirms it. Disagree means a conflict.
4. When your stances conflict, it shows the beliefs involved side by side: *"These can't all be true. Change
   one?"* Each can be flipped with a click, or the user can leave it for now.

For example, you agree that every lie is wrong, and that answering the murderer at the door falsely is a lie.
Revival asks: *"So lying to the murderer is wrong. Agree?"* You click Disagree. Revival shows the three
statements: *"These can't all be true. Which do you want to change?"* Then it offers weaker versions that
would fit: *"Every lie that harms someone is wrong. Agree?"* You have revised your view, and found where you
actually stand, without writing anything.

This is Socratic questioning done by software, with every step checked.

## Where statements come from

1. **Authors** write them in Unilog, with readings for their symbols.
2. **Talk it through.** The user writes, in their own words, what they think, and the AI replies like a
   conversation partner. As it goes, it pulls out the statements it heard and shows them as cards in the
   conversation: *"It sounds like you hold this. Agree / Disagree."* Nothing is added without a click.
3. **From what you already hold.** The AI and the prover suggest statements next to yours:
   - what follows from your beliefs (with the proof);
   - weaker and stronger versions of a belief;
   - possible reasons, when you ask yourself "why do I believe this?": *"Do you hold this because…?"*;
   - common ground with someone you disagree with: *"You and @ana disagree on this. Do you both agree on
     this weaker version?"*
4. **From a document** (later). Paste an article, and the AI lists its claims as cards.
5. **From other people's worldviews.** Anything anyone has published a stance on.

Rules for statements the AI makes:

- They use existing vocabulary. A new symbol comes with its reading and is marked as new.
- Unilog checks that each one is well formed before it is shown.
- They stay on the user's computer. A statement becomes public only when someone takes a stance on it and
  publishes, so AI can't flood the network with statements nobody holds.

### Wording you can trust

People agree with the sentence they read, but their worldview holds the formula behind it. If the sentence
misdescribes the formula, their stance is attached to something they didn't mean. With most statements
written by AI, and most people never opening the formal version, this is the biggest risk in the design.

So the sentence on each card is **generated from the formula, mechanically**, not written freely:

- Each symbol in a vocabulary has a reading with slots: `lies` reads *"{1} is a lie"*, `wrong` reads *"{1} is
  wrong"*.
- The logic has fixed readings: `=>` is *"if … then …"*, `\X.` is *"for every X"*, `P => false` is *"it is not
  the case that P"*.

So `\X. lies X => wrong X` reads *"For every X: if X is a lie, then X is wrong."* The reading can't drift from
the formula, because it is computed from it. Only a symbol's reading can be wrong, and those are few, shared,
and looked after by the topic's stewards. The AI may add a smoother sentence above it (*"Every lie is
wrong"*), but the exact reading is always on the card, and it is what the stance means. Anyone can flag a
card whose wording seems off.

### Finding what follows

When people only click, nobody writes the inferences, so Revival must find them itself: a prover running on
the user's computer, over their stances. Most of what clicks produce is simple: rules applied to particular
cases, chained a few times. A bounded search finds those quickly. Harder proofs are left to AI or a
dedicated proof searcher, in the background.

The prover only proposes. Every proof it finds is an ordinary Unilog proof, which the checker and the kernel
verify before Revival shows anything as following. Anyone can publish the proofs it finds, so nobody has to
find them again.

## What the user sees

### First launch

Setup (IPFS node, servers) is automatic, with defaults that work. After that:

1. **Welcome.** One sentence: *"Revival shows what you believe, what follows from it, and where you agree and
   disagree with others, with every step checked."* Then: *"Nothing you do here is shared until you
   choose to publish it."*
2. **Pick topics.** A grid of topics, each with a sentence and a sample belief: ethics, physics, economics,
   nutrition, a programming language's design, the rules of a game. Search finds more.
3. **Where do I stand?** Statement cards from the chosen topics, one at a time, with **Agree**,
   **Disagree**, **Not sure** and **Skip**. Each card has **Why?**, which shows arguments for and against it,
   and **It depends**, which starts a conversation with the AI to find the version the user does hold. Cards
   are ordered to be informative: statements many worldviews take sides on, and those that would produce a
   consequence or a conflict with what the user already chose, come first. This is [the loop](#the-loop)
   from the start.
4. **Your first map.** After a dozen cards, the home screen fills in, with a short tour of its parts.

No step needs Unilog, or any writing. Someone can stop after three cards and already see something.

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

### Talk it through

A conversation with the AI, for anyone who has something to say. The user writes in their own words, and the
AI answers, asks follow-up questions and pulls out the statements it heard, as cards in the conversation. Each
card shows its exact reading and what agreeing would do (new consequences, new agreements and disagreements,
any conflict), and the user clicks Agree or Disagree. Statements the user rejects are dropped.

The AI keeps to existing vocabulary. When nothing fits, it proposes a new symbol with its reading, marked as
new, and says it will connect to nothing yet.

### Writing formally

For authors: an editor with live checking (the Unilog language server), for vocabularies, rules and
arguments, and for reviewing what the AI drafted. Before saving, it shows the readings of everything written,
so the author sees what people clicking on it will see.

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
| **Consequences** | "Your beliefs imply…" | Revival's prover, checked by Unilog; `rests-on` on published proofs |
| **What rests on what** | Size on the map; "what it supports"; "if you dropped this, you'd lose…" | `rests-on`, reversed |
| **Redundant beliefs** | "This follows from your other beliefs." | Revival's prover, or a published proof of it from the rest |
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

- *Core.* As someone who doesn't write code, I want to build my worldview only by clicking Agree or Disagree
  on statements, so that I can take part fully without writing anything.
- *Core.* As a user, I want to change any stance at any time, in either direction, and see what the change
  does, so that changing my mind is easy and its effects are clear.
- *Core.* As a user, I want to say what I think in my own words and get statements to confirm, so that my
  worldview says what I mean without my learning Unilog.
- *Core.* As a user, I want each card's wording to match exactly what I'm agreeing to, so that my stances mean
  what I think they mean.
- *Core.* As a user, I want to be asked about what my beliefs imply, so that I confirm it or find a conflict
  I need to resolve.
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

### Authors

- *Core.* As an author, I want to write vocabularies, rules and arguments in Unilog with live checking, and
  see the readings people will click on, so that what I write is understood as I mean it.
- *Core.* As an author, I want to review and correct statements the AI drafted, so that common statements are
  stated well.
- *Core.* As an author, I want to see what publishing would do before I publish, so that there are no
  surprises about conflicts or what I'm committing to.
- *Later.* As an author whose argument doesn't check, I want the missing step suggested, so that I can decide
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
- *Core.* As a steward, I want to see cards whose wording people flagged, so that I can fix the reading of the
  symbol behind them.
- *Later.* As a steward, I want suggested synonyms and bridges between my topic and others, so that
  separate conversations can connect.

### Bot and server operators

- *Later.* As a bot operator, I want to run a program that searches for conflicts and publishes them, so that
  errors in public worldviews are found quickly.
- *Later.* As a server operator, I want to run a server with one command and share its address, so that my
  community doesn't depend on the project's servers.

## Set aside for now

**Degrees of belief.** A confidence for each stance, and a precise rule for which belief should give way in a
conflict, are worth doing once the basics work. The sketch is in this document's history.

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
5. **When stances are published.** Publishing only when the user says so (recommended: nothing sensitive is
   ever shared by accident, with a reminder when there are unpublished changes), or automatically for users
   who choose it.
6. **Who can fix a symbol's reading.** A reading is part of its vocabulary package, so fixing one is a new
   version of the vocabulary, and stances on the old version don't move automatically. Revival needs a way to
   offer users the corrected statement: *"The wording of this card was fixed. Do you still agree?"*
