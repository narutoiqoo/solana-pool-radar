import { EXAMPLE_WALLETS } from './address';
import { buildSummary, tradeCount } from './summary';
import type { Holding, NftTrade, ScanResult, TokenStat, Trade } from './types';

/** Sample data, deterministic per address. The verdict flips between profit and loss by address. */
export function demoScan(address: string): ScanResult {
  let seed = 2166136261;
  for (const c of address) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  const profitable = address === EXAMPLE_WALLETS[0] ? true : address === EXAMPLE_WALLETS[1] ? false : seed % 2 === 0;
  let s = seed || 1;
  const rnd = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };

  const token = (symbol: string): TokenStat => ({
    address: `demo-${symbol}`,
    symbol,
    buys: 2 + Math.floor(rnd() * 14),
    sells: 1 + Math.floor(rnd() * 10),
    pnl: (rnd() < (profitable ? 0.7 : 0.3) ? 1 : -1) * (40 + rnd() * 900),
  });
  const meme = ['BONK', 'WIF', 'POPCAT', 'MEW', 'PNUT'].map(token);
  const alt = ['JUP', 'PYTH', 'JTO', 'RAY', 'RENDER'].map(token);
  const all = [...meme, ...alt];
  const sum = () => all.reduce((a, t) => a + t.pnl!, 0);
  if (sum() > 0 !== profitable || Math.abs(sum()) < 100) {
    all[0].pnl! += (profitable ? 1 : -1) * (Math.abs(sum()) + 600 + rnd() * 800);
  }

  const day = 86_400_000;
  const now = Date.UTC(2026, 11, 10);
  const nft: NftTrade[] = Array.from({ length: 5 }, (_, i) => ({
    name: `Sample NFT #${100 + Math.floor(rnd() * 900)}`,
    side: rnd() < 0.5 ? 'Buy' : 'Sell',
    sol: 0.2 + rnd() * 4,
    time: now - (3 + i * 6) * day,
    signature: null,
  }));
  const rows: [string, number, number][] = [
    ['SOL', 4 + rnd() * 30, 120 + rnd() * 40],
    ['USDC', 200 + rnd() * 1500, 1],
    ['JUP', 300 + rnd() * 2000, 0.35 + rnd() * 0.3],
    ['BONK', 2e6 + rnd() * 3e7, 0.00001],
    ['WIF', 50 + rnd() * 400, 0.6],
  ];
  const items: Holding[] = rows
    .map(([symbol, amount, price]) => ({ address: `demo-${symbol}`, symbol, amount, price, value: amount * price }))
    .sort((a, b) => b.value! - a.value!);
  const history: Trade[] = Array.from({ length: 24 }, (_, i) => ({
    id: `demo-${i}`,
    time: now - i * day * 1.3,
    symbol: all[Math.floor(rnd() * all.length)].symbol,
    side: rnd() < 0.55 ? 'Buy' : 'Sell',
    usd: 15 + rnd() * 700,
    tx: null,
  }));

  return {
    mode: 'demo',
    address,
    meme: { ok: true, data: meme },
    alt: { ok: true, data: alt },
    nft: { ok: true, data: nft },
    holdings: { ok: true, data: { total: items.reduce((a, h) => a + h.value!, 0), items } },
    history: { ok: true, data: history },
    summary: buildSummary(all, sum(), tradeCount(meme), tradeCount(alt), nft.length),
  };
}
