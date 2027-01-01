# F18 — the proxy and ca bundle keyrack honors: the env alone, or the profile's `ca_bundle` too

## .the fork

the aws cli honors `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY`, `AWS_CA_BUNDLE`, and a profile's
`ca_bundle` key. the node sdk honors none of them.

- **(a) the env alone** — node's own agent proxy (`proxyEnv`, node >= 22.21) and `AWS_CA_BUNDLE`
- **(b) the env, plus the profile's `ca_bundle`** — read in the session parse, carried into each ask

## .taken

(a).

- the env covers the common case: a proxied or private-ca box sets the env, which every tool on it
  reads, the aws cli among them
- (b) must reach the redeem, which asks from the record rather than the session; so the key would
  ride in the record, or the redeem would take the session too — a second change to a shape three
  reviews have already settled
- a box that sets `ca_bundle` in a profile alone meets a `MalfunctionError` that aws could not be
  reached, with a hint to check the network — loud, never a silent wrong answer

## .rework

clean. one key in the session parse, one field in the record, one arg to `genAwsSsoOidcAgents`.

## .confidence

75%. no evidence either way on how often a box sets `ca_bundle` in a profile but not the env.

## .where

`genAwsSsoOidcAgents.ts`, `sdkAwsSsoOidc.ts` (`getOneClient`).

## .verdict

ruled (a), by the shepherd: the best guess stands.
