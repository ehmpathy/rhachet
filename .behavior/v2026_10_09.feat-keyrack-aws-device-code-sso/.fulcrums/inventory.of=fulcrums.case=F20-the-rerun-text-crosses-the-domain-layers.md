# F20 — the re-run text travels from the contract into the vault

**the fork:** (a) the vault reports a typed cause and the contract renders the command afterward ·
(b) the contract builds the command once and passes it down; the vault prints it inside the login
tree at the moment it detaches, and a typed code (`KEYRACK_UNLOCK_AWAITS_APPROVAL`) decides which keys
carry it.

**taken:** (b).

**why:**
- the `next: once approved, run … again` line sits INSIDE the login tree, under the code the human
  just read. that tree prints mid-run, before control returns to the contract. under (a) the line
  would print after the summary, apart from the code it refers to
- the classification that the stamp rides on is typed: only a key whose unlock threw the
  awaits-approval code receives the re-run. a locked `os.secure` key gets no re-run
- the string is opaque to every domain layer it crosses: none parses it, each passes it through

**rework:** clean — a render hook in the context could replace the string later without a contract change.

**confidence 70%:** a reviewer may hold that presentation text in a domain signature is a leak however it is used.

**where:** `invokeKeyrack.ts` (three builders) · `getKeyrackKeyGrants.ts` (`addressesAwaitApproval`) ·
`vaultAdapterAwsConfig.ts` (`awaitSsoLoginApproval`).
