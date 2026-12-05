# F8 — structured render over raw passthrough

**the fork:** (a) scrape the cli's prose into a 🔗 + 🔑 tree branch, with a settle window for the
autofill chunk split and a raw fallback for unknown phrases · (b) no scrape at all: stream the
cli's own lines, indented under the tree, live.

**taken:** (a). a robot relays one clean 🔗 line far more reliably than it picks a url out of eight
lines of vendor prose; the autofill url (code pre-filled) is the one a phone needs, and (a) puts it
first; the scraper and its 🔗/🔑 glyphs already exist in `initiateAwsSsoAuth` and were proven live
per #500.

**rework:** clean — the render is one function inside the shared op; (b) deletes code.

**confidence 75%, and why not higher:** (b) is strictly simpler and immune to a cli reword, and it
already satisfies the wish (the url + code print). (a)'s settle window and raw fallback are real
machinery that exists only to make the parse safe. if a reviewer weights that cost above relay
legibility, (b) wins.

**where:** the shared op's render.
