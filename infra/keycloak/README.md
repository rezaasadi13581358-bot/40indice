# Shared identity sandbox
Development only, loopback HTTP. From this directory set KC_DB_PASSWORD, KC_ADMIN_USER and KC_ADMIN_PASSWORD to strong unique values in the shell or an untracked secret file. Never commit secrets.
Run docker compose up -d; docker compose logs -f keycloak.
Discovery: http://localhost:8080/realms/smart-territory/.well-known/openid-configuration
Admin: http://localhost:8080/admin/
Realm import runs only when realm does not exist. No users or passwords in realm.json.
Production requires supported patched image/digest review, HTTPS public hostname, reverse proxy, secret storage, backups, admin MFA, restricted admin access, monitoring, and verified OIDC callback/session implementation. Roles in realm are illustrative; application authorization must use trusted actor and geography scope lookup. SMS OTP is not built in by this configuration. No real data or deployment until acceptance.
