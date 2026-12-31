-- All rows synthetic; no production import.
INSERT INTO public.cities(id,name,province,county,geography) VALUES ('synthetic:city','Fixture city','Fixture province','Fixture county','{}');
INSERT INTO public.districts(id,city,name,geography) VALUES (900001,'Fixture city','Fixture district','{"cityId":"synthetic:city"}');
INSERT INTO public.kh_we_actor(id,identity_subject,role,active) VALUES ('legacy-a','same-sub','farmer',true);
INSERT INTO public.kh_we_scope VALUES ('legacy-a','synthetic:city');
INSERT INTO public.kh_we_submission(id,owner_id,geography_id,form_kind,period,request_id,payload)
 VALUES ('00000000-0000-4000-8000-000000000001','legacy-a','synthetic:city','farm','fixture','00000000-0000-4000-8000-000000000002','{"retained":true}');
INSERT INTO public.kh_we_revision(submission_id,revision,actor_id,snapshot)
 VALUES ('00000000-0000-4000-8000-000000000001',1,'legacy-a','{"retained":true}');
INSERT INTO public.nexus_runs(id,mission_id,geography_id,time_period,started_at,status,calibration)
 VALUES ('synthetic:run','synthetic:mission','synthetic:city','fixture','fixture','completed','fixture');
