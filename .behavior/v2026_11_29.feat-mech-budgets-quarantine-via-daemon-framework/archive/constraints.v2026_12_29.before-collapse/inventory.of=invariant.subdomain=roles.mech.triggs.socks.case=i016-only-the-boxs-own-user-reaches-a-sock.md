# i016 — only the box's own user reaches a sock

## .statement

an event reaches a sock only from the box's own user, on the same box. no part of a sock listens on
a network, and no event reaches a sock by any path but its set.

## .baseline

the tree's copy of `github.events` exists. no network port of rhachet's is open; a process of
another user on the box cannot set an event into it.

## .boundary cases

- the tree's copy and a clone's copy: the same gate for each
- a publisher that listens on a port (a `gh webhook forward --url` target): the publisher's, not
  the sock's; where a keeper skill starts it, it is measured as a kept process (`[i007]`)

## .break paths

- a copy reachable by another user · a sock served by a network listener · an event taken from argv
  or env

## .demo

`case=15` [t0]
