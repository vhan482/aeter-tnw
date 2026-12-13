# Agent Handoff / Current Project State

## December 8 — UX standard approved

PR #37 is merged at d0c0154; deployment not verified. User approved the officer-friendly hierarchy project-wide. Canonical guidance: [UX_STANDARD.md](UX_STANDARD.md), linked from North Star and both agent instruction files. Future officer-facing changes should follow its acceptance checklist. Documentation only; no runtime or database changes.


## December 8 — flat workspace buttons

PR27–29 deployed at 14c0aae, production build/health/readiness/origin verified and main CI passed. User requests flatter buttons. Shared scoped workspace CSS normalizes primary/secondary controls, sidebar, underline Members tabs, file selector, League segments and whale state; removes legacy League button lift/glow. Preserve handlers and disabled semantics, explicit focus indication, reduced motion and responsive hit areas. No API, schema or dependency changes. Visual/browser acceptance and CI pending.


## December 8 — defer Attendance and Member Action Center

PR27 merged at ab2bdb4; production deployment not yet verified. User requests temporarily hiding Attendance and Member Action Center until plans are defined. Remove their active navigation entries and render branches only; retain Phase3Workspace, API endpoints, permissions, database tables and stored data. Member Registry remains first/default, Guild Dossier second; Mirror World and Guild League unchanged. Frontend-only; CI and browser acceptance pending.


## December 8 — registry-first navigation

PR26 deployed: build, API health/readiness, matching frontend checksums and post-merge CI verified. User requests switching the Members tabs to avoid guild leader confusion. Member Registry is first and default on initial load and when entering Members from another module; Guild Dossier remains second. No backend, schema, synchronization or historical data changes. Browser acceptance pending.


## December 8 — Guild Dossier and registry enrollment

PR25 deployed, build/health/origin verified; CI results unavailable at previous check. User requests registry reflect latest Dossier and rename growth tab. Latest capture (fallback upload) is read-only source for observed class/rank/GR; existing matched IDs stay intact, absent names retained. Reviewed explicit bulk enrollment creates canonical UUID profiles for selected distinct new names, audited source row/snapshot, transaction locks and revalidation; aliases/case collisions need manual review. No automatic rename/left/status/profile overwrite or verified weekly GR insertion. Existing snapshot data preserved; no migration. CI and browser acceptance pending.


## December 8 — CSV intake and unified Members navigation

PR24 deployed: build, migrations 12/12, API and frontend verified; branch/main CI passed. User requests CSV support for both member and League exports and notes redundant member navigation. Add UTF-8 comma CSV (BOM supported) with existing XLSX paths unchanged. League combined CSV first column Battlefield then existing 15 columns; both fields/guilds required, source record number retained (max 2001). Saved original format/bytes preserved. Single Members navigation, default growth and secondary registry/verified GR view; no data migration or canonical identity merge. Binary XLS unsupported. CI/browser acceptance pending.


## December 8 — member change reconciliation

User requests explicit new/left/renamed toggles. Add chronological pair-scoped reviewed decisions with one-to-one unmatched rename links, new/left confirmation, undo and membership filter. Append-only version history with officer/time, optimistic concurrent-edit conflict. Zero GR excluded from growth as unknown; raw source unchanged. No canonical roster status/name changes, no automatic alias transitivity. Migration 0011; CI/browser acceptance pending.


## December 8 — member export snapshots

User provided private native roster CSV, requested XLSX upload/history and GR growth; Online Status excluded. New independent Member Growth workspace with reviewed immutable XLSX source, optional capture time, server upload time, uploader, notes, duplicate hash prevention, exact-name comparisons and delta/percentage, no mutation of existing registry or weekly GR. Id is source ordinal, no inferred rename. Migration 0010 required. No real data committed. CI and live acceptance pending.


## December 8 — whale-aware individual performance review

PR 22 production build/migration 10/10 verified by operator, screenshot confirms live whale toggle. User requests excluding marked whales from damage review flags. Independent peer-review exclusion defaults on; listing exclusion defaults off. When review exclusion is active, both guilds' marked identities leave review subjects and comparison cohorts, flag and highlight calculations use the same non-whale rows, minimum coverage/peer rules unchanged. All-player benchmark explicitly selectable. Saved tag loading failure pauses whale-excluded review, unsaved preview uses all players. Original rows, class totals/lineup and shared tags unchanged. Frontend only; CI and live acceptance pending.


## December 8 — manual whale listing filter

Officer demo accepted PR 21; user requests reversible whale toggle near player and filter, design deferred. Shared manual tags for saved workbook identities (exact guild + player name, no auto inference or cross-guild identity merge), persist across matches/fields, all authenticated League staff can mark/unmark under CSRF protection, last updater/time retained. Listing-only filter default off, class/peer/flags untouched, saved workbook rows unchanged. No tagging unsaved previews; refresh tags on demand. Migration 0009 required, CI and live acceptance pending.


## December 8 — unusual game values review

User approved plain-language handling of negative game export metrics, potentially signed 32-bit overflow. Browser/server detect safe negative integers; default exclude, offer optional estimated unsigned recovery for damage/healing counters within signed int32 range only. Officer must confirm all decisions; server re-parses source and validates exact decision keys, recalculates replacement, stores raw/suggestion/action per row inside existing JSONB plus existing uploader/time. Original bytes unchanged; excluded values null, estimates marked in reviewer and source records. Non-integer/formula/unsafe/schema errors remain strict. Max 200 anomalies per workbook. No migration; backend restart required. CI and live acceptance pending.


## December 8 — sticky League filters and interaction polish

User screenshot confirms PR 19 compact match header visible in production. New frontend-only increment moves the single shared battlefield/display control surface into a sticky row bounded by the analysis region; source and identity stay in normal flow. Display settings use a bounded popover, outside click/Escape/Done dismissal. Responsive wrap and short-height fallback; hover accents/lifts only on pointer devices and reduced-motion opt-out. Existing analytics and state unchanged; CI and viewport/scroll acceptance pending.

## December 8 — compact match and player analytics

Production c121fbd confirmed built, migration count 9, API healthy/ready and matching origin/published index checksum; user screenshot confirms saved 267-entry workbook displayed. New frontend-only PR condenses analysis into match identity/result, segmented battlefield selector, entry counts and collapsed display/source settings. Existing controls, notes, source rows and download remain accessible. Player accordion uses compact inline highlights, grouped combat/support and objective metric tables (side-by-side when container width permits), exact values and inline coverage; explanations collapsed. No metric calculation, role flags, API or schema changes. CI and live viewport acceptance pending.

## December 8 — single-panel workbook intake

User requests compact first-row upload instead of jumping between forms. Top upload panel includes local XLSX validation, detected opponent, explicit Manila date/time (or existing match), optional stage/result and 2000-character shared notes, row review and one save. POST /workbooks atomically creates match + workbook or attaches to existing match. Old endpoint remains compatible. Migration 0008 adds nullable notes; existing records unchanged. This branch includes PR 17 as its parent, so deploy both together after CI and migration. No screenshot OCR restored. CI and live acceptance pending.


## December 8 — retire Guild League manual entry UI and scope review flags

User approved native XLSX-only League workspace; removed screenshot/manual creation, OCR, correction and results forms from the UI, not the historical records or API. No legacy roster/detail fetches. PR #16 merged at e847f29 and user screenshot confirms previous legacy fallback rendered live. Review flags now off by default and require explicit class and separate contribution metric; display sorting never enables review, changing class resets review, no inferred roles. Positive highlights and all recorded metrics remain. No backend/schema changes; CI and browser acceptance pending.


## December 7 — contextual review flags and export-first workspace

User requested low-average flags and removal of redundant screenshot forms from the main workflow. PR 15 adds selected-metric own-class/own-guild review prompts at 30% or more below a positive peer average, with existing 3-known-peer and 75% coverage rules; filtered view and inline explanation. No automatic action/case or persisted grade. Native XLSX preview now creates/selects the match inline (opponent derived from file, explicit Manila event time, optional stage/result). Old screenshot creation, input, OCR, corrections and results grouped in a default-collapsed legacy fallback, without deleting data or combining sources. Frontend-only; CI/live acceptance pending.


## December 7 — match-local player contribution highlights

User requested tier-like descriptive tags inside the accordion. This frontend-only increment offers own-guild or opponent same-class same-field peer benchmarks, excluding the selected entry, with 3+ known peers and at least 75% coverage. Default positive contribution thresholds +20% / +50% / 2×; zero baseline uses raw numbers, never infinity. Damage Taken, Deaths and Monster stay contextual in the full table. No overall grade, disciplinary judgment or persisted tag; recomputed from existing workbook rows. CI/live acceptance pending.


## December 7 — inline player review UX

User VPS logs confirm PR #14 at d907a90 built/published, origin index checksums match, migration count 8 and workbook table ACL for aeter_api. User now requests inline review instead of bottom-of-list details. This UI-only branch renders the full existing 12-metric peer comparison directly below its selected row, one expanded entry at a time, closes on filter/sort/page changes, and keeps native accessible button state. No schema/API changes. CI and browser acceptance pending; frontend-only rebuild/publish after merge, no migration or API restart required.

## December 7 — Damage Taken terminology

User confirmed native Endure means Damage Taken. All workbook review/analytics labels use Damage Taken; parser, original workbook and persisted source key remain Endure. No additional database migration.


## December 7 — individual performance reviewer

Persistent-import PR also adds player-level review of local or saved workbooks, guild/class/search filters, numeric metric sorting, and per-player all-metric review against same-class same-field own peers (excluding self) and opposing guild averages with coverage. Combined mode retains distinct battlefield entries. No saved officer notes, score, or cross-match trends yet.


## December 7 — persistent workbook increment

Production origin previously verified at d402f54, migrations 7, API ready and officer login confirmed; browser screenshot still displayed old navigation, external asset cache/root issue unverified. This branch adds migration 0007, original workbook bytes and immutable validated row snapshots, shared paginated history, download and existing comparison views. Officer must create/select the correct existing match and explicitly review before save. No corrections, identity linking or cross-match trends yet. CI and production deployment pending; use existing VPS build/migrate/restart/publish, then verify public browser assets. Never alter unrelated vhosts/firewall.


## 2026-12-07 — first incremental release and class performance branch

PR #12 merged at 8abc9ba0 after green CI run 47841531647. Eligible for officer live review after build and existing deployment prerequisites; not confirmed deployed. Next branch adds all 12 export metric comparisons by class, exact BigInt sums, known-entry average and coverage, shared battlefield/class filters. No server writes, no migration, no real guild fixture. Basic CI/build and user live feedback are now approved release workflow; do not wait for full v2. Persistent import and dashboard settings remain pending.


## 2026-12-07 — Aeternum 2.0 reactivation

Baseline main f9a77712. Approved native export-first League, customizable lineup comparison and P0 Team Planner. First feature increment adds local XLSX preview and comparison in the existing authenticated League workspace, without sending workbook data to server. No real match/player fixture in public Git. Persistent importer, reviewed identity mapping, historical metrics, dashboard preference storage and planning remain outstanding. CI/browser acceptance not yet verified at authoring. No production changes. Do not deploy this preview as a complete v2 release.


**Last updated:** 2026-11-10 (Asia/Manila); officer-only auth development branch.

## Verified / discussed

- Repository: `vhan482/aeter-tnw` (public). GitHub read/write **verified** with documentation commits, including the initial `1620bdf4` handoff write and November 10 North Star revision.
- North Star has been cleaned up and is authoritative: `../NORTH_STAR.md`.
- Existing code is **React/Vite-only local prototype** with Members/Gear/Events/Attendance/Performance/Evidence CRUD; browser localStorage/IndexedDB; ExcelJS import/export. This is **not** a shared deployed backend.
- Legacy Supabase wording in prototype README has been removed; target is self-hosted PostgreSQL + Express, private Drive evidence and controlled Sheets reporting.
- Six core planned modules: Members/weekly GR, Mirror World, Guild League, Guild Siege, 3-checkpoint Attendance, Member Action Center.
- Future Team Planner: accepted direction from the reference UI review, **not a current MVP implementation**. Auctions and Polarity Zone **deferred**.
- Suggested delivery sequence: local foundation → weekly roster/GR → Attendance/Action Center → performance OCR/analytics → future Team Planner.
- Hosting preference changed to the Bastion/Inspector utility VPS (prior inventory: Debian 13, 1 vCPU / ~2GB / 20GB); SSH jump/inspection role requires review before web hosting. Zulip is **not** the deployment candidate. PR #1 was merged on 2026-11-10 and added local-only Express health/readiness, PostgreSQL Compose, initial Drizzle schema/migration and Yarn 4 lockfile; **no production deployment**. Existing browser UI is still disconnected from the backend.

## Immediate next actions

1. Review officer-only auth PR, generated Yarn lock/migration, CI tests and server-side authorization behavior; do not merge if any check fails.
2. Confirm guild roster `Rating` vs GR, weekly reset, and permissions for officer notes.
3. Complete local auth, then connect roster CRUD with the isolated PostgreSQL API; migrate prototype browser data carefully after backup.
4. Implement roster/weekly snapshots and evidence-review flow.
5. Add BEFORE/DURING/AFTER observations and private officer action cases.
6. Add Mirror World first, then League/Siege screenshot extraction.
7. Before any VPS deploy, check bastion SSH/inspection functions, backups, available disk/RAM, access boundaries and firewall.

## Rules to carry forward

- OCR is untrusted candidate data until clerk review; every saved metric should have provenance.
- Unknown is NULL, not zero or presumed absence. Online does not prove participation.
- Mirror World values and Guild League DPS-tab values are **total damage**, not automatically DPS rate.
- Officer reasons and AFK/AWOL are private and require policy + human confirmation.
- Planned team assignments must never be treated as event participation.
- Do not modify bastion/SSH/inspection or Zulip services during local development.

## Session closeout template

```markdown
### YYYY-MM-DD — <feature/session>
- Changed:
- Verified with commands/tests:
- Pending / blocked:
- Known risks:
- Next action:
```

## Officer-only access decision (2026-11-10)

- Authorized management roles: Guild Leader, Officer and explicitly approved Clerk; no ordinary member login and no public sign-up.
- First Leader account created in a local terminal; Leader manages new accounts. Use Argon2id hashes, opaque DB sessions and strict origin checking.
- The current React screens still read browser localStorage/IndexedDB; the new sign-in gate does **not** migrate, encrypt or share this pre-existing data. Do not deploy this browser prototype for sensitive multi-user operations before the server data migration.
- No changes to bastion/utility VPS or Zulip. Hosting remains pending security review.

## Phase 2B implementation — November 10, 2026

- PR #2 **merged** at `ef595db6`, officer-only login and management accounts present on `main`.
- Next in-flight PR: `feat/server-roster-weekly-gr`, API-backed guild roster and weekly verified GR plus a reviewed one-time legacy member import.
- Legacy browser workspace intentionally **not rendered** once the new roster module is active. Its localStorage/IndexedDB remains on the old browser; never silently merge or delete evidence, gear, attendance or performance.
- Stable member UUIDs, legacy-ID mapping, character name aliases, optimistic record versions and audited GR corrections are new planned fields.
- Only the guild roster can be imported when the server roster is empty. Legacy screenshots and full record migration are **out of scope**.
- The management API must retain the authenticated Officer/Clerk gate and the temporary-password guard.
- Do not deploy or modify the Bastion/Inspector utility server before its separate security/capacity preflight.


## Phase 3 development in progress (2026-11-11)

- PR #3 merged and verified live: `aeternum.eleven22.io` exposes HTTPS, officer login, server-backed Member Registry and PostgreSQL 17 locally on the bastion.
- Phase 3 feature branch: `feat/phase3-attendance-action-center`; **do not deploy until generated SQL migration + integration CI pass and PR is reviewed**.
- New attendance types: GUILD_LEAGUE, HAZY_FOREST, GUILD_SIEGE; checkpoints BEFORE/DURING/AFTER; evidence coverage COMPLETE/PARTIAL/UNKNOWN; member statuses ONLINE/OFFLINE/UNKNOWN, no missing-row inference.
- Leader/Officer may review assessments and confidential member-action cases; CLERK records raw checkpoints only. Never automatically assign AFK, AWOL or absence dispositions.
- Screenshot/file evidence is a text reference only; no OCR or image upload in this PR.
- User opted to skip backup/restore on the personal deployment, so **warn about potential irrecoverable data loss without blocking local development**. No destructive migrations and no unapproved VPS changes.


## Screenshot retention direction — 2026-11-11

- User selected **local Multer uploads**, **7-day retention** (not Google Docs); Google Drive remains optional later.
- Upload is behind officer session + exact Origin validation. Use Multer >=2.5.0 (patched 2026 vulnerabilities), strict 5MB JPEG/PNG/WebP size/signature limits, 250MB total private storage budget, and at least 512MB free-disk buffer. No upload files under Nginx `/var/www`.
- API private evidence records store SHA-256, original name, uploader, size, MIME, upload/expiry/deletion times. Files physically removed after seven days by a **separately installed systemd hourly timer**; historical metadata/checkpoint links remain.
- On bastion: create `/var/lib/aeter/uploads` (owned by `aeter`, mode 0700); update aeter-api unit with `ReadWritePaths=/var/lib/aeter/uploads` if ProtectSystem=strict; set `UPLOAD_DIR=/var/lib/aeter/uploads` in API env; Nginx upload route limit >=6m. Install new cleanup unit/timer from docs. No live changes made during PR authoring.
- Legacy filename-only references do not create a stored image or prove file existence. OCR/Drive uploads not implemented.

## November 11, 2026 — RONW Guild Tool reference review and continuation

- User shared screenshots of external RONW Guild Management Tool: dashboard countdown, auction queue, Guild League Main/Sub team cards, League Plan, Polarity Zone, Mirror World, Siege/copying, Siege Plan multi-step maps, LOA, audit/history, settings, read-only code and Discord scheduling.
- North Star **Section 3.10** now distinguishes reference UI observations from verified TNW mechanics and Aeternum functionality. **No copied assets, credentials, member records, code, game-rule assumptions or new MVP commitments**.
- Approved-future team planning remains a separate milestone; proposed map editor and Discord are later; Auction/Polarity deferred. Manual-first assignments, reviewable auto-fill, controlled lineup import, private LOA, separate observed attendance and safe share/audit are required design boundaries.
- PR #4 confirmed **merged** in GitHub; passing isolated CI is reported on PR. Its **live deployment and acceptance tests remain unverified**. Next technical work: check live commit/migration, private image upload/expiry/timer, role separation and browser workflows before claiming Phase 3 is deployed.
- This documentation change does not authorize SSH/Nginx/systemd/production modifications. Bastion security responsibilities and deferred backups remain known risks. Job-class icon assets also remain licensing-gated and not implemented.

## Job class icon visual direction — 2026-11-11

- The North Star now includes **Section 3.9**, an agreed future class-icon registry derived from a user-provided screenshot with 38 class labels and individually downloadable WebP icons.
- Build one centralized TypeScript class-to-icon/family/color mapping. Apply it incrementally to roster, attendance, GR, performance and planned team cards. Keep job class, combat role and guild rank as separate fields.
- **Asset rights are unverified**: downloadable third-party WebP icons must not be copied into the public repo until redistribution rights are confirmed. Use original/licensed alternatives if needed. Icons are permanent static assets, **not** seven-day attendance evidence.
- Docs-only North Star enhancement was committed directly to main. No icon image files, production UI, database schema or bastion deployment were changed by this update.
- Note: Phase 3 PR #4 is now **merged** in GitHub, but its deployment to the bastion has not been verified. Older handoff text describing PR #4 as in development is historical.

## 2026-11-11 — Mirror World core development branch (not deployed)

- User redirected attention from repeated VPS release checks to core guild functionality; Phase 3 remains compiled/tested/staged on VPS but NOT activated. Do not silently migrate production or change Nginx/systemd.
- Branch `feat/mirror-world-capture-core` introduces additive `0004_mirror_world_core` schema for boss catalog, sessions, reviewed results and audit history; new API routes and React Mirror World tab, manual damage entry with optional existing private 7-day evidence upload.
- Screenshot reading/OCR is **not yet implemented**. Build a browser or local OCR candidate layer after collecting labeled real game screenshots; reject silent saves and preserve raw strings, missing rows and member matching review.
- Boss race/size/element/level may remain unknown; member IDs must come from shared roster, never row position. A 900s session computes approximate average DPS from cumulative damage, not game DPS.
- Existing `attendance_evidence` store is reused for screenshot bytes; it requires Phase 3 migration, upload directory and hourly cleanup before live deployment. No third-party assets/real guild data added.
- PR/CI must pass and the user must approve actual production rollout. Class icon registry remains separate future work.

## 2026-11-11 — Mirror World OCR candidate/review branch

- PR #5 merged at `54dc70e`: server-backed manual Mirror World boss/session/leaderboard, private attachment and audit.
- Branch `feat/mirror-ocr-review-pipeline` implements **client-only candidate processing** (pure parser + optional browser-native TextDetector), exact canonical-name/alias matching, duplicate/unknown warnings, source preview, editable rank/damage, per-row selection, explicit human approval, and server-side transactional batch save.
- No third-party OCR scripts or language data are fetched; native TextDetector availability varies by browser. A paste-from-trusted-local-OCR fallback and original manual entry remain available. **Do not claim broad browser OCR recognition yet.**
- Screenshot file bytes stay in the user's browser until final approve/save; then existing private Phase 3 upload stores one image reference for the entire result batch, with seven-day deletion. No unreviewed data enters PostgreSQL.
- Roster index/aliases are authenticated and read-only. New batch API enforces CSRF, human-reviewed flags, valid member IDs, duplicate member/rank rejection, damage validation and one SQL transaction (no partial save).
- No schema, infrastructure, npm dependency or production VPS change in this branch. CI and real image/browser benchmark remain required.

## 2026-11-11 — Cross-browser Mirror World OCR development branch

- PR #6 confirmed merged into `main` at `0cd07f3`. The human-reviewed OCR candidate UI and transactional batch save are in code, not on production VPS.
- Branch `feat/mirror-selfhosted-tesseract` adds pinned Tesseract.js 7 and English model from npm. Build script copies worker, WASM variants and language data to same-origin `public/ocr` (ignored in Git); CI checks built `dist/ocr`. Browser lazy-loads the engine after user clicks Read and never sends screenshot bytes to external OCR providers/CDNs.
- Contrast-enhanced local Canvas processing caps source image at 12 megapixels/5 MB; native TextDetector and paste-text/manual workflows remain fallback options. OCR confidence is advisory, never an approval.
- Known limitation: English model may not read non-Latin names accurately. OCR quality against real in-game screenshots has **not** been measured; request unedited varied resolution/scroll/highlighted screenshots for benchmark before broad feature acceptance.
- No GitHub PR is production deployment authorization. The bastion is still serving Phase 2B code; Phase 3 and Mirror World migrations/storage/timer are not activated. User asked to prioritize application features over more VPS deployment steps.

## 2026-11-11 — Mirror World boss context and same-boss progression (PR pending)

- PR #7 (self-hosted Tesseract browser OCR) confirmed merged into `main` at `391e239`; current user direction is to continue developing practical guild functions instead of repeatedly touching production.
- Feature branch `feat/mirror-boss-insights` adds additive migration `0005` with a boss record version and append-only officer correction history; no changes to existing reviewed damage records.
- Authenticated `PATCH /api/management/mirror-world/bosses/:id` requires Guild Leader/Officer, strict Origin/CSRF, a reason, optimistic version and audit; Clerk can read boss context but cannot edit.
- Authenticated `GET /api/management/mirror-world/insights?bossId=&memberId=` shows up to 100 reviewed results (UI: latest 40), same-boss member only. It calculates duration-aware approximate average DPS and signed run-over-run changes with BigInt-safe exact ratios, and marks the *best within the displayed window*, not an all-time best.
- Explicitly do **not** infer missed sessions as zero performance, invent members, cross-compare bosses/classes, or silently equate roster Rating with verified GR. Current boss metadata revisions do not imply all prior events were fought under that revised taxonomy.
- No VPS, systemd, Nginx, runtime deployment or production SQL changes. CI and browser acceptance gates are pending; Phase 3 upload/timer and Mirror World `0004` remain prerequisites before production rollout of `0005`.

## 2026-11-11 — Guild League reviewed capture (PR pending; no production changes)

- PR #8 merged into main at `79d7e1c`. Core Guild League feature branch `feat/guild-league-reviewed-results` now builds on the existing auth/roster/evidence foundations.
- Additive migration `0006_guild_league_core`: match metadata, per-guild-member screenshot-tab observations, immutable corrections; Drizzle snapshot and journal included.
- Guild League match: opponent guild, event instant (UTC), nullable stage and reviewed result. Main and Sub battlefields are distinct. Per-tab stats are strict-validated DPS (kills/assists/total player/building damage), Support (deaths/revives/total healing/damage taken), Sub-only Strategy (unverified minion metric, flag repairs, boss finishers, total boss damage).
- DPS/Support/Strategy screenshot rows are **never merged by visual row index**. Uniqueness is (match,battlefield,tab,canonical member ID); the GET view consolidates by (battlefield,member ID). Unknowns remain null; explicit verified zero remains zero. Damage strings retain K/M/B/T raw display and are cumulative totals, not DPS rates.
- Manual-first screenshot review UI uses optional existing private screenshot upload; requires human approval and source reference. Each correction requires a reason, optimistic record version and an append-only audit trail. One member can appear in Main and Sub independently.
- Opponent-side individual statistics, team-wide objective summaries, screenshot OCR template calibration and bulk tab import are *not* implemented. Do not infer opponents as guild members or unseen players as absentees. Real TNW League screenshot benchmark remains pending.
- New route `/api/management/league` is protected by existing officer session and Origin CSRF middleware; clerks may record and correct reviewed scores, while confidential officer cases remain separately restricted.
- Production bastion still serves older compiled release; no production SQL migrations or restart authorized. Runtime prerequisites: Phase 3 evidence storage/timer and Mirror World migrations 0004/0005 before League 0006.

## 2026-11-12 — Guild League OCR candidate batch review (feature branch; NOT DEPLOYED)

- PR #9 was confirmed merged into main as `f504cac`. Guild League now has a validated per-match/per-battlefield/per-tab manual capture model, separate provenance per screenshot tab, and audited corrections.
- Feature branch `feat/league-ocr-batch-review` adds **experimental** browser-only Tesseract screenshot OCR, text parsing and a human-reviewed batch importer across Main DPS, Main Support, Sub DPS, Sub Support and Sub Strategy (same four-field parser with explicitly selected tab-specific mappings).
- Each OCR screenshot is explicitly labeled with match, battlefield and tab by the user; no automatic screen classification, no claimed real-image accuracy. Parser only proposes lines with name plus 4 rightmost metric tokens. Wrapped/partial/obscured rows can be missed; no inference of hidden players. Source lines and original image remain visible for side-by-side correction.
- Existing local worker/WASM/English model and seven-day private evidence are reused. Screenshots stay in the browser while reading; upload occurs only after approval. English-only OCR and real screenshot calibration remain open acceptance gates.
- Candidate rows default unchecked; exact roster/alias matches are suggestions, never evidence. Unknown values stay NULL and explicit zero stays zero; weird numeric glyphs cannot be saved until corrected. Main/Sub and five tabs are never mixed within one batch.
- New authenticated `POST /api/management/league/matches/:id/tab-results/batch` allows 1–50 reviewed rows under one explicit battlefield/tab/source. Strict Zod per-tab validation, roster membership verification, duplicate-member detection, CSRF origin, and single SQL transaction/unique-key rejection prevent partial or duplicate imports.
- No schema or dependency changes and NO changes to production Bastion/Inspector VPS. Test in CI and real browser, including actual TNW screenshots and mixed sort/scroll views, before merging/activating.

## December 8 — Guild Dossier overview

User approves overview inspired by prior dashboard screenshot, excluding readiness and attendance. Latest effective snapshot (capture time, upload fallback) drives recorded member count, exact BigInt total GR, floor average, positive known coverage, class distribution and top ten. Registry exact matches without identity/status warnings supply explicit combat roles; others remain unassigned. Show source filename, capture/upload time, uploader and registry coverage. Independent of selected historical comparison; refresh on save and manual refresh. Existing upload, comparisons, enrollment unchanged. API response additive, no schema migration/dependencies. PR28 navigation deferral remains independent. CI and browser acceptance pending.

Registry filter addition to flat-button release: name, observed class/position, assigned combat role, canonical status, known/unknown Dossier GR, latest-snapshot presence, name/GR sort (unknown last), clear, 25-row display pages. Fetch existing API pages up to its offset limit, warn on partial roster; no backend changes. Synthetic filter tests added; CI and browser acceptance pending.

## December 8 — member performance profile

Replace active manual weekly GR UI with current matched Dossier GR and read-only saved League history. Keep weekly GR tables/endpoints/audit data. GET /api/management/league/member-performance/:memberId returns exact current NFC canonical Aeternum name, latest 200 matching saved workbooks, per-field source entry, match context and own/rival same-class same-field peer totals as decimal strings, both current-whale-excluded and all-player cohorts. No raw workbook or unrelated rows in response. Main/Sub separate; totals exact, averages known-only, zeros included, absent/unknown excluded, reviewed estimates indicated. Trend chart metric selector with own/rival benchmarks, individual match details, no DPS inference, no auto alias linking. Mirror World placeholder pending ingestion redesign. No migration or dependencies; API restart/frontend required. Tests added, CI/live acceptance pending.

## December 8 — centralized whale designation

PR30 merged, feature CI passed, production deployment not yet verified. Move designation controls to Member Registry. GET /api/management/league/registry-whales returns marked Aeternum identities; PATCH /registry-whales/:memberId with strict marked boolean resolves exact current canonical name under row lock and writes existing league_whale_tags with actor/time and CSRF. Can mark before a League appearance. Registry filter and label use the shared exact-name designation. Rival Whale Tags panel in Registry selects saved match and uses existing source-row PATCH for opponents. League reviewer displays read-only tags and retains both exclusion controls; legacy endpoint retained for compatibility. No automatic rename carryover, source changes, new tables or dependencies. No inferred spending status; unmarked means not marked. CI and browser acceptance pending.

## December 8 — Mirror World boss presets

User-supplied in-game boss panels confirm Eddga Fire/Brute/Large Lv100; Orc Lord Earth/Demi-Human/Large Lv80; Dracula Shadow/Demon/Large Lv120; Orc Hero Earth/Demi-Human/Large Lv80; Goblin Leader Wind/Demi-Human/Medium Lv60; Drake Undead/Undead/Medium Lv60; Baphomet Shadow/Demon/Large Lv120; Amon Ra Earth/Demi-Human/Large Lv100. Monster level reference only, elemental level unknown. GET /api/management/mirror-world/boss-presets returns source metadata and matching status; explicit reviewer-only CSRF-protected POST reviewed:true installs missing records and fills null attributes on unambiguous nonconflicting existing bosses in a transaction, with actor/version/history on edits. Amon Ra/Amon-ra are known spelling variants; no automatic merging. No existing non-null values or sessions changed. User suspects event duration 600s rather than 900s; tentative new UI default 600s, editable, API legacy default unchanged. Total damage primary, duration-based DPS secondary; duration confirmation and real leaderboard extraction benchmark pending. No new migration or dependencies, no image assets committed. PR31 production verified. CI and browser acceptance pending for presets.

## December 8 — MW-02 consolidated screenshot review

PR32 merged at df4ad15; deployment not yet verified. Multi-source intake for existing Mirror World sessions: up to 30 PNG/JPEG/WebP or manual source pages, 5 MiB/image and 75 MiB aggregate; exact-byte SHA-256 duplicate prevention in browser batch, sequential same-origin English Tesseract; editable source-specific text, manual candidates, stable source page keys, per-row source evidence, full-batch overlap warnings, explicit selected-row approval, paginated consolidated review. Do not auto-merge repeated identities or ranks; retain gaps and raw damage strings. Existing batch API now accepts up to 200 rows with authenticated/CSRF-protected route-specific 128 KiB JSON parser (other routes retain 32 KiB). Transaction serializes batch writers for same session and rejects existing member/rank overlap, validates evidence IDs, inserts atomically. Legacy manual writes keep existing semantics; no new rank uniqueness constraint. Private evidence uploads remain separate (5 MiB, 30/hour shared limit, 250 MiB quota, 7-day retention); retry in same screen reuses uploaded IDs, abandoned uploads expire normally. Source rows remain stable member UUIDs. No new dependency, schema migration or paid OCR. Real leaderboard benchmark/region calibration, permanent evidence policy, same-boss analytics and player integration remain pending. Synthetic tests added; CI/live acceptance pending.

## December 8 — Guild League Notable Mentions

Read-only Notable Mentions card before importer, independent selected saved workbook (latest on page by default, paginated history), Aeternum/rival, recorded class, Main/Sub and include marked whales toggle default off. Six metrics: Kill, Revive, Endure (Damage Taken), Building Damage, Assist, Player Damage. Top five positive known values per exact guild/class/field, descending numeric, equal rank for ties with alphabetical/source row cutoff; unknown/zero omitted from mentions but known zero included in coverage. Current exact guild/name whale tags reused; pause non-whale view if tags unavailable, all-player view explicit. Reviewed overflow estimates labelled. No cross-field or cross-match sum, no grading or source modification. Refresh after successful upload; source selection independent of importer. Frontend only; tests added; CI/browser acceptance pending. PR34/35 separate.
## December 8 — compact registry composition

Replace redundant registry KPI cards with clickable active-member class counts and shares. Use existing registryFields observed class fallback and exact filter key, include unknown class, exclude non-active statuses, label partial roster if loaded count is less than API total. Clicking class replaces filters with active status + selected class and resets pagination; all active clears class and other filters. Compact latest Dossier synchronization summary retains source date/name, matched coverage, unresolved enrollment/review actions, refresh and expandable data policy. No changes to Dossier dashboard, identity, source, API, auth or schema. PR34 auth work separate; CI and browser acceptance pending.
## December 8 — officer onboarding credentials

PR33 merged at de724fc; deployment not verified. Existing mustChangePassword server gate retained. Leader create/reset accepts omitted temporaryPassword to generate 192-bit random base64url credential; plaintext returned only in successful authorized no-store issuance response, never persisted/logged or listed. Legacy caller-supplied password remains accepted (create ID response, reset 204). UI generates by default, masks/reveals/copies once, clears on dismissal, labels password setup pending, no own reset/disable control. First-login and voluntary change confirm new password, require existing password (12–128 new), reject reuse of current credential, rate limit, replace sessions atomically. Login/change lock account row and revalidate observed hash/active status, change revalidates session; reset invalidates prior sessions. No new schema/dependencies; temporary credential has no time expiry and becomes invalid upon change/reset/disable. Auth integration tests cover generated credential, management gate, reuse rejection, revocation and reset. CI and browser acceptance pending.

## December 8 — dashboard-first Guild League

PR34–36 merged at 6848362; live deployment not verified. User requests officer-friendly hierarchy, important information first, importer below. One paginated saved match selector and latest saved workbook auto-open; shared source rows and whale tag fetch for highlights and analysis, Main/Sub linked (combined only for detailed analysis, highlights explicitly Main when combined). Match result/date and battlefield counts first, six notable rankings, expandable existing detailed analytics, secondary collapsed import at bottom. Preserve anomaly review, atomic save, source download, flags, history and raw rows. Unsaved preview replacement/discard requires confirmation; saved match opens on successful save; no auto save, backend/schema/dependency changes. CI and browser acceptance pending.

## December 8 — approved officer-first UX refinement (UX-01–08)

Owner approved the frontend audit and layout backlog. Incremental commits in one review branch: mobile navigation restored, compact account disclosure, remove database jargon, class composition first, basic/advanced registry filters, full-width member profile with Overview/League/Mirror tabs (Mirror profile integration still planned), officer list first with secondary onboarding form, latest effective Dossier auto-open and earlier loaded-page baseline suggestion, snapshot source/history and intake secondary, boss-scoped Mirror session selection and leaderboard before review intake, explicit Manila time, collapsed boss correction and source details, top-three/five notable display and separate League analysis tabs with explicit Combined scope. Existing review gates/permissions/formulas retained; no schema/API/dependency changes. UX-08 shared CSS and responsive/focus refinements; authenticated browser acceptance and CI pending. New historical guild charts, biggest-improvement analytics, Mirror class/whale benchmarks and MW-04 remain separate feature work; no invented historic classes. Latest Mirror session list capped at existing 100; Dossier baseline suggestion limited to loaded history page. Deployment separate after review.

## December 8 — Notable Mentions all-class and combined scopes

User requests All Classes and Combined filters. Default All Classes; rank across all recorded jobs or a selected job. Shared Main/Sub/Combined scope with detailed analysis. Combined notable ranks one exact guild/name per metric, using highest known observed value across matching battlefield rows (class filter first, Main wins identical value ties); never sum unverified additive metrics. Show selected source class/field and reviewed estimate label, distinct name coverage in Combined, retain zero/unknown and whale behavior. Existing detailed Combined remains battlefield-entry analysis; explain difference visibly. Balance six metric cards in 3/2/1 columns. No API/schema/dependencies, synthetic tests added, CI/browser acceptance pending.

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

PR #46 open: Mirror World intake reliability and leader-only session archival. Structured local English OCR uses cream row geometry with separate rank/name/damage crops, fallback to existing generic OCR; partial results and conservative name suggestions remain reviewed. Local equivalent geometry detector located 135 rows from 23 supplied screenshots; real browser OCR field accuracy and timing not yet measured. CSV/XLSX import allows optional Session ID and Source Reference; selected session supplies blank IDs, conflicts rejected, and sheet filename/row supplies missing reference. Legacy five-column exports remain compatible; bounded namespace-aware XLSX plain-cell fallback. Bulk selection chooses one identical matched observation, excludes exact saved results, and leaves disagreements visible. Migration 0014 archives sessions with actor/reason/time and expected count, leader only, no physical deletes; archived results excluded from active reads and writes. Restore UI, wider Guild League/Dossier deletion and member roster organization remain follow-ups. CI/browser acceptance pending; no production changes.

## December 8 — membership lifecycle and encounter review

Membership lifecycle follow-up to merged PR #46: retain existing canonical UUIDs, ACTIVE/INACTIVE/ON_LEAVE/LEFT plus REMOVED. Dated status changes and reasons reuse append-only member_changes; officers/leader can mark departure/return, REMOVED and reinstatement from REMOVED leader-only. Mirror World session-bound index marks eligible/excluded/review; current former members excluded from bulk selection, known nonmembership blocked in new server writes, uncertain historical periods require explicit reviewed acknowledgement, saved history unchanged. Current roster default and CSV export exclude former members; Dossier discrepancy review opens existing profile, never infers departure or rejoin. No schema/dependencies. CI and browser acceptance pending; broader Guild League current-only reporting and roster planning follow separately.

## December 8 — Strategic Command first Party Builder increment

Branch feat/strategic-party-builder based on merged PR #47 main d41c4437e7742516d28af5becf847e0389e1294f. ORG-01 adds Strategic Command navigation, responsive sticky member pool, class/role and GR/CP filtering, party cards, native drag/drop and select/assign, raid labels Alpha/Bravo/Charlie independent of lanes, configurable Main/Sub capacities, Reserves, party leaders, shared drafts, clone (drop former), draft text copy, optimistic version checks and leader archival. Migration 0015 creates plan/party/assignment/history tables with composite FK and unique assignment constraint. No new dependencies. No production changes. Synthetic and database integration tests added, CI and real browser acceptance pending; local git clone blocked by DNS. Backup/migrate 0014 if not already applied, then 0015, build/restart only after explicit deployment approval. Maps, PvP intelligence, availability, revision viewer and final publishing remain separate work. Do not assume map zone coordinates or game capacity rules.

## December 8 — ORG-01B League-first planner

Production ORG-01 observed in owner screenshot (144 current members, saved v1 with six assigned, Main 1/Sub 5). Prior migration retry applied 16/16 using transient systemd-run with root-only EnvironmentFile and unprivileged aeter service user. Owner approved replacing default Mirror World selector with Guild League. Branch feat/planner-league-intelligence: latest reviewed match, workbook-first/screenshot fallback, exact Aeternum identity, role-specific cards, scoped historical totals, metric sorting and threshold, optional PvE disclosure. No migration/dependencies or saved draft modifications. Unit/API tests added; CI and authenticated browser acceptance pending. Build and API restart plus static publish after reviewed merge, no DB migration required for this slice if deployed 16/16 remains confirmed. Keep migration env 0600 root:root, avoid global restrictive umask on static assets. Map annotations deferred; multi-match analytics and role-aware tactical recommendations future.

ORG-01B also includes class-colored borders and group headings, shared ClassBadge with temporary monograms. Exact supplied reference logos are not bundled; need individually supplied/authorized assets and class-to-file mapping. No public asset copying or third-party runtime dependency.

## December 8 — Class artwork follow-up

PR #50 already merged at 49fc295d493de50863724feeb8e48e55c1e8377f; its PR CI passed. Production deployment of #50 not yet independently verified. Branch feat/authorized-class-artwork maps all 37 supplied 60px WebPs, icon-derived family accents, spacing/case aliases and fallback. Artwork bytes intentionally not committed to public repo. Operator must confirm applicable usage rights, transfer original class-icons.zip privately, verify digest 35566c8cace6d59f386f78b06c429307c7f69262fbff748d67dd4aff6fddbacf and run sudo python3 scripts/install-job-icons.py /path/to/class-icons.zip from reviewed checkout. Authenticated API reads only allowlisted WebPs from /etc/aeter-tnw/job-icons. No schema/dependencies. No artwork installed or deployed by assistant. CI/browser validation pending; Flurry Dancer exact icon not present, retain monogram and archer-family accent pending confirmation. Scope planner cards/group headings only; broader shared component adoption later.

## INT-01 — League visual distinction

Separate branch feat/league-guild-distinction from merged PR51 0876dab. Owner approved gold Aeternum vs crimson opponent treatment, quick filters, class artwork and comparative intelligence. Existing LeagueExportPreview, LeaguePlayerReview, LeagueClassPerformance and LeagueNotableMentions extended. New shared LeagueGuildComparison and pure helpers use exact guild identities and known-value BigInt totals with coverage/estimate indicators. Original source rows remain unchanged; opponent remains external. No API/migration/dependency changes. Existing ongoing PR50/51 VPS deployment is independent and must not be switched mid-checkpoint. New tests added; CI and browser acceptance pending. Exact artwork still requires authorized private installation from PR51. Cross-match scouting deferred.

## INT-02 — Opponent Dossier

Branch feat/opponent-dossier from merged PR52 cc56e57. Adds authenticated existing League router GET /opponents?offset= and /opponent-dossier?guild=&limit= (1–20), metadata-only index and selected-guild historical summary, no raw workbook bytes or home roster data. New Guild League tab keeps unsaved battle review mounted; on-demand dossier fetch, responsive class composition, encounter results, recurring exact-name table and clear scope limitations. No new dependencies/migrations. Unit and authenticated integration cases added; CI/live pending. INT-03 player metric histories and INT-04 pattern analytics remain separate. Current VPS release still unverified; finish pinned deployment or deliberately retarget after fresh preflight and backup.

## Class visuals — Member Registry

Owner requested reuse of installed class logos in Member Registry. Shared ClassBadge and classAccent now appear in member rows, selected profile header and active class composition tiles; existing registryFields observed-class fallback and exact filter keys retained. Frontend only; no new artwork, schema, dependencies or permissions. Consolidated PR50–53 baa75f7 deployed with successful origin checks; authenticated UAT and artwork rights still pending. Registry update is separate, CI and browser acceptance pending.

## UX-02 — Interface density and sticky navigation

Branch feat/ux-02-density-sticky from merged PR54 fddc633. Production baa75f7 server smoke passed; PR54 artwork and UX-02 can be published together after CI. Source reviewed across League, member profile, Guild Dossier, Mirror World, Opponent Dossier and Strategic Roster; CSS and markup only. Sticky restored at match level, explicit pin switch, ranking row right inset, compact profile with GR beside identity, section cards and responsive spacing. Browser/viewport/keyboard checks pending; verify sticky throughout comparison and detail, unpin, scope synchronization, row alignment, profile actions, class filters and small screens. No live deployment performed.

## MW-UX-01 — Mirror review workspace

UX-02 PR55 deployed, origin checks passed. Owner requested exception-focused Mirror spreadsheet resolution and supplied leaderboard screenshot showing misaligned row headers/borders. MW-UX-01 branch adds shared OCR/spreadsheet status filters, searchable identity picker with bounded suggestions, additive globally conflict-aware bulk selection, sticky review controls, and scoped leaderboard row-header alignment, historical class badges and readable scroll styling. Tests added; CI and live browser review pending. No API, DB, dependency or asset changes.

## ORG-01C — Compact raid board

PR56 merged, held for consolidated deployment at owner request. Planner compact/raid branch builds from 5eca9cca. Added shared compact cards and independent stats disclosure for assigned/unassigned players, global and party expand/collapse, optional selected metric, four-party responsive Main grid, raid summaries, new-draft template and explicit fill action. Existing plans retain their structure and assignment/save semantics; no runtime backend/schema/dependency change. Tests added; CI, browser/UAT and artwork usage rights pending.

## December 9 — INT-02B direction approved; current release unchanged

Owner requested persistent opponent guild data as a strategic intelligence foundation and approved the direction and proposed order. Live GitHub main was verified at a59864b67185503a6e70a44c1caf5a791a98b6b5 (PR57); PR56 and PR57 merged, individual and main CI succeeded. Consolidated diff from deployed frontend checkpoint 402f8b4 contains frontend, documentation and two tests under apps/api/src only. Production still requires VPS preflight, rollback backup, publication approval and authenticated browser acceptance. No later deployment evidenced.

This documentation-only branch records INT-02B after the current release acceptance and before ORG-02. It does not retarget the pinned frontend release, implement a new schema/API or authorize deployment. Keep this branch unmerged until the current release checkpoint is reconciled. INT-02 read-only native-workbook dossier remains unchanged. Next feature design must verify actual schema/import lifecycle and agree on identity, archival/retention and manual scouting policies; preserve source history, separate opponent observations from Aeternum members, and avoid duplicate battle metrics. No real opponent or private guild records are included.

## December 9 — INT-02B.1 implementation branch

PR58 merged at d9f55129e20496fc44099a98e991b8e969edc395 (docs only). Owner requested batch implementation and approved starting batch one. Branch feat/int-02b1-opponent-registry-foundation introduces additive 0016 and read-only preview with synthetic unit and isolated DB integration tests. No writer, automatic population, changes to existing League routes, frontend, dependencies or production services. No live database access or production migration performed. The preview is intentionally bounded and reports aggregates only. Source mismatch/case variants must be reviewed before subsequent backfill. Run CI for typecheck, Drizzle generation consistency, isolated migration and tests; do not claim pass until verified. Current PR56–57 pinned publication and browser acceptance still unverified; PR58 documentation-only changes may be included only after explicit target reconciliation. Next batch remains review-gated.

## December 9 — INT-02B.2 collection branch

PR59 merged at 47fec4c24f8de504a26ab521a0101236d2ad6015; PR CI 48273315420 and main CI 48288001680 passed. Owner continued batch workflow. Branch feat/int-02b2-opponent-collection implements source-bound dry-run/apply backfill and reviewed workbook transaction enrichment. New saves with identity ambiguity preserve workbook but skip linkage and surface review notice. Backfill reuses existing exact labels and links, refuses flags/changed digest and rolls back on conflict. No new migration beyond 0016. CI and browser acceptance pending; no actual production preview/apply, migration or deployment performed. Current PR56–57 acceptance remains unverified. Consolidated later release must explicitly reconcile target, backup and migration, then deploy updated writer before running the operator-approved backfill. Do not infer server or alias identity.

## December 9 — INT-02B.3 registry workspace branch

PR60 merged at 59cd0fec8f29ea6aa32d56729d62b5b46905c157; PR CI 48289157860 passed, main CI 48305293811 was in progress at branch creation. Branch feat/int-02b3-opponent-registry-ui adds bounded read-only persistent registry endpoints, officer-facing directory, all-linked-history profile, encounter and observed-name pagination, global coverage, unlinked source list and legacy dossier fallback. Tests added; CI and authenticated browser acceptance pending. No schema/dependency or writer changes. No production deployment, preview or backfill performed. PR56–57 frontend acceptance remains unverified. Next batch is release/reconciliation acceptance, not a new feature; actual source conflict handling and cross-server/alias policy remain unresolved and must not be silently bypassed.

## December 10 — Production checkpoint and ORG-02.1 branch

Owner VPS output confirms consolidated PR56–61 publication at 367e8606307959bfebf1e7f260bb09cfedfb9e57; CI 48306778837 passed; migration 0016 applied (17 total), runtime registry grants SELECT/INSERT only, API PID 2700366 healthy, origin frontend index SHA-256 7bf998d7c2c876c78a0279608e7ace034b0dedba8a4b80b4f4147d240e8fd12e. Verified rollback backup /home/debian/aeter-backups/pre-pr61-20261209-133605. Read-only reconciliation then approved digest backfill linked all 5 existing workbooks to 5 provisional guild identities; 0 unlinked/inconsistent/duplicate labels; server unknown for all. User screenshot confirms authenticated directory/profile and coverage; other browser checks and isolated restore test remain pending. No additional live deployment performed.

Owner approved tactical whiteboard with optional grid and supplied Main/Sub maps. Branch feat/org-02-1-tactical-board-foundation implements dependency-free React/SVG foundation, verified local-only map copies, independent viewport state and grid, zoom/pan/reset and keyboard controls; neutral fallback. No actual map bytes, network upload, API/schema changes, shared saved boards or party positioning yet. CI and UAT pending. Confirm artwork usage rights before private shared installation or export. Subsequent batches drawing, party tokens, persistence and briefing; not authorized for production until release review.

## December 10 — ORG-02.2 drawing branch

PR62 merged at c7b08c902d79ecf7bb6c1b242525c632e6c603b5, PR CI 48353820385 and main CI 48356377635 passed. Owner continued batch sequence. Branch feat/org-02-2-tactical-drawing adds bounded normalized vector annotation state, render layer and interaction controls, independent history, local navigation guard and clerk exploration-only UI. Synthetic unit tests added; CI and authenticated UAT pending. No API, schema, dependency, artwork redistribution or server changes. No deployment since verified 367e860 production checkpoint. Earlier browser acceptance remains partial. Next ORG-02.3 integrates existing party references; shared save and export deferred. Map rights still unresolved.

## December 10 — ORG-02.3 party deployment branch

PR63 merged at 26423fceab5726e18b3357cf393a9a49f507638d, PR CI 48358568924 passed, main CI 48367131054 initially in progress. Owner explicitly continued. Branch feat/org-02-3-party-deployment adds local roster-linked party tokens with field constraints, saved formation UUID/version selection, existing GET endpoints only, member directory inspection, desktop drag/click/center, shared annotation history and conservative source-change cleanup. Unit tests added; CI and browser acceptance pending. No production deployment since 367e860, no new dependencies/migration/API changes or artwork bytes. Local drafts still transient; member names/class/role/status are current loaded registry values, not frozen metrics. Source version is not continuously synchronized. ORG-02.4 persistence is next; no server writes or inferred tactical positions in this batch. Previous INT-02B/PR56–57 acceptance still partial and map rights unresolved.

## December 10 — ORG-02.4 persistence branch

PR64 merged at da8957da31341665ec9a943dd6ffb24ae6b86f9f; PR CI 48368220039 and main CI 48377575341 passed. Branch feat/org-02-4-persistent-strategies implements append-only tactical_strategy_revisions (0017), server validation, immutable source revision FK, current-source/expected-version write checks, authenticated list/revision/detail/create/update routes and explicit browser save/open/copy. Migration snapshot manually derived from 0016; require drizzle generation consistency and isolated DB CI before merge. Tests committed but not executed locally; no production migration or deployment. Production remains verified 367e860, 17 migrations; release 0017 would bring count to 18, runtime SELECT/INSERT grants for new table only. Historical strategies reopen original formation snapshot; stale source cannot be saved without explicit active formation reload. Current member details are not frozen. Map bytes, viewport and undo history excluded. No delete or realtime collaboration. ORG-02.5 briefing/export and consolidated acceptance next; rights and remaining earlier UAT unresolved.

## December 10 — ORG-02.5 briefing branch

PR65 merged at c274f77dbda9d3a7cba4dfe1ad9a0d6ac38d7678; PR CI 48404442028 passed, main CI 48510439200 initially running. Owner approved continuing final implementation batch. Branch feat/org-02-5-commander-briefing adds native full-viewport read-only briefing, optional fullscreen and layer controls, local neutral PNG export after explicit confirmation for unchanged saved officer revision. Game artwork removed before serialization; no shared installation, new API/schema/dependencies or publication. Unit tests committed, actual PNG/DOM/browser behavior unverified. Production remains last verified 367e860 (PR56–61, 17 migrations, 5 historical opponent links). Consolidated ORG-02 deployment requires 0017 and least privilege grants, fresh backups/preflight, verified build, explicit approval and live UAT. No production changes made in ORG-02 implementation. Asset rights, official tactical positions and earlier browser acceptance remain open.

## December 10 — Guild officer feedback branch

Owner provided four feedback items: missing Gypsy icon, reorder members within party, publish roster image for Discord based on prior Sheets layout, cap Sub party cards at four per row. Branch feat/roster-officer-feedback implements these with existing API/schema, no dependencies or new artwork. Tests added, CI and browser rendering pending. ORG-02 release target ffafd04 merged and CI 48513250946 passed. Owner terminal output verified fresh backup /home/debian/aeter-backups/pre-pr66-20261210-094306, successful staged build, migration 0017 applied (18 total) and new-table SELECT/INSERT-only runtime grants committed. API/frontend publication scripts supplied but completion output not yet provided; do not claim live ORG-02 acceptance. Roster feedback branch not deployed. Prior UAT and rights gates still open.

## December 10 — Default battlefield maps branch

PR67 merged at 2157e5a081e8d92316b205fc68d5ca44ce2381d1; PR CI 48523627752 and main CI 48536702712 passed. Owner requests default maps Main 30020/Sub 30021. Branch feat/default-battlefield-maps adds authenticated verified map read endpoint and automatic loading with neutral/local fallback, tests and docs. No actual artwork installed or committed; internal distribution permission remains unresolved. CI/browser UAT pending. No migration/dependency changes. ORG-02 migration/grants verified from prior output; production API/frontend publication not yet confirmed. Do not assume PR67 deployed.

## December 10 — Roster publication typography

Production PR67–68 verified at 78d4daa from owner VPS diagnostics: API map asset checksum and frontend/origin index checksum match, health/readiness and unauthenticated map 401 pass; map files installed and verified as aeter (root:aeter 0640). Internal artwork permission remains unconfirmed. Backup /home/debian/aeter-backups/pre-pr68-20261210-122935, previous API retained. Owner screenshots show Main export with GR and Sub preview/export without GR; owner approves layout and requests larger player names. Branch fix/roster-publication-name-size changes canvas name type from 19px to 25px, line spacing 23 to 30, shared member height calculation; other layout and permissions unchanged. Mock canvas test added; CI and real browser typography check pending. No API, database or dependency changes, frontend-only deployment after approval. Other UAT gates remain open.

## December 11 — Roster Editor RBAC branch

PR69 merged at 67a45904349259758c979264ecadfcc564b651b6; PR CI 48548511522 and main CI 48597029643 passed. Owner paused deployment to add roster-only access. Production last verified 78d4daa (PR67–68); PR69 frontend publication not confirmed. Branch feat/roster-editor-rbac adds ROSTER_EDITOR login role, leader provisioning, dedicated Strategic Command shell, exact management method/path allowlist, positive review/edit guards, fixture-based unit and PostgreSQL integration tests. Existing accounts not changed; no migration/dependency. No actual accounts provisioned or deployment in this branch. CI and authenticated browser UAT pending. Tactical Whiteboard intentionally excluded (separate tab), no archive or account admin, planning metrics retained. Existing-account role reassignment/per-formation permissions deferred. Prior artwork rights/other UAT gates remain open.

## December 13 — Dossier member reconciliation / planner sync
Owner reported saved formations were made before Dossier enrollment and approved a focused fix. Branch fix/dossier-member-reconciliation from PR70 merge 573a70c. Adds latest-effective-snapshot current membership review with explicit new, rename and dated departure actions, immutable member UUIDs and aliases, former-member archive view, snapshot-scoped NEW mark, compatible immediate-prior comparison decision, and planner Sync Members refresh that retains assignments/unsaved edits. Guild Leaders/Officers only can apply live identity/status changes; roster editors retain their existing limited read/plan rights. No schema/dependency change, no automatic departures, no raw workbook or verified weekly GR edits. Ambiguous aliases and former members appearing again still require existing manual Registry review. Historical comparison review remains distinct from live registry changes. CI and authenticated browser/database acceptance pending; no live deployment performed. Verify rename, departure, new enrollment, stale snapshot/version, role denial, archive and preserved saved/unsaved formation before release.

Added isolated authenticated PostgreSQL integration coverage for canonical rename, new enrollment, departure, historical comparison, source/version conflicts, CSRF/RBAC and saved roster preservation. Avoided additional lock privilege on append-only comparison review table; competing version insert uses existing unique constraint and transactional rollback. Tests not yet executed in local environment.

## December 13 — Duplicate enrollment correction
Owner reported multiple flagged former IGNs after renamed characters had already been enrolled. Branch fix/duplicate-enrollment-review from merged PR71 684a9ef. Adds Guild Leader-only Changed name / merge action directly to Registry membership exceptions, selecting an exact latest-snapshot matched duplicate and previewing blockers before confirmation. Scope deliberately limited to pristine snapshot-enrolled duplicates without edits, aliases, dependent records or formation revisions; do not attempt general record merges or silently discard conflicts. Transaction preserves original UUID, roles and assignments, appends former IGN alias and audit links, retires duplicate UUID under a reserved archive name and corrects compatible immediate-prior comparison. No schema/dependencies; no hard deletion or production mutations. Original-name manual whale tags require manual review. CI and authenticated UAT pending. Historical aliases and restored membership are not automatically inferred.

## December 13 — Scoped Roster Editor RBAC
Owner approved Main/Sub/All account-level editing scope and existing account access changes. Additive migration 0018 defaults existing accounts to ALL (no silent downgrade). Leader-only role/scope change with optimistic expected access, session revocation and audit; protected Guild Leader accounts. Scoped editors edit existing shared formations only; other fields, reserves and global settings remain read-only. API compares protected parties under plan lock and rechecks current account under shared lock. Browser export controls limit scope for convenience, not confidentiality (both rosters remain readable). CI, migration generation consistency and authenticated UAT pending; no production migration or permission changes performed. Verify runtime grants for new column and existing role update before deploying.

PR73 first CI stopped at TS2345 in planner/routes.ts: DB varchar field inferred as string. Fix validates each stored field against the existing battlefield enum before passing it to scope authorization (no unchecked assertion). Unexpected stored values fail closed. New CI pending; no migration or production changes.

PR73 CI run 49135621698 passed typecheck, Drizzle consistency, production build, OCR asset check and isolated migrations; 126/127 tests passed. Test 99 failed in fixture teardown deleting roster_plans while roster_parties remained (0015 restrictive FKs). Fix test-only cleanup: assignments, parties, history, plan; close pool even on cleanup failure. No authorization assertions removed, no runtime/schema changes. Teardown may have masked earlier assertion failures; full rerun required before claiming success. No production changes.
