'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'portal/portal.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'portal/portal.css'), 'utf8');
for (const view of ['employment', 'queries', 'kyc', 'bank-details', 'employee-documents', 'exit-formalities']) {
  assert.ok(js.includes(`${view}:`) || js.includes(`'${view}':`), `employee page subtitle/label should include ${view}`);
}
assert.ok(js.includes('portal-employee-page-hero'), 'shared employee page hero should be injected');
assert.ok(js.includes('new MutationObserver'), 'shared header should follow SPA navigation updates');
assert.ok(js.includes('.portal-hr-welcome, .portal-org-hero, .portal-partner-welcome, .portal-home-hero, .portal-employee-page-hero'), 'existing dedicated heroes should not be duplicated');
assert.ok(css.includes('.portal-employee-page-hero {'), 'shared green hero styles should exist');
assert.ok(css.includes('linear-gradient(118deg, #103d36 0%, #176b57 58%, #2d8b70 100%)'), 'shared hero should use the green gradient');
console.log('Employee page green header coverage checks passed.');
