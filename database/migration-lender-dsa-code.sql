-- Sobhakrita: add one globally unique DSA code to each lender.
-- Run in the existing sobhakrita database. Existing lender rows are preserved.
-- Existing lenders receive NULL initially because their real DSA codes must be
-- entered by an administrator; new/edited lenders are required to have a code.
-- Safe to rerun: checks information_schema before adding the column or index.

USE sobhakrita;

SET @sfs_schema_name = DATABASE();

-- Add the nullable column only when it does not already exist.
SELECT COUNT(*) INTO @sfs_dsa_column_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = @sfs_schema_name
  AND TABLE_NAME = 'lenders'
  AND COLUMN_NAME = 'dsa_code';

SET @sfs_ddl = IF(
  @sfs_dsa_column_exists = 0,
  'ALTER TABLE lenders ADD COLUMN dsa_code VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL AFTER name',
  'SELECT ''dsa_code column already exists'' AS migration_note'
);
PREPARE sfs_stmt FROM @sfs_ddl;
EXECUTE sfs_stmt;
DEALLOCATE PREPARE sfs_stmt;

-- Enforce global uniqueness. MySQL permits multiple NULL values in a UNIQUE
-- index, allowing legacy lenders to be backfilled without inventing codes.
SELECT COUNT(*) INTO @sfs_dsa_index_exists
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = @sfs_schema_name
  AND TABLE_NAME = 'lenders'
  AND INDEX_NAME = 'uq_lender_dsa_code';

SET @sfs_ddl = IF(
  @sfs_dsa_index_exists = 0,
  'ALTER TABLE lenders ADD UNIQUE KEY uq_lender_dsa_code (dsa_code)',
  'SELECT ''uq_lender_dsa_code index already exists'' AS migration_note'
);
PREPARE sfs_stmt FROM @sfs_ddl;
EXECUTE sfs_stmt;
DEALLOCATE PREPARE sfs_stmt;

-- Validation: expected column and unique index.
SHOW COLUMNS FROM lenders LIKE 'dsa_code';
SHOW INDEX FROM lenders WHERE Key_name = 'uq_lender_dsa_code';

-- Review existing lenders and populate their real DSA codes in the admin portal.
SELECT id, name, dsa_code, is_active
FROM lenders
ORDER BY name;

-- This query should return no rows once all assigned codes are unique.
SELECT UPPER(dsa_code) AS normalized_dsa_code, COUNT(*) AS duplicate_count
FROM lenders
WHERE dsa_code IS NOT NULL AND TRIM(dsa_code) <> ''
GROUP BY UPPER(dsa_code)
HAVING COUNT(*) > 1;
