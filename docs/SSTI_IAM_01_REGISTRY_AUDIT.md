# SSTI-IAM-01 registry audit v0.1
Scope: db/schema.ts on feature/kh-we-01; not full repository or deployed DB audit. 13 table declarations.
Crosswalk:
- cities/districts: reuse canonical references; district.city is text, not declared FK; no verified national multi-scale registry.
- kh_we_actor: legacy pilot account, subject unique without issuer; role conflates identity and authority. Preserve ID; never infer issuer.
- kh_we_scope: explicit city scope only; not a delegation grant.
- nexus_runs.missionId / nexus_learning_memory.missionId: mission references without declared master FK.
- nexus_interventions.responsible/partners/authority: descriptive fields, not verified legal representation or permissions.
- nexus_sources/observations: provenance/evidence, not authorization.
- kh_we_revision: submission history, not immutable security audit.
- nexus_learning_memory: learning, not security audit.
Decision: retain all tables and fields; no automatic conversion of narrative authority into access. Reuse geography via namespaced stable IDs after validation. New identity mapping must use issuer+subject. Representation and grants require verified evidence, expiry and revocation. No implicit hierarchical inheritance.
Alternatives: extend pilot actor/scope (lower effort, conflates concepts) vs separate shared registry with compatibility mapping (preferred subject to full audit).
Gate: inspect remaining code and actual database; inventory canonical actor/mission/geography registries; validate mapping cardinalities and orphan references; verify identity CI; then additive migration with synthetic data, RLS, revocation and rollback tests. No production migration or merge.
