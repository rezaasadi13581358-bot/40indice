# NM-CORE-001 — inventory and acceptance gates v0.1

Baseline b5df0793fb5c0ddebfd13ac217b7c23ee70e3544. Recursive tree 2f022735a45b2060975fa683c9ac1f3ecfe0d8a5, 353 entries, 298 blobs, 79 SQL migration files. No claim that every file has been semantically audited. See machine-readable matrix.

## Evidence and risk
- 22/22 CI stages successful for NM-GW-004 run 53026363627; 81 unit tests, 16 browser regressions, dynamic context suite. This is sandbox-only.
- db/schema.ts declares 13 tables. Existing staging migration uses FORCE RLS with no policies. Do not remove RLS or infer identity issuer from legacy subject.
- G08-B pure planner expressly requires G08-C durable compare-and-swap, idempotency, and atomic evidence. Existing 50-connection script is a probe, not the actual cycle adapter.
- Inspected saveNexusRun has sequential DB inserts and no explicit G08 check inside handler. This is a potential production blocker; middleware and actual exposure need independent verification. Never test against live data or external paid provider.
- Geography canonical identity and database drift require actual read-only DB inventory; not established by source.
- No evidence of complete NAB/Hamjib integration or full digital twin from this inventory.

## Ordered acceptance gates
A: sandbox identity/context (accepted for synthetic only).
B: G08-C disposable database transaction slice: authority and state locked together; CAS; evidence and request receipt atomic; rollback, replay, 50 concurrent requests, revocation. No real endpoint.
C: read-only actual DB inventory and additive migration dry run with preservation/orphan checks, no live changes.
D: all mutation endpoints fail closed, scoped reads, quota and isolation; connection of shared case and existing modules.
E: multiuser and controlled field pilot with consent, support, backup/restore and security tests.
F: production host, TLS, durable sessions, least privilege, operational monitoring, validated rollback, budget approval and go/no-go. No production authorization inferred from passing B.

Architecture alternative: retain modular monolith and adapters; defer microservices and duplicate data stores. No production changes.
