# PDF watermark and payslip signatory revision

## Requested corrections

- Reuse the same pre-faded watermark image used by branded email conversations.
- Keep a plain white A4 page background; do not add a dark disc, coloured backing shape, or extra opacity multiplier.
- Centre the watermark on the physical A4 page.
- Remove employee signature wording from the payslip.
- Put the static Managing Director sign-off on the right: **Shalini P**, **Managing Director**, **Sobhakrita Fintech Solutions Pvt. Ltd.**
- Keep address verification and service/relieving letters in formal narrative layouts, not tables.

## Implementation

- `node-api.js` now embeds `assets/img/logo-watermark.png`, the same 640×340 pre-faded PNG used by `renderBrandedEmail()` in `server.js`.
- The PDF page is explicitly painted white before the watermark is drawn. The watermark is centred using a 420×223.125 pt transform on a 595×842 pt A4 page. The PNG's alpha is already baked in, so no dark background or additional transparency group is applied.
- The shared PDF renderer is used by payslips and generated HR letters, including address proof, appointment, compensation/hike, salary, service and relieving documents.
- Payslip PDF and in-browser preview both replace the employee signature with the right-aligned typed signatory block for Shalini P. The left side remains the employer/payroll authorisation text.
- `portal/portal.css` applies the same email watermark image as the payslip preview background and preserves print background rendering.
- Address, service and relieving documents continue to use formal narrative paragraphs rather than tables.

## Signature asset note

No handwritten or scanned Managing Director signature asset was present in the project assets. The payslip therefore uses a static typeset sign-off (“Shalini P”) in an italic serif face with the requested designation and company details. It does not fabricate or represent a scanned/wet signature.

## Validation

- JavaScript syntax checks: passed for `node-api.js`, `portal/portal.js`, and `server.js`.
- Targeted tests passed: employee payslip selection, reciprocal document/payslip workflows, employee workspace UX, employee PDF layout, and employee document generation.
- Generated sample payslip, address verification letter, and service certificate each validated as one-page A4 PDFs.
- Rendered and visually inspected the payslip and address letter.
- Extracted payslip text confirms “Employee signature” is absent and the Shalini P / Managing Director block is present.
- Live database and production browser tests were not run in this environment.

## Scope

Generated application PDFs receive the shared watermark. Uploaded official PDFs (for example, externally issued tax or statutory certificates) remain byte-for-byte unchanged; stamping those originals would alter source-issued documents.
