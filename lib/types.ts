export type Section<T> = { ok: true; data: T; note?: string } | { ok: false; message: string };

export type TokenStat = { address: string; symbol: string; buys: number; sells: number; pnl: number | null };
export type NftTrade = { name: string; side: 'Buy' | 'Sell'; sol: number | null; time: number | null; signature: string | null };
export type Holding = { address: string; symbol: string; amount: number | null; price: number | null; value: number | null };
export type Trade = { id: string; time: number | null; symbol: string; side: 'Buy' | 'Sell' | '—'; usd: number | null; tx: string | null };

export type Summary = {
  net: number | null;
  profit: number | null;
  loss: number | null;
  skill: string;
};

export type ScanResult = {
  mode: 'demo' | 'live';
  address: string;
  meme: Section<TokenStat[]>;
  alt: Section<TokenStat[]>;
  nft: Section<NftTrade[]>;
  holdings: Section<{ total: number | null; items: Holding[] }>;
  history: Section<Trade[]>;
  summary: Summary;
};
