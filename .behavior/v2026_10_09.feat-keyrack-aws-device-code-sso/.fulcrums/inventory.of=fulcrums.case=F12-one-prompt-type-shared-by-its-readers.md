# F12 — one named prompt type, shared by the scrape and its readers

**the fork:** declare the scraped prompt's shape inline on `asAwsSsoLoginPrompt` and let each
reader infer it (`ReturnType<…>`) · keep the named `AwsSsoLoginPrompt` type beside the scrape.

**taken:** keep the named type. it is not a single-use input/output shape: three procedures
besides its producer name it in their signatures — `asAwsSsoLoginPromptLines`,
`isAwsSsoLoginPromptSettled`, `isAwsSsoLoginRawDue` — and its two variants (`device-code` ·
`browser`) are a discriminated union each reader narrows on. `rule.forbid.io-as-interfaces`
exempts a shape reused 3+ times; an inferred `ReturnType<typeof asAwsSsoLoginPrompt>` in each
signature would hide the union behind the producer's name.

**rework:** clean — inline the type and swap three signatures.

**confidence 85%:** the rule's own exemption covers it; a reviewer may still prefer inference.

**where:** `src/domain.operations/keyrack/adapters/mechanisms/aws.sso/invokeAwsSsoLogin/asAwsSsoLoginPrompt.ts`.