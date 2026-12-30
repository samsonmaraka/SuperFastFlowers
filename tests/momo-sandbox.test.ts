import assert from 'node:assert/strict';
import { createMomoSandbox, MOMO_SANDBOX_URL, normalizeMsisdn, parseAmount } from '../lib/momo-sandbox';

const env = { MOMO_SUBSCRIPTION_KEY: 'collect-key', MOMO_DISBURSEMENT_SUBSCRIPTION_KEY: 'send-key', MOMO_DISBURSEMENT_PIN: '9876' };

// Stand-in for MTN's sandbox. A new API key replaces the old one, and each API user sees only its own payments.
const users = new Map<string, string>();
const tokens = new Map<string, string>();
const payments = new Map<string, any>();
const calls: { path: string; body: any }[] = [];
const reply = (status: number, data?: unknown) => new Response(data ? JSON.stringify(data) : null, { status });
const mtn = (async (url: string, init: any) => {
  assert.ok(url.startsWith(`${MOMO_SANDBOX_URL}/`));
  const path = url.slice(MOMO_SANDBOX_URL.length);
  const h = init.headers;
  const body = init.body ? JSON.parse(init.body) : null;
  calls.push({ path, body });
  if (path.startsWith('/collection')) assert.equal(h['Ocp-Apim-Subscription-Key'], 'collect-key');
  if (path.startsWith('/disbursement')) assert.equal(h['Ocp-Apim-Subscription-Key'], 'send-key');
  if (path === '/v1_0/apiuser') {
    if (users.has(h['X-Reference-Id'])) return reply(409, { code: 'RESOURCE_ALREADY_EXIST' });
    users.set(h['X-Reference-Id'], '');
    return reply(201);
  }
  if (path.endsWith('/apikey')) {
    const apiKey = `key-${calls.length}`;
    users.set(path.split('/')[3], apiKey);
    return reply(201, { apiKey });
  }
  if (path.endsWith('/token/')) {
    const [id, key] = Buffer.from(h.Authorization.slice(6), 'base64').toString().split(':');
    if (users.get(id) !== key) return reply(401);
    tokens.set(`t${calls.length}`, id);
    return reply(200, { access_token: `t${calls.length}`, expires_in: 3600 });
  }
  const user = tokens.get(h.Authorization.slice(7));
  if (!user) return reply(401);
  assert.equal(h['X-Target-Environment'], 'sandbox');
  if (init.method === 'POST') { payments.set(h['X-Reference-Id'], { ...body, user }); return reply(202); }
  const payment = payments.get(path.split('/').pop()!);
  if (!payment || payment.user !== user) return reply(404);
  return reply(200, { ...payment, status: 'SUCCESSFUL', financialTransactionId: '42' });
}) as unknown as typeof fetch;

async function main() {
  const a = createMomoSandbox(env, mtn);
  const b = createMomoSandbox(env, mtn); // a second server instance

  // Receive on one instance, check on another, then keep using the first.
  const paid = await a.start('receive', { phone: '0772 123456', amount: '5' });
  assert.deepEqual(await b.status('receive', paid.ref), { status: 'SUCCESSFUL', amount: '5', currency: 'EUR', reason: null, transactionId: '42' });
  assert.equal(payments.get(paid.ref).payer.partyId, '256772123456');
  tokens.clear(); // forces a new token with an API key that instance b has replaced
  assert.equal((await a.status('receive', paid.ref)).status, 'SUCCESSFUL');

  // Send needs the right PIN, which never goes to MTN.
  const before = calls.length;
  for (const pin of [undefined, '', '1111', 9876]) {
    await assert.rejects(a.start('send', { phone: '256770000000', amount: '5', pin }), /Wrong PIN/);
  }
  assert.equal(calls.length, before);
  const sent = await a.start('send', { phone: '256770000000', amount: '7', pin: '9876' });
  assert.equal(payments.get(sent.ref).payee.partyId, '256770000000');
  assert.equal((await b.status('send', sent.ref)).status, 'SUCCESSFUL');
  assert.ok(!JSON.stringify(calls.map((c) => c.body)).includes('9876'));

  // Bad input and missing settings.
  await assert.rejects(a.start('receive', { phone: '123', amount: '5' }), /phone number/);
  await assert.rejects(a.start('receive', { phone: '256770000000', amount: '1e3' }), /amount/);
  await assert.rejects(a.status('receive', '../apiuser'), /Invalid payment reference/);
  await assert.rejects(createMomoSandbox({}, mtn).start('receive', { phone: '256770000000', amount: '5' }), /MOMO_SUBSCRIPTION_KEY is not set/);
  await assert.rejects(createMomoSandbox({}, mtn).start('send', { phone: '256770000000', amount: '5', pin: '' }), /MOMO_DISBURSEMENT_PIN is not set/);

  assert.equal(normalizeMsisdn('+256 770 000-000'), '256770000000');
  assert.equal(normalizeMsisdn('0412 123456'), null);
  assert.equal(parseAmount('5.00'), '5');
  assert.equal(parseAmount(10001), null);
  console.log('momo-sandbox tests passed');
}
main().catch((error) => { console.error(error); process.exit(1); });
