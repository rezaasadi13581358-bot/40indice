// G08-B: internal, synthetic-only transition planner. No endpoints, writes or real actions.
// G08-C must atomically re-authorize, check revision, persist the next state and append audit evidence.
import { authorizeG08, type G08Dependencies } from '../actor-registry/g08-contract.server'
import { authorizeSandbox, identityKey, verifyAccessToken } from '../actor-registry/identity.server'
import type { Actor } from './access'
import type { Submission } from './transaction'

export const G08_SYNTHETIC_TERRITORY = 'synthetic:kh-we:khomein'
type Identity = ReturnType<typeof verifyAccessToken>
type Participant = { identityKey: string; registryActorId: string; localActorId: string }
type Resolution = Participant & { actor: Actor }
export type CycleDependencies = G08Dependencies & {
  // Trusted server lookup, keyed by the verified issuer and subject AND requested registry actor.
  resolveLocal: (identity: Identity, registryActorId: string) => Resolution | null
}
type Metrics = { netIncomeRialsPerSeason: number; netWaterDepletionM3PerSeason: number }
export type SyntheticPlan = {
  synthetic: true
  version: 'kh-we-water-income-v1'
  intervention: 'cooperative-marketing' | 'reduce-storage-loss' | 'input-sharing'
  sourceRef: string
  baseline: Metrics
  projected: Metrics
}
type CommandKind = 'edit' | 'submit' | 'approve' | 'reject' | 'simulate'
type BaseCommand = { actorId: string; recordId: string; requestId: string; expectedRevision: number }
export type CycleCommand = BaseCommand & (
  { kind: 'edit'; plan: SyntheticPlan } | { kind: Exclude<CommandKind, 'edit'> }
)
type Status = Submission['status']
export type Simulation = {
  synthetic: true
  modelVersion: 'difference-v1'
  netIncomeDeltaRialsPerSeason: number
  netWaterDepletionDeltaM3PerSeason: number
  constraintMet: boolean
  decision: 'CANDIDATE' | 'REDESIGN'
}
export type EvidenceIntent = {
  synthetic: true
  kind: CommandKind
  recordId: string
  requestId: string
  from: Status
  to: Status
  previousRevision: number
  nextRevision: number
  actor: Participant
  at: string
  sourceRef: string
}
export type CycleState = {
  // Loaded from trusted storage/fixture, never constructed from a client request.
  submission: Submission & { mission: string }
  origin: Participant
  transitions: EvidenceIntent[]
  simulation?: Simulation
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const interventions = ['cooperative-marketing', 'reduce-storage-loss', 'input-sharing'] as const
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid synthetic plan')
  return value as Record<string, unknown>
}
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw Error('Invalid synthetic metric')
  return value
}
function metrics(value: unknown): Metrics {
  const x = object(value)
  return {
    netIncomeRialsPerSeason: integer(x.netIncomeRialsPerSeason, -1e15, 1e15),
    netWaterDepletionM3PerSeason: integer(x.netWaterDepletionM3PerSeason, 0, 1e12),
  }
}
function normalizePlan(value: unknown): SyntheticPlan {
  const x = object(value)
  const intervention = interventions.find(v => v === x.intervention)
  if (x.synthetic !== true || x.version !== 'kh-we-water-income-v1' || !intervention ||
      typeof x.sourceRef !== 'string' || !/^synthetic:[a-zA-Z0-9._:-]{1,100}$/.test(x.sourceRef)) throw Error('Invalid synthetic plan')
  return { synthetic: true, version: 'kh-we-water-income-v1', intervention,
    sourceRef: x.sourceRef, baseline: metrics(x.baseline), projected: metrics(x.projected) }
}
function project(plan: SyntheticPlan): Simulation {
  const netIncomeDeltaRialsPerSeason = plan.projected.netIncomeRialsPerSeason - plan.baseline.netIncomeRialsPerSeason
  const netWaterDepletionDeltaM3PerSeason = plan.projected.netWaterDepletionM3PerSeason - plan.baseline.netWaterDepletionM3PerSeason
  const constraintMet = netIncomeDeltaRialsPerSeason > 0 && netWaterDepletionDeltaM3PerSeason <= 0
  return { synthetic: true, modelVersion: 'difference-v1', netIncomeDeltaRialsPerSeason,
    netWaterDepletionDeltaM3PerSeason, constraintMet, decision: constraintMet ? 'CANDIDATE' : 'REDESIGN' }
}
function sameParticipant(a: Participant, b: Participant): boolean {
  return a.identityKey === b.identityKey || a.registryActorId === b.registryActorId || a.localActorId === b.localActorId
}
function localPermission(kind: CommandKind): 'edit' | 'review' | 'read' {
  switch (kind) {
    case 'edit': case 'submit': return 'edit'
    case 'approve': case 'reject': return 'review'
    case 'simulate': return 'read'
    default: throw Error('Invalid command')
  }
}
// Pure transition over a trusted snapshot. No storage adapter is called.
// A simulation is arithmetic on declared synthetic inputs, NOT an observed outcome.
export function coordinateG08(token: string, deps: CycleDependencies, state: CycleState, command: CycleCommand):
  { next: CycleState; evidenceIntent: EvidenceIntent; simulation?: Simulation } {
  const record = state.submission
  if (record.geographyId !== G08_SYNTHETIC_TERRITORY || record.mission !== 'water' ||
      !record.id.startsWith('synthetic:') || record.id !== command.recordId) throw Error('Forbidden')
  const action = localPermission(command.kind)
  const request = { actorId: command.actorId, territory: record.geographyId, mission: record.mission, resource: record.id }
  let actor: Participant
  let local: Actor
  try {
    const identity = verifyAccessToken(token, deps.policy)
    const resolved = deps.resolveLocal(identity, command.actorId)
    if (!resolved || resolved.identityKey !== identityKey(identity.issuer, identity.subject) ||
        resolved.registryActorId !== command.actorId || resolved.localActorId !== resolved.actor.id) throw Error('Forbidden')
    local = resolved.actor
    actor = { identityKey: resolved.identityKey, registryActorId: resolved.registryActorId, localActorId: resolved.localActorId }
    // Both the existing G08-A/local policy AND exact operation-specific registry grant are mandatory.
    if (!authorizeG08(token, deps, { ...request, action }, local, record, action, actor) ||
        !authorizeSandbox(token, deps.policy, deps.registry, deps.representations, deps.grants, { ...request, action: command.kind })) throw Error('Forbidden')
  } catch { throw Error('Forbidden') }
  // Request IDs and revision are preconditions; durable CAS and idempotent retry belong to G08-C.
  if (!uuid.test(command.requestId) || !Number.isSafeInteger(record.revision) || record.revision < 1 ||
      record.revision >= Number.MAX_SAFE_INTEGER || command.expectedRevision !== record.revision ||
      record.requestId.toLowerCase() === command.requestId.toLowerCase() ||
      state.transitions.some(e => e.requestId.toLowerCase() === command.requestId.toLowerCase())) throw Error('Conflict')
  let status: Status = record.status
  let simulation: Simulation | undefined
  if (command.kind === 'edit' || command.kind === 'submit') {
    if (record.status !== 'draft') throw Error('Conflict')
    // Facilitation may edit under explicit grant; only the owner can submit.
    if (command.kind === 'submit') {
      if (local.role !== 'farmer' || local.id !== record.ownerId) throw Error('Forbidden')
      status = 'submitted'
    }
  } else if (command.kind === 'approve' || command.kind === 'reject') {
    if (record.status !== 'submitted' || !state.transitions.some(e => e.kind === 'submit')) throw Error('Conflict')
    // Local role alone does not ensure independent review across representations.
    if ([state.origin, ...state.transitions.filter(e => e.kind === 'edit' || e.kind === 'submit').map(e => e.actor)]
      .some(p => sameParticipant(p, actor))) throw Error('Forbidden')
    status = command.kind === 'approve' ? 'verified' : 'rejected'
  } else {
    if (record.status !== 'verified' || state.simulation || !state.transitions.some(e => e.kind === 'approve')) throw Error('Conflict')
    if (local.role !== 'farmer' || local.id !== record.ownerId) throw Error('Forbidden')
  }
  const plan = normalizePlan(command.kind === 'edit' ? command.plan : record.payload.plan)
  if (command.kind === 'simulate') simulation = project(plan)
  const evidenceIntent: EvidenceIntent = { synthetic: true, kind: command.kind, recordId: record.id,
    requestId: command.requestId.toLowerCase(), from: record.status, to: status, previousRevision: record.revision,
    nextRevision: record.revision + 1, actor, at: new Date().toISOString(), sourceRef: plan.sourceRef }
  const next: CycleState = {
    submission: { ...structuredClone(record), status, revision: record.revision + 1, payload: { ...structuredClone(record.payload), plan } },
    origin: structuredClone(state.origin), transitions: [...structuredClone(state.transitions), structuredClone(evidenceIntent)],
    ...(simulation ? { simulation: structuredClone(simulation) } : {}),
  }
  return { next, evidenceIntent, ...(simulation ? { simulation } : {}) }
}
