# S84 — a director is socked its crew's activity

## .said

also, for crons: [{ slug: 'crew.idle', every: '60s', skill: 'crew.idle.tick', budget: { pute: { cpu: 2_000 }, time: { wall: 20_000 } } }], ideally, the director would be able to register and get socked the events directly. ie., it should be a supervisor skill, one that the target clone wouldn't even have to know about. know what i mean?

## .settled

the crew-idle watch is no cron that polls transcripts. a director registers to be socked its
crew's activity events directly, through a skill of a supervisor role; the watched clone carries
no role and no code for it, and does not know it is watched.

## .landed

| where | what |
|---|---|
| F60 | the shape, best-guessed: framework-published clone facts, a supervisor sock, a subscription as data |
