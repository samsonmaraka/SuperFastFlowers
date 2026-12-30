'use client';

import { FormEvent, useEffect, useState } from 'react';

// MTN's sandbox decides the result from the phone number.
const TEST_NUMBERS = [
  { label: 'Success', phone: '256770000000' },
  { label: 'Failed', phone: '46733123450' },
  { label: 'Rejected', phone: '46733123451' },
  { label: 'Timeout', phone: '46733123452' }
];
const POLL_MS = 3000;
const MAX_POLLS = 20; // 1 minute

type Mode = 'receive' | 'send';
type Payment = {
  ref: string;
  status: string;
  reason?: string | null;
  amount?: string;
  currency?: string;
  transactionId?: string | null;
  timedOut?: boolean;
};

async function api(url: string, body?: unknown) {
  const res = await fetch(url, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

const field = 'mt-1 w-full rounded border border-gray-300 bg-white p-2 font-normal';
const primary = 'w-full rounded bg-ink px-4 py-2.5 font-medium text-white transition hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-60';
const secondary = 'w-full rounded border border-gray-300 bg-white px-4 py-2.5 font-medium transition hover:border-ink disabled:opacity-60';
const card = 'mt-4 space-y-4 rounded-2xl border border-pink-100 bg-white p-5';

export function MomoTestClient() {
  const [mode, setMode] = useState<Mode>('receive');
  const [phone, setPhone] = useState(TEST_NUMBERS[0].phone);
  const [amount, setAmount] = useState('5');
  const [askPin, setAskPin] = useState(false);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState('');
  const sending = mode === 'send';
  const ref = payment?.ref;

  // Check the payment every 3 seconds for up to 1 minute.
  useEffect(() => {
    if (!ref) return;
    let tries = 0;
    let stopped = false;
    const timer = setInterval(async () => {
      tries += 1;
      const lastTry = tries >= MAX_POLLS;
      if (lastTry) clearInterval(timer);
      try {
        const data = await api(`/api/momo-sandbox/${mode}?ref=${encodeURIComponent(ref)}`);
        if (stopped) return;
        if (data.status === 'SUCCESSFUL' || data.status === 'FAILED') {
          stopped = true;
          clearInterval(timer);
          setPayment({ ...data, ref });
          return;
        }
      } catch { /* keep trying */ }
      if (lastTry && !stopped) setPayment((current) => current && { ...current, timedOut: true });
    }, POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [ref, mode]);

  function startOver(nextMode: Mode = mode) {
    setMode(nextMode);
    setPayment(null);
    setAskPin(false);
    setPin('');
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (sending && !askPin) { setAskPin(true); return; }
    setBusy(true);
    try {
      const data = await api(`/api/momo-sandbox/${mode}`, { phone, amount: amount.trim(), ...(sending ? { pin } : {}) });
      setPayment({ ref: data.ref, status: 'PENDING' });
      setAskPin(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    }
    setPin('');
    setBusy(false);
  }

  const preset = TEST_NUMBERS.some((n) => n.phone === phone) ? phone : '';
  return (
    <div className="mt-6">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Payment type">
        {(['receive', 'send'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            disabled={busy}
            onClick={() => startOver(m)}
            className={`rounded border px-3 py-2.5 font-medium transition ${mode === m ? 'border-[#ffcc00] bg-[#ffcc00] text-ink' : 'border-gray-300 bg-white hover:border-ink'}`}
          >
            {m === 'receive' ? 'Receive money' : 'Send money'}
          </button>
        ))}
      </div>

      {!payment && !askPin ? (
        <form className={card} onSubmit={submit}>
          <label className="block text-sm font-medium">
            Test result
            <select className={field} value={preset} onChange={(e) => setPhone(e.target.value)}>
              {!preset ? <option value="" disabled>Other number</option> : null}
              {TEST_NUMBERS.map((n) => <option key={n.phone} value={n.phone}>{n.label} ({n.phone})</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {sending ? 'Send to phone number' : 'Phone number'}
            <input className={field} required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 256770000000" />
          </label>
          <label className="block text-sm font-medium">
            Amount (EUR)
            <input className={field} required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 5" />
          </label>
          <button type="submit" className={primary} disabled={busy}>{busy ? 'Sending…' : sending ? 'Next' : 'Request payment'}</button>
        </form>
      ) : null}

      {!payment && askPin ? (
        <form className={card} onSubmit={submit}>
          <p>Send <strong>EUR {amount.trim()}</strong> to <strong>{phone}</strong></p>
          <label className="block text-sm font-medium">
            Enter PIN
            <input
              className={field}
              required
              autoFocus
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button type="submit" className={primary} disabled={busy || pin.length !== 4}>{busy ? 'Sending…' : 'Send money'}</button>
          <button type="button" className={secondary} disabled={busy} onClick={() => startOver()}>Back</button>
        </form>
      ) : null}

      {payment ? (
        <div className={card} aria-live="polite">
          {payment.status === 'SUCCESSFUL' ? (
            <p className="font-medium text-green-700">{sending ? 'Money sent' : 'Payment successful'}: {payment.currency} {payment.amount}</p>
          ) : payment.status === 'FAILED' ? (
            <p className="font-medium text-red-700">{sending ? 'Transfer failed' : 'Payment failed'}{payment.reason ? `: ${payment.reason}` : ''}</p>
          ) : (
            <p>{payment.timedOut ? 'Still pending after 1 minute, so this page stopped checking.' : 'Request sent. Waiting for the result…'}</p>
          )}
          <p className="break-all text-sm text-gray-700">Ref {payment.ref}</p>
          {payment.transactionId ? <p className="text-sm text-gray-700">Transaction ID {payment.transactionId}</p> : null}
          <button type="button" className={secondary} onClick={() => startOver()}>Start again</button>
        </div>
      ) : null}

      {error ? <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
