# catalog.of=mech — the four kinds of mech, and how they interact

> a **mech** is a way into a role's work that rhachet runs and watches. each is a **skill** or a **trigg**. a skill is the
> work. a trigg is what sets one to run: a hook, a cron, or a sock. a skill that leaves a process alive on purpose is a
> **keeper**. every invocation is measured, and one that a budget reaches is limited, struck, and quarantined by it. each is
> recorded as its skill, on what ran it, never by the process it runs.
>
> note: not `keyrack.mech`, a credential transform. the two share only a word; a bare "mech" in prose means `roles.mech`.

## .the kinds

| kind | is | its address | brief |
|---|---|---|---|
| skill | the work | `skill://repo=ehmpathy/role=mechanic/skill=git.repo.bundle` | `../domain=roles.mech.skills/catalog.of=mech.kind=skill.md` |
| keeper | a skill with `keeper`: it leaves a process alive on purpose, its **kept process** | the skill's | `../domain=roles.mech.skills.keepers/define.keeper.md` |
| hook | a trigg on a brain event | `hook://brain.onBoot` · `onTool` · `onStop` · `onTalk` | `../domain=roles.mech.triggs.hooks/catalog.of=mech.kind=hook.md` |
| cron | a trigg on a schedule | `cron://PT1H` | `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md` |
| sock | a trigg on a stream | `sock://github.events` | `../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` |

**a skill belongs to a role. what fires a trigg belongs to none.** `cron://PT1H` is the same fact for every role; a role only
registers its skills to run on it, one trigg each. a keeper is no fifth kind and no trigg: it is invoked as any skill is.

the absent cells are already kinds: an invoker that will not wait sets an event into a sock; a pulse is a cron; a listener is
a sock; a warm process is a keeper. a trigg with no skill has no need, since the work is always a skill.

## .the two parts

the domain has two parts, each declared, observed, and enforced; a skill is what both act on.

| part | settles | home |
|---|---|---|
| triggs | what runs a skill, and when | `../domain=roles.mech.triggs/` |
| budget | what an invocation may use, and what a breach costs | `../domain=roles.mech.budget/` |

## .who wakes and who runs each kind

no daemon: no rhachet process lives just to wait for a trigg. the os waits, and each fact an invocation needs from the last
(strikes, the rate window, the ledger, one invocation at a time) is on disk under a lock.

| kind | woken by | who waits | installed by |
|---|---|---|---|
| skill | `rhx <skill>` | the invoker | its file, linked by `rhx init` |
| hook | the brain-cli, through `brain.hooks.dispatch` | the brain; a hook on `onTool` may gate the call | `rhx init` |
| cron | an os timer (systemd `--user`); each tick is one short `rhx` process | no one | `rhx init`; `rhx enroll`, for a role only its clone carries |
| sock | the os: socket activation, one socket per stream per tree; each event is one short `rhx` process | a sender, until its event is kept | the same |

a mech wakes on a pulse (a cron) or a stream (a sock), and no other way. what an event means is the subscriber's policy,
never rhachet's.

## .how they interact

| from | to | the act | whose budget pays |
|---|---|---|---|
| hook · cron · sock | skill | invoke it | the skill, per invocation; a trigg override where declared |
| a kept process | skill | invoke it (`rhx <skill>`) | the skill, per invocation, with strikes of its own |
| any invoker | keeper | call it, as any skill | the keeper's one budget: the invocation and the kept process |
| any invocation · a kept process · any process on the box | sock | set an event (`rhx set sock://<source>`) | each skill registered on it, per event |
| any invocation | a kept process | talk to it (a socket, a file, a port) | each invoker its own wait; the keeper its process |
| any invocation | an os scheduler | refused at the call, with a cron as the fix | none |
| any mech | any other mech | a breach or a quarantine of one never touches another | none |

## .the declaration

a role's build is the source, in its one key `mech`. its `mech.yml` is generated from it, key for key; a mod changes a
`budget`, or says a skill is a `keeper`; it never adds a trigg.

```ts
// the role's build, in its `mech`
triggs: {
  hook: [
    {
      source: 'hook://brain.onStop',
      filter: null,
      invoke: 'rhx digest.tick --kind turn',
    },
  ],
  cron: [
    {
      source: 'rhx get cron://PT1M --output echo',
      invoke: 'rhx digest.tick --kind clock',
    },
  ],
  sock: [
    {
      source: 'rhx get sock://github.events --output echo',
      filter: {
        what: 'review',
      },
      invoke: 'rhx git.pull.on-event --kind review',
    },
  ],
},
skills: {
  'github.forward': {
    keeper: {
      reason: 'github sends events only down a live connection',
    },
  },
},
```

every trigg has five keys: `kind`, `source`, `filter`, `invoke`, `budget`. it has no name.

## .the briefs

| brief | settles |
|---|---|
| `inventory.of=constraint._.md` | what must always be so: each invariant, assumption, and guarantee by id, with its file |
| `howto.declare-a-mech.md` | an author's path: pick the kind, declare it, price it, test it, debug a quarantine; the keys of a trigg and where each want goes |
| `define.who-a-fault-blocks.md` | each fault by whose role it is: what blocks, and what only names it. enrollment never blocks |
| `howto.recover-when-rhachet-is-at-fault.md` | a false strike, a corrupt marker, a full event ledger, an unwatched box, each with its command |
| `define.the-cli-nests-as-the-domain-does.md` | the cli tree, `rhx get <address>`, the flags of each verb, and the glyphs |
| `../domain=roles.mech.budget/define.mech-yml-layers.md` | the files, who writes each, which value wins, and what each key limits |
| `../domain=roles.mech.budget/define.strike-and-quarantine.md` | what strikes, the third strike, its reach, the lift, the marker, the mech ledger |
| `../domain=roles.mech.budget/philosophy.a-budget-ratchets-practice.md` | why a budget nudges authors toward the paved path |
| `../domain=roles.mech.skills/catalog.of=mech.kind=skill.md` | a skill: its invocation, its rules, its budget |
| `../domain=roles.mech.skills.keepers/define.keeper.md` | a keeper: its one budget, its box, a breach after the invocation |
| `../domain=roles.mech.triggs.hooks/catalog.of=mech.kind=hook.md` | a hook: its filter, the guard, a cancel or a refusal |
| `../domain=roles.mech.triggs.crons/catalog.of=mech.kind=cron.md` | a cron: its address, one invocation per tick |
| `../domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md` | a sock: one socket and one ledger per stream per tree, the event line, its checks, retries |
| `../domain=roles.mech.triggs.socks/howto.feed-a-sock._.md` | how a publisher sets events into a sock, with an example per upstream |
| `../domain=roles.mech.triggs/philosophy.rhachet-waits-so-role-code-does-not.md` | why a role never builds its own wait |
| `../domain=roles.mech.triggs/rule.forbid.mech.daemons.md` | the cue before a hand-built daemon |
| `../domain=roles.mech.triggs/rule.forbid.mech.pollers.md` | subscribe to a stream, never poll for what it says |
| `../domain=roles.mech.triggs/howto.debounce-a-skill.md` | a hook and a cron invoke one skill under a lock |
| `../../define.clone.lifecycle.streams.md` | the streams rhachet publishes about a clone |
| `../../rule.require.literal-commands-in-declarations.md` | why an `invoke`, and the `source` of a cron or a sock, are commands |
| `../../rule.forbid.blocks-on-enrollment.md` | why a broken trigg is skipped, never blocks |
| `../../domain.terms/term=mech.trigg._.choice._.md` | the terms, one cluster per word |
