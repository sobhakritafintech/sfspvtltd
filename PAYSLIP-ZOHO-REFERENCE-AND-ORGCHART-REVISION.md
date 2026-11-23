# Payslip and organisation chart revision

## Payslip layout

`makePayslipPdf()` was rebuilt around the supplied Zoho salary-slip reference image:

- compact company logo at the upper left and pay period at the upper right;
- employee summary on the left and a pale-green net-pay/attendance panel on the right;
- PF account and UAN information row;
- separate side-by-side Earnings and Deductions tables with Amount and YTD columns;
- gross earnings and total deductions rows;
- highlighted Total Net Payable and Indian amount-in-words line;
- existing Managing Director sign-off for Shalini P retained on the right; no employee signature;
- existing white page and centred email watermark treatment retained.

### Data integrity limitations

The existing `employee_payouts` schema stores only gross, deductions and net totals. It does not store itemised basic pay, HRA, allowances, PF contribution, professional tax, paid days, LOP days or PF account number. The PDF therefore shows the available gross and deduction aggregates instead of fabricating component splits. YTD gross and deductions are calculated from stored payout rows for the Indian financial year (April–March). Paid/LOP days and PF account number are explicitly shown as Not recorded; UAN is populated from the employee record when present.

A future fully itemised payslip requires payroll component entry/storage in the payroll admin workflow and a database migration. This revision deliberately does not invent salary components from aggregate values.

## Organisation chart

- Preserves the supplied reference's purple manager capsule, coloured employee capsules, circular portrait/initials treatment and grey reporting connectors.
- Keeps the manager canvas at 390 × 148 px and employee card canvas at 302 × 229 px.
- Uses compact 104 × 104 px portraits and positions employee portraits to overlap the coloured capsule.
- Allows horizontal scrolling on narrow screens rather than clipping the hierarchy.
- The sample preview uses fictional names and initials only.

## Files changed

- `node-api.js`
- `portal/portal.css`
- `tests/employee-pdf-layout.test.js`
- `tests/employee-organization-chart.test.js`

## Verification

Passed:
- Node syntax checks for `node-api.js` and `portal/portal.js`.
- `employee-pdf-layout.test.js`.
- `employee-payslip-selection.test.js`.
- `employee-organization-chart.test.js`.
- The first 20 checks in the full `npm test` chain, including all PDF and chart source tests.
- Generated payslip validated as one-page A4 PDF and rendered to PNG for visual inspection.
- Sample organisation chart preview created with 1280 × 720 reference proportions.

The full `npm test` chain stopped at `application-document-staff-access.test.js` because `mysql2/promise` was not installed in this extracted environment. Database integration and live browser verification were therefore not completed.
