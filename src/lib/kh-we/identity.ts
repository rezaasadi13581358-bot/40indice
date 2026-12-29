import type { Actor } from './access'

// Implementations must verify the session with the configured identity provider,
// and load role, active state and scopes from trusted server-side storage.
export interface IdentityDependencies {
  verifySession: () => Promise<{ issuer: string; subject: string } | null>
  loadActor: (issuer: string, subject: string) => Promise<Actor | null>
}
export async function requireActor(deps: IdentityDependencies): Promise<Actor> {
  const identity = await deps.verifySession()
  if (!identity?.issuer || !identity.subject) throw new Error('Unauthorized')
  const actor = await deps.loadActor(identity.issuer, identity.subject)
  if (!actor?.active) throw new Error('Unauthorized')
  return actor
}
// No provider configured here; do not expose this as a server function.
