# domain.term.choice.reason: recipient

## .etymology

a recipient is who a message is addressed to, as distinct from who sends it. an event set into a sock is the same: its
sender is any process, and its recipient is the tree or one clone. the word was already in use for the clone's case, and
it now spans both.

## .disputes

### dispute: `copy` for the tree and for a clone — raised 2026-12-29 — status: RESOLVED (gone)

- claim = a sock has a tree's copy and a clone's copy, so a reader says which copy an event is for
- counter = the os binds one socket for all, and no clone listens, so there is no copy to name; the question left is
  whom the event is for
- resolution = the word is `recipient`: the tree, or one clone. `copy` is gone for a sock

### dispute: `target` — raised 2026-12-29 — status: RESOLVED (recipient)

- claim = `target` names whom an event is for
- counter = `target` is read as what an action aims at, which is the subject of an event (a branch, a service), not its
  addressee
- resolution = `recipient`; the subject stays the subject

## .evidence

`rhx set sock://<source> --for-clone`; `RHACHET_SOCK_FOR`; an event's why, `no-recipient`; fulcrums F121 and F122 of
`v2026_11_29.feat-mech-budgets-quarantine-via-daemon-framework`.
