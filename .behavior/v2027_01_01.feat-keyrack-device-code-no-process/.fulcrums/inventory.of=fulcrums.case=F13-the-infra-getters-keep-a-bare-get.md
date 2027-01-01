# F13 — the infra getters: a bare `get*`, or `getOne*` / `as*`

## .the fork

`getClockNow` and `getLocalTimeZone` each read one value of the runtime.

- **(a) a bare `get*`**, as the infra layer names its other runtime reads: `getHomeDir`,
  `getTempDir`
- **(b) `getOneClockNow` / `asLocalTimeZone`**, as the get-set-gen rule asks of a domain operation

## .taken

(a).

- the two are runtime reads in `src/infra/`, never domain operations; a read of the runtime has no
  set of which it is one, so `One` says naught
- `asLocalTimeZone` would name a cast, but the zone is read from the runtime, not cast from an input
- a rename of the two would split them from `getHomeDir` and `getTempDir`, their peers in the layer

## .rework

clean. a rename of two files and their call sites.

## .confidence

80%.

## .where

`src/infra/getClockNow.ts`, `src/infra/getLocalTimeZone.ts`.

## .verdict

ruled (a), by the shepherd: the best guess stands.
