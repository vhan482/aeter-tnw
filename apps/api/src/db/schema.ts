import type {BenchmarkPolicy} from '../mirror/benchmarks.js';
import type {GearContext} from '../mirror/gear-context.js';
import type {MemberExportRow,Resolution} from '../roster/workbook.js';
import type {ExportRow} from '../league/workbook.js';
import { customType, boolean, date, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Incremental guild operations schema. Never replace or reinitialize deployed roster tables.
export const members = pgTable('members', {
  id: uuid('id').primaryKey().defaultRandom(),
  characterName: varchar('character_name', { length: 128 }).notNull(),
  jobClass: varchar('job_class', { length: 80 }),
  guildRole: varchar('guild_role', { length: 80 }), // In-game rank, NOT management access
  combatRole: varchar('combat_role', { length: 40 }),
  legacyId: varchar('legacy_id', { length: 80 }).unique(),
  memberStatus: varchar('member_status', { length: 24 }).notNull().default('ACTIVE'),
  joinedOn: date('joined_on'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  version: integer('version').notNull().default(1)
}, table => [index('members_character_name_idx').on(table.characterName),
  uniqueIndex('members_character_name_ci_uidx').on(sql`lower(${table.characterName})`)]);

export const weeklyGearRatings = pgTable('weekly_gear_ratings', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('member_id').notNull().references(() => members.id),
  weekStart: date('week_start').notNull(),
  gearRating: integer('gear_rating'), // NULL = not verified; never infer GR from roster Rating
  capturedAt: timestamp('captured_at', { withTimezone: true }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  sourceReference: varchar('source_reference', { length: 255 }),
  reviewedBy: uuid('reviewed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  version: integer('version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex('weekly_gr_member_week_uidx').on(table.memberId, table.weekStart)]);

/** Management accounts are different from in-game roster members. No public MEMBER access. */
export const officerAccounts = pgTable('officer_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: varchar('username', { length: 32 }).notNull().unique(),
  displayName: varchar('display_name', { length: 80 }).notNull(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: varchar('role', { length: 24 }).notNull(), // GUILD_LEADER | OFFICER | CLERK | ROSTER_EDITOR
  rosterScope: varchar('roster_scope', { length: 8 }).notNull().default('ALL'),
  active: boolean('active').notNull().default(true),
  mustChangePassword: boolean('must_change_password').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const officerSessions = pgTable('officer_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  officerId: uuid('officer_id').notNull().references(() => officerAccounts.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('officer_sessions_account_idx').on(table.officerId),
  index('officer_sessions_expiration_idx').on(table.expiresAt)]);

export const officerAudit = pgTable('officer_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: uuid('actor_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  targetId: uuid('target_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 60 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('officer_audit_created_idx').on(table.createdAt)]);


/** Preserve previous character names for later OCR identity matching. */
export const memberAliases = pgTable('member_aliases', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }),
  alias: varchar('alias', { length: 128 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex('member_alias_unique_idx').on(table.memberId, table.alias)]);

/** Authenticated corrections are append-only; no silent weekly GR overwrites. */
export const weeklyGrCorrections = pgTable('weekly_gr_corrections', {
  id: uuid('id').primaryKey().defaultRandom(),
  snapshotId: uuid('snapshot_id').notNull().references(() => weeklyGearRatings.id, { onDelete: 'restrict' }),
  changedBy: uuid('changed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  previousValue: integer('previous_value'),
  updatedValue: integer('updated_value'),
  previousSource: varchar('previous_source', { length: 255 }),
  updatedSource: varchar('updated_source', { length: 255 }),
  reason: text('reason').notNull(),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('weekly_gr_corrections_snapshot_idx').on(table.snapshotId)]);

export const memberChanges = pgTable('member_changes', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'restrict' }),
  actorId: uuid('actor_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  action: varchar('action', { length: 32 }).notNull(),
  changes: jsonb('changes').$type<Record<string, unknown>>().notNull(),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('member_changes_member_idx').on(table.memberId)]);

/** Phase 3: event occurrences are independent of Mirror World and other future performance tables. */
export const attendanceEvents = pgTable('attendance_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventType: varchar('event_type', { length: 24 }).notNull(), // GUILD_LEAGUE | HAZY_FOREST | GUILD_SIEGE
  title: varchar('title', { length: 160 }).notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  createdBy: uuid('created_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('attendance_events_starts_idx').on(table.startsAt)]);

/** Private raw screenshot retention metadata; file bytes removed after seven days. */
export const attendanceEvidence = pgTable('attendance_evidence', {
  id: uuid('id').primaryKey().defaultRandom(),
  storedName: varchar('stored_name', { length: 64 }).notNull().unique(),
  originalName: varchar('original_name', { length: 160 }).notNull(),
  mimeType: varchar('mime_type', { length: 40 }).notNull(),
  bytes: integer('bytes').notNull(),
  sha256: varchar('sha256', { length: 64 }).notNull(),
  uploadedBy: uuid('uploaded_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true })
}, table => [
  index('attendance_evidence_expires_idx').on(table.expiresAt),
  index('attendance_evidence_deleted_idx').on(table.deletedAt)
]);

export const attendanceCheckpoints = pgTable('attendance_checkpoints', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: uuid('event_id').notNull().references(() => attendanceEvents.id, { onDelete: 'restrict' }),
  phase: varchar('phase', { length: 12 }).notNull(), // BEFORE | DURING | AFTER
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
  evidenceRef: varchar('evidence_ref', { length: 255 }).notNull(),
  evidenceUploadId: uuid('evidence_upload_id').references(() => attendanceEvidence.id, { onDelete: 'restrict' }),
  coverage: varchar('coverage', { length: 12 }).notNull(), // COMPLETE | PARTIAL | UNKNOWN
  createdBy: uuid('created_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('attendance_checkpoints_event_idx').on(table.eventId),
  uniqueIndex('attendance_checkpoint_evidence_uidx').on(table.evidenceUploadId),
  uniqueIndex('attendance_checkpoint_source_uidx').on(table.eventId, table.phase, table.capturedAt, table.evidenceRef)
]);

/** Explicit member status only; no row means NOT OBSERVED, never OFFLINE. */
export const attendanceObservations = pgTable('attendance_observations', {
  id: uuid('id').primaryKey().defaultRandom(),
  checkpointId: uuid('checkpoint_id').notNull().references(() => attendanceCheckpoints.id, { onDelete: 'restrict' }),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'restrict' }),
  status: varchar('status', { length: 12 }).notNull(), // ONLINE | OFFLINE | UNKNOWN
  reviewedBy: uuid('reviewed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  version: integer('version').notNull().default(1),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex('attendance_observation_member_uidx').on(table.checkpointId, table.memberId)]);

export const attendanceObservationCorrections = pgTable('attendance_observation_corrections', {
  id: uuid('id').primaryKey().defaultRandom(),
  observationId: uuid('observation_id').notNull().references(() => attendanceObservations.id, { onDelete: 'restrict' }),
  beforeStatus: varchar('before_status', { length: 12 }).notNull(),
  afterStatus: varchar('after_status', { length: 12 }).notNull(),
  reason: text('reason').notNull(),
  correctedBy: uuid('corrected_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  correctedAt: timestamp('corrected_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('attendance_observation_history_idx').on(table.observationId)]);

/** Officer judgment is separate from observed online status. */
export const attendanceAssessments = pgTable('attendance_assessments', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: uuid('event_id').notNull().references(() => attendanceEvents.id, { onDelete: 'restrict' }),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'restrict' }),
  assessment: varchar('assessment', { length: 32 }).notNull(),
  rationale: text('rationale').notNull(),
  verificationMethod: varchar('verification_method', { length: 24 }),
  evidenceRef: varchar('evidence_ref', { length: 255 }),
  reviewedBy: uuid('reviewed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  version: integer('version').notNull().default(1),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex('attendance_assessment_member_uidx').on(table.eventId, table.memberId)]);

export const attendanceAssessmentHistory = pgTable('attendance_assessment_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  assessmentId: uuid('assessment_id').notNull().references(() => attendanceAssessments.id, { onDelete: 'restrict' }),
  before: jsonb('before').$type<Record<string, unknown>>(),
  after: jsonb('after').$type<Record<string, unknown>>().notNull(),
  changedBy: uuid('changed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('attendance_assessment_history_idx').on(table.assessmentId)]);

/** Restricted to GUILD_LEADER/OFFICER; clerks cannot list or retrieve these private records. */
export const memberActionCases = pgTable('member_action_cases', {
  id: uuid('id').primaryKey().defaultRandom(),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'restrict' }),
  eventId: uuid('event_id').references(() => attendanceEvents.id, { onDelete: 'restrict' }),
  caseType: varchar('case_type', { length: 24 }).notNull(),
  status: varchar('status', { length: 24 }).notNull().default('OPEN'),
  assignedOfficerId: uuid('assigned_officer_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  followUpOn: date('follow_up_on'),
  officerDetermination: text('officer_determination'),
  createdBy: uuid('created_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('member_action_cases_status_idx').on(table.status),
  index('member_action_cases_member_idx').on(table.memberId)]);

export const memberActionNotes = pgTable('member_action_notes', {
  id: uuid('id').primaryKey().defaultRandom(),
  caseId: uuid('case_id').notNull().references(() => memberActionCases.id, { onDelete: 'restrict' }),
  kind: varchar('kind', { length: 24 }).notNull(), // MEMBER_REPORT | OFFICER_NOTE
  content: text('content').notNull(),
  source: varchar('source', { length: 160 }), // where a reported reason came from
  reportedAt: timestamp('reported_at', { withTimezone: true }),
  authorId: uuid('author_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('member_action_notes_case_idx').on(table.caseId)]);

export const memberActionAudit = pgTable('member_action_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  caseId: uuid('case_id').notNull().references(() => memberActionCases.id, { onDelete: 'restrict' }),
  action: varchar('action', { length: 32 }).notNull(),
  before: jsonb('before').$type<Record<string, unknown>>(),
  after: jsonb('after').$type<Record<string, unknown>>().notNull(),
  actorId: uuid('actor_id').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('member_action_audit_case_idx').on(table.caseId)]);

/** Mirror World results are independently reviewed; damage is a rounded screenshot total. */
export const mirrorWorldBosses = pgTable('mirror_world_bosses', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  race: varchar('race', { length: 50 }),
  size: varchar('size', { length: 50 }),
  element: varchar('element', { length: 50 }),
  elementLevel: integer('element_level'),
  createdBy: uuid('created_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  version: integer('version').notNull().default(1)
}, table => [uniqueIndex('mirror_world_boss_name_uidx').on(sql`lower(${table.name})`)]);

export const mirrorWorldSessions = pgTable('mirror_world_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  bossId: uuid('boss_id').notNull().references(() => mirrorWorldBosses.id, { onDelete: 'restrict' }),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  durationSeconds: integer('duration_seconds').notNull().default(600),
  rotation: varchar('rotation', { length: 80 }),
  createdBy: uuid('created_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  archivedBy: uuid('archived_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  archiveReason: text('archive_reason')
}, table => [index('mirror_world_session_date_idx').on(table.startsAt)]);

export const mirrorWorldResults = pgTable('mirror_world_results', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').notNull().references(() => mirrorWorldSessions.id, { onDelete: 'restrict' }),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'restrict' }),
  rank: integer('rank'),
  damageRaw: varchar('damage_raw', { length: 32 }).notNull(),
  damageEstimate: numeric('damage_estimate', { precision: 24, scale: 0 }).notNull(),
  gearContext: jsonb('gear_context').$type<GearContext>(), // frozen Dossier observation; NULL = legacy result
  approximate: boolean('approximate').notNull(),
  sourceReference: varchar('source_reference', { length: 255 }).notNull(),
  evidenceUploadId: uuid('evidence_upload_id').references(() => attendanceEvidence.id, { onDelete: 'restrict' }),
  reviewedBy: uuid('reviewed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }).notNull().defaultNow(),
  version: integer('version').notNull().default(1)
}, table => [uniqueIndex('mirror_world_result_member_uidx').on(table.sessionId, table.memberId),
  index('mirror_world_result_session_idx').on(table.sessionId)]);

export const mirrorWorldResultHistory = pgTable('mirror_world_result_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  resultId: uuid('result_id').notNull().references(() => mirrorWorldResults.id, { onDelete: 'restrict' }),
  before: jsonb('before').$type<Record<string, unknown>>().notNull(),
  after: jsonb('after').$type<Record<string, unknown>>().notNull(),
  reason: text('reason').notNull(),
  changedBy: uuid('changed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('mirror_world_result_history_idx').on(table.resultId)]);

/** Immutable audit trail of boss metadata corrections; changing a catalog entry
 * does not rewrite saved result values, session dates or duration. */
export const mirrorWorldBossHistory = pgTable('mirror_world_boss_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  bossId: uuid('boss_id').notNull().references(() => mirrorWorldBosses.id, { onDelete: 'restrict' }),
  before: jsonb('before').$type<Record<string, unknown>>().notNull(),
  after: jsonb('after').$type<Record<string, unknown>>().notNull(),
  reason: text('reason').notNull(),
  changedBy: uuid('changed_by').references(() => officerAccounts.id, { onDelete: 'set null' }),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow()
}, table => [index('mirror_world_boss_history_boss_idx').on(table.bossId)]);

/** Guild League is a match-level record; opponent PLAYER identities are not
 * inferred or merged with our internal member registry in this MVP. */
export const leagueMatches=pgTable('league_matches',{
  id:uuid('id').primaryKey().defaultRandom(),
  opponentGuild:varchar('opponent_guild',{length:128}).notNull(),
  occurredAt:timestamp('occurred_at',{withTimezone:true}).notNull(),
  stage:varchar('stage',{length:24}),
  result:varchar('result',{length:24}),
  createdBy:uuid('created_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[index('league_matches_date_idx').on(table.occurredAt)]);

/** A single reviewed Guild League screenshot-tab row. Tab stats are strict
 * Zod-validated JSONB, with raw displayed damage values (not DPS rates).
 * Unique identity is (match, battlefield, tab, guild member), never row index.
 */
export const leaguePlayerTabResults=pgTable('league_player_tab_results',{
  id:uuid('id').primaryKey().defaultRandom(),
  matchId:uuid('match_id').notNull().references(()=>leagueMatches.id,{onDelete:'restrict'}),
  battlefield:varchar('battlefield',{length:8}).notNull(),
  tab:varchar('tab',{length:12}).notNull(),
  memberId:uuid('member_id').notNull().references(()=>members.id,{onDelete:'restrict'}),
  metrics:jsonb('metrics').$type<Record<string,string|number|null>>().notNull(),
  sourceReference:varchar('source_reference',{length:255}).notNull(),
  evidenceUploadId:uuid('evidence_upload_id').references(()=>attendanceEvidence.id,{onDelete:'restrict'}),
  reviewedBy:uuid('reviewed_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  reviewedAt:timestamp('reviewed_at',{withTimezone:true}).notNull().defaultNow(),
  version:integer('version').notNull().default(1)
},table=>[
  uniqueIndex('league_tabs_member_uidx').on(table.matchId,table.battlefield,table.tab,table.memberId),
  index('league_tabs_match_idx').on(table.matchId)
]);

export const leaguePlayerTabHistory=pgTable('league_player_tab_history',{
  id:uuid('id').primaryKey().defaultRandom(),
  tabResultId:uuid('tab_result_id').notNull().references(()=>leaguePlayerTabResults.id,{onDelete:'restrict'}),
  before:jsonb('before').$type<Record<string,unknown>>().notNull(),
  after:jsonb('after').$type<Record<string,unknown>>().notNull(),
  reason:text('reason').notNull(),
  changedBy:uuid('changed_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  changedAt:timestamp('changed_at',{withTimezone:true}).notNull().defaultNow()
},table=>[index('league_tabs_history_result_idx').on(table.tabResultId)]);

/** Immutable reviewed native export snapshot. Separate from screenshot-tab results. */
const workbookBytes=customType<{data:Buffer;driverData:Buffer}>({dataType:()=> 'bytea'});
export const leagueWorkbookImports=pgTable('league_workbook_imports',{
  id:uuid('id').primaryKey().defaultRandom(),
  matchId:uuid('match_id').notNull().references(()=>leagueMatches.id,{onDelete:'restrict'}),
  originalName:varchar('original_name',{length:160}).notNull(),
  sha256:varchar('sha256',{length:64}).notNull(),
  bytes:integer('bytes').notNull(),
  workbook:workbookBytes('workbook').notNull(),
  rows:jsonb('rows').$type<ExportRow[]>().notNull(),
  rowCount:integer('row_count').notNull(),
  notes:varchar('notes',{length:2000}),
  uploadedBy:uuid('uploaded_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[
  uniqueIndex('league_workbook_match_uidx').on(table.matchId),
  uniqueIndex('league_workbook_sha_uidx').on(table.sha256)
]);

/** Manual officer designation, separate from immutable match data. */
export const leagueWhaleTags=pgTable('league_whale_tags',{
  id:uuid('id').primaryKey().defaultRandom(),
  guild:varchar('guild',{length:128}).notNull(),
  player:varchar('player',{length:128}).notNull(),
  marked:boolean('marked').notNull().default(true),
  updatedBy:uuid('updated_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow()
},table=>[uniqueIndex('league_whale_identity_uidx').on(table.guild,table.player)]);

/** Immutable native member export, independent of verified weekly GR and roster lifecycle. */
export const memberWorkbookImports=pgTable('member_workbook_imports',{
  id:uuid('id').primaryKey().defaultRandom(),
  originalName:varchar('original_name',{length:160}).notNull(),
  sha256:varchar('sha256',{length:64}).notNull(),
  bytes:integer('bytes').notNull(),
  workbook:workbookBytes('workbook').notNull(),
  rows:jsonb('rows').$type<MemberExportRow[]>().notNull(),
  rowCount:integer('row_count').notNull(),
  capturedAt:timestamp('captured_at',{withTimezone:true}),
  notes:varchar('notes',{length:2000}),
  uploadedBy:uuid('uploaded_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[uniqueIndex('member_workbook_sha_uidx').on(table.sha256)]);

/** Append-only officer decisions for a specific chronological snapshot pair. */
export const memberSnapshotReviews=pgTable('member_snapshot_reviews',{
  id:uuid('id').primaryKey().defaultRandom(),
  currentId:uuid('current_id').notNull().references(()=>memberWorkbookImports.id,{onDelete:'restrict'}),
  baselineId:uuid('baseline_id').notNull().references(()=>memberWorkbookImports.id,{onDelete:'restrict'}),
  version:integer('version').notNull(),
  resolutions:jsonb('resolutions').$type<Resolution[]>().notNull(),
  reviewedBy:uuid('reviewed_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[uniqueIndex('member_snapshot_review_version_uidx').on(table.currentId,table.baselineId,table.version)]);

/** Append-only shared Mirror World evaluation rules, separate from raw observations. */
export const mirrorBenchmarkPolicies=pgTable('mirror_benchmark_policies',{
 version:integer('version').primaryKey(),
 policy:jsonb('policy').$type<BenchmarkPolicy>().notNull(),
 updatedBy:uuid('updated_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
});

/** Officer-owned planning drafts; assignments are never participation evidence. */
export const rosterPlans=pgTable('roster_plans',{
 id:uuid('id').primaryKey().defaultRandom(),
 name:varchar('name',{length:80}).notNull(),
 eventOn:date('event_on').notNull(),
 mainCapacity:integer('main_capacity').notNull().default(60),
 subCapacity:integer('sub_capacity').notNull().default(90),
 version:integer('version').notNull().default(1),
 createdBy:uuid('created_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
 updatedBy:uuid('updated_by').references(()=>officerAccounts.id,{onDelete:'set null'}),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
 updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
 archivedAt:timestamp('archived_at',{withTimezone:true}),
},t=>[index('roster_plans_event_idx').on(t.eventOn)]);
export const rosterParties=pgTable('roster_parties',{
 id:uuid('id').primaryKey(),
 planId:uuid('plan_id').notNull().references(()=>rosterPlans.id,{onDelete:'restrict'}),
 name:varchar('name',{length:80}).notNull(),
 field:varchar('field',{length:12}).notNull(),
 raid:varchar('raid',{length:80}),
 capacity:integer('capacity').notNull(),
 ordinal:integer('ordinal').notNull(),
 leaderId:uuid('leader_id').references(()=>members.id,{onDelete:'restrict'}),
},t=>[uniqueIndex('roster_parties_plan_id_uidx').on(t.planId,t.id)]);
export const rosterAssignments=pgTable('roster_assignments',{
 id:uuid('id').primaryKey().defaultRandom(),
 planId:uuid('plan_id').notNull(),
 partyId:uuid('party_id').notNull(),
 memberId:uuid('member_id').notNull().references(()=>members.id,{onDelete:'restrict'}),
 ordinal:integer('ordinal').notNull(),
},t=>[uniqueIndex('roster_assignments_plan_member_uidx').on(t.planId,t.memberId),
 foreignKey({name:'roster_assignments_plan_party_fk',columns:[t.planId,t.partyId],foreignColumns:[rosterParties.planId,rosterParties.id]}).onDelete('restrict')]);
export const rosterPlanHistory=pgTable('roster_plan_history',{
 id:uuid('id').primaryKey().defaultRandom(),
 planId:uuid('plan_id').notNull().references(()=>rosterPlans.id,{onDelete:'restrict'}),
 version:integer('version').notNull(),
 actorId:uuid('actor_id').references(()=>officerAccounts.id,{onDelete:'set null'}),
 action:varchar('action',{length:24}).notNull(),
 snapshot:jsonb('snapshot').$type<Record<string,unknown>>().notNull(),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},t=>[uniqueIndex('roster_plan_history_version_uidx').on(t.planId,t.version)]);

// INT-02B.1: exact source labels in the unknown-server League namespace are
// provisional identities, not verified global guild identities. No fuzzy merge.
export const opponentGuilds=pgTable('opponent_guilds',{
  id:uuid('id').primaryKey().defaultRandom(),
  sourceLabel:varchar('source_label',{length:128}).notNull(),
  serverName:varchar('server_name',{length:128}),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[uniqueIndex('opponent_guilds_source_label_uidx').on(table.sourceLabel)]);

// Immutable provenance link; combat metrics remain in the original workbook.
export const opponentEncounterLinks=pgTable('opponent_encounter_links',{
  workbookId:uuid('workbook_id').primaryKey(),
  guildId:uuid('guild_id').notNull().references(()=>opponentGuilds.id,{onDelete:'restrict'}),
  observedLabel:varchar('observed_label',{length:128}).notNull(),
  createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},table=>[index('opponent_encounter_links_guild_idx').on(table.guildId),
  foreignKey({name:'opponent_links_workbook_fk',columns:[table.workbookId],foreignColumns:[leagueWorkbookImports.id]}).onDelete('restrict')]);

// Append-only tactical strategy revisions; immutable roster history is the source.
export const tacticalStrategyRevisions=pgTable('tactical_strategy_revisions',{
 id:uuid('id').primaryKey().defaultRandom(),
 strategyId:uuid('strategy_id').notNull(),
 version:integer('version').notNull(),
 name:varchar('name',{length:80}).notNull(),
 context:varchar('context',{length:500}).notNull(),
 formationRevisionId:uuid('formation_revision_id'),
 boards:jsonb('boards').$type<import('../tactical/validation.js').Boards>().notNull(),
 actorId:uuid('actor_id'),
 createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow()
},t=>[uniqueIndex('tactical_strategy_version_uidx').on(t.strategyId,t.version),
 foreignKey({name:'tactical_strategy_formation_fk',columns:[t.formationRevisionId],foreignColumns:[rosterPlanHistory.id]}).onDelete('restrict'),
 foreignKey({name:'tactical_strategy_actor_fk',columns:[t.actorId],foreignColumns:[officerAccounts.id]}).onDelete('set null')]);
