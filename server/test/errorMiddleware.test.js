import test from 'node:test';
import assert from 'node:assert/strict';
import { errorHandler } from '../middleware/errorMiddleware.js';

test('database server-selection errors return a safe retryable response', () => {
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (message) => warnings.push(message);
  try {
    errorHandler(
      Object.assign(new Error('private topology details'), {
        name: 'MongoServerSelectionError',
        cause: { code: 'ENOTFOUND' },
      }),
      {},
      response,
      () => {},
    );
  } finally {
    console.warn = originalWarn;
  }
  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.body, {
    success: false,
    message: 'The database is temporarily unreachable. Check your connection and try again.',
  });
  assert.deepEqual(warnings, ['Database connection unavailable (ENOTFOUND).']);
});
