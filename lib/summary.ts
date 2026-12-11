import type { Summary, TokenStat } from './types';

export function buildSummary(
  all: TokenStat[] | null,
  net: number | null,
  memeCount: number,
  altCount: number,
  nftCount: number,
): Summary {
  const priced = (all ?? []).filter((t) => t.pnl !== null) as (TokenStat & { pnl: number })[];
  const known = all !== null && (priced.length > 0 || all.length === 0);
  const profit = known ? priced.reduce((a, t) => a + Math.max(t.pnl, 0), 0) : null;
  const loss = known ? priced.reduce((a, t) => a + Math.min(t.pnl, 0), 0) : null;
  const decided = priced.filter((t) => t.pnl !== 0);
  const top = Math.max(memeCount, altCount, nftCount);
  const style = top === 0 ? 'Holder' : top === memeCount ? 'Meme trader' : top === altCount ? 'Alt trader' : 'NFT collector';
  const winRate = decided.length ? ` · ${Math.round((decided.filter((t) => t.pnl > 0).length / decided.length) * 100)}% win rate` : '';
  return { net, profit, loss, skill: style + winRate };
}

export const tradeCount = (list: TokenStat[]) => list.reduce((a, t) => a + t.buys + t.sells, 0);
