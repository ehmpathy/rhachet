# F50 — the path of the generated `mech.yml`

- **fork**: the role's build renders its `mech.yml` (F48). where does the render land? (a) at the root
  of the role dir, beside `skills/` and `briefs/`, so a link into `.agent/repo=<repo>/role=<role>/`
  shows it at `.agent/repo=<repo>/role=<role>/mech.yml`; (b) inside `skills/`; (c) only in the
  published package, never in the source tree
- **taken**: (a), best-guessed. a consumer reads it where it reads the role's readme and boot.yml; a
  mod's path (`.agent/repo=.mods/role=<role>/mech.yml`) mirrors it. (b) puts a manifest of five kinds
  under one of them. (c) hides it from the role's own author and from review
- **rework**: clean — one path in the build step and in the reader
- **confidence**: 80% — the role build step does not yet render any file beside `skills/`; whether
  the render is committed or built at publish is unchecked
- **where**: F48; the root catalog (`.declaration`); yield q28
- **verdict**: ruled 2026-12-03 — (a)
