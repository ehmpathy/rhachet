# domain.term.reason: quarantine

## .etymology

`quarantine` is the word of #860 and of nheuron's patch, and it carries the two facts a reader needs: the line is
set apart because of what it did, and it comes back after a test (the trial). `disable` was rejected: a human
disables a hook by intent; a quarantine is the bench's verdict on evidence, with a receipt. `block` was rejected:
in this domain a hook blocks a call (exit 2, `deny`), so a "blocked hook" would read as a hook that refused, the
opposite of one that no longer runs.

## .disputes

none.

## .evidence

lifecycle: live → (a trip at Stop, by the line's `breach:` or 3 in 1h at 5% of the window's runs) → quarantined
(marker by findsert, stop notice once) → (`del`) live, or (`del --trial N`) live on trial → (a re-trip inside the
trial window) quarantined, `trial: refused`.

invariants:
- a safety line is never quarantined
- a marker is written whole, and found or written at most once per trip (findsert)
- a lift clears the strikes with a `#since` floor, so a lifted line cannot re-trip on runs it already paid for
- a unit lift unmasks first; where the unmask did not take, the marker stays
