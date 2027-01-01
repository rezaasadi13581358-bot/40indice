import { and, asc, eq, isNull, ne, or } from 'drizzle-orm'
import { nexusObservations as o, nexusSources as s } from '../../../db/schema'
import { INDICATORS } from '../nexus/config'
import { authorizeRead, projectSlice, type Definition, type ExploreQuery, type ReadScope } from './contract'

// Internal server adapter. Do not expose as a server function until GPLA authority integration is accepted.
// Only aggregate rows (populationGroup IS NULL); no user-level information, no writes.
export async function readExploreSlice(query: ExploreQuery, scope: ReadScope, definitions: readonly Definition[] = INDICATORS) {
  authorizeRead(query, scope)
  const { db } = await import('../../../db')
  const sourceFilter = or(...scope.sources.map(a=>and(eq(s.id,a.id),eq(s.version,a.version),eq(s.accessLevel,a.accessLevel))))
  const rows = await db.select({
    id:o.id, indicatorId:o.indicatorId, capitalId:o.capitalId, geographyId:o.geographyId,
    timePeriod:o.timePeriod, rawValue:o.rawValue, unit:o.unit, sourceId:o.sourceId, sourceVersion:o.sourceVersion,
    accessLevel:s.accessLevel, sourceName:s.name, validationStatus:o.validationStatus, missingness:o.missingness,
    calculationVersion:o.calculationVersion, uncertainty:o.uncertainty, qualityFlags:o.qualityFlags,
  }).from(o).innerJoin(s,and(eq(o.sourceId,s.id),eq(o.sourceVersion,s.version)))
    .where(and(eq(o.geographyId,query.geographyId),eq(o.timePeriod,query.timePeriod),
      eq(o.capitalId,query.capitalId),isNull(o.populationGroup),ne(o.missingness,'WITHHELD'),sourceFilter))
    .orderBy(asc(o.id)).limit(101)
  return projectSlice(query,scope,definitions,rows.slice(0,100),rows.length>100)
}
