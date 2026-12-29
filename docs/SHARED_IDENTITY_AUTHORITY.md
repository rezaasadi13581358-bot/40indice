# Shared identity and authority registry — draft v0.1
Identity (issuer, subject) is not actor or authority. A person may represent several actors; organizations are never login credentials.
Reuse existing cities/districts and canonical geography registry; do not infer village IDs from names. Functional territories may overlap. No implicit parent-to-child authority.
Actor registry: actor_id, kind(person, collective, organization, institution), source, verification_status.
Representation: identity_id, actor_id, valid_from, valid_until, evidence_ref, status.
Territory reference: canonical_id, registry_namespace, geometry_version; no duplicate geography master.
Authority grant: grant_id, representation_id, territory_ref, mission_id, action, resource_kind, valid_from, valid_until, revoked_at, issuer_actor_id, evidence_ref.
Deny unless verified identity, active representation, active explicit grant, matching action/resource/mission/territory, and record-level policy all hold. No automatic administrator bypass. Revocation and audit required. No personal data in GitHub.
Migration gate: inspect canonical registries, map existing kh_we_actor/scope without loss, confirm delegation rules, test RLS and revocation. This is a contract, not deployed schema.
