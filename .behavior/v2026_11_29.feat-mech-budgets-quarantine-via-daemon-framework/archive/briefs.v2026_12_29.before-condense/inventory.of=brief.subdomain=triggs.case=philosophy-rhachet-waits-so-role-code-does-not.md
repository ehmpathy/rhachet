# brief: philosophy.rhachet-waits-so-role-code-does-not

- **path**: `briefs/behavior/domain=roles.mech.triggs/philosophy.rhachet-waits-so-role-code-does-not.md`
- **teaches**:
  - most daemons exist only to wait; the os does the wait (a cron's timer, a sock's socket), and
    rhachet wires it at `rhx init`
  - role code runs only when there is work, as one measured skill run; rhachet runs no daemon (F47)
  - the upstream is downstream's: a publisher (a cron or a keeper) sets events into a sock
  - the headaches a hand-built wait carries, and what the paved mech gives instead
- **draws from**: the route's vision; seeds S34, S35; F47
- **status**: written
