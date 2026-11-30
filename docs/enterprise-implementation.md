# Tula Carbon enterprise implementation and QA

## Baseline and decisions

TC-BRD-002 v1.0 governs this change. The checkout was a standalone Vite React analytics demo with floating navigation, nested cards, overlapping page and chart styles, and synthetic filters. The client brief describes a separate 21-page build, including an activity inventory, calculation engine, verifier role and database. This checkout contains bundled TypeScript fixtures and no connected service or API contract for those workflows. The design canvas, brand deck and detailed defect register were referenced but were not supplied.

The approved source-and-use color semantics take precedence over the previous dashboard styling. TC-BRD-002 suggests #99859F for axis labels. The request explicitly requires 4.5:1 for axis text, so the interface uses #664770. The existing six-dot asset is retained. Public launch trademark clearance and the wordmark face remain outside this local build.

The fixture filter inferred market-based Scope 2 by multiplying by 0.78 and generated organisation totals from weights. The fixture history also disagrees with the annual Overview data in overlapping years. The workspace uses the annual fixture consistently and marks missing measures as unavailable. It does not use synthetic factors, weighted totals, review states or monthly rollups as evidence for annual totals. The existing scenario helper is isolated to an illustrative pathway, with user-entered assumptions.

## Defects in the client's requested order

| Reference | Status and dependency |
| --- | --- |
| D-28 | Open. Audit storage and append-only enforcement are absent here. |
| D-29 | Open. The referenced instance environment and restart procedure are outside this checkout. |
| D-02 / D-31 | Open. Requires the record-write and approval services, the actual own-factor source, evidence policy and approved thresholds. |
| D-32 | Open. Requires the calculation and approval gates to reject ineligible records server-side. |
| D-27 | Open. Requires persisted applied-factor and library references and a real overridden record for reproduction. |
| D-01 | Open. Requires the authentication and tenant authorisation implementation and a verifier test account. |
| D-33 | Open. Requires resolved calorific value and carbon origin in the record or calculation response. |
| D-08 | Open platform decision. This local interface makes no document or AI API calls. |
| D-30 | Open platform dependency. Migration and tenant isolation require the target PostgreSQL environment. |

Keep factor version immutability, tenant isolation, GWP retention, append-only audits, and end-only rounding in the platform acceptance criteria. Confirm blend split basis, co-firing evidence, RDF handling, IPCC category resolution and split mixed-origin runs with the domain owner.

## Implemented in this checkout

| Brief item | Result |
| --- | --- |
| Brand, typography and structure | Shared approved color and spacing tokens, the existing six-dot lockup, self-hosted IBM Plex Sans and Mono with SIL licenses, Devanagari support, and global tabular numerals. |
| Navigation and copy | 19 reachable destinations under the approved labels. Phase 2 has no route. Renewable energy is represented within the Scope 2 analysis. Prior demo-only intelligence panels, offsetting workflows, synthetic filters and audited-report claims are out of the active workspace. The old source components remain in the repository. |
| Overview | Gross fixture total, reporting-year switch, open scope breakdown, explicit unavailable market-based and biogenic values, and the selected year's monthly Scope 1 series. The Overview headline follows the attached client example and adds Scope 1 and location-based Scope 2. Trends & pathway retains the full Scope 1–3 inventory total. The monthly sample is a separate series and is not used to reconstruct annual totals. |
| Activity records | Open table with a right-aligned tCO₂e column, evidence tier, carbon origin, status and an approved-total footer. Record totals and rows are unavailable without the activity service. |
| Add a record | Disabled entry layout and result provenance panel. Live gas components, validations, draft persistence, calculation runs, evidence upload and approvals depend on the validated services. |
| Trends & pathway | Annual sample history, keyboard chart tooltips, data tables, Scope 2 and renewable energy availability, listed facility detail, and a user-driven illustrative pathway. Verified market-based measurements, carbon-origin splits and targets are unavailable. |
| Remaining pages | Sample facility, source, organisation and period views. Filings exposes an explicitly labeled sample CSV. Service-dependent pages use explicit unavailable states. |

The illustrated orange button treatment on PDF pages 8 and 9 yields to section 2's purple action rule. The approved data colors remain available as shared tokens. Existing fixtures lack the category splits needed to use them in the charts.

## QA

- `npm run build`, `npm run lint` and `git diff --check` passed. Vite emits its existing `__dirname` config-loader advisory.
- Chrome checks covered 19 routes, reporting-year selection, skip navigation and heading focus, keyboard chart tooltip and Escape dismissal, chart data, pathway validation and sample CSV download.
- Overview, Add a record, Activity records and Trends & pathway had no page-wide horizontal overflow or axe WCAG A/AA findings at 320px and 1440px. The activity table scrolls inside its labeled region. Reviewed the priority layouts against PDF pages 8–9. Automated scans and targeted keyboard checks do not establish full WCAG conformance. Assistive technology and production backend testing remain outstanding.
- The development server is running at http://127.0.0.1:3000/.

## Dashboard refinement from the supplied 2.0 guidelines

The reading order is gross emissions and prior-year change, the open scope breakdown, monthly Scope 1, then inventory provenance. The prior-year change uses the same scope and Scope 2 basis in both annual snapshots. Chart summaries, tooltips and tables use the underlying values. The monthly chart uses aggregate Scope 1 in neutral ink because the data has no fossil or biogenic split. The chart switches to horizontal bars on narrow screens to keep controls and labels usable.

Trends & pathway supports annual, monthly and quarterly chart views with scope selection and a ranked source table. Quarterly values sum the monthly fixtures. The annual headline and comparison continue to use annual inventory values. The approved target and the production approval and evidence services remain unavailable.
