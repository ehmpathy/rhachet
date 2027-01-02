# a lesson for the carpenter: peers that differ with no cause owe a frame

**the outcome wanted:** when related objects or operations differ and no one can say why, the carpenter reads it as a
sign that a frame is owed, and declares that frame, rather than correct the one odd peer.

extends #832 (what a frame is) and #872 (a frame omission, or a frame weakness). those two start from a defect that got
through. this one shows earlier, in the design, before a line of code.

## the lesson

peers are domain objects or operations with the same part to play: the kinds of a trigger, the verbs of a cli,
`get` and `set`. a reader who learns one expects the rest to work the same way.

when one differs, ask: *what in the domain makes it differ?*

- a cause you can name → it is no misfit. write the cause down, beside the peers
- no cause → the peers were each decided alone. what they share is in someone's head, and declared nowhere. **a frame
  is owed**

then crystallize it, in this order:

1. **declare what the peers share**
   - a word, where the concept has none
   - a domain object, where they share a shape
   - an invariant, where they share a rule
2. **set every peer beside every question**, in a grid: how is it named, how is it declared, how is it read, how does it
   fail. look at each cell, the odd one's and its peers'
3. **settle each cell that differs**: conform it, or write its cause
4. **clamp it**, so the next peer meets the frame before it is built: a closed type, a test per kind

to correct only the odd peer is the trap. it reads as done, and the next odd peer waits to be found by hand.

both examples below are from the design of rhachet's mech budgets, December 2026, before any code. a role ships skills,
and four kinds of trigger run them: a hook on a brain event, a cron on the clock, a sock on a stream of events, and a
keep, a process that stays up.

## the first example: a concept with no word, and no shape

**the misfit.** each kind was designed alone, and grew keys of its own. each key was sensible, and read by one kind only:

| kind | keys no peer had |
|---|---|
| hook | `command`, `timeout` |
| cron | `every` |
| sock | `batch`, `rate`, `ledger` |
| keep | a `reason` to stay up |

**the crystal.** first a word, `trigg`, the pair of `skill`: *a skill is the work; a trigg is what sets it to work.* then
one closed shape, the same five keys on every kind (`source` and `filter` vary a little by kind; simplified here):

```ts
interface RoleTrigg {
  /** which kind of trigg it is */
  kind: 'hook' | 'cron' | 'sock' | 'keep';

  /** what fires it */
  source: string;

  /** which of those events it runs for; null = every one */
  filter: string | null;

  /** the skill it runs, as a human types the call */
  invoke: string;

  /** the limits on its runs; null = its skill's own */
  budget: MechBudget | null;
}
```

**what got simpler, once the word and the shape were there:**

- **the odd keys went away.** `every` and `batch` became part of `source`, `command` became `invoke`, and `timeout`
  became part of the budget. `rate` and `ledger` became the system's own, since no one role owns a stream
- **a name went away.** each entry had a `slug`, until the pair was said aloud: a role owns its skills, but a tick of the
  clock is the same tick for everyone, so a trigg belongs to no role. an entry is told apart by what fires it and what it
  runs, and no author has to invent a name, or keep it unique
- **a refusal went away.** two roles on one stream used to clash as "ambiguous". with the stream owned by neither, they
  share it
- **a bad run got three plain selectors**: by skill, by trigg, by clone, in any mix. before, one dotted name tried to
  say all three
- **a run's record began to say what it meant.** before:

  ```json
  {
    "mech": "ehmpathy.mechanic.cron.git.repo.bundle",
    "kind": "cron",
    "invoker": "rhx",
    "wake": "timer"
  }
  ```

  after, what ran, what set it off, and for which clone:

  ```json
  {
    "skill": "skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle",
    "trigg": "cron://PT1H",
    "clone": null
  }
  ```

  the first says "cron" in three ways, and never says which schedule

no one set out to make these cuts. each followed once the shared concept had a word and a shape.

## the second example: a rule the frame left out

**the misfit.** the triggs' own names had grown one at a time too:

| kind | its name in the design |
|---|---|
| sock | `sock://github.events` |
| cron | `cron://PT1H` |
| hook | `onStop` |
| keep | `keep` |

a skill had a uri as well, `skill://repo=x/role=y/skill=z`. so three of five had a uri, and two had a bare word. no one
had chosen that. a human saw the hook, and asked why it was the one without.

**why it lasted.** the shape above was closed, yet it never said how a trigg is named, so no check could flag the hook.
in the words of #872, an omission.

**the crystal.** an invariant: *every skill and every trigg has exactly one address, a uri whose scheme is its kind.*
`onStop` became `hook://brain.onStop`, and a new kind now owes a scheme before it has a declaration.

**what the grid then found.** with the five kinds set beside each question, six more misfits came out at once. the
first question had been about none of them:

| the question | the misfit | the repair |
|---|---|---|
| what does `source` say? | an event, a schedule, or a stream on three kinds; on a keep, a reason | still open: is a keep a trigg at all, or a label on its skill? |
| can it be read by its address? | `rhx get` answered for a cron and a sock alone | it answers for all five |
| where does its budget sit? | `skills.budgets.<name>` in one file, `skills.<name>.budget` in another | the second, in both |
| what do statistics group by? | `mech`, `clone`, `role`, while a quarantine is picked by skill, trigg, clone | `skill`, `trigg`, `clone`, `role` |
| what does a run's record say ran it? | `mech`, `kind`, `invoker`, `wake` | `skill`, `trigg`, `clone`, as shown above |
| how is a cause given? | `reason` in a file, `--why` on the command | `--reason` |

to correct the hook alone would have taken one line, and left all six.

**and what it left alone.** some cells differ for a cause, now written down: a cron's `source` is a command that prints its
last tick, while a hook's is only an address, since a brain event exists only as it fires and no command could print it
later.

## the cues

- a peer has a uri, a flag, or a verb that another peer lacks
- a key is read by one kind and passed over by the rest
- one concept has two words, by which file it sits in
- a table of the kinds has a blank cell, or a cell that needs a sentence where its peers need a word
- a record says one fact in three fields
- "all of them do x, except" with no cause after the except
- someone asks *"why is this one not like the others?"*

## the bounds

- it takes peers. two objects that only look alike owe each other no symmetry
- a difference with a cause is domain knowledge. to erase it for symmetry's sake is the opposite mistake
- the frame says what the peers share, and no more
