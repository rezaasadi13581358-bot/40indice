BEGIN;
CREATE FUNCTION nm_tx.lock_grant_update() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.id=OLD.id AND NEW.representation_id=OLD.representation_id AND NEW.resource_id=OLD.resource_id THEN
  PERFORM pg_advisory_xact_lock_shared(93003);
  PERFORM pg_advisory_xact_lock(93004,hashtext(OLD.representation_id));
  RETURN NEW;
 END IF;
 RAISE EXCEPTION 'Structural grant mutation requires baseline maintenance mode';
END $$;
-- Keep structural mutations serialized by the existing exclusive global barrier.
-- Grant updates use representation-level locks; immutable identity of grant is required.
DROP TRIGGER nm003_lock ON nm_registry.authority_grant;
CREATE TRIGGER nm003_lock BEFORE INSERT OR DELETE OR TRUNCATE ON nm_registry.authority_grant FOR EACH STATEMENT EXECUTE FUNCTION nm_tx.lock_registry_write();
CREATE TRIGGER nm004_grant BEFORE UPDATE ON nm_registry.authority_grant FOR EACH ROW EXECUTE FUNCTION nm_tx.lock_grant_update();
-- Structural representation changes remain under exclusive global barrier.
REVOKE ALL ON FUNCTION nm_tx.lock_grant_update() FROM PUBLIC;
COMMIT;
