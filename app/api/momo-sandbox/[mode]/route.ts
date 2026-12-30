import { NextRequest, NextResponse } from 'next/server';
import { createMomoSandbox, MOMO_MODES, MomoError, MomoMode } from '@/lib/momo-sandbox';

// Sandbox only, for the hidden /momo_test page.
//   POST /api/momo-sandbox/receive|send      { phone, amount, pin? } -> { ref }
//   GET  /api/momo-sandbox/receive|send?ref= -> { status, reason, amount, currency, transactionId }
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const momo = createMomoSandbox(process.env);

const WINDOW_MS = 10 * 60 * 1000;
const MAX_POSTS = 20; // also slows PIN guessing
const hits = new Map<string, { start: number; count: number }>();

function limit(req: NextRequest) {
  const now = Date.now();
  hits.forEach((hit, key) => { if (now - hit.start > WINDOW_MS) hits.delete(key); });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const hit = hits.get(ip) || { start: now, count: 0 };
  hit.count += 1;
  hits.set(ip, hit);
  if (hit.count > MAX_POSTS) throw new MomoError(429, 'Too many attempts, try again in a few minutes');
}

async function respond(mode: string, run: (mode: MomoMode) => Promise<unknown>) {
  if (!Object.hasOwn(MOMO_MODES, mode)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    return NextResponse.json(await run(mode as MomoMode));
  } catch (error) {
    if (error instanceof MomoError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[MOMO_SANDBOX_FAILED]', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 });
  }
}

type Context = { params: { mode: string } };

export function POST(req: NextRequest, { params }: Context) {
  return respond(params.mode, async (mode) => {
    limit(req);
    const body = await req.json().catch(() => null);
    return momo.start(mode, body && typeof body === 'object' ? body : {});
  });
}

export function GET(req: NextRequest, { params }: Context) {
  return respond(params.mode, (mode) => momo.status(mode, req.nextUrl.searchParams.get('ref') || ''));
}
