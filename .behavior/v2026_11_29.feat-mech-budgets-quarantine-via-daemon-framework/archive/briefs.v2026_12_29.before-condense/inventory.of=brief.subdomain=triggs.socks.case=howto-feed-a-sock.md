# brief: howto.feed-a-sock

- **path**: `briefs/behavior/domain=roles.mech.triggs.socks/howto.feed-a-sock._.md`, with one example per
  upstream (`.example=github|sqs|slack|across-groves.md`)
- **teaches**:
  - the one move: `rhx set sock://<source> --what @stdin`, and the reply
  - how to address a copy: `--for-tree`, `--for-clone`, a source two roles name
  - the six rules of a publisher: the upstream's own `exid`, a `kind`, ack after exit 0, check authenticity,
    run as a keeper or a cron, no declaration for the keyrack daemon
  - the two patterns: buffered (a cron drains a queue) and only live (a keeper's kept process keeps a feed open)
  - that rhachet never relays across boxes; the role builds the relay
- **draws from**: F41, F43, F44, F47, F48; the sock catalog
- **status**: written
