-- Test-only persistence; not a new production knowledge registry.
DO $$ BEGIN IF current_database() <> 'hs_data_test' THEN RAISE EXCEPTION 'Disposable DB required'; END IF; END $$;
CREATE SCHEMA hs_fixture;
CREATE TABLE hs_fixture.metadata_snapshot (revision text PRIMARY KEY, definitions jsonb NOT NULL, active boolean NOT NULL);
CREATE UNIQUE INDEX one_active_snapshot ON hs_fixture.metadata_snapshot(active) WHERE active;
INSERT INTO hs_fixture.metadata_snapshot VALUES ('m1','[{"code":"TEST-1","capital":"human","nameFa":"سنجه مصنوعی اولیه","definition":"صرفاً آزمون","unit":"percent","version":"1","calibration":"PROVISIONAL","frequency":"annual"}]',true);
UPDATE nexus_observations SET raw_value=81 WHERE id='03-other';
GRANT USAGE ON SCHEMA hs_fixture TO hs_reader;
GRANT SELECT ON hs_fixture.metadata_snapshot TO hs_reader;

-- Durable transaction-coupled invalidation log, CI only. Serialize event IDs to avoid
-- commit-order gaps; deliberately not a scalable production outbox.
CREATE TABLE hs_fixture.change_outbox (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kind text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION hs_fixture.record_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(810005);
 INSERT INTO hs_fixture.change_outbox(kind) VALUES (TG_TABLE_NAME);
 RETURN NULL;
END $$;
CREATE TRIGGER metadata_outbox AFTER INSERT OR UPDATE OR DELETE ON hs_fixture.metadata_snapshot FOR EACH STATEMENT EXECUTE FUNCTION hs_fixture.record_change();
CREATE TRIGGER observation_outbox AFTER INSERT OR UPDATE OR DELETE ON nexus_observations FOR EACH STATEMENT EXECUTE FUNCTION hs_fixture.record_change();
GRANT SELECT ON hs_fixture.change_outbox TO hs_reader;
