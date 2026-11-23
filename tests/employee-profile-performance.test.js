'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'portal/portal.js'), 'utf8');
const api = fs.readFileSync(path.join(root, 'node-api.js'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'database/schema-fresh-install.sql'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'database/migration-employee-profile-performance.sql'), 'utf8');
for (const field of ['employee_code','employment_type','date_of_joining','esic_number','uan_number','biography','date_of_birth','address_line1','emergency_contact_name','emergency_contact_phone']) {
  assert.match(schema, new RegExp(field), `fresh schema should include ${field}`);
  assert.match(migration, new RegExp(field), `migration should include ${field}`);
}
for (const text of ['Employment details','Personal information','Personal biography','Address details','Emergency contact','Save personal details','renderPerformanceDashboard','performanceFilter','Application status overview','Applications matching filters','statusOptions']) assert.ok(js.includes(text), `portal should include ${text}`);
for (const text of ["a==='performance'", "a==='update-employee-employment'", 'UPDATE employees SET full_name=?,email=?,phone=?,biography=?']) assert.ok(api.includes(text), `API should include ${text}`);
assert.match(api, /CAST\(\? AS CHAR CHARACTER SET utf8mb4\) COLLATE utf8mb4_unicode_ci/, 'performance assignment filter should use a matching UTF-8 collation');
console.log('Employee profile and performance dashboard checks passed.');
