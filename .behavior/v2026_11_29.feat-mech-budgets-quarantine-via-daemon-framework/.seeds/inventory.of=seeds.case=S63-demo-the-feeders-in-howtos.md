# S63 — demo the feeders in howtos

## .said

can we demo this howto brief set, for the main ones? github, sqs, slack? [quotes the proposal: a
`rhx sock send` call; a raw socket client; a howto with worked publishers for gh webhook forward, an
sqs pull, a slack socket-mode client]

and write the files first and then review the drafts with me [quotes the proposal: drafts kept unwritten
until approved, then a cluster `howto.feed-a-sock._.md` plus one `example=<github|sqs|slack>.md`]

this seems a bit heavy for the objective. also, it should use keyrack to get the creds properly;
[quotes the github draft: a node publisher with its own catch-up watermark, a loopback http server,
and `gh webhook forward`, its secret read from env]

good; [quotes the sqs draft: an api gateway route into sqs, a cron that drains, checks the signature,
sets each event, and deletes on `kept` or `repeat`]

where's the mech config? [quotes the slack draft: a socket-mode client run as a keep, with no mech
declaration shown]

ok, let's capture these constraints and enbrief the subvision

and enbrief the demos

## .settled

the sock subvision ships a howto cluster with worked publishers for github, sqs, and slack. drafts
are written to files first, then reviewed. each demo stays light, reads its creds through keyrack,
and shows its mech declaration beside its code. the constraints of the subvision are itemized.

## .landed

| where | what |
|---|---|
| `domain=roles.mech.triggs.socks/howto.feed-a-sock._.md` | the root |
| `howto.feed-a-sock.example=<github\|sqs\|slack>.md` | the demos, keyrack for creds, mech config shown |
| the sock constraint inventories | the subvision's constraints |
