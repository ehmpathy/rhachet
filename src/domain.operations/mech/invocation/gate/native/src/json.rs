//! .what = values as json has them: a text, a cut one, a moment, a span, an amount
//! .why  = the ledger is lines of json, and the gate writes one per invocation. it reads none, so this is all it needs
#![forbid(unsafe_code)]

/// what a text ends in where some of it was cut off
const CUT: &str = "…";

/// each field's name and its value, which is json already
pub fn object(fields: &[(&str, String)]) -> String {
    let mut text = String::from("{");
    for (at, (name, value)) in fields.iter().enumerate() {
        if at > 0 {
            text.push(',');
        }
        text.push_str(&format!("\"{name}\":{value}"));
    }
    text.push('}');
    text
}

/// null, where there is none
pub fn or_null(value: Option<String>) -> String {
    value.unwrap_or_else(|| "null".to_string())
}

/// a text, whole
pub fn text(value: &str) -> String {
    text_within(value, usize::MAX)
}

/// a text of at most so many bytes, as json has it, its quotes aside. a longer one is cut, never in the midst of a letter or
/// of an escape
pub fn text_within(value: &str, most: usize) -> String {
    format!("\"{}\"", Escaped::of(value).within(most))
}

/// texts, all of them together within that, with what stands between two of them
pub fn texts_within(values: &[String], most: usize) -> String {
    let mut all = Vec::with_capacity(values.len());
    let mut whole = 0;
    for value in values {
        let escaped = Escaped::of(value);
        whole += escaped.size + 3;
        all.push(escaped);
    }
    // where they don't all fit, there has to be room for the note that some were left out
    let for_more = if whole > most + 1 { 3 + CUT.len() } else { 0 };
    let mut parts: Vec<String> = Vec::new();
    let mut used = 0;
    for escaped in all {
        let between = if parts.is_empty() { 2 } else { 3 };
        let room = most.saturating_sub(used + between);
        if escaped.size + for_more > room {
            parts.push(format!("\"{}\"", escaped.cut(room)));
            break;
        }
        used += between + escaped.size;
        parts.push(format!("\"{}\"", escaped.letters.concat()));
    }
    format!("[{}]", parts.join(","))
}

/// a text, a letter each, as json has it
struct Escaped {
    letters: Vec<String>,
    size: usize,
}

impl Escaped {
    fn of(value: &str) -> Escaped {
        let mut letters = Vec::with_capacity(value.len());
        let mut size = 0;
        for letter in value.chars() {
            let escaped = match letter {
                '"' => "\\\"".to_string(),
                '\\' => "\\\\".to_string(),
                '\n' => "\\n".to_string(),
                '\r' => "\\r".to_string(),
                '\t' => "\\t".to_string(),
                _ if (letter as u32) < 0x20 => format!("\\u{:04x}", letter as u32),
                _ => letter.to_string(),
            };
            size += escaped.len();
            letters.push(escaped);
        }
        Escaped { letters, size }
    }

    fn within(&self, most: usize) -> String {
        if self.size <= most {
            return self.letters.concat();
        }
        self.cut(most)
    }

    fn cut(&self, most: usize) -> String {
        let mut kept = String::new();
        for letter in &self.letters {
            if kept.len() + letter.len() + CUT.len() > most {
                break;
            }
            kept.push_str(letter);
        }
        kept + CUT
    }
}

/// ns since 1970 → its day and its time by utc, to the ms, as an iso timestamp in quotes
pub fn moment(ns: u64) -> String {
    let (date, seconds) = (date_of(ns), ns / 1_000_000_000 % 86_400);
    format!(
        "\"{date}T{:02}:{:02}:{:02}.{:03}Z\"",
        seconds / 3600,
        seconds / 60 % 60,
        seconds % 60,
        ns / 1_000_000 % 1000
    )
}

/// the day of it, by utc, as the ledger's files are named
pub fn date_of(ns: u64) -> String {
    // the days since 0000-03-01, so a leap day is the last of its year, by howard hinnant's `civil_from_days`
    let days = ns / 86_400_000_000_000 + 719_468;
    let (era, of_era) = (days / 146_097, days % 146_097);
    let year_of_era = (of_era - of_era / 1460 + of_era / 36_524 - of_era / 146_096) / 365;
    let of_year = of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let from_march = (5 * of_year + 2) / 153;
    let day = of_year - (153 * from_march + 2) / 5 + 1;
    let month = if from_march < 10 {
        from_march + 3
    } else {
        from_march - 9
    };
    let year = year_of_era + era * 400 + u64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02}")
}

/// how fine a span is told
#[derive(Clone, Copy)]
pub enum Grain {
    /// a thousandth of a second
    Ms,
    /// a tenth of that, for what the gate itself used
    Fine,
}

/// µs → `"PT18.31S"`
pub fn span(us: u64, grain: Grain) -> String {
    let (grain_us, digits) = match grain {
        Grain::Ms => (1000, 3),
        Grain::Fine => (100, 4),
    };
    let count = (us + grain_us / 2) / grain_us;
    format!("\"PT{}S\"", decimal(count, digits))
}

/// thousandths of a core → `"CORE 0.25"`
pub fn cores(thousandths: u64) -> String {
    format!("\"CORE {}\"", decimal(thousandths, 3))
}

pub fn bytes(count: u64) -> String {
    format!("\"B {count}\"")
}

pub fn bytes_per_second(count: u64) -> String {
    format!("\"B/s {count}\"")
}

pub fn tasks(count: u64) -> String {
    format!("\"TASK {count}\"")
}

/// a whole count of some part of one, with no zero at its end
fn decimal(count: u64, digits: usize) -> String {
    let per = 10_u64.pow(digits as u32);
    let rest = format!("{:0digits$}", count % per);
    let rest = rest.trim_end_matches('0');
    if rest.is_empty() {
        (count / per).to_string()
    } else {
        format!("{}.{rest}", count / per)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moments() {
        let clock = |parts: [&str; 3]| parts.join(":");
        assert_eq!(
            moment(0),
            format!("\"1970-01-01T{}.000Z\"", clock(["00", "00", "00"]))
        );
        for (days, date) in [
            (11_015, "2000-02-28"),
            (11_016, "2000-02-29"),
            (11_017, "2000-03-01"),
            (19_782, "2024-02-29"),
            (20_818, "2026-12-31"),
            (20_819, "2027-01-01"),
            (47_540, "2100-02-28"),
            (47_541, "2100-03-01"),
        ] {
            assert_eq!(date_of(days * 86_400_000_000_000), date);
        }
        let at = (20_786 * 86_400 + 5 * 3600 + 45 * 60 + 12) * 1_000_000_000;
        assert_eq!(
            moment(at + 310_999_999),
            format!("\"2026-11-29T{}.310Z\"", clock(["05", "45", "12"]))
        );
    }

    #[test]
    fn spans_and_amounts() {
        for (us, text) in [
            (0, "\"PT0S\""),
            (499, "\"PT0S\""),
            (3_000, "\"PT0.003S\""),
            (18_310_000, "\"PT18.31S\""),
            (7_200_000_000, "\"PT7200S\""),
        ] {
            assert_eq!(span(us, Grain::Ms), text);
        }
        assert_eq!(span(2_612, Grain::Fine), "\"PT0.0026S\"");
        assert_eq!(cores(250), "\"CORE 0.25\"");
        assert_eq!(cores(12_000), "\"CORE 12\"");
    }

    #[test]
    fn a_text_is_cut_between_letters() {
        assert_eq!(text("a\"b\\c\n\u{1}é"), "\"a\\\"b\\\\c\\n\\u0001é\"");
        // the note of a cut has three bytes of its own
        assert_eq!(text_within("ééé", 6), "\"ééé\"");
        assert_eq!(text_within("éééé", 6), "\"é…\"");
        assert_eq!(text_within("\n\n\n\n", 6), "\"\\n…\"");
    }

    #[test]
    fn texts_within_one_size() {
        let of = |words: &[&str], most: usize| {
            let mut all = Vec::new();
            for word in words {
                all.push(word.to_string());
            }
            texts_within(&all, most)
        };
        assert_eq!(of(&[], 10), "[]");
        assert_eq!(of(&["ab", "cd"], 9), "[\"ab\",\"cd\"]");
        assert_eq!(of(&["abcdefghijk", "cd"], 12), "[\"abcdefg…\"]");
        assert_eq!(of(&["ab", "abcdefgh"], 13), "[\"ab\",\"abc…\"]");
        assert_eq!(of(&["ab", "abcdefgh"], 15), "[\"ab\",\"abcdefgh\"]");
        for most in 5..60 {
            let list = of(&["node server.js", "sleep 60", "bash x", "été"], most);
            assert!(list.len() <= most + 2, "{list} within {most}");
        }
    }
}
