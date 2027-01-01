# rule.forbid.probes-for-what-should-be-tests

> **never write a probe, a walk, or a one-off skill to see whether our own code behaves. write a test. a test is run again and grows
> with the code; a probe is read once, and then only looks like proof.**

a **probe** = a skill that runs a part of this repo, prints what it did, and leaves the verdict to whoever reads it.

## .why

- **it is green forever.** it asserts naught, so the day the behavior breaks it prints the break and exits 0
- **no one runs it.** ci runs tests. a probe ran on one box, on one day, and the words it printed then are in no diff
- **it drifts.** a rename or a new flag breaks it in silence, and it still reads as the evidence of a claim
- **its best part is not lost in a test.** to print each command beside every word of its answer is a good way to find friction. a
  snapshot does the same, and puts each later change of a word before a reviewer

## .the test

> **whose behavior does it ask about: ours, or someone else's?**

| it asks about | it is |
|---|---|
| our cli, our gate, our hooks, a path that a person walks | a test. the whole answer in a snapshot, and asserts beside it for what must be so |
| a promise of someone else that our code leans on: the kernel, systemd, docker, claude | a test too, of our code on the real one, that is red once the promise is broken |
| a question of design, asked once, before there is code to test: which of three ways works here? | a probe, and it leaves with the answer. the figure, the date, and the version are put in the fulcrum or the assumption; the probe is not merged |
| a figure that a person asks for again and again, with no right answer: a token count, a cost | a skill that measures. it is named for its figure, and no claim of ours rests on it |

## .how — a walk as a test

- one `given` per path, one `when` per step a person takes, in the order they take them
- snapshot the command, every word it said, and its exit code: that is what a person reads
- mask what differs on each run (a time, a pid, a measured figure), and no more
- assert what must be so beside each snapshot, or a resnap could hide a break
- run it on the real one: the built cli, the real gate, the real systemd

it is slow? that is no reason for a probe. give it a shard of its own on ci. only where ci can't bear it, keep it to a local run, and say why.

## .the cues

| when… | then… |
|---|---|
| you name a skill `*.probe`, `*.walk`, `*.trial`, or `*.check`, and it runs our code | 🔴 the strongest cue. it is a test |
| you read its output to decide whether it passed | that decision is an assert |
| you would paste its output as proof in a review | paste the snapshot, which ci keeps true |
| a brief or a fulcrum cites `rhx <x>.probe` as its evidence | cite the test that is red without it |
| you would run it again "to be sure" after a change | ci should |

## .enforcement

- a skill that runs this repo's own code to see whether it behaves = **blocker**
- a claim about our behavior whose only evidence is a probe = **blocker**
- a design probe merged after its question was answered = **blocker**
- an extant probe from before this rule = no violation till a change touches it; then make it a test, or take it out

## .see also

- `rule.forbid.faked-or-quarantined-acceptance` — a proof that can't be red is none
- `rule.always.enskill-the-tactics-you-discover` (bhrain/learner) — a tactic is a skill; a proof is a test
- `howto.entool-a-measurement-as-a-skill` — the one kind that stays a skill
