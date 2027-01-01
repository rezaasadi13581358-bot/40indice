import { integer, jsonb, pgTable, text, index, real, boolean, uuid, timestamp, primaryKey, unique } from 'drizzle-orm/pg-core'
import type { Geography } from '../src/lib/indicators'
import type { CapitalId } from '../src/lib/nexus/types'

export const cities = pgTable('cities', {
  id: text().primaryKey(),
  name: text().notNull(),
  province: text().notNull(),
  county: text().notNull(),
  geography: jsonb().$type<Geography>(),
})

export const districts = pgTable('districts', {
  id: integer().primaryKey(),
  city: text().notNull(),
  name: text().notNull(),
  geography: jsonb().$type<Geography>().notNull(),
}, (table) => [index('district_city').on(table.city)])

export const nexusSources = pgTable('nexus_sources', {
  id: text().primaryKey(),
  name: text().notNull(),
  organization: text().notNull(),
  url: text().notNull(),
  datasetId: text('dataset_id').notNull(),
  retrievalDate: text('retrieval_date').notNull(),
  productionDate: text('production_date').notNull(),
  timeCoverage: text('time_coverage').notNull(),
  geoCoverage: text('geo_coverage').notNull(),
  spatialUnit: text('spatial_unit').notNull(),
  method: text().notNull(),
  license: text().notNull(),
  accessLevel: text('access_level').notNull(),
  limitations: jsonb().$type<string[]>().notNull(),
  biasRisk: text('bias_risk').notNull(),
  dependency: jsonb().$type<string[]>().notNull(),
  fitness: real().notNull(),
  version: text().notNull(),
  independenceGroup: text('independence_group').notNull(),
})

export const nexusObservations = pgTable('nexus_observations', {
  id: text().primaryKey(),
  indicatorId: text('indicator_id').notNull(),
  capitalId: text('capital_id').$type<CapitalId>().notNull(),
  chainStage: text('chain_stage'),
  observationType: text('observation_type').notNull(),
  rawValue: real('raw_value'),
  unit: text().notNull(),
  numerator: real(),
  denominator: real(),
  normalizedValue: real('normalized_value'),
  geographyId: text('geography_id').notNull(),
  populationGroup: text('population_group'),
  timePeriod: text('time_period').notNull(),
  collectionMethod: text('collection_method').notNull(),
  sampleSize: integer('sample_size'),
  sourceId: text('source_id').notNull(),
  sourceVersion: text('source_version').notNull(),
  sourceUrl: text('source_url').notNull(),
  retrievalDate: text('retrieval_date').notNull(),
  qualityFlags: jsonb('quality_flags').$type<string[]>().notNull(),
  missingness: text().notNull(),
  uncertainty: real().notNull(),
  confidenceInterval: jsonb('confidence_interval').$type<[number, number] | null>(),
  evidenceLevel: text('evidence_level').notNull(),
  transformationHistory: jsonb('transformation_history').$type<string[]>().notNull(),
  calculationVersion: text('calculation_version').notNull(),
  validationStatus: text('validation_status').notNull(),
}, (table) => [index('nexus_obs_geo').on(table.geographyId), index('nexus_obs_indicator').on(table.indicatorId)])

export const nexusBottlenecks = pgTable('nexus_bottlenecks', {
  id: text().primaryKey(),
  capitalId: text('capital_id').$type<CapitalId>().notNull(),
  fromStage: text('from_stage').notNull(),
  toStage: text('to_stage').notNull(),
  drop: real().notNull(),
  destinationScore: real('destination_score'),
  address: jsonb().$type<Record<string, unknown>>().notNull(),
  affectedPopulation: integer('affected_population'),
  dataQuality: text('data_quality').notNull(),
  independentSources: integer('independent_sources').notNull(),
  uncertainty: real().notNull(),
  supportingEvidence: jsonb('supporting_evidence').$type<string[]>().notNull(),
  opposingEvidence: jsonb('opposing_evidence').$type<string[]>().notNull(),
  confidence: text().notNull(),
  nextDataNeed: text('next_data_need').notNull(),
  geographyId: text('geography_id').notNull(),
  timePeriod: text('time_period').notNull(),
})

export const nexusInterventions = pgTable('nexus_interventions', {
  id: text().primaryKey(),
  title: text().notNull(),
  problem: text().notNull(),
  bottleneckId: text().notNull(),
  capitalId: text().$type<CapitalId>().notNull(),
  location: text().notNull(),
  targetGroup: text().notNull(),
  affectedPopulation: integer(),
  causalHypothesis: text().notNull(),
  theoryOfChange: text().notNull(),
  mechanism: text().notNull(),
  responsible: text().notNull(),
  partners: jsonb().$type<string[]>().notNull(),
  authority: jsonb().$type<string[]>().notNull(),
  financialSource: text().notNull(),
  humanResources: text().notNull(),
  legalNeeds: text().notNull(),
  capitalCost: real(),
  maintenanceCost: real(),
  durationMonths: integer(),
  dependencies: jsonb().$type<string[]>().notNull(),
  baseline: text().notNull(),
  outputIndicator: text().notNull(),
  outcomeIndicator: text().notNull(),
  impactIndicator: text().notNull(),
  targetDate: text().notNull(),
  risks: jsonb().$type<string[]>().notNull(),
  sideEffects: jsonb().$type<string[]>().notNull(),
  stopRule: text().notNull(),
  successCriteria: text().notNull(),
  scaleRule: text().notNull(),
  adjustRule: text().notNull(),
  endRule: text().notNull(),
  lesson: text().notNull(),
  status: text().notNull(),
  effects: jsonb().$type<Record<string, string>>().notNull(),
})

export const nexusLearningMemory = pgTable('nexus_learning_memory', {
  id: text().primaryKey(),
  missionId: text().notNull(),
  problem: text().notNull(),
  hypothesis: text().notNull(),
  decision: text().notNull(),
  intervention: text().notNull(),
  context: text().notNull(),
  baseline: text().notNull(),
  outcome: text().notNull(),
  sideEffect: text().notNull(),
  cause: text().notNull(),
  lesson: text().notNull(),
  rule: text().notNull(),
  reuseCondition: text().notNull(),
  reviewDate: text().notNull(),
  credibility: text().notNull(),
  humanApproval: text().notNull(),
})

export const nexusRuns = pgTable('nexus_runs', {
  id: text().primaryKey(),
  missionId: text('mission_id').notNull(),
  geographyId: text('geography_id').notNull(),
  timePeriod: text('time_period').notNull(),
  startedAt: text('started_at').notNull(),
  completedAt: text('completed_at'),
  status: text().notNull(),
  axes: jsonb().$type<Record<string, number | null>>(),
  coverage: real(),
  calibration: text().notNull(),
})

export const nexusSurveys = pgTable('nexus_surveys', {
  id: text().primaryKey(),
  geographyId: text('geography_id').notNull(),
  answers: jsonb().$type<Record<string, number>>().notNull(),
  scores: jsonb().$type<Record<string, number | null> & { triggers?: string[] }>().notNull(),
  createdAt: text('created_at').notNull(),
}, (table) => [index('nexus_surveys_geo').on(table.geographyId)])

export const khWeActor = pgTable('kh_we_actor', {
  id: text().primaryKey(),
  identitySubject: text('identity_subject').notNull().unique(),
  role: text().notNull(),
  active: boolean().notNull().default(false),
})
export const khWeSubmission = pgTable('kh_we_submission', {
  id: uuid().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => khWeActor.id),
  geographyId: text('geography_id').notNull().references(() => cities.id),
  formKind: text('form_kind').notNull(),
  period: text().notNull(),
  requestId: uuid('request_id').notNull(),
  payload: jsonb().$type<Record<string, unknown>>().notNull(),
  status: text().notNull().default('draft'),
  revision: integer().notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [unique().on(t.ownerId,t.requestId), index('kh_we_submission_geo').on(t.geographyId,t.formKind,t.period)])
export const khWeScope = pgTable('kh_we_scope', {
  actorId: text('actor_id').notNull().references(() => khWeActor.id),
  geographyId: text('geography_id').notNull().references(() => cities.id),
}, t => [primaryKey({columns:[t.actorId,t.geographyId]})])
export const khWeRevision = pgTable('kh_we_revision', {
  submissionId: uuid('submission_id').notNull().references(() => khWeSubmission.id),
  revision: integer().notNull(),
  actorId: text('actor_id').notNull().references(() => khWeActor.id),
  snapshot: jsonb().$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at', {withTimezone:true}).notNull().defaultNow(),
}, t => [primaryKey({columns:[t.submissionId,t.revision]})])
// SQL migrations remain authoritative for CHECK constraints and RLS.
