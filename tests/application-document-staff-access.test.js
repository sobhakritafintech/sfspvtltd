'use strict';
const assert = require('node:assert/strict');
const { Readable, Writable } = require('node:stream');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DB_HOST = 'mock';
process.env.DB_NAME = 'mock';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.SOBHAKRITA_UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sfs-staff-docs-'));
const filePath = path.join(process.env.SOBHAKRITA_UPLOAD_DIR, 'staff-proof.png');
fs.writeFileSync(filePath, Buffer.from('image bytes'));
const mysql = require('mysql2/promise');
mysql.createPool = () => ({
  async execute(sql, params = []) {
    if (sql.includes('SELECT user_id,user_type FROM auth_sessions')) return [[{ user_id: 7, user_type: 'employee' }]];
    if (sql.includes('UPDATE auth_sessions SET expires_at')) return [{ affectedRows: 1 }];
    if (sql.includes('FROM employees WHERE id=? AND is_active=1')) return [[{ id: 7, full_name: 'Assigned Employee', email: 'employee@example.invalid', phone: '9000000007', role: 'employee', is_active: 1, must_change_password: 0 }]];
    if (sql.includes('SELECT d.*,COALESCE(r.application_id,d.application_id) application_id')) return [[{ id: 88, customer_id: 42, application_id: 55, assigned_employee_id: 7, request_id: null, request_status: null, stored_name: 'staff-proof.png', original_name: 'proof.png', mime_type: 'image/png' }]];
    if (sql.includes('DELETE FROM documents WHERE id=?')) return [{ affectedRows: 1 }];
    if (sql.includes('INSERT INTO audit_logs')) return [{ insertId: 1 }];
    throw new Error('Unexpected SQL in staff document access test: ' + sql);
  }
});
const api = require('../node-api');
function response() {
  const chunks = [];
  const res = new Writable({ write(chunk, encoding, callback) { chunks.push(Buffer.from(chunk)); callback(); } });
  res.headersSent = false;
  res.writeHead = function (status, headers) { this.statusCode = status; this.headers = headers; this.headersSent = true; return this; };
  res.body = '';
  res.on('finish', () => { res.body = Buffer.concat(chunks).toString('utf8'); });
  return res;
}
async function send(method, url) {
  const req = Readable.from([]);
  req.method = method;
  req.headers = { cookie: 'sfs.sid=' + 'b'.repeat(64) };
  req.socket = { remoteAddress: '127.0.0.1' };
  const res = response();
  const finished = new Promise(resolve => res.once('finish', resolve));
  await api.handle(req, res, new URL('http://localhost' + url));
  await finished;
  return res;
}
(async () => {
  const view = await send('GET', '/api/documents?id=88&view=1');
  assert.equal(view.statusCode, 200);
  assert.match(view.headers['Content-Disposition'], /^inline;/, 'staff view action should render the file inline');
  const removed = await send('DELETE', '/api/documents?id=88');
  assert.equal(removed.statusCode, 200, 'assigned employee can remove a document attached to their application');
  assert.equal(fs.existsSync(filePath), false, 'removed file should be deleted from private storage');
  console.log('Assigned employee document view and removal checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  fs.rmSync(process.env.SOBHAKRITA_UPLOAD_DIR, { recursive: true, force: true });
});
