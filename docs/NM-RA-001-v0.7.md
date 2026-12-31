# NM-RA-001 v0.7 — approved architecture decision, NM-OPT-001
Status: user-approved design; implementation and acceptance tracked separately.
Parent baseline: NM-CORE-003 915e88bdc037da648dc741172b91bad74741b611. Preserve EP-BASELINE-001 v3, SSTI–TPE scientific modules, Netlify paths, RC1/RC2, existing data and migrations.
## Decisions
1. Modular monolith, shared BFF and Keycloak/OIDC, one normalized authority registry, common transactional action contract. Independent scientific modules and territorial/functional applications use explicit interfaces. No microservices without measured necessity.
2. Identity != actor != representation != grant != session context. Context selection is not authorization. Revalidate exact resource/action/mission/territory and local record policy inside transaction. Deny by default.
3. PostgreSQL logical schemas; PostGIS is target, not installed by this decision. Append-only evidence against runtime role, not absolute immutability. Outbox only when asynchronous integration is justified.
4. Keep the existing conservative shared lock until correctness is measured; later compare ordered identity/representation/grant/resource locking, including cross-territory revocation. No optimization that weakens authorization.
5. T0 syntax/contracts target <30s; T1 focused units <2m; T2 integration <5m; T3 complete security/regression <15m. Targets not measurements. T3 mandatory for acceptance/release. Record elapsed time, p95, throughput, conflicts by cause, unauthorized actions and data loss.
6. VSM responsibilities: S1 operations, S2 contracts/coordination, S3 resources/quality, S3* independent audit, S4 foresight/TPE, S5 identity/policy. Not separate services.
## Sequence and gates
NM-OPT-001 architecture decision; NM-CORE-003-FIX-01 reproduce callback failure, real HTTP callback, 50 independent PKCE identities, classify race, both lock orders, evidence/receipt mutation denial, temporal authority. NM-OPT-002 actual BFF session-bound context and browser-to-transaction tests; NM-OPT-003 measured lock optimization; NM-OPT-004 CI tier optimization; NM-CORE-004 shared transformation case; NM-IMP-002 limited Abbasabad pilot only after security/data/operational gates.
## Preservation and stop
Keep prior accepted branches immutable. Changes additive in isolated CI only. No production migration, deployment, paid resources or real identities. Stop if no measurable improvement in correctness, security, efficiency, viability or agency. Record evidence vs design, failures and limitations. Actual production database inventory and recovery testing remain required.
