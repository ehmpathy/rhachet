# F31 — a clone rereads its cursor declarations at each episode birth

- **fork.** when a live clone learns of a cursor its actor's roles added or dropped
  - (a) only at spawn
  - (b) at spawn and at each episode birth (a compaction), the moment a live clone already takes boot updates (#770)
- **taken.** (b). a role change reaches a live clone's boot at compaction already; a cursor that waits for a respawn would lag its own role by a whole series. an added cursor starts at the start of each episode the clone has; a dropped one stops, and its position file stays for a re-add
- **rework.** clean: one more call in the episode-birth handler
- **confidence.** 75%: a role change mid-series is rare, and (a) is simpler
- **where.** `1.vision.experience.case=_.md` alterpaths; `[i001]`
- **verdict.** open
