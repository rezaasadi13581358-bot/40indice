-- Disposable CI only, not a Netlify migration.
CREATE SCHEMA nm_core;
REVOKE ALL ON SCHEMA nm_core FROM PUBLIC;
CREATE TABLE nm_core.authority (
 id integer PRIMARY KEY CHECK(id=1),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object')
);
CREATE TABLE nm_core.state (
 id text PRIMARY KEY CHECK(id LIKE 'synthetic:%'),
 revision integer NOT NULL CHECK(revision>0),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 CHECK(snapshot->'submission'->>'id'=id),
 CHECK((snapshot->'submission'->>'revision')::integer=revision)
);
CREATE TABLE nm_core.receipt (
 record_id text NOT NULL REFERENCES nm_core.state(id),
 request_id uuid NOT NULL,
 principal text NOT NULL,
 command_hash text NOT NULL,
 prior_state jsonb NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY(record_id,request_id)
);
CREATE TABLE nm_core.evidence (
 record_id text NOT NULL,
 request_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>1),
 event jsonb NOT NULL,
 PRIMARY KEY(record_id,revision),
 UNIQUE(record_id,request_id),
 FOREIGN KEY(record_id,request_id) REFERENCES nm_core.receipt(record_id,request_id),
 CHECK(event->>'recordId'=record_id),
 CHECK((event->>'nextRevision')::integer=revision)
);
REVOKE ALL ON ALL TABLES IN SCHEMA nm_core FROM PUBLIC;
