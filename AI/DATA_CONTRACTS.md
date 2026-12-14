# Data Contracts, Units and Domain Invariants

## Registry enrollment from Guild Dossier

GET /roster-snapshots/registry-sync returns newest effective snapshot metadata and observed rows with matched/new/review state, existing member ID only for exact canonical match. POST reviewed:true,snapshotId,players (selected distinct new names) revalidates latest snapshot and identity conflicts under transaction locks, creates canonical member IDs with class/position and active status, records SNAPSHOT_IMPORT member_changes including source snapshot and row. No overwrite, status/rename inference, verified GR insertion or source mutation. Latest observed fields are presentation overlays only; absent profiles retained. Alias/case conflicts require manual reconciliation. No new tables.


## CSV source support

Member CSV uses native headers; League CSV first column Battlefield (MAIN/SUB, case-insensitive), then exact existing 15 headers. UTF-8 with optional BOM, comma delimiters, quoted fields and CRLF/LF; max 2 MiB, 1,000 member rows or 1,000 League rows per field and at most 2,000 total. CSV row refers to logical record index including header, not physical line when quoted newlines occur. Same numeric/identity/anomaly validation; no formula evaluation. Original bytes and extension retained; authenticated download returns correct format. Exact byte hash duplicates and League one-import-per-match constraint unchanged. Different encodings not semantic duplicates. No `.xls` support.


## Member snapshot reconciliation

member_snapshot_reviews stores append-only pair-scoped versioned JSONB resolutions {kind:new|left|rename,previous:string|null,current:string|null}, reviewer/time and snapshot FKs. GET/POST /roster-snapshots/:id/comparisons/:baselineId; POST expected version and one change (including clear). Server validates unmatched source names, chronological pair, one-to-one rename; unique pair/version prevents concurrent lost edits. Current minus baseline uses confirmed rename or exact name; zero/blank GR unknown for calculations, raw stays unchanged. No inferred new/left or global identity merge.


## Member export snapshots

One Members sheet with exact Id, Player, Lv., Class, Title, Gender, Position, Gear Score, Weekly, Weekly Contribution, Total Contribution headers and optional final Online Status column (ignored in analytics and parsed rows). Source bytes unchanged. Safe nonnegative integer/null numeric fields; Id and Player required and unique within source; exact normalized player names used for comparison, source Id not identity. Immutable member_workbook_imports stores bytes/hash/rows/metadata, optional capturedAt and notes, server-created upload time and officer. GET list paged, detail/download authenticated; POST reviewed multipart, CSRF, server parser, unique hash. Comparisons selected minus baseline, null if either missing; percent only for positive baseline. No canonical roster or weekly GR changes, no attendance inference.


## Whale-aware individual review (supersedes listing-only scope)

Separate transient peer-review exclusion defaults on for saved workbooks. The full immutable row set is filtered by marked exact guild/player pairs before individual peer aggregation, flags and contribution highlights. Listing/search/pagination do not restrict peers. Same-class/field/guild, self exclusion, 3 known peers, 75% coverage and existing thresholds remain. Marked subjects are not graded in exclusion mode; their source values remain visible if listing exclusion is off. All-player benchmark is explicitly selectable. While saved tags are unavailable, requested non-whale review is paused rather than silently using all players. Unsaved preview uses all-player peers. Class totals and composition unchanged.


## Whale tags

Separate league_whale_tags table with exact normalized guild/player pair unique, marked boolean, last updater and timestamp. GET /workbooks/:id/whales returns marked identities present in saved workbook; PATCH with field,row,marked validates source row against immutable workbook and derives identity server-side. Authenticated League staff may update with CSRF, last write wins. Same exact identity shares tag across fields/matches, no inferred rename/guild transfer. Unmarked is not evidence of spending status. UI listing filter is transient, default off. No metric/coverage or source mutation.


## Native export anomalies

Optional row.anomalies contains metric, raw (negative safe integer), suggested (unsigned estimate or null), action (exclude/recover). Source rows initially contain null for negatives. POST /workbooks context optionally includes decisions keyed by FIELD:row:metric; required exactly once for every detected anomaly. Server recalculates from original XLSX; no arbitrary numeric replacement. 200 anomaly maximum; invalid schema/formula/fraction/unsafe integer remain rejected. Damage/healing/Endure within signed int32 range eligible for possible recovery, not verified truth. Counts excluded only. Approved estimate enters calculations, excluded null does not. Source bytes, uploader/time and decisions immutable in existing JSONB; old rows unchanged. Old endpoint accepts clean exports, anomaly exports require new reviewed intake.


## Single-panel workbook intake

POST /api/management/league/workbooks accepts multipart workbook, reviewed=true and strict JSON context (new: opponentGuild, occurredAt, nullable stage/result, optional nullable notes; existing: matchId and optional nullable notes). Server parses workbook, confirms opponent, then inserts match if necessary and original bytes/rows/notes in one transaction. Unique source/match constraints unchanged. Notes are immutable import-level optional plain text, trimmed, max 2000 characters, null for absent/blank, visible to the same authorized guild staff as workbook records; attributed to uploader. Existing records remain null. No new screenshot input. Existing attachment endpoint remains compatible.


## Scoped review mode (supersedes default flags)

Low flags appear only after the officer selects one class and explicitly enables a relevant contribution metric, independent of display/sort metric. All-class browsing and review-off state produce none. Existing 30% deficit, same field/guild/class and coverage rules remain. No hardcoded role mapping; class alone does not prove battle assignment. No automatic disciplinary action.


## Contextual review prompts

Low-contribution flag is calculated only for the selected contribution metric, against same-class/same-field own-guild peers, excluding self. At least 30% below a positive peer average, 3 known peers and 75% coverage. Explicit zero may qualify; missing values, zero baselines, Deaths, Damage Taken and Monster cannot. A flag is a contextual human-review prompt, never a case, score or penalty. No persistence. Threshold is initial UI heuristic, not a validated performance standard.


## Player contribution highlights

Computed match-local display tags only. Compare the selected entry to same-class same-battlefield peers in the selected guild (own excludes self). Minimum 3 known peers and 75% known coverage. Positive contribution metrics: kills, assists, player/building damage, healing, revives, flag repairs, boss kills/damage. Thresholds +20% above average, +50% standout, 2× exceptional, calculated exactly using BigInt; displayed percentages/multipliers round down. Zero baseline with positive value is descriptive, not a tier of merit. Missing or insufficient data suppresses tag. Damage Taken, Deaths, Monster remain contextual/ungraded. These thresholds are UI heuristics, not validated game-performance scores.


## Native individual review

Individual review is read-only and scoped to a workbook. Cohorts match exact recorded job and battlefield; own-guild peer average excludes the selected identity in that field, other guild average includes only known values. Filters never change benchmark populations. Unknown values sort last. Combined shows distinct battlefield entries rather than unverified unique identities. No universal score, auto discipline, or historical identity inference.


## Native workbook persistence increment

`league_workbook_imports` owns an immutable source snapshot per existing match: original bytes, SHA-256, size, filename, uploader/time, and validated JSONB row array (field, guild, player, job, original row index, twelve safe integer/null metrics). PostgreSQL JSONB preserves exact individual safe integers; aggregate in BigInt. Source file survives screenshot cleanup. No identity inference or cross-source summation. File and rows saved in one INSERT; unique match and source hash reject concurrent duplicate imports. Metadata date/result comes from officer-created match, not the file. No replacement/deletion in this increment.


## December 2026 — Guild League native export (supersedes screenshot-only constraints)

Observed sample workbook has Main and Sub tabs with exact columns: Guild, Player, Job, Kill, Assist, Player Damage, Building Damage, Heal, Endure, Deaths, Revive, Monster, Flag Repair, Boss Kill, Boss Damage. Main may contain boss metrics; Sub building damage can be explicit zero. Do not apply old Sub-only strategy restriction to structured rows. User confirmed on 2026-12-07 that Endure means Damage Taken. Display Damage Taken in analytics and review while preserving the original Endure header and stored metric key. Monster semantics remain unverified. Damage Taken is cumulative, not mitigation or a standalone tank-quality score. All quantities are cumulative, not rates. Sample contains Unicode names, punctuation and damage greater than 32-bit integer. Accept only nonnegative exact integer metrics or blank/null, reject formula/error cells and unsafe numeric values. Use BIGINT/NUMERIC and decimal-string API representation for exact totals, with known-value coverage for averages. Snapshot raw guild/player/job, battlefield, sheet/row, batch/source hash, reviewer, event date, stage/result (not inferred), optional reviewed internal member mapping; external opponents have no member ID requirement. Reject duplicate keys (match, battlefield, guild, player identity) and repeat imports; preserve prior records and auditable corrections. Combined composition is battlefield-entry count, not distinct-player count; class share uses full selected-scope guild denominator.


This document describes domain rules; member/GR contracts are implemented, while Phase 3 checkpoint/case contracts are in a feature PR until merged.

## Cross-cutting conventions

- `member_id` is internal/stable; display name is mutable Unicode. Store aliases and unknown-mapping review state.
- Events have `event_id`, type, event occurrence timestamps (UTC), source screenshot IDs and import reviewer.
- `captured_at` (screenshot time), `event_at` (game event time) and `imported_at` (system time) are **distinct**.
- Source values and normalized numbers are stored together (`raw_display`, `normalized_value`, `normalization_precision` or approximation flag).
- Missing value is `NULL` (unknown), **not 0**. Zero only if the UI explicitly displays zero or reviewer verifies it.
- Use `BIGINT` or suitable NUMERIC types for enormous accumulated damage; avoid 32-bit integer overflow.
- Phase 3 private screenshot uploads store hash/file ID and seven-day-expiry metadata; bytes are deleted after retention while references persist. Filename-only references still do not prove stored binary evidence. A single screenshot is allowed to support many player rows; many screenshots can support one player row.
- One member's same-event/battlefield/team stats are consolidated, with per-tab provenance.

## Weekly GR

`weekly_member_snapshots(member_id, week_start, gear_rating_nullable, source_evidence_id, verified_at, correction_history)`.

- Reporting week start configured in Asia/Manila.
- New joiners get snapshot when first observed; unknown weeks do not auto-fill with latest.
- Class/build/role context may vary over time and should be preserved when available.
- In-game roster's **Rating** field requires confirmation before mapping to `gear_rating`.

## Mirror World

```json
{
  "event_type": "MIRROR_WORLD",
  "event_date": null,
  "boss_id": null,
  "duration_seconds": 900,
  "member_id": null,
  "rank": 1,
  "damage_raw": "18.8B",
  "total_damage_estimate": 18800000000,
  "average_dps_estimate": 20888888.89,
  "weekly_gr_snapshot_id": null,
  "review_status": "PENDING"
}
```

All nulls are awaiting actual reference data; example total is **approximate**. Boss attributes: race, size, element and element level. Rate is based on full 900 seconds unless an explicitly verified duration overrides it.

## Guild League

Per match: date, opponent, stage, result. Per battlefield: MAIN/SUB, team-wide participant/kills/objectives. Per player/battlefield/team: kills, assists, deaths, **total** player damage, **total** building damage, healing, damage taken, revives; Sub optionally minion-related count, flag repairs, boss finishers, boss damage.

Unique merge key concept: `(match_id, battlefield_id, team_side, member_id)`; external enemy participants may use a separate stable external identity strategy or nullable member ID with separate source-name key.

Merge DPS + Support/Strategy by identity, **never row index**. Unknown fields nullable. KDA ratio is derived only with known K/D/A, with zero-death convention explicit. Raw game tab label `DPS` must not change data's total-damage meaning.

## Guild Siege

Fields: event/member/guild position; kills, deaths, assists; damage taken, healing, **total damage**, `emperium_metric_raw` + parsed neutral numeric value, points. Don't rename the ambiguous emperium field until semantics confirmed. KDA with zero deaths should be labelled special rather than infinite.

## Attendance

Checkpoint keys: `(event_id, checkpoint: BEFORE|DURING|AFTER, captured_at, evidence_id)`.
Observation keys: `(checkpoint_id, member_id)` with status `ONLINE|OFFLINE|UNKNOWN`.

Officer-reviewed assessments can be `CONFIRMED_PARTICIPATED`, `LIKELY_PRESENT`, `LIKELY_ABSENT`, `NEEDS_REVIEW`; officer outcomes `EXCUSED|UNEXCUSED|RESOLVED` are separately recorded. Store rationale and reviewer. No screenshot absence inference.

## Officer action center

Case types: `ABSENCE_FOLLOWUP|AFK_REPORT|AWOL_REVIEW|GENERAL`. Case statuses: `OPEN|AWAITING_RESPONSE|IN_REVIEW|EXCUSED|UNEXCUSED|ESCALATED|RESOLVED`. Each comment has author, timestamp, privacy/visibility. Separately store member explanation and officer determination, each with source. Immutable audit log of case transitions and amendments.

## Import/export

- Each import batch has identity, source Sheet/screenshot, proposed diff, reviewer and committed record IDs.
- Dedupe screenshot by SHA-256 and import rows by event/member/context. Idempotent retry should not duplicate records.
- CSV/Sheets output escapes formula-leading text (`=`, `+`, `-`, `@`) to protect spreadsheet viewers.
- Public shared exports omit restricted officer notes/reasons and private Drive IDs by default.

## Mirror World Phase 4 manual-first implementation (feature branch)

- `mirror_world_bosses`: canonical human-created boss name; race/size/element/level initially nullable, never inferred.
- `mirror_world_sessions`: boss, actual start instant, optional rotation, validated 60–7200 seconds duration (900 default).
- `mirror_world_results`: unique (session,member), nullable rank, original screenshot damage string, NUMERIC(24,0) estimate text on API, approximation flag, source reference, optional private image ID, reviewer and version.
- `mirror_world_result_history`: append-only before/after, reason, officer identity and timestamp for corrections. No hard delete of reviewed results.
- Screenshot totals with `B/M/K/T` are rounded displays; DPS is a derived estimate, not an observed game value. Missing players/ranks are unknown, never zero. OCR remains candidate-only future work.

## Guild League reviewed capture — initial implemented contract (feature branch)

- `league_matches`: opponent guild (not opponent individual), occurred timestamp, optional stage/result. No invented result if unverified.
- `league_player_tab_results`: one authoritative reviewed row per (match, MAIN|SUB, DPS|SUPPORT|STRATEGY, stable guild member ID). `STRATEGY` is Sub-only; root `metrics` JSONB is strict-validated per tab. Unknown is null; zero is accepted only if explicitly reviewed.
- `DPS` stores `kills`, `assists`, `playerDamageRaw`, `buildingDamageRaw` (cumulative, **not** DPS/s). `SUPPORT` stores `deaths`, `revives`, `healingRaw`, `damageTakenRaw`. `STRATEGY` stores `minionMetricRaw` (label unverified), `flagRepairs`, `bossFinishers`, `bossDamageRaw`.
- K/M/B/T totals keep raw screenshots; API additionally exposes exact integer-normalized damage estimates for computed consolidated metrics (BigInt-to-string). The raw figures may be rounded by the game; do not claim precise DPS.
- `sourceReference`, optional private `evidenceUploadId`, reviewer, reviewedAt and optimistic version are stored per tab. Corrections are append-only snapshots with officer identity and reason.
- Only Aeternum roster members are supported in the initial editor; enemy players may not be matched to local guild records. Group results by match + battlefield + member ID, **never row position**.
- Missing screenshot rows are neither zero statistics nor attendance findings. OCR extraction and opponent-side performance need separate reviewed data contracts and benchmarks.

## Guild League screenshot batch proposal (development branch)

- Batch envelope `{battlefield,tab,sourceReference,evidenceUploadId?,reviewed:true,rows[]}` binds **one real match**, one battlefield, one screenshot tab, and one source to up to 50 selected row proposals. Each row must use a verified existing guild member ID, strict tab-specific metrics and `reviewed:true`; identities cannot repeat in the batch.
- Each reviewed row is inserted into `league_player_tab_results` in one transaction and protected by existing `(match_id,battlefield,tab,member_id)` uniqueness. Validation/duplicate failures do not partially save; a previously uploaded temporary image may remain until seven-day retention cleanup.
- User-selected battlefield/tab and exact match context are mandatory. Source screenshot ranking/order is never a merge key. Unrecognized/cropped rows may remain absent; zero is only explicit verified zero. Screenshot bytes are not auto-uploaded for OCR.

Guild Dossier overview reuses GET /roster-snapshots/registry-sync with additive snapshot.uploader and entries[].combatRole. Combat role returned only for exact unambiguous matched profiles with no status warning, else null. Client aggregates latest snapshot rows, exact positive GR total and floor average (null when no known score), class counts including unknown, top ten by GR, explicit Tank/DPS/Healer/Support/Flex and unassigned. No attendance or readiness estimates.

## December 8 — member performance profile

Replace active manual weekly GR UI with current matched Dossier GR and read-only saved League history. Keep weekly GR tables/endpoints/audit data. GET /api/management/league/member-performance/:memberId returns exact current NFC canonical Aeternum name, latest 200 matching saved workbooks, per-field source entry, match context and own/rival same-class same-field peer totals as decimal strings, both current-whale-excluded and all-player cohorts. No raw workbook or unrelated rows in response. Main/Sub separate; totals exact, averages known-only, zeros included, absent/unknown excluded, reviewed estimates indicated. Trend chart metric selector with own/rival benchmarks, individual match details, no DPS inference, no auto alias linking. Mirror World placeholder pending ingestion redesign. No migration or dependencies; API restart/frontend required. Tests added, CI/live acceptance pending.

## December 8 — centralized whale designation

PR30 merged, feature CI passed, production deployment not yet verified. Move designation controls to Member Registry. GET /api/management/league/registry-whales returns marked Aeternum identities; PATCH /registry-whales/:memberId with strict marked boolean resolves exact current canonical name under row lock and writes existing league_whale_tags with actor/time and CSRF. Can mark before a League appearance. Registry filter and label use the shared exact-name designation. Rival Whale Tags panel in Registry selects saved match and uses existing source-row PATCH for opponents. League reviewer displays read-only tags and retains both exclusion controls; legacy endpoint retained for compatibility. No automatic rename carryover, source changes, new tables or dependencies. No inferred spending status; unmarked means not marked. CI and browser acceptance pending.

## December 8 — Mirror World boss presets

User-supplied in-game boss panels confirm Eddga Fire/Brute/Large Lv100; Orc Lord Earth/Demi-Human/Large Lv80; Dracula Shadow/Demon/Large Lv120; Orc Hero Earth/Demi-Human/Large Lv80; Goblin Leader Wind/Demi-Human/Medium Lv60; Drake Undead/Undead/Medium Lv60; Baphomet Shadow/Demon/Large Lv120; Amon Ra Earth/Demi-Human/Large Lv100. Monster level reference only, elemental level unknown. GET /api/management/mirror-world/boss-presets returns source metadata and matching status; explicit reviewer-only CSRF-protected POST reviewed:true installs missing records and fills null attributes on unambiguous nonconflicting existing bosses in a transaction, with actor/version/history on edits. Amon Ra/Amon-ra are known spelling variants; no automatic merging. No existing non-null values or sessions changed. User suspects event duration 600s rather than 900s; tentative new UI default 600s, editable, API legacy default unchanged. Total damage primary, duration-based DPS secondary; duration confirmation and real leaderboard extraction benchmark pending. No new migration or dependencies, no image assets committed. PR31 production verified. CI and browser acceptance pending for presets.

## December 8 — MW-02 consolidated screenshot review

PR32 merged at df4ad15; deployment not yet verified. Multi-source intake for existing Mirror World sessions: up to 30 PNG/JPEG/WebP or manual source pages, 5 MiB/image and 75 MiB aggregate; exact-byte SHA-256 duplicate prevention in browser batch, sequential same-origin English Tesseract; editable source-specific text, manual candidates, stable source page keys, per-row source evidence, full-batch overlap warnings, explicit selected-row approval, paginated consolidated review. Do not auto-merge repeated identities or ranks; retain gaps and raw damage strings. Existing batch API now accepts up to 200 rows with authenticated/CSRF-protected route-specific 128 KiB JSON parser (other routes retain 32 KiB). Transaction serializes batch writers for same session and rejects existing member/rank overlap, validates evidence IDs, inserts atomically. Legacy manual writes keep existing semantics; no new rank uniqueness constraint. Private evidence uploads remain separate (5 MiB, 30/hour shared limit, 250 MiB quota, 7-day retention); retry in same screen reuses uploaded IDs, abandoned uploads expire normally. Source rows remain stable member UUIDs. No new dependency, schema migration or paid OCR. Real leaderboard benchmark/region calibration, permanent evidence policy, same-boss analytics and player integration remain pending. Synthetic tests added; CI/live acceptance pending.

## December 8 — officer onboarding credentials

PR33 merged at de724fc; deployment not verified. Existing mustChangePassword server gate retained. Leader create/reset accepts omitted temporaryPassword to generate 192-bit random base64url credential; plaintext returned only in successful authorized no-store issuance response, never persisted/logged or listed. Legacy caller-supplied password remains accepted (create ID response, reset 204). UI generates by default, masks/reveals/copies once, clears on dismissal, labels password setup pending, no own reset/disable control. First-login and voluntary change confirm new password, require existing password (12–128 new), reject reuse of current credential, rate limit, replace sessions atomically. Login/change lock account row and revalidate observed hash/active status, change revalidates session; reset invalidates prior sessions. No new schema/dependencies; temporary credential has no time expiry and becomes invalid upon change/reset/disable. Auth integration tests cover generated credential, management gate, reuse rejection, revocation and reset. CI and browser acceptance pending.

## December 8 — approved PvE/PvP intelligence direction

Owner approves separate PvE and PvP evaluation. GL-INT-01 first increment: member-performance entries add allRanks/nonWhaleRanks per metric with guild/class {rank,known,entries}, exact match/field and recorded class, competition rank, positive subject values only, known zero in denominator, missing omitted, Deaths/Monster context only. Current whale tags, independent ranking filter. Member profile displays selected match ranking and local contribution focus (not persisted role or grade), all metrics on demand, no composite score. API restart and frontend build required, no migration/dependency. Tests added, CI/live acceptance pending. Remaining approved direction: MW-02A real screenshot benchmark (samples needed), MW-02B integrated extraction studio, MW-02C reviewed CSV/XLSX exchange; MW-03 historical applicable Dossier GR/class with provenance, 600s standard new sessions preserving historical durations, case-insensitive m/b, CP=damage/GR (boss-specific), average DPS=damage/duration, comparable same-session/class GR ±20% median CP, minimum 3 other eligible peers, no missing/zero GR inference, whale toggle and configurable support classes/individual overrides, independent leaderboard filters, descriptive efficiency thresholds pending calibration; MW-04 PvE damage/CP ranks and profile progression; GL-INT-02–06 role highlights, applicable historical GR, validated derived metrics, rank history and configurable criteria. No universal PvP score, no automatic discipline. Actual screenshot calibration and historical GR identity association remain prerequisites.

## December 8 — MW-03A/B historical gear context and Character Power

Add nullable mirror_world_results.gear_context JSONB (legacy NULL); new reviewed writes freeze latest explicitly captured Dossier snapshot at or before session start, exact unambiguous canonical match via existing registry reconciliation (no alias inference, no current fallback, no older per-member fallback). Context includes snapshot ID, capture timestamp, source row/name, known positive Gear Score, observed class, missing reason. Historical capture is an observation, not proof of gear worn. Same-member damage corrections preserve context; member identity correction recomputes context and audits before/after. No automatic backfill; reviewed historical association/repair planned separately. Change new session API and DB defaults to 600 seconds, preserve existing durations and explicit overrides. CP=damage/GR exact decimal string, null if unknown/zero; average DPS uses recorded duration; lowercase m/b already parsed, tests added. Leaderboard columns class, GR, raw/normalized damage, avg DPS, CP, source details and correction. Additive migration 0012; backup/migrate/API restart/frontend deployment required. No new dependencies. Filters, benchmarks, support settings, rankings, profile integration and reviewed legacy context repair remain separate. CI and browser acceptance pending.

## December 8 — MW-03C/D Character Power benchmarks

Add append-only shared current benchmark policy (0013), versioned officer/leader-only CSRF PUT with optimistic version and actor/time; clerk reads. Defaults ±20% GR, minimum 3 other peers, no predesignated support classes/overrides. Officer can mark exact observed classes and UUID individual support/damage override (wins over class), configure range 5–40 and minimum 3–10. Current policy and exact current Aeternum whale names apply retrospectively to display, not stored evaluations; no source changes. Session detail returns both all/non-whale evaluations, default exclude on UI. Same session and frozen class, positive GR, known damage incl zero, no self/support or excluded whales; exact rational median CP, null if insufficient peers or median zero, decimal efficiency and exact threshold checks (150/120/100/80). No automatic discipline. 500-row detail cap detects overflow and pauses benchmark. Shared policy settings available within selected session; classes from recorded session plus retained designations, overrides outside session retained. Synthetic unit and API permissions/version tests added; CI/live pending. Migration, backup, API restart, frontend required; no dependencies. MW-03E filters/ranks, reviewed historical context repair, MW-04 profile and OCR calibration/exchange pending.

## December 8 — MW-03E leaderboard filters and rankings

Session detail adds allRanks/nonWhaleRanks per reviewed result: damage and CP guild/class buckets {rank,known,entries}; class null when historic class missing. Exact BigInt ratio competition ranking, positive values only earn rank, known zeros included in coverage, unknown CP omitted, support remains descriptively ranked, current exact-name whale tags control separate rank pools. Original screenshot rank unchanged. Both rank pools paused on >500 result truncation. Default leaderboard damage descending, search/class/sort, advanced GR bounds/availability, whale/support visibility, efficiency status, page size 25, reset on session switch; independent ranking whale toggle default excluded, benchmark exclusion unchanged; filters never affect pool or totals. DPS sort same as damage in a fixed session, efficiency sorts displayed two-decimal values, CP sorts exact ratio. No schema/dependencies; API restart and frontend rebuild required. Synthetic rank/filter/API tests added, CI/live pending. MW-04 profile and historical context review, MW-02A real screenshot calibration/exchange remain pending.

## December 8 — batched intelligence follow-up (MW-04, GL-INT-02/05, historical context review)

Member profile Overview shows latest reviewed Mirror World CP, GR, DPS, damage and session guild/class ranks plus latest exact-name League contribution ranks for Main/Sub separately; current registry role selects relevant PvP highlights, not historical role inference. Mirror profile stable UUID GET /member-performance/:memberId optional bossId and limit 1–40 (default 20); subject-only response, full same-session peer/rank pools, >500 pauses ranks/efficiency, current whale and benchmark policy, same-boss history table. League member history adds optional limit 1–200; default unchanged, rank history per metric/field. Historical GR repair officer-only GET/POST /sessions/:id/gear-review previews only unlinked missing observations, exact applicable dated source, explicit selected up to 200, reason, version/snapshot/source-row check, atomic update/audit. No overwrite linked context, raw damage or duration. No migration/dependencies. Tests added; CI/live pending. Historical charts/derived metrics and structured exchange can follow; real OCR calibration needs samples. Correctness rule now uses actual recorded duration, standard 600s (old 900s records unchanged).

## December 8 — MW-02B/C structured extraction exchange

Extend existing local screenshot review as Screenshot Extraction Studio; selected reviewed nonconflicting candidates export CSV/XLSX with exact five-column Session ID, Player, Rank, Displayed Damage, Source Reference, canonical selected name and raw m/b text. CSV formula-like text escaped reversibly; XLSX plain cells only. Template available for active session; strict 200 rows, 2 MiB, session ID check, no formulas, bounded browser ZIP inspection and actual streamed expansion before XLSX parse. Imported workbook becomes one local candidate source with per-row original reference plus import filename/row (255 char cap); no original workbook bytes or implied evidence ID persisted, new review required and same existing atomic server batch validation. Direct screenshot save still retains private evidence uploads, not equivalent to spreadsheet provenance. Export does not save. Real screenshot OCR benchmark and region calibration remain blocked on original images; no OCR accuracy claim. No dependencies/schema. Tests added; CI/live acceptance pending.

## December 8 — progression and contextual ratios in the same review batch

Add same-boss CP/DPS/GR and guild rank charts (gaps for unknown values, rank #1 at top), PvP metric/field rank trend, current assigned role initial contribution focus, KDA/damage-per-kill/damage-taken-per-death plus player/healing/building/revive shares of all known same-guild same-field totals with coverage. Exact decimal BigInt calculations, zero denominators null, no kill participation assumption, no composite score. New authenticated historical repair/profile integration fixture and spreadsheet tests. GL-INT-03 historical PvP GR linkage and GL-INT-06 configurable evaluation rules still pending; OCR region calibration requires genuine sample images. No migration in this batch, previous 0012/0013 must be applied if not deployed.

## December 8 — intake reliability and safe session removal

Mirror sheets accept unique known headers in any order, required Player/Rank/Displayed Damage, optional Session ID/Source Reference; rank cell may be blank, damage must validate. Nonblank session ID must equal selected session. Missing source is generated from actual import filename + logical row; no implied screenshot evidence. Single sheet, max 200 data rows, 2 MiB, formulas prohibited. Existing five-column exports retained. Identical matched member + rank + displayed damage (case/space normalized) can select one source representative; saved matches excluded, conflicts not auto-overwritten. DELETE /api/management/mirror-world/sessions/:id requires authenticated GUILD_LEADER, CSRF, {confirmed:true, reason:5–1000 characters, expectedResults:0–500}. Session lock serializes archive with result writers; changed count returns 409, archived/missing 404. Migration 0014 nullable archived_at/by/reason; active views, history endpoints and new writes exclude archived sessions. Existing DB rows/history/evidence references retained; no restore UI yet.

## December 8 — membership lifecycle and encounter review

PATCH /api/management/members/:id/membership requires {version,status,effectiveOn,reason,confirmed:true}, authenticated Officer or Guild Leader and CSRF. Effective Manila date is first full day of new status, cannot precede join date or previously confirmed transition. REMOVED and reinstatement from REMOVED are leader-only. Append MEMBERSHIP_CHANGED to member_changes; no new schema. Mirror roster-index?sessionId=UUID exposes eligible/excluded/review; new results and identity-changing corrections revalidate membership under member row locks. Historical uncertainty requires explicit membershipReviewed acknowledgement. Existing results remain unchanged.

## Strategic roster plans (0015)

GET/POST /api/management/roster-plans; GET/PUT/DELETE /:id; GET /member-pool?sessionId=UUID. Authenticated ready officer accounts; mutations CSRF, Officer/Guild Leader except archival leader-only. Clerk read-only. POST/PUT bounded 96 KiB JSON; PUT expected version required. Draft fields name, eventOn Manila date, mainCapacity/subCapacity, parties[{id,name,field MAIN/SUB/RESERVE,raid nullable (Main only),capacity,memberIds,leaderId nullable}]. UUID member identity, unique (plan_id,member_id), composite plan/party FK, leader must belong to party, confirmed current statuses ACTIVE/INACTIVE/ON_LEAVE, absent/LEFT/REMOVED excluded on save. No availability inferred. Full replacement transaction with appended revision snapshot; stale version returns 409; archive requires version/reason/confirmed and leaves assignments/history. Member pool bounded 1000, alias index 10000, latest 100 sessions, GR latest exact Dossier observation (capture or upload date disclosed); CP from a single selected nonarchived Mirror session and stored encounter GR, decimal string, missing null. Draft copy does not publish or store attendance. No new dependencies.

## ORG-01B — Planner League data

GET /api/management/roster-plans/member-pool accepts optional matchId and sessionId UUIDs. Response extends existing pool with matches (latest 100 with reviewed export or screenshot results), match nullable, leagueSource WORKBOOK/SCREENSHOT/null, leagueTruncated flag and members[].league array of {field MAIN/SUB,job nullable observed workbook class,metrics map of nonnegative decimal integer strings or null,estimated metric keys}. Metrics: Kill, Assist, Player Damage, Building Damage, Heal, Endure, Deaths, Revive, Flag Repair, Boss Kill, Boss Damage. Unverified screenshot Monster heading omitted. Workbook takes whole-match precedence, no screenshot blending. Exact own-guild current names only and collision checks; screenshot identity canonical UUID. Screenshot amounts marked estimates; reviewed workbook recovered values marked estimates. No default Mirror session, explicit sessionId required for CP. Missing matches/encounters outside selectable list return 404. Screenshot scan bounded at 3000 rows; over-limit data unavailable, no misleading partial scan. Membership and save/clone/export semantics unchanged.

## INT-02 — Opponent intelligence read model

GET /api/management/league/opponents strict offset 0–100000; up to 50 exact metadata guild labels with saved workbook count and latest occurredAt, hasMore. GET /opponent-dossier strict guild 1–128 chars, limit 1–20 default 20; rejects Aeternum and absent workbook guilds. Inherits authentication, readiness and no-store from League routes. Returns selected guild, truncation, observedPlayers, returningPlayers, result counts, encounter metadata/source IDs, per-field entry counts, unique observed names, latest class composition and capped 200 name summaries including latest recorded classes/fields and per-field encounter counts. No writes or identity linkage. Date ordering by occurredAt and workbook ID; exact source guild after NFC normalization; no cross-source combination. Match result null remains unknown.

## INT-02B.1 — Opponent registry foundation (0016)

Additive migration 0016 creates opponent_guilds (UUID, unique exact source_label, nullable server_name, created_at) and opponent_encounter_links (workbook_id primary key/FK, guild_id FK, observed_label, created_at). Both foreign keys restrict deletion. A label is a provisional identity in the existing unknown-server League dataset, not a globally verified guild identity; server remains NULL in this batch. Same-label cross-server resolution, aliases, audited identity changes and manual scouting require later explicit design. Do not derive identities from case folding or fuzzy matches. Original workbook rows and match metadata remain authoritative; link carries source label for provenance, not a second copy of combat metrics.

No API routes, writer, automatic population, update, archive or retention policy change in this batch. Existing workbook import and dossier queries unchanged. The read-only preview CLI uses repeatable-read read-only transaction, 50-record keyset pages, 5,000 source cap with explicit incomplete state and 15-second statement timeout. It projects only guild/field pairs and row counts, never workbook bytes or player metrics. Exact NFC metadata and source guild pairs for both fields required; invalid metadata, malformed/incomplete rows or mismatches are reported as review counts. Exact repeated labels are candidates, case variants flagged as potential conflicts (not a complete alias detector). Aggregate output only, no guild/player names. Exit 0 for complete preview with no flags, 2 for review/incomplete, 1 for failure. Candidate does not mean approved. No writes. Preview does not require migration 0016 to exist; use source tables only. Backfill and enrichment are subsequent batches with explicit reconciliation and transactional tests.

## INT-02B.2 — Reviewed source enrichment and historical backfill

Reviewed workbook saves retain existing authentication, readiness, CSRF and role access; after server reparse and review validation, the existing transaction takes a shared registry advisory transaction lock (182504,20261209), saves the match/workbook, and creates or reuses an exact provisional source-label identity and one provenance link. Response adds opponentIntelligence.status LINKED, ALREADY_LINKED or REVIEW_REQUIRED. Invalid source classification, case variants across saved sources/registry, or a known server that cannot be verified leave the source saved but unlinked; UI discloses review required. Case check is a conservative signal, not exhaustive alias detection. No changes to existing linked identities or historical metrics. Unexpected database failures roll back the entire save. Existing read routes unchanged. No additional schema migration.

The backfill CLI (apps/api/src/cli/backfill-opponent-registry.ts or built dist/cli/backfill-opponent-registry.js) defaults to read-only and reports aggregate eligibility and a SHA-256 digest of ordered source IDs, source hashes, metadata/counts and classification. --apply=<reviewed digest> recomputes under the same cooperative registry lock and refuses truncated, flagged or changed sources. All candidate links are written in one transaction, reusing exact IDs and existing consistent links; registry conflicts abort the entire backfill. Same digest may be replayed idempotently while sources remain unchanged. No source rows/bytes or player metrics are changed. Preview limits remain 50 per page/5000 total, 15-second statement and 5-second lock timeout for CLI. The digest binds source classification, not an independently verified human identity or complete registry-state snapshot. Apply requires migration 0016, a backup, explicit operator approval and the updated writer deployed (no concurrent legacy/other noncooperating writes). No names or source bytes in CLI output. Alias/server corrections and flagged-source review UI remain separate increments; existing retention/archive policies unchanged.

## INT-02B.3 — Persistent opponent registry read model

New authenticated, ready, no-store GET routes under /api/management/league/opponent-registry: directory, /unlinked, /:id, /:id/encounters and /:id/players. Strict UUID, bounded offset 0–100000, trimmed search up to 128 chars where applicable; pages of 25 with hasMore, stable tie-breaks and literal case-insensitive substring search (search is not identity matching). Directory returns UUID, exact provisional label, nullable server, consistently linked encounter count and first/last seen; coverage is global saved workbook count, physical links, unlinked and inconsistent label links. Inconsistent labels are excluded from profile counts; unlinked includes both pending backfill and unresolved sources, not proof of identity conflict. Profile counts all consistently linked encounters, W/L/D and unknown from Aeternum perspective, distinct exact observed names, names seen in multiple encounters and latest composition. Encounter history includes source workbook/match IDs, event time, stage/result, field-entry counts and unique names. Player summaries include first/last seen, distinct encounter count, distinct Main/Sub encounter counts (can overlap), latest encounter classes and fields. No verified global opponent person identity. No combat metric duplication or raw workbook bytes/rows returned. Match/guild/source label equality is exact. Reads use repeatable-read read-only transactions, 8-second per-statement timeout and JSON expansion bounded by native 2000-row source maximum; no silent latest-20/200-name cap. Large histories can hit timeout, returning an error rather than an incomplete successful response. Offset pages reflect current data, not a frozen multi-request snapshot. Original INT-02 endpoints unchanged. No new mutation, permission or schema change; clerk read access inherited from existing League access. Current membership, server when unknown, GR/build and alias reconciliation remain unknown or deferred.

## ORG-02.1 — Tactical board coordinates

Transient local state: battlefield MAIN (map 30020) or SUB (map 30021); each square map uses normalized top-left x/y [0,1], independent of browser dimensions. Viewport {x,y,size} is clamped inside map with size 0.125–1; grid reference A–P/1–16 is UI convention, not official game coordinates. Grid and map source are independent from viewport; no server contract, storage or strategy object persistence yet. Supplied map copies verified locally by SHA-256 and byte size; no image bytes committed/uploaded. No inferred sides or positions. Subsequent drawing/token contracts require validated bounded objects, party references and reviewed save/version policy.

## ORG-02.2 — Local tactical annotations

Each board maintains its own transient immutable history of vector annotations. Discriminated kind: pen (points), line/arrow/rectangle/ellipse (start/end), text/marker (anchor and plain text); UUID, fixed palette and stroke width accompany each. Coordinates are normalized top-left map coordinates, independent of viewport; movement clamps control points to map, not the entire rendered text/stroke extent. Maximum 150 annotations per board, 512 sampled points per pen stroke, 80 UTF-16 code units per label, 40 undo steps; new edits discard redo history. Pointer cancellation discards pending gestures; one completed stroke/shape/drag is one undo step. No storage, API, shared save or export contract yet. No user-supplied markup. Text is rendered as React text. Map bytes remain local and separate from annotations.

## ORG-02.3 — Local party deployment references

A tactical workspace loads one existing active roster formation using the existing authenticated GET list/detail endpoints. Source identity is formation UUID and version; Main/Sub share that source but use independent local annotation histories. A party token adds kind 'party', unique board object UUID, partyId, normalized anchor at {x,y}, fixed palette/width fields. No member records are embedded in tokens. Only matching MAIN or SUB parties can be placed, never reserves; one token per party per matching board, reposition reuses object ID. All objects share the 150-per-board limit and 40-step undo history. Token anchor is clamped to map; rendered card may extend beyond edge. Party labels/fill/raid derive from loaded formation; member details derive from existing loaded Member Registry, not historical class/role or GR evidence. Missing/noncurrent members are surfaced as warnings. Overlap count is advisory using 0.10×0.05 map-relative card extents. Changing formation ID/version requires confirmation when either history contains tokens; remove all placements and reset affected histories, preserving present non-party annotations. Same source version retains placements. Source is a snapshot, not live synchronization. No saved tactical strategies, upload or mutation contract yet.

## ORG-02.4 — Persistent tactical strategy revisions

Migration 0017 adds tactical_strategy_revisions: revision row UUID, strategy UUID, positive API-controlled integer version, name (80), context (500), nullable immutable formation_revision_id FK to roster_plan_history.id, JSONB boards, nullable actor FK and createdAt. Unique (strategy_id,version). Append-only application writes; no update/delete API. GET /api/management/tactical-strategies (latest per ID), /:id/revisions (metadata history), /:id?version=N (exact or latest detail); list pages 25, offset 0–100000, no board bytes in summaries. POST creates v1; PUT /:id with expected version appends next, advisory transaction lock and unique constraint prevent concurrent overwrite. Authentication, readiness, no-store reads, origin/CSRF and reviewer-only writes, rate limit 60/15min, authenticated 768 KiB JSON parser. Server verifies exact current nonarchived roster version under shared row lock, resolves existing CREATED/UPDATED history snapshot, validates plan structure and token party UUID/field, excludes reserves. Optional null source only if no tokens. Historical reads resolve original roster revision; sourceCurrent false if changed/archived; save requires current active source, no automatic remapping. Name/context plain text; both MAIN/SUB contain grid boolean and bounded vector objects; 150 per board, 512 points per pen, 10000 total freehand points, unique object IDs and party references across boards, finite normalized coordinates [0,1], fixed colors/widths, strict types and unknown-key rejection. Client rounds coordinates to six decimals on save without dropping points. Artwork, undo/redo stacks, viewports and member detail snapshots are not persisted. Member details remain current loaded registry values with missing/noncurrent warning, not frozen performance evidence. No new public access or publication. Runtime new-table grants should be SELECT/INSERT only; existing roster/history read access required.

## ORG-02.5 — Briefing and local neutral diagram export

Presentation is a read-only modal over the current local draft or opened strategy revision; original editor remains mounted and inert. Main/Sub switches and grid/drawings/party/artwork toggles affect only the modal. Display revision/draft state, known source staleness, formation version/date, commander context and deployment coverage (plans, not attendance). Optional native browser fullscreen; full-viewport modal fallback. No persistence, new API or schema. Explicit officer-only UI export requires a saved unchanged revision; historical revision/source warning retained. PNG 1240×1420 contains selected field, name/revision/formation version, source and layer status, and the visible vector layers against neutral background. No game map images, separate member list, raw JSON or network request. User-authored names/annotations can still contain private details; confirm authorized sharing before download. Export is not a DRM/security boundary for readable data. Native SVG serialization removes image elements, rejects unsupported nodes/linked attributes, and rasterizes locally; verify browser CSP, Unicode rendering and download in UAT. No export when unmounted during processing.

## Roster officer feedback — ordering and publication

Existing roster assignment ordinal persists the order of memberIds; reorder within one party preserves identity, membership, capacity and leaderId. Cross-party move remains subject to existing capacity/eligibility checks; no automatic swap. Gypsy presentation uses existing Dancer artwork and class accent only, never changes stored class labels. Sub grid is capped at four columns with responsive container breakpoints. Publish roster is an explicit officer-side PNG download from a clean saved formation; refresh member pool and reopen exact current plan version before preview; block truncated coverage or former/missing assigned members. Preview is a point-in-time snapshot, no publishing state or external sharing API. Pages contain up to three rows of four party cards, Main grouped by raid, Sub/Reserve separately, original member sequence and leader label, open slots, names/classes and optional GR (off by default, with source date and known range). No inferred attendance, private notes, combat metrics or game artwork. Browser-only raster rendering; no persisted exports or new server contract.

## Default tactical map assets

GET /api/management/battlefield-maps/:id accepts only 30020 and 30021 after existing authentication/readiness guards. Exact size, WebP signature and SHA-256 checked server-side; no-store same-origin WebP response; unknown/missing/invalid assets 404. Bounded file reads from root-managed directory, never arbitrary file paths. Client independently checks exact bytes before rendering. No database changes or new strategy fields. Map mode is transient UI state only; exports still omit image nodes. Internal use rights must be confirmed before operator installs either file.

## ROSTER_EDITOR authorization contract

Role is stored in existing officer_accounts.role varchar(24); no schema change. Login/me/password change return new role. Guild Leader provisioning accepts ROSTER_EDITOR, existing first-login password requirement, audit and disable/revoke semantics unchanged. Restricted session may GET /api/management/roster-plans, /member-pool, /:uuid and allowlisted job-icons filename routes; POST roster-plans and PUT roster-plans/:uuid only. Other management methods/paths (including archive and future endpoints) return 403, before route handlers; anonymous session 401. Management authentication is now checked centrally before module handlers; existing CSRF, readiness, validation and optimistic concurrency remain. Planning member-pool response intentionally retains existing roster details, historical planning metrics and source context. No raw workbooks, case notes, evidence or tactical strategy access. Reviewer checks require Guild Leader/Officer explicitly; disciplinary assignees exclude restricted accounts.

## Account roster scope (0018)
`officer_accounts.roster_scope` varchar(8) NOT NULL DEFAULT ALL. Valid API values ALL/MAIN/SUB; only ROSTER_EDITOR can have non-ALL. Existing account access preserved. PUT /api/officers/:id/access requires role, rosterScope, expectedRole, expectedRosterScope, leader session and CSRF. Stale expected values return 409; audit action stores before/after role/scope and sessions are revoked on change. Scoped plan writes require an existing revision and unchanged name, event date, capacities and all protected parties, including member ordering. Plan history remains append-only.
