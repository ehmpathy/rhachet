# F14: a linked package role is ambient whether or not recorded

## .the fork

`rhx roles link --role x` links a package role and does not write the record (S4). under the vision's filter
(linked ⋂ record) it would not boot; today it does.

- (a) not ambient; `roles link` prints the tip `rhx init +x`
- (b) package refs are always ambient; the record filters `.this` refs only
- (c) `roles link` writes the record — breaks S4

## .taken

lean (b), asked of the commander as blueprint Q2. it keeps "every package role stays ambient" true by
construction, and retires F4.

## .rework

clean — one filter and one test table.

## .confidence

75% — it narrows what the record governs: the record still lists package roles, as the list init links,
but a stray link outside init still boots.
