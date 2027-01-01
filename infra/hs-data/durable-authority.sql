-- Disposable database only, uses the existing nm_registry schema, not a new registry.
BEGIN;
DO $$ BEGIN IF current_database() <> 'hs_data_test' THEN RAISE EXCEPTION 'Disposable DB required'; END IF; END $$;
CREATE ROLE hs_reg_one LOGIN PASSWORD 'fixture_one_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE hs_reg_two LOGIN PASSWORD 'fixture_two_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT nm_reg_client TO hs_reg_one,hs_reg_two;
INSERT INTO nm_registry.identity VALUES ('hs-i1','https://synthetic.invalid/hs','one',true),('hs-i2','https://synthetic.invalid/hs','two',true);
INSERT INTO nm_registry.actor VALUES ('hs-a1','person','synthetic:actor',true),('hs-a2','person','synthetic:actor',true),('hs-issuer','organization','synthetic:issuer',true);
INSERT INTO nm_registry.territory VALUES ('hs-t1','cities','synthetic:pilot','fixture-v1','city','synthetic:pilot',NULL,true),('hs-t2','cities','synthetic:other','fixture-v1','city','synthetic:other',NULL,true);
INSERT INTO nm_registry.mission VALUES ('hs-health',true);
INSERT INTO nm_registry.representation(id,identity_id,actor_id,valid_from,valid_until,evidence_ref) VALUES
 ('hs-r1','hs-i1','hs-a1',now()-interval '1 hour',now()+interval '1 hour','synthetic:rep'),
 ('hs-r2','hs-i2','hs-a2',now()-interval '1 hour',now()+interval '1 hour','synthetic:rep');
INSERT INTO nm_registry.resource VALUES
 ('hs-res1','hs-t1','hs-health',true,'{"kind":"hs-aggregate","period":"2026","capital":"human","source_id":"fixture-allowed","source_version":"1","access_level":"test"}'),
 ('hs-res2','hs-t2','hs-health',true,'{"kind":"hs-aggregate","period":"2026","capital":"human","source_id":"fixture-allowed","source_version":"1","access_level":"test"}');
INSERT INTO nm_registry.authority_grant(id,representation_id,territory_id,mission_id,resource_id,action,valid_from,valid_until,issuer_actor_id,evidence_ref) VALUES
 ('hs-g1','hs-r1','hs-t1','hs-health','hs-res1','read',now()-interval '1 hour',now()+interval '1 hour','hs-issuer','synthetic:grant'),
 ('hs-g2','hs-r2','hs-t2','hs-health','hs-res2','read',now()-interval '1 hour',now()+interval '1 hour','hs-issuer','synthetic:grant');
INSERT INTO nm_registry.principal VALUES ('hs_reg_one','hs-i1'),('hs_reg_two','hs-i2');
GRANT USAGE ON SCHEMA public TO nm_reg_owner;
GRANT SELECT ON public.nexus_observations,public.nexus_sources TO nm_reg_owner;
SET ROLE nm_reg_owner;
CREATE FUNCTION nm_registry.hs_read_aggregate(p_actor text,p_geo text,p_period text,p_capital text,p_mission text)
RETURNS TABLE(observation_id text,indicator_id text,raw_value real,unit text,source_id text,source_version text,calculation_version text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
 SELECT DISTINCT o.id,o.indicator_id,o.raw_value,o.unit,o.source_id,o.source_version,o.calculation_version
 FROM nm_registry.effective_grants() g
 JOIN nm_registry.representation r ON r.id=g.representation_id
 JOIN nm_registry.territory t ON t.id=g.territory_id
 JOIN nm_registry.resource b ON b.id=g.resource_id AND b.territory_id=g.territory_id AND b.mission_id=g.mission_id
 JOIN public.nexus_observations o ON o.geography_id=t.canonical_key
 JOIN public.nexus_sources s ON s.id=o.source_id AND s.version=o.source_version
 WHERE g.action='read' AND r.actor_id=p_actor AND t.namespace='cities' AND t.kind='city'
 AND t.canonical_key=p_geo AND g.mission_id=p_mission AND b.payload->>'kind'='hs-aggregate'
 AND b.payload->>'period'=p_period AND b.payload->>'capital'=p_capital
 AND o.time_period=p_period AND o.capital_id=p_capital AND o.population_group IS NULL
 AND s.id=b.payload->>'source_id' AND s.version=b.payload->>'source_version' AND s.access_level=b.payload->>'access_level'
 AND o.validation_status='VALID' AND o.missingness='SIMULATED'
 AND o.raw_value IS NOT NULL AND o.raw_value NOT IN ('NaN'::real,'Infinity'::real,'-Infinity'::real)
 ORDER BY o.id LIMIT 101
$fn$;
REVOKE ALL ON FUNCTION nm_registry.hs_read_aggregate(text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nm_registry.hs_read_aggregate(text,text,text,text,text) TO nm_reg_client;
RESET ROLE;
COMMIT;
