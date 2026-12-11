import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Solana Pool Radar", description: "Scan a Solana wallet: meme, alt and NFT trades, holdings and overall PnL verdict. Data by CoinGecko API." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
