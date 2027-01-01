#!/usr/bin/env bash
set -euo pipefail
test "$PGDATABASE" = hs_data_test && test "$PGHOST" = 127.0.0.1
q(){ PGUSER="$1" PGPASSWORD="$2" psql -X -At -v ON_ERROR_STOP=1 -c "$3"; }
a(){ q hs_reg_one fixture_one_only "$1"; }
b(){ q hs_reg_two fixture_two_only "$1"; }
probe(){ printf "SELECT observation_id FROM nm_registry.hs_read_aggregate('%s','%s','%s','%s','%s') ORDER BY observation_id" "$1" "$2" "$3" "$4" "$5"; }
p1="$(probe hs-a1 synthetic:pilot 2026 human hs-health)"
p2="$(probe hs-a2 synthetic:other 2026 human hs-health)"
test "$(a "$p1")" = "$(printf '01-visible\n08-unit\n09-fresh')"
test "$(b "$p2")" = 03-other
test -z "$(a "$p2")"
test -z "$(b "$p1")"
test -z "$(a "$(probe hs-a1 synthetic:other 2026 human hs-health)")"
test -z "$(a "$(probe hs-a1 synthetic:pilot 2025 human hs-health)")"
test -z "$(a "$(probe hs-a1 synthetic:pilot 2026 social hs-health)")"
test -z "$(a "$(probe hs-a1 synthetic:pilot 2026 human other)")"
if a 'SELECT * FROM public.nexus_observations'; then exit 1; fi
if a "UPDATE nm_registry.authority_grant SET revoked_at=now()"; then exit 1; fi
psql -X -v ON_ERROR_STOP=1 -c "UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id='hs-g1'"
test -z "$(a "$p1")"
test "$(b "$p2")" = 03-other
psql -X -v ON_ERROR_STOP=1 -c "UPDATE nm_registry.authority_grant SET revoked_at=NULL WHERE id='hs-g1'; UPDATE nm_registry.identity SET active=false WHERE id='hs-i1'"
test -z "$(a "$p1")"
test "$(b "$p2")" = 03-other
psql -X -v ON_ERROR_STOP=1 -c "UPDATE nm_registry.identity SET active=true WHERE id='hs-i1'; UPDATE nm_registry.resource SET active=false WHERE id='hs-res1'"
test -z "$(a "$p1")"
test "$(b "$p2")" = 03-other
echo 'Durable registry: exact scope, principal isolation, raw access denied, revocation, identity and resource disablement passed'
