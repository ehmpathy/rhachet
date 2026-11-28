# F15 — a mod that proposes a role rides under #858

## .the fork
- (a) carry the patch's proposed-role mods (a mod for a role the package lacks; the package manifest decides
  proposed vs extended; torn mod links heal) under #858, since their files (`computeRoleModPlan`,
  `getOneRoleModTarget*`, `parseRoleModBootYaml`, `syncRoleModdedViews`) sit in #858's file list
- (b) leave them out: #858's prose names only "a mod may carry `inits/**` and `mech.yml`", never a proposed role

## .taken
(a). the wish routes each no-task patch part to the task whose files it touches, and names two of these parts
(torn-view-of-mod-links-heals, mod-proposal-reads-the-package-first) by name. both only make sense beside the
proposed-role path they guard, so the path rides with them. it is a new contract on mods, named in the pr body as
a behavior change.

## .rework
clean: the proposed-role branch is one kind check in the mod plan and its view sync; to cut it later removes
that branch and its suite cases.

## .confidence
60%. no issue body asks for a proposed role in words, and main has no such concept; the `mod.plan` suite #858
names is the likely proof, and it is 37/38 with `case1c` open.

## .where
`1.vision.experience.case=_.md` (the role contract table); yield `## open questions & assumptions`.

## .verdict
open
