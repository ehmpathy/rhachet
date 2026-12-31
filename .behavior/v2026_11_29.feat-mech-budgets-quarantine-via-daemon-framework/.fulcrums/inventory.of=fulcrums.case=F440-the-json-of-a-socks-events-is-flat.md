---
rework: clean
revoke: two-way
---
# F440: the json of a sock's events is flat, one record per event and trigg

- **the fork:** `rhx get sock://… --output json` printed each event with a nested tree of its invocations. the guarantee g007 promises one record per event and trigg
- **taken:** the guarantee. the last invocation is in it by its slug alone, and `roles mech ledger` has the rest
- **weighed:** the nested form saved a second call, at the price of a shape no one had promised
- **confidence:** 90%
- **where:** `mech/triggs/socks/asMechSockEventsData.ts`
- **verdict:**
