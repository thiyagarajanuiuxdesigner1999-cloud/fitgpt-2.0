const test = require('node:test');
const assert = require('node:assert');
const { startServer, uniqueEmail } = require('./helpers');

let srv;
test.before(async () => { srv = await startServer(); });
test.after(() => srv.stop());

const codeFromLogs = (email) => {
  const all = srv.logs.join('');
  const i = all.lastIndexOf(`To: ${email}`);
  return i < 0 ? null : (all.slice(i).match(/Subject: (\d{6})/) || [])[1];
};

test('forgot password: code by email, reset, old sessions signed out', async () => {
  const email = uniqueEmail('reset');
  const s = await srv.call('POST', '/auth/signup', { fullName: 'Test User', email, password: 'oldpass123' });
  assert.equal(s.status, 201);
  const oldToken = s.body.token;
  assert.equal((await srv.call('GET', '/me', null, oldToken)).status, 200);

  // Same answer for unknown emails, so accounts can't be discovered.
  const unknown = await srv.call('POST', '/auth/forgot', { email: uniqueEmail('nobody') });
  const known = await srv.call('POST', '/auth/forgot', { email });
  assert.equal(unknown.status, 200); assert.equal(known.status, 200);
  assert.ok(unknown.body.message.startsWith('If an account exists'));

  await new Promise((r) => setTimeout(r, 200));
  const code = codeFromLogs(email);
  assert.match(code, /^\d{6}$/);

  const wrong = code === '000000' ? '111111' : '000000';
  assert.equal((await srv.call('POST', '/auth/reset', { email, code: wrong, password: 'newpass123' })).status, 400);

  // Sessions issued in an earlier second than the change must be refused.
  await new Promise((r) => setTimeout(r, 1100));
  const reset = await srv.call('POST', '/auth/reset', { email, code, password: 'newpass123' });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.ok(reset.body.token);

  assert.equal((await srv.call('GET', '/me', null, reset.body.token)).status, 200, 'new token works');
  assert.equal((await srv.call('GET', '/me', null, oldToken)).status, 401, 'old token refused');
  assert.equal((await srv.call('POST', '/auth/login', { email, password: 'oldpass123' })).status, 401);
  assert.equal((await srv.call('POST', '/auth/login', { email, password: 'newpass123' })).status, 200);
  // The code is single use.
  assert.equal((await srv.call('POST', '/auth/reset', { email, code, password: 'another123' })).status, 400);
});

test('reset code locks after 5 wrong tries', async () => {
  const email = uniqueEmail('lock');
  await srv.call('POST', '/auth/signup', { fullName: 'Lock Test', email, password: 'lockpass123' });
  await srv.call('POST', '/auth/forgot', { email });
  await new Promise((r) => setTimeout(r, 200));
  const code = codeFromLogs(email);
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await srv.call('POST', '/auth/reset', { email, code: wrong, password: 'newpass123' });
  assert.equal((await srv.call('POST', '/auth/reset', { email, code, password: 'newpass123' })).status, 400);
});

test('change password while signed in', async () => {
  const email = uniqueEmail('change');
  const s = await srv.call('POST', '/auth/signup', { fullName: 'Change Test', email, password: 'first1234' });
  assert.equal((await srv.call('POST', '/auth/change-password', { currentPassword: 'nope', newPassword: 'second123' }, s.body.token)).status, 400);
  await new Promise((r) => setTimeout(r, 1100));
  const c = await srv.call('POST', '/auth/change-password', { currentPassword: 'first1234', newPassword: 'second123' }, s.body.token);
  assert.equal(c.status, 200);
  assert.equal((await srv.call('GET', '/me', null, c.body.token)).status, 200);
  assert.equal((await srv.call('GET', '/me', null, s.body.token)).status, 401);
});

test('deleted account cannot keep using its token', async () => {
  const email = uniqueEmail('del');
  const s = await srv.call('POST', '/auth/signup', { fullName: 'Delete Test', email, password: 'delpass123' });
  assert.equal((await srv.call('DELETE', '/me', null, s.body.token)).status, 204);
  assert.equal((await srv.call('GET', '/today', null, s.body.token)).status, 401);
});

test('privacy and terms pages are public', async () => {
  for (const p of ['/privacy', '/terms']) {
    const res = await fetch(srv.base + p, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Last updated/);
  }
});
