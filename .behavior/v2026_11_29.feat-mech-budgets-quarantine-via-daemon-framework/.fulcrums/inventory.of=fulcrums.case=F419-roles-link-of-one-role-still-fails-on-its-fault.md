---
rework: clean
revoke: two-way
---

# F419: `roles link` still fails where its one role would not link

- **the fork**: an init and an upgrade name a role that won't link, and exit 0. does `rhx roles link --role <role>` too?
- **taken**: no. it throws that role's fault. it is no enrollment, runs in no install, and that one role is all it was asked for
- **weighed**: exit 0 everywhere: a human who asked for one link would read success off a failure
- **its limit**: a command that chains `roles link` before an enroll stops there, as today
- **confidence**: 85%
- **where**: `contract/cli/invokeRolesLink.ts`
- **verdict**: null
