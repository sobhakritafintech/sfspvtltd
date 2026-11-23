'use strict';
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DB_HOST = 'mock';
process.env.DB_NAME = 'mock';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.SOBHAKRITA_UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sfs-app-docs-'));
const insertedQueries = [];
const insertedMessages = [];
const insertedDocuments = [];
const mysql = require('mysql2/promise');
mysql.createPool = () => ({
  async execute(sql, params = []) {
    if (sql.includes('SELECT user_id,user_type FROM auth_sessions')) return [[{ user_id: 42, user_type: 'customer' }]];
    if (sql.includes('UPDATE auth_sessions SET expires_at')) return [{ affectedRows: 1 }];
    if (sql.includes('FROM customers WHERE id=? AND is_active=1')) return [[{ id: 42, full_name: 'Test Customer', email: 'test@example.invalid', phone: '9000000000', role: 'customer', is_active: 1, must_change_password: 0 }]];
    if (sql.includes('SELECT * FROM applications WHERE id=?')) {
      assert.deepEqual(params, [55]);
      return [[{ id: 55, customer_id: 42, reference_number: 'SFSL2026000055', status: 'Under Review' }]];
    }
    if (sql.includes('INSERT INTO queries(customer_id,application_id,subject,category)')) { insertedQueries.push(params); return [{ insertId: 91 }]; }
    if (sql.includes('UPDATE queries SET reference_number=?')) return [{ affectedRows: 1 }];
    if (sql.includes('INSERT INTO query_messages(query_id,sender_user_id,sender_type,message_text)')) { insertedMessages.push(params); return [{ insertId: 1 }]; }
    if (sql.includes('INSERT INTO documents(request_id,application_id,customer_id,category,uploaded_by,uploaded_by_type,original_name,stored_name,storage_path,mime_type,size_bytes)')) { insertedDocuments.push({ sql, params }); return [{ insertId: 201 }]; }
    if (sql.includes('SELECT email,full_name FROM employees WHERE id=?')) return [[{ email: '', full_name: 'Advisor' }]];
    if (sql.includes('SELECT email FROM employees WHERE id=?')) return [[{ email: '' }]];
    if (sql.includes('SELECT email,full_name FROM customers WHERE id=?')) return [[{ email: '', full_name: 'Test Customer' }]];
    if (sql.includes('SELECT email FROM customers WHERE id=?')) return [[{ email: '' }]];
    if (sql.includes('INSERT INTO application_history')) return [{ insertId: 1 }];
    if (sql.includes('INSERT INTO notifications')) return [{ insertId: 1 }];
    if (sql.includes('INSERT INTO audit_logs')) return [{ insertId: 1 }];
    throw new Error('Unexpected SQL in application-linked action test: ' + sql);
  },
  async query() { return [[{ ok: 1 }]]; }
});
const api = require('../node-api');
function response() {
  return { headersSent: false, writeHead(status, headers) { this.statusCode = status; this.headers = headers; this.headersSent = true; }, end(body) { this.body = body; } };
}
async function send(url, method, body, contentType = 'application/json') {
  const req = Readable.from([Buffer.isBuffer(body) ? body : Buffer.from(body)]);
  req.method = method;
  req.headers = { cookie: 'sfs.sid=' + 'a'.repeat(64), 'content-type': contentType };
  req.socket = { remoteAddress: '127.0.0.1' };
  const res = response();
  await api.handle(req, res, new URL('http://localhost' + url));
  return res;
}
(async () => {
  const ticket = await send('/api/portal', 'POST', JSON.stringify({ action: 'create-query', applicationId: '55', subject: 'Application status update', category: 'Application status', message: 'Please share an update.' }));
  assert.equal(ticket.statusCode, 201);
  assert.equal(insertedQueries.length, 1);
  assert.deepEqual(insertedQueries[0].slice(0, 3), [42, 55, 'Application status update'], 'ticket must be associated with the selected application and authenticated customer');
  assert.equal(insertedMessages[0][0], 91, 'initial message must be persisted in the support conversation');

  const boundary = '----SFSApplicationUploadBoundary';
  const parts = [
    `--${boundary}\r\nContent-Disposition: form-data; name="applicationId"\r\n\r\n55\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="category"\r\n\r\nIncome proof\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="documentName"\r\n\r\nLatest salary slip\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="salary-slip.pdf"\r\nContent-Type: application/pdf\r\n\r\n`
  ];
  const payload = Buffer.concat([Buffer.from(parts.join('')), Buffer.from('%PDF-1.4\nTest PDF\n'), Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const upload = await send('/api/documents', 'POST', payload, `multipart/form-data; boundary=${boundary}`);
  assert.equal(upload.statusCode, 201, upload.body);
  assert.equal(insertedDocuments.length, 1);
  assert.equal(insertedDocuments[0].params[0], 55, 'uploaded document must be linked to the selected application');
  assert.equal(insertedDocuments[0].params[1], 42, 'uploaded document must belong to the authenticated customer');
  const result = JSON.parse(upload.body);
  assert.match(result.message, /this application/i);
  fs.rmSync(process.env.SOBHAKRITA_UPLOAD_DIR, { recursive: true, force: true });
  console.log('Application-linked document upload and support request integration tests passed.');
})().catch(error => {
  fs.rmSync(process.env.SOBHAKRITA_UPLOAD_DIR, { recursive: true, force: true });
  console.error(error);
  process.exitCode = 1;
});
