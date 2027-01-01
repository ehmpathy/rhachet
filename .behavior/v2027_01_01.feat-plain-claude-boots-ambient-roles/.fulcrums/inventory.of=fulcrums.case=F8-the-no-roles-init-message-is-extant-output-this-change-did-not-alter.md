# F8 — the no-roles init message is extant output, and its snapshot pins today's text

**the fork:** repair the glyph-less `rhx init` message for a repo with no role package (`usage: rhachet init --roles <role...>`, `no rhachet-roles-* packages found.`, install advice), or leave the message and keep the snapshot that locks it.

**taken:** leave the message. this change adds no line to it and changes none; the snapshot `init.no-render.no-ambient-agent` exists to prove the journey has no ambient agent when no role is present, and it must show the whole output that a human meets there. a repair of that message is a change to extant output for every repo with no roles, which belongs to its own change and its own review.

**rework:** clean — a later change rewords the message and resnaps this one file.

**confidence 70%:** the lane grades the blemish in a snapshot this change added; the text is older than this change.

**where:** 5.3.verification, round i002, lane r6.

**verdict:** open, taken as built above.
