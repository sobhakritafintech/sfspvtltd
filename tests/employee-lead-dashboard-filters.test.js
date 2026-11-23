'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const js = fs.readFileSync('portal/portal.js', 'utf8');
const css = fs.readFileSync('portal/portal.css', 'utf8');

assert.match(js, /data-lead-filter="\$\{filter\}"/, 'Dashboard metrics must expose explicit filter identifiers.');
assert.match(js, /metricFilter === 'approved' \? application\.status === 'Approved'/, 'Approved card must show approved leads only.');
assert.match(js, /metricFilter === 'disbursed' \? application\.status === 'Disbursed'/, 'Disbursed card must show disbursed leads only.');
assert.match(js, /metricFilter === 'documents' \? \['Documents Required','Awaiting Customer'\]/, 'Documents card must show outstanding-document leads.');
assert.match(js, /data-app="\$\{Number\(application\.id\)\}"/, 'Application reference must link to its detail record.');
assert.match(js, /portalLeadFilter: leadMetricFilter/, 'Metric filter must be stored in browser history.');
assert.match(js, /requestedAppFilter = leadMetricFilter/, 'In-page back navigation must restore the selected metric.');
assert.match(js, /historyState\.portalLeadFilter/, 'Browser back must restore the selected metric.');
assert.match(js, /portal-lead-filter-clear/, 'Filtered results must offer a clear-filter action.');
assert.match(css, /\.portal-main > \.portal-top::before[\s\S]*?display:none/, 'The global top-panel accent must be removed.');
assert.match(css, /\.portal-main > \.portal-top[\s\S]*?background:transparent/, 'The global header must be transparent rather than a white card.');
assert.match(css, /\.portal-organisation-reference-page \.portal-org-person\.portal-org-leader::after/, 'The leader must render as a horizontal capsule.');
console.log('Employee lead dashboard filters, detail navigation and global header regression checks passed.');
