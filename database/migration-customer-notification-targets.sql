-- Run once on an existing Sobhakrita database after backing it up.
-- Associates support-request notifications with the exact conversation.
ALTER TABLE notifications
  ADD COLUMN query_id BIGINT UNSIGNED NULL AFTER application_id,
  ADD KEY idx_notif_query (query_id),
  ADD CONSTRAINT fk_notif_query
    FOREIGN KEY (query_id) REFERENCES queries(id) ON DELETE SET NULL;

-- Backfill older support notifications where the request reference is present in the message.
UPDATE notifications n
JOIN queries q
  ON q.reference_number = CONCAT('SFSQ', SUBSTRING_INDEX(SUBSTRING_INDEX(n.detail, 'SFSQ', -1), ' ', 1))
SET n.query_id = q.id
WHERE n.query_id IS NULL
  AND n.event_key LIKE 'query.%'
  AND n.detail LIKE '%SFSQ%';
