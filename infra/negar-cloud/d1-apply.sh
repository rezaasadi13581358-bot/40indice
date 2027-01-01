#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
paths=(netlify/database/migrations/20261218170532_create_districts/migration.sql netlify/database/migrations/20261218205107_add_city_catalog/migration.sql netlify/database/migrations/202612210300_nexus_schema.sql netlify/database/migrations/202612210400_nexus_surveys.sql netlify/database/migrations/202612290100_kh_we_staging.sql infra/negar-cloud/d1-registry.sql)
digest=$(sha256sum "${paths[@]}" | sha256sum | cut -d' ' -f1)
{
cat <<'SQL'
BEGIN;
SELECT pg_advisory_xact_lock(904013);
CREATE SCHEMA IF NOT EXISTS nm_migration;
REVOKE ALL ON SCHEMA nm_migration FROM PUBLIC;
CREATE TABLE IF NOT EXISTS nm_migration.ledger(version text PRIMARY KEY, digest text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now());
SELECT EXISTS(SELECT 1 FROM nm_migration.ledger WHERE version='D1.3') AS applied \gset
\if :applied
SELECT 1 / CASE WHEN EXISTS(SELECT 1 FROM nm_migration.ledger WHERE version='D1.3' AND digest=:'digest') THEN 1 ELSE 0 END;
\else
SQL
for path in "${paths[@]}"; do
  sed -E '/^[[:space:]]*(BEGIN|COMMIT);[[:space:]]*$/d' "$path"
  printf '\n'
done
if [[ "${D1_TEST_FAIL:-0}" == 1 ]]; then echo 'SELECT 1/0;'; fi
cat <<'SQL'
INSERT INTO nm_migration.ledger(version,digest) VALUES ('D1.3',:'digest');
\endif
COMMIT;
SQL
} | psql -X -v ON_ERROR_STOP=1 -v digest="$digest"
