# F46 — who binds a tree sock while no clone lives

- **fork**: the tree's copy of a sock must accept an event with no clone live (a review lands
  overnight). (a) the rhachet supervisor (F9) binds it while the sock is set; (b) the first clone that
  boots binds it, and an event sent before then is refused; (c) the os binds it (a socket unit)
- **taken**: (a), while F9 stood
- **rework**: clean, once F47 moved every wake to the os
- **confidence**: — (no entry was itemized when the fork surfaced; this entry records it after F47)
- **where**: the sock catalog (`.the install`, the tree copy entry); `[i018]`
- **verdict**: superseded by F47 (2026-12-02) — (c): an os socket unit binds the tree's copy from
  `rhx init --socks` to the role's removal, with or without a clone live
