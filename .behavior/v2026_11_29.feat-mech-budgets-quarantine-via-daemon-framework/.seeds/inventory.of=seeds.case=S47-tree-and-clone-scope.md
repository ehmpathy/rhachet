# S47 — tree and clone scope

## .said

ok, how about we make it socket://@tree/.agent/.socks/$socket; that way it's clear that it's always provisioned by the roles at that location. now i want to zoom in, if the path is a limit and we need to host them at @unix/$socket then we must hash the name. cause roles must be able to specify if they have a grove socket (e.g., invokes a central operation which itself routes to the right clone) or whether it's a per clone socket (e.g., messages must go to it alone...). is it possible to have a grove vs clone socket? or am i imagining things.

## .settled

a sock is tree-scoped or clone-scoped, by its anchor. a grove scope waits for an owner. a long path
is bound through its dir, never hashed.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the scope |
| `.fulcrums/` | F43 (grove), F44 (bind via the dir) |
