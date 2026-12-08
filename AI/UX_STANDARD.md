# Aeternum — Officer-friendly UX standard

**Status:** Approved by the project owner, December 8, 2026 (Asia/Manila).

## Purpose

Aeternum is a guild command center, not a database administration interface. Officers should be able to understand guild performance and carry out routine tasks without technical training. Advanced analysis must remain accessible without overwhelming the default view.

## Approved design principles

1. **Information first.** Show what officers need to know immediately. Default to meaningful summaries, current status, the latest saved results and actionable exceptions. Make the scope, date and relevant data coverage clear.
2. **Exploration second.** Allow officers to investigate classes, players and historical performance. Provide straightforward filters and progressive disclosure for deeper analysis. Keep related views on the same clearly labelled context.
3. **Data entry third.** Keep imports and record creation accessible but unobtrusive. Place them below the primary information or behind an obvious secondary action. Guide officers through upload, review and save; never save silently.
4. **Technical details on demand.** Place source metadata, file specifications and calculation methodology behind expandable sections. Use familiar guild terminology in the primary interface. Do not hide important warnings, uncertainty, review requirements, validation errors or destructive-action confirmations.

## Application guidance

The standard applies to all officer-facing modules, new features and future redesigns. The following are implementation examples, not additional approved feature scope.

| Module | Default information | Exploration | Secondary actions |
| --- | --- | --- | --- |
| Member Registry | Current class composition and meaningful roster exceptions | Member filters and performance profiles | Add/edit member and reviewed reconciliation |
| Guild Dossier | Latest roster and GR overview | Historical snapshots and member growth | Import snapshot |
| Guild League | Selected match result, battlefield counts and Notable Mentions | Class and individual performance, history and whale filters | Import match results |
| Mirror World | Boss-specific results and relevant benchmarks | Session history, rankings and player progression | Create session and reviewed screenshot intake |
| Future modules | Most relevant current operational information | Contextual drill-down | Record creation, configuration and import |

PR #37 establishes the Guild League dashboard-first pattern. Other modules should adopt the standard incrementally within their approved scope; this document does not authorize new modules or an immediate redesign.

## Review checklist

- [ ] Can a non-technical officer understand the purpose and most important information without opening an import form?
- [ ] Is the initial view useful with saved data, with clear empty, loading and error states when data is unavailable?
- [ ] Are dates, match/boss, guild, battlefield and filter scope explicit wherever relevant?
- [ ] Are related views consistent, with no misleading totals, inferred identities or hidden missing values?
- [ ] Can the officer explore the details without navigating unrelated technical settings?
- [ ] Are imports, edits and other secondary tasks easy to find without dominating the page?
- [ ] Are technical details available on demand, while critical warnings and review requirements remain visible?
- [ ] Are controls consistent, readable, keyboard-accessible and usable on smaller screens?
- [ ] Are existing permissions, source provenance, review safeguards and stored data preserved?
- [ ] Has the change been checked with the project owner or an officer in the live acceptance workflow?

## Boundaries

This is a presentation and workflow standard. It does not change authorization, source retention, statistical definitions, identity reconciliation rules or deployment approval. Do not infer missing data, automate discipline, remove historical records or introduce paid infrastructure for cosmetic reasons. Keep the established dark-and-gold visual language and flat controls unless a later design decision changes it.
