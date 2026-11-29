'use strict';

// Small dependency-free JSON logger. Never pass passwords, tokens, request bodies,
// full applicant records, or database credentials to this logger.
const crypto = require('node:crypto');

function clean(value, depth = 0) {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, code: value.code, stack: value.stack };
  }
  if (value == null || ['string', 'number', 'boolean'].includes(typeof value)) return value;
  if (depth > 4) return '[max-depth]';
  if (Array.isArray(value)) return value.slice(0, 30).map(item => clean(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    const sensitive = /password|secret|token|authorization|cookie|aadhaar|pan(number)?|email|phone|mobile|address|payload|body|credential|api.?key/i;
    for (const [key, item] of Object.entries(value)) {
      if (sensitive.test(key)) out[key] = '[REDACTED]';
      else out[key] = clean(item, depth + 1);
    }
    return out;
  }
  return String(value);
}

function write(level, event, fields = {}) {
  const record = {
    timestamp: new Date().toISOString(),
    level,
    service: 'sobhakrita-web',
    event,
    ...clean(fields)
  };
  const line = JSON.stringify(record);
  if (level === 'error' || level === 'fatal') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

function requestId(req) {
  if (req && req.requestId) return req.requestId;
  const id = crypto.randomUUID();
  if (req && typeof req === 'object') req.requestId = id;
  return id;
}

module.exports = {
  debug: (event, fields) => write('debug', event, fields),
  info: (event, fields) => write('info', event, fields),
  warn: (event, fields) => write('warn', event, fields),
  error: (event, fields) => write('error', event, fields),
  fatal: (event, fields) => write('fatal', event, fields),
  requestId
};
