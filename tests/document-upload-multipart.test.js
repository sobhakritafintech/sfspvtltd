'use strict';
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const Module = require('node:module');
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'mysql2/promise') return { createPool: () => { throw new Error('DB should not be accessed by this test'); } };
  return originalLoad.call(this, request, parent, isMain);
};
const { multipart, validateUploadedFile } = require('../node-api');
Module._load = originalLoad;

(async () => {
  const boundary = '----SobhakritaUploadBoundary123';
  const body = Buffer.from([
    `--${boundary}\r\nContent-Disposition: form-data; name="requestId"\r\n\r\n42\r\n`,
    `--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="income-proof.pdf"\r\nContent-Type: application/pdf\r\n\r\n`,
    '%PDF-1.7\nCustomer income proof\n',
    `\r\n--${boundary}--\r\n`
  ].join(''));
  const request = Readable.from([body]);
  request.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  const parsed = await multipart(request);
  assert.equal(parsed.fields.requestId, '42');
  assert.equal(parsed.file.field, 'document');
  assert.equal(parsed.file.name, 'income-proof.pdf');
  assert.equal(validateUploadedFile(parsed.file), 'application/pdf');

  const emptyBody = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="document"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n\r\n--${boundary}--\r\n`);
  const emptyRequest = Readable.from([emptyBody]);
  emptyRequest.headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  const emptyParsed = await multipart(emptyRequest);
  assert.equal(emptyParsed.file, null, 'an empty file picker should not be mistaken for a selected file');
  assert.throws(() => validateUploadedFile(emptyParsed.file), /Choose a document/);
  console.log('Document upload multipart checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
