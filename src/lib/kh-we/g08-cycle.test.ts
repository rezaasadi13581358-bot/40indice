import { generateKeyPairSync, sign } from 'node:crypto'
import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { identityKey } from '../actor-registry/identity.server'
import { actors, SandboxRegistry } from '../actor-registry/sandbox'
import { coordinateG08, G08_SYNTHETIC_TERRITORY, type CycleCommand,
  type CycleDependencies, type CycleState, type SyntheticPlan } from './g08-cycle.server'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = publicKey.export({ format: 'jwk' })
const policy = { issuer: 'https://sandbox.invalid/realm', audience: 'kh-api', clientId: 'kh-local',
  keys: [{ kid: 'test', kty: 'RSA', n: jwk.n!, e: jwk.e! }] }
const now = Math.floor(Date.now() / 1000)
const key = (sub: string) => identityKey(policy.issuer, sub)
function token(sub: string, issuer = policy.issuer) {
  const enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
  const data = enc({ alg: 'RS256', kid: 'test' }) + '.' + enc({
    iss: issuer, aud: policy.audience, azp: policy.clientId, sub, typ: 'Bearer', iat: now - 60, exp: now + 3600,
  })
  return data + '.' + sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')
}
const id = 'synthetic:kh-action-1'
const geo = G08_SYNTHETIC_TERRITORY
const uid = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const plan: SyntheticPlan = { synthetic: true, version: 'kh-we-water-income-v1', intervention: 'cooperative-marketing',
  sourceRef: 'synthetic:scenario-1',
  baseline: { netIncomeRialsPerSeason: 100_000_000, netWaterDepletionM3PerSeason: 1_000 },
  projected: { netIncomeRialsPerSeason: 110_000_000, netWaterDepletionM3PerSeason: 950 } }
function fixture() {
  const registry = new SandboxRegistry(); actors.forEach(a => registry.add(a))
  const members = [
    { sub: 'farmer-login', registryActorId: 'farmer', localActorId: 'local-farmer', role: 'farmer' as const, actions: ['edit', 'submit', 'read', 'simulate'] },
    { sub: 'reviewer-login', registryActorId: 'water', localActorId: 'local-reviewer', role: 'reviewer' as const, actions: ['review', 'approve', 'reject'] },
    { sub: 'facilitator-login', registryActorId: 'facilitator', localActorId: 'local-facilitator', role: 'facilitator' as const, actions: ['edit', 'submit'] },
    // Same login as original owner, different registry and local role: must still fail review.
    { sub: 'farmer-login', registryActorId: 'team', localActorId: 'local-alt-reviewer', role: 'reviewer' as const, actions: ['review', 'approve', 'reject'] },
  ]
  const deps: CycleDependencies = {
    policy, registry,
    representations: members.map((m, i) => ({ id: 'rep-'+i, identity: key(m.sub), actorId: m.registryActorId, from: now-600, until: now+3600 })),
    grants: members.flatMap((m, i) => m.actions.map(action => ({ representationId: 'rep-'+i,
      territory: geo, mission: 'water', resource: id, action, from: now-600, until: now+3600 }))),
    resolveLocal: (identity, actorId) => {
      const m = members.find(x => x.sub === identity.subject && identity.issuer === policy.issuer && x.registryActorId === actorId)
      return m ? { identityKey: key(m.sub), registryActorId: m.registryActorId, localActorId: m.localActorId,
        actor: { id: m.localActorId, role: m.role, active: true, scopes: [geo] } } : null
    },
  }
  const state: CycleState = { submission: { id, ownerId: 'local-farmer', geographyId: geo, mission: 'water',
    status: 'draft', requestId: uid(1), revision: 1, payload: { retained: 'synthetic:prior-data' } },
    origin: { identityKey: key('farmer-login'), registryActorId: 'farmer', localActorId: 'local-farmer' }, transitions: [] }
  return { deps, state }
}
type F = ReturnType<typeof fixture>
function command(state: CycleState, kind: CycleCommand['kind'], actorId = 'farmer'): CycleCommand {
  const base = { actorId, recordId: id, requestId: uid(state.submission.revision + 1), expectedRevision: state.submission.revision }
  return kind === 'edit' ? { ...base, kind, plan } : { ...base, kind }
}
function step(f: F, state: CycleState, kind: CycleCommand['kind'], sub='farmer-login', actorId='farmer') {
  return coordinateG08(token(sub), f.deps, state, command(state, kind, actorId))
}
function submitted(f: F) { return step(f, step(f, f.state, 'edit').next, 'submit').next }
function approved(f: F) { return step(f, submitted(f), 'approve', 'reviewer-login', 'water').next }
describe('G08-B synthetic action cycle', () => {
  it('coordinates edit, owner submit, independent approval and synthetic simulation, preserving previous payload', () => {
    const f = fixture()
    const edited = step(f, f.state, 'edit')
    assert.equal(edited.next.submission.status, 'draft')
    const sent = step(f, edited.next, 'submit')
    assert.equal(sent.next.submission.status, 'submitted')
    const checked = step(f, sent.next, 'approve', 'reviewer-login', 'water')
    assert.equal(checked.next.submission.status, 'verified')
    const result = step(f, checked.next, 'simulate')
    assert.equal(result.next.submission.revision, 5)
    assert.equal(result.next.submission.payload.retained, 'synthetic:prior-data')
    assert.deepEqual(result.next.transitions.map(x => x.kind), ['edit', 'submit', 'approve', 'simulate'])
    assert.deepEqual(result.simulation, { synthetic: true, modelVersion: 'difference-v1',
      netIncomeDeltaRialsPerSeason: 10_000_000, netWaterDepletionDeltaM3PerSeason: -50,
      constraintMet: true, decision: 'CANDIDATE' })
    assert.equal(result.evidenceIntent.recordId, id)
    assert.equal(result.evidenceIntent.sourceRef, plan.sourceRef)
    assert.equal(result.evidenceIntent.previousRevision, 4)
    assert.equal(result.evidenceIntent.nextRevision, 5)
    assert.equal(result.evidenceIntent.actor.identityKey, key('farmer-login'))
    assert.equal(f.state.submission.revision, 1)
    assert.equal(f.state.transitions.length, 0)
  })
  it('rejects invalid JWT, unregistered identity and foreign issuer', () => {
    const f = fixture()
    for (const t of ['invalid', token('outsider'), token('farmer-login','foreign')])
      assert.throws(() => coordinateG08(t, f.deps, f.state, command(f.state,'edit')), /Forbidden/)
  })
  it('refuses mismatched trusted identity binding', () => {
    const f = fixture(); const original = f.deps.resolveLocal
    f.deps.resolveLocal = (id, actorId) => {
      const r = original(id,actorId)
      return r && { ...r, identityKey: key('different-subject') }
    }
    assert.throws(() => step(f,f.state,'edit'), /Forbidden/)
  })
  it('requires explicit submit permission in addition to edit grant', () => {
    const f = fixture(); const edited = step(f,f.state,'edit').next
    f.deps.grants = f.deps.grants.filter(g => g.action !== 'submit')
    assert.throws(() => step(f,edited,'submit'), /Forbidden/)
  })
  it('requires specific approval permission in addition to reviewer grant', () => {
    const f = fixture(); const sent = submitted(f)
    f.deps.grants = f.deps.grants.filter(g => g.action !== 'approve')
    assert.throws(() => step(f,sent,'approve','reviewer-login','water'), /Forbidden/)
  })
  it('rejects revoked grant and revoked representation at next transition', () => {
    const f = fixture(); const edited = step(f,f.state,'edit').next
    const original = f.deps.grants
    f.deps.grants = original.map(g => ({ ...g, revoked: true }))
    assert.throws(() => step(f,edited,'submit'), /Forbidden/)
    f.deps.grants = original
    f.deps.representations = f.deps.representations.map(r => ({ ...r, revoked: true }))
    assert.throws(() => step(f,edited,'submit'), /Forbidden/)
  })
  it('denies access to other record, territory, and non-synthetic record', () => {
    const f = fixture()
    assert.throws(() => coordinateG08(token('farmer-login'), f.deps, f.state, { ...command(f.state,'edit'), recordId: 'synthetic:other' }), /Forbidden/)
    for (const submission of [{ ...f.state.submission, geographyId: 'real-city' }, { ...f.state.submission, id: 'real-record' }])
      assert.throws(() => step(f,{ ...f.state, submission },'edit'), /Forbidden/)
  })
  it('lets authorized facilitator edit but never submit in place of owner', () => {
    const f = fixture(); const edited = step(f,f.state,'edit','facilitator-login','facilitator').next
    assert.throws(() => step(f,edited,'submit','facilitator-login','facilitator'), /Forbidden/)
  })
  it('blocks self-review across different local roles and registry actors', () => {
    const f = fixture(); const sent = submitted(f)
    assert.throws(() => step(f,sent,'approve','farmer-login','team'), /Forbidden/)
  })
  it('blocks review by a participant who facilitated the edit even under an alternate identity binding', () => {
    const f = fixture(); const edited = step(f,f.state,'edit','facilitator-login','facilitator').next
    const sent = step(f,edited,'submit').next
    const original = f.deps.resolveLocal
    f.deps.resolveLocal = (identity, actorId) => {
      const r = original(identity,actorId)
      return r && { ...r, localActorId: 'local-facilitator', actor: { ...r.actor, id: 'local-facilitator' } }
    }
    assert.throws(() => step(f,sent,'approve','reviewer-login','water'), /Forbidden/)
  })
  it('rejects stale revision and duplicate request IDs without modifying state', () => {
    const f = fixture(); const edited = step(f,f.state,'edit').next
    const before = structuredClone(edited)
    assert.throws(() => coordinateG08(token('farmer-login'), f.deps, edited, { ...command(edited,'submit'), expectedRevision: 1 }), /Conflict/)
    assert.throws(() => coordinateG08(token('farmer-login'), f.deps, edited, { ...command(edited,'submit'), requestId: uid(2) }), /Conflict/)
    assert.deepEqual(edited,before)
  })
  it('requires a valid plan prior to submission', () => {
    const f = fixture(); assert.throws(() => step(f,f.state,'submit'), /Invalid synthetic plan/)
  })
  it('allows independent rejection but no simulation or edits thereafter', () => {
    const f = fixture(); const rejected = step(f,submitted(f),'reject','reviewer-login','water').next
    assert.equal(rejected.submission.status,'rejected')
    assert.throws(() => step(f,rejected,'simulate'), /Conflict/)
    assert.throws(() => step(f,rejected,'edit'), /Forbidden/)
  })
  it('blocks premature and repeated simulation', () => {
    const f = fixture()
    assert.throws(() => step(f,submitted(f),'simulate'), /Conflict/)
    const simulated = step(f,approved(f),'simulate').next
    assert.throws(() => step(f,simulated,'simulate'), /Conflict/)
  })
  it('requires explicit simulate grant in addition to read grant', () => {
    const f = fixture(); const checked = approved(f)
    f.deps.grants = f.deps.grants.filter(g => g.action !== 'simulate')
    assert.throws(() => step(f,checked,'simulate'), /Forbidden/)
  })
  it('rejects non-synthetic source and non-finite/out-of-range metric inputs', () => {
    const f = fixture()
    for (const invalid of [{ ...plan, sourceRef: 'real-source' }, { ...plan, projected: { ...plan.projected, netIncomeRialsPerSeason: Infinity } },
      { ...plan, projected: { ...plan.projected, netWaterDepletionM3PerSeason: -1 } }]) {
      const c: CycleCommand = { ...command(f.state,'edit'), kind: 'edit', plan: invalid }
      assert.throws(() => coordinateG08(token('farmer-login'),f.deps,f.state,c), /Invalid synthetic/)
    }
  })
  it('flags income growth with greater water depletion as REDESIGN, never a successful candidate', () => {
    const f = fixture()
    const edit: CycleCommand = { ...command(f.state,'edit'), kind: 'edit', plan: { ...plan,
      projected: { ...plan.projected, netWaterDepletionM3PerSeason: 1050 } } }
    const edited = coordinateG08(token('farmer-login'),f.deps,f.state,edit).next
    const sent = step(f,edited,'submit').next
    const checked = step(f,sent,'approve','reviewer-login','water').next
    const result = step(f,checked,'simulate')
    assert.equal(result.simulation?.constraintMet,false)
    assert.equal(result.simulation?.decision,'REDESIGN')
    assert.equal(result.simulation?.netWaterDepletionDeltaM3PerSeason,50)
  })
  it('flags no positive income improvement even if water is conserved', () => {
    const f = fixture()
    const edit: CycleCommand = { ...command(f.state,'edit'), kind: 'edit', plan: { ...plan,
      projected: { ...plan.projected, netIncomeRialsPerSeason: plan.baseline.netIncomeRialsPerSeason } } }
    const edited = coordinateG08(token('farmer-login'),f.deps,f.state,edit).next
    const checked = step(f,step(f,edited,'submit').next,'approve','reviewer-login','water').next
    assert.equal(step(f,checked,'simulate').simulation?.decision,'REDESIGN')
  })
})
