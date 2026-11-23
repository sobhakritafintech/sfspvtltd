# PDF watermark size revision

## Change
- Reuses the exact `assets/img/logo-watermark.png` pre-faded watermark already used by branded email rendering in `server.js`.
- Crops only fully transparent outer padding while decoding the PNG. Original logo pixels and the watermark alpha channel are retained.
- Places the visible mark at 390 × 308.5 PDF points, mathematically centred on the 595 × 842 pt A4 page (x=102.5, y=266.75).
- Keeps the page background pure white and draws the watermark before all document text, tables and signatory content.
- Does not change the payslip table, salary values, HR letter content, or signatory wording.

## Review samples
Rendered and visually inspected sample PDFs using dummy employee data:
- `payslip-large-watermark.pdf` / `payslip-1.png`
- `address-letter-large-watermark.pdf` / `address-1.png`
- `service-letter-large-watermark.pdf` / `service-1.png`

## Validation
- `node --check node-api.js`: passed.
- `node tests/employee-pdf-layout.test.js`: passed.
- All three generated sample PDFs rendered successfully to A4 PNG previews using `pdftoppm`.

Live production browser/database validation has not been performed.
