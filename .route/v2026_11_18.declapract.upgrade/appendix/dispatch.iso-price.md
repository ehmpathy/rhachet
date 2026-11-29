## what

bump `helpful-errors` to >=1.7.3, then publish.

## why

`iso-price@1.2.0` (latest) pins `helpful-errors@1.5.3`, which carries a require cycle: `dist/HelpfulError.js` <-> `dist/withHelpfulError.js`. 1.7.3 inlines `withHelpfulError` and is cycle-free.

the org dpdm policy (`rule.forbid.dpdm-exclude-change`) checks node_modules and forbids an exclude for a prod dependency. ehmpathy/rhachet ships iso-price as a prod dependency, so its declapract upgrade pr cannot pass `test:lint:cycles` until this ships.

## done when

- a published iso-price whose dependency tree holds no `helpful-errors` <1.7.3
- `dpdm --transform` over its dist reports 0 cycles
