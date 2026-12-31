# a009 — a socket file's mode gates who may connect

## .claim

on linux, a connect to a unix socket at a path needs write permission on the socket file; a socket
of mode 0600 accepts only its owner (and root).

## .evidence

`unix(7)`, pathname sockets: a connect needs write permission on the socket file. linux enforces it
on every kernel this behavior targets (`a001`)

## .strength

strong on linux; other unixes may ignore a socket's mode

## .blast radius

a process of another user writes events into a sock (`[i016]`)

## .on break

surfaced: a sock also lives inside a dir of mode 0700, so the dir's mode gates the path even where
the socket's mode is ignored

## .review-by

2027-06-02
