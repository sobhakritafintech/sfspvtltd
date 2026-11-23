'use strict';
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');

process.env.DB_HOST = 'mock';
process.env.DB_NAME = 'mock';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.GEMINI_API_KEY = '';

const mysql = require('mysql2/promise');
const inserted = [];
mysql.createPool = () => ({
  async execute(sql, params = []) {
    if (sql.includes('SELECT user_id,user_type FROM auth_sessions')) return [[{ user_id: 42, user_type: 'customer' }]];
    if (sql.includes('UPDATE auth_sessions SET expires_at')) return [{ affectedRows: 1 }];
    if (sql.includes('FROM customers WHERE id=? AND is_active=1')) return [[{ id: 42, full_name: 'Test Customer', email: 'test@example.invalid', phone: '9000000000', role: 'customer', is_active: 1, must_change_password: 0 }]];
    if (sql.includes("FROM chat_sessions WHERE id=? AND customer_id=? AND status='Open'")) {
      assert.deepEqual(params, [7, 42], 'session must be scoped to authenticated customer');
      return [[{ id: 7 }]];
    }
    if (sql.includes('SELECT sender_type,message_text FROM chat_messages')) return [[]];
    if (sql.includes('INSERT INTO chat_messages')) { inserted.push({ sql, params }); return [{ insertId: inserted.length }]; }
    throw new Error('Unexpected SQL in test: ' + sql);
  },
  async query() { return [[{ ok: 1 }]]; }
});

const api = require('../node-api');
const req = Readable.from([Buffer.from(JSON.stringify({ action: 'chat-message', sessionId: 7, message: 'When was Sobhakrita established?' }))]);
req.method = 'POST';
req.headers = { cookie: 'sfs.sid=' + 'a'.repeat(64), 'content-type': 'application/json' };
req.socket = { remoteAddress: '127.0.0.1' };
const response = {
  headersSent: false,
  statusCode: 0,
  headers: {},
  writeHead(status, headers) { this.statusCode = status; this.headers = headers; this.headersSent = true; },
  end(value) { this.body = value; }
};

(async () => {
  await api.handle(req, response, new URL('http://localhost/api/portal'));
  assert.equal(response.statusCode, 201, 'customer portal chat should accept a valid authenticated message');
  const payload = JSON.parse(response.body);
  assert.equal(payload.ok, true);
  assert.match(payload.answer, /18 August 2023/i, 'portal must return a grounded Sobhi answer');
  assert.equal(inserted.length, 2, 'both customer and Sobhi messages must be persisted');
  assert.match(inserted[0].sql, /sender_user_id,sender_type,message_text/);
  assert.equal(inserted[0].params[1], 42, 'customer sender ID must come from authenticated session');
  assert.match(inserted[1].sql, /sender_type,message_text/);
  assert.equal(inserted[1].params[0], 7);
  assert.equal(inserted[1].params[1], payload.answer);
  console.log('Sobhi portal integration test passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
