-- LOCAL DEVELOPMENT SAMPLE DATA ONLY. Import only into a fresh local database.
-- These accounts use public example passwords. NEVER use them on a public/staging/production server.
-- Customer: customer.demo@sobhakrita.local / LocalCustomer#2026
-- Employee: employee.demo@sobhakrita.local / LocalEmployee#2026
-- Create the first admin using the trusted Node.js CLI described in FIRST-ADMIN-SETUP.md.
SET NAMES utf8mb4;
START TRANSACTION;

INSERT INTO users (id,full_name,email,phone,password_hash,role,is_active) VALUES
(9001,'Demo Customer','customer.demo@sobhakrita.local','9000000001','$2y$12$fVhf1jfKbhxOV4Cpy4Adg.zfePlLXL3EkR7GAukFmChVFmpKtK22G','customer',1),
(9002,'Demo Employee','employee.demo@sobhakrita.local','9000000002','$2y$12$Cu9WKIlXXivKnYYBl7D0HO2HmglINhY0BMExpvCJuXIuXdTdz1342','employee',1);

INSERT INTO applications (id,reference_number,customer_id,assigned_employee_id,application_type,product_name,customer_name,phone,email,payload_json,status,priority,submitted_at,updated_at) VALUES
(9001,'SFSL2026009001',9001,9002,'loan','Personal Loan','Demo Customer','9000000001','customer.demo@sobhakrita.local',JSON_OBJECT('purpose','Home repairs','requestedAmount','250000','sampleData',true),'Under Review','Normal',NOW() - INTERVAL 5 DAY,NOW() - INTERVAL 1 DAY),
(9002,'SFSI2026009002',9001,9002,'insurance','Health Insurance','Demo Customer','9000000001','customer.demo@sobhakrita.local',JSON_OBJECT('coverType','Family floater','sampleData',true),'Documents Required','High',NOW() - INTERVAL 2 DAY,NOW());

INSERT INTO application_history (application_id,actor_user_id,event_type,old_value,new_value,note,visibility,created_at) VALUES
(9001,9001,'submitted',NULL,'Submitted','Demo application submitted.','customer',NOW() - INTERVAL 5 DAY),
(9001,9002,'status_change','Submitted','Under Review','Initial review started.','customer',NOW() - INTERVAL 1 DAY),
(9002,9001,'submitted',NULL,'Submitted','Demo insurance application submitted.','customer',NOW() - INTERVAL 2 DAY),
(9002,9002,'status_change','Submitted','Documents Required','Please provide the requested sample document.','customer',NOW());

INSERT INTO document_requests (id,application_id,requested_by,document_name,instructions,due_at,status) VALUES
(9001,9002,9002,'Address proof','Upload a PDF, JPG or PNG sample file. Do not upload real sensitive data into this demo. ',NOW() + INTERVAL 7 DAY,'Requested');

INSERT INTO queries (id,reference_number,customer_id,application_id,assigned_employee_id,subject,category,status,priority) VALUES
(9001,'SFSQ2026009001',9001,9001,9002,'Question about my application','Application status','In Progress','Normal');
INSERT INTO query_messages (query_id,sender_user_id,sender_type,message_text) VALUES
(9001,9001,'customer','Hello, can you please explain the next step?'),
(9001,9002,'employee','Your application is under review. We will update the portal if anything else is needed.');
INSERT INTO chat_sessions (id,customer_id,query_id,status,close_consented_at,started_at,closed_at) VALUES
(9001,9001,9001,'Closed',NOW() - INTERVAL 1 DAY,NOW() - INTERVAL 1 DAY,NOW() - INTERVAL 1 DAY);
INSERT INTO chat_messages (session_id,sender_user_id,sender_type,message_text) VALUES
(9001,9001,'customer','I want to check my application status.'),
(9001,NULL,'sobhi','Your message was saved to this demo support conversation.');
INSERT INTO notifications (user_id,application_id,channel,event_key,status,detail,sent_at) VALUES
(9001,9001,'in_app','application.status.Under Review','Sent','Demo: your application is under review.',NOW());
INSERT INTO audit_logs (actor_user_id,action,entity_type,entity_id,details_json) VALUES
(9002,'sample.seed','application',9001,JSON_OBJECT('source','database/sample-data.sql','environment','local-only'));
COMMIT;

-- Sample reference IDs are deliberately high (9001+) to avoid looking like live customer IDs.
-- This script is intended for one-time import into a fresh local database only.
