import { NextRequest, NextResponse } from 'next/server';
import { isSolanaAddress } from '@/lib/address';
import { demoScan } from '@/lib/demo';
import { ScanError, scanLive } from '@/lib/scan';
import type { ScanResult } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Small per-instance cache so repeat scans do not spend API credits again.
const cache = new Map<string, { at: number; result: ScanResult }>();
const TTL = 60_000;

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address')?.trim() ?? '';
  if (!isSolanaAddress(address)) {
    return NextResponse.json({ error: 'That is not a valid Solana address.' }, { status: 400 });
  }

  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) return NextResponse.json(demoScan(address));

  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < TTL) return NextResponse.json(hit.result);

  try {
    const result = await scanLive(address, key);
    if (cache.size > 200) cache.clear();
    cache.set(address, { at: Date.now(), result });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof ScanError ? e.message : 'The scan failed. Please try again.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
