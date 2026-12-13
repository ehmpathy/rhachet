# inventory.of=seeds

| case | utterance | settles |
|---|---|---|
| [S1](./inventory.of=seeds.case=S1-actor-json-registers-ambient-no-boot-yml-flag.md) | the repo actor's `actor.json` already says which roles boot ambient | F1 — no `boot.yml` ambient flag |
| [S2](./inventory.of=seeds.case=S2-repo-actor-json-is-the-tracked-ambient-definition.md) | why wouldnt the ambient actor's `actor.json` be tracked — the root cause | the record is tracked and IS the ambient definition |
| [S3](./inventory.of=seeds.case=S3-native-is-a-forbidden-synonym.md) | what is a native role? forbid this synonym | `.this` role is the term; `native` is forbidden |
| [S4](./inventory.of=seeds.case=S4-only-rhx-init-mutates-the-record.md) | no human edits that by hand; rhx init is the only way it's mutated — an invariant | init is the one writer of the record |
| [S5](./inventory.of=seeds.case=S5-init-roles-plus-minus-records-this-roles.md) | rhx init --roles +/- should record it for sure | `+`/`-` of a `.this` role writes the record |
| [S6](./inventory.of=seeds.case=S6-the-record-lists-what-is-enrolled.md) | all the roles in actor.json get enrolled — that's why they're listed; and the `rhx init +/-$roles` shorthand | the record IS what boots; bare `+/-` records too |
| [S7](./inventory.of=seeds.case=S7-prepare-rhachet-is-a-bare-rhx-init.md) | prepare:rhachet can just be `rhx init`, which boots the default actor | the role list leaves `package.json`; the record is the one list |
