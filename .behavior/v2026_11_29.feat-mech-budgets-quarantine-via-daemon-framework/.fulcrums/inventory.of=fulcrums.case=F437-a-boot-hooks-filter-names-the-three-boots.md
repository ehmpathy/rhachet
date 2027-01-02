---
rework: clean
revoke: two-way
---
# F437: a boot hook's filter names rhachet's three boots

- **the fork:** claude has one `SessionStart` event with a `source` word, and rhachet promises three boots: `SessionStart`, `PreCompact`, `PostCompact`. a hook whose filter named `PostCompact` was matched against claude's word, so it never ran
- **taken:** the filter names the boots, and its rule adds what claude's `source` says for each. a filter that names no boot is a fault, told with its fix
- **weighed:** the placement of the supplier package was the other source to follow. it never ran such a hook either, so the parity test leaves that shape out
- **limit:** `PreCompact` alone, and `when: after` on `onTool`, wait on a release of `rhachet-brains-anthropic`. each init names such a hook till then
- **confidence:** 88%. claude's own words at a live compaction were read from its docs, never seen here
- **where:** `brains/dispatch/asHookDispatchMatcherOfHook.ts`; `init/hooks/asHooksOffTheirMomentLines.ts`
- **verdict:**
