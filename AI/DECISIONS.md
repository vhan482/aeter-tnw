# Decision Register

## December 8 — approved officer-friendly UX standard

Project owner explicitly approved the four-principle hierarchy after the Guild League dashboard-first change (PR #37). Adopt [AI/UX_STANDARD.md](UX_STANDARD.md) as the canonical design standard across Aeternum. Information first, exploration second, data entry third, technical details on demand. Apply to future changes and incremental redesigns; do not treat presentation simplification as permission to relax safeguards or expand feature scope.


## December 8 — flat action styling

D-V2-19: Use shared flat, restrained dark workspace button styles, gold primary action, underline tabs, muted secondary controls, visible focus and explicit selected states. Limit change to authenticated workspace, no workflow/data changes; retain login styling and existing layout.


## December 8 — deferred officer modules

D-V2-17: Hide Attendance and Member Action Center from active navigation until the user defines their workflows. Retain implementation, backend and data for later reactivation. This is UI deferral, not API authorization changes or deletion.


## December 8 — registry-first Members workspace

D-V2-16 supersedes the default view portion of D-V2-14: Member Registry first and default; Guild Dossier second for uploads and historical growth. Existing tab behavior and data contracts otherwise unchanged.


## December 8 — Guild Dossier registry bridge

D-V2-15: Rename snapshots/growth to Guild Dossier, reflect latest source in Member Registry. Use explicit reviewed enrollment of selected unmatched distinct names rather than silent automatic enrollment; latest by capture or upload fallback. Exact canonical name match, normalized/case-insensitive collision and alias checks; no auto rename or status changes. Existing class/rank/GR shown as source observations, canonical profile/verified weekly GR unchanged. No global identity reconciliation in this increment.


## December 8 — file format parity and Members navigation

D-V2-14: User requests CSV or Excel intake for member snapshots and Guild League. Accept UTF-8 CSV and modern XLSX using existing typed validation, no legacy BIFF XLS parser or dependency added. League CSV must explicitly label Battlefield, one file per match. Reuse byte/hash storage; exact-byte duplicate detection only (different encodings can be distinct uploads). Keep Members as one sidebar item, default snapshots/growth and secondary registry tab. Existing roster/weekly GR independent.


## December 8 — reviewed membership changes

D-V2-13: Missing names alone are not evidence of leaving or joining. Officers explicitly confirm new/left or connect two unmatched old/new names. Decisions apply to the chosen chronological pair, are reversible and versioned separately from immutable workbook bytes. Zero Gear Score treated as unknown for growth, source value retained. No global alias merge or canonical roster lifecycle changes yet.


## December 8 — native member growth snapshots

D-V2-12: User requests dated roster workbook snapshots and historical GR comparison, excludes online status. Use separate immutable snapshots from canonical members/verified weekly GR, explicit Gear Score review, exact normalized character-name matching only, optional capture date, actual upload timestamp. No automatic member lifecycle changes, no inferred permanent Id. Cross-module identity reconciliation deferred.


## December 8 — whale-aware review benchmark

D-V2-11 supersedes listing-only limitation of D-V2-10: user requests marked whales excluded from damage review. Keep listing filter independent, default peer-review exclusion on for saved matches; officers may explicitly select all-player peer review. Marked subjects receive no review flags/highlights in exclusion mode; both guilds' marked players are removed from all individual peer benchmarks. Full-match class totals remain unfiltered. Preserve coverage and role/context safeguards. No auto classification or source mutation.


## December 8 — manual whale listing exclusion

D-V2-10: User requests per-player toggle and listing filter. Use manually marked exact guild/player identities shared across saved matches, not automatic gear/damage/spending inference. Exclude whales affects individual listing only; no change to performance baselines, flags or lineup. Labels are reversible and non-disciplinary; redesign deferred.


## December 8 — reviewed negative source values

D-V2-09: User approves explicit plain-language anomaly review. Negative safe integers can be excluded (null) or, for damage/healing counters in signed int32 range, accepted as a possible unsigned interpretation (raw + 2^32). Game counter implementation and number of wraps unverified. Counts never recovered. No automatic correction; raw, suggestion and decision preserved in immutable source rows. No post-save editing in this increment.


## December 8 — Guild League workbook-only UI

D-V2-08: Retire League screenshot/manual entry interface in favor of native XLSX; retain historical tables and existing API compatibility. Other modules' OCR unaffected. Low contribution flags are opt-in, one explicitly selected class and independent review metric, not inferred role or universal DPS ranking. Default normal browsing has no flags; select relevant metrics per class/assignment.


## December 7 — confirmed Guild League metric terminology

D-V2-07: User confirms Endure = Damage Taken. Use Damage Taken for display; retain Endure as the native header and stored metric key for provenance and compatibility. No schema migration or data conversion. Monster remains unverified.


## December 7 — native workbook storage approved

D-V2-06: Store original XLSX (2 MiB maximum) as PostgreSQL BYTEA, with server-validated structured JSONB row snapshots, match linkage, uploader and SHA-256. One immutable workbook per match, unique source hash globally. Existing screenshot records are independent, not summed with exports. Shared authenticated access, no extra service, no automatic roster enrollment; correction/version workflow is follow-up.


## December 7, 2026 — lightweight release policy (approved)

D-V2-05: Basic build/typecheck, small releases, user-operated VPS deployments and live officer acceptance replace the earlier full-v2 release gate. No dedicated staging or heavy CI expansion; protect existing data and authentication. Backup before risky migrations. Do not claim deployment without evidence.


## December 7, 2026 — approved product direction

- D-V2-01: Native Guild League exports primary; screenshots fallback; preserve historical records.
- D-V2-02: Side-by-side own/opponent lineup and class performance comparison, configurable class display/order and officer dashboard preferences.
- D-V2-03: Team Planner promoted to P0; manual assignment first, configurable capacities, no assumed game rules.
- D-V2-04: Incremental delivery on existing stack, starting with browser-local preview; no new paid services or production changes from feature PRs. Member portal is proposed next, not a relaxation of current officer-only security.


Each decision has status **Agreed / Proposed / Unverified / Deferred**. Add a date and why it changed. **Agreed future** means direction accepted, but not scheduled for MVP.

| ID | Status | Decision | Rationale / caveat |
|---|---|---|---|
| D-001 | Agreed | One small self-hosted app, no Supabase | Guild hobby project; minimize cost |
| D-002 | Agreed | PostgreSQL authoritative; Google Drive evidence; Sheets reporting/import | Keep structured data correct and allow familiar reporting |
| D-003 | Agreed | Weekly member roster/GR baseline | GR changes relatively slowly, reduce event OCR cost |
| D-004 | Agreed | Mirror World total damage divided by 900s for 15-minute average DPS | Screenshot represents accumulated damage, not rate |
| D-005 | Agreed | Boss race/size/element/element level tracked | Fairer matchup-based performance interpretation |
| D-006 | Agreed | Guild League Main/Sub, DPS/Support, plus Sub Strategy | Role-aware metrics and actual UI layouts |
| D-007 | Agreed | Guild Siege K/D/A, points, damage and healing | UI exposes compound results |
| D-008 | Agreed | Attendance BEFORE/DURING/AFTER for League, Hazy Forest, Siege | Three observations capture more context; not proof alone |
| D-009 | Agreed | Member Action Center for reasons, officer notes, AFK/AWOL follow-up | Officer workflows beyond monitoring |
| D-010 | Agreed | OCR local/free first + clerk review | Lower API costs and fewer silent extraction mistakes |
| D-011 | Proposed | React/Vite/TS + Express + Drizzle + PostgreSQL, Docker Compose | Fits preferred stack and small server |
| D-012 | Superseded | Co-host on upgraded OVH Zulip VPS | Replaced by bastion/utility candidate; Zulip must remain untouched |
| D-013 | Proposed | Administrator OAuth for private Drive/Sheets integration | Avoid member-by-member Google auth |
| D-014 | Unverified | Roster `Rating` is actual `Gear Rating` | Must check game UI before using as weekly GR |
| D-015 | Unverified | Siege Emperium number's exact definition | Keep raw neutral field |
| D-016 | Unverified | Sub Strategy first minion metric label | Screenshot header overlaps |
| D-017 | Deferred | Unified cross-role performance score | Unfair and opaque until we gather data/validate methodology |
| D-018 | Proposed | Role-gated local accounts, officer-private action notes | Appropriate access without third-party auth |
| D-019 | Unverified | Guild-specific AFK/AWOL/absence thresholds | Leadership must define, never infer from online status alone |
| D-020 | Proposed | Google Sheets imports require review/diff/approval | Prevent unintended overwrite/data divergence |
| D-021 | Agreed future | Team/party planner for League and Siege | Use roster, role and likely availability; manual assignment first, auto-fill as optional suggestion |
| D-022 | Deferred | Guild Auction and Polarity Zone tools | Reference UI ideas; no confirmed Aeternum requirement or game rules yet |
| D-023 | Proposed | Prioritize Attendance + Member Action Center before complex performance OCR | Delivers immediate clerk value on top of roster/GR |
| D-024 | Agreed | Planned squad assignment does not prove event participation | Keep party planning separate from observed/confirmed attendance |

| D-025 | Proposed | Host on existing Bastion/Inspector utility VPS | User preference on 2026-11-10; 1 vCPU/~2 GB/20 GB and sensitive SSH role require suitability/security check |
| D-026 | Agreed | Yarn 4 via Corepack (node-modules linker) | Consistent package manager for React + Express; commit yarn.lock after first online install |
| D-027 | Agreed | Develop locally first; no VPS changes in foundation PR | Protect existing bastion/inspection services and allow isolated testing |

| D-028 | Agreed | Management app has officer-only accounts; no public user registration | Guild Leader, Officer and Clerk can sign in; ordinary guild members have no dashboard account |
| D-029 | Agreed | Guild Leader provisions/disables officer accounts | First leader via console bootstrap; no open signup; temporary passwords changed at first login |
| D-030 | Proposed | Password login uses Argon2id + opaque PostgreSQL-backed HttpOnly sessions | Low-cost local auth with revocation; 12-hour absolute sessions, per-IP login limits and strict origin checks |
| D-031 | Agreed | Prototype browser data must not be mistaken for shared/private server records | Login gate is UI access; migrate existing localStorage/IndexedDB data after authenticated CRUD and review exist |

| D-032 | Proposed | Server-backed roster is the default officer workspace | Do not present browser-only CRUD as the shared database |
| D-033 | Proposed | One-time reviewed legacy roster-only import into an empty PostgreSQL roster | Preserve legacy-ID mapping; no automatic merging with existing members or migration of gear/evidence |
| D-034 | Proposed | Optimistic version checks and audit trails for roster and weekly GR corrections | Avoid lost edits and retroactive history loss when officers work concurrently |
| D-035 | Proposed | No inferred Gear Rating from unverified roster Rating column | GR requires an explicit reviewer acknowledgment and source filename/reference |

| D-036 | Agreed | Phase 3 captures event-specific BEFORE/DURING/AFTER screenshot observations manually before OCR | Multiple captures per phase, explicit observations only; partial visibility does not equal offline |
| D-037 | Proposed | Clerks capture raw observations; Leader/Officer alone can assess participation and access private action cases | Least privilege for personal explanations and disciplinary decisions; review with guild if permissions change |
| D-038 | Agreed | AFK/AWOL follow-up cases are opened and decided manually, never generated from online/offline indicators | Respect unverified guild policy and evidence quality |
| D-039 | Deferred by user | Off-server database backup/restore work on personal deployment | User chose to skip for now; server loss can permanently destroy attendance, cases and roster data |

| D-040 | Agreed | Attendance screenshots use private Multer upload storage on the bastion, with seven-day byte retention | Simple, no Google API/OAuth; retain checksum/metadata and event references after deleting bytes |
| D-041 | Agreed | Google Drive remains an optional later integration; Google Docs is not the media repository | Drive is purpose-built for private image objects; no immediate need for cloud integration |
| D-042 | Proposed | Private file download requires officer session, file type signature verification and server-side quotas | Limit upload abuse and prevent a small 20 GB bastion disk from filling |

| D-043 | Agreed future | Introduce a centralized class-icon/color registry for Aeternum | User-supplied reference shows 38 job labels and downloadable WebP artwork; use consistent visual families across roster/attendance/GR/league/siege/team plans, but verify actual class names and redistribution rights before committing assets; class does not determine combat role |

| D-044 | Agreed future | Reuse a single canonical roster in event-specific team plans | League/Siege composition is useful; exact game capacities/lanes still require verification |
| D-045 | Proposed future | Build separate versioned multi-step tactical maps after basic team planning | Use original/licensed map art, normalized positions, team markers and annotations |
| D-046 | Agreed principle | Reported LOA does not prove absence or automatically remove a member from an approved lineup | Flag conflicts; officer approves an audited substitution; attendance evidence stays independent |
| D-047 | Proposed later | Discord publishing/reminders via server-held webhook, approved destinations and verified event clocks | Do not leak webhook/mention secrets to browsers or auto-post without explicit approval |
| D-048 | Agreed | Maintain officer-only accounts; external read-only guild viewing is a separate future security proposal | The screenshot reference's view-code pattern is not implemented or approved for Aeternum |
| D-049 | Agreed | Reference screenshots' team counts and feature claims are observations, not game-rule proof | 12+18 League teams, 30 Siege/Mirror World parties, 250 Polarity slots need independent confirmation |
| D-050 | Proposed | Copy-preview-approve for lineup reuse across League/Siege | Snapshot provenance, independent revision history, no silent source-to-destination sync |
| D-051 | Proposed | Durable role-filtered audits and sanitized printable/shared plans | Don't import the reference's stated 500-entry cap or reveal private cases/LOA/evidence links |

## New decision template

```markdown
### D-XXX — <name> (YYYY-MM-DD)
- **Status:** Proposed / Agreed / Rejected / Superseded
- **Context:** ...
- **Choice:** ...
- **Alternatives:** ...
- **Tradeoffs and risks:** ...
- **Evidence / follow-up:** ...
```

| D-052 | Agreed implementation sequence | Prioritize useful Mirror World capture and reviewed results before further production release ceremony | Phase 3 has passed isolated build and nine integration tests; production remains on older compiled API, no live migration done |
| D-053 | Implemented on feature branch; OCR pending | Mirror World manual-first screenshot-backed results reuse authenticated 7-day local image storage; recognition returns candidate data for human review before saving | Tiny VPS should not run unbounded CPU OCR; fixed-layout browser/local OCR to be benchmarked against actual TNW screenshots; no paid service required |
| D-054 | Implemented on feature branch; browser acceptance pending | Ship the OCR engine as lazy-loaded, same-origin Tesseract.js v7 with pinned offline worker/WASM/English model assets | Keep recognition on the user's device, not bastion or paid APIs; include contrast preprocessing, memory limits and human review; validate multi-browser CSP, English-only accuracy and Unicode name handling before production |

| D-055 | Implemented on feature branch; acceptance pending | Track Mirror World boss metadata corrections with version and immutable officer audit; provide same-boss, same-member approximate DPS run-over-run insights | Keep unknown/missing rows as absent data, not zero; label best as within displayed 40-session window, do not infer unverified weekly GR or compare across boss types |

| D-056 | Implemented on feature branch; acceptance pending | Implement Guild League manual-first screenshot tab capture for Aeternum members in Main/Sub; preserve per-tab metadata, identity-based consolidation and audited corrections | Avoid false player matches across differently sorted DPS/Support/Strategy tabs; no enemy roster merge, automatic OCR, fake zeros or unsupported DPS conversion |

| D-057 | Implemented on feature branch; calibration pending | Reuse same-origin browser Tesseract for tab-aware Guild League OCR **candidate** capture, followed by mandatory reviewed atomic batch import | English-only, unbenchmarked field recognition; explicit Main/Sub + DPS/Support/Strategy labels, exact alias suggestions, no guessed rows, no external OCR service or VPS CPU load |

D-V2-18: Guild Dossier latest snapshot overview uses source observations, not readiness or attendance inference. Role mix uses explicit registry combat roles only; unassigned remains visible. Total/average use known positive GR, exact BigInt sum, floor average; top ten includes all observed members with known positive GR, no whale exclusion. Dashboard independent of historical selection. No schema changes.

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

Approved: Session ID and Source Reference are optional spreadsheet input columns; use explicitly selected encounter with review, reject any nonblank different ID, preserve five-column reviewed exports. Use a bounded namespace-aware XLSX fallback rather than introduce new dependencies. Use structured screenshot geometry and partial fields, not fuzzy automatic identity assignment. Treat the requested Mirror World delete as audited soft archival by GUILD_LEADER, retaining saved results/evidence/history (existing screenshot byte retention still applies); do not cascade delete. Broader form removal and roster organization require module-specific workflows.

## December 8 — membership lifecycle and encounter review

Approved membership lifecycle uses canonical member IDs and existing status/audit fields. Add REMOVED; do not delete former players or mutate prior analytics. Explicit effective Manila calendar date, reason, confirmation and optimistic version required for status transitions. Date is first full day of new status; same-day/out-of-order transitions rejected in this slice. Legacy former members without a dated transition are excluded from current intake and historical eligibility is uncertain rather than inferred. Historical encounters before first recorded transition require explicit source review; known exclusion intervals cannot be overridden. Current active/inactive/on-leave considered current members. Dossier missing/present observations only propose review, never change membership automatically.

## December 8 — Strategic Command ORG-01

Approved manual-first party builder. Use relational roster_plans, roster_parties, roster_assignments and append-only roster_plan_history. Main raid names are party grouping labels in this slice (not lane IDs or distinct raid entities). Configurable 60 Main / 90 Sub defaults and five-person party default; reserves separate. Technical bounds 60 parties, 300 assigned members, capacity 1–10 per party and 1–150 per battlefield. Client drag/drop plus select-and-assign; server checks canonical current members, uniqueness, capacity, leaders and optimistic version within transaction. Officers/leader write; Clerk read-only; Guild Leader archives with reason, retains formation and revisions. Draft text copy excludes numeric metrics/notes and is not formal publication. Use latest Dossier exact matched observations for current GR, selected common Mirror World session for CP with frozen GR; missing values unknown; no composite PvP score. Map assets and verified lane/zone overlays deferred.

## December 8 — ORG-01B League-first roster intelligence

Owner approved Guild League as the default roster-planning performance source, Dossier remains GR, Mirror World CP optional secondary only. Default latest match by occurredAt with stored reviewed observations, last 100 options. Prefer immutable reviewed native export for an entire selected match when present; use canonical reviewed screenshot tabs only when no export exists, never add overlapping sources. Exact current Aeternum name matching requires no folded registry/alias collisions or duplicate field observations; no fuzzy or enemy matching. Scope Combined/Main/Sub is independent of assigned field; Combined sums known observed fields, not missing rows or zeros. Role highlights use current registry role; no universal score, no inferred attendance, no predicted output. Metric totals use decimal integer strings/BigInt, estimates marked, known member/field coverage displayed. Match/scope/source selectors are transient view state, not saved formation data. Optional Mirror World remains off until selected. No schema or dependency change.

Class visuals: owner requested class logos and matching member-card borders. Add shared presentation registry with provisional Aeternum class-family palette and deterministic fallback, class monograms now; optional approved local image path and missing-art fallback. No official artwork copied from screenshots or hotlinked; actual WebP asset pack and rights confirmation pending. Colors are not game-authoritative or inferred combat roles.

## December 8 — Class artwork asset integration

Owner supplied 37 transparent 60×60 WebP files, 74,638 uncompressed bytes. Derive presentation-only class family hues from artwork; normalized whitespace/separators, explicit spelling aliases only. No inference of advanced class equivalence (e.g. Flurry Dancer has a gold monogram until an exact icon or owner-approved mapping exists). Public repository stores metadata and an installer, not artwork. Subject to applicable usage rights, operator installs reviewed ZIP into root-controlled /etc/aeter-tnw/job-icons (root:aeter 0750, files 0640); authenticated same-origin allowlisted GET /api/management/job-icons/:file serves only known WebPs, no-store. No public static assets or external hotlinks. Existing roster/member data unchanged.

## INT-01 — Guild League home/opponent visual distinction

Owner approved independent affiliation and class accents. Aeternum uses gold and opponent muted crimson, with explicit Home/Opponent text and neutral unknown fallback. Use exact saved guild labels, never character name to infer affiliation or roster eligibility. Reuse existing ClassBadge and authorized local icon paths; no new artwork. Existing player reviewer switches All players/Aeternum/recorded opponent and defaults to All; field/class/search/metric/whale filters and peer cohorts retain semantics. Native export match summary shows exact BigInt known totals and known/recorded coverage, recovered estimates, all-player scope including marked whales, Main/Sub/Combined. Combined sums battlefield entries (not distinct people); Notable Mentions retains its existing best-recorded-per-player rule. Use common per-metric scale; no winner/strength inference. Class lineup and class comparison keep existing calculations and swap behavior, with affiliation colors. Historical cross-match opponent scouting remains a separate future increment.

## INT-02 — Historical opponent dossier

Owner approved intelligence limited to already recorded opponents. Read-only dossier derives from saved reviewed native League workbooks only; screenshot-only matches cannot provide comparable opponent rows. Exact saved opponent guild metadata determines scope; exact NFC source guild/name identifies observed names, not verified persistent persons. No alias, guild transfer, current roster, gear, runes or future assignment inference. Latest 20 encounters per guild (explicit truncation); index paginated 50 guilds; top 200 observed names by repeated encounters, recency and name, searchable/paged within that cap. Aggregate counts cover all selected rows, not capped name list. Distinct exact names per match, repeated names across at least two matches; field counts per observed encounter, latest class composition counts battlefield entries. Match results are Aeternum perspective; unknown preserved. No grades, predictions, cross-match damage averages or tactical recommendations in this slice. Existing workbook data remains authoritative, no duplicate storage or schema change.

## Registry class visuals

Extend shared ClassBadge to Member Registry rows, profile header and composition tiles. Use existing effective observed-class/registry fallback; preserve raw class text, membership status, combat roles, whale tags and exact filters. Class accents are presentation only. Unknown/missing artwork keeps neutral or existing family fallback monogram. No asset redistribution or new backend work.

## UX-02 — Interface density and sticky navigation

Owner approved UX-02 density/alignment and sticky restoration. Move shared battlefield toolbar to match-level normal-flow sticky sibling above comparison/highlights, default pinned with transient pin/unpin; retain same field state and class display settings, no change to local guild/class/whale filters or ranking calculations. Keep short viewport sticky opt-out. Compact member header prioritizes observed class, latest Dossier GR and membership facts; preserve edit, whale, membership and record disclosure controls. Apply scoped spacing/padding to Dossier, Mirror, opponent and planner; use existing authorized class artwork for Dossier table. No new data semantics, API, schema, dependencies or assets.

## MW-UX-01 — Mirror review workspace

Ready means eligible for human value review, not verified. Default spreadsheet import view is Needs attention; filters can overlap and never affect save validation. All/filtered bulk selection uses global overlap representatives and preserves existing selections, rejects former or historical-review members for bulk, and excludes saved/invalid rows. Manual identity selection remains explicit; no fuzzy auto-link, alias write or automatic membership change. Resolved rows naturally leave exception view; no forced focus jump. Historical class visuals use stored gear context only. Sticky review toolbar is static on small/short viewports.

## ORG-01C — Compact raid board

Owner approved compact planner cards: default name, class artwork/label and current GR; leader and non-active/eligibility warnings remain visible. Full historical stats expand independently of selection/drag; selected metric is opt-in and uses existing observed scope and coverage. Standard Main formation is Alpha/Bravo/Charlie, four five-slot parties each, 20 target members per raid. New drafts pre-create 12 empty parties; existing drafts may explicitly fill missing parties without changing names, capacities, leaders, IDs or assignments. Deviations are advisory, not new server restrictions. Sub/Reserves remain configurable; raid names are not physical lanes. Average GR uses known values only and role coverage uses assigned roles, never inferred from class.

## December 9 — INT-02B persistent opponent guild registry

Owner approved the persistent opponent intelligence direction and prioritization after MW-UX-01/ORG-01C acceptance. INT-02 remains the existing native-workbook read model; INT-02B adds a durable guild identity foundation and links reviewed historical encounters, with an explicit distinction between recorded guild labels, reviewed canonical guild identity, and exact-name player observations. Preserve raw labels and immutable source lineage; do not auto-merge similar names, assume server identity when missing, enroll opponent players into Aeternum, infer departure/transfer from absence, or infer combat role from class. Recorded Main/Sub fields are historical observations, not predicted assignments. Retain original match result perspective and null/zero/estimated semantics.

Proposed first slice for design review: stable guild UUIDs, exact observed guild label and known server context, reviewed alias/conflict resolution, reproducible historical encounter links, idempotent backfill and enrichment on reviewed workbook persistence, paginated observed-player and class/field history. Historical exact-name observations are not a verified global character registry. Existing reviewed combat rows remain authoritative, avoiding duplicate metric storage. Existing latest-20 dossier limits are view limits, not data retention policy. Preserve existing authorization and audit history; write actions must be explicitly authorized, validated and CSRF-protected. Do not widen clerk access or publish opponent records. Unknown server/GR and unavailable evidence remain unknown.

Schema, permissions for manual scouting, source archival/replacement behavior, retention and evidence policy are implementation design gates. GR/build/equipment, leadership, manually entered scouting observations, cross-guild identity reconciliation and strategy predictions are not part of the first slice. No migration, runtime change or release retarget is authorized by this documentation update.

## INT-02B.1 — Minimal additive identity foundation

First batch reserves stable guild UUIDs for exact observed labels in the current dataset, not persistent global character/guild identity claims. Defer server/alias reconciliation until evidence and audited workflows are designed. Preserve unknown server, exclude home-guild case variants, flag noncanonical and conflicting sources, and never automatically merge similar names. Add restricted workbook provenance links, one per workbook, no metric duplication. Schema and read-only preview only; no population, source modification, new user permissions or runtime API changes. Approval to develop this branch does not authorize migration or production deployment. Existing PR56–57 publication/UAT remains independently outstanding.

## INT-02B.2 — Conservative collection policy

No fuzzy aliases or same-label cross-server claims. New reviewed source saves link exact provisional guild labels transactionally; conflicting or invalid identity evidence saves the reviewed battle but returns REVIEW_REQUIRED with no new link. Existing linked records are never silently reassigned. Backfill defaults read-only; apply explicitly binds the reviewed source digest, blocks on any preview flags, and aborts atomically on unexpected registry conflicts. Preserve current clerk workbook-save permissions; no new manual registry mutations or access. Historical backfill remains an operator-only CLI, not an HTTP endpoint. Case variants are a review signal only; exact label denotes the existing unknown-server namespace. Further reconciliation remains design-gated.

## INT-02B.3 — Registry presentation and read boundaries

Default Guild League Opponent Intelligence view uses persistent registry UUIDs and shows global coverage and exceptions before directory exploration. Profiles cover all consistently linked saved native workbooks with paginated encounters and observed names; latest class composition is historical, Main/Sub counts are field entries or distinct field encounters as labeled. Unlinked source view is read-only and does not assert the reason for missing linkage. Legacy exact-label dossier retained for inspection before backfill or during reconciliation. Inconsistent label links excluded with visible warning. No new access level, alias merge, manual scouting, role inference, prediction, raw source export or new dependency/migration. Preserve officer UX standard, existing clerk access and source provenance.

## ORG-02.1 — Tactical whiteboard foundation

Owner approved real strat board with optional grid. Start dependency-free React/SVG viewport (no Konva dependency yet); normalized x/y in [0,1] from top-left, square board, zoom 100–800%, bounded pan, 16×16 A–P/1–16 illustrative reference grid. Separate Main/Sub view, grid state and local image while component mounted. Supplied 1024×1024 WebPs identified by exact byte length and SHA-256; map selector verifies copy in browser and renders data URL, no upload, persistence or external fetch. Neutral grid fallback; no artwork bytes in Git, no server installation/redistribution without rights review. Native pointer drag when zoomed, keyboard and button controls. Navigation under authenticated workspace inherits existing role access; no tactical mutation or new API/schema. Drawing, tokens, strategy versions/export and collaboration explicitly deferred. SVG is a small initial renderer; reassess Konva only if drawing interaction warrants new dependency.

## ORG-02.2 — Local drawing tools and history

Continue native SVG/React rather than add a canvas dependency. Default officer tool Pen; select/move, pan, line, arrow, rectangle, ellipse zone, text, marker, fixed colors and widths, undo/redo, delete and undoable clear confirmation. Separate histories for Main/Sub, independent of viewports. Selection via map or accessible dropdown and nudge buttons, keyboard navigation and shortcuts. Clerk view retains local map exploration only; no new server role or mutation. Warn before leaving local annotations via workspace navigation and browser unload; session expiration still discards local state. No inferred objective, official lane, side or tactical role. Persistence and shared map artwork remain separately gated.

## ORG-02.3 — Saved formation integration

Manual-first deployment from existing authenticated roster-plan reads, one formation ID/version across both boards; no new API, schema, member duplication or modification to roster. Tokens reference party UUID; color uses Alpha/default gold, Bravo blue, Charlie green (visual convention only). Place via click, desktop drag/drop or center button; select/move/delete and undo/redo reuse existing history. Reserves excluded from both battlefields, no cross-field deployment. Empty parties allowed with explicit fill count; overlaps advisory rather than rejection. Clerk may inspect source formation and map but cannot draw/deploy. Current member directory supplies names/class/role/status with unknown fallback, not frozen statistics. Explicit check/reload version rather than poll; known list mismatch is visible. Version change removes token history after confirmation, preserving current drawings; do not silently remap IDs. Persistent validation against source version remains ORG-02.4.

## ORG-02.4 — Append-only strategy persistence

Use a single append-only revision table and reference the existing immutable roster_plan_history row instead of duplicating formation membership. Strategy UUID groups revisions; latest version is max(version). Every save captures both boards atomically and records actor/time; updates create a new revision, stale expected version returns 409. Historical revision can be opened without altering its original source; copy/new revision requires active current roster version (or drawing-only null source). Explicit source reload is necessary before saving if stale, retaining existing conservative token cleanup. No silent rebind, auto-save, delete/archive, restore-in-place or simultaneous collaboration. Officer/Guild Leader write, Clerk read-only. Save as copy creates separate strategy ID. Local verified map previews remain outside persistence and repo; shared artwork/export rights unresolved. Size limits chosen for VPS resource protection; no automatic stroke truncation on save.

## ORG-02.5 — Presentation and rights-gated export

Use a native modal and optional Fullscreen API, independent view-only controls, no edits or writes during briefing. Reuse current SVG annotation/token renderers. Export only an explicitly confirmed saved unchanged strategy as a neutral PNG of the selected field and visible layers. No game artwork export or installation until usage rights are confirmed. Do not label a historical roster as current; preserve draft/revision/source context. No automated publication, sharing, public links, realtime collaboration or new dependencies. UI export restriction is not a guarantee against screenshots of accessible data. Keep prior deployment and acceptance gates.

## December 10 — Officer feedback implementation

Owner supplied officer screenshots and requested Gypsy icon fallback, Trello-like party member reordering, presentable roster download and max four Sub cards per row. Use existing Dancer icon route for Gypsy; native drag insertion above/below another member in same party plus expanded-row up/down buttons, no new dependency. No implicit swaps between full parties. Preserve Main layout and responsive four-column Sub cap. Roster publication uses existing read APIs, saved clean revision and refreshed eligibility check, explicit review/download per battlefield page. Dark/gold layout with familiar Alpha red, Bravo blue, Charlie gold headings and class accents, optional GR disabled by default; attendance is intentionally not inferred from assignments. No icon artwork in export until rights established. No Discord bot or automatic posting.

## December 10 — Default battlefield templates

Owner requested automatic Main 30020 and Sub 30021 templates instead of repeated local file selection. Implement optional authenticated read-only map library using exact existing byte lengths and SHA-256, private operator-managed /etc/aeter-tnw/battlefield-maps/30020.webp and 30021.webp. No artwork committed. Installation remains conditional on confirmed permission for internal guild distribution; until installed, neutral fallback and existing verified local file selector remain usable. No public static URLs, browser persistent cache, user upload endpoint or artwork export. Both maps fetched on workspace entry, validated in browser; per-field default/local/neutral presentation mode does not alter saved strategies.

## December 11 — Strategic Command restricted role

Owner requested accounts that can edit roster formations but access only Strategic Command. Introduce ROSTER_EDITOR as a distinct login role (not a guild rank), provisionable only by Guild Leader through existing account manager. Dedicated roster-only shell, existing password setup/logout, no Tactical Whiteboard, member registry, Dossier, League, Mirror or account administration. Allow existing planner member-pool read model including planning metrics and class badges; create/edit/clone/version/save/local PNG publication, no archive. Existing roles and accounts retain their prior scope. Central authenticated management gate with exact method/path allowlist for restricted role and explicit positive reviewer/roster capability checks; future management routes denied by default. No reassignment of existing accounts or new role-change endpoint in this increment. Existing varchar(24) role column accepts new identifier without schema migration.

## Scoped roster delegation (2026-12-13)
Approved account-level MAIN / SUB / ALL for ROSTER_EDITOR, separate from in-game rank. Existing accounts retain ALL. Scoped editors may assign unassigned players and rearrange their own battlefield within existing formations; other battlefield and reserve assignments and shared metadata remain protected. Officers/Leader and unrestricted roster editors retain existing permissions. Only Guild Leader can change active non-leader account access; revoke sessions atomically and audit before/after. Both rosters remain readable, client export scoping is a convenience, not a confidentiality boundary. Per-formation grants and cross-field transfer approval workflows deferred.
