//! .what = how many at once: a lock file per place, for the repo, for a role, and for a skill on one trigg
//! .why  = the kernel gives a lock to one, and frees it as its owner dies. so no count of ours can go stale
//! .note = whether there is room is judged here alone: for one that begins, for one that ends and looks, and for a wake that asks
#![forbid(unsafe_code)]

use std::fs::{self, File};
use std::os::fd::{AsRawFd, OwnedFd};
use std::path::{Path, PathBuf};
use std::time::Duration;

use crate::args::Ask;
use crate::budgets::{Budgets, Key};
use crate::cgroup::Node;
use crate::invoker::Sums;
use crate::life::{is_over, Stage, Told};
use crate::place::{dir_at, lock_file_at, TreeDir};
use crate::sys;
use crate::text::{path_segment, Mech};
use crate::words::Refused;

/// the most places one gate sleeps on at once: each costs it a child
const WAITED_ON_MOST: usize = 64;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Whose {
    Repo,
    Role,
    Skill,
}

/// does it take a place there? one that an invocation called is part of its invoker's task, and takes none in a sum
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Takes {
    Place,
    None,
}

#[derive(Clone, Debug)]
pub struct Width {
    pub whose: Whose,
    /// whose it is, by name: its dir, its line in an invocation's file, and the settler's job all say this one
    pub name: String,
    pub limit: Option<u64>,
    pub takes: Takes,
}

/// one place that is ours till this is dropped, or a line that says why there is none
#[derive(Debug)]
pub struct Place {
    pub name: String,
    pub n: Option<u64>,
    _lock: Option<File>,
}

/// each invocation of this worktree that is at work, by its file
#[derive(Default)]
pub struct Crowd(Vec<One>);

struct One {
    path: PathBuf,
    told: Told,
    role: String,
}

/// that width has no room
#[derive(Debug, PartialEq, Eq)]
pub struct Full {
    /// where it stands among the three
    pub at: usize,
    pub by: FullBy,
}

/// a peer that only tries a place has it for an instant, and is no invocation at work
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FullBy {
    Invocations,
    Instant,
}

impl Crowd {
    pub fn of(dir: &TreeDir, budgets: &Budgets, base: &Path) -> Crowd {
        let mut all = Vec::new();
        for entry in fs::read_dir(dir.invocations())
            .into_iter()
            .flatten()
            .flatten()
        {
            let path = entry.path();
            let Some(told) = Told::of(&path) else {
                continue;
            };
            if told.stage > Stage::AtWork || is_over(&path) {
                continue;
            }
            let own = Mech::of(&told.skill).map_or_else(String::new, |mech| mech.role_address());
            let role = told
                .node
                .as_ref()
                .map_or_else(|| own.clone(), |node| role_of(node, &own, budgets, base));
            all.push(One { path, told, role });
        }
        Crowd(all)
    }

    /// those in a sum's node, but for each that an invocation called
    pub fn count_below(&self, node: &Node) -> u64 {
        let is_called = |one: &One| one.told.places.iter().any(|(_, n)| n.is_none());
        let is_below = |one: &One| {
            one.told
                .node
                .as_ref()
                .is_some_and(|at| at.starts_with(&node.0))
        };
        self.0
            .iter()
            .filter(|one| is_below(one) && !is_called(one))
            .count() as u64
    }
}

/// whose sum a node is in: by where it sits, and by its own address where that says none
fn role_of(node: &Path, own: &str, budgets: &Budgets, base: &Path) -> String {
    let at = Sums::of(node, base)
        .and_then(|sums| Some(sums.role.0.strip_prefix(base).ok()?.to_path_buf()));
    at.and_then(|at| budgets.role_at(&at))
        .unwrap_or(own)
        .to_string()
}

/// the name of a skill's own width, on one trigg
fn skill_width(mech: &Mech, trigg: &str) -> String {
    format!(
        "{}/{}/trigg={}",
        mech.role_address(),
        mech.own,
        path_segment(trigg)
    )
}

/// each width that a dead gate's invocation was in, where any name waits. whether there is room is for whoever wakes to ask
pub fn wanted_after(told: &Told, dir: &TreeDir) -> Vec<String> {
    let mut names: Vec<String> = told
        .places
        .iter()
        .flat_map(|(name, _)| [name.clone()])
        .collect();
    names.extend(Mech::of(&told.skill).and_then(|mech| Some(skill_width(&mech, &told.trigg))));
    names.sort_unstable();
    names.dedup();
    names.retain(|name| !names_at(&dir.places_of(&path_segment(name))).is_empty());
    names
}

/// the three widths that one invocation meets, in the order it asks them
pub fn widths_of(
    ask: &Ask,
    budgets: &Budgets,
    base: &Path,
    above: &Node,
    in_sums: Takes,
) -> [Width; 3] {
    let own = ask.mech.role_address();
    let role = role_of(&above.0, &own, budgets, base);
    let limit = |whose: &str| budgets.of_sum(whose).count(Key::Width);
    [
        Width {
            whose: Whose::Repo,
            name: "repo".to_string(),
            limit: limit("*"),
            takes: in_sums,
        },
        Width {
            whose: Whose::Role,
            limit: limit(&role),
            name: role,
            takes: in_sums,
        },
        Width {
            whose: Whose::Skill,
            name: skill_width(&ask.mech, &ask.trigg),
            limit: budgets.of_invocation(ask).count(Key::Width),
            takes: Takes::Place,
        },
    ]
}

impl Width {
    pub fn refused(&self) -> Refused {
        match self.whose {
            Whose::Repo => Refused::RepoFull,
            Whose::Role => Refused::RoleFull,
            Whose::Skill => Refused::SkillFull,
        }
    }

    fn dir(&self, dir: &TreeDir) -> PathBuf {
        dir.places_of(&path_segment(&self.name))
    }

    /// does it count here? each of the crowd that is in this width, but for one that an invocation called
    fn counts(&self, one: &One) -> bool {
        let is_in = match self.whose {
            Whose::Repo => true,
            Whose::Role => one.role == self.name,
            Whose::Skill => Mech::of(&one.told.skill)
                .is_some_and(|mech| self.name == skill_width(&mech, &one.told.trigg)),
        };
        is_in
            && !one
                .told
                .places
                .iter()
                .any(|(name, n)| *name == self.name && n.is_none())
    }

    /// how many are at work here
    pub fn count(&self, crowd: &Crowd) -> u64 {
        crowd.0.iter().filter(|one| self.counts(one)).count() as u64
    }

    /// those with no place among the first `limit`: from before there was a width, or from when it was more
    fn all_outside<'a>(
        &'a self,
        crowd: &'a Crowd,
        limit: u64,
    ) -> impl Iterator<Item = &'a One> + 'a {
        let has_place = move |one: &One| {
            one.told
                .places
                .iter()
                .any(|(name, n)| *name == self.name && n.is_some_and(|n| n <= limit))
        };
        crowd
            .0
            .iter()
            .filter(move |one| self.counts(one) && !has_place(one))
    }

    fn outside(&self, crowd: &Crowd, limit: u64) -> u64 {
        self.all_outside(crowd, limit).count() as u64
    }

    /// the places among the first `limit` that someone has. each is looked at, never tried, so no peer is disturbed
    fn taken(&self, dir: &TreeDir, limit: u64) -> Vec<(u64, File)> {
        let mut all = Vec::new();
        for entry in fs::read_dir(self.dir(dir)).into_iter().flatten().flatten() {
            let Some(n) = entry
                .file_name()
                .to_str()
                .and_then(|name| name.parse::<u64>().ok())
            else {
                continue;
            };
            if n == 0 || n > limit {
                continue;
            }
            let Ok(file) = File::options().read(true).write(true).open(entry.path()) else {
                continue;
            };
            if sys::is_place_taken(&file) {
                all.push((n, file));
            }
        }
        all
    }

    /// how many more may begin; none where no width is set
    pub fn room(&self, dir: &TreeDir, crowd: &Crowd) -> Option<u64> {
        let limit = self.limit?;
        let used = self.outside(crowd, limit) + self.taken(dir, limit).len() as u64;
        Some(limit.saturating_sub(used))
    }

    /// a place here, or none where none is asked for. `kept` is one that it got as it waited
    fn take(
        &self,
        dir: &TreeDir,
        crowd: &Crowd,
        kept: Option<Place>,
    ) -> Result<Option<Place>, FullBy> {
        if self.takes == Takes::None {
            return Ok(Some(Place {
                name: self.name.clone(),
                n: None,
                _lock: None,
            }));
        }
        let Some(limit) = self.limit else {
            return Ok(None);
        };
        let by = || match self.count(crowd) >= limit {
            true => FullBy::Invocations,
            false => FullBy::Instant,
        };
        let place = kept
            .filter(|place| place.n.is_some_and(|n| n <= limit))
            .or_else(|| self.first_free(dir, limit));
        let Some(place) = place else { return Err(by()) };
        if self.outside(crowd, limit) == 0 {
            return Ok(Some(place));
        }
        // one start counts at a time, or two would each count the other, and both let go
        let _one_at_a_time = self.count_lock(dir);
        let used = self.outside(crowd, limit) + self.taken(dir, limit).len() as u64;
        // the look says of our own place that it is taken too, since it goes by a file of its own
        if used > limit {
            return Err(by());
        }
        Ok(Some(place))
    }

    fn first_free(&self, dir: &TreeDir, limit: u64) -> Option<Place> {
        let places = self.dir(dir);
        dir_at(&places).ok()?;
        for n in 1..=limit {
            // a place that can't be made is no place, and neither is any after it
            let file = lock_file_at(&places.join(n.to_string())).ok()?;
            if sys::try_place(&file) {
                return Some(Place {
                    name: self.name.clone(),
                    n: Some(n),
                    _lock: Some(file),
                });
            }
        }
        None
    }

    fn count_lock(&self, dir: &TreeDir) -> Option<File> {
        let locks = dir.locks();
        dir_at(&locks).ok()?;
        let file = lock_file_at(&locks.join(crate::text::fnv64_hex(
            format!("width {}", self.name).as_bytes(),
        )))
        .ok()?;
        sys::wait_lock(&file).then_some(file)
    }

    /// this trigg has an event, and found no room here. whoever leaves a place has it asked again
    pub fn leave_name(&self, dir: &TreeDir, trigg8: &str) {
        let wanted = self.dir(dir).join("wanted");
        let _ = dir_at(&wanted).and_then(|()| lock_file_at(&wanted.join(path_segment(trigg8))));
    }

    fn names(&self, dir: &TreeDir) -> Vec<String> {
        names_at(&self.dir(dir))
    }
}

/// whoever waits at a width, by the dir that width is
fn names_at(places: &Path) -> Vec<String> {
    let mut names = Vec::new();
    for entry in fs::read_dir(places.join("wanted"))
        .into_iter()
        .flatten()
        .flatten()
    {
        names.extend(entry.file_name().into_string());
    }
    names
}

/// a place in each width that asks for one, or the first that has no room: then none is ours
pub fn take_all(
    widths: &[Width; 3],
    dir: &TreeDir,
    crowd: &Crowd,
    kept: Option<(usize, Place)>,
) -> Result<Vec<Place>, Full> {
    let mut places = Vec::new();
    let mut kept = kept;
    for (at, width) in widths.iter().enumerate() {
        let mine = kept
            .take_if(|(whose, _)| *whose == at)
            .and_then(|(_, place)| Some(place));
        match width.take(dir, crowd, mine) {
            Ok(place) => places.extend(place),
            Err(by) => return Err(Full { at, by }),
        }
    }
    Ok(places)
}

/// what came of a wait
pub enum Waited {
    Place(Place),
    /// whoever counted there is fewer by one
    Fewer,
    TimeUp,
    /// a signal came, or the invoker is gone
    Gone,
}

/// a child that sleeps on one lock, on a file it shares with us: a lock that it gets is ours
struct Sleeper {
    pid: i32,
    over: OwnedFd,
    file: File,
    place: Option<u64>,
}

/// sleep on every place there at once, and on each invocation that counts with none. the kernel alone wakes it
pub fn wait_for(
    width: &Width,
    dir: &TreeDir,
    crowd: &Crowd,
    span: Duration,
    signals: &File,
    invoker: Option<&OwnedFd>,
) -> Waited {
    let Some(limit) = width.limit else {
        return Waited::Fewer;
    };
    let mut sleepers = Vec::new();
    for (n, file) in width.taken(dir, limit) {
        sleepers.extend(sleep_on(file, Some(n), |file| sys::wait_place(file)));
        if sleepers.len() == WAITED_ON_MOST {
            break;
        }
    }
    for one in width.all_outside(crowd, limit) {
        if sleepers.len() == WAITED_ON_MOST {
            break;
        }
        sleepers.extend(
            File::open(&one.path)
                .ok()
                .and_then(|file| sleep_on(file, None, |file| sys::wait_lock(file))),
        );
    }
    if sleepers.is_empty() {
        return Waited::Fewer;
    }

    let until = sys::awake_ns().saturating_add(span.as_nanos() as u64);
    let mut on = vec![
        (signals.as_raw_fd(), sys::READABLE),
        (invoker.map_or(-1, |fd| fd.as_raw_fd()), sys::READABLE),
    ];
    for sleeper in &sleepers {
        on.push((sleeper.over.as_raw_fd(), sys::READABLE));
    }
    let waited = loop {
        let left = Duration::from_nanos(until.saturating_sub(sys::awake_ns()));
        let due = sys::wait_any(&on, Some(left));
        if due[1] || (due[0] && sys::heard_an_end(signals)) {
            break Waited::Gone;
        }
        if let Some(at) = due[2..].iter().position(|due| *due) {
            let woken = sleepers.swap_remove(at);
            break match (sys::exit_of(woken.pid), woken.place) {
                (sys::Exit::Code(0), Some(n)) => Waited::Place(Place {
                    name: width.name.clone(),
                    n: Some(n),
                    _lock: Some(woken.file),
                }),
                _ => Waited::Fewer,
            };
        }
        if left.is_zero() {
            break Waited::TimeUp;
        }
    };
    // a lock that one of these got at the same instant goes with its file
    for sleeper in &sleepers {
        sys::signal_to(sleeper.pid, libc::SIGKILL);
    }
    for sleeper in sleepers {
        sys::exit_of(sleeper.pid);
    }
    waited
}

fn sleep_on(file: File, place: Option<u64>, wait: fn(&File) -> bool) -> Option<Sleeper> {
    let gate = sys::own_pid();
    let pid = sys::fork_keeping(&[file.as_raw_fd()], || {
        match sys::end_with_parent(gate) && wait(&file) {
            true => 0,
            false => 1,
        }
    })
    .ok()?;
    let over = sys::pidfd_of(pid).ok()?;
    Some(Sleeper {
        pid,
        over,
        file,
        place,
    })
}

/// `mech.gate room`: what is free at each of the three, by the count that a start goes by. it reads alone
pub fn room(args: &[std::ffi::OsString]) -> i32 {
    let base =
        crate::cgroup::path_of(sys::own_pid()).and_then(|here| crate::cgroup::base_of(&here));
    let asked = crate::args::of_room(args).and_then(|ask| Some((TreeDir::of(&ask.tree)?, ask)));
    let (Some(base), Some((dir, ask))) = (base, asked) else {
        return crate::words::CODE_UNABLE;
    };
    let budgets = Budgets::of_tree(&dir.tree).unwrap_or_else(|| Budgets::of_text(""));
    let crowd = Crowd::of(&dir, &budgets, &base);
    // whoever a wake starts is called by no invocation, so it is in its own role's sum
    for width in widths_of(&ask, &budgets, &base, &Node(base.clone()), Takes::Place) {
        let free = width
            .room(&dir, &crowd)
            .map_or_else(|| "-".to_string(), |free| free.to_string());
        print!("{}", crate::life::line_of(&[&width.name, &free]));
    }
    0
}

/// an invocation is over, or let go of its places: at which widths should someone be woken? with no name there, no more is read
pub fn wanted_now(
    widths: &[Width],
    dir: &TreeDir,
    crowd: impl Fn() -> Crowd,
    over: &str,
) -> Vec<String> {
    let mut awake = Vec::new();
    for width in widths {
        let names = width.names(dir);
        let is_of_this = |name: &String| name.split_once('.').is_some_and(|(_, slug)| slug == over);
        let waits_for_room = |name: &String| !name.contains('.');
        let has_room = || width.room(dir, &crowd()).is_none_or(|room| room > 0);
        if names.iter().any(is_of_this) || (names.iter().any(waits_for_room) && has_room()) {
            awake.push(width.name.clone());
        }
    }
    awake
}
