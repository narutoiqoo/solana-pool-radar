import type { Metadata, Viewport } from 'next';
import './globals.css';

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
  title: 'Solana Pool Radar',
  description: 'Paste any public Solana wallet address and see its trades, holdings and PnL, page by page. Read-only.',
  openGraph: { title: 'Solana Pool Radar', description: 'Read-only Solana wallet scanner.', type: 'website', url: '/' },
  twitter: { card: 'summary_large_image', title: 'Solana Pool Radar' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
