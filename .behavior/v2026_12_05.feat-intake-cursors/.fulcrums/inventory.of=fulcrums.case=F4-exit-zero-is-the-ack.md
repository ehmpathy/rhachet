# F4 — exit 0 is the ack

- **fork.**
  - (a) the consumer calls `rhx intake read` and `ack` itself, as nheuron's driver did per entry
  - (b) the dispatcher pipes entries on stdin and acks through the last one on exit 0
- **taken.** (b). it leaves no cursor code in any consumer and costs one less rhx boot per consumer. delivery is at-least-once
- **rework.** clean: `read` and `ack` ship on the cli either way
- **confidence.** 85%
- **where.** `1.vision.yield.md` § what this builds; case 3
- **verdict.** —
