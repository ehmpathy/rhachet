# F9 — the device-login scene: one per suite, or one shared fixture

## .the fork

two integration suites set up a device-login scene: a temp dir, the env of the box, the oidc stub,
an sso profile in an aws config, and the slot.

- **(a) keep one scene per suite**: each suite writes the config and the env it needs
- **(b) extract a shared scene** under `src/.test/assets/`, which each suite extends

## .taken

(a).

- the two scenes differ where it counts: the readers suite builds its env from naught and points the
  real aws cli and the node sdk at a portal stub; the device suite sets the process env for the op
  under test. a shared scene would carry both shapes behind flags
- the config text is ten lines, and each suite reads as a whole with it in view
- the shared piece that is not trivial, the oidc stub, is already shared (`genAwsSsoOidcStub`)

## .rework

clean. an extraction touches only the two test files.

## .confidence

80%. a second suite that copies the same scene again would tip it to (b).

## .where

`invokeAwsSsoDeviceLogin.integration.test.ts` · `invokeAwsSsoDeviceLogin.readers.integration.test.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
