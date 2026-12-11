import type { ScanResult } from "./types";

// Clearly-labelled sample data, only used when COINGECKO_API_KEY is not set.
// The verdict flips with the last character of the address so both the bull
// (profit) and bear (loss) cards can be previewed. These numbers are NOT real.
export function demoResult(address: string): ScanResult {
  const profit = address.charCodeAt(address.length - 1) % 2 === 0;
  const holdings = [
    { symbol: "SOL", name: "Solana", balance: 12.4, valueUsd: 2480, priceUsd: 200, change24h: 2.1 },
    { symbol: "USDC", name: "USD Coin", balance: 850, valueUsd: 850, priceUsd: 1, change24h: 0 },
    { symbol: "BONK", name: "Bonk", balance: 4200000, valueUsd: 612, priceUsd: 0.000146, change24h: -4.2 },
    { symbol: "JUP", name: "Jupiter", balance: 640, valueUsd: 448, priceUsd: 0.7, change24h: 1.3 },
    { symbol: "WIF", name: "dogwifhat", balance: 180, valueUsd: 324, priceUsd: 1.8, change24h: -7.9 },
  ];
  const trades = [
    { token: "BONK", side: "buy" as const, amountUsd: 300, time: "2026-12-10T14:22:00Z", dex: "Raydium", kind: "meme" as const },
    { token: "SOL", side: "buy" as const, amountUsd: 1200, time: "2026-12-09T09:10:00Z", dex: "Jupiter", kind: "alt" as const },
    { token: "WIF", side: "sell" as const, amountUsd: 210, time: "2026-12-08T18:45:00Z", dex: "Orca", kind: "meme" as const },
    { token: "JUP", side: "buy" as const, amountUsd: 448, time: "2026-12-07T11:02:00Z", dex: "Meteora", kind: "alt" as const },
    { token: "POPCAT", side: "sell" as const, amountUsd: 96, time: "2026-12-06T20:31:00Z", dex: "PumpSwap", kind: "meme" as const },
  ];
  return {
    demo: true, address, scannedAt: new Date().toISOString(),
    memeTrades: 47, altTrades: 18, nftTrades: 6, nftSource: "Magic Eden (demo)",
    holdings, holdingsValueUsd: holdings.reduce((s, h) => s + h.valueUsd, 0),
    highestHolding: holdings[0],
    totalProfitUsd: profit ? 1840 : 620,
    totalLossUsd: profit ? 540 : 2210,
    netPnlUsd: profit ? 1300 : -1590,
    trades,
    notes: ["Demo data: sample numbers only, not a real wallet scan."],
  };
}
