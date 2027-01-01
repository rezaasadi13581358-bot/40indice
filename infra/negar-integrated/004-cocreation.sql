-- Disposable CI only; no production migration.
BEGIN;
CREATE SCHEMA nm_co AUTHORIZATION nm_tx_owner;
REVOKE ALL ON SCHEMA nm_co FROM PUBLIC;
CREATE TABLE nm_co.workspace (
 id text PRIMARY KEY REFERENCES nm_registry.resource(id),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 CHECK(id LIKE 'synthetic:003:co:%')
);
CREATE TABLE nm_co.proposal (
 workspace_id text NOT NULL REFERENCES nm_co.workspace(id),
 id uuid NOT NULL, revision integer NOT NULL CHECK(revision>0),
 kind text NOT NULL CHECK(kind IN ('actor','role','relation','capability','organization','function','fabric')),
 operation text NOT NULL CHECK(operation IN ('propose','critique','evolve','combine')),
 actor_id text NOT NULL REFERENCES nm_registry.actor(id),
 principal text NOT NULL, body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),
 command_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,revision)
);
CREATE TABLE nm_co.lineage (
 workspace_id text NOT NULL, child uuid NOT NULL, parent uuid NOT NULL,
 PRIMARY KEY(workspace_id,child,parent),
 FOREIGN KEY(workspace_id,child) REFERENCES nm_co.proposal(workspace_id,id),
 FOREIGN KEY(workspace_id,parent) REFERENCES nm_co.proposal(workspace_id,id),
 CHECK(child<>parent)
);
CREATE TABLE nm_co.evidence (
 workspace_id text NOT NULL, proposal_id uuid NOT NULL, event jsonb NOT NULL,
 PRIMARY KEY(workspace_id,proposal_id),
 FOREIGN KEY(workspace_id,proposal_id) REFERENCES nm_co.proposal(workspace_id,id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['workspace','proposal','lineage','evidence'] LOOP
 EXECUTE format('ALTER TABLE nm_co.%I OWNER TO nm_tx_owner',t);
 EXECUTE format('ALTER TABLE nm_co.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('ALTER TABLE nm_co.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY owner_access ON nm_co.%I TO nm_tx_owner USING (true) WITH CHECK (true)',t);
 END LOOP;
END $$;
GRANT USAGE ON SCHEMA nm_co TO nm_tx_app;
GRANT SELECT ON ALL TABLES IN SCHEMA nm_co TO nm_tx_app;
GRANT UPDATE(revision) ON nm_co.workspace TO nm_tx_app;
GRANT INSERT ON nm_co.proposal,nm_co.lineage,nm_co.evidence TO nm_tx_app;
CREATE POLICY app_read ON nm_co.workspace FOR SELECT TO nm_tx_app USING(id LIKE 'synthetic:003:co:%');
CREATE POLICY app_update ON nm_co.workspace FOR UPDATE TO nm_tx_app USING(id LIKE 'synthetic:003:co:%') WITH CHECK(id LIKE 'synthetic:003:co:%');
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['proposal','lineage','evidence'] LOOP
 EXECUTE format('CREATE POLICY app_read ON nm_co.%I FOR SELECT TO nm_tx_app USING(workspace_id LIKE ''synthetic:003:co:%%'')',t);
 EXECUTE format('CREATE POLICY app_insert ON nm_co.%I FOR INSERT TO nm_tx_app WITH CHECK(workspace_id LIKE ''synthetic:003:co:%%'')',t);
 END LOOP;
END $$;
COMMIT;
