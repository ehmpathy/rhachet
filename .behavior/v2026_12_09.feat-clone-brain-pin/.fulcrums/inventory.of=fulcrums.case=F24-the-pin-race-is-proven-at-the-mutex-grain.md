# F24 — the pin race is proven at the mutex grain

- fork: race a real `set --pin` against a real `say /model` at acceptance, or prove the serialization where it lives
- taken: at the mutex grain. every pin move and every gated say runs under one lock, `withCloneBrainPinLock` → `withRepoMutex`. the lock's cross-process exclusion is proven with real child processes at `withRepoMutex` [case6] (two processes keep all 100 bumps of one counter), and the pin's own use of it at [t6]. a race of two cold binary spawns is load-dependent: whether they overlap varies run to run, so a green run would not show the window is closed
- rework: clean; an acceptance race could be added beside the mutex proof
- confidence: 80%; a deterministic acceptance race would need a hook inside the lock to stall one side, which the shipped binary does not expose
- where: 5.1 execution, peer round i007, enroll-impl-behavior-intent nitpick.5
- verdict: open
