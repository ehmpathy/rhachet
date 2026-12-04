# playtest: keyrack unlock over a real aws cli, device-code flow

**proves:** the words a real `aws sso login --use-device-code` prints are words keyrack scrapes into
its prompt (vision case 4). no per-PR gate proves this (F14), so run it byhand after an aws cli
upgrade, or before a release that touches the scrape.

**needs:** aws cli v2 ≥ 2.22 on PATH · an aws sso portal you can approve on · a profile for it in
`~/.aws/config` with `sso_session`, and a keyrack key that points at that profile.

## .steps

1. force the headless flow and a cold session:

   ```sh
   aws sso logout
   SSH_CONNECTION='203.0.113.1 50000 198.51.100.1 22' rhx keyrack unlock --env test --key AWS_PROFILE < /dev/null
   ```

2. expect exit 2, and a tree whose `which sso login?` branch shows:
   - `mode: device-code`
   - a `🔗` link on your portal's host, with `?user_code=` when the cli printed an autofill link
   - a `🔑` code of the form `ABCD-EFGH`
   - `next: once approved, run \`rhx keyrack unlock --env test --key AWS_PROFILE\` again`
3. 🔴 a `🟡 could not read the aws cli prompt` line instead means the cli reworded its prompt:
   the scrape (`asAwsSsoLoginPrompt`) is owed an update. that is the regression this playtest exists
   to catch
4. approve the code in the browser, then re-run the printed command. expect exit 0, the key
   unlocked, and no second code

## .record

append one line per run to the route's `refs/` or the pr: date, `aws --version`, pass or the
reworded words.
