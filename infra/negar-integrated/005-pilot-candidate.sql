-- Pilot namespace candidate; apply ONLY in disposable CI pending release gates.
BEGIN;
CREATE ROLE nm_pilot_owner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
CREATE ROLE nm_pilot_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
GRANT USAGE ON SCHEMA nm_registry TO nm_pilot_app;
GRANT SELECT ON nm_registry.identity,nm_registry.actor,nm_registry.representation,nm_registry.authority_grant,nm_registry.territory,nm_registry.mission,nm_registry.resource TO nm_pilot_app;
DO $pilot_registry$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['identity','actor','representation','authority_grant','territory','mission','resource'] LOOP
 EXECUTE format('CREATE POLICY pilot_service_read ON nm_registry.%I FOR SELECT TO nm_pilot_app USING (id LIKE ''pilot:mas:%%'')',t);
 END LOOP;
END $pilot_registry$;
CREATE SCHEMA nm_co_pilot AUTHORIZATION nm_pilot_owner;
REVOKE ALL ON SCHEMA nm_co_pilot FROM PUBLIC;
CREATE TABLE nm_co_pilot.workspace (
 id text PRIMARY KEY REFERENCES nm_registry.resource(id),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 CHECK(id LIKE 'pilot:mas:%')
);
CREATE TABLE nm_co_pilot.proposal (
 workspace_id text NOT NULL REFERENCES nm_co_pilot.workspace(id),
 id uuid NOT NULL, revision integer NOT NULL CHECK(revision>0),
 kind text NOT NULL CHECK(kind IN ('actor','role','relation','capability','organization','function','fabric')),
 operation text NOT NULL CHECK(operation IN ('propose','critique','evolve','combine')),
 actor_id text NOT NULL REFERENCES nm_registry.actor(id),
 principal text NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 command_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,revision)
);
CREATE TABLE nm_co_pilot.lineage (
 workspace_id text NOT NULL, child uuid NOT NULL, parent uuid NOT NULL,
 PRIMARY KEY(workspace_id,child,parent),
 FOREIGN KEY(workspace_id,child) REFERENCES nm_co_pilot.proposal(workspace_id,id),
 FOREIGN KEY(workspace_id,parent) REFERENCES nm_co_pilot.proposal(workspace_id,id),
 CHECK(child<>parent)
);
CREATE TABLE nm_co_pilot.evidence (
 workspace_id text NOT NULL, proposal_id uuid NOT NULL, event jsonb NOT NULL,
 PRIMARY KEY(workspace_id,proposal_id),
 FOREIGN KEY(workspace_id,proposal_id) REFERENCES nm_co_pilot.proposal(workspace_id,id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['workspace','proposal','lineage','evidence'] LOOP
 EXECUTE format('ALTER TABLE nm_co_pilot.%I OWNER TO nm_pilot_owner',t);
 EXECUTE format('ALTER TABLE nm_co_pilot.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE nm_co_pilot.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY owner_access ON nm_co_pilot.%I TO nm_pilot_owner USING (true) WITH CHECK (true)',t);
 END LOOP;
END $$;
GRANT USAGE ON SCHEMA nm_co_pilot TO nm_pilot_app;
GRANT SELECT ON ALL TABLES IN SCHEMA nm_co_pilot TO nm_pilot_app;
GRANT UPDATE(revision) ON nm_co_pilot.workspace TO nm_pilot_app;
GRANT INSERT ON nm_co_pilot.proposal,nm_co_pilot.lineage,nm_co_pilot.evidence TO nm_pilot_app;
CREATE POLICY app_read ON nm_co_pilot.workspace FOR SELECT TO nm_pilot_app USING(id LIKE 'pilot:mas:%');
CREATE POLICY app_update ON nm_co_pilot.workspace FOR UPDATE TO nm_pilot_app USING(id LIKE 'pilot:mas:%') WITH CHECK(id LIKE 'pilot:mas:%');
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['proposal','lineage','evidence'] LOOP
 EXECUTE format('CREATE POLICY app_read ON nm_co_pilot.%I FOR SELECT TO nm_pilot_app USING(workspace_id LIKE ''pilot:mas:%%'')',t);
 EXECUTE format('CREATE POLICY app_insert ON nm_co_pilot.%I FOR INSERT TO nm_pilot_app WITH CHECK(workspace_id LIKE ''pilot:mas:%%'')',t);
 END LOOP;
END $$;
COMMIT;
