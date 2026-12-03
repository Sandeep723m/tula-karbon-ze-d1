# Tula Carbon design approval response

TC-BRD-004 v1.0 · 3 December 2026

| Point | Client response | Delivered or open |
| --- | --- | --- |
| 1 | Agreed | Scope charts use #9C4318, #4759D6 and #B23A7A, with labelled scope values. |
| 2 | Agreed with a question | The reserved palette is used for status indicators. The Reduction Portfolio uses labelled counts and percentages. In Progress uses neutral text pending confirmation of its mapping. |
| 3 | Agreed with a question | The live workspace uses shared data, status, brand and neutral tokens. Scope 1 shares the fossil value by specification and the neutral text ramp still shares the inactive value. The unused renewable token was retired to give the blue value one role in the live UI. |
| 4 | Agreed | Live chart marks use data or neutral tokens. Brand colours remain available for controls, focus, identity and the gross figure rule. |
| 5 | Agreed | The concept gallery is no longer accessible in the live application. The live Overview uses lavender and peach background tones, and the carbon-origin marks use the approved light values. The existing monthly gas split is labelled as a demo split. |
| 6 | Agreed | The greeting is a small line. The gross figure owns the orange rule. |
| 7 | Agreed | A proportional horizontal bar replaces the Overview donut. Amounts and shares appear once alongside it. Scope labels still select the footprint series. |
| 8 | Agreed | The hero sits directly on the page and modules retain their cards. |
| 9 | Agreed | The four compact sparklines were removed. Numeric comparisons and dedicated charts remain. |
| 10 | Agreed with a question | Shared completeness lines display coverage, exclusions, state and a link on reporting figures. Current coverage counts facilities with records in the demo selection. Production requires a reporting roster, accepted submissions and calculation freshness from the reporting service. |
| 11 | Agreed | Shared empty states provide a heading, next step and action, with support for a secondary action and setup progress. The demo has seeded facilities and preloaded records. Tenant setup progress requires a facility onboarding model. |
| 12 | Agreed with a question | Activity totals exclude returned rows and rows without a result for the chosen basis. Overview quantifies known returned amounts and links to the affected records. Entry captures a session-only calorific value confirmation and source. Quality, evidence, reconciliation, calculations, factors, trends, closing and filing screens expose their available demo states. Close lists blocking record IDs and reasons. Provisional export requires acknowledgement and names excluded records in the CSV. Verified ranges, signed confirmations, missing-factor requests, validation-based submission blocking, evidence reconciliation and persisted calculation runs need connected services. |
| 13 | Agreed with a question | Filtered-empty and first-entry states are distinct. The shared status component supports Stale. Authoritative stale detection needs a verified run revision or timestamp and the last relevant record revision. Demo run IDs are references only. |
| 14 | Agreed | Overview is the live dashboard. Home-2 and Home-3 comparison tabs and Tula Intelligence navigation and launcher are hidden. Deferred assets remain in the source tree. |
| 15 | Agreed | Add a record omits the reporting filters and has a record-specific reporting year selector. Reviewer and closed-period checks still gate entry. |
| 16 | Agreed with a question | The plans below are supplemented by a dark-theme and tablet-entry prototype. Confirm target tablet hardware and field-testing participants for validation. |

## Dark mode plan

Define a dedicated dark surface and text ramp, and validate controls, focus rings, semantic states and charts against those surfaces. Use #D9602E for fossil, #A8D44A for biogenic and #2BB8CE for captured carbon on dark grounds. Derive a separate dark scope palette and test contrast and category separation with colour-vision simulations. Test actual charts, tooltips, provisional marks and focus at representative viewport widths before enabling the theme.

## Tablet entry plan

Prototype portrait and landscape entry with meter and boiler operators. Test one-handed reach, decimal keyboards, touch-target spacing, accidental activation and feedback while the software keyboard is open. Keep field errors associated with their inputs and the result easy to locate. Validate draft recovery and the path from a missing factor to resumed entry on the target devices with representative readings.

## Service decisions needed

- Confirm the source of facility coverage, expected activity, evidence readiness and pending records for each reporting period and basis.
- Define supportable range calculations and the authority that approves their bounds.
- Define the verified factor lookup and reason codes, library pinning, request ownership, durable draft storage and recalculation after factor approval.
- Define authenticated confirmation, signed audit events, warning resolution, run revisions and invalidation.
- Define source-document matching and outstanding items for reconciliation.

## Verification

The TypeScript check, nine automated tests and production build passed. Tests include reportable zero, returned and unavailable records, the two empty contexts and the three completeness labels. Browser visual review, tablet field testing and connected service validation are pending.

## UI-testing follow-up

Use **UI test scenario** to load Complete inventory, Day one, Mid-period, Blocked records or Stale calculation. Complete and blocked inventories report across 19 dummy facilities and Mid-period reports across 11. Blocked records make up a sample 41.8 tCO₂e gap with a 2,764.6–2,806.4 tCO₂e test range. The range assumes each returned entry contributes between zero and its recorded quantity.

On **Add a record**, use **Sample result state** to switch between valid, needs confirmation and missing factor. The confirmation captures a source and a demo reviewer acknowledgement. The missing-factor workflow supports a browser-session draft, a sample request, and publication under **Factors & fuel data**. Return to Add a record and restore the draft to calculate with the sample factor available.

On **Calculations**, open the Stale calculation scenario to see the last stored sample result. Confirm the displayed warnings to enable a fresh run. Returned sample records still block completion. **Period close** and **Filings** expose blocking reasons and provisional export behaviour against the same fixture records.

These fixtures stand in for production services for UI testing. They do not provide authenticated signatures, actual factors, regulatory ranges or real filings. Point 16 now also has a local UI prototype.

## Dark theme and tablet prototype

Use the appearance button in the header to switch themes. The app retains that choice on the current browser. The dark palette has separate text, status and surface values with the specified dark fossil, biogenic and captured values. Scope categories retain labels and use their own dark display colours. Automated checks cover text contrast and chart-mark and focus contrast against three dark surfaces. Colour-vision simulation and browser review are pending.

On tablet-width touch screens, Add a record presents a single column. The result, validation, and missing-factor action sit between the inputs and submission. Entry controls use a 48 px minimum target height and decimal fields retain the numerical keyboard. The desktop form keeps its adjacent result panel. Hands-on testing beside equipment, including keyboard clearance and one-handed reach, remains pending.
