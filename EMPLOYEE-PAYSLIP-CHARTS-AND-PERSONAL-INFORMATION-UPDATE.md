# Employee payslips, personal information and organisation chart update

## Employee navigation
- Separated **Personal information** into its own employee sidebar destination under Account.
- Kept **My employment** focused on employment details and administrator-managed employment identifiers.

## Payslips
- Compare payslips becomes enabled at 2 or 3 selected records and is disabled below 2 or above 3.
- Added per-row download and print icon actions.
- Made each payslip period a link that opens a formatted payslip preview with employee, period, payment, earnings, deductions, net pay, status and reference details.
- Added download presets: latest payslip, last 3 months, last 6 months and custom dates. The date fields remain hidden unless Custom dates is selected.
- Updated the PDF output to a branded, structured payslip layout. XLSX and Word-compatible export formats remain supported.

## Salary visualisations
- Added a current-month gross/deduction/net summary visual and a three-month gross/deduction/net comparison chart. The current-month panel explicitly reports when there is no current-month payroll record.

## Organisation chart
- Refined the reporting cards, manager emphasis, connector lines, spacing, colors and responsive layout to better match a presentation-style people hierarchy.

## Database
- No database schema changes. Existing `employee_payouts` records are used. No SQL migration is required.

## Validation
- `node --check portal/portal.js` passed.
- `node --check node-api.js` passed.
- Targeted payslip, organisation chart, profile/performance, HR page and reciprocal portal tests passed.
- `npm test` passed its first 16 checks, then stopped because the environment does not have the `mysql2/promise` dependency required by `tests/application-document-staff-access.test.js`. Install project dependencies (`npm ci`) and rerun the full suite in the deployment/build environment.
- Live authenticated browser testing, live payroll export and print-dialog verification were not possible in this environment.
- The four supplied external reference image URLs could not be fetched from the build environment. The update follows the described layout and hierarchy, but pixel-perfect comparison against those source images remains unverified.
