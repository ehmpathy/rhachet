---
rework: clean
revoke: two-way
---
# F030 · the spawn check mend is pull 988, and stays there

- disputes: repo-rules/i002/blocker.1
- the fork: mend the spawn check in this pull, or leave it to #988, the open pull that owns it, and pin the refusal in the meantime
- taken: leave it to #988. the director named that pull as the owner of the spawn check and of the one sweep test, so a second mend here would be the twin the director forbade. the case is named known-bad in its title, the hint that cannot cure it is filed as CR001, and the acceptance case flips to status 0 when #988 lands
- reachable: yes. a repo with no `.this` role linked meets the refusal today
- rational: no. the refusal is the behavior of the check taken from #942, and this pull changes neither
- relevant: no. the rule forbids the deferral of found work that is this change's own, and the check is the work of another open pull
- rework: clean, a delete of the case when #988 lands
- revoke: two-way
- confidence: 80%
- orphaned: no. `.cascades/CR001-spawn-check-reads-the-sweep-as-a-leak.md`
- verdict: null
