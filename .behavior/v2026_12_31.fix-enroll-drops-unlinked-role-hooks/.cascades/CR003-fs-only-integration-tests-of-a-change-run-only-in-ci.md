---
from: self
repo: ehmpathy/rhachet
task: null
---
# what is owed

a local run did not see three red cases that ci found at once.

🟡 this text will be public, and what is sent cannot be taken back. it names no private fact.

what happened · the change taught the enroll to drop the hook of a role with no link. the scenes of `genBrainCliConfigArtifact.integration.test.ts` build a temp repo whose hooks name roles that no link backs, and three of them assert that every hook stays. the file reads no key, yet it sits in the integration tier, which this box could not run (two api keys absent). the route ran the one keyless file it knew of by hand (`rhx test.under-unit-config --file …`) and no other. ci ran the tier and went red on those three cases; the fix was a few lines of the scene

why, three times
1. why red only in ci? the local run skipped the file
2. why skipped? the integration tier could not run here, so the whole tier was left to ci, keyless files and all
3. why the whole tier? `git.repo.test --what integration` treats the tier as one unit: it needs the keys of any file, so absent keys cut it to zero files, and it names no file that could have run

the layer that should have caught it · `git.repo.test --what integration`. it already picks the files a change touches; it is the one place that can tell, per file, whether that file needs a key

a small idea, to be skepticized · a file that reads no key could declare so (a suffix, or a tag the tool reads), and with keys absent the tool would run those files and name the ones it left out
