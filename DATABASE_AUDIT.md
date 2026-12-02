# Sobhakrita database audit — consolidated GoDaddy release

## Source and scope

This release was rebuilt from the user-uploaded `sobhakrita-attendance-updated.sql` and checked against the current Node.js project in `sfspvtltd (4).zip`. The source SQL is the authority for the 60 existing application tables and supplied seed rows; four attendance tables are included at the end. The application code was inspected for the attendance, document and BLOB query contracts.

## Static schema inventory

- **64** distinct `CREATE TABLE` definitions.
- **64** primary keys.
- **106** foreign-key constraints.
- **64** InnoDB tables.
- **No unresolved foreign-key target table names.**
- **No duplicate foreign-key constraint names.**
- `utf8mb4` character set and `utf8mb4_unicode_ci` collation.
- Requires **MySQL 8.0.16+** because the schema uses enforced CHECK constraints and this release adds generated-column uniqueness for pending attendance corrections.
- Supplied data includes four audit log rows, one employee row (Shalini Peddineni, Managing Director) and one Standard attendance policy row.

## Additional safeguards in this release

1. `employees.employee_code` is unique when populated.
2. `documents.customer_id` and `documents.application_id` have foreign keys to their owning tables.
3. Attendance events enforce that `attendance_id` and `employee_id` belong to the same attendance record.
4. Attendance correction requests have explicit cancellation actor/time fields.
5. Generated pending-owner columns and a unique key enforce at most one Pending correction per employee and date. Cancelled, Approved and Rejected history remains available.
6. Attendance correction requests require at least one requested time, and clock-out must be later than clock-in when both are supplied.
7. BLOB metadata remains polymorphic by `(document_table, document_id)` and is protected by a unique key. A conventional foreign key cannot cover all eight owner tables; the application validates owner existence and access.

## GoDaddy import instructions

Use the single file `godaddy_complete.sql` only with a new, empty database. It intentionally drops and recreates all 64 application tables. Do not import it over a populated live database. Check the target version with `SELECT VERSION(), @@version_comment;`. The file does not create the database/user or grant privileges.

## Application compatibility

- Node.js 22 and `mysql2` connection pool.
- Document payloads are encrypted with AES-256-GCM and stored in `document_blob_contents` MEDIUMBLOB. API document limit is 15 MB; several upload routes impose smaller limits.
- Attendance correction creation uses an employee-row transaction lock plus the database unique key. Employee cancellation is restricted to their own Pending request.
- Browser UI hides the correction form when the selected date already has a Pending request and exposes cancellation from the request history.
- Requested `datetime-local` values are interpreted as India Standard Time and converted to UTC before storage.

## Validation and limitations

- Node.js syntax checks: passed.
- New attendance correction workflow static tests: 4 passed.
- SQL static inventory: 64 tables, 64 primary keys, 106 foreign keys; all FK target tables exist and names are unique.
- Full existing Node test suite: 95 passed, 11 failed. The same 11 tests also fail on the unmodified source ZIP baseline (91 passed, 11 failed); they are pre-existing unrelated test failures.
- A MySQL server and GoDaddy database were not available in this environment. Actual SQL import, server-enforced constraint checks, live BLOB round trips and browser rendering were not executed.
