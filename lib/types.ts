export type Holding = { symbol: string; name: string; balance: number; valueUsd: number; priceUsd: number | null; change24h: number | null };
export type Trade = { token: string; side: "buy" | "sell" | "swap"; amountUsd: number | null; time: string | null; dex: string | null; kind: "meme" | "alt" };
export type ScanResult = {
  demo: boolean; address: string; scannedAt: string;
  memeTrades: number; altTrades: number; nftTrades: number | null; nftSource: string;
  holdings: Holding[]; holdingsValueUsd: number; highestHolding: Holding | null;
  totalProfitUsd: number; totalLossUsd: number; netPnlUsd: number;
  trades: Trade[]; notes: string[];
};
