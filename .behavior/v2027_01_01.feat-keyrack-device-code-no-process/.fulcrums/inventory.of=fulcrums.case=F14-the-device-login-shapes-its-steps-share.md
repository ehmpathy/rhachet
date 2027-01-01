# F14 — the shapes of `genAwsSsoDeviceLogin`: named once, or inline on its signature

## .the fork

`genAwsSsoDeviceLogin` takes `DeviceLoginInput` and returns `DeviceLoginEnd`.

- **(a) named once in the file**, since its step functions read the same input and return the same
  end
- **(b) inline on the exported signature**, with the steps on a second named copy

## .taken

(a).

- the input is read whole by four step functions (`getOneDeviceLoginStep`, `getOneStepOfClaim`,
  `getOneStepOfRecord`, `getOneStepOfAbsent`); the rule's exception covers a shape shared 3+ times
- (b) declares the same shape twice in one file, so the two would drift
- neither alias leaves the file, so no caller leans on it

## .rework

clean. one file.

## .confidence

80%.

## .where

`genAwsSsoDeviceLogin.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
