# Solana Pool Radar

Scan a Solana wallet and see, card by card: meme trade count, alt trade count,
NFT trade count, current holdings, highest holding — then a bull (profit) or
bear (loss) verdict card with total profit, total loss and net PnL, plus a
full trade-history view.

Built for the CoinGecko × Superteam "Long Tail" Solana hackathon.
Data by CoinGecko API. Not financial advice.

## Run locally

```bash
npm install
cp env.example .env.local   # then put your key in .env.local
npm run dev
```

Open http://localhost:3000

## Environment variable

| Name | Where | Notes |
| --- | --- | --- |
| `COINGECKO_API_KEY` | `.env.local` locally; **Vercel → Project Settings → Environment Variables** in production | Server-side only. Never commit it, never prefix with `NEXT_PUBLIC_`, never put it in client code. |

**Demo mode:** if `COINGECKO_API_KEY` is not set, the app still runs and
returns clearly-labelled sample data (`demo: true`) with a visible
"Demo data" badge in the UI, so the interface can be previewed end to end.
Demo numbers are never presented as real wallet data.

## Deploy (later, on Vercel)

1. Push this folder to GitHub.
2. Import the repo in Vercel (framework preset: Next.js).
3. Add `COINGECKO_API_KEY` in Vercel Environment Variables.
4. Deploy. No code change needed to switch from demo to live data.

## How CoinGecko API is used

All calls run server-side in `app/api/scan/route.ts` with the
`x-cg-pro-api-key` header, so the key never reaches the browser:

- `GET /onchain/wallets/{address}/balances?networks=solana` — current
  holdings, holdings value and highest holding.
- `GET /onchain/wallets/{address}/pnl?networks=solana` — realized and
  unrealized PnL per token, summed into total profit, total loss and the
  bull/bear verdict.
- `GET /onchain/networks/solana/wallets/{address}/trades` — swap history for
  the History view and the meme/alt trade counts.

Responses are parsed defensively: missing or renamed fields degrade to
empty states instead of crashing the scan.

## How Solana is used

The product is entirely about Solana wallets: the input is a Solana address
(validated as base58), holdings and trades are Solana onchain data
(network id `solana`), and NFT trade activity is read from Magic Eden's
Solana wallet activities API as a labelled secondary source. The scan is
read-only — no wallet connection, nothing is signed.

## Limitations

- Meme vs alt is an **estimated classification** (core/major symbols and
  deep-liquidity pools count as alt; the rest as meme), not an official
  category.
- NFT count covers recent Magic Eden activity (first 100 events) and shows
  an unavailable state if that source cannot be read.
- PnL depends on CoinGecko's indexed wallet data; very new or unindexed
  activity may be missing.
- Demo mode numbers are samples for preview only.
