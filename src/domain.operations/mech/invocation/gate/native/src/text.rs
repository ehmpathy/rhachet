//! .what = each text that typescript and the gate both write or read: a hash, a segment of a path, a field, an address
//! .why  = two languages that differ by one letter would look for a marker in two places. one case list judges both sides
#![forbid(unsafe_code)]

/// fnv-1a, 64 bits
pub fn fnv64(text: &[u8]) -> u64 {
    let mut hash = 0xcbf2_9ce4_8422_2325_u64;
    for &byte in text {
        hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
    }
    hash
}

/// the same, as 16 lowercase hex: `asFnv64Hex`
pub fn fnv64_hex(text: &[u8]) -> String {
    format!("{:016x}", fnv64(text))
}

const SEGMENT_BYTES_MOST: usize = crate::limits::PATH_SEGMENT_SIZE.count as usize;

/// a uri → one segment of a path: `asPathSegmentOfUri`
pub fn path_segment(uri: &str) -> String {
    let mut encoded = String::with_capacity(uri.len());
    for byte in uri.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'.' | b'_' | b'-' => {
                encoded.push(char::from(byte))
            }
            _ => encoded.push_str(&format!("%{byte:02X}")),
        }
    }
    if matches!(encoded.as_str(), "." | ".." | "all") {
        return format!("%{:02X}{}", encoded.as_bytes()[0], &encoded[1..]);
    }
    if encoded.len() <= SEGMENT_BYTES_MOST {
        return encoded;
    }
    let tail = format!("~{}", fnv64_hex(uri.as_bytes()));
    format!("{}{tail}", &encoded[..SEGMENT_BYTES_MOST - tail.len()])
}

/// a field of the flat file → as it was before `asTsvLine`
pub fn tsv_field(field: &str) -> String {
    let mut text = String::with_capacity(field.len());
    let mut letters = field.chars();
    while let Some(letter) = letters.next() {
        if letter != '\\' {
            text.push(letter);
            continue;
        }
        match letters.next() {
            Some('t') => text.push('\t'),
            Some('r') => text.push('\r'),
            Some('n') => text.push('\n'),
            Some(other) => text.push(other),
            None => text.push('\\'),
        }
    }
    text
}

/// a field of an invocation's file: a tab, a line break, and a `%` are percent-encoded, and all else is as it was
pub fn life_field(text: &str) -> String {
    text.replace('%', "%25")
        .replace('\t', "%09")
        .replace('\n', "%0A")
        .replace('\r', "%0D")
}

/// the way back
pub fn life_text(field: &str) -> String {
    let bytes = field.as_bytes();
    let mut text = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while at < bytes.len() {
        let hex = if bytes[at] == b'%' {
            field.get(at + 1..at + 3)
        } else {
            None
        };
        match hex.and_then(|hex| u8::from_str_radix(hex, 16).ok()) {
            Some(byte) => {
                text.push(byte);
                at += 3;
            }
            None => {
                text.push(bytes[at]);
                at += 1;
            }
        }
    }
    String::from_utf8_lossy(&text).into_owned()
}

/// what an address of a skill, or of a hook's plain command, names
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Mech {
    pub address: String,
    pub repo: String,
    pub role: String,
    /// its own part, as each path of ours has it: `skill=wax.board`, or `shell=hooks%2Ftide.sh`
    pub own: String,
}

impl Mech {
    pub fn of(address: &str) -> Option<Mech> {
        let (scheme, path) = address.split_once("://")?;
        let mut parts = path.splitn(3, '/');
        let repo = parts.next()?.strip_prefix("repo=")?;
        let role = parts.next()?.strip_prefix("role=")?;
        let (key, name) = parts.next()?.split_once('=')?;
        if repo.is_empty() || role.is_empty() || name.is_empty() {
            return None;
        }
        let own = match (scheme, key) {
            ("skill", "skill") if !name.contains('/') => format!("skill={name}"),
            ("shell", "file") if !name.starts_with('/') => format!("shell={}", path_segment(name)),
            ("shell", "call") if is_hash8(name) => format!("shell={name}"),
            _ => return None,
        };
        Some(Mech {
            address: address.to_string(),
            repo: repo.to_string(),
            role: role.to_string(),
            own,
        })
    }

    /// its role, as each line of the flat file says one
    pub fn role_address(&self) -> String {
        role_address(&self.repo, &self.role)
    }
}

/// is a text one that typescript's `asHash8` could have made
fn is_hash8(text: &str) -> bool {
    text.len() == 8
        && text
            .bytes()
            .all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f'))
}

pub fn role_address(repo: &str, role: &str) -> String {
    format!("repo={repo}/role={role}")
}

/// which of the four kinds of trigg an address is
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TriggKind {
    Call,
    Cron,
    Sock,
    Hook,
}

impl TriggKind {
    pub fn of(trigg: &str) -> Option<TriggKind> {
        match trigg.split_once("://") {
            None if trigg == "call" => Some(TriggKind::Call),
            Some(("cron", _)) => Some(TriggKind::Cron),
            Some(("sock", _)) => Some(TriggKind::Sock),
            Some(("hook", _)) => Some(TriggKind::Hook),
            _ => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn segments_as_typescript_has_them() {
        let cases = include_str!("../../../../../../.test/assets/mech/pathSegments.tsv");
        for line in cases.lines().filter(|line| !line.is_empty()) {
            let (uri, segment) = line.split_once('\t').expect("two fields");
            assert_eq!(path_segment(uri), segment, "of {uri}");
        }
    }

    /// `gate.address.integration.test.ts` reads this same list
    #[test]
    fn texts_as_typescript_has_them() {
        let cases = include_str!("../../../../../../.test/assets/mech/textsShared.tsv");
        for line in cases.lines().filter(|line| !line.is_empty()) {
            let fields: Vec<String> = line.split('\t').flat_map(|one| [tsv_field(one)]).collect();
            let [kind, text, out] = &fields[..] else {
                panic!("three fields: {line}");
            };
            let ours = match kind.as_str() {
                "hash8" => Some(fnv64_hex(text.as_bytes())[..8].to_string()),
                "dir" => Mech::of(text).and_then(|mech| {
                    let role = mech.role_address();
                    Some(format!(".agent/.cache/{role}/{}", mech.own))
                }),
                "trigg" => {
                    TriggKind::of(text).and_then(|kind| Some(format!("{kind:?}").to_lowercase()))
                }
                "field" => Some(life_field(text)),
                other => panic!("no such kind: {other}"),
            };
            assert_eq!(ours.as_deref().unwrap_or("-"), out, "of {kind} {text}");
        }
    }

    #[test]
    fn a_long_segment_is_cut_and_still_its_own() {
        let (one, two) = ("a".repeat(300), format!("{}b", "a".repeat(299)));
        assert_eq!(path_segment(&one).len(), 200);
        assert_ne!(path_segment(&one), path_segment(&two));
    }

    #[test]
    fn fields_there_and_back() {
        for text in ["plain", "a\tb\nc\rd", "100%", "%09", "été 🐢", ""] {
            assert_eq!(life_text(&life_field(text)), text);
        }
        assert_eq!(tsv_field("a\\tb\\\\n\\n"), "a\tb\\n\n");
    }

    #[test]
    fn addresses() {
        let skill = Mech::of("skill://repo=.this/role=any/skill=say.hello").expect("a skill");
        assert_eq!(skill.role_address(), "repo=.this/role=any");
        assert_eq!(skill.own, "skill=say.hello");
        let shell = Mech::of("shell://repo=a/role=b/file=hooks/tide.sh").expect("a file");
        assert_eq!(shell.own, "shell=hooks%2Ftide.sh");
        for bad in [
            "",
            "call",
            "skill://repo=a/role=b",
            "skill://repo=a/role=b/skill=c/d",
            "cron://PT1H",
            "skill://repo=/role=b/skill=c",
        ] {
            assert_eq!(Mech::of(bad), None, "of {bad}");
        }
    }
}
