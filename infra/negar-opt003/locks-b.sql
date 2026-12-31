BEGIN;
-- Replace unsafe row-trigger lock acquisition with conservative statement barrier.
DROP TRIGGER nm004_grant ON nm_registry.authority_grant;
DROP TRIGGER nm003_lock ON nm_registry.authority_grant;
CREATE TRIGGER nm003_lock BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON nm_registry.authority_grant FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['identity','actor','representation','territory','mission','resource'] LOOP
 EXECUTE format('CREATE TRIGGER nm004_truncate BEFORE TRUNCATE ON nm_registry.%I FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write()',t);
 END LOOP;
END $$;
CREATE TRIGGER nm004_truncate BEFORE TRUNCATE ON nm_tx.binding FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write();
COMMIT;
