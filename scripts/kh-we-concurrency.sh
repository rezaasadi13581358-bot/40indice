#!/usr/bin/env bash
set -euo pipefail
# Only run in disposable CI database.
[[ "${PGDATABASE:-}" == kh_test && "${PGHOST:-}" == localhost ]] || exit 2
psql -X -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE kh_probe_tx(id integer PRIMARY KEY, revision integer NOT NULL, payload text NOT NULL);
CREATE TABLE kh_probe_audit(id integer, revision integer, PRIMARY KEY(id,revision));
SQL
export PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE
seq 1 50 | xargs -P 50 -I '{}' sh -c 'psql -X -v ON_ERROR_STOP=1 -c "INSERT INTO kh_probe_tx VALUES (1,1,\$\$same\$\$) ON CONFLICT DO NOTHING" >/dev/null'
psql -X -v ON_ERROR_STOP=1 <<'SQL'
DO $$ BEGIN
 IF (SELECT count(*) FROM kh_probe_tx) <> 1 THEN RAISE EXCEPTION 'duplicate'; END IF;
END $$;
BEGIN;
UPDATE kh_probe_tx SET revision=2 WHERE id=1 AND revision=1;
INSERT INTO kh_probe_audit VALUES(1,2);
ROLLBACK;
DO $$ BEGIN
 IF (SELECT revision FROM kh_probe_tx WHERE id=1) <> 1 OR EXISTS(SELECT 1 FROM kh_probe_audit) THEN RAISE EXCEPTION 'rollback failed'; END IF;
END $$;
DROP TABLE kh_probe_audit,kh_probe_tx;
SQL
