---
rework: clean
revoke: two-way
---
# F022 · the flat form of two small transformers and the shared info glyph stay

- disputes: enroll-impl-behavior-intent/i007/nitpick.8, nitpick.10
- the fork: rewrite the two flat-form passes as a plain select then filter, and record the display width of the info glyph, or leave both as they are
- taken: leave both. the flat form returns zero or one value per entry in one pass, and a select then filter would walk the entries twice for the same result. the info glyph is the one the extant receipts of the enroll already print, so its width is settled by those
- reachable: yes. a reader may find the flat form odd
- rational: no. both read the same as the select-and-filter pair, and no human meets a defect from either
- relevant: no. no line of the wish asks for either
- rework: clean, a one-line edit each
- revoke: two-way
- confidence: 75%
- orphaned: none
- verdict: null
