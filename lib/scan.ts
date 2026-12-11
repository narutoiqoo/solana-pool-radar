// Server only. Imported by app/api/scan/route.ts; never import from a client component.
import { classify, isBase } from './classify';
import { buildSummary, tradeCount } from './summary';
import type { Holding, NftTrade, ScanResult, Section, TokenStat, Trade } from './types';

const CG = 'https://pro-api.coingecko.com/api/v3';
const ME = 'https://api-mainnet.magiceden.dev/v2';
const DAY = 86_400;
const WINDOWS = 6; // 6 x 30 days of trade history
const PAGES_PER_WINDOW = 3;
const PNL_PAGES = 3;
const MAX_ROWS = 500;

export class ScanError extends Error {}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => {
  if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const short = (a: string) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : 'Unknown');

async function getJson(url: string, headers: Record<string, string>): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: 'application/json', ...headers }, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new ScanError('The data service did not respond in time.');
  }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ScanError('CoinGecko refused the request. Check the API key and that its plan includes wallet endpoints (Analyst or higher).');
    }
    if (res.status === 429) throw new ScanError('Rate limit reached. Wait a minute and scan again.');
    throw new ScanError(`The data service returned an error (${res.status}).`);
  }
  try {
    return await res.json();
  } catch {
    throw new ScanError('The data service returned an unreadable response.');
  }
}

const message = (e: unknown) => (e instanceof ScanError ? e.message : 'This data is unavailable right now.');

async function fetchBalances(address: string, headers: Record<string, string>) {
  const json = await getJson(`${CG}/onchain/wallets/${address}/balances?networks=solana&per_page=100`, headers);
  const attr = obj(obj(obj(json).data).attributes);
  if (!Array.isArray(attr.balances)) throw new ScanError('CoinGecko returned no balance data for this wallet.');
  const items = arr(attr.balances).map((b) => ({
    address: str(b.address),
    symbol: str(b.symbol) || short(str(b.address)),
    amount: num(b.balance),
    price: num(b.price_usd),
    value: num(b.value_usd),
  })) satisfies Holding[];
  items.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const total = num(attr.total_value_usd);
  return { total, items, count: num(attr.total_holdings) };
}

async function fetchPnl(address: string, headers: Record<string, string>) {
  const rows: Obj[] = [];
  let net: number | null = null;
  let expected: number | null = null;
  let partial = false;
  for (let page = 1; page <= PNL_PAGES; page++) {
    let json: unknown;
    try {
      json = await getJson(`${CG}/onchain/wallets/${address}/pnl?networks=solana&per_page=300&page=${page}`, headers);
    } catch (e) {
      if (page === 1) throw e;
      partial = true;
      break;
    }
    const attr = obj(obj(obj(json).data).attributes);
    if (page === 1) {
      if (!Array.isArray(attr.token_stats)) throw new ScanError('CoinGecko returned no PnL data for this wallet.');
      const realized = num(attr.total_realized_pnl_usd);
      const unrealized = num(attr.total_unrealized_pnl_usd);
      net = realized === null && unrealized === null ? null : (realized ?? 0) + (unrealized ?? 0);
      expected = num(attr.total_tokens);
    }
    const batch = arr(attr.token_stats);
    rows.push(...batch);
    if (batch.length < 300) break;
  }
  if (expected !== null && rows.length < expected) partial = true;

  const tokens = rows.map((t) => {
    const realized = num(t.realized_pnl_usd);
    const unrealized = num(t.unrealized_pnl_usd);
    const mint = str(t.address);
    const symbol = str(t.symbol) || short(mint);
    return {
      address: mint,
      symbol,
      kind: classify(mint, symbol, str(t.name)),
      buys: num(t.total_buy_count) ?? 0,
      sells: num(t.total_sell_count) ?? 0,
      pnl: realized === null && unrealized === null ? null : (realized ?? 0) + (unrealized ?? 0),
    };
  });
  return { tokens, net, partial };
}

async function fetchTrades(address: string, headers: Record<string, string>) {
  const now = Math.floor(Date.now() / 1000);
  let partial = false;
  const windows = await Promise.allSettled(
    Array.from({ length: WINDOWS }, async (_, i) => {
      const to = now - i * 30 * DAY;
      const from = to - 30 * DAY;
      const rows: Obj[] = [];
      let cursor = '';
      for (let page = 0; page < PAGES_PER_WINDOW; page++) {
        const q = `from=${from}&to=${to}&per_page=300${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
        let json: Obj;
        try {
          json = obj(await getJson(`${CG}/onchain/networks/solana/wallets/${address}/trades?${q}`, headers));
        } catch (e) {
          if (page === 0) throw e;
          partial = true;
          break;
        }
        if (!Array.isArray(json.data)) throw new ScanError('CoinGecko returned no trade data for this wallet.');
        rows.push(...arr(json.data));
        cursor = str(obj(json.meta).next_cursor);
        if (!cursor) break;
      }
      if (cursor) partial = true;
      return rows;
    }),
  );
  const good = windows.filter((w) => w.status === 'fulfilled');
  if (!good.length) throw (windows[0] as PromiseRejectedResult).reason;
  if (good.length < WINDOWS) partial = true;
  return { rows: good.flatMap((w) => w.value), partial };
}

function parseTrades(rows: Obj[], symbols: Map<string, string>): Trade[] {
  const seen = new Set<string>();
  const out: Trade[] = [];
  rows.forEach((row, i) => {
    const a = obj(row.attributes);
    if (!str(a.tx_hash) && !str(a.block_timestamp)) return; // skip empty rows
    const id = str(row.id) || `${str(a.tx_hash)}-${i}`;
    if (seen.has(id)) return;
    seen.add(id);
    const kind = str(a.kind);
    const from = str(a.from_token_address);
    const to = str(a.to_token_address);
    // Prefer the side that is not SOL or a stablecoin.
    let side: Trade['side'] = kind === 'buy' ? 'Buy' : kind === 'sell' ? 'Sell' : '—';
    let mint = side === 'Sell' ? from : to;
    if (isBase(to) && !isBase(from) && from) [side, mint] = ['Sell', from];
    else if (isBase(from) && !isBase(to) && to) [side, mint] = ['Buy', to];
    const time = Date.parse(str(a.block_timestamp));
    out.push({
      id,
      time: Number.isFinite(time) ? time : null,
      symbol: symbols.get(mint) ?? short(mint),
      side,
      usd: num(a.volume_in_usd),
      tx: str(a.tx_hash) || null,
    });
  });
  return out.sort((x, y) => (y.time ?? 0) - (x.time ?? 0));
}

async function fetchNfts(address: string): Promise<NftTrade[]> {
  const json = await getJson(`${ME}/wallets/${address}/activities?offset=0&limit=100`, {});
  if (!Array.isArray(json)) throw new ScanError('Magic Eden returned an unexpected response.');
  const seen = new Set<string>();
  const out: NftTrade[] = [];
  for (const a of arr(json)) {
    const type = str(a.type);
    const price = num(a.price);
    const buyer = str(a.buyer);
    const seller = str(a.seller);
    // Listings and open bids are not trades.
    if (/list|cancel|^bid$/i.test(type) || !price || !buyer || !seller) continue;
    if (buyer !== address && seller !== address) continue;
    const mint = str(a.tokenMint);
    const id = `${str(a.signature)}-${mint}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const time = num(a.blockTime);
    out.push({
      name: `${str(a.collection) || 'NFT'} ${short(mint)}`,
      side: buyer === address ? 'Buy' : 'Sell',
      sol: price,
      time: time === null ? null : time * 1000,
      signature: str(a.signature) || null,
    });
  }
  return out;
}

export async function scanLive(address: string, key: string): Promise<ScanResult> {
  const headers = { 'x-cg-pro-api-key': key };
  const [bal, pnl, trades, nfts] = await Promise.allSettled([
    fetchBalances(address, headers),
    fetchPnl(address, headers),
    fetchTrades(address, headers),
    fetchNfts(address),
  ]);

  if (bal.status === 'rejected' && pnl.status === 'rejected' && trades.status === 'rejected') {
    throw new ScanError(message(pnl.reason));
  }

  const tokens = pnl.status === 'fulfilled' ? pnl.value.tokens : null;
  const group = (kind: 'meme' | 'alt'): Section<TokenStat[]> => {
    if (pnl.status === 'rejected') return { ok: false, message: message(pnl.reason) };
    return {
      ok: true,
      data: pnl.value.tokens.filter((t) => t.kind === kind),
      note: pnl.value.partial ? 'This wallet has more tokens than were loaded, so totals are partial.' : undefined,
    };
  };
  const meme = group('meme');
  const alt = group('alt');

  const symbols = new Map<string, string>([['So11111111111111111111111111111111111111112', 'SOL']]);
  if (bal.status === 'fulfilled') bal.value.items.forEach((h) => symbols.set(h.address, h.symbol));
  tokens?.forEach((t) => symbols.set(t.address, t.symbol));

  let history: ScanResult['history'];
  if (trades.status === 'fulfilled') {
    const parsed = parseTrades(trades.value.rows, symbols);
    const cut = trades.value.partial || parsed.length > MAX_ROWS;
    history = {
      ok: true,
      data: parsed.slice(0, MAX_ROWS),
      note: `Last ${WINDOWS * 30} days.${cut ? ' Some trades are not shown.' : ''}`,
    };
  } else history = { ok: false, message: message(trades.reason) };

  const nft: ScanResult['nft'] =
    nfts.status === 'fulfilled'
      ? { ok: true, data: nfts.value, note: 'From the latest 100 Magic Eden activities.' }
      : { ok: false, message: 'NFT activity from Magic Eden is unavailable right now.' };

  let holdings: ScanResult['holdings'];
  if (bal.status === 'fulfilled') {
    const { total, items, count } = bal.value;
    holdings = {
      ok: true,
      data: { total, items },
      note: count !== null && count > items.length ? `Showing the top ${items.length} of ${count} holdings.` : undefined,
    };
  } else holdings = { ok: false, message: message(bal.reason) };

  return {
    mode: 'live',
    address,
    meme,
    alt,
    nft,
    holdings,
    history,
    summary: buildSummary(
      tokens,
      pnl.status === 'fulfilled' ? pnl.value.net : null,
      meme.ok ? tradeCount(meme.data) : 0,
      alt.ok ? tradeCount(alt.data) : 0,
      nft.ok ? nft.data.length : 0,
    ),
  };
}
