# Implementation Backlog

## Shared native export increment

- [ ] GL-01b: reviewed save and original download, immutable match-scoped row snapshots, server reparse, shared history; CI/live validation pending.
- [ ] GL-01c: audited replacements, identity mapping and cross-match analytics; not part of first persistence slice.


## December 7 — active release increments

- [x] GL-01a / GL-03 browser-only lineup preview merged in PR #12; CI passed. Live acceptance pending.
- [ ] GL-04 class performance preview implemented on next branch; CI and live acceptance pending.
- [ ] GL-01b persistent match import remains the next backend milestone. No new migration in current preview increments.
- Release policy: basic typecheck/build, user-operated incremental deploy, co-reviewer acceptance on live site. Existing schema prerequisites still apply. Do not wait for full v2 roadmap.


## Aeternum 2.0 — active priorities (2026-12-07)

- [ ] V2-00: reconcile running deployment, verify backups/restore and host resources; retain deployment approval gate.
- [ ] GL-01a: browser-only XLSX preview, strict headers and rows, local analysis; verify CI and real sample browser acceptance.
- [ ] GL-01b/02: reviewed persistent importer, additive match/guild/participant/source schema, API validation, exact totals, duplicate detection, transactional audit, legacy reconciliation.
- [ ] GL-03: lineup comparison with battlefield selector, counts/share, guild sides, class filter/order; verify real export.
- [ ] GL-04: class metric comparisons, total/average, coverage and zero/missing distinctions.
- [ ] GL-05: persistent per-officer layout, metric choices and ordering.
- [ ] UX-01: responsive command center, simple officer workflows, searchable rosters and class label/icon registry (license gate).
- [ ] PLAN-01: manual team planner, configurable capacities, conflict checks, reserves, draft/final and sanitized sharing.
- [ ] P1: member access design, event calendar/LOA, Discord and historical opponent intelligence.
- [ ] Release: green CI, browser acceptance with private sample, verified backup/restore, additive migration rehearsal, host preflight and user-approved deploy/rollback.


Use this as a working checklist; update checkboxes only after tests/verification. All work is **not started** unless explicitly checked.

## Verified existing baseline (not the target backend)
- [x] React/Vite/TypeScript browser-based CRUD prototype committed (Members, Gear, Events, Attendance, Performance, Evidence).
- [x] ExcelJS import/export and localStorage/IndexedDB behavior implemented in the prototype.
- [x] Root AGENTS / North Star / AI folder committed; GitHub read/write verified with a commit.
- [x] Verify initial Yarn foundation typecheck/build/migration and API readiness in PR #1 CI.

## P0 — Planning cleanup (local work; no VPS changes)
- [x] Update North Star from October 2026 to November 2026, including the future Team Planner and deferred ideas.
- [ ] Confirm roster `Rating` vs GR and weekly reporting reset.
- [ ] Agree officer/member permissions and private export rules.
- [ ] Baseline code/test readiness, then choose incremental backend integration rather than a destructive rewrite.

## P1 — Local backend foundation
- [x] Verify CI's immutable install, migration run and API readiness smoke test for merged PR #1 (local developer setup still needs verification).
- [x] Create Yarn 4 workspace foundation, lockfile, local PostgreSQL Compose definition, API health/readiness scaffold and initial generated Drizzle migration (PR #1 merged).
- [ ] Preserve/reuse working React components as applicable; introduce Tailwind/shadcn only after checking existing behavior.
- [ ] Initialize Express/TS, health endpoint and Zod validation.
- [ ] Local Docker Compose with isolated PostgreSQL + Drizzle/SQL migrations, no public DB port.
- [x] Officer-only authentication merged in PR #2: Argon2id hashes, server-side sessions, bootstrap Leader, Leader-managed accounts, strict origin checks, login tests and audit events.
- [ ] Design per-module permission policy before exposing Member Action Center reasons or exports.
- [x] PR #3 merged: authenticated server-backed roster CRUD, optimistic locking, aliases and GR correction history.
- [x] PR #3 merged: reviewed, one-time legacy roster-only import (manual browser testing still needed before actual imports).
- [ ] Migrate other browser data (Gear/Events/Attendance/Performance/Evidence) through separately designed, reviewed flows; no silent import or cross-member mapping.
- [ ] GitHub Actions lint/typecheck/test and reproducible build.

## P2 — Member roster + weekly GR
- [ ] Unicode member identities, aliases, join/leave history, class and role.
- [ ] Weekly GR snapshot: import proposal, reviewer approval, source evidence, correction history.
- [ ] GR trend and new-versus-established member analysis.
- [ ] Enforce missing/unverified GR as NULL, not a copied or assumed value.

## P3 — Attendance / Member Action Center

**PR #4 merged; code exists but production/role-based browser acceptance is still unverified.** The older unchecked checklist items below require runtime confirmation before being marked complete.
- [ ] Check deployed commit and 0003 migration, private directory, Multer limits/content signatures, 401/403/410 file behavior and hourly systemd cleanup timer. No unapproved bastion changes.
- [ ] Run officer/clerk browser acceptance, verify confidential reasons/assessments are role-restricted and no availability signal is interpreted as participation.

- [ ] Phase 3 PR: BEFORE / DURING / AFTER checkpoint references and explicit reviewed ONLINE/OFFLINE/UNKNOWN observations; migration/tests pending.
- [ ] Phase 3: multiple screenshot references per phase, coverage labels; unknown ≠ offline and online ≠ participation.
- [ ] Add 7-day local image retention with private authenticated viewing, size/format limits, content signature validation, hourly cleanup timer and expiry state.
- [ ] Phase 3 PR: evidence-constrained participation assessment and officer confirmation; tests pending.
- [ ] Phase 3 PR: distinct member reports and officer notes with source/time and immutable audit.
- [ ] Phase 3 PR: manually initiated AFK/AWOL follow-up queue, audit, officer-only access and manual handover.
- [ ] Attendance review and private export authorization tests.

## P3.5 — Class icons and visual design (approved future work; not implemented)
- [ ] Verify the 38 reference class labels against actual TNW naming and expansions; support aliases and unknown classes.
- [ ] Verify WebP icon redistribution/licensing; otherwise use original or properly licensed alternatives.
- [ ] Build one typed class registry with family color tokens, accessible icon alt text, fallback, and optimized permanent static assets.
- [ ] Integrate class icon + class label in Member Registry and Attendance first; extend to weekly GR, Guild League, Guild Siege, charts and Team Planner.
- [ ] Ensure class, combat role and guild rank remain independent; images must never be written to the seven-day attendance screenshot directory.

## P4 — Performance screenshots (incremental)
- [ ] Mirror World first: boss catalog race/size/element/level, 900s estimate, same-boss GR comparisons.
- [ ] Guild League: Main DPS/Support, Sub DPS/Support/Strategy, match context, player-identity merging.
- [ ] Guild Siege: K/D/A, points, healing/damage and neutral Emperium metric until verified.
- [ ] Clerk OCR candidate review, duplicate detection, source provenance, missing vs zero.
- [ ] Per-role performance reporting; no opaque universal score.

## P5 — Team/Party Planner (future, after core workflows)
- [ ] Confirm event-specific team capacities, healer/role requirements and guild policies.
- [ ] Manual assignments, duplicates/conflicts, locked teams, shareable layout.
- [ ] Suggestion-only auto-fill; never infer attendance from assignments.

## RONW Guild Tool reference review — November 11, 2026

- [x] Map user-provided screenshots to observed modules and classify future/proposed/deferred features in North Star Section 3.10; **no code or third-party assets added**.
- [ ] Verify official/current TNW team-size/arena/lane rules (League Main/Sub, Siege, Mirror World) and guild-approved class/role requirements.
- [ ] Draft event-specific team planning contracts with leader slot, roles, locks, reserve, availability/LOA conflicts, revisions and publish state.
- [ ] Implement manual, touch/keyboard-accessible assignments before suggestion-only auto-fill; human review/undo required.
- [ ] Specify preview/approve plus versioned provenance when copying League squads to Siege.
- [ ] Scope tactical-map editor independently: original/licensed art, step sequencing, normalized marker positions and audit.
- [ ] Plan sanitized print/view outputs; any Discord integration needs server-held webhook, opt-in destination, constrained mentions, idempotency and time-zone validation.
- [ ] Keep Auction and Polarity deferred and prevent public copy of any user-shared view code or identifiable details.

## P6 — Integrations, hosting and hardening
- [ ] Private Google Drive OAuth and screenshot evidence storage.
- [ ] Google Sheets approved export and diff/validate/approve import.
- [ ] Benchmark local OpenCV/Tesseract OCR accuracy on real labeled samples; PaddleOCR optional.
- [ ] Deferred by user for personal use: encrypted offsite PostgreSQL backups and tested restore. Data-loss risk remains.

### Bastion/utility VPS pre-deployment gate — do not skip
- [ ] Verify a recent restorable backup, SSH and OVH console access.
- [ ] Check bastion SSH gateway/inspection timers, Docker if present, IPv4+IPv6 firewall, ports and restart policies.
- [ ] Verify actual Debian 13 host CPU/RAM/disk/filesystem and live memory/disk headroom (prior estimate ~1 vCPU / 2GB / 20GB).
- [ ] Confirm SSH and monitoring functions remain healthy; assess whether adding a web app to a jump host is acceptable.
- [ ] Deploy separate app Compose/network/volumes/DB, HTTPS, smoke tests, rollback strategy.
- [ ] No Aeternum deploy, public port changes or live reboot without explicit operational authorization. Zulip is out of scope.

### Deferred — do not implement without a new decision
- Guild Auction / loot bidding.
- Polarity Zone planning.
- Cross-role universal performance scoring and paid AI OCR by default.

## Definition of Done

For backend-connected features, a feature is done only with UI/API behavior, migration (if needed), server validation, authorized access, source provenance, duplicate/missing-data handling, tests and documentation updates. Mark blocked steps honestly.

## In progress — Mirror World functional capture (2026-11-11)
- [x] Create separate feature branch for Mirror World reviewed workflow; production VPS stays unchanged.
- [x] Add typed large-number damage normalization, approximate 900-second average, and parser tests.
- [x] Develop initial boss/session/result schema, authenticated API, edited-result audit and browser forms for manual capture.
- [ ] Verify PR CI typecheck, fresh isolated migration, integration tests and manual browser flow before merging.
- [ ] Benchmark OCR on actual in-game Mirror World ranking screenshots (including highlight row, partial/scroll views, Unicode names and cropped ranks).
- [ ] Add OCR candidate table/crops and roster alias matching; no automatic final saves, no guessed missing ranks.
- [ ] Add editable boss race/size/element-level metadata and same-boss/GR comparison reports.
- [ ] Deploy only after Phase 3 runtime migration and cleanup timer readiness; keep production isolated.

## Mirror World OCR review milestone — feature branch (2026-11-11)

- [x] Verify PR #5 merged and reuse its server-backed Mirror World sessions and private evidence uploads.
- [x] Build a deterministic OCR text-to-candidate parser with partial/highlighted rank handling, duplicate warnings and Unicode-safe strict matching.
- [x] Expose approved-member alias index and transactional reviewed-batch API; reject duplicate member/rank and ambiguous identity guesses.
- [x] Add local image preview, experimental device TextDetector hook and paste-text fallback; editable candidate review before save.
- [ ] Verify TypeScript/build/API tests in GitHub Actions; keep feature PR in draft until validated.
- [ ] Obtain unmodified genuine in-game Mirror World screenshots and benchmark accuracy / Latin+non-Latin names / scroll and highlighted rows.
- [ ] Integrate self-hosted Tesseract.js WASM/language assets for broad browser support only after bundle-size/privacy/accuracy evaluation; do not silently pull runtime code or image data from third-party CDNs.
- [ ] Browser acceptance: native detection availability, preview, manual text fallback, alias collisions, no implicit member selection on ambiguous OCR, one-upload batch save.
- [ ] Production remains unchanged. Do not activate this branch before required Phase 3 screenshot storage/migration/timer and Mirror World migration.

## Mirror World self-hosted OCR milestone — feature branch

- [x] Verify PR #6 merged.
- [x] Add Tesseract.js worker/core/English model via pinned npm packages, only same-origin static serving and no runtime CDN.
- [x] Add bounded in-browser Canvas preparation, grayscale/contrast option, OCR progress and lazy worker teardown.
- [x] Retain native device OCR and manual text fallback; output is candidate text only.
- [x] Add production-build guard verifying OCR language, worker and WASM files are present.
- [x] CI: pinned Yarn lockfile, immutable install, TypeScript, build, isolated DB tests and self-hosted OCR asset verification passed on PR #7.
- [ ] Complete human PR review and real browser acceptance before merging.
- [ ] Browser acceptance across Chrome/Opera/Firefox/Safari/mobile as available; inspect CSP/worker loading and verify no outbound OCR resource requests.
- [ ] Benchmark real Ragnarok: The New World screenshots: row extraction accuracy, names including non-Latin, suffix parsing, rank gaps, highlights and scroll offsets. Tune templates/cropping before enabling bulk production use.
- [ ] Optionally self-host additional language models after measured demand and package footprint review.
- [ ] Keep production host untouched until separately approved staged Phase 3 and Mirror World deployment.

## Mirror World progression & boss catalog — 2026-11-11 feature branch

- [x] Verify PR #7 merged; continue core reporting independent of unbenchmarked game-image OCR accuracy.
- [x] Add versioned editable boss race/size/element/level with explicit officer reason, concurrency protection and append-only history.
- [x] Add same-boss/same-member duration-normalized average DPS progression; exact big-number percent changes, no presumed zeros and a bounded-window best.
- [x] Add React editor and comparison view with honest labels and unknown/missing behavior.
- [ ] Validate additive `0005` migration and Drizzle snapshot, role/CSRF tests, unit tests, typecheck/build/CI.
- [ ] Browser acceptance of real boss metadata correction, history, member selection and progression.
- [ ] Confirm guild reporting-week reset and actual verified GR semantics before introducing same-week GR efficiency/analytics.
- [ ] Continue Guild League Main/Sub performance recording after usable Mirror World review.

## Guild League functional MVP — 2026-11-11 feature branch

- [x] Verify PR #8 merged; scope first Guild League release to **Aeternum roster members**, not enemy individual entries.
- [x] Add additive match/tab observation/audit schema, migration 0006, journal/snapshot.
- [x] Add authenticated match creation/list/detail and source-reviewed screenshot-tab capture with per-tab Zod validation.
- [x] Merge Main/Sub + DPS/Support/Strategy by stable member ID; never same visual rank or row index.
- [x] Add manual capture and corrected-history UI, optional seven-day private screenshot evidence, nullable vs explicit zero fields.
- [ ] GitHub CI: immutable install, typecheck, build, Drizzle drift, isolated Postgres, auth/CSRF/integration tests.
- [ ] Browser acceptance with real League screenshots, metadata and member list; verify input, correction and provenance.
- [ ] Benchmark Guild League OCR templates (Main/Sub DPS/Support/Strategy) against real labeled screenshots before adding candidate batch importer.
- [ ] Add opponent external identity strategy, team-wide kills/participants/objectives and phase/score nuances after validating game screenshots.
- [ ] No production deployment without separately approved Phase 3 retention setup, additive migrations and backup/restore gate.

## Guild League screenshot-to-review batch import (2026-11-12; development branch)

- [x] Verify PR #9 merged (`f504cac`), preserve existing League match/tab review routes and authorizations.
- [x] Reuse lazy self-hosted Tesseract OCR engine and same-origin English model; keep original screenshot local until officer confirmation.
- [x] Add conservative four-metric-per-tab parser for Main/Sub DPS & Support, Sub-only Strategy; no auto screen/battlefield classification.
- [x] Add UI for explicit battlefield/tab choice, local screenshot preview, original OCR text, matching aliases, per-cell correction, deselecting doubtful rows, single-source batch review.
- [x] Add CSRF-protected atomic batch route and server-side unique identity/field validation; no partial import on duplicate or invalid data.
- [x] GitHub Actions: immutable install, typecheck, build, self-hosted OCR asset validation, tracked migration, isolated PostgreSQL and parser/batch integration tests passed (20/20, run 43064676909).
- [ ] Browser/user acceptance remains unverified; CI cannot measure OCR accuracy or UI behavior in actual TNW screenshots.
- [ ] Browser acceptance with real TNW League screenshots for all five layouts, highlighted/scrolled rows and names with non-Latin scripts.
- [ ] Evaluate measured OCR precision against annotated ground truth and adjust geometry/column mapping; current parser assumes four rightmost value tokens and may skip wrapped lines.
- [ ] Eventually add team-wide objectives and opponent external IDs; keep all-unseen and unverified values unknown rather than zero.
- [ ] Production rollout separately approved after Phase 3 uploads/cleanup and migrations through Guild League `0006`.

## December 8 — approved officer-first UX refinement (UX-01–08)

Owner approved the frontend audit and layout backlog. Incremental commits in one review branch: mobile navigation restored, compact account disclosure, remove database jargon, class composition first, basic/advanced registry filters, full-width member profile with Overview/League/Mirror tabs (Mirror profile integration still planned), officer list first with secondary onboarding form, latest effective Dossier auto-open and earlier loaded-page baseline suggestion, snapshot source/history and intake secondary, boss-scoped Mirror session selection and leaderboard before review intake, explicit Manila time, collapsed boss correction and source details, top-three/five notable display and separate League analysis tabs with explicit Combined scope. Existing review gates/permissions/formulas retained; no schema/API/dependency changes. UX-08 shared CSS and responsive/focus refinements; authenticated browser acceptance and CI pending. New historical guild charts, biggest-improvement analytics, Mirror class/whale benchmarks and MW-04 remain separate feature work; no invented historic classes. Latest Mirror session list capped at existing 100; Dossier baseline suggestion limited to loaded history page. Deployment separate after review.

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

- [x] MW-IMP: flexible spreadsheet import and bounded XLSX fallback implemented in PR #46; CI/browser acceptance pending.
- [x] MW-OCR: first structured geometry/partial row and reconciliation increment implemented; equivalent local geometry test 135/135 rows, browser text/identity accuracy and latency pending.
- [x] MW-ADMIN: leader-only session archive and 0014 migration implemented; CI and live acceptance pending.
- [ ] MW-ADMIN: leader archive history/restore interface and module-specific safe removal for Guild League and Guild Dossier.
- [ ] Roster organization / team or party planning for officers: design around canonical member UUIDs, role/class, search/filter, assignment and conflict checks; separate approved follow-up, no schema or UI change yet.

## December 8 — membership lifecycle and encounter review

MEM-01/02: dated member lifecycle, current/former filters, current roster CSV, Mirror World membership review and write validation implemented; CI/live acceptance pending. MEM-04: Dossier discrepancy review opens registry profile, no automatic departure. MEM-03: broader Guild League current-only reports remain pending. MEM-05: same-day and retroactive history correction remains pending. ORG-01: roster planner next, using canonical current membership.

## Strategic Command roadmap — owner approved

- ORG-01: manual Party Builder, class/role and GR/CP filter/sort, drag/drop plus accessible selection, Alpha/Bravo/Charlie raid grouping, Main/Sub/Reserves, configurable capacities, save/reopen/clone, leader archive, sanitized draft copy; implementation committed; CI/browser acceptance pending.
- ORG-02: annotated map 30020/30021, independent lanes Top/Mid/Bottom, Sub zone definitions, side choice and party deployment. Await annotations and rights review.
- ORG-03: role-specific PvP intelligence, availability and configurable composition alerts; no inferred performance or automatic discipline.
- ORG-04: templates, alternative deployment strategies, revision history UI and collaboration improvements.
- ORG-05: reviewed publishing, lineup image/CSV/Discord export and sanitized guild-facing view; member portal authorization separately reviewed.
- CMD-01: Command Center dashboard after planner validation. Broader League current member reports and form archive remain pending.

## ORG-01B — League-first planner

- Implement primary Guild League selector, Combined/Main/Sub scope, role-specific metrics, selected metric sorting/threshold, historical party totals with member coverage and optional PvE reference. Preserve saved formations and permissions. Unit and API regression tests added; CI and browser acceptance pending.
- Historical multi-match averages, class-relative contribution ranking, availability and tactical composition advice remain ORG-03 follow-ups; maps remain ORG-02.

## INT-01 — Home/opponent distinction

Implemented source-row and player-review styling, quick affiliation controls, class icons in League player/class views, notable mentions accents, match-level side-by-side totals and existing class lineup comparison color consistency. Frontend-only; CI and browser acceptance pending. Historical opponent scouting deferred. No change to roster enrollment, authorization, exports or schema.

## UX-02 — Interface density and sticky navigation

UX-02 implemented in frontend branch: sticky navigation restoration, Notable Mentions alignment, compact registry profile, Dossier artwork and scoped density adjustments across related modules. CI and browser acceptance pending. No migration or API change.

## MW-UX-01 — Mirror review workspace

MW-UX-01 implemented in frontend branch; regression tests cover status classification, hidden conflicts and selection preservation. CI and browser UAT pending; confirm workbook and OCR intake, filter/pagination preservation, manual membership review, hidden selected errors, original-source acknowledgement, table separators, rank alignment and responsive scrolling.

## ORG-01C — Compact raid board

ORG-01C: compact raid board implemented in branch; verify saved plan preservation, 12 empty parties in new Main formation, explicit gap filling, custom groups, selected metric, drag/keyboard selection, clerk read-only access, leader/status warnings, known-GR coverage, responsive grid and collapsed/expanded statistics. Sub and Reserves unchanged in structure; no new composition policy. CI and browser acceptance pending.

## December 9 — updated strategic intelligence sequence

Owner approved INT-02B direction. Sequence: finish MW-UX-01/ORG-01C publication and UAT; then INT-02B persistent opponent guild registry; ORG-02 maps; INT-03 individual contribution histories; INT-04 historical patterns; ORG-03/INT-05 matchup preparation; INT-06 explainable strategy assistance; ORG-04/INT-07 strategy management; ORG-05 reviewed publishing; CMD-01 command center. Earlier ORG-02-next entries are superseded only as sequencing, not feature requirements.

- [ ] INT-02B design: inspect current workbook schema, import/replacement/archive lifecycle and opponent endpoints; propose additive normalized data model, explicit collision and unknown-server handling, permissions, provenance, retention, rollback and migration/backfill plan.
- [ ] INT-02B implementation after design review and release acceptance: durable guild identity and reviewed encounter linkage; dry-run reconciliation of existing workbooks, idempotent transactional backfill, reviewed-save enrichment without duplicate metrics, paginated registry and dated observed-name/class/field history.
- [ ] INT-02B acceptance: historical matches preserved, repeated imports/backfills do not duplicate links, ambiguous names/aliases are not merged automatically, unknown values and source labels preserved, archived/replaced source handling explicit, Aeternum and opponents remain separate, existing dossier/League queries unchanged in semantics, authorization/CSRF and regression tests pass; verify live browser and migration rollback plan.
- [ ] Later scoped design: manually reviewed dated GR, leadership, equipment/build/rune and tactical observations with authorized sources. No inferred current roster, cross-guild identity or automatic tactical recommendations.

## INT-02B delivery batches

- INT-02B.1: additive 0016 registry/link schema, read-only reconciliation preview, pure classification and PostgreSQL constraint tests added on feature branch. Await PR CI and review; production migration and actual preview not run.
- INT-02B.2: review preview output and explicit conflict policy; implement idempotent reviewed backfill and automatic workbook-save enrichment in transaction; preserve source labels, unknown server and auditability. Resolve alias/cross-server conflicts explicitly before writes; no automated merge.
- INT-02B.3: bounded paginated registry/dossier reads, historical player/class/field observation views, UI and existing route compatibility; no inferred current roster.
- INT-02B.4: reconciliation review and release acceptance (backup, migration, permissions, rollback, complete history and browser verification). Manual GR/build/leadership/tactical observation policies remain later work.

## INT-02B.2 — Collection implementation checkpoint

- Added shared bounded scan, dry-run digest/explicit transactional backfill, automatic reviewed workbook linkage, review-required save notice and regression fixtures. CI and review pending.
- Production: do not execute apply until migration 0016, rollback backup, upgraded writer and reviewed live preview are verified; source conflicts or truncation block apply. No production evidence yet.
- INT-02B.3 next: paginated registry/encounter/profile views and durable unlinked-source review visibility; retain original dossier compatibility. Alias/server resolution remains separate and explicit.

## INT-02B.3 — Registry UI checkpoint

- Implemented registry directory, linked guild profile, paginated encounter history and searchable observed names with coverage warning, unlinked list and legacy dossier. Added isolated PostgreSQL tests for >20 encounters, >200 observed names, exact guild separation, unknown result, pagination, inconsistent/unlinked exclusions, authorization and input validation. CI and live UAT pending.
- Acceptance: check registry empty/error/loading states, unlinked/backfill warnings, legacy compatibility, coverage after backfill, full-history paging/search, same-name separation, first/last observation dates, latest classes/fields, W/L/D perspective, responsive layout/keyboard, clerk read-only and unauthenticated rejection. Evaluate production query latency and timeout handling on actual source volume.
- INT-02B.4: reconcile pinned release and production baseline; backup, 0016 migration, updated API/frontend release, reviewed read-only preview and separately approved apply only if eligible, origin/API health, authorized browser UAT. Actual production data and CI not yet verified. Manual identity resolution remains deferred; do not merge variants automatically.

## ORG-02 Tactical Whiteboard — approved batch sequence

- ORG-02.1: Main/Sub foundation, optional planning grid, normalized coordinates, bounded zoom/pan, local verified map preview and neutral fallback. CI and browser UAT pending.
- ORG-02.2: vector drawing, lines/arrows/zones/text/markers, selection/delete, undo/redo and clear confirmation.
- ORG-02.3: party tokens referencing existing formations/parties, no membership duplication.
- ORG-02.4: persistent versioned board strategies, RBAC, validation and audited updates.
- ORG-02.5: reviewed briefing/export and consolidated acceptance. No realtime collaboration initially.
- Confirm asset usage rights before shared backgrounds or exports; confirm tactical annotations before named objective/side presets. Remaining INT-02B and PR56–57 browser acceptance items still open.

## ORG-02.2 checkpoint

- Implemented local vector drawing, selection/move, labels, tactical markers, bounded per-board undo/redo, clear confirmation and navigation warning. Tests cover geometry, sampling limits, history separation and label handling. CI/browser acceptance pending.
- UAT: load exact supplied maps after rights review; draw each tool at multiple zoom levels, select/move/delete, cancel pointer gesture, undo/redo/clear, change field and confirm isolated history, grid toggle, touch and keyboard controls, discard warning, clerk exploration-only. No saved strategies, token deployment or image export yet.
- Next ORG-02.3: linked party tokens, preserve saved roster assignments and field constraints; persistence remains ORG-02.4.

## ORG-02.3 checkpoint

- Implemented saved formation selector, source version display/reload, field-specific party pool, local placement by drag/click/center, token selection and member inspection, overlap advisory and unified undo/redo. Unit fixtures cover cross-field/reserve rejection, reposition deduplication, immutable source, version-change history cleanup and overlap behavior. CI/browser acceptance pending.
- UAT: create/save disposable roster with Main/Sub/Reserve parties, load it, verify party/leader/member details and empty parties, place/reposition/delete/undo, switch fields and check history, test invalid drag, touch and keyboard center/nudge, reload unchanged version, edit formation elsewhere then explicitly reload and confirm token-history reset preserves drawings, clerk view, navigation warning. Existing roster data must remain unchanged.
- Next ORG-02.4: validated server persistence and audited versioned strategies tied to exact formation version; enforce permissions and source consistency on server; determine historical revision/reconciliation rules before allowing old-version deployment saves.

## ORG-02.4 checkpoint

- Implemented additive migration 0017, strict bounded strategy validation, authenticated paginated library and history/detail API, append-only create/update with expected revision and current formation version validation, historical source reconstruction, explicit save/open/copy/new controls and dirty-state warnings. Unit/isolated PostgreSQL fixtures added for geometry limits, private access, CSRF, concurrency, source staleness and old revision reads; CI and browser UAT pending.
- UAT: save both Main/Sub boards with tokens from disposable roster, reopen and compare positions/grid, draw-only strategy, copy, revision history, two tabs competing save, roster version change/archival, source reload cleanup, oversize rejection, clerk read-only and local artwork separation. Verify DB migration and SELECT/INSERT-only runtime grants during separate release. No production deployment.
- ORG-02.5 next: briefing/presentation and rights-gated export, consolidated deployment and acceptance. No shared artwork installation without usage confirmation; earlier INT-02B/PR56–57 browser checks still partial.

## ORG-02.5 implementation checkpoint

- Implemented full-viewport read-only commander briefing, optional browser fullscreen, Main/Sub switching, independent presentation layer toggles, explicit saved/historical/draft and source context, and officer-confirmed local neutral PNG export. Unit fixtures added for filtering, revision labels, export guard and filename. CI and actual browser/export tests pending.
- Release scope PR62–66 (verify actual merged target and CI): fresh hostname-guarded VPS preflight at last confirmed 367e860, inspect generated working tree changes, verify fresh DB/API/frontend backups (isolated restore recommended), immutable install/typecheck/build/asset checks, migrate 0017 only after approval (17 -> 18 applied migrations), verify exact journal hash/table owner and SELECT/INSERT-only runtime privileges; existing roster history read and roster row lock permission required. Restart API after migration and grants, stage/verify assets then atomically publish index, keep old hashed assets, verify origin/health/readiness and unauthenticated strategy 401. No changes to unrelated services or WAF. No opponent backfill rerun needed.
- Browser UAT: complete ORG-02.1–4 checks, both fields and grid coordinates, gestures, undo, token constraints, formation version changes, persisted revisions and two-tab conflict, clerk server read-only, briefing keyboard focus/Escape/fullscreen fallback and mobile layout, layer toggles not dirtying saved strategy, return to unchanged editor, saved-only officer PNG export with local artwork loaded and verify artwork absent, accurate labels/hidden layers and no extra member list; verify old/historical warnings and existing modules. Use disposable fixtures; no production roster edits or public export. Asset rights and tactical annotations remain unresolved; earlier INT-02B and PR56–57 UAT partial.

## Officer feedback — acceptance checklist

- Gypsy class cards show Dancer icon with gold accent across views; actual class stays Gypsy. Verify private Dancer asset exists and fallback initials if unavailable.
- Reorder full party by drag before/after and keyboard/touch up/down controls; save/reopen, verify leader and assignments unchanged. Regression: pool transfers, full-target rejection, cross-party move to available slot, clerk read-only.
- Verify Sub four-column maximum at desktop, 1–3 columns on smaller containers, Main layout unchanged.
- Publish a clean saved formation: refresh source and version, preview Main/Sub/Reserve, all parties paginated without omissions, class colors/member order/leader/open slots, GR off/on and unknown handling, long Unicode names, PNG downloads and no private notes/attendance claims/game artwork. Dirty, stale, former-member and incomplete coverage gates; no automatic Discord post.
- CI and browser acceptance pending. Existing ORG-02 publication/acceptance remains separate; do not infer deployment from officer screenshots.

## Default tactical map acceptance

Verify 30020 Main and 30021 Sub auto-load in editor and briefing after authorized private installation; hash mismatch/missing asset fallback, unknown ID 404, unauthenticated 401, no-store, neutral toggle/retry and local fallback. Verify reopening saved strategy retains positions and map selection does not dirty strategy. Export remains neutral. Install root-owned directory 0750 root:aeter and files 0640 root:aeter only after rights confirmation. No production installation yet.

## Roster Editor RBAC acceptance

- Leader can provision Roster Editor with generated temporary password; first-login gate and reset/disable session revocation remain.
- Sign in with dedicated account and verify only Strategic Command visible; no background requests to registry/other modules. Create/edit/clone/reorder/save/reopen and publish roster PNG. Confirm dirty navigation warnings, password change and logout.
- Authenticated direct HTTP GET/POST/PUT/PATCH/DELETE checks: allow only planner reads/writes and class icons, deny archive, registry, snapshots, League, Mirror, tactical, evidence, actions, officer administration and unknown management paths. CSRF, stale versions and no unauth access. Verify Guild Leader/Officer/Clerk regression. Existing planner metric exposure accepted as necessary planning scope; no per-formation restrictions in initial role. Integration tests committed, CI and actual browser verification pending.
- Consolidate with merged PR69 typography after approval, rebuild API/frontend and verify current 18 migrations (no new migration). Do not create actual restricted account before secure release.
