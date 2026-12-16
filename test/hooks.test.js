const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkAuthHeader } = require('../hooks.js');

test('checkAuthHeader rejects a request without an Authorization header', () => {
  const result = checkAuthHeader({ context: { headers: {} } });
  assert.equal(result.status, 'ERROR');
});

test('checkAuthHeader accepts a request with an Authorization header', () => {
  const result = checkAuthHeader({ context: { headers: { authorization: 'Bearer x' } } });
  assert.equal(result.status, 'SUCCESS');
});
