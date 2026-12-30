# AGENTS — `it-bonus-nido`

- Read `docs/LAW-SPEC.md`, `docs/HANDOFF.md`, and `docs/KNOWLEDGE.md` before any rule or code change.
- Single source of truth: `tools/calculator-kit/descriptor.json` + `tools/oracles/index.json` compiled via `webapp-kit/tools/upgrade-fleet.mjs --apps it-bonus-nido --rebuild-offline --verify --smoke`.
- Maintain strict opt-in storage (`privacy.storage: "optIn"`), clean sharing (`privacy.share: "none"` by default), BigInt euro-cent math, and R266 full retraction.
