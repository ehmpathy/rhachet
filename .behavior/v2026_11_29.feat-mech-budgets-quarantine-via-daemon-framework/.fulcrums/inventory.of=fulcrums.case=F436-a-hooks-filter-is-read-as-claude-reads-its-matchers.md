---
rework: clean
revoke: two-way
---
# F436: a hook's filter is read as claude reads its own matchers

- **the fork:** the guarantee g001 said that every `filter.what` is matched whole. the dispatcher reads a hook's by claude's grammar, as it did before this change: a list is matched whole, any other regex anywhere in the tool's name. which of the two gives?
- **taken:** the guarantee. a sock's filter is matched whole, a hook's is claude's own matcher
- **weighed:** a whole match for hooks as well would change which tools the hooks of each package fit today, with no word to their authors, and would part from what claude itself does with the same text
- **limit:** `Edit.*` as a hook's filter fits `NotebookEdit` too. a list, `Edit|Write`, doesn't
- **confidence:** 90%. the older form has worked so all along
- **where:** `bin/hooks.dispatch/rules.sh`; the guarantee g001; `isMechSockTriggMatched`
- **verdict:**
