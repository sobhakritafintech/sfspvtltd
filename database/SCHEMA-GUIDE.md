# Database schema guide

Use `schema-fresh-install.sql` for a new dedicated Sobhakrita database. The script drops/recreates only the application tables listed in the file and does not drop the database itself. It is destructive to existing Sobhakrita records; export a backup first.

## Account model

- `customers`: customer credentials and profile.
- `employees`: employee and administrator credentials. `role` is `ENUM('employee','admin')`.
- `applications.customer_id` references `customers.id`.
- `applications.assigned_employee_id` references `employees.id`.

## Main relationships

- An application belongs to one customer and can be assigned to one employee.
- `application_history` records status and document events with an actor account type.
- `document_requests` belongs to an application; `documents` belongs to a document request.
- `queries` belongs to a customer and may refer to an application and assigned employee. `query_messages` records the sender type.
- `chat_sessions` belongs to a customer and `chat_messages` records customer/Sobhi messages.
- `notifications` and `audit_logs` use explicit account-type columns for polymorphic identities.
- `website_submissions` stores public enquiries; authenticated customer applications are stored in `applications`.

## Install

Create/select the intended MySQL database in MySQL Workbench or GoDaddy's database interface, then import `schema-fresh-install.sql`. Verify tables using the final SELECT statements in the script. Never run it against a database with unrelated tables or records you need to retain.
