# F16 — how a quarantine pushes its owners to fix the mech

- **fork**: (a) name it at boot and stop, as before; (b) also show how long it has been quarantined and
  how many calls it refused, so the cost of no fix rises each turn, plus the repo to fix it in;
  (c) rhachet files an issue in the role's repo when the marker is written
- **taken**: (b), with a ledger record `event: quarantined` that a role may react to. (c) would make
  the framework assume a tracker and its credentials (`rule.forbid.supplier-assumptions-in-the-framework`);
  a role that owns a tracker — the dispatcher's radio — can react to the record and open the issue
- **rework**: clean — each push is one more entry in a render, or a reaction a role adds later
- **confidence**: 65% — whether the wisher wants rhachet itself to open the issue is the open call
- **where**: yield `.how a quarantine pushes the fix`; `case=9`; inventory `.the push to fix`
- **verdict**: open — confirm with the wisher
