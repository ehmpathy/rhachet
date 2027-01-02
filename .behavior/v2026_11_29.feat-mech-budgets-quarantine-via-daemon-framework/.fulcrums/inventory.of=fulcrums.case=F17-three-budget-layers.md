# F17 — three budget layers: `mech.all`, `mech.per`, and each named mech

- **fork**: how a role prices its mechs. (a) one budget per mech, plus a `'*'` per section; (b) three
  layers: a cumulative budget over all live runs, a default per mech, and a budget per named mech
- **taken**: (b), as the wisher set it. `budget.mech.all` is cumulative and simultaneous;
  `budget.mech.per` is the default each one mech gets, every kind, so a new skill is clamped from
  its first run; each named mech, under its section, narrows apart from `mech.per`. a mech's own
  budget replaces a `mech.per` key only for the keys it names. a named key above `mech.per` must carry a
  `why` with its measured figure
- **the bound**: a part never outgrows its whole. `mech.per` ≤ `mech.all` and each named mech ≤
  `mech.all`, key by key, refused at `rhx init` (`[i004]`). within that, a named key may pass
  `mech.per` with a measured `why`, since a real compile (`git.repo.test`) needs more than the
  default and the wish lets a budget move with a measured reason
- **amended 2026-12-29 (S154)**: `rhx init` refuses none of these: a value above its whole is lowered to it and named,
  exit 0. a package's build still fails on it
- **rework**: clean — the parser reads three places; the watcher reads one resolved budget
- **confidence**: 85% — the layers and the bound are ruled; a named key above `mech.per` is the guess
- **where**: yield point 1; `case=10`, `case=11`, `case=12` [t3]; dimensions axis M
- **verdict**: the layers ruled by the wisher (2026-11-29); per ≤ all made coherent the same day
