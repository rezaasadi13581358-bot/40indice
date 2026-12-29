-- Additive staging only. No public API or production data until P0 acceptance.
CREATE TABLE kh_we_actor (
 id text PRIMARY KEY, identity_subject text UNIQUE NOT NULL,
 role text NOT NULL CHECK (role IN ('farmer','facilitator','reviewer','admin')),
 active boolean NOT NULL DEFAULT false
);
CREATE TABLE kh_we_submission (
 id uuid PRIMARY KEY, owner_id text NOT NULL REFERENCES kh_we_actor(id),
 geography_id text NOT NULL REFERENCES cities(id),
 form_kind text NOT NULL CHECK (form_kind IN ('farm','water','action','institution')),
 period text NOT NULL CHECK (length(period) BETWEEN 1 AND 40),
 request_id uuid NOT NULL, payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object' AND octet_length(payload::text)<=65536),
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','verified','rejected')),
 revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,request_id)
);
CREATE INDEX kh_we_submission_geo ON kh_we_submission(geography_id,form_kind,period);
CREATE TABLE kh_we_scope (
 actor_id text NOT NULL REFERENCES kh_we_actor(id),
 geography_id text NOT NULL REFERENCES cities(id),
 PRIMARY KEY(actor_id,geography_id)
);
CREATE TABLE kh_we_revision (
 submission_id uuid NOT NULL REFERENCES kh_we_submission(id),
 revision integer NOT NULL CHECK (revision>0),
 actor_id text NOT NULL REFERENCES kh_we_actor(id),
 snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(submission_id,revision)
);
-- Deny by default for non-owner roles. No policies until trusted identity integration.
ALTER TABLE kh_we_actor ENABLE ROW LEVEL SECURITY;
ALTER TABLE kh_we_actor FORCE ROW LEVEL SECURITY;
ALTER TABLE kh_we_submission ENABLE ROW LEVEL SECURITY;
ALTER TABLE kh_we_submission FORCE ROW LEVEL SECURITY;
ALTER TABLE kh_we_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE kh_we_scope FORCE ROW LEVEL SECURITY;
ALTER TABLE kh_we_revision ENABLE ROW LEVEL SECURITY;
ALTER TABLE kh_we_revision FORCE ROW LEVEL SECURITY;
REVOKE ALL ON kh_we_actor,kh_we_submission,kh_we_scope,kh_we_revision FROM PUBLIC;
