# Profile workflow audit and UI updates

## Findings from the attached Tula Carbon page

The live login screen exposed six test profiles through an unlabeled purple dot in the top-right corner. I opened five dashboards; the Data Entry (Bangalore) role button did not respond after repeated clicks, so its dashboard could not be inspected.

| Profile | Observed issue | Workflow area |
| --- | --- | --- |
| Tenant Admin | Setup was 5 of 6 complete; the overview had no activity records or calculated emissions. | Map, Measure |
| Data Entry (Hyderabad) | Three facilities were assigned, but zero categories were assigned. The selected facility had no emission sources, so Category and Emission source stayed disabled in Add a record. | Map, Measure |
| Data Entry (Bangalore) | The test-role selector button did not open the profile. | Profile access |
| Reviewer | The overview and Review queue had no submitted records, leaving the approval flow with nothing to process. | Measure, Maintain |
| Verifier | No reporting period was shared. The query composer had no period choices; the overview repeated the access warning and showed generic calculation guidance despite the read-only role. | Measure, Maintain, Report |
| Super Admin | Production readiness said “2 of 4 checks need action,” while the checklist displayed six items, four marked as needing action. | Platform administration |

## Local UI changes

- Replaced the hidden role dot pattern with a visible, labeled Demo profile selector.
- Added guided Map → Measure → Mitigate → Maintain → Report steps for all six profiles, with role-specific descriptions and a clear next action.
- Filtered navigation by profile and redirected direct links to pages the selected profile cannot access.
- Added read-only handling for Verifier and Super Admin profiles, record creation for Tenant Admin, an explicit audited setup blocker for the two Data Entry profiles, and review/calculation actions for Tenant Admin and Reviewer profiles.
- Added a specific Verifier empty state that asks for a shared reporting period and records before a query can be raised.
- Hid tenant emissions from the Super Admin profile and made the missing platform console explicit.

## Items that need the live services

The workspace in this checkout is a standalone demo without the live login, facility assignment, source catalogue, reporting-period sharing, or platform-readiness services. The UI now explains those dependencies and provides role-specific paths, but it cannot repair the observed Bangalore test account, assign categories or sources, grant a verifier period, populate the production checklist, or persist authorization. Those changes belong in the connected application services.
