---
rework: clean
revoke: two-way
---

# F427: an upgrade still exits 1 or 2 where a boot or a hook breaks

- **the fork**: no fault ever makes an init, an enroll, or a boot fail. an upgrade does the same steps, and has exits of its own for them
- **taken**: an upgrade keeps its exits. the rule names the three, and an upgrade stands in no brain's way: whoever runs it reads its exit
- **weighed**: exit 0 as an init does. an unattended upgrade that broke a role would then read as well done
- **its limit**: an upgrade that ends so has linked and installed all the rest, and says which step broke
- **confidence**: 75%, since a tool that upgrades and then enrolls may stop at that exit
- **where**: `src/domain.operations/upgrade/execUpgrade.ts`
- **verdict**: null
