-- Test-only persistence; not a new production knowledge registry.
DO $$ BEGIN IF current_database() <> 'hs_data_test' THEN RAISE EXCEPTION 'Disposable DB required'; END IF; END $$;
CREATE SCHEMA hs_fixture;
CREATE TABLE hs_fixture.metadata_snapshot (revision text PRIMARY KEY, definitions jsonb NOT NULL, active boolean NOT NULL);
CREATE UNIQUE INDEX one_active_snapshot ON hs_fixture.metadata_snapshot(active) WHERE active;
INSERT INTO hs_fixture.metadata_snapshot VALUES ('m1','[{"code":"TEST-1","capital":"human","nameFa":"سنجه مصنوعی اولیه","definition":"صرفاً آزمون","unit":"percent","version":"1","calibration":"PROVISIONAL","frequency":"annual"}]',true);
UPDATE nexus_observations SET raw_value=81 WHERE id='03-other';
GRANT USAGE ON SCHEMA hs_fixture TO hs_reader;
GRANT SELECT ON hs_fixture.metadata_snapshot TO hs_reader;
