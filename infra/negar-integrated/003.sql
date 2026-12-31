-- Disposable only. Separate non-login owner and trusted application role.
BEGIN;
CREATE ROLE nm_tx_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE nm_tx_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
CREATE SCHEMA nm_tx AUTHORIZATION nm_tx_owner;
REVOKE ALL ON SCHEMA nm_tx FROM PUBLIC;
CREATE TABLE nm_tx.binding (
 representation_id text PRIMARY KEY REFERENCES nm_registry.representation(id),
 local_actor_id text NOT NULL,
 local_role text NOT NULL CHECK(local_role IN ('farmer','facilitator','reviewer')),
 territory_id text NOT NULL REFERENCES nm_registry.territory(id)
);
CREATE TABLE nm_tx.state (
 id text PRIMARY KEY REFERENCES nm_registry.resource(id),
 revision integer NOT NULL CHECK(revision>0), snapshot jsonb NOT NULL,
 CHECK(id LIKE 'synthetic:%' AND snapshot->'submission'->>'id'=id AND (snapshot->'submission'->>'revision')::int=revision)
);
CREATE TABLE nm_tx.receipt (
 record_id text REFERENCES nm_tx.state(id), request_id uuid, principal text NOT NULL, command_hash text NOT NULL,
 prior_state jsonb NOT NULL,result jsonb NOT NULL, PRIMARY KEY(record_id,request_id)
);
CREATE TABLE nm_tx.evidence (
 record_id text,request_id uuid,revision integer NOT NULL,event jsonb NOT NULL,
 PRIMARY KEY(record_id,revision),UNIQUE(record_id,request_id),
 FOREIGN KEY(record_id,request_id) REFERENCES nm_tx.receipt(record_id,request_id),
 CHECK(event->>'recordId'=record_id AND (event->>'nextRevision')::int=revision)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['binding','state','receipt','evidence'] LOOP
 EXECUTE format('ALTER TABLE nm_tx.%I OWNER TO nm_tx_owner',t);
 EXECUTE format('ALTER TABLE nm_tx.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE nm_tx.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY owner_access ON nm_tx.%I TO nm_tx_owner USING (true) WITH CHECK (true)',t);
 END LOOP;
END $$;
-- Application is a trusted service, not a browser identity or general SQL client.
-- Restrict it to synthetic data. G08 is the per-user boundary in application code.
GRANT USAGE ON SCHEMA nm_tx,nm_registry TO nm_tx_app;
GRANT SELECT ON nm_registry.identity,nm_registry.actor,nm_registry.representation,nm_registry.authority_grant,nm_registry.territory,nm_registry.mission,nm_registry.resource TO nm_tx_app;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['identity','actor','representation','authority_grant','territory','mission','resource'] LOOP
 EXECUTE format('CREATE POLICY synthetic_service_read ON nm_registry.%I FOR SELECT TO nm_tx_app USING (id LIKE ''synthetic:003:%%'' OR id IN (''synthetic:kh-we:khomein'',''water''))',t);
 END LOOP;
END $$;
GRANT SELECT ON nm_tx.binding,nm_tx.state,nm_tx.receipt,nm_tx.evidence TO nm_tx_app;
GRANT UPDATE(revision,snapshot) ON nm_tx.state TO nm_tx_app;
GRANT INSERT ON nm_tx.receipt,nm_tx.evidence TO nm_tx_app;
CREATE POLICY app_binding ON nm_tx.binding FOR SELECT TO nm_tx_app USING(representation_id LIKE 'synthetic:003:%');
CREATE POLICY app_state_read ON nm_tx.state FOR SELECT TO nm_tx_app USING(id LIKE 'synthetic:003:%');
CREATE POLICY app_state_write ON nm_tx.state FOR UPDATE TO nm_tx_app USING(id LIKE 'synthetic:003:%') WITH CHECK(id LIKE 'synthetic:003:%');
CREATE POLICY app_receipt_read ON nm_tx.receipt FOR SELECT TO nm_tx_app USING(record_id LIKE 'synthetic:003:%');
CREATE POLICY app_receipt_insert ON nm_tx.receipt FOR INSERT TO nm_tx_app WITH CHECK(record_id LIKE 'synthetic:003:%');
CREATE POLICY app_evidence_read ON nm_tx.evidence FOR SELECT TO nm_tx_app USING(record_id LIKE 'synthetic:003:%');
CREATE POLICY app_evidence_insert ON nm_tx.evidence FOR INSERT TO nm_tx_app WITH CHECK(record_id LIKE 'synthetic:003:%');
-- Advisory lock protocol enforced by triggers even for privileged registry writes.
-- Conservative global lock retained, deliberately not a scaling claim.
CREATE FUNCTION nm_tx.lock_registry_write() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN PERFORM pg_advisory_xact_lock(93003); RETURN NULL; END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['identity','actor','representation','authority_grant','territory','mission','resource'] LOOP
 EXECUTE format('CREATE TRIGGER nm003_lock BEFORE INSERT OR UPDATE OR DELETE ON nm_registry.%I FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write()',t);
 END LOOP;
END $$;
CREATE TRIGGER nm003_lock BEFORE INSERT OR UPDATE OR DELETE ON nm_tx.binding FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write();
REVOKE ALL ON FUNCTION nm_tx.lock_registry_write() FROM PUBLIC;
COMMIT;
