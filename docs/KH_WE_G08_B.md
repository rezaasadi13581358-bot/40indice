# G08-B — Synthetic action-cycle coordinator (v0.1)
Baseline: cdd2b342ea9092ae70e8b5f3578c242b47d699b4; Keycloak run 12 (52449966450) and KH-WE validation run 29 (52449966368) completed successfully.
Scope: internal module only; synthetic scenario, no runtime endpoint, database migration, production credentials, real records or deployment. This is a pilot-specific adapter, not an accepted shared production service.

## Architecture and traceability
- Reuse `actor-registry/identity.server.ts` (issuer+subject and signed bearer verification), `g08-contract.server.ts` (intersection of registry and KH-WE policies) and `kh-we/access.ts`.
- Retain `kh-we/transaction.ts` for creation of drafts; reuse its Submission type. G08-B does not write or replace its transaction logic.
- Existing status values and payload fields are preserved. An explicit trusted binding from verified identity and requested registry actor to local actor is mandatory.
- The synthetic-only geography and record prefix are fixture namespaces, not claims about canonical village IDs.
- Caller supplies a trusted snapshot (including origin actor and prior events), never a client-provided role or history.
- Recheck policy for each command; no implicit grant from role or prior success. Require exact operation grant AND existing local permission. Independent review excludes owner and all edit/submit participants, including across alternate representations.
- Output is a new revision and evidence **intent**, not persisted evidence or proof of the effect of an action. No token stored. No execution of external actions.
- Alternative considered: extend existing transaction implementation directly with lifecycle writes. Rejected for B because stable representation and transactional evidence have not been accepted. Separate planning from persistence; C must not bypass checks.

| Command | From | To | Required local and registry action | Additional registry grant |
|---|---|---|---|---|
| edit | draft | draft | edit | edit |
| submit | draft | submitted | edit | submit; owner only |
| approve | submitted | verified | review | approve; independent reviewer |
| reject | submitted | rejected | review | reject; independent reviewer |
| simulate | verified | verified | read | simulate; owner only; once |

Each command is scoped to the exact record, mission and territory. A request UUID and expected revision are checked against the trusted snapshot; duplicates/stale requests stop. This is NOT a durable idempotency or compare-and-swap implementation; competing snapshots could both plan transitions.

## Test scenario (all input artificial)
Income: 100,000,000 -> 110,000,000 rial per season; net water depletion: 1,000 -> 950 cubic metres per season. Candidate only if projected net income increases AND projected net depletion does not increase. A +50 m3 scenario must yield REDESIGN, even if income rises. Net water depletion is a supplied synthetic metric, not a measured water-balance result. No causal inference or generalization is claimed. Social/agency, distribution, hydrological accounting, uncertainty and real-world evaluation remain in G08-D and field validation.

## Acceptance and stop conditions
18 new tests (`src/lib/kh-we/g08-cycle.test.ts`): expected total 78 incl. the 60 baseline. Test signed synthetic JWT, explicit grants, binding mismatch, revocation, exact resource/territory, owner submission, self-review, stale/duplicate requests, invalid inputs, terminal rejection, sequencing, and positive/adverse synthetic scenarios. The local preflight used Node 24 native TypeScript/test harness with import suffixes adjusted, 18 passed; full Vitest and TypeScript CI pending at record time.
HOLD if any regression, unauthorized state transition, simulation before review, real scope admitted, or mutation of old data. No production go-ahead even if B passes.
G08-C must implement durable identity/actor mapping (issuer+subject), trusted source and review rationale, transaction-level authorization/revocation, CAS and idempotent retry, atomic event/evidence append and integrity/rollback/50-user tests in isolated DB. Test two distinct concurrent snapshots; only one update can commit. G08-D must connect validated evidence and outcomes to Nexus without treating projections as observations.
