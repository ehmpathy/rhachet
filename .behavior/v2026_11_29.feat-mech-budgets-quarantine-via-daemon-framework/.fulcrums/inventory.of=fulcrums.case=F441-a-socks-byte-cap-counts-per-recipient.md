---
rework: clean
revoke: two-way
---
# F441: a sock's cap of bytes counts per recipient, and its events age together

- **the fork:** each recipient of a sock, the worktree or one clone, has files of its own. is the cap of `'MiB 10'` for the sock, or for each of them? and who ages the events of a clone that has ended?
- **taken:** the cap is per recipient. the first event of a minute ages each recipient of that sock, an ended clone's too
- **weighed:** one cap for all would let a loud clone take a calm one's room
- **limit:** a sock may take its cap times the number of its recipients
- **confidence:** 85%
- **where:** `mech/triggs/socks/execMechSockWake.ts`; the invariant i018
- **verdict:**
