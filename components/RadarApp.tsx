'use client';

import { useRef, useState } from 'react';
import { EXAMPLE_WALLETS, isSolanaAddress } from '@/lib/address';
import type { ScanResult } from '@/lib/types';
import Deck from './Deck';
import Intro from './Intro';

const DEMO_BADGE = 'Demo data — add COINGECKO_API_KEY in Vercel env for live data';

export default function RadarApp({ demo }: { demo: boolean }) {
  const [entered, setEntered] = useState(false);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const exampleIndex = useRef(0);

  async function scan(e: React.FormEvent) {
    e.preventDefault();
    const a = address.trim();
    if (!isSolanaAddress(a)) return setError('That is not a valid Solana address. Check it and try again.');
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/scan?address=${encodeURIComponent(a)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error);
      setResult(body as ScanResult);
    } catch (err) {
      setError((err instanceof Error && err.message) || 'The scan failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function useExample() {
    // Demo mode alternates so both verdicts can be seen.
    setAddress(EXAMPLE_WALLETS[demo ? exampleIndex.current++ % EXAMPLE_WALLETS.length : 0]);
    setError('');
  }

  return (
    <>
      <Intro onEnter={() => setEntered(true)} />
      <div id="app" hidden={!entered}>
        <div className="pool"><i /><i /><i /></div>
        <nav>
          <span className="brand"><img src="/logo.png" alt="" /></span>
          Solana Pool Radar
        </nav>
        {demo && <div className="badge">{DEMO_BADGE}</div>}
        <main>
          {result ? (
            <Deck result={result} onReset={() => { setResult(null); setAddress(''); }} />
          ) : loading ? (
            <section className="scanning" role="status"><div />Scanning wallet…</section>
          ) : (
            <section id="home">
              <h1>Solana Pool Radar</h1>
              <form className="glass scanbox" onSubmit={scan} noValidate>
                <label htmlFor="addr">Check your Solana address</label>
                <input id="addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Paste a public wallet address" autoComplete="off" spellCheck={false} />
                <div className="row">
                  <button className="pill">Scan</button>
                  <button type="button" className="ghost" onClick={useExample}>Use example wallet</button>
                </div>
                <p className="err" role="alert">{error}</p>
              </form>
            </section>
          )}
        </main>
      </div>
    </>
  );
}
