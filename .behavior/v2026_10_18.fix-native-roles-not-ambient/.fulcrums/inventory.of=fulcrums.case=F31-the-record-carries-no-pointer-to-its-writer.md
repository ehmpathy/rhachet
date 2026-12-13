# F31 — the record carries no pointer to its writer

## .the fork

the behavior review asked that `actor.json` say "written by `rhx init`; add a lens with `rhx init +x`".

- (a) no pointer in the file; the init report and the corrupt-record error name the writer
- (b) a field such as `"$writer"` in the record

## .taken

(a). json carries no comment, so a pointer is a field, and a field is a schema change that every actor
manifest parse reads (F23 kept the schema still). a hand edit survives the next init (case 10), so a
reader who edits by hand meets no trap.

## .rework

clean — one optional field, its parse and its write.

## .confidence

75%.

## .where

`src/domain.operations/actor/enrolled/asActorOndiskManifestFromJson.ts`.

## .verdict

open.
