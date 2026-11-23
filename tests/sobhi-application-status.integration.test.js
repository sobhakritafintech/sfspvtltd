'use strict';
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');

process.env.DB_HOST = 'mock';
process.env.DB_NAME = 'mock';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.GEMINI_API_KEY = '';

const mysql = require('mysql2/promise');
const history = [];
let applicationLookupParams = null;
let applicationBelongsToCustomer = true;
mysql.createPool = () => ({
  async execute(sql, params = []) {
    if (sql.includes('SELECT user_id,user_type FROM auth_sessions')) return [[{ user_id: 42, user_type: 'customer' }]];
    if (sql.includes('UPDATE auth_sessions SET expires_at')) return [{ affectedRows: 1 }];
    if (sql.includes('FROM customers WHERE id=? AND is_active=1')) return [[{ id: 42, full_name: 'Test Customer', email: 'test@example.invalid', phone: '9000000000', role: 'customer', is_active: 1, must_change_password: 0 }]];
    if (sql.includes("FROM chat_sessions WHERE id=? AND customer_id=? AND status='Open'")) {
      assert.deepEqual(params, [7, 42], 'chat session must be scoped to authenticated customer');
      return [[{ id: 7 }]];
    }
    if (sql.includes('SELECT sender_type,message_text FROM chat_messages')) return [[...history].reverse()];
    if (sql.includes('FROM applications WHERE reference_number=? AND customer_id=?')) {
      applicationLookupParams = params;
      assert.match(sql, /reference_number=\? AND customer_id=\?/i, 'application lookup must include customer ownership in SQL');
      if (!applicationBelongsToCustomer) return [[]];
      return [[{ reference_number: params[0], application_type: 'loan', product_name: 'Personal Loan', status: 'Under Review' }]];
    }
    if (sql.includes('INSERT INTO chat_messages')) {
      if (sql.includes('sender_user_id,sender_type,message_text')) {
        history.push({ sender_type: params[2], message_text: params[3] });
        assert.equal(params[1], 42, 'sender ID must come from authenticated session');
      } else {
        history.push({ sender_type: 'sobhi', message_text: params[1] });
      }
      return [{ insertId: history.length }];
    }
    throw new Error('Unexpected SQL in test: ' + sql);
  },
  async query() { return [[{ ok: 1 }]]; }
});

const api = require('../node-api');
async function send(message) {
  const req = Readable.from([Buffer.from(JSON.stringify({ action: 'chat-message', sessionId: 7, message }))]);
  req.method = 'POST';
  req.headers = { cookie: 'sfs.sid=' + 'a'.repeat(64), 'content-type': 'application/json' };
  req.socket = { remoteAddress: '127.0.0.1' };
  const res = {
    headersSent: false,
    statusCode: 0,
    headers: {},
    writeHead(status, headers) { this.statusCode = status; this.headers = headers; this.headersSent = true; },
    end(value) { this.body = value; }
  };
  await api.handle(req, res, new URL('http://localhost/api/portal'));
  assert.equal(res.statusCode, 201, 'chat API request should succeed');
  return JSON.parse(res.body);
}

(async () => {
  let result = await send('application status');
  assert.match(result.answer, /share your application reference number/i);
  assert.equal(applicationLookupParams, null, 'must not query application status before reference and confirmation');

  result = await send('SFSL2026000004');
  assert.match(result.answer, /reply Yes to confirm/i);
  assert.equal(applicationLookupParams, null, 'must not query application status before explicit confirmation');

  result = await send('Yes');
  assert.match(result.answer, /Under Review/);
  assert.deepEqual(applicationLookupParams, ['SFSL2026000004', 42], 'lookup must use reference plus authenticated customer ID');

  history.length = 0;
  applicationLookupParams = null;
  applicationBelongsToCustomer = false;
  await send('application status');
  await send('SFSL2026000004');
  result = await send('Yes');
  assert.match(result.answer, /linked to your signed-in account/i, 'must not disclose a reference belonging to another customer');
  assert.deepEqual(applicationLookupParams, ['SFSL2026000004', 42]);

  console.log('Sobhi application-status integration tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
