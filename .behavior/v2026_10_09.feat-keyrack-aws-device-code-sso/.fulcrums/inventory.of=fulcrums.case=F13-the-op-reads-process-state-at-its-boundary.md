# F13 — the login op reads process state at its boundary, rather than take it injected

**the fork:** inject `process.env`, `process.stdout.isTTY`, the clock, and `spawn` through a
`context` arg on `invokeAwsSsoLogin` · let the op read them at its boundary, and keep every
decision over them in a pure transformer that takes them as input.

**taken:** read at the boundary; decide in pure transformers. the op is the one communicator
over an external cli, and every decision it makes is now a named pure transformer whose inputs
are those facts (`computeIsBrowserOpenable`, `isAwsSsoLoginPromptSettled`,
`asAwsSsoLoginDetachCause`, `isAwsSsoLoginBoundPassed`, …), each with a caselist test. the
op's own behavior is proven in an integration test that constructs each fact for real (its own
PATH, runtime dir, display vars, and tty flag) — a fake cli on PATH, never a mock. a `context`
arg would ripple into both direct callers (the vault, `loginAwsSsoOrThrow`), through it into
the two setup paths that log in (`setupAwsSsoProfile`, `setupAwsSsoWithGuide`), and into each
of their suites, for a seam no test needs.

**rework:** dirty — two direct and two transitive callers, and their suites, take a new arg.

**confidence 75%:** the repo's dependency-injection rule is a preference; a reviewer may weigh
the seam above the ripple.

**where:** `src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin.ts`.