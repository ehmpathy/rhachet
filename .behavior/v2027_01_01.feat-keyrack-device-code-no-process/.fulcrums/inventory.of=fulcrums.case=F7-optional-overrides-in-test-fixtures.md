# F7 — optional overrides in test fixtures

## .the fork

the new test fixtures take optional keys: `genAwsSsoOidcStub(input?)`, `useOidcStub({ expiresIn? })`,
`useDeviceLoginScene({ expiresIn? })`, `asNamedError({ code? })`, `run({ isLiveReader? })`. the
behavior review (r7 nitpick.2) asks for `| null` in their place, per `rule.forbid.undefined-inputs`.

- **(a) keep the optional overrides**: a fixture gives a sound default per case, and a case names
  only the field it varies
- **(b) `| null` on each key**, so every call spells each default

## .taken

(a). the rule's why is discoverability in a production contract: an important input must be
supplied on purpose, and a forgotten one must not thread through a call stack. a fixture inverts
that: its job is to hide the fields a case does not vary, so the case reads as its one difference.
this repo's fixtures already take that shape on main — `genSampleAwsSsoLoginResult({ status,
flow?, exitCode?, output? })`. under (b), each of the ~80 calls of these fixtures would
spell every default, and the one field a case varies would hide among them.

## .rework

clean. (b) is a type change per fixture and a spelled default per call; no production code moves.

## .confidence

85%. a repo that extends `rule.forbid.undefined-inputs` to test fixtures by name would favor (b).

## .where

`src/.test/infra/genAwsSsoOidcStub.ts` · `invokeAwsSsoDeviceLogin.integration.test.ts` ·
`asAwsSsoDeviceRedeemOutcome.test.ts` · `keyrack.vault.awsIamSso.integration.test.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
