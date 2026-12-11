import { NextRequest, NextResponse } from "next/server";
import { demoResult } from "@/lib/demo";
import type { Holding, ScanResult, Trade } from "@/lib/types";

export const dynamic = "force-dynamic";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const CG = "https://pro-api.coingecko.com/api/v3";
const CORE = new Set(["SOL", "USDC", "USDT", "JUP", "RAY", "PYTH", "JTO", "W", "ETH", "BTC", "WBTC", "MSOL", "JITOSOL", "BSOL", "ORCA", "MNDE", "HNT", "RENDER", "RNDR", "BONKX"]);

type AnyRec = Record<string, unknown>;
const rec = (v: unknown): AnyRec => (v && typeof v === "object" && !Array.isArray(v) ? (v as AnyRec) : {});
const num = (...vals: unknown[]): number | null => {
  for (const v of vals) { const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN; if (Number.isFinite(n)) return n; }
  return null;
};
const str = (...vals: unknown[]): string | null => {
  for (const v of vals) if (typeof v === "string" && v.trim()) return v.trim();
  return null;
};
// Find the first array of objects under common wrapper keys, recursively shallow.
function findArray(v: unknown, depth = 0): AnyRec[] {
  if (Array.isArray(v)) return v.filter((x) => x && typeof x === "object") as AnyRec[];
  if (depth > 3 || !v || typeof v !== "object") return [];
  const o = rec(v);
  for (const k of ["data", "balances", "holdings", "tokens", "token_stats", "trades", "items", "results", "attributes"]) {
    if (k in o) { const r = findArray(o[k], depth + 1); if (r.length) return r; }
  }
  for (const val of Object.values(o)) { const r = findArray(val, depth + 1); if (r.length) return r; }
  return [];
}
const attrs = (r: AnyRec): AnyRec => ({ ...r, ...rec(r.attributes), ...rec(r.token), ...rec(rec(r.attributes).token) });

async function cg(path: string, key: string): Promise<unknown | null> {
  try {
    const res = await fetch(`${CG}${path}`, { headers: { "x-cg-pro-api-key": key, accept: "application/json" }, cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function nftCount(address: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api-mainnet.magiceden.dev/v2/wallets/${address}/activities?offset=0&limit=100`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const arr = findArray(data);
    const sales = arr.filter((a) => /buy|sell|sale/i.test(str(a.type, a.activityType) ?? ""));
    return sales.length || arr.length || 0;
  } catch { return null; }
}

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get("address") ?? "").trim();
  if (!BASE58.test(address)) return NextResponse.json({ error: "Enter a valid Solana wallet address." }, { status: 400 });

  const key = process.env.COINGECKO_API_KEY;
  if (!key) return NextResponse.json(demoResult(address));

  const notes: string[] = [];
  const [balancesRaw, pnlRaw, tradesRaw, nft] = await Promise.all([
    cg(`/onchain/wallets/${address}/balances?networks=solana`, key),
    cg(`/onchain/wallets/${address}/pnl?networks=solana`, key),
    cg(`/onchain/networks/solana/wallets/${address}/trades`, key),
    nftCount(address),
  ]);
  if (!balancesRaw && !pnlRaw && !tradesRaw) notes.push("CoinGecko returned no wallet data for this address yet.");

  const holdings: Holding[] = findArray(balancesRaw).map((r) => {
    const a = attrs(r);
    const symbol = (str(a.symbol, a.token_symbol, a.ticker) ?? "TOKEN").toUpperCase();
    return {
      symbol, name: str(a.name, a.token_name) ?? symbol,
      balance: num(a.balance, a.amount, a.quantity, a.token_balance) ?? 0,
      valueUsd: num(a.value_usd, a.usd_value, a.value, a.balance_usd) ?? 0,
      priceUsd: num(a.price_usd, a.price, a.token_price_usd),
      change24h: num(a.price_change_24h, a.change_24h, a.price_change_percentage_24h),
    };
  }).filter((h) => h.valueUsd > 0 || h.balance > 0).sort((x, y) => y.valueUsd - x.valueUsd);

  // PnL: prefer explicit totals, else sum per-token realized+unrealized.
  let totalProfit = 0, totalLoss = 0;
  const pnlRoot = rec(rec(pnlRaw).data ?? pnlRaw);
  const totalNet = num(pnlRoot.total_pnl_usd, pnlRoot.pnl_usd, pnlRoot.net_pnl_usd, rec(pnlRoot.summary).total_pnl_usd);
  const tokenStats = findArray(pnlRaw);
  for (const r of tokenStats) {
    const a = attrs(r);
    const v = (num(a.realized_pnl_usd, a.realized_pnl) ?? 0) + (num(a.unrealized_pnl_usd, a.unrealized_pnl) ?? 0);
    const single = num(a.pnl_usd, a.total_pnl_usd);
    const val = single ?? v;
    if (val > 0) totalProfit += val; else totalLoss += Math.abs(val);
  }
  let net = totalProfit - totalLoss;
  if (totalNet !== null && tokenStats.length === 0) { net = totalNet; totalProfit = Math.max(net, 0); totalLoss = Math.max(-net, 0); }
  if (!pnlRaw) notes.push("PnL endpoint unavailable for this wallet/plan; profit and loss shown as 0.");

  const trades: Trade[] = findArray(tradesRaw).map((r) => {
    const a = attrs(r);
    const token = (str(a.token_symbol, a.symbol, a.base_token_symbol, a.to_token_symbol, a.from_token_symbol) ?? "TOKEN").toUpperCase();
    const sideRaw = (str(a.side, a.type, a.trade_type, a.kind) ?? "").toLowerCase();
    const side: Trade["side"] = sideRaw.includes("sell") ? "sell" : sideRaw.includes("buy") ? "buy" : "swap";
    const liquidity = num(a.liquidity_usd, a.reserve_in_usd, a.pool_liquidity_usd);
    const kind: Trade["kind"] = CORE.has(token) || (liquidity !== null && liquidity >= 250000) ? "alt" : "meme";
    const ts = str(a.timestamp, a.block_timestamp, a.time, a.created_at, a.date);
    const tsNum = num(a.timestamp, a.block_time);
    return {
      token, side, kind,
      amountUsd: num(a.volume_usd, a.amount_usd, a.value_usd, a.usd_amount, a.price_usd),
      time: ts ?? (tsNum ? new Date(tsNum > 1e12 ? tsNum : tsNum * 1000).toISOString() : null),
      dex: str(a.dex, a.dex_name, a.exchange, a.pool_dex, a.market),
    };
  });

  // If trades list is empty, fall back to buy/sell counts from PnL token stats.
  let memeTrades = trades.filter((t) => t.kind === "meme").length;
  let altTrades = trades.filter((t) => t.kind === "alt").length;
  if (trades.length === 0 && tokenStats.length) {
    for (const r of tokenStats) {
      const a = attrs(r);
      const sym = (str(a.symbol, a.token_symbol) ?? "").toUpperCase();
      const count = (num(a.buy_count, a.buys) ?? 0) + (num(a.sell_count, a.sells) ?? 0);
      if (CORE.has(sym)) altTrades += count; else memeTrades += count;
    }
    if (memeTrades + altTrades > 0) notes.push("Trade counts derived from PnL buy/sell counts; full history list was empty.");
  }

  const result: ScanResult = {
    demo: false, address, scannedAt: new Date().toISOString(),
    memeTrades, altTrades,
    nftTrades: nft, nftSource: nft === null ? "Magic Eden unavailable" : "Magic Eden",
    holdings, holdingsValueUsd: holdings.reduce((s, h) => s + h.valueUsd, 0),
    highestHolding: holdings[0] ?? null,
    totalProfitUsd: totalProfit, totalLossUsd: totalLoss, netPnlUsd: net,
    trades, notes,
  };
  return NextResponse.json(result);
}
