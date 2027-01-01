---
from: enroll-impl-arch-defects/i005/nitpick.1
repo: ehmpathy/rhachet
task: dropped. only a rare package name meets it, and the kind is right there too
hazardous: no
pointless: no
bothersome: no
---
# strip the known package prefix in the release extractor, and give the kind its own guard

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

where: `asReleaseFromTarball404` and `getAllCausesBeyondAbsence` in `asNpmInstallFailureKind`.

why not here: a package name with a `-<digit>` segment reads as a wrong release in the message, and the kind stays right; the name of the absence guard and the note of the order describe two kinds. both are edits of code this pull did not need to reach its done-when.

- hazardous: no. the kind is right, and only a name in a message is wrong for a rare package name
- pointless: no. a repair is a regex change with one case, and a thin wrapper with a note
- bothersome: no. no work of this pull is built on it

shape of the repair: strip the `<basename>-` prefix of the url path from the filename in place of a lazy guess, with one case in the table; a `getAllCausesBeyondRelease` wrapper and a fixed order note.
