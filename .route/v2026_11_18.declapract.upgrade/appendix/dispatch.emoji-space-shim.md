## what

bump `helpful-errors` to >=1.7.3 and `domain-objects` to >=0.31.13, then publish.

## why

`emoji-space-shim@0.1.7` (latest) pins `helpful-errors@1.5.3` and `domain-objects@0.31.9`. both carry a require cycle:

- `helpful-errors@1.5.3`: `dist/HelpfulError.js` <-> `dist/withHelpfulError.js`. 1.7.3 inlines `withHelpfulError` and is cycle-free
- `domain-objects@0.31.9` (and 0.31.10): `instantiation/DomainObject.js` <-> `hydrate/hydrateNestedDomainObjects.js`. 0.31.13 drops that import and is cycle-free

the org dpdm policy (`rule.forbid.dpdm-exclude-change`) checks node_modules and forbids an exclude for a prod dependency. ehmpathy/rhachet ships emoji-space-shim as a prod dependency, so its declapract upgrade pr cannot pass `test:lint:cycles` until this ships.

## done when

- a published emoji-space-shim whose dependency tree holds no `helpful-errors` <1.7.3 and no `domain-objects` <0.31.13
- `dpdm --transform` over its dist reports 0 cycles
