// Internal server-side policy only. Never construct Actor from request payload.
// No endpoint may use this until a verified identity provider and DB role are configured.
export type Actor = { id: string; role: 'farmer'|'facilitator'|'reviewer'|'admin'; active: boolean; scopes: readonly string[] }
export type RecordScope = { ownerId: string; geographyId: string; status: 'draft'|'submitted'|'verified'|'rejected' }
export function permits(actor: Actor | null, record: RecordScope, action: 'read'|'edit'|'review'): boolean {
  if (!actor?.active || !actor.scopes.includes(record.geographyId)) return false
  if (action === 'review') return actor.role === 'reviewer' && record.status === 'submitted' && actor.id !== record.ownerId
  if (action === 'edit') return record.status === 'draft' && (actor.role === 'facilitator' || (actor.role === 'farmer' && actor.id === record.ownerId))
  return actor.role === 'facilitator' || actor.role === 'reviewer' || (actor.role === 'farmer' && actor.id === record.ownerId)
}
