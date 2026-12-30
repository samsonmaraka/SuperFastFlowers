// MTN MoMo, SANDBOX only, for the hidden /momo_test page. No real money moves.
// Collections (requesttopay) receives money, Disbursements (transfer) sends it.
// Server only: never import this from a client component.
// Docs: https://momodeveloper.mtn.com/api-documentation
import { createHash, randomUUID } from 'node:crypto';

// Hard-coded on purpose, so this can never reach the live MoMo API.
export const MOMO_SANDBOX_URL = 'https://sandbox.momodeveloper.mtn.com';
const CALLBACK_HOST = 'sendagift.ug';
const CURRENCY = 'EUR'; // the only currency the sandbox accepts
const MAX_AMOUNT = 10_000;
const TOKEN_MARGIN_MS = 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MOMO_MODES = {
  receive: { product: 'collection', path: '/requesttopay', party: 'payer', keyName: 'MOMO_SUBSCRIPTION_KEY' },
  send: { product: 'disbursement', path: '/transfer', party: 'payee', keyName: 'MOMO_DISBURSEMENT_SUBSCRIPTION_KEY' }
} as const;
export type MomoMode = keyof typeof MOMO_MODES;

export class MomoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Env = Record<string, string | undefined>;
type MtnData = {
  code?: string;
  apiKey?: string;
  access_token?: string;
  expires_in?: number | string;
  status?: string;
  amount?: string;
  currency?: string;
  financialTransactionId?: string;
  reason?: string | { code?: string; message?: string };
};
type Reply = { status: number; data: MtnData };
type Request = { headers?: Record<string, string>; body?: unknown };

// International digits without the plus. Local Ugandan numbers (0772 123456) become 256...;
// other countries are allowed because MTN's sandbox test numbers are Swedish (46733...).
export function normalizeMsisdn(raw: unknown): string | null {
  const digits = String(raw ?? '').trim().replace(/^\+/, '').replace(/[\s()-]/g, '');
  if (/^0[37]\d{8}$/.test(digits)) return `256${digits.slice(1)}`;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export function parseAmount(raw: unknown): string | null {
  const text = String(raw ?? '').trim();
  const value = Number(text);
  return /^\d{1,5}(\.\d{1,2})?$/.test(text) && value > 0 && value <= MAX_AMOUNT ? String(value) : null;
}

// The site can run on several server instances at once. Deriving the API user from the key means they
// all use the same one, so any instance can check a payment that another one started.
export function sandboxUserId(subscriptionKey: string): string {
  const h = createHash('sha256').update(`${CALLBACK_HOST}:${subscriptionKey}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function refused(step: string, { status, data }: Reply) {
  const code = /^[A-Z_]{1,60}$/.test(data.code || '') ? `, ${data.code}` : '';
  return new MomoError(502, `MTN MoMo sandbox refused the ${step} (HTTP ${status}${code})`);
}

export function createMomoSandbox(env: Env, fetchImpl: typeof fetch = fetch) {
  const apiKeys: Partial<Record<MomoMode, string>> = {};
  const tokens: Partial<Record<MomoMode, { value: string; expiresAt: number }>> = {};

  // Errors never include the request, so the subscription key cannot leak into a message.
  async function call(mode: MomoMode, method: string, path: string, { headers, body }: Request = {}): Promise<Reply> {
    let res: Response;
    try {
      res = await fetchImpl(MOMO_SANDBOX_URL + path, {
        method,
        cache: 'no-store',
        headers: {
          'Ocp-Apim-Subscription-Key': subscriptionKey(mode),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(20_000)
      });
    } catch (error) {
      if (error instanceof MomoError) throw error;
      throw new MomoError(502, 'Could not reach the MTN MoMo sandbox');
    }
    return { status: res.status, data: ((await res.json().catch(() => null)) || {}) as MtnData };
  }

  function subscriptionKey(mode: MomoMode) {
    const key = env[MOMO_MODES[mode].keyName]?.trim();
    if (!key) throw new MomoError(503, `${MOMO_MODES[mode].keyName} is not set on the server yet`);
    return key;
  }

  async function createApiKey(mode: MomoMode, userId: string) {
    const user = await call(mode, 'POST', '/v1_0/apiuser', {
      headers: { 'X-Reference-Id': userId }, body: { providerCallbackHost: CALLBACK_HOST }
    });
    if (user.status !== 201 && user.status !== 409) throw refused('API user', user); // 409: already exists
    const key = await call(mode, 'POST', `/v1_0/apiuser/${userId}/apikey`);
    if (key.status !== 201 || !key.data.apiKey) throw refused('API key', key);
    return key.data.apiKey;
  }

  async function getToken(mode: MomoMode): Promise<string> {
    const cached = tokens[mode];
    if (cached && Date.now() < cached.expiresAt) return cached.value;
    const userId = sandboxUserId(subscriptionKey(mode));
    const request = async () => {
      apiKeys[mode] ||= await createApiKey(mode, userId);
      const basic = Buffer.from(`${userId}:${apiKeys[mode]}`).toString('base64');
      return call(mode, 'POST', `/${MOMO_MODES[mode].product}/token/`, { headers: { Authorization: `Basic ${basic}` } });
    };
    let res = await request();
    if (res.status === 401) { // another instance replaced the API key
      delete apiKeys[mode];
      res = await request();
    }
    if (res.status !== 200 || !res.data.access_token) throw refused('access token', res);
    const expiresAt = Date.now() + (Number(res.data.expires_in) || 0) * 1000 - TOKEN_MARGIN_MS;
    tokens[mode] = { value: res.data.access_token, expiresAt };
    return res.data.access_token;
  }

  async function authorized(mode: MomoMode, method: string, path: string, { headers, body }: Request = {}) {
    const attempt = async () => call(mode, method, `/${MOMO_MODES[mode].product}/v1_0${path}`, {
      headers: { Authorization: `Bearer ${await getToken(mode)}`, 'X-Target-Environment': 'sandbox', ...headers }, body
    });
    const res = await attempt();
    if (res.status !== 401) return res;
    delete tokens[mode];
    return attempt();
  }

  return {
    async start(mode: MomoMode, input: { phone?: unknown; amount?: unknown; pin?: unknown }) {
      if (mode === 'send') {
        const pin = env.MOMO_DISBURSEMENT_PIN?.trim();
        if (!pin) throw new MomoError(503, 'MOMO_DISBURSEMENT_PIN is not set on the server yet');
        if (typeof input.pin !== 'string' || input.pin !== pin) throw new MomoError(403, 'Wrong PIN');
      }
      const partyId = normalizeMsisdn(input.phone);
      if (!partyId) throw new MomoError(400, 'Enter a phone number with its country code, for example 256770000000');
      const amount = parseAmount(input.amount);
      if (!amount) throw new MomoError(400, 'Enter an amount up to EUR 10,000, with at most 2 decimals');
      const ref = randomUUID();
      const { path, party } = MOMO_MODES[mode];
      const res = await authorized(mode, 'POST', path, {
        headers: { 'X-Reference-Id': ref },
        body: {
          amount, currency: CURRENCY, externalId: ref,
          [party]: { partyIdType: 'MSISDN', partyId },
          payerMessage: 'Sendagift sandbox test', payeeNote: 'Sendagift sandbox test'
        }
      });
      if (res.status !== 202) throw refused(mode === 'send' ? 'transfer' : 'payment request', res);
      return { ref };
    },

    async status(mode: MomoMode, ref: string) {
      if (!UUID.test(ref)) throw new MomoError(400, 'Invalid payment reference');
      const res = await authorized(mode, 'GET', `${MOMO_MODES[mode].path}/${ref}`);
      if (res.status === 404) throw new MomoError(404, 'Payment not found');
      if (res.status !== 200) throw refused('status check', res);
      const { status, reason, amount, currency, financialTransactionId } = res.data;
      return {
        status, amount, currency,
        reason: (reason && typeof reason === 'object' ? reason.code || reason.message : reason) || null,
        transactionId: financialTransactionId ?? null
      };
    }
  };
}
