# a010 — a publisher reuses an `exid` for a redelivery

## .claim

a publisher that may set one upstream event twice (a redelivery, a replay from its watermark) sets
the same `exid` each time: the upstream's own delivery or message id.

## .evidence

github sends one `X-GitHub-Delivery` per delivery, the same on a redelivery; sqs keeps one
`MessageId` per message across receives; slack sends one `event_id` per event, and a message keeps
one `channel:ts`

## .strength

strong for a publisher that copies the upstream's id; void for one that derives an id from the
delivery instead (a hash of a body that differs per delivery, a timestamp of receipt)

## .blast radius

an event run twice

## .on break

absorbed: the `exid` is required, so an event with none is refused at the set (`[i017]`); one with a
fresh id per delivery runs twice, and the skill is the consumer of record: a skill that must not act
twice checks its own effect, as any idempotent operation does (`rule.require.idempotent-operations`)

## .review-by

2027-06-02
