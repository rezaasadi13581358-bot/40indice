CREATE ROLE nm_reg_a LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'pass_a';
CREATE ROLE nm_reg_b LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'pass_b';
CREATE ROLE nm_reg_foreign LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'pass_foreign';
CREATE ROLE nm_reg_outsider LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'pass_outsider';
GRANT nm_reg_client TO nm_reg_a,nm_reg_b,nm_reg_foreign,nm_reg_outsider;
INSERT INTO nm_registry.identity VALUES
 ('i-a','https://synthetic.invalid/issuer-a','same-sub',true),
 ('i-b','https://synthetic.invalid/issuer-a','other-sub',true),
 ('i-foreign','https://synthetic.invalid/issuer-b','same-sub',true),
 ('i-outsider','https://synthetic.invalid/issuer-a','outsider',true);
INSERT INTO nm_registry.actor VALUES ('a-person','person','synthetic:evidence',true),('a-group','collective','synthetic:evidence',true),('b-person','person','synthetic:evidence',true),('issuer','organization','synthetic:evidence',true);
INSERT INTO nm_registry.territory VALUES
 ('t-city','cities','synthetic:city','v1','city','synthetic:city',NULL,true),
 ('t-district','districts','900001','v1','district',NULL,900001,true),
 ('t-functional','synthetic','functional-b','v1','functional',NULL,NULL,true);
INSERT INTO nm_registry.mission VALUES ('water',true),('health',true);
INSERT INTO nm_registry.representation(id,identity_id,actor_id,valid_from,valid_until,evidence_ref) VALUES
 ('r-a','i-a','a-person',now()-interval '1 hour',now()+interval '1 hour','synthetic:rep'),
 ('r-group','i-a','a-group',now()-interval '1 hour',now()+interval '1 hour','synthetic:rep'),
 ('r-b','i-b','b-person',now()-interval '1 hour',now()+interval '1 hour','synthetic:rep'),
 ('r-expired','i-a','a-group',now()-interval '2 hours',now()-interval '1 hour','synthetic:rep');
INSERT INTO nm_registry.resource VALUES
 ('res-city','t-city','water',true,'{"synthetic":true}'),
 ('res-child','t-district','water',true,'{"synthetic":true}'),
 ('res-functional','t-functional','water',true,'{"synthetic":true}'),
 ('res-health','t-city','health',true,'{"synthetic":true}'),
 ('res-edit-only','t-city','water',true,'{"synthetic":true}');
INSERT INTO nm_registry.authority_grant(id,representation_id,territory_id,mission_id,resource_id,action,valid_from,valid_until,issuer_actor_id,evidence_ref) VALUES
 ('g-a','r-a','t-city','water','res-city','read',now()-interval '1 hour',now()+interval '1 hour','issuer','synthetic:grant'),
 ('g-group','r-group','t-functional','water','res-functional','read',now()-interval '1 hour',now()+interval '1 hour','issuer','synthetic:grant'),
 ('g-b','r-b','t-district','water','res-child','read',now()-interval '1 hour',now()+interval '1 hour','issuer','synthetic:grant'),
 ('g-edit','r-a','t-city','water','res-edit-only','edit',now()-interval '1 hour',now()+interval '1 hour','issuer','synthetic:grant'),
 ('g-expired','r-a','t-city','health','res-health','read',now()-interval '2 hours',now()-interval '1 hour','issuer','synthetic:grant'),
 ('g-future','r-a','t-city','health','res-health','read',now()+interval '1 hour',now()+interval '2 hours','issuer','synthetic:grant'),
 ('g-expired-rep','r-expired','t-city','health','res-health','read',now()-interval '1 hour',now()+interval '1 hour','issuer','synthetic:grant');
INSERT INTO nm_registry.principal VALUES ('nm_reg_a','i-a'),('nm_reg_b','i-b'),('nm_reg_foreign','i-foreign'),('nm_reg_outsider','i-outsider');
INSERT INTO nm_registry.legacy_actor_link VALUES ('legacy-a','r-a','synthetic:verified-crosswalk');
