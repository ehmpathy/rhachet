# domain.term.choice.reason: core

## .etymology

the wisher weighed hz against cores, and picked cores (S103): a reader knows what "two cores" means.
the unit word is upper case (`CORE`), like a currency code in iso-price and the units in iso-quant.

| word | why not |
|---|---|
| `millicore` | the kubernetes unit (`2000m`); a role writes `'CORE 2'` or `'CORE 0.5'`, and exact decimals make thousandths needless |
| `vcpu` | a cloud vendor's word; names a virtual cpu, not a share of one |
| `thread` | a hardware thread is what the kernel counts, yet "thread" reads as a process thread |
| hz | a clock speed, not a share; two invocations at 3 GHz on one core each use one core |

## .evidence

`cpu.max` is `quota period` in microseconds; cores = quota ÷ period. one unit, one conversion, done by
rhachet at the cgroup write, never by a role.
