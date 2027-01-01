import type { CapitalId, IndicatorDef } from '../nexus/types'

export const CAPITAL_IDS: readonly CapitalId[] = ['human','social','economic','physical','natural','cultural','governance','connectivity']
export type ExploreQuery = { geographyId: string; timePeriod: string; capitalId: CapitalId }
export type ApprovedSource = { id: string; version: string; accessLevel: string }
 // Construct on trusted server ONLY, after effective authority verification. Not an authentication mechanism.
export type ReadScope = { geographyId: string; timePeriod: string; sources: readonly ApprovedSource[] }
export type Definition = Pick<IndicatorDef,'code'|'capital'|'nameFa'|'definition'|'unit'|'version'|'calibration'|'frequency'>
export type ObservationRow = {
  id: string; indicatorId: string; capitalId: CapitalId; geographyId: string; timePeriod: string
  rawValue: number | null; unit: string; sourceId: string; sourceVersion: string
  accessLevel: string; sourceName: string; validationStatus: string; missingness: string
  calculationVersion: string; uncertainty: number; qualityFlags: string[]
}
export function authorizeRead(q: ExploreQuery, scope: ReadScope) {
  if (!/^[A-Za-z0-9:_-]{1,80}$/.test(q.geographyId) || !q.timePeriod.trim() ||
      q.timePeriod.length > 40 || !CAPITAL_IDS.includes(q.capitalId)) throw new Error('INVALID_QUERY')
  if (scope.geographyId !== q.geographyId || scope.timePeriod !== q.timePeriod ||
      !scope.sources.length || scope.sources.length > 50 ||
      scope.sources.some(s => !s.id || !s.version || !s.accessLevel)) throw new Error('DENIED')
}
const DISPLAYABLE = new Set(['OBSERVED','ADMINISTRATIVE','SURVEYED','DERIVED','ESTIMATED','IMPUTED','PROXY','SIMULATED'])
export function projectSlice(q: ExploreQuery, scope: ReadScope, definitions: readonly Definition[], rows: readonly ObservationRow[], truncated = false) {
  authorizeRead(q, scope)
  const selected = definitions.filter(d => d.capital === q.capitalId)
  if (new Set(selected.map(d=>d.code)).size !== selected.length) throw new Error('DUPLICATE_DEFINITION')
  const allowed = rows.filter(r => r.geographyId === q.geographyId && r.timePeriod === q.timePeriod &&
    r.capitalId === q.capitalId && scope.sources.some(s=>s.id===r.sourceId && s.version===r.sourceVersion && s.accessLevel===r.accessLevel))
  const known = new Set(selected.map(d=>d.code))
  const cards = selected.map(d=>({
    definition: d,
    observations: allowed.filter(r=>r.indicatorId===d.code).map(r=>({
      id:r.id, sourceId:r.sourceId, sourceVersion:r.sourceVersion, sourceName:r.sourceName,
      unit:r.unit, validationStatus:r.validationStatus, missingness:r.missingness,
      calculationVersion:r.calculationVersion, uncertainty:r.uncertainty, qualityFlags:r.qualityFlags,
      unitMatch:r.unit===d.unit,
      value:r.validationStatus==='VALID' && DISPLAYABLE.has(r.missingness) && r.unit===d.unit &&
        typeof r.rawValue==='number' && Number.isFinite(r.rawValue) ? r.rawValue : null
    }))
  }))
  return { query:q, cards, unmappedCount:allowed.filter(r=>!known.has(r.indicatorId)).length,
    truncated, status: allowed.length ? 'AVAILABLE' as const : 'NO_AUTHORIZED_DATA' as const }
}
export type ExploreSlice = ReturnType<typeof projectSlice>
