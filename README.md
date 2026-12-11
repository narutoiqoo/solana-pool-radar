# Solana Pool Radar

Paste any public Solana wallet address and see its meme trades, alt trades, NFT trades, holdings and a bull or bear ID card. Read-only: no wallet connection and no signing.

Next.js (App Router), TypeScript, plain CSS.

## Setup
Needs Node.js 20.9 or newer.

```bash
npm install
cp env.example .env.local   # optional: add your key
npm run dev                 # http://localhost:3000
npm run build && npm start  # production
```

Without a key the app runs in **demo mode**.

## Deploy to Vercel
1. Create an empty GitHub repository.
2. Upload this project (see below).
3. On vercel.com choose **Add New → Project**, import the repository and keep the detected Next.js settings.
4. Under **Environment Variables** add `COINGECKO_API_KEY` with your key (leave it out for demo mode).
5. Click **Deploy**.

If you add or change the key later, go to **Project → Settings → Environment Variables**, save, then **Redeploy**.

```bash
git init
git add .
git commit -m "Solana Pool Radar"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/solana-pool-radar.git
git push -u origin main
```

Never name the variable `NEXT_PUBLIC_...`; that would expose the key to browsers.

## How CoinGecko API is used
All calls are made on the server (`lib/scan.ts`) to `https://pro-api.coingecko.com/api/v3` with the `x-cg-pro-api-key` header. These wallet endpoints need a paid plan (Analyst or higher); a free Demo key will not work.

| Endpoint | Used for |
| --- | --- |
| `/onchain/wallets/{address}/balances?networks=solana` | Current holdings, total value, highest current holding |
| `/onchain/wallets/{address}/pnl?networks=solana` | Net PnL, per-token PnL, buy and sell counts |
| `/onchain/networks/solana/wallets/{address}/trades` | History table (6 windows of 30 days) |

One scan makes at least 8 CoinGecko requests, more for very active wallets.

## How Solana is used
- The input is a Solana address, validated as base58 that decodes to 32 bytes.
- Only public Solana data is read. There is no wallet adapter, transaction or signature request, and the app runs no on-chain program of its own.
- Transaction links open on Solscan. NFT trades come from Magic Eden's public wallet activity endpoint.

## Demo note
With no `COINGECKO_API_KEY`, every number is **sample data** generated from the address, and a badge says so. The same address always gives the same result. "Use example wallet" alternates between a bull example and a bear example.

## Limitations
- Meme or alt is an **estimated classification** from mint suffixes, known symbols and name keywords. It can be wrong. SOL, USDC, USDT, mSOL and JitoSOL are not listed on those pages.
- "Total profit" and "Total loss" add up per-token PnL (realized plus unrealized). Net PnL is CoinGecko's wallet total, so they can differ when a wallet has more than 900 tokens.
- History covers 180 days and at most 500 rows. Balances show the top 100 holdings.
- "Highest holding" is the largest holding now, not an all-time peak.
- NFT data covers the latest 100 Magic Eden activities only.
- The scan route is public. Its 60 second cache is per server instance and there is no rate limit, so heavy traffic spends your CoinGecko credits. Add a rate limit (for example Vercel Firewall) before sharing widely.
- Not financial advice. No price predictions.

## Artwork and logos
- `public/art/mount.webp`, `bull.webp`, `bear.webp`: original 3D renders made for this project.
- `public/logo.png`, `app/icon.png`: the project logo image supplied by the project owner.
- `public/art/solana.webp`: Solana logo, a trademark of the Solana Foundation. Follow their brand guidelines; this project is not endorsed by them.
