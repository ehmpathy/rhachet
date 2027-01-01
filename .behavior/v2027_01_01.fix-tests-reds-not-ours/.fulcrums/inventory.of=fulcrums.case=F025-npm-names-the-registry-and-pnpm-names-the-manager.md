---
disputes: ergo-snapshot-visual-blemishes/i001/nitpick.3
confidence: 85%
verdict: null
rework: clean
revoke: two-way
---
# npm names the registry and pnpm names the manager

the reviewer says `pnpm install failed … npm does not serve its file yet` gives `npm` two referents in one sentence.

- reachable: no. a reader who runs pnpm meets `pnpm` as the manager that failed, and `npm` as the place the release is published; "published on npm" is the phrase the ecosystem and the wish use for the public registry, and `asNpmInstallFailureError` is named for it
- rational: no. the human who meets "npm does not serve its file yet" acts on the hint (retry in fifteen minutes), which is the same act under either sense
- relevant: no. no promise of the error says which tool answered; the promise is that the release is named and the retry is told
- baseless: no. the sentence, the hint and both snapshots were read
- reckless: no. a wrong dispute costs a reword in the sentence and two snapshots, which the reviewer may name again
- orphaned: no. none, the sentence stays as it is
