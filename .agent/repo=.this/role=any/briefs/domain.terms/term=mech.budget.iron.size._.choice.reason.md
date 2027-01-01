# domain.term.choice.reason: size

## .etymology

the wisher named the pair: `iron: { disk: { size, rate } }` (S103), to say "your ledger never grows
beyond X gb". `size` names the amount, in plain words, and pairs with `rate` (4 letters each).

| word | why not |
|---|---|
| `max` | every budget key is a max; it names no measure |
| `limit` | same: every key limits |
| `quota` | the kernel's word for a disk limit only; ram has no quota |
| `stock` | an inventory word; reads as goods on a shelf |

## .evidence

the members: `ram.size` (`memory.max`), `disk.size` (a dir's bytes). the neighbour it must exclude:
`rate` (how fast). `cpu.size` would be a core set (`cpuset`), which fits the sense and stays empty
for lack of a delegated control.
