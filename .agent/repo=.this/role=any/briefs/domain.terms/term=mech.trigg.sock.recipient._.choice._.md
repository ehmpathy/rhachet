# domain.term: recipient

term.chosen   = recipient
term.kind     = noun
term.boundary = mech.trigg.sock
term.status   = DECLARED
term.synonyms.forbidden:
- target
- addressee
- audience
- copy (a sock has one socket for all; no part of it is a copy)

## .what

**whom an event is for: the tree, which is everyone, or one clone.** a sender picks it when it sets the event: with no
`--for-clone`, the recipient is the tree; with `--for-clone @:<clone>`, it is that clone. a role never says which. who
carries an entry decides: the repo actor's entries register for the tree, and a clone's actor's entries register for that
clone.

the recipient decides what an event runs and what it counts against:

- a tree's event runs each matched entry of the tree, once, never once per live clone
- a clone's event runs each matched entry of that clone, for it alone, and only if the clone is live
- `exid` is one per recipient, the rate limit counts per recipient, and one invocation at a time applies per entry and per
  recipient
- a strike on an event counts for its recipient alone
- a kept event whose clone exits before its invocation is `failed`, with `no-recipient` as its why
- the invocation reads whom it serves from `RHACHET_SOCK_FOR`: `tree`, or the clone's address

⚠️ the recipient is no sender and no subject. the sender is whoever sets the event; the subject is what it is about (a
repo, a branch, a service).

## .refs

- `term=mech.trigg.sock._.choice._.md`
- `term=mech.trigg.sock.ledger._.choice._.md`
- `.agent/repo=.this/role=any/briefs/behavior/domain=roles.mech.triggs.socks/catalog.of=mech.kind=sock.md`

## .reason

- `term=mech.trigg.sock.recipient._.choice.reason.md`
