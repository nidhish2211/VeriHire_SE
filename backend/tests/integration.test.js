const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { test } = require('node:test');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../backendsrc/app');

const posting = {
  title: 'Software Intern',
  company: 'Example Engineering',
  text: 'Pay Rs 999 registration fee via UPI before joining. Contact our team on Telegram for onboarding instructions.',
};

async function request(origin, path, { method = 'GET', token, body } = {}) {
  const response = await fetch(origin + '/api' + path, {
    method,
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

test('VeriHire integration with MongoDB and the saved ensemble', async t => {
  assert.ok(process.env.TEST_MONGO_URI && process.env.JWT_SECRET && process.env.ML_SERVICE_TOKEN,
    'Set TEST_MONGO_URI (disposable server), JWT_SECRET and ML_SERVICE_TOKEN');
  const originalOrigin = process.env.ML_SERVICE_URL;
  await mongoose.connect(process.env.TEST_MONGO_URI, {
    dbName: 'verihire_test_' + randomUUID().replaceAll('-', ''),
    serverSelectionTimeoutMS: 4000,
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    if (originalOrigin === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = originalOrigin;
    await mongoose.disconnect();
    await new Promise(resolve => server.close(resolve));
  });
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const call = (path, options) => request(origin, path, options);
  let token, userId, otherToken, saved;
  const credentials = { email: 'candidate@example.test', password: 'local-test-password' };
  await t.test('register, normalize email, reject duplicate and log in', async () => {
    const signup = await call('/auth/signup', { method: 'POST', body: {
      ...credentials, email: ' Candidate@EXAMPLE.TEST ', name: 'Candidate', role: 'candidate',
    } });
    assert.equal(signup.status, 201);
    assert.equal(signup.body.user.role, 'candidate');
    assert.equal(signup.body.user.email, credentials.email);
    assert.equal(signup.body.user.password, undefined);
    const duplicate = await call('/auth/signup', { method: 'POST', body: { ...credentials, name: 'Duplicate' } });
    assert.equal(duplicate.status, 409);
    const login = await call('/auth/login', { method: 'POST', body: credentials });
    assert.equal(login.status, 200);
    token = login.body.token;
    userId = login.body.user.id;
    const second = { ...credentials, email: 'recruiter@example.test' };
    assert.equal((await call('/auth/signup', { method: 'POST', body: {
      ...second, name: 'Recruiter', role: 'recruiter',
    } })).status, 201);
    const other = await call('/auth/login', { method: 'POST', body: second });
    assert.equal(other.body.user.role, 'recruiter');
    otherToken = other.body.token;
  });
  await t.test('reject missing, invalid and expired JWTs', async () => {
    const expired = jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: -1 });
    for (const session of [undefined, 'invalid', expired]) {
      assert.equal((await call('/verifications', { token: session })).status, 401);
    }
  });
  await t.test('validate text, fields and pagination', async () => {
    for (const body of [{ text: ' ' }, { text: 'https://example.test/job' }, { text: '<p></p>' }, { ...posting, title: 42 }]) {
      assert.equal((await call('/verifications', { method: 'POST', token, body })).status, 400);
    }
    assert.equal((await call('/verifications?limit=101', { token })).status, 400);
  });
  await t.test('produce genuine inference, save, paginate and enforce ownership', async () => {
    const created = await call('/verifications', { method: 'POST', token, body: posting });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    saved = created.body.verification;
    assert.match(saved.modelVersion, /^[a-f0-9]{64}$/);
    assert.equal(saved.verdict, 'LIKELY FAKE');
    assert.ok(saved.fake_probability >= 0 && saved.fake_probability <= 1);
    assert.ok(saved.flags.some(flag => flag.rule === 'payment_request'));
    assert.ok(saved.flags.every(flag => !('match' in flag)));
    const second = await call('/verifications', { method: 'POST', token, body: {
      text: 'Summer internship with team meetings.',
    } });
    assert.equal(second.status, 201);
    assert.equal(second.body.verification.words, 5);
    const history = await call('/verifications?limit=1', { token });
    assert.equal(history.body.items[0]._id, second.body.verification._id);
    const older = await call('/verifications?limit=1&before=' + history.body.nextCursor, { token });
    assert.equal(older.body.items[0]._id, saved._id);
    assert.deepEqual((await call('/verifications/' + saved._id, { token })).body.verification, saved);
    assert.deepEqual((await call('/verifications', { token: otherToken })).body.items, []);
    assert.equal((await call('/verifications/' + saved._id, { token: otherToken })).status, 404);
    assert.equal((await call('/verifications?before=' + saved._id, { token: otherToken })).status, 404);
    const summary = await call('/verifications/summary', { token });
    assert.equal(summary.body.counts.reduce((total, entry) => total + entry.count, 0), 2);
    assert.ok(summary.body.signals.some(flag => flag._id === 'payment_request'));
  });
  await t.test('save account preferences without changing role', async () => {
    const result = await call('/profile', { method: 'PATCH', token, body: {
      name: 'Updated Candidate', sensitivity: 'low', role: 'recruiter',
    } });
    assert.equal(result.status, 200);
    assert.equal(result.body.user.role, 'candidate');
    assert.equal(result.body.user.sensitivity, 'low');
    assert.equal((await call('/profile', { method: 'PATCH', token, body: {
      name: 'Updated Candidate', sensitivity: 'unknown',
    } })).status, 400);
    const login = await call('/auth/login', { method: 'POST', body: credentials });
    assert.equal(login.body.user.name, 'Updated Candidate');
    assert.equal(login.body.user.sensitivity, 'low');
  });
  await t.test('handle unavailable inference without creating a result', async () => {
    process.env.ML_SERVICE_URL = 'http://127.0.0.1:1';
    try {
      assert.equal((await call('/verifications', { method: 'POST', token, body: posting })).status, 503);
      assert.equal((await call('/verifications', { token })).body.items.length, 2);
    } finally {
      if (originalOrigin === undefined) delete process.env.ML_SERVICE_URL;
      else process.env.ML_SERVICE_URL = originalOrigin;
    }
  });
  await t.test('handle a timed-out inference request without saving', async () => {
    const stalled = createServer(() => {});
    stalled.listen(0, '127.0.0.1');
    await once(stalled, 'listening');
    const originalTimeout = process.env.ML_TIMEOUT_MS;
    process.env.ML_SERVICE_URL = 'http://127.0.0.1:' + stalled.address().port;
    process.env.ML_TIMEOUT_MS = '100';
    try {
      assert.equal((await call('/verifications', { method: 'POST', token, body: posting })).status, 504);
      assert.equal((await call('/verifications', { token })).body.items.length, 2);
    } finally {
      if (originalOrigin === undefined) delete process.env.ML_SERVICE_URL;
      else process.env.ML_SERVICE_URL = originalOrigin;
      if (originalTimeout === undefined) delete process.env.ML_TIMEOUT_MS;
      else process.env.ML_TIMEOUT_MS = originalTimeout;
      stalled.closeAllConnections();
      await new Promise(resolve => stalled.close(resolve));
    }
  });
  await t.test('handle a disconnected database', async () => {
    await mongoose.disconnect();
    mongoose.set('bufferCommands', false);
    const result = await call('/verifications', { token });
    assert.equal(result.status, 503);
    assert.deepEqual(Object.keys(result.body), ['message']);
  });
});
