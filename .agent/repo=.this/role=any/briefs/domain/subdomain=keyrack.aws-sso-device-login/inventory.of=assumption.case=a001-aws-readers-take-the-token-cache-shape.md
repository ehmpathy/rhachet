# a001 — aws readers take the token cache shape keyrack writes

## .claim

the aws cli v2 and the aws sdks read an sso token from the cache file that `aws sso login` would write for the session — its name, its place, and its fields — and take a token keyrack writes there as their own.

## .about

the aws cli and the aws sdks — a third party

## .why not converted

the reader is aws's code, not ours; no parse of ours can make it read a file. only what we write can be checked against what it reads.

## .evidence

| evidence | strength | source |
|---|---|---|
| the cache name is the sha1 of the session name (or of the start url for a profile with no session) | their contract, by their source | aws cli v2 and the sdk token providers, open source |
| the real aws cli and the real node sdk each sign in on a token keyrack wrote, with no aws login, against a portal stub | a test against the real dependency | the test that cites `[a001]` |
| a live device login, approved by a human, then read by `aws sts get-caller-identity` | a real-world check | the route's playtest |

## .blast radius

the format moves under us: keyrack reports approved, yet every aws call of the caller fails as if no login ran; the sponsor approves again and again to no effect.

## .on break

| break | required response |
|---|---|
| a reader no longer finds or takes the token | surfaced: the test that cites `[a001]` fails on an upgrade of the aws cli or sdk, before release |
| a reader takes the token but no longer refreshes it | surfaced late: the caller is asked to sign in again once the token expires; no test of ours sees it first |

## .feeds

- `i002-one-ask-per-interval` — an approval counts once its token lands where aws readers look

## .review by

2027-07-01
