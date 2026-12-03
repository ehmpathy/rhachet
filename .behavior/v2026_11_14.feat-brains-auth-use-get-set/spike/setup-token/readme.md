# spike: the setup-token flow, end to end (poc)

> proves the premises of F31 (S9) on a real seat, as deputized by S10. run 2026-11-23 against
> claude code 2.1.330, one real account. the poc is `spike.setup-token.js`, run via
> `rhx brains.auth.spike.setup-token <verb>`. no token is ever printed; each figure below is a
> fingerprint, a status, or a header the provider returns.

## .how to rerun

```sh
rhx claude.cli.probe --into .temp/claude-cli.probe            # the cli the poc drives
rhx brains.auth.spike.setup-token mint                        # a human approves the browser page
rhx brains.auth.spike.setup-token probe                       # identity + usage reads
cat .temp/spike.setup-token/token | rhx keyrack set --owner ehmpath --key BRAINS_AUTH__SPIKE__SETUP_TOKEN \
  --env all --org @all --reach <email> --vault os.secure --mech PERMANENT_VIA_REPLICA
rhx keyrack get --owner ehmpath --key BRAINS_AUTH__SPIKE__SETUP_TOKEN --env all --org @all --reach <email> --unlock --value \
  | rhx brains.auth.spike.setup-token match                   # round trip, by fingerprint
rhx keyrack get … --value | rhx brains.auth.spike.setup-token cli   # claude -p on the keyrack's token
```

## .round 1 — the stock `claude setup-token` mint

| step | result |
|---|---|
| mint (`claude setup-token`, empty `CLAUDE_CONFIG_DIR`, under a pty) | the browser page opened by itself; the local redirect returned the approval with no code to paste. token captured unseen: shape `sk-ant-oat01-…`, length 108 |
| what the mint left on disk (q10) | `.claude.json` with `oauthAccount`: `emailAddress`, `organizationUuid`, `accountUuid`, `billingType`, `seatTier`, `planDisplayName`, and more. no credentials file, no refresh token |
| `GET /api/oauth/usage` with the token (q9 path a) | **403** `oauth_scope_insufficient`: needs `user:profile` |
| `GET /api/oauth/profile` with the token | **403** `oauth_scope_insufficient`: needs `user:profile` or `user:office` |
| `POST /v1/messages`, haiku, `max_tokens` 1 (q9 path b) | **200**. headers `anthropic-ratelimit-unified-7d-utilization = 0.15`, `-7d-reset` (epoch), `-7d-status = allowed`, `-representative-claim = seven_day`, `-status`, `-reset`, `-overage-status`. no `5h` headers: a week-only plan. cost 22 input tokens, 1 output token |
| keyrack round trip (`os.secure`, `PERMANENT_VIA_REPLICA`, env `all`, org `@all`, reach = email) | set and get both pass; the keyrack's firewall does not block the shape; fingerprint in = fingerprint out |
| `claude -p` on the keyrack's token, empty config dir, `CLAUDE_CODE_OAUTH_TOKEN` set | exit 0, `OK`. claude code runs on the token alone, no box login |

## .round 2 — rhachet's own year-long mint, with `user:profile` (`mint.direct`)

the cli hardcodes `setup-token` to scope `user:inference` with `expires_in: 31536000`; the two are
separate fields of one oauth request. `mint.direct` sends the same pkce request with scope
`user:inference user:profile` and the same expiry.

| step | result |
|---|---|
| authorize + token exchange (claude code's client id, local redirect, `expires_in` 31536000) | **200**. granted scope `user:inference user:profile`; `expires_in` 31536000 (365d); a refresh token also returned, and discarded |
| `GET /api/oauth/usage` | **200**: `five_hour: null`, `seven_day` 18%, and the gift: `cedar_ember.grants` (1 full reset, 3 fable resets, each with `usable_now` and `ends_at`) and `juniper_tide` |
| `GET /api/oauth/profile` | **200**: email, account uuid, org uuid, plan (`claude_max`) |
| `POST /v1/messages` | **200**, the same `unified-*` headers |
| keyrack round trip | parked at `BRAINS_AUTH__SPIKE__DIRECT_TOKEN@<email>` and read back |
| a real rhachet clone on it: `rhx enroll claude --roles -driver -p 'reply with exactly OK' --model haiku`, `CLAUDE_CODE_OAUTH_TOKEN` from the keyrack | **exit 0, `OK`**. control with a garbage token: exit 1, `401 OAuth access token is invalid` — so the token, not the box login, authenticates the clone |

## .the setup-token mint record names the wrong account

the round 1 token's mint record (`.claude.json` → `oauthAccount`) named one email. read from the
keyrack, the same token's inference headers carry the org id, reset, and utilization of a
**different** account — the one round 2's profile read names. so the mint record does not identify
the token. identity must come from a profile read with the token itself, which needs `user:profile`.

## .what it settles

- **`set` mints with rhachet's own pkce flow**: scope `user:inference user:profile`, `expires_in`
  one year, one browser approval, no `/login`. a stock `claude setup-token` token cannot read usage,
  profile, or gift, and its mint record misnames the account
- **identity comes from the profile read with the minted token** (email, org uuid, plan)
- **`get` reads the usage endpoint**: windows and the gift, with no inference spent
- **a clone runs on the token** from the keyrack as `CLAUDE_CODE_OAUTH_TOKEN`, proven with a control

## .what it leaves open

- the refresh token the direct mint returns is discarded; whether the one-year access token is
  ever cut short by the provider is unmeasured until it lapses
- a `5h` window was not seen: the seat is week-only
- one seat measured (both approvals landed on it); F6 asks for two
