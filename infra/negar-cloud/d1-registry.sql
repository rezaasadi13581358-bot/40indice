-- NM-CORE-002 additive candidate. Apply ONLY to a disposable database.
BEGIN;
CREATE ROLE nm_reg_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE nm_reg_client NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT nm_reg_owner TO CURRENT_USER;
GRANT nm_reg_client TO CURRENT_USER;
CREATE SCHEMA nm_registry AUTHORIZATION nm_reg_owner;
REVOKE ALL ON SCHEMA nm_registry FROM PUBLIC;
CREATE TABLE nm_registry.identity (
 id text PRIMARY KEY, issuer text NOT NULL CHECK(length(issuer)>0),
 subject text NOT NULL CHECK(length(subject)>0), active boolean NOT NULL DEFAULT false,
 UNIQUE(issuer,subject)
);
CREATE TABLE nm_registry.actor (
 id text PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('person','collective','organization','institution','software','hybrid')),
 evidence_ref text NOT NULL CHECK(length(evidence_ref)>0), active boolean NOT NULL DEFAULT false
);
CREATE TABLE nm_registry.territory (
 id text PRIMARY KEY, namespace text NOT NULL, canonical_key text NOT NULL, geometry_version text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('city','district','functional','other')),
 city_id text REFERENCES public.cities(id), district_id integer REFERENCES public.districts(id),
 active boolean NOT NULL DEFAULT false, UNIQUE(namespace,canonical_key),
 CHECK((kind='city' AND city_id IS NOT NULL AND district_id IS NULL AND canonical_key=city_id)
 OR (kind='district' AND district_id IS NOT NULL AND city_id IS NULL AND canonical_key=district_id::text)
 OR (kind IN ('functional','other') AND city_id IS NULL AND district_id IS NULL))
);
CREATE TABLE nm_registry.mission (
 id text PRIMARY KEY, active boolean NOT NULL DEFAULT false
);
CREATE TABLE nm_registry.representation (
 id text PRIMARY KEY, identity_id text NOT NULL REFERENCES nm_registry.identity(id),
 actor_id text NOT NULL REFERENCES nm_registry.actor(id),
 valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
 revoked_at timestamptz, evidence_ref text NOT NULL CHECK(length(evidence_ref)>0),
 CHECK(valid_from<valid_until)
);
CREATE TABLE nm_registry.resource (
 id text PRIMARY KEY, territory_id text NOT NULL REFERENCES nm_registry.territory(id),
 mission_id text NOT NULL REFERENCES nm_registry.mission(id),
 active boolean NOT NULL DEFAULT false, UNIQUE(id,territory_id,mission_id),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object')
);
CREATE TABLE nm_registry.authority_grant (
 id text PRIMARY KEY, representation_id text NOT NULL REFERENCES nm_registry.representation(id),
 territory_id text NOT NULL, mission_id text NOT NULL, resource_id text NOT NULL,
 action text NOT NULL CHECK(action IN ('read','edit','review','submit','approve','reject','simulate')),
 valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
 revoked_at timestamptz, issuer_actor_id text NOT NULL REFERENCES nm_registry.actor(id),
 evidence_ref text NOT NULL CHECK(length(evidence_ref)>0),
 FOREIGN KEY(resource_id,territory_id,mission_id) REFERENCES nm_registry.resource(id,territory_id,mission_id),
 CHECK(valid_from<valid_until)
);
CREATE TABLE nm_registry.legacy_actor_link (
 legacy_actor_id text PRIMARY KEY REFERENCES public.kh_we_actor(id),
 representation_id text NOT NULL UNIQUE REFERENCES nm_registry.representation(id),
 evidence_ref text NOT NULL CHECK(length(evidence_ref)>0)
);
-- Test-only principal bridge. Actual login role, never a caller-controlled GUC.
CREATE TABLE nm_registry.principal (
 db_role name PRIMARY KEY, identity_id text NOT NULL UNIQUE REFERENCES nm_registry.identity(id)
);
CREATE INDEX ON nm_registry.representation(identity_id,actor_id);
CREATE INDEX ON nm_registry.authority_grant(representation_id,territory_id,mission_id,resource_id,action);
DO $block$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['identity','actor','territory','mission','representation','resource','authority_grant','legacy_actor_link','principal'] LOOP
  EXECUTE format('ALTER TABLE nm_registry.%I OWNER TO nm_reg_owner',t);
  EXECUTE format('ALTER TABLE nm_registry.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE nm_registry.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY registry_owner ON nm_registry.%I TO nm_reg_owner USING (true) WITH CHECK (true)',t);
 END LOOP;
END $block$;
REVOKE ALL ON ALL TABLES IN SCHEMA nm_registry FROM PUBLIC;
SET ROLE nm_reg_owner;
CREATE FUNCTION nm_registry.effective_grants() RETURNS SETOF nm_registry.authority_grant
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT g.* FROM nm_registry.authority_grant g
 JOIN nm_registry.representation r ON r.id=g.representation_id
 JOIN nm_registry.identity i ON i.id=r.identity_id
 JOIN nm_registry.principal p ON p.identity_id=i.id
 JOIN nm_registry.actor a ON a.id=r.actor_id
 JOIN nm_registry.territory t ON t.id=g.territory_id
 JOIN nm_registry.mission m ON m.id=g.mission_id
 JOIN nm_registry.resource s ON s.id=g.resource_id
 WHERE p.db_role=session_user AND i.active AND a.active AND t.active AND m.active AND s.active
 AND r.revoked_at IS NULL AND g.revoked_at IS NULL
 AND r.valid_from<=statement_timestamp() AND statement_timestamp()<r.valid_until
 AND g.valid_from<=statement_timestamp() AND statement_timestamp()<g.valid_until
$fn$;
CREATE FUNCTION nm_registry.own_identity() RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT i.id FROM nm_registry.identity i JOIN nm_registry.principal p ON p.identity_id=i.id
 WHERE p.db_role=session_user AND i.active
$fn$;
REVOKE ALL ON FUNCTION nm_registry.effective_grants(),nm_registry.own_identity() FROM PUBLIC;
GRANT USAGE ON SCHEMA nm_registry TO nm_reg_client;
GRANT EXECUTE ON FUNCTION nm_registry.effective_grants(),nm_registry.own_identity() TO nm_reg_client;
GRANT SELECT ON nm_registry.identity,nm_registry.actor,nm_registry.territory,nm_registry.mission,
 nm_registry.representation,nm_registry.resource,nm_registry.authority_grant TO nm_reg_client;
CREATE POLICY own_identity ON nm_registry.identity FOR SELECT TO nm_reg_client USING(id=nm_registry.own_identity());
CREATE POLICY effective_representation ON nm_registry.representation FOR SELECT TO nm_reg_client
 USING(identity_id=nm_registry.own_identity() AND id IN(SELECT representation_id FROM nm_registry.effective_grants()));
CREATE POLICY effective_actor ON nm_registry.actor FOR SELECT TO nm_reg_client
 USING(id IN(SELECT actor_id FROM nm_registry.representation));
CREATE POLICY effective_territory ON nm_registry.territory FOR SELECT TO nm_reg_client
 USING(id IN(SELECT territory_id FROM nm_registry.effective_grants()));
CREATE POLICY effective_mission ON nm_registry.mission FOR SELECT TO nm_reg_client
 USING(id IN(SELECT mission_id FROM nm_registry.effective_grants()));
CREATE POLICY effective_grant ON nm_registry.authority_grant FOR SELECT TO nm_reg_client
 USING(id IN(SELECT id FROM nm_registry.effective_grants()));
CREATE POLICY explicit_read ON nm_registry.resource FOR SELECT TO nm_reg_client
 USING(id IN(SELECT resource_id FROM nm_registry.effective_grants() WHERE action='read'));
RESET ROLE;
COMMIT;
