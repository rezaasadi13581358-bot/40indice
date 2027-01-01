# NM–DEPLOY–001 / RC5 candidate
Linux Docker Engine + Compose v2. Isolated project name nmrc5. No production data.
Create a private env file outside the repository (chmod 600) with APP_DB_PASSWORD, KC_DB_PASSWORD, KC_ADMIN_USER, KC_ADMIN_PASSWORD and KC_HOSTNAME (external HTTPS URL). Use independent strong random passwords.
Run from repository root:
docker compose --env-file /secure/rc5.env -p nmrc5 -f infra/deploy/compose.yaml config --quiet
docker compose --env-file /secure/rc5.env -p nmrc5 -f infra/deploy/compose.yaml up -d --build
curl --fail http://127.0.0.1:8088/healthz
All published ports are loopback. Do not expose Keycloak without trusted HTTPS reverse proxy and correctly overwritten forwarded headers. No realm or test credentials imported. Database is intentionally empty: existing candidate SQL explicitly restricts use to disposable databases and synthetic records. Do not run it against production. No API or authenticated browser integration is supplied by this candidate. No real user data. Preserve named volumes; never use down -v on a retained installation. Before production: approved migrations, non-superuser runtime roles, authenticated API, TLS, backup/restore test, pinned image digests, concurrency and authorization tests.
