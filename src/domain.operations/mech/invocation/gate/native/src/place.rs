//! .what = a worktree's runtime dir: its invocations, its places, its counts, and its locks
//! .why  = it goes at a reboot, as each of them does. `genMechTreeDir` is its peer in typescript
#![forbid(unsafe_code)]

use std::fs::{self, DirBuilder, File, OpenOptions};
use std::io::{self, Write};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{DirBuilderExt, MetadataExt, OpenOptionsExt};
use std::path::{Path, PathBuf};

use crate::sys;
use crate::text::fnv64_hex;

/// the runtime dir of the whole box, `$XDG_RUNTIME_DIR/rhachet`. with no such name set, where systemd has it:
/// `getOneUserRuntimeDir` looks there too, and the two have to find one dir
pub fn box_dir() -> Option<PathBuf> {
    let dir = match std::env::var_os("XDG_RUNTIME_DIR").filter(|dir| !dir.is_empty()) {
        Some(dir) => PathBuf::from(dir),
        None => {
            let person = fs::metadata("/proc/self").ok()?.uid();
            PathBuf::from(format!("/run/user/{person}"))
        }
    };
    dir.is_dir().then(|| dir.join("rhachet"))
}

pub struct TreeDir {
    /// the worktree itself, with no link in its path
    pub tree: PathBuf,
    pub tree8: String,
    pub dir: PathBuf,
}

impl TreeDir {
    /// the one of this worktree; made, where it isn't there
    pub fn made_for(tree: &Path) -> Option<TreeDir> {
        let made = TreeDir::of(tree)?;
        made.make().ok()?;
        Some(made)
    }

    /// the same, there or not
    pub fn of(tree: &Path) -> Option<TreeDir> {
        let tree = fs::canonicalize(tree).ok()?;
        let tree8 = fnv64_hex(tree.as_os_str().as_bytes())[..8].to_string();
        let dir = box_dir()?.join(&tree8);
        Some(TreeDir { tree, tree8, dir })
    }

    /// the one of a worktree that is known by its eight letters alone, as a node's path has them
    pub fn found_by(tree8: &str) -> Option<TreeDir> {
        let dir = box_dir()?.join(tree8);
        let text = fs::read(dir.join("tree")).ok()?;
        let tree = PathBuf::from(std::ffi::OsStr::from_bytes(
            text.strip_suffix(b"\n").unwrap_or(&text),
        ));
        Some(TreeDir {
            tree,
            tree8: tree8.to_string(),
            dir,
        })
    }

    /// whose dir it is comes first: an init takes away the dir of a worktree that is gone, and reads that file to know
    fn make(&self) -> io::Result<()> {
        dir_at(&self.dir)?;
        let named = self.dir.join("tree");
        if !named.exists() {
            let mut file = sys::file_unnamed_in(&self.dir)?;
            file.write_all(self.tree.as_os_str().as_bytes())?;
            file.write_all(b"\n")?;
            taken_is_fine(sys::name_file(&file, &named))?;
        }
        dir_at(&self.invocations())
    }

    pub fn invocations(&self) -> PathBuf {
        self.dir.join("invocations")
    }

    pub fn places_of(&self, whose: &str) -> PathBuf {
        self.dir.join("places").join(whose)
    }

    pub fn locks(&self) -> PathBuf {
        self.dir.join("locks")
    }

    pub fn disk(&self) -> PathBuf {
        self.dir.join("disk")
    }

    pub fn gates(&self) -> PathBuf {
        self.dir.join("gates")
    }
}

/// a dir of this person's alone, and each above it
pub fn dir_at(path: &Path) -> io::Result<()> {
    DirBuilder::new().recursive(true).mode(0o700).create(path)
}

/// a file to lock, made where it isn't there. what is in it is no one's concern
pub fn lock_file_at(path: &Path) -> io::Result<File> {
    OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .mode(0o600)
        .open(path)
}

/// a peer that made it first made the same
pub fn taken_is_fine(result: io::Result<()>) -> io::Result<()> {
    match result {
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => Ok(()),
        other => other,
    }
}
