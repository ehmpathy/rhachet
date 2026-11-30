# domain.term: clone.reboot

term.chosen   = reboot
term.kind     = verb
term.boundary = clone
term.status   = DECLARED
term.synonyms.forbidden:
- respawn
- restart
- relaunch
- refresh (for the clone — a refresh repaints a terminal view)

## .what

**end a clone's session and boot it again, so its system prompt loads the actor's current boot.**

a reboot is the one act that changes a clone's system prompt. a compaction loads the drift file
(`clones/serial=<s>/boot/CLAUDE.md`) into the conversation, and leaves the system prompt as the
clone booted it.

today a reboot is two acts: exit the clone's session, then `rhx enroll` again. a `rhx clone reboot`
verb is a caught dream; a clone that reboots itself via `rhx clone say` is a radio task.

## .the boot family — one verb, one noun, one adjective

| word | kind | sense |
|---|---|---|
| boot | noun | the system prompt a clone loads: its actor's rendered `boot.md` |
| booted | adj | the condition after a boot: `booted on = <hash>` names the boot a clone loaded |
| reboot | verb | boot the clone again, onto the current boot |

## .refs

- `src/domain.operations/clone/asCloneBootDriftLines.ts` — `REBOOT_LINE`, the one cure line
- `src/domain.operations/clone/asCloneBootResumedLine.ts`
- `src/domain.operations/boot/asBootDelta.ts`

## .reason

- `term=clone.reboot._.choice.reason.md`
