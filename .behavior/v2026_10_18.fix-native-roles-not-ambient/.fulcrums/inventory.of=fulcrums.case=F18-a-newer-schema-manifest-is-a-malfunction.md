# F18: an actor manifest from a newer schema is a MalfunctionError

## .the fork

`asActorOndiskManifestFromJson` meets an `actor.json` whose `schemaVersion` is above the one this
rhachet knows. the fix is the human's: upgrade rhachet. r2 n2 asks for a ConstraintError.

- (a) ConstraintError (exit 2): the caller must act
- (b) MalfunctionError, with the upgrade named in the message, as before

## .taken

(b). three facts hold it:

- the class predates this branch, and `findsertActorOndisk.integration.test.ts` [t3] pins
  `toBeInstanceOf(MalfunctionError)` for this exact case
- `getCloneIdentity` throws the same class for the same case (a clone identity from a newer
  schema), so a switch here alone forks one policy into two
- the message already names the fix: "upgrade rhachet to read it"

a switch belongs to one change that moves both readers and both tests together.

## .rework

clean: two throws and two assertions.

## .confidence

75%. the human does fix it, which is the ConstraintError's own test; (a) may well be right for
both readers, once both move.
