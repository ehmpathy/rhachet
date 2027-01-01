---
rework: clean
revoke: two-way
---
# F459: an `--again` of many exits 2 where any is left

- **the fork:** `rhx set sock://… --status failed --again` picks some events that an entry here can run, and some that none can. (a) exit 0, each with its word; (b) owe those that can run, ask the sock, and then exit 2 with the rest named; (c) owe none, exit 2
- **taken:** (b). the exit 2 names those left by why, those owed by exid, and the next command: `rhx init --mechs socks`, or the `del`
- **weighed:** the criteria say that exit 0 always means that an entry here will run it. (a) breaks that, and a clone that reads the exit alone takes them all as served. (c) keeps sound events from their skill for the sake of one that no one wants
- **twice is safe:** run again, it meets those left alone, and says the same. with none that failed it is exit 0, `no event failed here`, since none was left behind
- **also:** its hint names `--mechs socks`, since a bare `rhx init` keeps socks out where an earlier one was told to
- **limit:** an exit 2 prints no list on stdout: the events are named in the error, on stderr
- **confidence:** 90%
- **where:** `src/contract/cli/execMechSockSetVerb.ts`, `src/domain.operations/mech/notices/{getAllMechNoticesOfEventsFailed,getOneMechSockWayBack}.ts`
- **verdict:** null
