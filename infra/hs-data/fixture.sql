-- Disposable CI only: synthetic territory; no real person, organization or production data.
DO $$ BEGIN
 IF current_database() <> 'hs_data_test' THEN RAISE EXCEPTION 'Disposable database required'; END IF;
END $$;
INSERT INTO cities (id,name,province,county) VALUES ('synthetic:pilot','قلمرو مصنوعی','test','test'),('synthetic:other','قلمرو دیگر','test','test');
INSERT INTO nexus_sources (id,name,organization,url,dataset_id,retrieval_date,production_date,time_coverage,geo_coverage,spatial_unit,method,license,access_level,limitations,bias_risk,dependency,fitness,version,independence_group)
SELECT id,id,'synthetic','https://example.invalid','fixture','2027-01-01','2027-01-01','2026','synthetic','test','fixture','test',access_level,'[]','test','[]',1,'1','fixture'
FROM (VALUES ('fixture-allowed','test'),('fixture-private','restricted')) AS t(id,access_level);
INSERT INTO nexus_observations (id,indicator_id,capital_id,observation_type,raw_value,unit,geography_id,population_group,time_period,collection_method,source_id,source_version,source_url,retrieval_date,quality_flags,missingness,uncertainty,evidence_level,transformation_history,calculation_version,validation_status)
SELECT id,'TEST-1','human','objective',value,unit,geo,pop,'2026','fixture',source,version,'https://example.invalid','2027-01-01','[]',missingness,0.1,'initial_hypothesis','[]','1',validation
FROM (VALUES
 ('01-visible',57::real,'percent','synthetic:pilot',NULL::text,'fixture-allowed','1','SIMULATED','VALID'),
 ('02-private',99,'percent','synthetic:pilot',NULL,'fixture-private','1','SIMULATED','VALID'),
 ('03-other',99,'percent','synthetic:other',NULL,'fixture-allowed','1','SIMULATED','VALID'),
 ('04-version',99,'percent','synthetic:pilot',NULL,'fixture-allowed','2','SIMULATED','VALID'),
 ('05-group',99,'percent','synthetic:pilot','restricted-group','fixture-allowed','1','SIMULATED','VALID'),
 ('06-withheld',99,'percent','synthetic:pilot',NULL,'fixture-allowed','1','WITHHELD','VALID'),
 ('07-invalid',99,'percent','synthetic:pilot',NULL,'fixture-allowed','1','SIMULATED','INVALID'),
 ('08-unit',99,'count','synthetic:pilot',NULL,'fixture-allowed','1','SIMULATED','VALID')
) AS t(id,value,unit,geo,pop,source,version,missingness,validation);
CREATE ROLE hs_reader LOGIN PASSWORD 'hs_reader_test_only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE hs_data_test TO hs_reader;
GRANT USAGE ON SCHEMA public TO hs_reader;
GRANT SELECT ON nexus_sources,nexus_observations TO hs_reader;
ALTER ROLE hs_reader IN DATABASE hs_data_test SET default_transaction_read_only = on;
