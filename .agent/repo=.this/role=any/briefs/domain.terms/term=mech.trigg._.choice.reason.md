# domain.term.choice.reason: trigg

## .etymology

`trigg` is `trigger`, clipped to pair with `skill`: five letters each, one syllable each, each closed by a
double consonant. the two words split every mech in two, so the split needs a name for each half, and a
pair that looks like a pair is easy to keep.

## .evidence

walked over each kind: each lands on exactly one side.

| kind | side | why |
|---|---|---|
| skill | skill | the work itself; it names no other mech |
| hook · cron · sock | trigg | each names a skill to run, and what fires it |
| keeper | skill | it is a skill with `keeper`: it is invoked as any skill is, and it leaves a process alive |

only a trigg has a `source`, a `filter`, and an `invoke`. only a skill has a file, an owner, and an address of its own.

## .disputes

### dispute: `trigger` — raised 2026-12-28 — status: RESOLVED (trigg)

- claim = the plain english word; no reader needs it explained
- counter = seven letters beside five, two syllables beside one. it also reads as any cause at all, in every
  doc, so a search for the concept finds the prose
- resolution = `trigg` names the concept; `trigger` stays plain english

### dispute: `entry` — raised 2026-12-31 — status: RESOLVED (trigg)

- claim = a source like `cron://PT1H` may be declared by many roles, so one declaration of it wants a word of its own
- counter = `trigg` is that word already, and the source has one too: its address. an `entry` says no more than "one of a
  list", and a ledger's lines were called entries as well
- resolution = `trigg` is the declaration, the address says what fired it, and a ledger has records (F394)

### dispute: a trigg with its own bash `run` — raised 2026-12-02 — status: RESOLVED (it invokes a skill)

- claim = a cron or a sock declares `run: <bash>`
- counter = the work is always a skill, with its own budget and `--help`; a bash line in a trigg
  is a skill with no name
- resolution = `invoke` is a skill and its params (F48, F89)

### dispute: a keeper as a trigg — raised 2026-12-02 — status: RESOLVED (a skill, 2026-12-29)

- claim = a process left alive is set up by a trigg, in the frame the other three share
- counter = no clock or event fires it; a call does, and a call is how any skill starts. what it leaves alive is a
  trait of the skill's invocation, which no source or filter says
- resolution = a trigg sets skills to work over time, by an event that is not a call. a keeper is a skill with `keeper`, and
  it has one budget and one box (S148, S150, S153; F112 (b))

### dispute: a key of its own per kind — raised 2026-12-29 — status: RESOLVED (one closed shape)

- claim = a sock wants `batch`; each kind may add what it needs
- counter = each such key is read by one kind and passed over by two. `batch` was a flag of the source's own
  command
- resolution = `RoleTrigg`, five keys on every kind (F97, F99, F103, F106)

### dispute: a name of its own, a `slug` — raised 2026-12-29 — status: RESOLVED (none)

- claim = each trigg needs a name, so a report, a strike, and a mod can point at it
- counter = a hook, a cron, and a sock are the same for every role, so no role owns a name for one. a report names the
  skill and what ran it; a mod finds a trigg by its `source` and `invoke`
- resolution = a trigg has no name (S141, F110)

## .see also

- `term=mech.skill._.choice._.md` — its pair
- fulcrums F48, F87, F89, F91, F103 of `v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`
