// Sandbox-only composition. No endpoint, persistence or production authorization.
import { authorizeSandbox } from './identity.server'
import { permits as permitsRecord, type Actor, type RecordScope } from '../kh-we/access'
type RegistryArgs = Parameters<typeof authorizeSandbox>
export type G08Request = RegistryArgs[5]
export type G08Dependencies = {
  policy: RegistryArgs[1]
  registry: RegistryArgs[2]
  representations: RegistryArgs[3]
  grants: RegistryArgs[4]
}
// Trusted server supplies the record, local actor binding and registry state.
// Explicit actor binding is required; local roles never imply registry grants.
export function authorizeG08(
  token: string, deps: G08Dependencies, request: G08Request,
  localActor: Actor | null, record: RecordScope,
  action: 'read' | 'edit' | 'review',
  binding: { registryActorId: string; localActorId: string } | null,
): boolean {
  if (!binding || !localActor || binding.registryActorId !== request.actorId ||
      binding.localActorId !== localActor.id || request.territory !== record.geographyId ||
      request.resource !== record.ownerId || request.action !== action) return false
  return permitsRecord(localActor, record, action) &&
    authorizeSandbox(token, deps.policy, deps.registry, deps.representations, deps.grants, request)
}
