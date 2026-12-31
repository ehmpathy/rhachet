# S42 — unix as the common sock interface

## .said

explain the two options; [quoted: "is the plug the adapter's stdout, or a unix socket that rhachet bridges everything into?"]; and why wouldn't we just leverage unix (which is already barebones efficient) and make that the common sock interface. and just make it easy for folks to stream into a socket, from whatever their upstream may be?

## .settled

the unix socket is the one interface a sock exposes; rhachet makes it easy to write to it from any
upstream.

## .landed

| where | what |
|---|---|
| `catalog.of=mech.kind=sock.md` | the sock is a unix socket and its run; publish and subscribe |
